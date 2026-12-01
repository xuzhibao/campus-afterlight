import './rts.css';
import layout from '../campus-layout.json';
import { createRuntime, createWorld } from '../../game/sim/campus-rts.js';
import { OPPONENT_ID } from '../../game/sim/rts-encounter.js';
import { decodeCampusMap } from '../../game/sim/campus-map.js';
import { makeRtsStore } from '../../game/persistence/rts-save.js';
import { createScene } from './scene.js';
import { createHud } from './hud.js';
import {
  createRtsCoordinator,
  findClosestProjected,
  selectInBox,
} from './coordinator.js';

const get = id => document.getElementById(id);
const notice = m => { get('notice').textContent = m; };
const status = m => { get('map-status').textContent = m; };

const params = new URLSearchParams(location.search);
const drill = params.get('encounter') === '1';
const debug = params.get('debug') === '1';
const requestedQuality = params.get('quality') || undefined;

if (drill) {
  get('drill-mode').textContent = '和平切片';
  get('drill-mode').href = './campus-rts.html';
  get('attack').hidden = false;
}

const canvas = get('map');
const selectionBox = get('selection-box');
const orderButtons = ['search', 'haul', 'build', 'purify', 'recover', 'hold', 'stop', ...(drill ? ['attack'] : [])];
for (const key of [...orderButtons, 'pause', 'save', 'load']) get(key).disabled = true;

