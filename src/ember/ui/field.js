import './field.css';
import './radio.css';
import {blueprintStats,findBlueprint,previewBuild} from '../core/blueprint-system.js';
import {forecastLoad} from '../core/load-forecast.js';
import {syncCameraBearing} from '../camera-bearing.js';
import {get,write,visible,printStamps} from './primitives.js';
import {movement,commandPort} from './orders.js';
import {barrierAt,clearanceStatus,dispatchClearance} from './clearance.js';
import {buildQuote,siteStatus,workOrders} from './worksite.js';
import {projection} from './projection.js';
import {hitTarget,rectangleUnits,aimedPoint} from './field-geometry.js';
import {deck} from './deck.js';
import {workshop} from './workshop.js';
import {dispatchPanels} from './dispatch.js';
import {terminal} from './terminal.js';
import {defenseDesk} from './defense-desk.js';
import {archivePanel} from './archives.js';
import {seatPanel,offerRoom} from './seats.js';

const movementKeys = new Set(['KeyA','KeyD','KeyW','KeyS','ArrowLeft','ArrowRight','ArrowUp','ArrowDown']);
const pointer = event => ({x:event.clientX,y:event.clientY});
const quickOrders = ['focus_target','follow_hero','retreat_safe'];
const editable = () => document.activeElement.matches('input,textarea,select,[contenteditable=true]');

