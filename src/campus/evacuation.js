// Optional campaign objective layered over Last Refuge's existing colony,
// time, jobs, research, combat and dawn save systems. No scripted arrivals:
// both named survivors must reach and hold two distinct walkable map cells.
import { fieldPerimeter, fieldRoute, issueFieldOrder } from './field.js';
import { pushEvent } from '../sim/state.js';
import { campusReachablePickupMask } from './pickup-reach.js';

const MISSION_SIGNAL_HOLD = 18; // continuous nighttime sim seconds
const MISSION_PICKUP_HOLD = 6; // continuous daylight sim seconds
export const RADIO_ENERGY = 4;
export const CONVOY_COST = Object.freeze({ food: 28, water: 22, fuel: 12 });

const sameTile = (a, b) => !!a && !!b && a.x === b.x && a.z === b.z;
const standing = (s) => !!s?.field && !s.field.next && !s.field.blocked && !s.field.path.length;
const stationed = (s, tile) => standing(s) && s.field.order === 'guard' && sameTile(s.field, tile);
const survivor = (state, id) => state.survivors.find((s) => s.id === id);
const refuge = (state) => state.buildings.find((b) => b.defId === 'hq' && b.hp > 0);
const live = (b) => b.hp > 0 && b.enabled !== false;
const hasResources = (state, cost) => Object.entries(cost).every(([r, n]) => (state.resources[r] ?? 0) >= n);
const choose = (state, id) => survivor(state, id) && !state.gameOver;
const ok = { ok: true };
const error = (why) => ({ ok: false, why });

export function evacuationSites(state, grid) {
  return grid.evacuationCandidates?.[state.evacuation?.site] ?? null;
}

// Recalculate only when navigation actually changes or the footprint moves.
const guardCache = new WeakMap();

export function evacuationBlocksBuilding(state, grid, x, z, w, h) {
  const mission = state.evacuation;
  const locations = mission?.stage !== 'complete' && evacuationSites(state, grid);
  if (!locations) return false;
  const { cargo, escort } = locations;
  const inFootprint = p => p.x >= x && p.x < x + w && p.z >= z && p.z < z + h;
  if (inFootprint(cargo) || inFootprint(escort)) return true;
  const hq = refuge(state);
  if (!hq) return false;

  const revision = grid.campusNavigationVersion ?? 0;
  let cache = guardCache.get(grid);
  if (cache?.revision !== revision || cache.locations !== locations || cache.hq !== hq) {
    const starts = fieldPerimeter(grid, hq);
    cache = { revision, locations, hq, starts, baseline: campusReachablePickupMask(grid, starts, cargo, escort), footprints: new Map() };
    guardCache.set(grid, cache);
  }
  // Existing old saves may already have a blocked route. Do not freeze their
  // building system while the player clears it, but never lose an open route.
  if (cache.baseline === 0) return false;
  const key = `${x}:${z}:${w}:${h}`;
  const prior = cache.footprints.get(key);
  if (prior != null) return prior;
  const after = campusReachablePickupMask(grid, cache.starts, cargo, escort, { x, z, w, h });
  const blocked = (cache.baseline & ~after) !== 0;
  if (cache.footprints.size >= 256) cache.footprints.clear();
  cache.footprints.set(key, blocked);
  return blocked;
}

export function beginEvacuation(state, grid) {
  if (!grid.campus || state.gameOver || state.evacuation) return error('现在不能启动撤离任务。');
  const starts = fieldPerimeter(grid, refuge(state));
  const site = (grid.evacuationCandidates ?? []).findIndex(({ cargo, escort }) =>
    starts.some(p => fieldRoute(grid, p, cargo) && fieldRoute(grid, p, escort)));
  if (site < 0) return error('北侧候选接应区都无法到达。请先清理通路。');
  state.evacuation = {
    stage: 'signal', site, radioId: null, signalHeld: 0, signalDay: null,
    packed: false, carrierId: null, pickupHeld: 0, escortId: null,
  };
  pushEvent(state, 'field', '撤离计划已启用：备好电池，并保卫夜间广播。');
  return ok;
}

export function liveRadios(state) {
  return state.buildings.filter((b) => b.defId === 'radio' && live(b) && b.workers.length > 0);
}

