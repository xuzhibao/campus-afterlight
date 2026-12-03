// Read-only presentation model: record only genuine damage dealt by a
// zombie to a building. No changes to travel, detection, damage or health.

import { tileToWorld } from '../world/grid.js';

const HOLD_SECONDS = 9; // keep recent incidents reachable while looking away
const DIRECTIONS = ['北', '东北', '东', '东南', '南', '西南', '西', '西北'];

function bearing(from, source) {
  const dx = source.wx - from.x;
  const dz = source.wz - from.z;
  if (Math.hypot(dx, dz) < .1) return '近处';
  // The owner map's +Z is south. Labels remain map-relative as the camera rotates.
  return DIRECTIONS[(Math.round(Math.atan2(dx, -dz) / (Math.PI / 4)) + 8) % 8];
}

export function createNightThreats(state) {
  const latest = new Map();
  let night = null;
  let tick = 0;

  function syncNight() {
    const current = state.phase === 'night' ? state.day : null;
    if (current !== night) {
      night = current;
      latest.clear();
    }
  }

  function beginTick() {
    syncNight();
    tick++;
  }

  function hit(building, attacker) {
    if (night == null) return;
    const id = building.id;
    let incident = latest.get(id);
    if (!incident) {
      incident = {
        id, defId: building.defId, center: tileToWorld(
          building.x + (building.w - 1) / 2,
          building.z + (building.h - 1) / 2,
        ),
        w: building.w, h: building.h, tick: -1, sources: new Map(), last: 0,
      };
      latest.set(id, incident);
    }
    if (incident.tick !== tick) {
      incident.tick = tick;
      incident.sources.clear();
    }
    incident.sources.set(attacker.id, bearing(incident.center, attacker));
    incident.last = state.timeInPhase;
  }

  function incidents() {
    syncNight();
    if (night == null) return [];
    const result = [];
    for (const [id, incident] of latest) {
      if (state.timeInPhase - incident.last > HOLD_SECONDS) {
        latest.delete(id);
        continue;
      }
      const building = state.buildings.find((b) => b.id === id);
      const active = !!building && incident.tick === tick;
      const counts = new Map();
      for (const direction of incident.sources.values()) {
        counts.set(direction, (counts.get(direction) ?? 0) + 1);
      }
      const directions = [...counts]
        .sort((a, b) => b[1] - a[1])
        .map(([direction]) => direction === '近处' ? direction : direction + '侧');
      result.push({
        id, defId: incident.defId, center: incident.center, w: incident.w, h: incident.h,
        directions, attackerCount: incident.sources.size, active, destroyed: !building,
        workers: building?.workers.length ?? 0, last: incident.last,
      });
    }
    return result.sort((a, b) => Number(b.active) - Number(a.active) ||
      b.workers - a.workers || b.last - a.last || a.id - b.id);
  }

  return { beginTick, hit, incidents };
}
