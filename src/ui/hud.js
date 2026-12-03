// DOM-based heads-up display: top bar with day/phase countdown, current
// weather, the resources (each shows the effective capacity and the
// per-day net; hovering one opens a production/consumption breakdown),
// population, kills, speed controls, the research and labor panel toggles,
// plus a toast area. No DOM access at import time — all elements are built
// inside createHud().

import './ui.css';
import { WEATHERS } from '../sim/weather.js';
import { BUILDING_DEFS } from '../buildings/definitions.js';
import { effectiveCaps, computeResourceBalance } from '../sim/economy.js';
import { getModifiers } from '../sim/modifiers.js';
import { campusSupplyForecast } from '../campus/supply-forecast.js';

const MAX_TOASTS = 4;
const TOAST_TTL_MS = 4000;
// The resource balance is recomputed at most this often (ms); hud.update()
// runs once per frame, far too often for a full projection.
const BALANCE_CACHE_MS = 500;

const SPEEDS = [
  { speed: 1, icon: '▶', label: '正常速度' },
  { speed: 2, icon: '⏩', label: '二倍速' },
  { speed: 3, icon: '⏭', label: '三倍速' },
];

// Resources with a daily balance readout, in display order.
const BALANCE_RESOURCES = [
  { key: 'food', icon: '🥫', label: '食物' },
  { key: 'water', icon: '💧', label: '水' },
  { key: 'wood', icon: '🪵', label: '木材' },
  { key: 'metal', icon: '⚙️', label: '金属' },
  { key: 'energy', icon: '⚡', label: '电力' },
  { key: 'fuel', icon: '⛽', label: '燃料' },
];

// One-line effect summary per weather type, shown in the HUD weather
// tooltip (mirrors the mods table in sim/weather.js).
const WEATHER_EFFECTS = {
  clear: '无特殊影响',
  rain: '集雨 ×2，农田与风电 ×1.25，僵尸减速',
  storm: '集雨 ×3，风电 ×2，光伏 ×0.5，塔射程 −25%，僵尸减速',
  fog: '塔射程 −30%',
  heat: '饮水消耗 ×1.5，集雨 ×0.25，农田和风电 ×0.75，光伏 ×1.25',
};

