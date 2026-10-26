export const QUALITIES = [
  { id: 'common', name: '普通', multiplier: 1, weight: .62, color: '#94a3b8' },
  { id: 'rare', name: '精良', multiplier: 1.2, weight: .28, color: '#60a5fa' },
  { id: 'epic', name: '史诗', multiplier: 1.48, weight: .085, color: '#c084fc' },
  { id: 'legendary', name: '传说', multiplier: 1.85, weight: .015, color: '#fbbf24' },
];
export const AFFIXES = [
  { id: 'attack', name: '锋锐', min: 1, max: 5 }, { id: 'defense', name: '稳固', min: 1, max: 4 },
  { id: 'haste', name: '迅捷', min: .02, max: .09 }, { id: 'regen', name: '自愈', min: .08, max: .35 },
  { id: 'armorPenetration', name: '穿透', min:.025, max:.08 }, { id:'energyResistance', name:'绝缘', min:.02, max:.08 },
  { id: 'resist', name: '净化', min: .02, max: .12 }, { id: 'speed', name: '轻盈', min: .08, max: .4 },
];

export function rollAffixes(quality, random) {
  const rank = Math.max(0, QUALITIES.findIndex(q => q.id === quality));
  const count = rank === 0 ? 0 : rank === 1 ? 1 : rank === 2 ? 2 : 3;
  const pool = [...AFFIXES]; const affixes = [];
  for (let i = 0; i < count; i++) { const a = pool.splice(Math.floor(random() * pool.length), 1)[0]; affixes.push({ id: a.id, value: Math.round((a.min + random() * (a.max - a.min)) * 1000) / 1000 }); }
  return affixes;
}

export function makeGear({ uid, zone = 'outskirts', depth = 1, elite = false, boss = false, pity = 0, baseIds = null, minQuality = null }, random) {
  const guaranteed = boss || pity >= 19;
  const roll = random(); let quality = roll < .015 + depth * .002 ? 'legendary' : roll < .1 + depth * .007 ? 'epic' : roll < .38 + (elite ? .15 : 0) ? 'rare' : 'common';
  if (guaranteed && quality === 'common') quality = 'rare';
  if (minQuality && qualityRank(quality) < qualityRank(minQuality)) quality = minQuality;
  const pool = baseIds?.length ? baseIds : zone === 'reactor' ? ['arcblade', 'nanoweave', 'railrifle', 'shockbaton'] : ['shockbaton', 'armor', 'steelblade', 'scoutvest'];
  return { uid, baseId: pool[Math.floor(random() * pool.length)], quality, affixes: rollAffixes(quality, random), enhance: 0, durability: 100, maxDurability: 100 };
}

export function gearStats(gear, items) {
  if (!gear || !items[gear.baseId]) return null;
  const base = items[gear.baseId]; const quality = QUALITIES.find(q => q.id === gear.quality) || QUALITIES[0];
  const condition = gear.durability <= 0 ? .35 : gear.durability < 20 ? .7 : 1;
  const stats = { ...base, attack: ((base.attack || 0) * quality.multiplier + gear.enhance * 2) * condition,
    defense: ((base.defense || 0) * quality.multiplier + gear.enhance * 1.2) * condition };
  stats.armorPenetration=(base.armorPenetration||0)*condition;stats.energyResistance=(base.energyResistance||0)*condition;
  for (const aff of gear.affixes) stats[aff.id] = (stats[aff.id] || 0) + aff.value * condition;
  return stats;
}

export function salvageYield(gear) { const rank = Math.max(0, QUALITIES.findIndex(q => q.id === gear.quality)); return { scrap: 2 + rank * 2, ...(rank > 0 ? { circuit: rank } : {}) }; }
export function gearSalePrice(gear) { const rank = Math.max(0, QUALITIES.findIndex(q => q.id === gear.quality)); return 8 + rank * 12; }
export function qualityRank(id) { return QUALITIES.findIndex(q => q.id === id); }

export function validateGear(value, items) {
  if (!value || typeof value.uid !== 'string' || !/^gear-[a-z0-9-]{1,80}$/.test(value.uid) || !items[value.baseId]?.slot) return null;
  const n = (v, fallback, max) => Number.isFinite(v) ? Math.max(0, Math.min(max, v)) : fallback;
  const quality = QUALITIES.some(q => q.id === value.quality) ? value.quality : 'common';
  const affixes = [];
  for (const aff of Array.isArray(value.affixes) ? value.affixes.slice(0, 3) : []) { const rule = AFFIXES.find(a => a.id === aff.id); if (rule && !affixes.some(a => a.id === rule.id)) affixes.push({ id: rule.id, value: Math.max(rule.min, n(aff.value, rule.min, rule.max)) }); }
  return { uid: value.uid, baseId: value.baseId, quality, affixes, enhance: Math.floor(n(value.enhance, 0, 8)), durability: n(value.durability, 100, 100), maxDurability: 100 };
}

export function formatAffix(aff){const name=AFFIXES.find(a=>a.id===aff.id)?.name||aff.id,percent=['haste','resist','armorPenetration','energyResistance'].includes(aff.id);return name+' +'+(percent?Math.round(aff.value*1000)/10+'%':aff.value);}
