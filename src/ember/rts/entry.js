import { createMapLabels } from './map-labels.js';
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
const routeMode = !drill && params.get('routes') === '1';
const rawPressure = params.get('pressure')?.trim().toLowerCase();
const pressure = routeMode && (rawPressure === 'calm' || rawPressure === 'busy') ? rawPressure : null;
const debug = params.get('debug') === '1';
const requestedQuality = params.get('quality') || undefined;

const ROUTE_SPECS = {
  quick: {
    label: '快捷路线',
    buttonLabel: '直达',
    hint: '路更短',
    summary: '快捷路线（直达）：去程总长 299.91、暴露 207.62；返程总长 301.65、暴露 200.65。',
  },
  covered: {
    label: '遮蔽路线',
    buttonLabel: '遮蔽',
    hint: '少暴露',
    summary: '遮蔽路线（经 x/z (-26, 486)）：去程总长 340.89、暴露 42.49；返程总长 342.63、暴露 46。',
  },
};
const ROUTE_NOTE = '预校验标准站点起点估算（单一公开假设观察点 x/z (70, 330)）：基于真实走路与假设观察点视线，不是战斗伤害，不代表任意队员当前站位或真实威胁；仅对新下达的搜索食堂/运回滤芯命令生效。';
const PRESSURE_LABELS = { calm: '平静', busy: '密集' };
const PRESSURE_ROUTE_NOTE = '以上为起点估算（仅新命令）；实时扫描压力另计，仅触发移速惩罚不伤血。';

if (drill) {
  get('drill-mode').textContent = '返回和平切片';
  get('drill-mode').href = './campus-rts.html';
  get('attack').hidden = false;
}

let nextRouteId = 'quick';
const routeButtons = new Map();
let routeSelection = null;
let lastRouteReceipt = '';
let routeEstimate = null;
let pressureStatus = null;
let lastPressureText = '';
let lastPressureDiscrete = '';
let lastPressureUpdateMs = -Infinity;
const selectedRouteId = () => nextRouteId;
const fmtMetric = value => (Number.isFinite(value) ? String(Math.round(value * 10) / 10) : '0');
const fmtThreshold = value => (Number.isFinite(value) ? String(Math.round(value * 100) / 100) : '0');
function routeModeHref(nextPressure = null) {
  const next = new URLSearchParams();
  next.set('routes', '1');
  if (nextPressure) next.set('pressure', nextPressure);
  if (debug) next.set('debug', '1');
  if (requestedQuality) next.set('quality', requestedQuality);
  return `./campus-rts.html?${next.toString()}`;
}
function renderRouteEstimate(acceptedText) {
  if (!routeEstimate) return;
  if (acceptedText) lastRouteReceipt = acceptedText;
  const spec = ROUTE_SPECS[selectedRouteId()];
  const note = pressure ? PRESSURE_ROUTE_NOTE : ROUTE_NOTE;
  routeEstimate.textContent = lastRouteReceipt
    ? `${spec.summary} ${lastRouteReceipt}。${note}`
    : `${spec.summary} ${note}`;
}

function pickRoute(id) {
  if (!routeButtons.has(id)) return;
  nextRouteId = id;
  for (const [key, { button, mark }] of routeButtons) {
    const selected = key === id;
    button.setAttribute('aria-pressed', String(selected));
    mark.hidden = !selected;
  }
  routeSelection.textContent = `已选${ROUTE_SPECS[id].buttonLabel}。只影响新下达的搜索和运回命令。`;
  renderRouteEstimate();
}

function renderPressureStatus(obs, sel) {
  if (!pressureStatus) return;
  const scan = obs?.scan;
  if (!scan) {
    if (lastPressureText) {
      pressureStatus.textContent = '';
      lastPressureText = '';
      lastPressureDiscrete = '';
    }
    return;
  }
  const units = obs.units ?? [];
  const selectedUnits = units.filter(u => sel?.has(u.id));
  const shownUnits = selectedUnits.length ? selectedUnits : units;
  const discreteKey = [
    scan.profile,
    scan.exposedCount,
    scan.warnedCount,
    scan.slowedCount,
    shownUnits.map(u => {
      const st = scan.units?.[u.id];
      return `${u.id}:${st?.los ? 1 : 0}${st?.warned ? 1 : 0}${st?.slowed ? 1 : 0}`;
    }).join(','),
  ].join('|');
  const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
  if (discreteKey === lastPressureDiscrete && now - lastPressureUpdateMs < 250) return;
  const profileLabel = PRESSURE_LABELS[scan.profile] || scan.profile;
  const maxHeat = fmtThreshold(scan.maxHeat);
  const summary = [`暴露 ${scan.exposedCount}`];
  if (scan.warnedCount > 0) summary.push(`预警 ${scan.warnedCount}`);
  if (scan.slowedCount > 0) summary.push(`减速 ${scan.slowedCount}（55%）`);
  const crewText = shownUnits.map(u => {
    const st = scan.units?.[u.id];
    const flags = [st?.los ? '暴露' : '遮蔽'];
    if (st?.warned) flags.push('预警');
    if (st?.slowed) flags.push('减速至 55%');
    return `${u.name || u.id} 热度 ${fmtMetric(st?.heat ?? 0)}/${maxHeat}（${flags.join('·')}）`;
  }).join('；');
  const nextText = `扫描压力（${profileLabel}）：${summary.join('、')}。${crewText ? `${crewText}。` : ''}建筑遮挡可降温；选遮蔽路线重发可避开。`;
  lastPressureDiscrete = discreteKey;
  lastPressureUpdateMs = now;
  if (nextText !== lastPressureText) {
    pressureStatus.textContent = nextText;
    lastPressureText = nextText;
  }
}

