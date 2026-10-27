import {createSchedule} from './rpg-schedule.js';
import {createCommunity} from './rpg-community.js';
import { activePrototypeSets, PROTOTYPE_SETS } from './rpg-prototypes.js';
// Persisted systems are data driven and renderer independent.
export const SPECIALIZATIONS = [
  { id: 'survival', name: '荒野生存', description: '更强恢复、污染抗性、补给效率与搜刮收益。' },
  { id: 'engineering', name: '战地工程', description: '强化陷阱与自动炮台，提升材料回收和装备防护。' },
  { id: 'combat', name: '近战突击', description: '提高横扫、攻速和近战爆发，适合主动攻坚。' },
];
export const FACILITIES = [
  { id: 'medical', name: '医疗站', description: '提高药效、恢复与重伤恢复速度。', maxLevel: 5, baseCost: 45, scrap: 7, circuit: 1, reputation: 0 },
  { id: 'workshop', name: '改装工坊', description: '提高护甲、背包容量；解锁维修、强化与改造。', maxLevel: 5, baseCost: 55, scrap: 10, circuit: 2, reputation: 0 },
  { id: 'grid', name: '应急电网', description: '提高远程和炮台效率，解锁派遣与自动补给。', maxLevel: 5, baseCost: 65, scrap: 10, circuit: 3, reputation: 10 },
  { id: 'purifier', name: '校园净化系统', description: '降低污染，稳定高深度远征与世界修复。', maxLevel: 5, baseCost: 75, scrap: 12, circuit: 3, reputation: 15 },
];
export const EXPEDITION_MODES = [
  { id: 'salvage', name: '稳健回收', description: '材料优先，低风险、低经验。', duration: 16, offlineRecoveryDelay: 6, offlineEfficiency: .55, reward: .75, gearChance: .06, damage: .45, eliteChance: 0, eliteInterval: 90 },
  { id: 'patrol', name: '常规清剿', description: '持续经验、信用点与装备掉落。', duration: 12, offlineRecoveryDelay: 6, offlineEfficiency: .65, reward: 1, gearChance: .12, damage: .8, eliteChance: .05, eliteInterval: 60 },
  { id: 'elite', name: '精英猎杀', description: '精英与装备优先；校园修复后可追踪原型，高压交火抑制离线回复。', duration: 18, offlineRecoveryDelay: 12, offlineEfficiency: .7, reward: 1.7, gearChance: .36, damage: 1.3, eliteChance: .25, eliteInterval: 45 },
  { id: 'containment', name: '核心攻坚', description: '侧重隔离碎片与首领攻坚；装备掉落较少，高压交火抑制离线回复。', duration: 30, offlineRecoveryDelay: 24, offlineEfficiency: .75, reward: 2.7, gearChance: .20, damage: 1.8, eliteChance: .4, eliteInterval: 30 },
];
export function expeditionEnemyDamage(mode) {
  const baseline = EXPEDITION_MODES.find(m => m.id === 'patrol');
  return (EXPEDITION_MODES.find(m => m.id === mode) || baseline).damage / baseline.damage;
}

export const DISPATCHES = [
  { id: 'supply', name: '后勤运输', description: '派遣运输机获取口粮与急救物资。', duration: 90, cost: { credits: 20, scrap: 3 }, reward: { ration: 3, medkit: 1 } },
  { id: 'survey', name: '地下勘测', description: '投入能源，回收稀有电路。', duration: 180, cost: { credits: 40, circuit: 1 }, reward: { circuit: 5, scrap: 6 } },
  { id: 'reclaim', name: '废墟回收', description: '无人回收车持续补充制造材料。', duration: 120, cost: { credits: 25 }, reward: { scrap: 12 } },
];
export const CONTRACTS = [
  { id: 'daily-supply', name: '日常委托：补充储备', period: 'daily', goal: 'scavenges', target: 12, reward: { credits: 35, reputation: 4, items: { medkit: 1 } } },
  { id: 'daily-patrol', name: '日常委托：清除感染', period: 'daily', goal: 'kills', target: 20, reward: { credits: 50, reputation: 5, items: { circuit: 2 } } },
  { id: 'daily-maker', name: '日常委托：后勤生产', period: 'daily', goal: 'crafted', target: 4, reward: { credits: 25, reputation: 4, items: { scrap: 4 } } },
  { id: 'weekly-elite', name: '每周悬赏：高危排查', period: 'weekly', goal: 'elites', target: 12, reward: { credits: 160, reputation: 12, items: { core: 2 } } },
  { id: 'weekly-echo', name: '每周悬赏：回声隔离', period: 'weekly', goal: 'dungeons', target: 3, reward: { credits: 120, reputation: 12, items: { core: 1, access: 1 } } },
];
export const ACHIEVEMENTS = [
  { id: 'first-foray', name: '第一次出击', goal: 'kills', target: 1, reward: 3 },
  { id: 'scavenger', name: '回收专家', goal: 'scavenges', target: 50, reward: 8 },
  { id: 'builder', name: '重建者', goal: 'facilityUpgrades', target: 4, reward: 10 },
  { id: 'veteran', name: '校园守望者', goal: 'kills', target: 150, reward: 12 },
  { id: 'collector', name: '稀有信号', goal: 'rareGear', target: 5, reward: 10 },
  { id: 'core-breaker', name: '核心突破', goal: 'bosses', target: 1, reward: 12 },
];

