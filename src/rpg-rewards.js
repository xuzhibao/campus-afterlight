import { EXPEDITION_MODES } from './rpg-systems.js';

// Quotes are side-effect free and shared by actual payouts and departure previews.
export function worldKillRewards(state, { type = 'zombie', zone = 'outskirts', elite = false, boss = false, offline = false, mode = state.expedition.mode, depth = state.expedition.depth, effects = {} } = {}) {
  const policy = EXPEDITION_MODES.find(m => m.id === mode) || EXPEDITION_MODES[1];
  const enemyMultiplier = type === 'brute' ? 2 : type === 'runner' ? 1.3 : 1;
  const efficiency = offline ? Math.min(.95, policy.offlineEfficiency + (effects.offlineEfficiency || 0)) : 1;
  const eligible = policy.id === 'salvage' || policy.id === 'patrol' || elite || boss;
  const rewardMultiplier = eligible ? policy.reward : 1;
  const gearChance = eligible ? policy.gearChance : EXPEDITION_MODES.find(m => m.id === 'patrol').gearChance;
  const scale = rewardMultiplier * (1 + (depth - 1) * .12) * efficiency * (boss ? 4 : 1);
  return {
    credits: Math.max(1, Math.round((zone === 'reactor' ? 8 : 5) * enemyMultiplier * scale)),
    xp: Math.max(1, Math.round(((zone === 'reactor' ? 18 : 12) * enemyMultiplier + state.skills.combat.level - 1) * scale)),
    scrap: (policy.id === 'salvage' ? 3 : 1) * (effects.materialMultiplier ?? 1),
    scrapChance: efficiency, circuitChance: (zone === 'reactor' ? .28 : .1) * efficiency,
    shardChance: elite && !boss ? (policy.id === 'containment' ? .30 : .18) * efficiency : 0, cores: boss ? 2 : 0,
    gearChance: Math.max(0, gearChance + (effects.gearChance || 0)) * (elite ? 1.5 : 1) * efficiency,
    efficiency,
  };
}
