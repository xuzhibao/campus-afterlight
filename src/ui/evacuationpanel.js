// Opt-in controls for the campus evacuation objective. Share the same
// survivor selection as free map commands; all actions hit the simulation.
import {
  beginEvacuation, evacuationSites, missionProgress, orderRadioGuard, CONVOY_COST, RADIO_ENERGY, liveRadios,
  orderSupplyYard, orderCargo, orderEscort,
} from '../campus/evacuation.js';
import { tileToWorld } from '../world/grid.js';
import { BUILDING_DEFS } from '../buildings/definitions.js';
import { TECHS } from '../sim/research.js';

const LABEL = { wood: '木材', metal: '金属', food: '食物', water: '水', fuel: '燃料' };
const live = (b) => b.hp > 0 && b.enabled !== false;
const missing = (state, cost) => Object.entries(cost).flatMap(([key, n]) => {
  const gap = Math.max(0, Math.ceil(n - (state.resources[key] ?? 0)));
  return gap ? [LABEL[key] + ' ' + gap] : [];
});
const buildHint = (state, id, label) => {
  const gap = missing(state, BUILDING_DEFS[id].cost);
  const resource = gap.some(s => s.startsWith(LABEL.metal))
    ? ' 黄褐色的废料圈可用回收站采金属，建好后要派工。'
    : '';
  return label + (gap.length ? '，还缺' + gap.join('、') : '。') + resource;
};

function nextEvacStep(state) {
  const stage = state.evacuation?.stage;
  if (stage === 'signal') {
    const active = (id) => state.buildings.filter(b => b.defId === id && live(b));
    const disabled = (id) => state.buildings.some(b => b.defId === id && b.hp > 0 && b.enabled === false);
    const hasTech = (state.researched ?? []).includes('batteries');
    if (!hasTech) {
      if (!active('lab').length) return disabled('lab') ? '选中已有的实验室，重新启用它。'
        : buildHint(state, 'lab', '先到基础设施建实验室');
      if (!active('lab').some(b => b.workers.length)) return '给实验室安排工人，才能获得研究点。';
      const n = Math.floor(state.researchPoints ?? 0), cost = TECHS.batteries.cost;
      return n < cost ? `实验室正在积累研究点：${n}/${cost}。随后打开顶部研究，选择储能。`
        : '现在可在顶部研究面板解锁储能。';
    }
    if (!active('battery').length) return disabled('battery') ? '选中已有电池，重新启用它。'
      : buildHint(state, 'battery', '到能源建储能电池');
    if (!active('radio').length) return disabled('radio') ? '选中已有应急电台，重新启用它。'
      : buildHint(state, 'radio', '到基础设施建应急电台');
    if (!liveRadios(state).length) return '给应急电台派一名操作员，再选择另一名队员驻守电台。';
    if ((state.resources.energy ?? 0) < RADIO_ENERGY) return `电量须达到 ${RADIO_ENERGY}，当前 ${Math.floor(state.resources.energy ?? 0)}。可找能源建筑增加产出。`;
    return '选择一名不是操作员的队员，点「驻守电台」。入夜后不要调离两人，广播需要连续 18 秒。';
  }
  if (stage === 'evac' && !state.evacuation.packed) {
    const v = Object.entries(CONVOY_COST).map(([key, n]) => `${LABEL[key]} ${Math.min(n, Math.floor(state.resources[key] ?? 0))}/${n}`);
    return '装车库存：' + v.join('、') + '。选一名在避难所的队员运送，另外派一名队员护送。';
  }
  return '';
}

export function createEvacuationPanel(root, { state, grid, iso, placement, getSelectedId, cancelTargeting, toast }) {
  const el = document.createElement('section');
  el.className = 'evacuation-panel';
  el.setAttribute('aria-label', '撤离任务');
  const status = document.createElement('p');
  const hint = document.createElement('p');
  hint.className = 'evacuation-next';
  el.append(status, hint);
  root.append(el);

  function action(handler) {
    return () => {
      placement.cancel();
      cancelTargeting();
      const result = handler();
      if (!result.ok) toast(result.why, 'warn');
      update();
    };
  }

  function button(label, handler) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'hud-btn';
    b.textContent = label;
    b.addEventListener('click', handler);
    el.append(b);
    return b;
  }

  const optIn = button('启动撤离任务', action(() => beginEvacuation(state, grid)));
  const relay = button('驻守电台', action(() => orderRadioGuard(state, grid, getSelectedId())));
  const yard = button('到避难所取货', action(() => orderSupplyYard(state, grid, getSelectedId())));
  const cargo = button('带补给去接应点', action(() => orderCargo(state, grid, getSelectedId())));
  const escort = button('派往护送位', action(() => orderEscort(state, grid, getSelectedId())));
  const locate = button('查看接应点', () => {
    const sites = evacuationSites(state, grid);
    if (!sites) return;
    const p = tileToWorld((sites.cargo.x + sites.escort.x) / 2, (sites.cargo.z + sites.escort.z) / 2);
    iso.focus(p.x, p.z);
  });

  let previous = '';
  let previousHint = '';
  function update() {
    const stage = state.evacuation?.stage;
    const text = missionProgress(state, grid);
    if (text !== previous) {
      status.textContent = text;
      previous = text;
    }
    const next = nextEvacStep(state);
    if (next !== previousHint) {
      hint.textContent = next;
      previousHint = next;
    }
    hint.hidden = !next;
    optIn.hidden = !!stage || !!state.gameOver;
    relay.hidden = stage !== 'signal';
    yard.hidden = stage !== 'evac';
    cargo.hidden = stage !== 'evac';
    escort.hidden = stage !== 'evac';
    locate.hidden = stage !== 'evac';
    const none = getSelectedId() == null || !!state.gameOver;
    relay.disabled = yard.disabled = cargo.disabled = escort.disabled = none;
  }
  update();
  return { update };
}