function radioLine(state, grid) {
  for (const radio of liveRadios(state)) {
    const tiles = fieldPerimeter(grid, radio);
    if (state.survivors.some((s) => tiles.some((tile) => stationed(s, tile)))) return radio;
  }
  return null;
}

export function hasRadioBackup(state) {
  return (state.researched ?? []).includes('batteries') &&
    state.buildings.some((b) => b.defId === 'battery' && live(b));
}

export function orderRadioGuard(state, grid, id) {
  if (!choose(state, id) || state.evacuation?.stage !== 'signal') return error('先选择一名队员。');
  const radios = liveRadios(state).filter((b) => !b.workers.includes(id));
  if (!radios.length) return error('请先给应急电台安排操作员，再选另一名队员驻守。');
  for (const b of radios) {
    for (const p of fieldPerimeter(grid, b)) {
      if (issueFieldOrder(state, grid, id, 'guard', p).ok) return ok;
    }
  }
  return error('队员到不了电台外侧，请先打通道路。');
}

export function orderSupplyYard(state, grid, id) {
  if (!choose(state, id) || state.evacuation?.stage !== 'evac') return error('先选择一名队员。');
  for (const p of fieldPerimeter(grid, refuge(state))) {
    if (issueFieldOrder(state, grid, id, 'guard', p).ok) return ok;
  }
  return error('避难所外侧无可用取货通路。');
}

function atSupplyYard(state, grid, s) {
  if (!s.field) return s.buildingId == null;
  return standing(s) && fieldPerimeter(grid, refuge(state)).some(p => sameTile(p, s.field));
}

export function orderCargo(state, grid, id) {
  const m = state.evacuation;
  const s = survivor(state, id);
  if (!s || state.gameOver || m?.stage !== 'evac') return error('先选择一名队员。');
  if (m.carrierId != null && m.carrierId !== id) {
    return error(`补给由 #${m.carrierId} 携带。让其返回避难所即可换人。`);
  }
  if (m.carrierId !== id && !atSupplyYard(state, grid, s)) {
    return error('队员不在避难所。可先点「到避难所取货」。');
  }
  if (!m.packed && !hasResources(state, CONVOY_COST)) {
    return error('撤离补给不足：需要食物 28、水 22、燃料 12。');
  }
  const dest = evacuationSites(state, grid)?.cargo;
  const result = issueFieldOrder(state, grid, id, 'guard', dest);
  if (!result.ok) return result;
  if (!m.packed) {
    for (const [key, cost] of Object.entries(CONVOY_COST)) state.resources[key] -= cost;
    m.packed = true;
  }
  m.carrierId = id;
  m.pickupHeld = 0;
  return ok;
}

export function orderEscort(state, grid, id) {
  const m = state.evacuation;
  if (!choose(state, id) || m?.stage !== 'evac') return error('先选择一名队员。');
  if (m.carrierId === id) return error('运输和护送需要两名不同的队员。');
  return issueFieldOrder(state, grid, id, 'guard', evacuationSites(state, grid)?.escort);
}

export function tickEvacuation(state, grid, dt) {
  const m = state.evacuation;
  if (!m || state.gameOver || state.survivors.length === 0) return;
  if (m.stage === 'signal') {
    const radio = state.phase === 'night' && hasRadioBackup(state) &&
      (state.resources.energy ?? 0) >= RADIO_ENERGY ? radioLine(state, grid) : null;
    if (!radio) {
      m.radioId = null;
      m.signalHeld = 0;
      return;
    }
    if (m.radioId !== radio.id) {
      m.radioId = radio.id;
      m.signalHeld = 0;
    }
    m.signalHeld = Math.min(MISSION_SIGNAL_HOLD, m.signalHeld + dt);
    if (m.signalHeld >= MISSION_SIGNAL_HOLD) {
      state.resources.energy -= RADIO_ENERGY;
      m.stage = 'evac';
      m.signalDay = state.day;
      pushEvent(state, 'field', '救援已回复。备好撤离补给，并在翌日或之后的白天与护送队员到达北侧接应区。');
    }
    return;
  }
  if (m.stage !== 'evac') return;
  const carrier = survivor(state, m.carrierId);
  if (m.carrierId != null && !carrier) {
    m.packed = false;
    m.carrierId = null;
    m.pickupHeld = 0;
    m.escortId = null;
    pushEvent(state, 'fuel', '运输员遇难，撤离补给遗失。可在避难所重新装载。');
    return;
  }
  if (carrier && !carrier.field) {
    m.carrierId = null;
    m.pickupHeld = 0;
    m.escortId = null;
    pushEvent(state, 'field', '剩余补给已送回避难所，可换一名运输员。');
    return;
  }
  const sites = evacuationSites(state, grid);
  const escort = sites && state.survivors.find((s) => s.id !== m.carrierId && stationed(s, sites.escort));
  const duringPickup = !!sites && m.packed && stationed(carrier, sites.cargo) &&
    !!escort && state.phase === 'day' && state.day > m.signalDay;
  if (!duringPickup) {
    m.pickupHeld = 0;
    m.escortId = null;
    return;
  }
  if (m.escortId !== escort.id) {
    m.pickupHeld = 0;
    m.escortId = escort.id;
  }
  m.pickupHeld = Math.min(MISSION_PICKUP_HOLD, m.pickupHeld + dt);
  if (m.pickupHeld >= MISSION_PICKUP_HOLD) {
    m.stage = 'complete';
    state.gameOver = 'evacuated';
    pushEvent(state, 'field', '运输员和护送队员都已登上救援车辆。');
  }
}

