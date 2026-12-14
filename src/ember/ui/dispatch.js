import {get,element,key,write,visible,disable} from './primitives.js';
import {channels,slideAllocation,beaconPanel,careReadout} from './beacon.js';
import {beaconOutput} from '../core/power-graph.js';

export function dispatchPanels({factionId,rosters,frame,request,radio,close}) {
  const beacon = get('beacon-popover'), controls = beacon.querySelector('section');
  const commit = get('beacon-commit'), mini = get('beacon-mini');
  const banner = get('event-banner'), deployment = get('deployment-panel');
  const drafts = [], outputs = [], warnings = [];
  let shownEvent, allocation;

  if(!frame().meta.humanSeats) for (const [id,roster] of Object.entries(rosters)) {
    const item = key(roster.name+' · '+roster.units.hero.name,() => {
      const url = new URL(location.href);
      url.searchParams.set('faction',id);
      url.searchParams.set('redeploy','1');
      location.assign(url);
    });
    deployment.querySelector('nav').append(item);
  }
  deployment.querySelector('[data-close]').onclick = close;
  beacon.querySelector('[data-close]').onclick = close;

  // Linked knobs edit a local, uncommitted allocation only. The authoritative
  // cooldown, limits, ownership and final values come back in the snapshot.
  channels.forEach(([id,label]) => {
    const wrap = element('label'), value = element('b'), risk = element('small');
    const input = element('input');
    input.type = 'range';
    input.min = '0'; input.step = '10';
    input.dataset.channel = id;
    input.setAttribute('aria-label',label);
    input.oninput = () => {
      allocation = slideAllocation(allocation,id,Number(input.value));
      readout();
    };
    if (id==='beacon') risk.id='beacon-uplink';
    const rail = element('span',undefined,'rail');
    rail.dataset.channel=id;
    rail.append(input);
    wrap.append(element('span',label),rail,value,risk);
    controls.append(wrap);
    drafts.push(input); outputs.push(value); warnings.push(risk);
  });
  const reset = () => { allocation = {...frame().beacon.alloc}; readout(); };
  function readout() {
    const snapshot = frame(), state = snapshot.beacon;
    const slip = beaconPanel(snapshot,factionId,allocation);
    const {proposed,changed,remain} = slip;
    const aid = careReadout(snapshot,factionId);
    write(get('beacon-total'),'总算力 '+state.totalCompute);
    write(get('beacon-live'),slip.live);
    write(get('beacon-draft'),slip.draft);
    write(get('beacon-industry'),slip.industry);
    write(get('beacon-care'),aid.line);
    if (get('beacon-care').title!==aid.help) get('beacon-care').title=aid.help;
    visible(get('beacon-draft'),changed);
    visible(get('beacon-industry'),!changed);
    const blocked = remain ? '回路冷却 · '+remain+' 秒后可调配' : '';
    channels.forEach(([id,,flag],i) => {
      const n = allocation[id];
      const rule = state.policy[id], threshold = rule.lowBelow ?? rule.highAbove;
      const hot = proposed[flag];
      const warning = id==='lifeSupport' ? (hot ? '辐射预警 · 补给减产' : '辐射线 <'+threshold) :
        id==='overdrive' ? (hot ? '热迹越线 · 清剿预警' : '清剿线 >'+threshold) :
        '北校未接通 · '+(hot ? '突袭预警' : '突袭线>'+threshold);
      const input = drafts[i];
      const track = input.parentElement;
      const mark = threshold/state.totalCompute*100+'%';
      const fill = n/state.totalCompute*100+'%';
      if (track.style.getPropertyValue('--mark')!==mark) track.style.setProperty('--mark',mark);
      if (track.style.getPropertyValue('--level')!==fill) track.style.setProperty('--level',fill);
      input.max = String(state.totalCompute);
      if (input.value!==String(n)) input.value=String(n);
      input.disabled = !!blocked;
      input.title = blocked;
      write(outputs[i],n);
      write(warnings[i],warning);
      warnings[i].classList.toggle('alert',hot);
    });
    const reason = blocked || (!changed ? '拨动滑轨后执行调配。' : '');
    disable(commit,reason);
    write(get('beacon-state'),reason || '本次调配后冷却 30 秒');
    return slip.applied;
  }
  commit.onclick = () => request('ALLOCATE_BEACON',{...allocation},result => {
    if (result.ok) reset();
  });

  function project() {
    const snapshot = frame(), {campaign, beacon:state} = snapshot;
    const values = mini.querySelectorAll('b');
    const live = state.ownerFactionId!==factionId || !state.alloc ? null :
      beacon.hidden ? beaconOutput(snapshot,factionId) : readout();
    disable(mini,live ? '' : '尚未取得调度权，请先接管灯塔。','校核灯塔 · 调整算力 [L]');
    channels.forEach(([id,,flag],i) => {
      write(values[i],state.alloc?.[id] ?? '—');
      values[i].parentElement.classList.toggle('alert',Boolean(live?.[flag]));
    });
    if (!live && !beacon.hidden) close();
    const event = campaign.activeEvents.find(e=>e.factionId===factionId);
    visible(banner,event && !document.querySelector('#hud .win:not([hidden])'));
    if (event===undefined) { shownEvent = null; return; }
    const keyId = JSON.stringify([event.id,...event.choices.map(c=>c.tags)]);
    if (shownEvent===keyId) return;
    shownEvent = keyId;
    write(banner.querySelector('h2'),event.title);
    write(banner.querySelector('p'),event.body);
    banner.querySelector('div').replaceChildren(...event.choices.map(choice => {
      const item = key(choice.label,() => request('RESOLVE_EVENT',{eventId:event.id,choiceId:choice.id},result => {
        if (result.ok) radio(choice.label+' · '+result.tags.join(' · '));
      }));
      item.dataset.choice = choice.id;
      item.append(element('small',choice.tags.join(' · ')));
      return item;
    }));
  }
  return {project,reset};
}