export function mountField(view,initial,actor,nav,rosters,submit,{client,host,room}) {
  const {rig,canvas} = view, {factionId} = actor;
  const hud = get('hud'), turn = get('camera-turn'), north = get('camera-north'), toast = get('toast');
  const held = new Set(), groups = new Map();
  const binding = {turret:'turret',relay:'relay',cover:'cover'};
  const objectives = Object.keys(initial.map.zones);
  let zoneId = objectives.find(id=>initial.map.zones[id].node);
  let selected = [actor.id], targetId, placement, preview, drag, cursor, aimDirty, needsPick;
  let frame = initial, timeout, lastGroup, lastTap;
  let sighted = false;
  let reportFocus;
  const side = () => frame.factions[factionId];
  const direct = () => side().controlMode==='hero';
  const entities = () => frame.entities;
  const units = () => Object.values(entities().units).filter(u=>u.factionId===factionId);
  const hero = () => entities().units[side().heroEntityId];
  const objective = () => frame.map.zones[zoneId];
  const unitIds = () => selected.filter(id=>entities().units[id]?.hp>0);
  const primary = () => entities().units[selected[0]] ?? entities().structures[selected[0]];
  printStamps(hud);

  function radio(text) {
    clearTimeout(timeout);
    write(toast,text);
    toast.hidden = false;
    timeout = setTimeout(() => {toast.hidden = true;},2800);
  }
  const read = () => frame;
  const desk=client && defenseDesk({client,factionId,frame:read,submit});
  const {request,receive} = commandPort(read,factionId,desk?.submit??submit,radio);
  const works = workOrders(request,radio);
  const site = () => siteStatus(frame,factionId,selected)?.site;
  const work = id => clearanceStatus(frame,factionId,selected,id);
  function clearRoad(append,id) {
    if (direct() || placement || inPanel() || editable()) return;
    dispatchClearance(work(id),append,request,radio);
  }
  const layers = projection(view,nav,factionId);
  const bind = (kind,id) => {binding[kind]=id;};
  const plans = workshop({faction:side,entities,request,bind,radio,close:closePanels});
  const panels = dispatchPanels({factionId,rosters,frame:read,request,radio,close:closePanels});
  const archives = room ? seatPanel(room,read,factionId,rosters) : archivePanel(host,rosters,read);
  if(!room) offerRoom(factionId);
  const channel = client && terminal({client,desk,frame:read,factionId,objective,request,radio,close:closePanels,
    focus:pos=>{reportFocus=pos;}});
  const tray = deck({factionId,units,hero,select,swap,build,quick,cast,pending:works.pending});

  function select(ids,add=false) {
    const allowed = ids.filter(id=>(entities().units[id] ?? entities().structures[id])?.factionId===factionId);
    if (!allowed.length) return;
    selected = add ? [...new Set([...unitIds(),...allowed])] : allowed;
  }
  function command(order,extra,queue=false) {
    const ids = unitIds();
    if (!ids.length) return radio('请先选择一个在场班组。');
    const feedback = order==='capture' ? result => {
      if (!result.ok) return;
      zoneId = extra.targetId;
      const zone = objective();
      radio((queue ? '后续目标' : '队伍出发')+' · '+(zone.node?.name ?? zone.name)+'。点节点名定位。');
    } : undefined;
    request('UNIT_ORDER',{unitIds:ids,order,...extra,queue},feedback);
  }
  function release() {
    if (held.size && direct()) request('HERO_CONTROL',{moveVec:{x:0,z:0}});
    held.clear();
    drag = null;
    aimDirty = false;
  }
  function cancelPlacement() {
    placement = null;
    preview = null;
    visible(get('build-hint'),false);
    canvas.style.cursor = '';
  }
  function closePanels() {
    if (channel?.panel.contains(document.activeElement)) document.activeElement.blur();
    for (const win of hud.querySelectorAll('.win')) win.hidden = true;
    channel?.panel.classList.remove('open');
    for (const key of hud.querySelectorAll('[aria-expanded]')) key.setAttribute('aria-expanded','false');
    if (editable()) document.activeElement.blur();
  }
  function panel(id,button,target) {
    if (button && get(button).disabled) return radio(get(button).title);
    release();
    cancelPlacement();
    const win = get(id), show = win.hidden;
    closePanels();
    if (!show) return;
    if (win===plans.panel) {
      toast.hidden=true;
      plans.open(target);
    }
    else {
      if (id==='beacon-popover') panels.reset();
      win.hidden = false;
      get(button).setAttribute('aria-expanded','true');
      if (id==='deployment-panel') {
        toast.hidden=true;
        archives.show();
      }
      if (win===channel?.panel) {
        win.classList.add('open');
        channel.open();
      }
    }
  }
  function swap() {
    release();
    cancelPlacement();
    closePanels();
    request('HERO_CONTROL',direct()?{}:{moveVec:{x:0,z:0}});
  }
  function aim() {
    if (!cursor) return hero().aimPos;
    return aimedPoint(rig,frame,factionId,cursor);
  }
  function lowerSight() {
    aimDirty = false;
    const {x,z} = hero();
    request('HERO_CONTROL',{aimPos:{x,z}},result => {
      if (result.ok) {
        targetId = null;
        sighted = false;
        radio('瞄准已解除。');
      }
    });
  }
  function cast(slot) {
    const payload = {castSlot:slot,aimPos:aim()};
    if (slot==='R' && hero().skills.R.id==='resonance') payload.audioMod = tray.audio();
    request('HERO_CONTROL',payload);
  }
  function quick(order) {
    const payload = {order};
    if (order==='focus_target') {
      const hostile = entities().units[targetId] ?? entities().structures[targetId];
      if (!hostile || hostile.lastSeenTick<frame.meta.tick) return radio('尚未锁定敌方目标，请先点选视野内的敌军。');
      payload.targetId = targetId;
    }
    request('SQUAD_QUICK_ORDER',payload);
  }
  function build(kind) {
    if (placement===binding[kind]) return cancelPlacement();
    closePanels();
    placement = binding[kind];
    preview = null;
    needsPick = true;
    visible(get('build-hint'),true);
    write(get('build-hint'),findBlueprint(side(),placement).name+' · 左键开工，右键取消');
    canvas.style.cursor = 'cell';
  }
  function pick(at) {
    const hit = view.ground(at.x,at.y);
    if (!hit) return {message:'落点越过警戒线，请在校内选点。'};
    if (hit.kind==='cover') return {message:'建筑遮住落点，请改选空地或切至正北。'};
    const [x,,z] = hit.pos;
    return {pos:{x,z}};
  }
  function previewAt(at) {
    const {pos,message} = pick(at);
    if (pos) {
      const spec = findBlueprint(side(),placement);
      const stats = blueprintStats(spec);
      const result = previewBuild(frame,factionId,placement,pos,nav);
      preview = {pos,result,stats};
      write(get('build-hint'),buildQuote(spec,stats,result,result.ok && forecastLoad(frame,factionId,spec)));
    } else {
      preview = null;
      write(get('build-hint'),message);
    }
    needsPick = false;
  }
  function deploy(at) {
    const {pos,message} = pick(at);
    if (!pos) return radio(message);
    works.place(placement,pos,id=>{
      select([id]);
      cancelPlacement();
    });
  }
  function updateDial() {
    const top = syncCameraBearing(rig,turn,get('bearing'),get('turn-step'))==='north';
    if (top) turn.title = '正北俯瞰固定方位，切回斜角后可转向。';
    north.setAttribute('aria-pressed',String(top));
    write(north,top ? '斜角' : '正北');
    view.invalidate();
    needsPick = true;
  }
  north.onclick = () => {
    rig.setAnglePreset(rig.anglePreset==='north' ? 'dimetric' : 'north');
    updateDial();
  };
  turn.onclick = () => {rig.turnDimetric();updateDial();};
  get('camera-home').onclick = () => view.focus(direct() ? hero() : primary() ?? hero());
  get('pause').onclick = () => {
    release();
    request('SET_PAUSED',{paused:!frame.meta.paused});
  };
  get('blueprint-open').onclick = () => panel('blueprint-workshop');
  get('retrofit').onclick = () => {
    if (!site() && !placement && !inPanel()) panel('blueprint-workshop',null,selected[0]);
  };
  get('clear-road').onclick = event => clearRoad(event.shiftKey);
  get('clear-focus').onclick = () => {
    if (inPanel() || editable() || direct()) return;
    const site = work()?.site;
    if (site) view.focus(site);
  };
  get('site-focus').onclick = () => {
    const active=site();
    if (active && !inPanel() && !editable()) {
      select([active.id]);
      view.focus(active);
    }
  };
  function removeStructure(unfinished) {
    if (direct() || inPanel() || editable() || placement) return;
    const target = unfinished ? site() : entities().structures[selected[0]];
    if (target && Boolean(target.construction)===unfinished) works.remove(target);
  }
  get('site-cancel').onclick = () => removeStructure(true);
  get('demolish').onclick = () => removeStructure(false);
  get('deployment').onclick = () => panel('deployment-panel','deployment');
  if(channel) get('mcp-open').onclick = () => panel('mcp-terminal','mcp-open');
  get('beacon-mini').onclick = () => panel('beacon-popover','beacon-mini');
  get('next-zone').onclick = () => {
    zoneId = objectives[(objectives.indexOf(zoneId)+1)%objectives.length];
  };
  get('focus-zone').onclick = () => view.focus(objective());
  get('capture').onclick = event => command('capture',{targetId:zoneId},event.shiftKey);

  function attack(enemy,queue=false) {
    targetId = enemy.id;
    if (!direct()) command('attack_move',{targetId},queue);
    else request('UNIT_ORDER',{unitIds:[hero().id],order:'attack_move',targetId,queue:false});
  }
  canvas.addEventListener('pointerdown', event => {
    if (editable() || inPanel()) {
      event.preventDefault();
      if (event.button===0 && editable()) document.activeElement.blur();
      return;
    }
    if (event.button!==0) return;
    const at = pointer(event);
    if (placement) return deploy(at);
    if (direct()) {
      const {unit,structure} = hitTarget(rig,frame,at);
      const enemy = unit ?? structure;
      cursor = at;
      sighted = true;
      if (enemy && enemy.factionId!==factionId) attack(enemy);
      else request('HERO_CONTROL',{aimPos:aim()});
      return;
    }
    drag = {start:at,end:at};
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove',event => {
    if (inPanel() || editable()) return;
    cursor = pointer(event);
    if (drag) drag.end=cursor;
    if (placement) needsPick = true;
    else if (direct()) aimDirty = true;
  });
  canvas.addEventListener('pointercancel',release);
  canvas.addEventListener('pointerup',event => {
    if (!drag || event.button!==0) return;
    const {start} = drag, end = pointer(event);
    drag = null;
    if (Math.hypot(end.x-start.x,end.y-start.y)>5) {
      select(rectangleUnits(rig,units(),start,end),event.shiftKey);
      return;
    }
    const {unit,structure,zone} = hitTarget(rig,frame,end);
    const entity = unit ?? structure;
    if (entity?.factionId===factionId) select([entity.id],!structure && event.shiftKey);
    else if (entity) targetId = entity.id;
    else if (zone) zoneId = zone.id;
  });
  canvas.addEventListener('contextmenu',event => {
    event.preventDefault();
    if (editable() || inPanel()) return;
    if (placement) return cancelPlacement();
    if (direct()) return lowerSight();
    const at = pointer(event);
    const {unit,structure,zone} = hitTarget(rig,frame,at);
    const target = unit ?? structure;
    if (target && target.factionId!==factionId) return attack(target,event.shiftKey);
    if (structure?.construction) {
      select([structure.id]);
      return radio('工地已选中。点撤工回收建材，完工后可改装。');
    }
    if (zone) return command('capture',{targetId:zone.id},event.shiftKey);
    if (structure && structure.hp<structure.maxHp) return command('repair',{targetId:structure.id},event.shiftKey);
    if (unit && !selected.includes(unit.id)) return command('follow',{targetId:unit.id},event.shiftKey);
    const {pos,message} = pick(at);
    if (!pos) return radio(message);
    const site = barrierAt(frame,nav,pos);
    if (site) return clearRoad(event.shiftKey,site.id);
    command('move',{targetPos:pos},event.shiftKey);
  });
  canvas.addEventListener('wheel',event => {
    event.preventDefault();
    if (editable() || inPanel()) return;
    view.zoom(event.deltaY,event.clientX,event.clientY);
    needsPick = true;
  },{passive:false});

  function recall(number,set,time) {
    if (set) return groups.set(number,unitIds());
    const preset = groups.get(number) ?? [units()[number-1]?.id];
    select(preset);
    if (!direct() && number===lastGroup && time-lastTap<330 && primary()) view.focus(primary());
    lastGroup = number;
    lastTap = time;
  }
  const overHud = () => hud.querySelector(':scope > :hover')!==null;
  const inPanel = () => hud.querySelector('.win:not([hidden])')!==null;
  function moveHero() {
    const vector = movement(held,rig);
    request('HERO_CONTROL',{moveVec:vector});
  }
  for (const item of hud.children) item.addEventListener('pointerenter',release);
  hud.addEventListener('focusin',() => {if (editable()) release();});
  hud.addEventListener('contextmenu',event => event.preventDefault());
  hud.addEventListener('wheel',event => {
    event.stopPropagation();
    if (!event.target.closest('.win')) event.preventDefault();
  },{passive:false});
  window.addEventListener('blur',release);
  document.addEventListener('visibilitychange',release);
  window.addEventListener('keydown',event => {
    const code = event.code;
    if (event.isComposing || event.altKey || event.metaKey) return;
    if (hud.hidden || archives.dialog?.open) return;
    if (code==='Escape' && !event.repeat) {
      if (placement) cancelPlacement();
      else if (channel && !channel.panel.hidden) closePanels();
      else if (direct() && (sighted || hero().focusId) && !frame.meta.paused && !editable() && !overHud()) lowerSight();
      else if (inPanel()) closePanels();
      else if (!overHud() && !editable()) get('pause').click();
      return;
    }
    if (channel && !channel.panel.hidden) {
      if (/^F[123]$/.test(code) || code==='Tab') event.preventDefault();
      if (code==='KeyT' && !editable() && !event.repeat) closePanels();
      return;
    }
    if (editable()) return;
    if (overHud()) {
      if (code==='Space') event.preventDefault();
      return;
    }
    if (event.repeat) {
      if (code==='Tab' || code==='Space' || /^F[123]$/.test(code)) event.preventDefault();
      return;
    }
    if (code==='KeyB') return panel('blueprint-workshop');
    if (code==='KeyL') return panel('beacon-popover','beacon-mini');
    if (channel && code==='KeyT' && !event.ctrlKey) {
      event.preventDefault();
      return panel('mcp-terminal','mcp-open');
    }
    if (inPanel()) return;
    if (/^Digit[1-4]$/.test(code)) {
      event.preventDefault();
      return recall(Number(code.at(-1)),event.ctrlKey,event.timeStamp);
    }
    if (event.ctrlKey) return;
    if (code==='KeyC' && !direct() && !placement) {
      event.preventDefault();
      return clearRoad(event.shiftKey);
    }
    if (movementKeys.has(code)) {
      event.preventDefault();
      held.add(code);
      if (direct()) moveHero();
      return;
    }
    if (code==='Tab' || code==='Space') {
      event.preventDefault();
      swap();
    } else if (/^Key[QER]$/.test(code)) {
      if (direct()) cast(code.at(-1));
      else build({KeyQ:'turret',KeyE:'relay',KeyR:'cover'}[code]);
    } else if (code.startsWith('Shift') && direct()) cast('Shift');
    else if (/^F[123]$/.test(code)) {
      event.preventDefault();
      const n = Number(code.at(-1));
      if (direct()) quick(quickOrders[n-1]);
      else recall(n,false,event.timeStamp);
    }
  });
  window.addEventListener('keyup',event => {
    if (held.delete(event.code) && direct()) moveHero();
  });

  function project(snapshot,results) {
    const wasDirect = direct(), priorTick = frame.meta.tick, previous = primary();
    frame = snapshot;
    if (direct()!==wasDirect) {
      held.clear();
      sighted=false;
      targetId=null;
      drag=null;
      aimDirty=false;
      if (!direct() && primary()) view.focus(primary());
    }
    selected = selected.filter(id=>(entities().units[id] ?? entities().structures[id])?.hp>0);
    if (!selected.length) selected = units().filter(u=>u.hp>0).slice(0,1).map(u=>u.id);
    receive(results);
    if (frame.meta.tick!==priorTick) {
      const placed=previous?.construction && entities().structures[previous.id];
      if (placed && !placed.construction && !direct() && !inPanel() && !placement) {
        radio(placed.blueprint.name+'已完工 · '+(placed.powered ? '已接电，可现场改装。' : '请恢复供电。'));
      }
      const done = units().find(u=>u.lastClearance?.tick===frame.meta.tick)?.lastClearance;
      if (done) radio('路障已清除 · 回收建材 +'+done.scrap+'。');
    }
    tray.project(frame,selected,objective(),binding,placement);
    panels.project();
    archives.project();
    channel?.project(results);
    if (placement && cursor && !overHud()) needsPick = true;
  }
  function pan(dt) {
    if (reportFocus) {
      view.follow(reportFocus,dt);
      if (held.size || Math.hypot(reportFocus.x-rig.target[0],reportFocus.z-rig.target[2])<.02) reportFocus=null;
    } else if (direct()) {
      view.follow(hero(),dt);
      if (aimDirty && !frame.meta.paused && !inPanel() && !overHud()) {
        aimDirty=false;
        request('HERO_CONTROL',{aimPos:aim()});
      }
    } else if (held.size) {
      if (overHud() || editable()) return release();
      const key = (a,b) => Number(held.has(a)||held.has(b));
      const x = key('KeyA','ArrowLeft')-key('KeyD','ArrowRight');
      const y = key('KeyW','ArrowUp')-key('KeyS','ArrowDown');
      const length = Math.hypot(x,y);
      if (length) view.pan(x*dt/length,y*dt/length);
    }
    if (placement && cursor && needsPick && !overHud()) previewAt(cursor);
  }
  function paint() {
    layers.render(frame,{drag,build:preview,selected,targetId,sighted});
  }
  project(initial,[]);
  updateDial();
  return {project,pan,paint,release,radio,selected:()=>selected};
}
