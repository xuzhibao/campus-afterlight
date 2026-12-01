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

function formatMission(s, drill) {
  if (drill) {
    if (s.encounter?.won) return '近战演练完成。训练档与和平档隔离。';
    if (s.encounter?.foes?.length) return '感染者在视野内。接近后，右键目标或点击「近战一击」。倒地队员不会自动恢复。';
    return '感染者暂未进入存活队员的视野。接近宿舍南侧寻找。';
  }
  if (s.purifier) return '净水设施已恢复。可以把库存污水制成净水，或自由指挥。';
  if (s.sites[1]?.seen) return '食堂已经搜索。送滤芯到宿舍后，让一名队员安装。';
  return '让侦察员搜查食堂，找到滤芯。用搬运员送回宿舍，再由后勤安装。';
}

export function createHud({ doc = document, canvas, orderButtons, drill, debug = false, onPickUnit }) {
  const get = id => doc.getElementById(id);
  const clockEl = get('clock');
  const pauseEl = get('pause');
  const missionEl = get('mission');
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

    const missionText = formatMission(s, drill);
    if (missionText !== lastMission) {
      missionEl.textContent = missionText;
      lastMission = missionText;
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
      const mainText = `${u.name} · ${u.role}`;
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