async function start() {
  const map = await decodeCampusMap(layout.navigation);
  const store = makeRtsStore({
    getItem: k => localStorage.getItem(k),
    setItem: (k, v) => localStorage.setItem(k, v),
  }, { drill });

  const initialRuntime = createRuntime(map, createWorld(drill ? 'campus-rts-drill' : 'campus-rts-m1', { drill }));
  const selection = new Set(['lin']);
  let coordinator = null;
  let drag = null;

  const hud = createHud({
    doc: document,
    canvas,
    orderButtons,
    drill,
    debug,
    onPickUnit: (id, extend) => coordinator?.setSelection([id], extend),
  });

  const display = createScene(canvas, layout, status, {
    quality: requestedQuality,
    onViewChange: () => coordinator?.markViewDirty(),
    onSceneChange: info => coordinator?.markSceneDirty(true, info),
  });

  const initialModelState = display.getModelState();
  coordinator = createRtsCoordinator({
    runtime: initialRuntime,
    draw: (obs, sel) => display.draw(obs, sel),
    renderUi: (obs, sel, focus) => hud.render(obs, sel, focus),
    selection,
    focus: 'lin',
    drill,
    quality: display.getQuality(),
    hidden: document.hidden,
    modelMode: initialModelState.modelMode,
    onQualityChange: q => display.setQuality(q, { silent: true }),
  });

  hud.initCrew(coordinator.getObservation().units);

  function send(type, target = {}, queue = false) {
    if (!selection.size) {
      notice('先选择队员。');
      return;
    }
    const result = coordinator.submitCommand({ unitIds: [...selection], type, target, queue });
    notice(result.accepted ? (coordinator.isPaused() ? '暂停中，命令已排队。' : '已提交命令。') : '命令无效。');
  }

  const purposes = {
    search: ['Search', { site: 'dining' }],
    haul: ['Haul', { from: 'dining', to: 'dorm', item: 'campus.quest.filter_core', maxQuantity: 1 }],
    build: ['Build', {}],
    purify: ['Purify', {}],
    recover: ['Recover', {}],
    attack: ['Attack', { actorId: OPPONENT_ID }],
    hold: ['Hold', {}],
    stop: ['Stop', {}],
  };

  for (const name of orderButtons) {
    get(name).addEventListener('click', e => send(...purposes[name], name !== 'attack' && e.shiftKey));
  }

  get('pause').addEventListener('click', () => coordinator.togglePaused());
  get('save').addEventListener('click', () => {
    notice(store.save(coordinator.snapshot()) ? 'RTS 档案已保存。' : '存档失败，当前战局未丢失。');
  });
  get('load').addEventListener('click', () => {
    const res = store.load();
    if (!res.world) {
      notice(res.ok ? '没有 RTS 存档。' : 'RTS 存档损坏，当前战局不变。');
      return;
    }
    coordinator.replaceRuntime(createRuntime(map, res.world), { preservePaused: true });
    notice(res.recovered ? '已从 RTS 备份读档。' : 'RTS 档案已载入。');
  });

  document.addEventListener('visibilitychange', () => {
    coordinator.setHidden(document.hidden);
  });

  const coords = (e, rect = canvas.getBoundingClientRect()) => ({
    x: e.clientX - rect.left,
    y: e.clientY - rect.top,
  });

  function drawBox(a, b) {
    selectionBox.hidden = false;
    Object.assign(selectionBox.style, {
      left: `${Math.min(a.x, b.x)}px`,
      top: `${Math.min(a.y, b.y)}px`,
      width: `${Math.abs(a.x - b.x)}px`,
      height: `${Math.abs(a.y - b.y)}px`,
    });
  }

  canvas.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    const rect = canvas.getBoundingClientRect();
    drag = { start: coords(e, rect), id: e.pointerId, rect };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', e => {
    if (drag) drawBox(drag.start, coords(e, drag.rect));
  });

  function cancelDrag() {
    drag = null;
    selectionBox.hidden = true;
  }

  canvas.addEventListener('pointercancel', cancelDrag);
  canvas.addEventListener('lostpointercapture', cancelDrag);
  canvas.addEventListener('pointerup', e => {
    if (!drag) return;
    const { start: a, rect } = drag;
    const b = coords(e, rect);
    cancelDrag();
    display.beginInputQuery();
    const candidates = coordinator.getObservation().units;
    let projections = 0;
    const project = entity => {
      projections++;
      return display.screen(entity);
    };
    if (Math.hypot(a.x - b.x, a.y - b.y) < 6) {
      const u = findClosestProjected(candidates, b, 16, project);
      coordinator.recordQueryProjections(projections);
      coordinator.setSelection(u ? [u.id] : [], e.shiftKey);
      return;
    }
    const selected = selectInBox(candidates, a, b, project);
    coordinator.recordQueryProjections(projections);
    coordinator.setSelection(selected, e.shiftKey);
  });

  canvas.addEventListener('contextmenu', e => {
    e.preventDefault();
    display.beginInputQuery();
    const p = coords(e);
    const s = coordinator.getObservation();
    let projections = 0;
    const project = entity => {
      projections++;
      return display.screen(entity);
    };
    const enemy = findClosestProjected(s.encounter?.foes ?? [], p, 14, project);
    if (enemy) {
      coordinator.recordQueryProjections(projections);
      return send(...purposes.attack, false);
    }
    const site = findClosestProjected(s.sites, p, 16, project);
    coordinator.recordQueryProjections(projections);
    if (site?.id === 'dining') return send(...purposes[site.seen ? 'haul' : 'search'], e.shiftKey);
    if (site?.id === 'dorm') return send(...purposes[s.purifier ? 'purify' : 'build'], e.shiftKey);
    const destination = display.world(p.x, p.y);
    if (destination) send('Move', destination, e.shiftKey);
  });

  canvas.addEventListener('wheel', e => {
    e.preventDefault();
    display.zoom(e.deltaY > 0 ? 1.10 : 0.91);
  }, { passive: false });

  window.addEventListener('keydown', e => {
    if (e.code === 'Space' && !e.repeat && !e.target.closest?.('button,a,input')) {
      e.preventDefault();
      coordinator.togglePaused();
    }
    const offset = { ArrowLeft: [-13, 0], ArrowRight: [13, 0], ArrowUp: [0, -13], ArrowDown: [0, 13] }[e.key];
    if (offset) {
      e.preventDefault();
      display.pan(...offset);
    }
  });

  window.__campusRts = Object.freeze({
    getDiagnostics: () => coordinator.getDiagnostics(),
    getQuality: () => coordinator.getQuality(),
    setQuality: q => coordinator.setQuality(q),
  });

  for (const key of ['pause', 'save', 'load']) get(key).disabled = false;

  function frame(now) {
    coordinator.step(now);
    if (debug) hud.updateDiagnostics(coordinator.getDiagnostics(), now);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

start().catch(e => {
  status('RTS 未能启动');
  notice(e.message);
  console.error(e);
});