export function missionProgress(state, grid) {
  const m = state.evacuation;
  if (!m) return '保留无尽生存，也可选择让外勤队员带补给撤离。';
  if (m.stage === 'signal') {
    const guard = radioLine(state, grid) ? '就位' : '未就位';
    const battery = hasRadioBackup(state) ? '已配备' : '未完成储能研究或未建启用电池';
    return `1/2 夜间广播。电池：${battery}；电台操作员：${liveRadios(state).length ? '就位' : '未就位'}；外侧守卫：${guard}；储能至少 ${RADIO_ENERGY}。保持 ${Math.floor(m.signalHeld)}/${MISSION_SIGNAL_HOLD} 秒。`;
  }
  if (m.stage === 'complete') return '运输与护送队员已成功撤离。';
  const sites = evacuationSites(state, grid);
  const payer = m.carrierId != null ? `#${m.carrierId} 携带` : m.packed ? '已打包，待领取' : '食物 28、水 22、燃料 12';
  const gate = state.phase === 'day' && state.day > m.signalDay ? '接应区开放' : '等待下一次白天';
  const parked = sites && state.survivors.some(s => s.id !== m.carrierId && stationed(s, sites.escort));
  return `2/2 北侧撤离。补给：${payer}；护送位：${parked ? '就位' : '未就位'}；${gate}。接应 ${Math.floor(m.pickupHeld)}/${MISSION_PICKUP_HOLD} 秒。`;
}

export function serializeEvacuation(state) {
  const m = state.evacuation;
  return m ? { ...m } : undefined;
}

export function restoreEvacuation(state, grid, m) {
  if (m == null) return;
  if (!Number.isInteger(m.site) || !grid.evacuationCandidates?.[m.site] ||
      !['signal', 'evac', 'complete'].includes(m.stage) ||
      (m.stage !== 'signal' && (!Number.isInteger(m.signalDay) || m.signalDay < 1 || m.signalDay > state.day))) {
    throw new Error('Saved campus mission is invalid on this map');
  }
  const packCarrier = survivor(state, m.carrierId);
  const packed = m.stage !== 'signal' && m.packed === true && (m.carrierId == null || !!packCarrier);
  const complete = m.stage === 'complete';
  const formerEscort = complete && survivor(state, m.escortId);
  const escortIsAtPickup = !!formerEscort && formerEscort.id !== packCarrier?.id &&
    stationed(formerEscort, grid.evacuationCandidates[m.site].escort);
  state.evacuation = {
    stage: m.stage, site: m.site,
    radioId: m.stage !== 'signal' && Number.isSafeInteger(m.radioId) && m.radioId > 0 ? m.radioId : null,
    signalHeld: m.stage !== 'signal' ? MISSION_SIGNAL_HOLD : 0,
    signalDay: m.stage === 'signal' ? null : m.signalDay,
    packed, carrierId: packed && packCarrier?.field ? packCarrier.id : null,
    pickupHeld: complete ? MISSION_PICKUP_HOLD : 0,
    escortId: packed && escortIsAtPickup ? formerEscort.id : null,
  };
  if (complete) state.gameOver = 'evacuated';
}