function h(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

const fmt = (n) => Math.floor(n ?? 0);

// Rates are projected per day and often fractional (survivor upkeep):
// one decimal when needed, plain integer otherwise.
const fmtRate = (rate) => {
  const rounded = Math.round(rate * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
};

// Signed per-day string: '+4/d' / '−2/d'.
const fmtNet = (net) =>
  net >= 0 ? `+${fmtRate(net)}／天` : `−${fmtRate(Math.abs(net))}／天`;

/**
 * Creates the HUD inside `root` (the #ui overlay div).
 *
 * @param {HTMLElement} root
 * @returns {{
 *   update: (state: object, defs: object, extra?: object) => void,
 *   toast: (msg: string, type?: string) => void,
 *   onSpeed: (cb: (speed: number) => void) => void,
 *   onPause: (cb: (paused: boolean) => void) => void,
 *   onResearchToggle: (cb: () => void) => void,
 *   onLaborToggle: (cb: () => void) => void,
 *   onRestart: (cb: () => void) => void,
 *   onOverlayToggle: (cb: (visible: boolean) => void) => void,
 *   el: HTMLElement,
 * }}
 * `extra` may carry: phaseTimeLeft, phaseDuration, housing (total beds),
 * idle (survivors without a job), speed and paused (echoed back to keep the
 * buttons in sync). Every resource net is derived from computeResourceBalance.
 */
export function createHud(root) {
  let currentSpeed = 1;
  let isPaused = false;
  const speedCbs = [];
  const pauseCbs = [];
  const researchCbs = [];
  const laborCbs = [];
  const restartCbs = [];
  const overlayCbs = [];
  let overlayOn = false;

  const rootEl = h('div', 'hud');

  // --- top bar: day / phase ------------------------------------------------
  const top = h('div', 'hud-top');

  const left = h('div', 'hud-section');
  const dayEl = h('span', 'hud-day');
  const phaseWrap = h('span', 'hud-phase');
  const phaseIcon = h('span', 'hud-phase-icon');
  const phaseLabel = h('span', 'hud-phase-label');
  const phaseCount = h('span', 'hud-phase-count');
  const phaseBar = h('span', 'hud-phase-bar');
  const phaseFill = h('span', 'hud-phase-fill');
  phaseBar.appendChild(phaseFill);
  phaseWrap.append(phaseIcon, phaseLabel, phaseCount, phaseBar);
  // Weather of the day, always visible: icon + name, effects in the tooltip.
  const weatherEl = h('span', 'hud-stat hud-weather');
  left.append(dayEl, phaseWrap, weatherEl);

  // --- top bar: resources ----------------------------------------------------
  // Each balance resource is a stat with a net span; hovering it opens the
  // breakdown panel below the bar (pointer-events: none, pure readout).
  let balanceCache = null;
  let balanceCacheAt = 0;
  let hoveredResource = null;
  let pinnedResource = null;
  let forecast=null,forecastInputs=null,forecastAt=0;
  function closeBalance(){
    pinnedResource=null;hoveredResource=null;
    for(const [key,meta] of resourceEls) if(key==='food'||key==='water')meta.el.setAttribute('aria-pressed','false');
    balancePanel.classList.remove('open');
  }

  const center = h('div', 'hud-section hud-resources');
  const resourceEls = new Map(); // key -> { el, textEl, netEl, label, icon }
  for (const { key, icon, label } of BALANCE_RESOURCES) {
    const forecastable=key==='food'||key==='water';
    const el = h(forecastable?'button':'span', 'hud-stat hud-res'+(forecastable?' hud-supply':''));
    if(forecastable){
      el.type='button';
      el.setAttribute('aria-label','查看'+label+'收支');
      el.setAttribute('aria-pressed','false');
      el.addEventListener('click',()=>{
        if(pinnedResource===key){closeBalance();return;}
        closeBalance();pinnedResource=key;
        el.setAttribute('aria-pressed','true');
        balancePanel.classList.add('open');renderBalance();
      });
      el.addEventListener('keydown',event=>{if(event.key==='Escape'){event.stopPropagation();closeBalance();}});
    }
    const textEl = h('span');
    const netEl = h('span', 'hud-net');
    el.append(textEl, netEl);
    el.addEventListener('mouseenter', () => {
      if(pinnedResource)return;
      hoveredResource = key;
      balancePanel.classList.add('open');
      renderBalance();
    });
    el.addEventListener('mouseleave', () => {
      if(pinnedResource)return;
      hoveredResource = null;
      balancePanel.classList.remove('open');
    });
    resourceEls.set(key, { el, textEl, netEl, label, icon });
    center.appendChild(el);
  }

  const researchEl = h('span', 'hud-stat');
  researchEl.title = '科研点';
  const survivorsEl = h('span', 'hud-stat');
  survivorsEl.title = '幸存者（空闲人数）／床位';
  const killsEl = h('span', 'hud-stat');
  killsEl.title = '击倒的僵尸数';
  const reputationEl = h('span', 'hud-stat');
  center.append(researchEl, survivorsEl, killsEl, reputationEl);

  // --- resource balance breakdown (fixed under the top bar) -----------------
  const balancePanel = h('div', 'hud-balance');
  if(typeof ResizeObserver!=='undefined'){
    new ResizeObserver(()=>{
      balancePanel.style.top=Math.ceil(top.getBoundingClientRect().bottom-rootEl.getBoundingClientRect().top+6)+'px';
    }).observe(top);
  }

  function currentBalance(state, defs) {
    const now = Date.now();
    if (!balanceCache || now - balanceCacheAt >= BALANCE_CACHE_MS) {
      const mods=getModifiers(state,lastGrid);
      balanceCache = computeResourceBalance(state, defs ?? BUILDING_DEFS, mods, lastGrid);
      forecastInputs=mods;
      balanceCacheAt = now;
    }
    return balanceCache;
  }
  let lastGrid = null; // grid from update()'s extra: feeds the trail bonus

  // One breakdown column ('产出' / '消耗') with signed rate rows.
  function balanceColumn(title, entries, sign) {
    const col = h('div', 'hud-balance-col');
    col.appendChild(h('span', 'hud-balance-col-title', title));
    if (entries.length === 0) {
      col.appendChild(h('span', 'hud-balance-empty', '—'));
    }
    for (const { label, rate } of entries) {
      const row = h('span', 'hud-balance-row');
      row.append(
        h('span', 'hud-balance-label', label),
        h('span', `hud-balance-rate ${sign === '+' ? 'hud-net--pos' : 'hud-net--neg'}`, `${sign}${fmtRate(rate)}／天`)
      );
      col.appendChild(row);
    }
    return col;
  }

  function renderBalance() {
    balancePanel.textContent = '';
    const selected=pinnedResource??hoveredResource;
    if (!selected || !balanceCache) return;
    const meta = resourceEls.get(selected);
    const data = balanceCache[selected];
    if (!meta || !data) return;
    balancePanel.appendChild(
      h('span', 'hud-balance-title', `${meta.icon} ${meta.label} · 每日收支`)
    );
    const cols = h('div', 'hud-balance-cols');
    cols.append(
      balanceColumn('产出', data.produced, '+'),
      balanceColumn('消耗', data.consumed, '−')
    );
    balancePanel.appendChild(cols);
    const net = Math.round(data.net * 10) / 10;
    const netEl = h('span', `hud-balance-net ${net >= 0 ? 'hud-net--pos' : 'hud-net--neg'}`, `净收支：${fmtNet(net)}`);
    balancePanel.appendChild(netEl);
    const prediction=forecast?.[selected];
    if(prediction){
      const {seconds,urgent}=prediction;
      const risk=seconds===0?'已有队员需要补给，库存不足。':seconds!==null
        ? '约 '+Math.ceil(seconds)+' 秒后，可能有人领不到'+meta.label+'。'
        : '按当前收支，未来两个昼夜未见短缺。';
      const note=h('span','hud-supply-forecast'+(urgent?' critical':''),risk);
      balancePanel.append(note,h('span','hud-supply-disclaimer','按当前收支估算；天气、人数或开工状态改变时需重新判断。'));
      if(seconds!==null)balancePanel.append(h('span','hud-supply-disclaimer',selected==='food'
        ? '先查看菜园或农田是否有人工作。'
        : '先查看水井或集雨器是否有产量。'));
    }
  }

  // --- top bar: panel toggles + speed controls ------------------------------
  const right = h('div', 'hud-section hud-speed');
  const laborBtn = h('button', 'hud-btn', '👷');
  laborBtn.type = 'button';
  laborBtn.title = '劳动力面板';
  laborBtn.addEventListener('click', () => {
    for (const cb of laborCbs) cb();
  });
  right.appendChild(laborBtn);

  const researchBtn = h('button', 'hud-btn', '🔬');
  researchBtn.type = 'button';
  researchBtn.title = '科研面板';
  researchBtn.addEventListener('click', () => {
    for (const cb of researchCbs) cb();
  });
  right.appendChild(researchBtn);

  const overlayBtn = h('button', 'hud-btn', '🔍');
  overlayBtn.type = 'button';
  overlayBtn.title = '查看选址产能（水井、狩猎、捕鱼和牧场）';
  overlayBtn.addEventListener('click', () => {
    overlayOn = !overlayOn;
    overlayBtn.classList.toggle('active', overlayOn);
    for (const cb of overlayCbs) cb(overlayOn);
  });
  right.appendChild(overlayBtn);

  const pauseBtn = h('button', 'hud-btn', '⏸');
  pauseBtn.type = 'button';
  pauseBtn.title = '暂停';
  pauseBtn.addEventListener('click', () => {
    isPaused = !isPaused;
    refreshSpeedButtons();
    for (const cb of pauseCbs) cb(isPaused);
  });
  right.appendChild(pauseBtn);

  const restartBtn = h('button', 'hud-btn', '🔄');
  restartBtn.type = 'button';
  restartBtn.title = '重新开始';
  restartBtn.addEventListener('click', () => {
    for (const cb of restartCbs) cb();
  });
  right.appendChild(restartBtn);

  const speedBtns = new Map();
  for (const { speed, icon, label } of SPEEDS) {
    const btn = h('button', 'hud-btn', icon);
    btn.type = 'button';
    btn.title = label;
    btn.addEventListener('click', () => {
      currentSpeed = speed;
      refreshSpeedButtons();
      for (const cb of speedCbs) cb(speed);
    });
    speedBtns.set(speed, btn);
    right.appendChild(btn);
  }

  top.append(left, center, right);

  // --- toast area ------------------------------------------------------------
  const toastArea = h('div', 'toast-area');

  rootEl.addEventListener('keydown',event=>{if(event.key==='Escape'&&pinnedResource)closeBalance();});
  rootEl.append(top, balancePanel, toastArea);
  root.appendChild(rootEl);

  function refreshSpeedButtons() {
    pauseBtn.classList.toggle('active', isPaused);
    for (const [speed, btn] of speedBtns) {
      btn.classList.toggle('active', !isPaused && speed === currentSpeed);
    }
  }

  /**
   * Refreshes every HUD readout from the game state.
   * @param {object} state game state (day, phase, resources, caps, survivors,
   *   kills, researchPoints, weather, buildings)
   * @param {object} defs building definitions (capBonus sums into the
   *   effective storage caps via effectiveCaps)
   * @param {object} [extra] { phaseTimeLeft, phaseDuration, housing, idle,
   *   speed, paused, grid }
   */
  function update(state, defs, extra = {}) {
    if (extra.grid) lastGrid = extra.grid;
    dayEl.textContent = `第 ${state.day} 天`;

    const night = state.phase === 'night';
    phaseIcon.textContent = night ? '☾' : '☀';
    phaseLabel.textContent = night ? '夜晚' : '白天';
    phaseWrap.classList.toggle('hud-phase--night', night);

    if (typeof extra.phaseTimeLeft === 'number') {
      phaseCount.textContent = `${Math.max(0, Math.ceil(extra.phaseTimeLeft))} 秒`;
    }
    if (
      typeof extra.phaseTimeLeft === 'number' &&
      typeof extra.phaseDuration === 'number' &&
      extra.phaseDuration > 0
    ) {
      const f = Math.min(1, Math.max(0, extra.phaseTimeLeft / extra.phaseDuration));
      phaseFill.style.width = `${f * 100}%`;
    }

    const res = state.resources ?? {};
    const caps = effectiveCaps(state, defs ?? BUILDING_DEFS);
    const balance = currentBalance(state, defs);
    if(lastGrid?.campus && forecastInputs && forecastAt!==balanceCacheAt){
      forecast=campusSupplyForecast(state,balance,caps,forecastInputs,extra.phaseTimeLeft??0);
      forecastAt=balanceCacheAt;
    }
    for (const [key, { el, textEl, netEl, icon }] of resourceEls) {
      const urgent=forecast?.[key]?.urgent===true;
      el.classList.toggle('hud-res--shortage',urgent);
      textEl.textContent = `${icon} ${fmt(res[key])}/${fmt(caps[key])}${urgent?' !':''}`;
      const net = Math.round((balance[key]?.net ?? 0) * 10) / 10;
      netEl.textContent = fmtNet(net);
      netEl.classList.toggle('hud-net--pos', net >= 0);
      netEl.classList.toggle('hud-net--neg', net < 0);
    }
    if (pinnedResource||hoveredResource) renderBalance();

    researchEl.textContent = `🔬 ${fmt(state.researchPoints)}`;

    const survivorCount = state.survivors?.length ?? 0;
    survivorsEl.textContent =
      typeof extra.idle === 'number'
        ? `👥 ${survivorCount} (${extra.idle} 人空闲)/${extra.housing ?? 0}`
        : `👥 ${survivorCount}/${extra.housing ?? 0}`;
    killsEl.textContent = `💀 ${state.kills ?? 0}`;

    const reputation = Math.floor(state.reputation ?? 0);
    reputationEl.textContent = `⭐ ${reputation}`;
    reputationEl.title = `声望：每天清晨额外吸引 ${Math.floor(reputation / 25)} 名幸存者；撑过夜晚和电台广播会增加声望，人员死亡会降低声望`;

    const weatherId = state.weather?.current ?? 'clear';
    const weather = WEATHERS[weatherId] ?? WEATHERS.clear;
    weatherEl.textContent = `${weather.icon} ${weather.name}`;
    weatherEl.title = `天气：${weather.name} — ${WEATHER_EFFECTS[weatherId] ?? WEATHER_EFFECTS.clear}`;

    if (typeof extra.speed === 'number') currentSpeed = extra.speed;
    if (typeof extra.paused === 'boolean') isPaused = extra.paused;
    refreshSpeedButtons();
  }

  /**
   * Shows a toast under the top bar. At most MAX_TOASTS are kept; each one
   * fades out (CSS animation) and is removed after TOAST_TTL_MS.
   * @param {string} msg
   * @param {string} [type] 'info' | 'warn' | 'error' | 'success'
   */
  function toast(msg, type = 'info') {
    const node = h('div', `toast toast--${type}`, msg);
    toastArea.appendChild(node);
    while (toastArea.children.length > MAX_TOASTS) {
      toastArea.firstElementChild.remove();
    }
    setTimeout(() => node.remove(), TOAST_TTL_MS);
  }

  /** Registers a callback fired with the chosen speed (1, 2 or 3). */
  function onSpeed(cb) {
    speedCbs.push(cb);
  }

  /** Registers a callback fired with the new paused state. */
  function onPause(cb) {
    pauseCbs.push(cb);
  }

  /** Registers a callback fired when the 🔬 research button is clicked. */
  function onResearchToggle(cb) {
    researchCbs.push(cb);
  }

  /** Registers a callback fired when the 👷 labor button is clicked. */
  function onLaborToggle(cb) {
    laborCbs.push(cb);
  }

  /** Registers a callback fired when the 🔄 restart button is clicked. */
  function onRestart(cb) {
    restartCbs.push(cb);
  }

  /** Registers a callback fired with the new 🔍 overlay visibility. */
  function onOverlayToggle(cb) {
    overlayCbs.push(cb);
  }

  refreshSpeedButtons();

  return { update, toast, onSpeed, onPause, onResearchToggle, onLaborToggle, onRestart, onOverlayToggle, el: rootEl };
}
