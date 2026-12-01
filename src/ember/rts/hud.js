import { itemLabels } from '../../game/sim/campus-rts.js';

const ACTION_LABELS = Object.freeze({
  Move: '行进',
  Search: '搜索',
  Haul: '搬运',
  Build: '安装',
  Purify: '净水',
  Recover: '回收',
});

function formatItems(rows) {
  return Object.entries(rows || {})
    .map(([k, n]) => `${itemLabels[k]} ×${n}`)
    .join(' · ');
}

function formatClock(gameMinutes) {
  const minutes = Math.floor(gameMinutes) % 1440;
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

const FILTER = 'campus.quest.filter_core';
const MISSION_STEPS = ['找滤芯', '带回宿舍', '安装净水器', '做出第一份净水'];

function drillMission(s) {
  if (s.encounter?.won) return '近战演练完成。训练档与和平档隔离。';
  if (s.encounter?.foes?.length) return '感染者在视野内。接近后，右键目标或点击「近战一击」。倒地队员不会自动恢复。';
  return '感染者暂未进入存活队员的视野。接近宿舍南侧寻找。';
}

function readMission(s, drill) {
  if (drill) return { step: -1, title: '近战演练', text: drillMission(s) };
  const dorm = s.sites.find(site => site.id === 'dorm');
  const dining = s.sites.find(site => site.id === 'dining');
  const carried = s.units.find(unit => (unit.cargo?.[FILTER] ?? 0) > 0);
  const recovered = (s.recovery?.[FILTER] ?? 0) > 0;
  const water = dorm?.items?.water ?? 0;
  // The sole filter cannot disappear: after the known dining chest is empty,
  // and nobody holds it, it is in dorm stock, on its bench, or already installed.
  const delivered = Boolean(s.purifier || recovered || dorm?.items?.[FILTER] ||
    (dining?.seen && dining.items && !dining.items[FILTER] && !carried));
  const found = Boolean(delivered || carried || dining?.items?.[FILTER]);
  const running = type => s.units.some(unit => unit.current === type);
  if (s.purifier && water > 0) return { step: 4, title: '首个净水任务完成 · 可继续沙盒', text: `宿舍已入库 ${water} 份净水。可以继续下令，自由行动。` };
  if (s.purifier) return { step: 3, title: '4/4 做出第一份净水', action: 'purify', label: '净水一份',
    text: running('Purify') ? '队员正在执行净水。净水入库才算完成。' : '净水器已装好。选人并点击「净水一份」。' };
  if (delivered) return { step: 2, title: '3/4 安装净水器', action: recovered ? 'recover' : 'build',
    label: recovered ? '回收台面剩料' : '安装净水器',
    text: recovered ? '滤芯在工作台上，回收剩料后再安装。' : running('Build') ? '队员正在执行安装，等待设备就绪。' : '滤芯已到宿舍。选人并点击「安装净水器」。' };
  if (found) return { step: 1, title: '2/4 把滤芯带回宿舍', action: 'haul', label: '运回滤芯',
    text: carried ? `${carried.name}携有滤芯。${carried.current === 'Haul' ? '在宿舍卸货后才算搬回。' : '选中该队员并点击「运回滤芯」。'}` : '滤芯已找到。选人并点击「运回滤芯」。' };
  return { step: 0, title: '1/4 找到净水滤芯', action: 'search', label: '搜索食堂',
    text: running('Search') ? '正在前往或搜索食堂，找到滤芯后进入下一步。' : '选一名队员，再点击「搜索食堂」。' };
}

export function createHud({ doc = document, canvas, orderButtons, drill, routeMode = false, debug = false, onPickUnit }) {
  const get = id => doc.getElementById(id);
  const clockEl = get('clock');
  const pauseEl = get('pause');
  const missionEl = get('mission');
  const missionTitle = get('mission-title');
  const missionList = get('mission-steps');
  const missionPrimary = get('mission-primary');
  const missionRoute = get('mission-route-link');
  const stepRows = [];
  let primaryAction = null;
  let lastStep = null;
  if (!drill) {
    for (const [i,name] of MISSION_STEPS.entries()) {
      const li = doc.createElement('li');
      const text = doc.createElement('span');
      text.textContent = `${i+1}. ${name}`;
      const state = doc.createElement('span');
      li.append(text, state);
      missionList.append(li);
      stepRows.push({li,state});
    }
    missionList.hidden = false;
    missionPrimary.addEventListener('click', () => { if (primaryAction) get(primaryAction)?.click(); });
  }
  const crewEl = get('crew');
  const logEl = get('log');

  const crewRows = new Map();
  const orderEntries = orderButtons.map(key => ({
    key,
    el: get(key),
    disabled: null,
  }));
  const logRows = [];

  let lastClock = null;
  let lastPause = null;
  let lastMission = null;
  let lastFocus = null;

  let diagEl = null;
  let lastDiagMs = -Infinity;
  let lastDiagText = '';

  if (debug) {
    diagEl = doc.createElement('pre');
    diagEl.id = 'rts-diag';
    diagEl.setAttribute('aria-live', 'off');
    Object.assign(diagEl.style, {
      position: 'absolute',
      top: '0.6rem',
      right: '0.6rem',
      margin: '0',
      padding: '0.45rem 0.6rem',
      background: 'rgba(14, 20, 19, 0.82)',
      color: '#dce8df',
      font: '11px/1.4 monospace',
      borderRadius: '6px',
      pointerEvents: 'none',
      zIndex: '4',
      whiteSpace: 'pre',
    });
    const host = canvas?.parentElement || doc.body;
    host.append(diagEl);
  }

  function initCrew(units) {
    for (const u of units) {
      if (crewRows.has(u.id)) continue;
      const button = doc.createElement('button');
      button.type = 'button';
      button.dataset.unit = u.id;
      button.setAttribute('aria-label', u.name);
      const main = doc.createElement('strong');
      const sub = doc.createElement('span');
      button.append(main, sub);
      button.addEventListener('click', e => onPickUnit(u.id, e.shiftKey));
      crewEl.append(button);
      crewRows.set(u.id, {
        button,
        main,
        sub,
        pressed: null,
        mainText: null,
        subText: null,
      });
    }
  }

  function render(s, selection, focus) {
    const clockText = formatClock(s.gameMinutes);
    if (clockText !== lastClock) {
      clockEl.textContent = clockText;
      lastClock = clockText;
    }

    const pauseText = s.paused ? '继续' : '暂停';
    if (pauseText !== lastPause) {
      pauseEl.textContent = pauseText;
      lastPause = pauseText;
    }

    const mission = readMission(s, drill);
    const missionKey = `${mission.title}|${mission.text}|${mission.action || ''}`;
    if (missionKey !== lastMission) {
      missionTitle.textContent = mission.title;
      missionEl.textContent = mission.text;
      primaryAction = mission.action || null;
      missionPrimary.hidden = !primaryAction;
      missionPrimary.textContent = mission.label || '';
      missionRoute.hidden = !(routeMode && (primaryAction === 'search' || primaryAction === 'haul'));
      lastMission = missionKey;
    }
    if (mission.step !== lastStep && !drill) {
      stepRows.forEach(({li,state}, i) => {
        li.dataset.state = i<mission.step ? 'done' : i===mission.step ? 'current' : 'waiting';
        if (i===mission.step) li.setAttribute('aria-current','step');
        else li.removeAttribute('aria-current');
        state.textContent = i<mission.step ? '已完成' : i===mission.step ? '当前' : '待办';
      });
      lastStep = mission.step;
    }

    for (const u of s.units) {
      let row = crewRows.get(u.id);
      if (!row) {
        initCrew([u]);
        row = crewRows.get(u.id);
      }
      const pressed = String(selection.has(u.id));
      if (pressed !== row.pressed) {
        row.button.setAttribute('aria-pressed', pressed);
        row.pressed = pressed;
      }
      const mainText = selection.has(u.id) ? `${u.name} · ${u.role} · 已选` : `${u.name} · ${u.role}`;
      if (mainText !== row.mainText) {
        row.main.textContent = mainText;
        row.mainText = mainText;
      }
      const cargoText = formatItems(u.cargo);
      const subText =
        (u.hp !== undefined ? `生命 ${u.hp} · ` : '')
        + (ACTION_LABELS[u.current] || u.last)
        + (u.queued ? ` · 队列 ${u.queued}` : '')
        + (cargoText ? ` · ${cargoText}` : '');
      if (subText !== row.subText) {
        row.sub.textContent = subText;
        row.subText = subText;
      }
    }

    const hasSelection = selection.size > 0;
    const diningSeen = Boolean(s.sites[1]?.seen);
    const hasRecovery = Object.keys(s.recovery || {}).length > 0;
    const hasFoes = Boolean(s.encounter?.foes?.length);

    for (const entry of orderEntries) {
      const key = entry.key;
      const disabled = !hasSelection
        || (key === 'haul' && !diningSeen)
        || (key === 'build' && s.purifier)
        || (key === 'purify' && !s.purifier)
        || (key === 'recover' && !hasRecovery)
        || (key === 'attack' && !hasFoes);
      if (disabled !== entry.disabled) {
        entry.el.disabled = disabled;
        entry.disabled = disabled;
      }
    }

    missionPrimary.disabled = !primaryAction || Boolean(get(primaryAction)?.disabled);

    const recentLog = s.log.slice(-5).reverse();
    while (logRows.length < recentLog.length) {
      const li = doc.createElement('li');
      logEl.append(li);
      logRows.push({ el: li, text: null });
    }
    while (logRows.length > recentLog.length) {
      const removed = logRows.pop();
      removed.el.remove();
    }
    for (let i = 0; i < recentLog.length; i++) {
      const text = recentLog[i].text;
      if (text !== logRows[i].text) {
        logRows[i].el.textContent = text;
        logRows[i].text = text;
      }
    }

    if (focus !== lastFocus) {
      canvas.dataset.focus = focus;
      lastFocus = focus;
    }
  }

  function updateDiagnostics(diag, nowMs) {
    if (!diagEl || nowMs - lastDiagMs < 500) return;
    lastDiagMs = nowMs;
    const text =
      `mode:${diag.modelMode} q:${diag.quality} dpr:${diag.pixelRatio}\n`
      + `sim:${diag.simTicks}t draw:${diag.renderCadenceHz}Hz (${diag.renders}/${diag.rafFrames})\n`
      + `ms:${diag.lastRenderMs} avg:${diag.avgRenderMs} max:${diag.maxRenderMs}\n`
      + `calls:${diag.drawCalls} tris:${diag.triangles} obs:${diag.observeCalls}`;
    if (text !== lastDiagText) {
      diagEl.textContent = text;
      lastDiagText = text;
    }
  }

  return { initCrew, render, updateDiagnostics };
}
