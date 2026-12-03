// Tech tree: research point generation, spending and unlock checks.
// Pure logic, no I/O.

import { pushEvent } from './state.js';

const DAY_LENGTH = 90; // seconds per game day (mirrors state.js CONFIG)

export const TECHS = {
  forestry: {
    name: '林业',
    desc: '解锁育林站，可在草地植树。',
    cost: 10,
    effects: {},
    unlocks: ['forester'],
  },
  batteries: {
    name: '储能',
    desc: '解锁储能电池，可储存多余电力。',
    cost: 15,
    effects: {},
    unlocks: ['battery'],
  },
  solar2: {
    name: '先进光伏',
    desc: '解锁光伏电站，效能高于基础太阳能板。',
    cost: 15,
    effects: {},
    unlocks: ['solar-plant'],
  },
  mining: {
    name: '深层采矿',
    desc: '解锁矿场，可从矿脉开采金属。',
    cost: 20,
    effects: {},
    unlocks: ['mine'],
  },
  efficiency: {
    name: '采集效率',
    desc: '采集产出提高 25%。',
    cost: 20,
    effects: { extractProd: 1.25 },
    unlocks: [],
  },
  medicine: {
    name: '医疗',
    desc: '饥饿和口渴增长减缓 30%。',
    cost: 25,
    effects: { hungerRate: 0.7, thirstRate: 0.7 },
    unlocks: [],
  },
  ballistics: {
    name: '弹道学',
    desc: '防御塔伤害提高 50%，射程扩大，并解锁远程炮塔。',
    cost: 25,
    effects: { towerDamage: 1.5, towerRangeMul: 1.17 },
    unlocks: ['sniper'],
  },
  concrete: {
    name: '钢筋混凝土',
    desc: '解锁最高等级防线混凝土墙。',
    cost: 25,
    effects: {},
    unlocks: ['concrete-wall'],
  },
};

// Advances research by dt seconds: every lab (def.researchRate > 0) adds
// researchRate * (workers / jobs) * dt / dayLength points. Power is not
// required. Returns the updated total.
export function tickResearch(state, dt, DEFS) {
  let gain = 0;
  for (const b of state.buildings) {
    const def = DEFS[b.defId];
    if (!def || !(def.researchRate > 0)) continue;
    const ratio = def.jobs ? Math.min(b.workers.length, def.jobs) / def.jobs : 1;
    if (ratio <= 0) continue;
    gain += (def.researchRate * ratio * dt) / DAY_LENGTH;
  }
  if (gain > 0) {
    state.researchPoints = (state.researchPoints ?? 0) + gain;
  }
  return state.researchPoints ?? 0;
}

// True when the tech exists, is not yet researched and is affordable.
export function canResearch(state, id) {
  const tech = TECHS[id];
  if (!tech) return false;
  if (state.researched?.includes(id)) return false;
  return (state.researchPoints ?? 0) >= tech.cost;
}

// Spends the points and unlocks the tech. Returns true on success
// (points are left untouched on failure).
export function research(state, id) {
  if (!canResearch(state, id)) return false;
  const tech = TECHS[id];
  state.researchPoints -= tech.cost;
  state.researched = state.researched ?? [];
  state.researched.push(id);
  pushEvent(state, 'research', `科研完成：${tech.name}。`);
  return true;
}

// True when the building definition is available given the researched techs.
export function isUnlocked(state, def) {
  return !def.requiresTech || (state.researched ?? []).includes(def.requiresTech);
}