if (routeMode) {
  const orders = document.querySelector('.rts-orders');
  if (orders) {
    const box = document.createElement('div');
    box.className = 'rts-route-controls';
    const label = document.createElement('p');
    label.id = 'route-choice-title';
    label.className = 'rts-route-title';
    label.textContent = '选一条路线';
    const choices = document.createElement('div');
    choices.id = 'route-choice';
    choices.className = 'rts-route-choices';
    choices.setAttribute('role', 'group');
    choices.setAttribute('aria-labelledby', label.id);
    for (const [id, spec] of Object.entries(ROUTE_SPECS)) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'rts-route-choice';
      button.dataset.route = id;
      const name = document.createElement('strong');
      name.textContent = spec.buttonLabel;
      const hint = document.createElement('span');
      hint.className = 'rts-route-hint';
      hint.textContent = spec.hint;
      const mark = document.createElement('span');
      mark.className = 'rts-route-mark';
      mark.setAttribute('aria-hidden', 'true');
      mark.textContent = '已选';
      mark.hidden = true;
      button.append(name, hint, mark);
      button.addEventListener('click', () => pickRoute(id));
      choices.append(button);
      routeButtons.set(id, {button, mark});
    }
    routeSelection = document.createElement('p');
    routeSelection.id = 'route-selection';
    routeSelection.setAttribute('role', 'status');
    routeEstimate = document.createElement('p');
    routeEstimate.id = 'route-estimate';
    const pressureNav = document.createElement('p');
    pressureNav.className = 'rts-pressure-links';
    const pressureTitle = document.createElement('span');
    pressureTitle.textContent = '扫描压力演练：';
    pressureNav.append(pressureTitle);
    const addPressureLink = (href, text, current = false) => {
      const link = document.createElement('a');
      link.href = href;
      link.textContent = text;
      if (current) link.setAttribute('aria-current', 'page');
      pressureNav.append(link);
    };
    addPressureLink(routeModeHref('calm'), pressure === 'calm' ? '平静（当前）' : '平静', pressure === 'calm');
    pressureNav.append(' / ');
    addPressureLink(routeModeHref('busy'), pressure === 'busy' ? '密集（当前）' : '密集', pressure === 'busy');
    if (pressure) {
      pressureNav.append(' / ');
      addPressureLink(routeModeHref(null), '退出压力演练');
      pressureStatus = document.createElement('p');
      pressureStatus.id = 'pressure-status';
      pressureStatus.setAttribute('role', 'status');
      pressureStatus.setAttribute('aria-live', 'off');
      pressureStatus.setAttribute('aria-label', '扫描压力状态');
      box.append(label, choices, routeSelection, pressureNav);
      orders.before(box);
      orders.after(routeEstimate);
      const mission = document.getElementById('mission');
      if (mission) mission.before(pressureStatus);
      else box.append(pressureStatus);
    } else {
      box.append(label, choices, routeSelection, routeEstimate, pressureNav);
      orders.before(box);
    }
    pickRoute(nextRouteId);
  }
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
  }, { drill, routeMode, pressure });

  const initialRuntime = createRuntime(
    map,
    createWorld(
      drill ? 'campus-rts-drill' : routeMode ? (pressure ? `campus-rts-routes-${pressure}` : 'campus-rts-routes') : 'campus-rts-m1',
      { drill, routeMode, pressure },
    ),
  );
  const selection = new Set(['lin']);
  let coordinator = null;
  let drag = null;

  const hud = createHud({
    doc: document,
    canvas,
    orderButtons,
    drill,
    routeMode,
    debug,
    onPickUnit: (id, extend) => coordinator?.setSelection([id], extend),
  });

  const display = createScene(canvas, layout, status, {
    quality: requestedQuality,
    onViewChange: () => coordinator?.markViewDirty(),
    onSceneChange: info => coordinator?.markSceneDirty(true, info),
  });

  const mapLabels = createMapLabels(get('map-labels'),canvas);
  const initialModelState = display.getModelState();
  coordinator = createRtsCoordinator({
    runtime: initialRuntime,
    draw: (obs, sel) => {
      const metrics = display.draw(obs, sel);
      if (metrics) mapLabels.draw(obs, sel, display.screen);
      return metrics;
    },
    renderUi: (obs, sel, focus) => {
      hud.render(obs, sel, focus);
      renderPressureStatus(obs, sel);
    },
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
    const useRoute = routeMode && ((type === 'Search' && target?.site === 'dining') || type === 'Haul');
    const routeId = useRoute ? selectedRouteId() : undefined;
    const commandTarget = routeId ? { ...target, routeId } : target;
    const result = coordinator.submitCommand({ unitIds: [...selection], type, target: commandTarget, queue });
    if (result.accepted && routeId) {
      const route = ROUTE_SPECS[routeId];
      const actionLabel = type === 'Search' ? '搜索食堂' : '运回滤芯';
      notice(coordinator.isPaused() ? `暂停中，新命令已排队：${actionLabel}（${route.label}）。` : `已提交新命令：${actionLabel}（${route.label}）。`);
      renderRouteEstimate(`最近已受理新命令：${actionLabel}（${route.label}）`);
      return;
    }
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
    lastPressureUpdateMs = -Infinity;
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
    if (e.code === 'Space' && !e.repeat && !e.target.closest?.('button,a,input,select')) {
      e.preventDefault();
      coordinator.togglePaused();
    }
    const offset = { ArrowLeft: [-13, 0], ArrowRight: [13, 0], ArrowUp: [0, -13], ArrowDown: [0, 13] }[e.key];
    if (offset && !e.target.closest?.('select')) {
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
