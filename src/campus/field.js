// Campus-only survivor orders. Field work removes an existing survivor from
// staffing and Refuge militia; never creates an extra pawn or a second roster.

import { getCell, tileToWorld, TILE_SIZE, GRID_SIZE } from '../world/grid.js';
import { findPath } from '../zombies/pathfinding.js';
import { loseSurvivors } from '../sim/survivors.js';
import { pushEvent } from '../sim/state.js';

export const STRIDE = 2.2; // tiles per simulated second
const HEALTH = 100;
const RANGE = 3.5 * TILE_SIZE;
const CONTACT = 0.8 * TILE_SIZE;
const REPLAN_SECONDS = 1;
const SHOT_SECONDS = 1.1;
const SHOT_DAMAGE = 5;
const point = (x, z) => ({ x, z });
const same = (a, b) => a?.x === b?.x && a?.z === b?.z;
const distance2 = (a, x, z) => (a.wx - x) ** 2 + (a.wz - z) ** 2;
const adjacent = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.z - b.z) === 1;
const tilePoint = (p) => Number.isInteger(p?.x) && Number.isInteger(p?.z);
const hq = (state) => state.buildings.find((b) => b.defId === 'hq' && b.hp > 0);

export function fieldTransitCell(c) {
  return !!c && !c.staticBlocker && (c.road === true || (c.walkable && !c.occupiedBy));
}
export function fieldPassable(grid, p) {
  return tilePoint(p) && fieldTransitCell(getCell(grid, p.x, p.z));
}

// Cardinal neighboring tiles (no building corner or intervening wall).
export function fieldPerimeter(grid, building) {
  if (!building) return [];
  const { x, z, w, h } = building;
  const ring = [];
  for (let i = x; i < x + w; i++) ring.push(point(i, z - 1), point(i, z + h));
  for (let j = z; j < z + h; j++) ring.push(point(x - 1, j), point(x + w, j));
  return ring.filter((p) => fieldPassable(grid, p));
}

export function fieldRoute(grid, start, goal) {
  // Upstream A* permits entering a goal *building* for zombies. Field
  // survivors may never use that exception: guard and return end outside.
  if (!fieldPassable(grid, start) || !fieldPassable(grid, goal)) return null;
  return findPath(grid, start.x, start.z, goal.x, goal.z);
}

export function fieldRouteVia(grid,start,goal,via) {
  if(!via || same(start,via)) return fieldRoute(grid,start,goal);
  const a=fieldRoute(grid,start,via);
  if(!a) return null;
  const b=fieldRoute(grid,via,goal);
  return b ? [...a,...b.slice(1)] : null;
}

function bestRoute(grid, launches, goals, state, skipId, via=null) {
  const taken = state.survivors.filter((s) => s.id !== skipId && s.field).map((s) => s.field);
  const reserved = (p) => taken.some((f) => same(f, p) || same(f.next, p));
  const claimed = (p) => taken.some((f) => same(f.destination, p));
  let best = null;
  let bestScore = Infinity;
  for (const start of launches) for (const goal of goals) {
    const path = fieldRouteVia(grid, start, goal, via);
    if (!path) continue;
    // Do not sacrifice accessibility; this only separates launch/arrival
    // points where alternatives exist.
    const score = path.length + (reserved(start) ? 8 : 0) + (claimed(goal) ? 3 : 0);
    if (score < bestScore) {
      bestScore = score;
      best = { start, goal, path: path.slice(1) };
    }
  }
  return best;
}

export function issueFieldOrder(state, grid, id, order, destination, source, options={}) {
  if (source !== 'district' && grid.district && state.district?.haul?.id === id) return {ok:false,why:'该队员正在搜集补给，请先处理当前外勤。'};
  if (!grid.campus || state.gameOver) return { ok: false, why: '当前不能下令。' };
  const survivor = state.survivors.find((s) => s.id === id);
  if (!survivor) return { ok: false, why: '该队员已不在营地。' };
  if (order !== 'guard' && order !== 'return') return { ok: false, why: '无效命令。' };
  const old = survivor.field;
  if (order === 'return' && !old) return { ok: false, why: '这名队员不在外勤。' };
  if (order === 'guard' && !fieldPassable(grid, destination)) {
    return { ok: false, why: '这里不能驻守。请选择一处可步行的地面。' };
  }

  const workplace = state.buildings.find((b) => b.id === survivor.buildingId);
  const goals = order === 'return' ? fieldPerimeter(grid, hq(state)) : [destination];
  // In mid-step, reroute *after* completing the current cardinal step.
  // Position is never snapped to another tile when issuing a new command.
  const launches = old ? [old.next ?? old] : fieldPerimeter(grid, workplace ?? hq(state));
  // Only the district's authored outbound waypoint may constrain an order.
  const requested = options.via;
  const depot = grid.district?.locations.depot;
  const via = source==='district' && order==='guard' && same(destination,depot?.point)
    && depot?.northVia && same(requested,depot.northVia) ? depot.northVia : null;
  const plan = bestRoute(grid, launches, goals, state, id, via);
  if (!plan) return { ok: false, why: '没有可通行的路线，原任务保留。' };

  const f = old ?? {
    ...plan.start,
    next: null,
    fraction: 0,
    cooldown: 0,
  };
  f.order = order;
  f.destination = { ...plan.goal };
  f.path = plan.path;
  if (via && !same(f,via)) f.via={...via};
  else delete f.via;
  f.blocked = false;
  f.replan = 0;
  if (!old && workplace) workplace.workers = workplace.workers.filter((worker) => worker !== id);
  survivor.buildingId = null;
  survivor.fieldHp ??= HEALTH;
  survivor.field = f;
  return { ok: true };
}

