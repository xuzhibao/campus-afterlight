import './field.css';
import icons from '../icons.json';
import {syncCameraBearing} from '../camera-bearing.js';
import {pixelFromWorld} from '../tiled-campus.js';

const get = id => document.getElementById(id);
function write(node, value) {
  if (node.textContent !== value) node.textContent = value;
}

export function mountField(view, initial, actor, submit) {
  const {rig,canvas} = view;
  const {id: actorId, factionId} = actor;
  const hud = get('hud'), turn = get('camera-turn'), north = get('camera-north');
  const pause = get('pause'), toast = get('toast'), position = get('crew-position');
  const state = get('crew-state'), power = get('power');
  const held = new Set();
  let frame = initial, serial = 0, timeout;
  hud.dataset.faction = factionId;
  get('crew-plate').src = icons.wrench;

  function radio(text) {
    clearTimeout(timeout);
    write(toast,text);
    toast.hidden = false;
    timeout = setTimeout(() => { toast.hidden = true; }, 2800);
  }
  function request(type,payload) {
    const result = submit({seq: ++serial, tick: frame.meta.tick+1, factionId, actorId, type, payload});
    if (!result.ok) radio(result.message);
    else if (type === 'UNIT_ORDER' && frame.meta.paused) radio('指令已排队，继续后出发。');
  }
  function project(snapshot, results) {
    frame = snapshot;
    const unit = frame.entities.units[actorId];
    const {paused} = frame.meta;
    const {powerUsed, powerProduced} = frame.factions[factionId].resources;
    const status = frame.factions[factionId].powerRate < 1 ? 'overload' : powerProduced ? 'ok' : 'low';
    if (hud.dataset.powerState !== status) hud.dataset.powerState = status;
    write(power, powerUsed + ' / ' + powerProduced);
    write(state, paused ? '暂停' : unit.path.length ? '行进' : '待命');
    write(position,pixelFromWorld(unit.x,unit.z).map(Math.round).join(' · '));
    write(pause,paused ? '继续' : '暂停');
    if (pause.ariaPressed !== String(paused)) pause.setAttribute('aria-pressed',String(paused));
    for (const result of results) {
      if (result.factionId === factionId && !result.ok) radio(result.message);
    }
  }
  function updateDial() {
    const top = syncCameraBearing(rig,turn,get('bearing'),get('turn-step')) === 'north';
    if (top) turn.title = '正北俯瞰固定方位，切回斜角后可转向。';
    north.setAttribute('aria-pressed',String(top));
    write(north,top ? '斜角' : '正北');
    view.invalidate();
  }
  north.onclick = () => {
    rig.setAnglePreset(rig.anglePreset === 'north' ? 'dimetric' : 'north');
    updateDial();
  };
  turn.onclick = () => { rig.turnDimetric(); updateDial(); };
  get('camera-home').onclick = () => view.focus(frame.entities.units[actorId]);
  pause.onclick = () => request('SET_PAUSED',{paused:!frame.meta.paused});

  canvas.addEventListener('contextmenu', event => {
    event.preventDefault();
    const hit = view.ground(event.clientX,event.clientY);
    if (!hit) return radio('落点越过警戒线，请在校内选点。');
    if (hit.kind==='cover') return radio('建筑遮住落点，请改选空地或切至正北。');
    const [x,,z] = hit.pos;
    request('UNIT_ORDER',{unitIds:[actorId],order:'move',targetPos:{x,z},queue:event.shiftKey});
  });
  canvas.addEventListener('wheel', event => {
    event.preventDefault();
    view.zoom(event.deltaY,event.clientX,event.clientY);
  }, {passive:false});

  // The HUD root is transparent to the battlefield. Its visible children
  // capture their own pointer events, including a wheel over a disabled key.
  const clear = () => held.clear();
  for (const panel of hud.children) panel.addEventListener('pointerenter',clear);
  for (const type of ['wheel','contextmenu']) {
    hud.addEventListener(type,event => event.preventDefault(),{passive:false});
  }
  window.addEventListener('blur',clear);
  document.addEventListener('visibilitychange',clear);
  const movement = new Set(['KeyA','KeyD','KeyW','KeyS','ArrowLeft','ArrowRight','ArrowUp','ArrowDown']);
  const inputOwnsFocus = () => document.activeElement.matches('input,textarea,select,[contenteditable=true]') ||
    hud.querySelector(':scope > :hover') !== null;
  window.addEventListener('keydown',event => {
    if (event.ctrlKey || event.altKey || event.metaKey || event.isComposing || inputOwnsFocus()) return;
    if (movement.has(event.code)) {
      event.preventDefault();
      held.add(event.code);
    }
    if (event.code === 'Escape' && !event.repeat) pause.click();
  });
  window.addEventListener('keyup', event => held.delete(event.code));
  function pan(dt) {
    if (!held.size) return;
    if (inputOwnsFocus()) return clear();
    const key = (a,b) => Number(held.has(a) || held.has(b));
    const x = key('KeyA','ArrowLeft') - key('KeyD','ArrowRight');
    const y = key('KeyW','ArrowUp') - key('KeyS','ArrowDown');
    const length = Math.hypot(x,y);
    if (length) view.pan(x*dt/length, y*dt/length);
  }
  project(initial,[]);
  updateDial();
  return {project,pan};
}