export function createExtensions() {
  return {
    community: createCommunity(),lastOfflineReport:null,schedule:createSchedule(),
    storage: {sequence:0,containers:[]},market:null,carry:{deposited:{},uncollected:{},noticeAt:0},
    specialization: null, facilities: { medical: 0, workshop: 0, grid: 0, purifier: 0 }, reputation: 0,
    gearBag: [], equippedGear: { weapon: null, armor: null },
    research: { target: null, progress: Object.fromEntries(PROTOTYPE_SETS.map(s => [s.id, 0])), claims: Object.fromEntries(PROTOTYPE_SETS.map(s => [s.id, 0])) },
    expedition: { zone: 'outskirts', depth: 1, mode: 'patrol', retreatHp: .3, autoHeal: true, autoSupply: false },
    risk: { injuryUntil: 0, exposure: 0, safeRecovery: false },
    loot: { pity: 0, capacity: 20, filter: { minQuality: 'common', action: 'keep' } },
    story: { claimed: [], choices: {} }, contracts: {}, dispatches: [],
    collection: { enemies: {}, achievements: [], gear: [], zones: ['campus'] },
    journal: { processedEvents: [], eventWatermarks: {}, objectiveKeys: [], claimedDungeonWeeks: [], firstDungeon: false, sequence: 0 },
    supply: { spent: 0, purchased: 0, blockedReason:null, blockedAt:0 }, session: { offlineEfficiency: 1, supplyBlockedReason:null },
  };
}

export function deriveCombatStats(s, items, gearStats) {
  const weapon = gearStats(s.equippedGear.weapon) || items[s.equipment.weapon] || {};
  const armor = gearStats(s.equippedGear.armor) || items[s.equipment.armor] || {};
  const combat = s.skills.combat.level, survival = s.skills.survival.level, engineering = s.skills.engineering.level;
  const build = s.specialization;
  const sets = new Set(activePrototypeSets(s).map(s => s.id)), patrol = sets.has('fieldkit'), assault = sets.has('assault'), relay = sets.has('relay');
  const attack = (weapon.attack || 0) + (armor.attack || 0);
  const defense = (armor.defense || 0) + (weapon.defense || 0) + s.facilities.workshop * 1.5;
  const aff = key => (weapon[key] || 0) + (armor[key] || 0);
  return {
    attack, defense, maxHp: s.maxHp, maxEnergy: s.maxEnergy,
    damage: (15 + attack + combat * 2) * (build === 'combat' ? 1.25 : 1),
    attackInterval: Math.max(.25, .62 / (1 + s.level * .02 + aff('haste') + (build === 'combat' ? .18 : 0))),
    rangeDamage: (10 + attack * .5 + engineering * 1.1 + s.facilities.grid * 2) * (build === 'engineering' ? 1.15 : 1),
    rangeInterval: Math.max(.7, 1.65 / (1 + engineering * .015 + s.facilities.grid * .05)), range: 18 + survival * .12,
    meleeRange: 4.4 + (build === 'combat' ? .7 : 0), cleave: build === 'combat' ? 3 + Math.floor(combat / 6) : 2,
    damageReduction: Math.min(.7, defense / 45 + engineering * .008 + (build === 'engineering' ? .06 : 0)),
    regen: .35 + survival * .1 + s.facilities.medical * .1 + aff('regen') + (build === 'survival' ? .65 : 0) + (patrol ? .85 : 0),
    heal: 45 + survival * .8 + s.facilities.medical * 4 + (build === 'survival' ? 12 : 0) + (patrol ? 8 : 0),
    trapMultiplier: (1 + engineering * .055 + (build === 'engineering' ? .5 : 0)) * (relay ? 1.25 : 1),
    trapInterval: Math.max(3, 8 - engineering * .08 - (build === 'engineering' ? 2 : 0)), trapCost: (build === 'engineering' ? 3 : 4) - (relay ? 1 : 0),
    turretDamage: (9 + engineering * 1.1 + s.facilities.grid * 2) * (build === 'engineering' ? 1.5 : 1),
    turretInterval: Math.max(.5, 1.2 - s.facilities.grid * .05) * (relay ? .8 : 1), turretCost: (build === 'engineering' ? 6 : 8) - (relay ? 2 : 0),
    contaminationResistance: Math.min(.8, survival * .008 + s.facilities.purifier * .08 + aff('resist') + (build === 'survival' ? .2 : 0) + (patrol ? .12 : 0)),
    pollutionResistance: Math.min(.8, survival * .008 + s.facilities.purifier * .08 + aff('resist') + (build === 'survival' ? .2 : 0) + (patrol ? .12 : 0)),
    magnet: 3.2 + survival * .08 + (build === 'survival' ? 1.5 : 0) + (patrol ? 1 : 0), moveSpeed: 6.5 + aff('speed') + (build === 'combat' ? .3 : 0),
    armorPenetration:Math.min(.6,aff('armorPenetration')+(build==='combat'?.12:0)),
    damageType:weapon.damageType==='energy'?'energy':'physical',energyResistance:Math.min(.6,aff('energyResistance')+engineering*.004+(build==='engineering'?.1:0)),
    critChance: assault ? .18 : 0, critMultiplier: 1.65, dashCritBonus: assault ? .22 : 0, dashCritWindow: assault ? 3 : 0,
    retreatHp: s.expedition.retreatHp, depth: s.expedition.depth, focus: build || 'balanced',
  };
}

export function periodKey(period, time) {
  // Periods use fixed UTC day/Monday-week boundaries, independent of device timezone.
  return period === 'weekly' ? `w${Math.floor((time + 3 * 86400000) / (7 * 86400000))}` : `d${Math.floor(time / 86400000)}`;
}

export function facilityCost(facility, level) {
  return { credits: Math.floor(facility.baseCost * (level + 1) ** 1.7), scrap: facility.scrap * (level + 1), circuit: facility.circuit * (level + 1) };
}

export function clampFinite(v, fallback, min = 0, max = 1e6) { return Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : fallback; }
