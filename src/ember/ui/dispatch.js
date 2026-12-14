import {FIXED_DT} from '../core/sim-engine.js';
import {get,element,key,write,visible,disable} from './primitives.js';

const channels = [
  ['lifeSupport','维生力场',20,'补给效率降低'],
  ['overdrive','工业超载',60,'引起归序局警觉'],
  ['beacon','广域信标',40,'暴露灯塔位置']
];

export function dispatchPanels({factionId,rosters,frame,request,radio,close}) {
  const beacon = get('beacon-popover'), controls = beacon.querySelector('section');
  const commit = get('beacon-commit'), mini = get('beacon-mini');
  const banner = get('event-banner'), deployment = get('deployment-panel');
  const drafts = [], outputs = [], warnings = [];
  let shownEvent, allocation;

  for (const [id,roster] of Object.entries(rosters)) {
    const item = key(roster.name+' · '+roster.units.hero.name,() => {
      const url = new URL(location.href);
      url.searchParams.set('faction',id);
      location.assign(url);
    });
    deployment.querySelector('nav').append(item);
  }
  deployment.querySelector('[data-close]').onclick = close;
  beacon.querySelector('[data-close]').onclick = close;

  // Linked knobs edit a local, uncommitted allocation only. The authoritative
  // cooldown, limits, ownership and final values come back in the snapshot.
  channels.forEach(([id,label],index) => {
    const wrap = element('label'), value = element('b'), risk = element('small');
    const input = element('input');
    input.type = 'range';
    input.min = '0'; input.step = '10';
    input.dataset.channel = id;
    input.setAttribute('aria-label',label);
    input.oninput = () => {
      let change = Number(input.value)-allocation[id];
      allocation[id] = Number(input.value);
      for (let n=1;n<channels.length;n++) {
        const other = channels[(index+n)%channels.length][0];
        const next = Math.max(0,allocation[other]-change);
        change -= allocation[other]-next;
        allocation[other] = next;
      }
      readout();
    };
    const rail = element('span',undefined,'rail');
    rail.dataset.channel=id;
    rail.append(input);
    wrap.append(element('span',label),rail,value,risk);
    controls.append(wrap);
    drafts.push(input); outputs.push(value); warnings.push(risk);
  });
  const reset = () => { allocation = {...frame().beacon.alloc}; readout(); };
  function readout() {
    const state = frame().beacon;
    const remain = Math.ceil(state.cooldownTicks*FIXED_DT);
    const unchanged = channels.every(([id])=>allocation[id]===state.alloc[id]);
    const blocked = state.ownerFactionId!==factionId ? '尚未取得灯塔调度权，请先接管灯塔。' :
      remain ? '回路冷却 · '+remain+' 秒后可调配' : '';
    channels.forEach(([id,,threshold,warning],i) => {
      const n = allocation[id];
      const hot = i===0 ? n<threshold : n>threshold;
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
      write(warnings[i],hot ? warning : (i===0?'下限 ':'警戒 ')+threshold);
      warnings[i].classList.toggle('alert',hot);
    });
    const reason = blocked || (unchanged ? '拨动滑轨后执行调配。' : '');
    disable(commit,reason);
    write(get('beacon-state'),reason || '本次调配后冷却 30 秒');
  }
  commit.onclick = () => request('ALLOCATE_BEACON',{...allocation},result => {
    if (result.ok) reset();
  });

  function project() {
    const {campaign, beacon:state} = frame();
    const values = mini.querySelectorAll('b');
    channels.forEach(([id],i) => write(values[i],state.alloc[id]));
    if (!beacon.hidden) readout();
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