export function fieldStateLabel(s) {
  const f = s.field;
  if (!f) return s.buildingId == null ? '避难所待命' : '正在工作';
  if (f.blocked) return '路径受阻';
  if (f.order === 'return') return '返回避难所';
  return f.next || f.path.length ? '前往驻守点' : '驻守';
}

export function fieldWorld(f) {
  const p = tileToWorld(f.x, f.z);
  if (!f.next) return p;
  const q = tileToWorld(f.next.x, f.next.z);
  return { x: p.x + (q.x - p.x) * f.fraction, z: p.z + (q.z - p.z) * f.fraction };
}

// Prevent a building from trapping a survivor inside a solid footprint.
// Future steps do not reserve tiles; construction can require a real replan.
export function fieldBlocksBuilding(state, x, z, w, h) {
  const inside = (p) => !!p && p.x >= x && p.x < x + w && p.z >= z && p.z < z + h;
  return state.survivors.some(({ field: f }) => f && (inside(f) || inside(f.next)));
}

function replan(grid, state, survivor) {
  const f = survivor.field;
  const goals = f.order === 'return' ? fieldPerimeter(grid, hq(state)) : [f.destination];
  if(same(f,f.via)) delete f.via;
  const plan = bestRoute(grid, [f], goals, state, survivor.id,f.via);
  f.path = plan?.path ?? [];
  f.blocked = !plan;
  f.replan = plan ? 0 : REPLAN_SECONDS;
  if (plan) f.destination = { ...plan.goal };
}

function arrive(state, survivor) {
  const f = survivor.field;
  if (f.order === 'return') {
    delete survivor.field;
    pushEvent(state, 'field', `队员 #${survivor.id} 已返回，重新可分配工作。`);
  }
}

export function tickFieldMovement(state, grid, dt) {
  for (const s of state.survivors) {
    if (!s.field) {
      // Returned survivors heal slowly in the colony rather than being
      // instantly restored by reassigning their orders.
      if (s.fieldHp != null) s.fieldHp = Math.min(HEALTH, s.fieldHp + 0.65 * dt);
      continue;
    }
    const f = s.field;
    if (f.blocked) {
      f.replan -= dt;
      if (f.replan > 0) continue;
      replan(grid, state, s);
      if (f.blocked) continue;
    }
    let travel = STRIDE * dt;
    while (travel > 1e-6 && s.field) {
      if (!f.next) {
        if (!f.via && same(f, f.destination)) {
          arrive(state, s);
          break;
        }
        if (!f.path.length || !fieldPassable(grid, f.path[0])) {
          replan(grid, state, s);
          if (f.blocked) break;
        }
        f.next = f.path.shift() ?? null;
        if (!f.next) continue;
      }
      const step = Math.min(travel, 1 - f.fraction);
      f.fraction += step;
      travel -= step;
      if (f.fraction >= 1 - 1e-6) {
        f.x = f.next.x;
        f.z = f.next.z;
        f.next = null;
        f.fraction = 0;
        if (f.via && same(f,f.via)) delete f.via;
        if (!f.via && same(f, f.destination)) arrive(state, s);
      }
    }
  }
}

// Visibility in the existing coarse game grid. Sample densely enough not to
// shoot through the middle of a static/dynamic wall. Water and road lanes do
// not themselves block sight. Building corners aren't absolute visual cover.
function visible(grid, from, target) {
  const tiles = Math.ceil(Math.hypot(target.wx - from.wx, target.wz - from.wz) / (TILE_SIZE / 4));
  for (let i = 1; i < tiles; i++) {
    const x = Math.floor((from.wx + (target.wx - from.wx) * i / tiles) / TILE_SIZE + GRID_SIZE / 2);
    const z = Math.floor((from.wz + (target.wz - from.wz) * i / tiles) / TILE_SIZE + GRID_SIZE / 2);
    const c = getCell(grid, x, z);
    if (!c || c.staticBlocker || (c.occupiedBy && !c.road)) return false;
  }
  return true;
}

export function tickFieldDefense(state, grid, dt, zombies, mods, onShot) {
  const deployed = state.survivors.filter((s) => s.field).map((s) => {
    const { x, z } = fieldWorld(s.field);
    return { s, wx: x, wz: z };
  });
  if (!deployed.length) return;
  for (const p of deployed) {
    const f = p.s.field;
    f.cooldown = Math.max(0, f.cooldown - dt);
    if (f.order !== 'guard' || f.next || f.path.length || f.blocked || f.cooldown > 0) continue;
    let target = null;
    let dmin = RANGE ** 2;
    for (const zombie of zombies.zombies) {
      if (zombie.state === 'dying') continue;
      const d = distance2(p, zombie.wx, zombie.wz);
      if (d > dmin || !visible(grid, p, zombie)) continue;
      dmin = d;
      target = zombie;
    }
    if (target) {
      zombies.damageZombie(target, SHOT_DAMAGE * (mods?.garrisonDamage ?? 1));
      f.cooldown = SHOT_SECONDS;
      onShot?.(p, target);
    }
  }

  // Each nearby zombie inflicts contact danger on one field survivor at
  // a time; no cloned attacks against the entire roster. Refuge workers and
  // tower garrisons still use the upstream system.
  for (const zombie of zombies.zombies) {
    if (zombie.state === 'dying') continue;
    let victim = null;
    let dmin = CONTACT ** 2;
    for (const p of deployed) {
      if (p.s.fieldHp <= 0) continue;
      const d = distance2(p, zombie.wx, zombie.wz);
      if (d > dmin || !visible(grid, p, zombie)) continue;
      dmin = d;
      victim = p.s;
    }
    if (victim) victim.fieldHp = Math.max(0, victim.fieldHp - zombie.damage * dt * 2);
  }
  const dead = deployed.map((p) => p.s).filter((s) => s.fieldHp <= 0);
  loseSurvivors(state, dead, (s) => `队员 #${s.id} 在外勤中遇难。`);
}

export function serializeFieldSurvivor(s) {
  const f = s.field;
  if (!f && s.fieldHp == null) return {};
  const data = { fieldHp: s.fieldHp };
  if (f) data.field = {
    x: f.x, z: f.z, next: f.next, fraction: f.fraction,
    order: f.order, destination: f.destination, cooldown: f.cooldown,
    ...(f.via ? {via:f.via} : {}),
  };
  return data;
}

export function restoreFieldSurvivor(grid, s, saved) {
  if (Number.isFinite(saved?.fieldHp)) s.fieldHp = Math.min(HEALTH, Math.max(1, saved.fieldHp));
  const f = saved?.field;
  if (!f) return;
  const nextOK = f.next == null || (tilePoint(f.next) && adjacent(f, f.next) && fieldPassable(grid, f.next));
  const fractionOK = Number.isFinite(f.fraction) && f.fraction >= 0 && f.fraction < 1 && (f.next != null || f.fraction === 0);
  if (!fieldPassable(grid, f) || !nextOK || !fractionOK || !tilePoint(f.destination) ||
      !getCell(grid, f.destination.x, f.destination.z) || !['guard', 'return'].includes(f.order)) {
    throw new Error('Saved squad position or order is invalid on this campus');
  }
  s.fieldHp ??= HEALTH;
  s.buildingId = null;
  const depot=grid.district?.locations.depot;
  const via=(f.order==='guard' && f.via && depot?.northVia &&
    same(f.destination,depot.point) && same(f.via,depot.northVia)) ? {...depot.northVia} : null;
  s.field = {
    ...point(f.x, f.z), next: f.next && point(f.next.x, f.next.z), fraction: f.fraction,
    order: f.order, destination: point(f.destination.x, f.destination.z),
    path: [], blocked: false, cooldown: Number.isFinite(f.cooldown) ? Math.min(SHOT_SECONDS, Math.max(0, f.cooldown)) : 0,
    replan: 0, ...(via ? {via} : {}),
  };
}

export function restoreFieldPaths(state, grid) {
  // Replan only once all units are present, so route choice can take other
  // deployments into account. Complete saved mid-steps before replanning.
  for (const s of state.survivors) {
    if (s.field && !s.field.next && (s.field.via || !same(s.field, s.field.destination))) {
      replan(grid, state, s);
    }
  }
}
