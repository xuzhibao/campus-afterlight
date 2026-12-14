import * as Schedule from './rpg-schedule.js';
import {restoreOfflineReport} from './rpg-offline-report.js';
import {quotePackChange,applyPackChange,receiveItem,carryStatus,depotItems} from './rpg-carry.js';
import {createMarket,restoreMarket,refreshMarket,marketView,shopUnitPrice,quoteMarketTrade,commitMarketTrade,quoteMarketOrder,commitMarketOrder,sellFilteredGear} from './rpg-market.js';
import {restoreStorage} from './rpg-storage.js';
import {maintenanceBudget,reserveMaintenance} from './rpg-maintenance.js';
import {COMMUNITY_GROUPS,RESCUE_ROUTES,restoreCommunity} from './rpg-community.js';
import { PROTOTYPE_SETS, RESEARCH_COSTS, RESEARCH_TARGET, researchRequirement, researchMinimumQuality, researchCost, activePrototypeSets, eligibleResearch } from './rpg-prototypes.js';
import { objectivePlan } from './rpg-objective-plans.js';
import { DUNGEON_RULES, dungeonWear, validateDungeonReport } from './rpg-dungeon-rules.js';
import { worldKillRewards } from './rpg-rewards.js';
import {MAP_EVENT_COOLDOWN,mapEventsFor,mapEventEffects,mapEventReward} from './rpg-map-events.js';
import {STORY_CHAPTERS} from './rpg-story-content.js';
import { ROOMS, SKILLS, ITEMS, RECIPES, QUESTS, ACTIVITIES } from './mud-data.js';
import { createExtensions, deriveCombatStats, expeditionEnemyDamage, FACILITIES, SPECIALIZATIONS, EXPEDITION_MODES, DISPATCHES, CONTRACTS, ACHIEVEMENTS, facilityCost, periodKey } from './rpg-systems.js';
import { makeGear, gearStats, validateGear, rollAffixes, salvageYield, gearSalePrice, qualityRank, QUALITIES } from './rpg-loot.js';
import { getObjectives as objectivesFor, getUnlocks as unlocksFor, STORY_OBJECTIVES, STORY_CHOICES } from './rpg-progression.js';

const roomById = Object.fromEntries(ROOMS.map(r => [r.id, r]));
const activityById = Object.fromEntries(ACTIVITIES.map(a => [a.id, a]));
const numeric = (v, fallback, min = 0, max = 1e6) => Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;
const integer = (v, fallback, min = 0, max = 1e6) => Math.floor(numeric(v, fallback, min, max));
const clone = value => JSON.parse(JSON.stringify(value));
const validObject = value => value && typeof value === 'object' && !Array.isArray(value);
const OFFLINE_LIMIT = 8 * 60 * 60;

function expeditionDamage(s, stats, { zone = s.expedition.zone, depth = s.expedition.depth, mode = s.expedition.mode, roll = .5 } = {}) {
  const policy = EXPEDITION_MODES.find(m => m.id === mode) || EXPEDITION_MODES[1];
  return Math.max(2, Math.round((5 + (zone === 'reactor' ? 20 : 10) + depth * 3 + roll * 8) * policy.damage * (1 + s.risk.exposure * .004) * (1 - stats.damageReduction) - stats.attack * .2 - s.skills.combat.level));
}

function fresh(now, seed) {
  return {
    ...createExtensions(), version: 2, roomId: 'shelter', name: '校园幸存者', level: 1, xp: 0, xpNext: 40,
    hp: 100, maxHp: 100, energy: 100, maxEnergy: 100, credits: 35,
    inventory: { scrap: 4, circuit: 1, ration: 3, medkit: 2, baton: 1, access: 1 },
    equipment: { weapon: 'baton', armor: null },
    skills: Object.fromEntries(SKILLS.map(s => [s.id, { level: 1, xp: 0, xpNext: 40 }])),
    activity: null, trainingSkill: 'survival', quests: Object.fromEntries(QUESTS.map(q => [q.id, { accepted: false, progress: 0, claimed: false }])),
    logs: [], total: { scavenges: 0, kills: 0, trained: 0, crafted: 0, dungeons: 0, elites: 0, bosses: 0, rareGear: 0, facilityUpgrades: 0, objectives: 0, dispatches: 0, deaths: 0, salvaged: 0, prototypeDrops: 0 },
    offline: null, savedAt: now, pendingDungeon: null, clock: 0, cooldowns: { heal: 0, dungeon: 0 }, rng: seed >>> 0 || 1,
  };
}

export const MUD_DEPARTURE = '传送已启动。副本期间主城挂机暂停。';
export const MUD_WELCOME = '欢迎回到校园。与主城 NPC 交谈、训练和补给，再通过传送点前往危险区。';

export class MudGame {
  constructor({ save = null, now = Date.now(), seed = 20261004, scheduleGuard = null, onBeforeOffline = null, logbook = null } = {}) {
    now = numeric(now, Date.now(), 0, 1e15);
    // Renderer capability guard: return an unavailable reason, or an empty string.
    this._scheduleGuard = typeof scheduleGuard === 'function' ? scheduleGuard : null;
    this._onBeforeOffline = typeof onBeforeOffline === 'function' ? onBeforeOffline : null;
    this._time = now;
    this._logId = 0;
    this.logbook = logbook;
    this.state = fresh(now, seed);this.state.market=createMarket(now);
    if (typeof save === 'string') { try { save = JSON.parse(save); } catch { save = null; } }
    if (validObject(save) && [1, 2].includes(save.version)) this._load(save, now);
    if (!this.state.logs.length) this.log(logbook?.welcome ?? MUD_WELCOME, 'system');
  }

  _load(save, now) {
    const s = this.state;
    s.roomId = roomById[save.roomId] ? save.roomId : s.roomId;
    s.name = typeof save.name === 'string' ? save.name.slice(0, 24) : s.name;
    s.level = integer(save.level, 1, 1, 50); s.maxHp = 100 + (s.level - 1) * 6;
    if (validObject(save.campusCasualty)) {
      s.campusCasualty = {loss: integer(save.campusCasualty.loss, 0, 0, s.maxHp - 60), fallen: save.campusCasualty.fallen === true};
      s.maxHp -= s.campusCasualty.loss;
    }
    s.xpNext = 40 + (s.level - 1) * 22; s.xp = integer(save.xp, 0, 0, s.xpNext - 1);
    for (const skill of SKILLS) {
      const stored = save.skills?.[skill.id];
      if (!validObject(stored)) continue;
      const level = integer(stored.level, 1, 1, 30);
      s.skills[skill.id] = { level, xp: integer(stored.xp, 0, 0, level * 40 - 1), xpNext: level * 40 };
    }
    s.maxEnergy = 100 + (s.skills.survival.level - 1) * 4;
    s.hp = s.campusCasualty?.fallen ? 0 : numeric(save.hp, s.maxHp, 1, s.maxHp); s.energy = numeric(save.energy, s.maxEnergy, 0, s.maxEnergy);
    s.credits = integer(save.credits, 35);
    if (validObject(save.inventory)) s.inventory = Object.fromEntries(Object.keys(ITEMS).map(id => [id, integer(save.inventory[id], 0)]).filter(([, n]) => n > 0));
    for (const slot of ['weapon', 'armor']) {
      const id = save.equipment?.[slot];
      s.equipment[slot] = ITEMS[id]?.slot === slot && s.inventory[id] > 0 ? id : null;
    }
    for (const q of QUESTS) {
      const stored = save.quests?.[q.id];
      if (validObject(stored)) s.quests[q.id] = { accepted: stored.accepted === true, progress: integer(stored.progress, 0, 0, q.target), claimed: stored.accepted === true && stored.claimed === true };
    }
    for (const key of Object.keys(s.total)) s.total[key] = integer(save.total?.[key], 0);
    this._loadExtensions(save, now);
    s.trainingSkill = SKILLS.some(k => k.id === save.trainingSkill) ? save.trainingSkill : 'survival';
    s.clock = numeric(save.clock, 0, 0, 1e12); s.rng = integer(save.rng, s.rng, 1, 4294967295);
    s.cooldowns.heal = numeric(save.cooldowns?.heal, 0, 0, 5); s.cooldowns.dungeon = numeric(save.cooldowns?.dungeon, 0, 0, 120);
    if (Array.isArray(save.logs)) s.logs = save.logs.slice(-100).filter(l => validObject(l) && typeof l.text === 'string').map(l => ({ id: ++this._logId, time: numeric(l.time, now, 0, 1e15), ...(typeof l.t === 'string' && l.t.length <= 64 ? { t: l.t } : {}), text: l.text.slice(0, 300), kind: ['system', 'success', 'combat', 'danger', 'loot', 'info'].includes(l.kind) ? l.kind : 'info' }));
    const pending = save.pendingDungeon;
    if (validObject(pending) && typeof pending.token === 'string' && /^echo-[a-z0-9-]{6,80}$/.test(pending.token)) s.pendingDungeon = { token: pending.token, startedAt: numeric(pending.startedAt, now, 0, 1e15), startClock: numeric(pending.startClock, s.clock, 0, 1e12), roomId: 'stadium' , gearUids: Array.isArray(pending.gearUids) ? [...new Set(pending.gearUids.filter(uid => s.gearBag.some(g => g.uid === uid)))].slice(0, 2) : Object.values(s.equippedGear).filter(Boolean) };
    if(s.pendingDungeon&&s.schedule.status==='running')Schedule.pause(this,'副本进行中，排程已暂停。');
    const active = activityById[save.activity?.id];
    if (!s.pendingDungeon && active && this.availableActivities().some(a => a.id === active.id)) { const duration = active.id === 'patrol' ? this.getPatrolDuration() : active.duration; s.activity = { id: active.id, progress: numeric(save.activity.progress, 0, 0, duration - 1e-6), duration }; }
    if (this._onBeforeOffline) {
      const check = this._onBeforeOffline({ save: clone(save), state: clone(s) });
      if (check && typeof check === 'object' && check.ok === false) {
        const error = new Error(typeof check.message === 'string' ? check.message : '恢复前检查未通过。');
        error.restoreCheck = check;
        throw error;
      }
    }
    const elapsed = Math.min(OFFLINE_LIMIT, Math.max(0, (now - numeric(save.savedAt, now, 0, 1e15)) / 1000));
    if (elapsed >= 1 && (s.activity || s.dispatches.length || s.community.active || s.schedule.status==='running') && !s.pendingDungeon) {
      const before = clone({ total: s.total, inventory: s.inventory, credits: s.credits, xp: s.xp, level: s.level, gear: s.gearBag.length, reputation: s.reputation, research: s.research.progress, residents: s.community.settled.length,scheduleCompleted:s.schedule.completed });
      this._time = now - elapsed * 1000;
      s.session.offlineActions = { combat: 0, recovery: 0, rest: 0 };
      const suppliesBefore = s.supply.spent,depotBefore=depotItems(this),uncollectedBefore={...s.carry.uncollected};
      this._offline = true; const cycles = this.advance(elapsed, { offline: true }); this._offline = false;
      const delta = Object.fromEntries(Object.keys(s.total).map(k => [k, s.total[k] - before.total[k]]));
      const items = Object.fromEntries(Object.keys(ITEMS).map(k => [k, (s.inventory[k] || 0) - (before.inventory[k] || 0)]).filter(([, n]) => n !== 0));
      const depotDelta=Object.fromEntries(Object.entries(depotItems(this)).map(([id,n])=>[id,n-(depotBefore[id]||0)]).filter(([,n])=>n));const uncollectedDelta=Object.fromEntries(Object.entries(s.carry.uncollected).map(([id,n])=>[id,n-(uncollectedBefore[id]||0)]).filter(([,n])=>n));const carriedItems={...items};for(const [id,n]of Object.entries(depotDelta))items[id]=(items[id]||0)+n;
      const scheduleSteps=s.schedule.completed-before.scheduleCompleted;const parts = [];if(scheduleSteps)parts.push('排程完成 '+scheduleSteps+' 步');
      if (delta.scavenges) parts.push(`搜刮 ${delta.scavenges} 次`);
      if (delta.kills) parts.push(`击败 ${delta.kills} 个感染体`);
      if (delta.trained) parts.push(`训练 ${delta.trained} 次`);
      parts.push(`信用点 ${s.credits - before.credits >= 0 ? '+' : ''}${s.credits - before.credits}`);
      if(Object.keys(depotDelta).length)parts.push('负重超出部分已寄存校园后勤');if(Object.keys(uncollectedDelta).length)parts.push('寄存堆叠满，部分物品未收取');const actions = { ...s.session.offlineActions };
      if (actions.recovery) parts.push(`安全回收 ${actions.recovery} 轮${s.risk.safeRecovery ? '，仍在避险' : '，已恢复巡逻'}`);
      if (actions.rest) parts.push(`体力休息 ${actions.rest} 轮`);
      const fallbackReason = actions.recovery ? '生命接近撤退线或处于重伤期时安全回收；生命恢复至安全范围后自动继续巡逻。' : '';
      s.offline = { seconds: elapsed, cycles, actions, supplySpent: s.supply.spent - suppliesBefore, efficiency: s.session.offlineEfficiency, safeRecovery: s.risk.safeRecovery, fallbackReason, supplyBlockedReason:s.session.supplyBlockedReason||null, summary: parts.join('，'), gains: { ...delta, ...(scheduleSteps?{scheduleSteps}:{}), credits: s.credits - before.credits, items, carriedItems, depotItems:depotDelta, uncollectedItems:uncollectedDelta, levels: s.level - before.level, gear: s.gearBag.length - before.gear, reputation: s.reputation - before.reputation, residents: s.community.settled.slice(before.residents), research: Object.fromEntries(PROTOTYPE_SETS.map(set => [set.id, s.research.progress[set.id] - before.research[set.id]]).filter(([,n]) => n)) } };
      s.lastOfflineReport=clone(s.offline);this.log(`离线结算（最多 8 小时）：${s.offline.summary}。`, 'system');
    }
    this._time = now; s.savedAt = now; this._processRescue();
    if(s.campusCasualty?.fallen)s.hp=0;
  }

  _loadExtensions(save, now) {
    const s = this.state;
    s.specialization = SPECIALIZATIONS.some(b => b.id === save.specialization) ? save.specialization : null;
    s.reputation = integer(save.reputation, 0, 0, 10000);
    for (const f of FACILITIES) s.facilities[f.id] = integer(save.facilities?.[f.id], 0, 0, f.maxLevel);
    const ids = new Set();
    for (const value of Array.isArray(save.gearBag) ? save.gearBag.slice(0, 100) : []) { const gear = validateGear(value, ITEMS); if (gear && !ids.has(gear.uid)) { s.gearBag.push(gear); ids.add(gear.uid); } }
    for (const slot of ['weapon', 'armor']) { const uid = save.equippedGear?.[slot]; const g = s.gearBag.find(g => g.uid === uid); if (g && ITEMS[g.baseId].slot === slot) { s.equippedGear[slot] = uid; s.equipment[slot] = g.baseId; } }
    s.schedule=Schedule.restoreSchedule(save.schedule);s.lastOfflineReport=restoreOfflineReport(save.lastOfflineReport);s.storage=restoreStorage(save.storage,s.gearBag);for(const kind of ['deposited','uncollected'])s.carry[kind]=Object.fromEntries(Object.keys(ITEMS).filter(id=>Number.isFinite(save.carry?.[kind]?.[id])).map(id=>[id,integer(save.carry[kind][id],0,0,1e9)]));s.market=restoreMarket(save.market,numeric(save.savedAt,now,0,now));
    s.community = restoreCommunity(save.community, now);
    s.research.target = PROTOTYPE_SETS.some(set => set.id === save.research?.target) ? save.research.target : null;
    for (const set of PROTOTYPE_SETS) {
      s.research.progress[set.id] = integer(save.research?.progress?.[set.id], 0);
      s.research.claims[set.id] = integer(save.research?.claims?.[set.id], 0);
    }
    const exp = save.expedition || {};
    s.expedition = { zone: ['outskirts', 'reactor'].includes(exp.zone) ? exp.zone : save.zoneId === 'reactor' ? 'reactor' : 'outskirts', depth: integer(exp.depth, 1, 1, 5), mode: EXPEDITION_MODES.some(m => m.id === exp.mode) ? exp.mode : 'patrol', retreatHp: numeric(exp.retreatHp, .3, .15, .8), autoHeal: exp.autoHeal !== false, autoSupply: exp.autoSupply === true };
    s.risk = { injuryUntil: numeric(save.risk?.injuryUntil, 0, 0, now + 3600000), exposure: numeric(save.risk?.exposure, 0, 0, 100), safeRecovery: save.risk?.safeRecovery === true, lastCombatAt: numeric(save.risk?.lastCombatAt, numeric(save.savedAt, now, 0, now), 0, now) };
    s.loot = { pity: integer(save.loot?.pity, 0, 0, 20), capacity: 20 + s.facilities.workshop * 4, filter: { minQuality: QUALITIES.some(q => q.id === save.loot?.filter?.minQuality) ? save.loot.filter.minQuality : 'common', action: ['keep', 'salvage', 'sell'].includes(save.loot?.filter?.action) ? save.loot.filter.action : 'keep' } };
    s.story.claimed = Array.isArray(save.story?.claimed) ? [...new Set(save.story.claimed.filter(id => STORY_OBJECTIVES.some(o => o.id === id)))] : [];
    s.story.legacyAccess = save.story?.legacyAccess === true || (save.version === 1 && (s.level >= 3 || save.zoneId === 'reactor'));
    for (const c of STORY_CHOICES) if (save.story?.choices?.[c.id] === true) s.story.choices[c.id] = true;
    for(const chapter of STORY_CHAPTERS){const selected=save.story?.choices?.['chapter-'+chapter.id];if(chapter.branches.some(b=>b.id===selected))s.story.choices['chapter-'+chapter.id]=selected;}
    s.story.mapEvents={};for(const e of [...mapEventsFor('outskirts'),...mapEventsFor('reactor')]){const record=save.story?.mapEvents?.[e.id];if(record&&e.options.some(o=>o.id===record.option))s.story.mapEvents[e.id]={option:record.option,resolvedAt:numeric(record.resolvedAt,0,0,1e15)};}
    s.journal.processedEvents = Array.isArray(save.journal?.processedEvents) ? [...new Set(save.journal.processedEvents.filter(v => typeof v === 'string' && v.length < 150))].slice(-2048) : [];
    for (const [session, sequence] of Object.entries(validObject(save.journal?.eventWatermarks) ? save.journal.eventWatermarks : {})) if (/^[a-zA-Z0-9:_-]{1,130}$/.test(session) && !['__proto__', 'constructor', 'prototype'].includes(session)) s.journal.eventWatermarks[session] = integer(sequence, 0, 0, 1e12);
    s.journal.objectiveKeys = (Array.isArray(save.journal?.objectiveKeys) ? save.journal.objectiveKeys : []).filter(id => typeof id === 'string' && id.length < 150).slice(0, 2000);
    s.journal.claimedDungeonWeeks = Array.isArray(save.journal?.claimedDungeonWeeks) ? save.journal.claimedDungeonWeeks.filter(v => typeof v === 'string').slice(-100) : [];
    s.journal.firstDungeon = save.journal?.firstDungeon === true || s.total.dungeons > 0;
    s.journal.lastDungeon = validateDungeonReport(save.journal?.lastDungeon);
    s.journal.sequence = integer(save.journal?.sequence, 0, 0, 1e12);
    for (const c of CONTRACTS) { const entry = save.contracts?.[c.id]; if (validObject(entry) && typeof entry.periodKey === 'string') s.contracts[c.id] = { periodKey: entry.periodKey.slice(0, 30), accepted: entry.accepted === true, progress: integer(entry.progress, 0, 0, c.target), claimed: entry.claimed === true }; }
    s.dispatches = (Array.isArray(save.dispatches) ? save.dispatches : []).filter(d => DISPATCHES.some(t => t.id === d.id) && Number.isFinite(d.endsAt)).slice(0, 3).map(d => ({ id: d.id, startedAt: numeric(d.startedAt, now, 0, 1e15), endsAt: numeric(d.endsAt, now, 0, 1e15) }));
    for (const [id, kills] of Object.entries(validObject(save.collection?.enemies) ? save.collection.enemies : {})) if (/^[a-z0-9-]{1,40}$/.test(id)) s.collection.enemies[id] = integer(kills, 0);
    s.collection.achievements = (Array.isArray(save.collection?.achievements) ? save.collection.achievements : []).filter(id => ACHIEVEMENTS.some(a => a.id === id));
    s.collection.gear = (Array.isArray(save.collection?.gear) ? save.collection.gear : []).filter(id => ITEMS[id]?.slot);
    s.collection.zones = [...new Set(['campus', ...(Array.isArray(save.collection?.zones) ? save.collection.zones.filter(id => ['campus', 'outskirts', 'reactor'].includes(id)) : [])])];
    s.supply.spent = integer(save.supply?.spent, 0); s.supply.purchased = integer(save.supply?.purchased, 0);s.supply.blockedReason=typeof save.supply?.blockedReason==='string'?save.supply.blockedReason.slice(0,200):null;s.supply.blockedAt=numeric(save.supply?.blockedAt,0,0,now);
    for (const key of ['zoneId', 'fieldAuto', 'autoCombat', 'worldPlayer', 'fieldSnapshot', 'fieldSnapshots', 'fieldSession', 'fieldSessions', 'fieldState']) if (save[key] !== undefined) s[key] = clone(save[key]);
  }

  _random() { let x = this.state.rng; x ^= x << 13; x ^= x >>> 17; x ^= x << 5; this.state.rng = x >>> 0 || 1; return this.state.rng / 4294967296; }
  log(text, kind = 'info') {
    const entry = { id: ++this._logId, time: this._time, text: String(text).slice(0, 300), kind };
    if (this.logbook) entry.t = this.logbook.stamp();
    this.state.logs.push(entry);
    if (this.state.logs.length > 100) this.state.logs.splice(0, this.state.logs.length - 100);
  }
  _result(ok, message, extra = {}) {
    const result = { ok, message, ...extra };
    if (ok) {
      this.log(message, 'success');
      this.logbook?.wrote?.(result, this.state.logs.at(-1));
    }
    return result;
  }
  _blocked() { return this.state.pendingDungeon ? { ok: false, message: '副本进行中，请先撤离或完成副本。' } : null; }
  _add(id, count) { return receiveItem(this,id,count); }
  getCarryStatus(){return carryStatus(this);}
  _remove(id, count) { if ((this.state.inventory[id] || 0) < count) return false; this.state.inventory[id] -= count; if (!this.state.inventory[id]) delete this.state.inventory[id]; return true; }
  _xp(amount) {
    const s = this.state; s.xp += amount;
    while (s.xp >= s.xpNext && s.level < 50) { s.xp -= s.xpNext; s.level++; s.xpNext = 40 + (s.level - 1) * 22; s.maxHp += 6; s.hp = Math.min(s.maxHp, s.hp + 18); this.log(`等级提升至 ${s.level}，最大生命 ${s.maxHp}。`, 'success'); }
    if (s.level === 50) s.xp = Math.min(s.xp, s.xpNext - 1);
  }
  _count(goal, amount = 1) {
    this.state.total[goal] = Math.min(1e6, (this.state.total[goal] || 0) + amount);
    for (const c of this.getContracts()) { const p = this.state.contracts[c.id]; if (c.goal === goal && p.accepted && !p.claimed) p.progress = Math.min(c.target, p.progress + amount); }
    for (const q of QUESTS) { const p = this.state.quests[q.id]; if (q.goal === goal && p.accepted && !p.claimed) { const prev = p.progress; p.progress = Math.min(q.target, p.progress + amount); if (prev < q.target && p.progress >= q.target) this.log(`任务「${q.name}」已完成，可以领取奖励。`, 'success'); } }
  }
  availableActivities() { const ids = roomById[this.state.roomId].activities; return ACTIVITIES.filter(a => ids.includes(a.id)); }
  move(roomId) {
    const blocked = this._blocked(); if (blocked) return blocked;
    if (!roomById[this.state.roomId].exits.includes(roomId)) return { ok: false, message: '只能前往相邻地点。' };
    this.state.roomId = roomId; this.state.activity = null;
    return this._result(true, `抵达${roomById[roomId].name}。`);
  }
  startActivity(id) {
    const blocked = this._blocked(); if (blocked) return blocked;
    if (!this.availableActivities().some(a => a.id === id)) return { ok: false, message: '此地点没有这项活动。' };
    if (id === 'train' && !roomById[this.state.roomId].trainingSkills?.includes(this.state.trainingSkill)) this.state.trainingSkill = roomById[this.state.roomId].trainingSkills[0];
    if (this.state.activity?.id === id) return { ok: true, message: '已经在进行这项活动。' };
    if (id === 'patrol' && this._time < this.state.risk.injuryUntil && this.state.expedition.mode !== 'salvage') return { ok: false, message: '正在重伤恢复，请先在校医院休整。' };
    const a = activityById[id]; this.state.activity = { id, progress: 0, duration: id === 'patrol' ? this.getPatrolDuration() : a.duration };
    return this._result(true, `开始${a.name}，将持续自动循环。`);
  }
  stop() { if(this.state.schedule.status==='running')Schedule.pause(this,'手动停止活动，排程已暂停。');this.state.activity = null; return this._result(true, '已停止当前挂机活动。'); }
  train(skillId) {
    const blocked = this._blocked(); if (blocked) return blocked;
    if (!roomById[this.state.roomId].trainingSkills?.includes(skillId)) return { ok: false, message: '这里无法训练这项技能。' };
    if (this.state.skills[skillId].level >= 30) return { ok: false, message: '这项技能已达到最高等级。' };
    if (this.state.trainingSkill !== skillId && this.state.activity?.id === 'train') this.state.activity = null;
    this.state.trainingSkill = skillId; return this.startActivity('train');
  }
  equip(itemId) {
    const blocked = this._blocked(); if (blocked) return blocked;
    const item = ITEMS[itemId]; if (!item?.slot || !this.state.inventory[itemId]) return { ok: false, message: '背包中没有这件装备。' };
    this.state.equipment[item.slot] = itemId; this.state.equippedGear[item.slot] = null; this._syncPatrolDuration(); return this._result(true, `装备${item.name}。`);
  }
  use(itemId) {
    const blocked = this._blocked(); if (blocked) return blocked;
    const item = ITEMS[itemId]; const s = this.state;
    if (item?.type !== 'consumable' || !s.inventory[itemId]) return { ok: false, message: '背包中没有可使用的补给。' };
    if (item.heal && s.cooldowns.heal > 0) return { ok: false, message: `治疗冷却中（${Math.ceil(s.cooldowns.heal)} 秒）。` };
    if ((item.heal && s.hp >= s.maxHp) || (item.energy && s.energy >= s.maxEnergy)) return { ok: false, message: '状态已满，不需要使用。' };
    if (item.repair) {
      const equipped=[...new Set(Object.values(s.equippedGear))].map(uid=>this._gear(uid)).filter(g=>g&&g.durability<g.maxDurability);
      if(!equipped.length)return {ok:false,message:'已装备实例装备均无需维修。'};
      this._remove(itemId,1);for(const g of equipped)g.durability=Math.min(g.maxDurability,g.durability+item.repair);this._syncPatrolDuration();
      return this._result(true,'便携维修完成，已装备实例装备各恢复最多40耐久。');
    }
    this._remove(itemId, 1);
    if (item.heal) { s.hp = Math.min(s.maxHp, s.hp + this.getCombatStats().heal); s.cooldowns.heal = 5; }
    if (item.energy) s.energy = Math.min(s.maxEnergy, s.energy + item.energy + (s.specialization === 'survival' ? 8 : 0));
    return this._result(true, `使用${item.name}，${item.heal ? '恢复生命' : '恢复体力'}。`);
  }
  craft(recipeId, count = 1) {
    const blocked = this._blocked(); if (blocked) return blocked;
    if (this.state.roomId !== 'workshop') return { ok: false, message: '需要在工程实训车间使用工作台。' };
    const quote = this.getCraftQuote(recipeId, count); if (!quote.ok) return { ok: false, message: quote.reason };
    const r = RECIPES.find(r => r.id === recipeId);
    const changed=applyPackChange(this,{remove:quote.cost,add:{[r.yield.id]:quote.yield.count}});if(!changed.ok)return {ok:false,message:changed.reason}; this._count('crafted',count); this._xp(6*count);
    return this._result(true, `完成${r.name}，获得${ITEMS[r.yield.id].name} ×${quote.yield.count}。`);
  }
  getCraftQuote(recipeId, count = 1) {
    if(!Number.isInteger(count)||count<1||count>20)return {ok:false,reason:'每批制作数量须为1–20份。',cost:{}};
    const r = RECIPES.find(r => r.id === recipeId);
    if (!r) return { ok: false, reason: '没有这份配方。', cost: {} };
    const cost = Object.fromEntries(Object.entries(r.cost).map(([id,n])=>[id,n*count]));
    if (this._blocked()) return { ok: false, reason: this._blocked().message, cost };
    if(r.community&&!this.state.community.settled.includes(r.community))return {ok:false,reason:'请先接纳工程协助组。',cost};
    for (const [id, level] of Object.entries(r.requires || {})) if (this.state.facilities[id] < level) return { ok: false, reason: `需要${FACILITIES.find(f => f.id === id).name} ${level} 级。`, cost };
    if (Object.entries(cost).some(([id, n]) => (this.state.inventory[id] || 0) < n)) return { ok: false, reason: '制作材料不足。', cost };
    const carry=quotePackChange(this,{remove:cost,add:{[r.yield.id]:r.yield.count*count}});if(!carry.ok)return {...carry,cost};return { ok: true, cost, yield: { ...r.yield, count:r.yield.count*count } };
  }
  getMarketView(){return marketView(this);}
  getMarketQuote(request){return quoteMarketTrade(this,request);}
  getDeliveryQuote(id){return quoteMarketOrder(this,id);}
  buy(itemId,count=1,options={}) {
    if(this._blocked())return this._blocked();if(this.state.roomId!=='canteen')return {ok:false,message:'请到第一食堂寻找物资交易员。'};
    const r=commitMarketTrade(this,{direction:'buy',entries:[{key:'stack:'+itemId,qty:count}],maxCost:options?.maxCost});return r.ok?this._result(true,r.message,{total:r.total}):r;
  }
  deliverMarketOrder(id){if(this._blocked())return this._blocked();if(this.state.roomId!=='canteen')return {ok:false,message:'请前往食堂交易员交付。'};const r=commitMarketOrder(this,id);return r.ok?this._result(true,r.message):r;}
  acceptQuest(id) {
    const blocked = this._blocked(); if (blocked) return blocked;
    const q = QUESTS.find(q => q.id === id);
    if (!q || !roomById[this.state.roomId].tasks.includes(id)) return { ok: false, message: '请找到发布这项任务的 NPC。' };
    if (this.state.quests[id].accepted) return { ok: false, message: '已接取这项任务。' };
    this.state.quests[id].accepted = true; return this._result(true, `接取任务：${q.name}。`);
  }
  claimQuest(id) {
    const blocked = this._blocked(); if (blocked) return blocked;
    const q = QUESTS.find(q => q.id === id); const p = this.state.quests[id];
    if (!q || !p.accepted || p.claimed || p.progress < q.target) return { ok: false, message: '任务尚未完成或奖励已经领取。' };
    p.claimed = true; this.state.credits += q.reward.credits || 0; this._xp(q.reward.xp || 0);
    for (const [id, count] of Object.entries(q.reward.items || {})) this._add(id, count);
    return this._result(true, `领取「${q.name}」奖励：${q.reward.credits} 信用点及补给。`);
  }
  talk(name) {
    const npc = roomById[this.state.roomId].npcs.find(n => n.name === name);
    return npc ? this._result(true, `${npc.name}：${npc.dialogue}`) : { ok: false, message: '此地点没有这位 NPC。' };
  }
  _tick(seconds, regen = true, dispatchRewards = true) {
    const previousTime = this._time;
    this.state.clock += seconds; this._time += seconds * 1000; refreshMarket(this); this._processRescue();
    if (this._offline && this.state.activity?.id === 'patrol') {
      const recoveryDelay=EXPEDITION_MODES.find(m=>m.id===this.state.expedition.mode).offlineRecoveryDelay;
      const restingFrom = Math.max(previousTime, (this.state.risk.lastCombatAt ?? previousTime) + recoveryDelay*1000);
      const recoverySeconds = Math.max(0, (this._time - restingFrom) / 1000);
      this.state.hp = Math.min(this.state.maxHp, this.state.hp + recoverySeconds * this.getCombatStats().regen);
      if (this.state.risk.safeRecovery) this.state.risk.exposure = Math.max(0, this.state.risk.exposure - seconds * (.03 + this.state.facilities.purifier * .01));
    }
    for (const key of Object.keys(this.state.cooldowns)) this.state.cooldowns[key] = Math.max(0, this.state.cooldowns[key] - seconds);
    if (regen) this.state.energy = Math.min(this.state.maxEnergy, this.state.energy + seconds * .3);
    if (dispatchRewards) this._processDispatches();
  }
  getTaskRoutes(){return Schedule.getTaskRoutes(this);}
  addTaskRoute(id){return Schedule.addTaskRoute(this,id);}
  getScheduleView(){return Schedule.view(this);}
  addScheduleStep(step){return Schedule.addStep(this,step);}
  editScheduleStep(index,delta){return Schedule.editStep(this,index,delta);}
  startSchedule(){return Schedule.start(this);}
  pauseSchedule(reason){return Schedule.pause(this,reason);}
  stopSchedule(){return Schedule.stop(this);}
  skipScheduleStep(){return Schedule.skip(this);}
  arriveSchedule(ticket,context){return Schedule.arrive(this,ticket,context);}
  advance(seconds,options={}){return this.state.schedule.status==='running'?Schedule.advance(this,seconds,options):this._advanceBase(seconds,options);}
  _advanceBase(seconds, { externalCombat = false, offline = false } = {}) {
    if (!Number.isFinite(seconds) || seconds <= 0) return 0;
    if(externalCombat&&!this.state.pendingDungeon)this._autoSupply();
    let remaining = Math.min(seconds, 30 * 86400); let cycles = 0;
    if (this.state.pendingDungeon || (externalCombat && this.state.activity?.id === 'patrol')) { this._tick(remaining, false, !this.state.pendingDungeon); return 0; }
    const wasOffline = this._offline; this._offline = offline || wasOffline;
    while (remaining > 1e-8) {
      const activity = this.state.activity;
      if (!activity) { this._tick(remaining); break; }
      const step = Math.min(remaining, activity.duration - activity.progress);
      this._tick(step); activity.progress += step; remaining -= step;
      if (activity.progress + 1e-8 >= activity.duration) { activity.progress = 0; cycles++; this._cycle(activity.id); this._syncPatrolDuration(); }
    }
    this._offline = wasOffline; return cycles;
  }
  _cycle(id) {
    const s = this.state; const room = roomById[s.roomId];
    const cost = { scavenge: 6, train: 5, patrol: 8, recover: 0 }[id];
    if (id === 'patrol' && s.expedition.autoSupply) this._autoSupply();
    if (s.energy < cost) {
      if (s.inventory.ration > 0) { this._remove('ration', 1); s.energy = Math.min(s.maxEnergy, s.energy + 32); this.log('体力不足，自动使用应急口粮。', 'info'); }
      else { if (this._offline && s.session.offlineActions) s.session.offlineActions.rest++; s.energy = Math.min(s.maxEnergy, s.energy + 24); s.hp = Math.min(s.maxHp, s.hp + 6); this.log('体力不足，自动休息一轮后继续。', 'info'); return; }
    }
    s.energy -= cost;
    if (id === 'recover') { s.hp = Math.min(s.maxHp, s.hp + 18 + s.facilities.medical * 4); s.energy = Math.min(s.maxEnergy, s.energy + 24); s.risk.exposure = Math.max(0, s.risk.exposure - 8 - s.facilities.purifier * 2); s.risk.injuryUntil = Math.max(0, s.risk.injuryUntil - 3000 * (1 + s.facilities.medical)); this.log('休整完成，生命、体力与污染得到恢复。', 'info'); }
    if (id === 'scavenge') {
      const amount = 2 + Math.floor((s.skills.survival.level - 1) / 3) + (s.specialization === 'survival' ? 1 : 0) + (this._random() < .4 ? 1 : 0);
      this._add('scrap', amount); s.credits += 3 + room.danger;
      let extra = '';
      if (this._random() < .2 + Math.min(.25, s.skills.engineering.level * .02) + (room.id === 'lab' ? .2 : 0)) { this._add('circuit', 1); extra += '、电子元件 ×1'; }
      if (this._random() < .18) { this._add('ration', 1); extra += '、应急口粮 ×1'; }
      this._count('scavenges'); this._xp(7); this.log(`搜刮获得金属废料 ×${amount}${extra}，信用点 +${3 + room.danger}。`, 'loot');
    }
    if (id === 'train') {
      const k = s.skills[s.trainingSkill]; if (k.level >= 30) { this.stop(); return; }
      k.xp += 12; this._count('trained'); this._xp(3);
      while (k.xp >= k.xpNext && k.level < 30) { k.xp -= k.xpNext; k.level++; k.xpNext = k.level * 40; this.log(`${SKILLS.find(k => k.id === s.trainingSkill).name}提升至 ${k.level} 级。`, 'success'); }
      s.maxEnergy = 100 + (s.skills.survival.level - 1) * 4;
      this.log(`完成技能训练，${SKILLS.find(k => k.id === s.trainingSkill).name}经验 +12。`, 'info');
    }
    if (id === 'patrol') {
      const mode = EXPEDITION_MODES.find(m => m.id === s.expedition.mode); const stats = this.getCombatStats();
      s.session.offlineEfficiency = this._offline ? Math.min(.95, mode.offlineEfficiency + this.getStoryEffects().offlineEfficiency) : 1;
      if (s.expedition.autoHeal && s.hp <= s.maxHp * .55 && s.inventory.medkit && s.cooldowns.heal <= 0) this.use('medkit');
      if (this._offline) {
        const maxDamage = expeditionDamage(s, stats, { roll: 1 });
        const retreatHp = s.maxHp * s.expedition.retreatHp;
        const recoveryTarget = s.maxHp * Math.min(1, Math.max(.7, s.expedition.retreatHp + .15));
        const unsafe = this._time < s.risk.injuryUntil || s.hp - maxDamage <= retreatHp;
        if (unsafe) {
          if (!s.risk.safeRecovery) this.log('生命接近撤退线，暂转安全回收；恢复后将继续巡逻。', 'info');
          s.risk.safeRecovery = true;
        } else if (s.risk.safeRecovery && s.hp >= recoveryTarget) {
          s.risk.safeRecovery = false;
          this.log('生命已恢复至安全范围，继续原远征计划。', 'info');
        }
        if (s.risk.safeRecovery) {
          if (s.session.offlineActions) s.session.offlineActions.recovery++;
          this._add('scrap', 1); s.credits += 1; this._xp(2); this._count('scavenges'); return;
        }
      }
      const damage = expeditionDamage(s, stats, { roll: this._random() });
      s.risk.lastCombatAt = this._time;
      if (this._offline && s.session.offlineActions) s.session.offlineActions.combat++;
      s.hp -= damage;
      if (s.hp <= 0) { this._revive(); return; }
      const elite = mode.eliteChance > 0 && this._random() < mode.eliteChance;
      this.rewardWorldKill({ type: elite ? 'brute' : 'zombie', zone: s.expedition.zone, elite, offline: this._offline });
      this.log(`清剿结束，受到 ${damage} 点伤害，生命 ${Math.ceil(s.hp)}/${s.maxHp}。`, 'combat');
    }
  }
  _revive({ gearUids } = {}) { const s = this.state; s.roomId = 'clinic'; s.zoneId = 'campus'; s.activity = null; s.hp = Math.ceil(s.maxHp * .5); s.energy = Math.max(s.energy, 25); s.risk.injuryUntil = this._time + Math.max(15000, 60000 - s.facilities.medical * 8000); const loss = Math.min(25, Math.floor(s.credits * .03)); s.credits -= loss; this._wearGear(12, gearUids); this._count('deaths'); this.log(`救援终端将你送回校医院。救援费 ${loss} 信用点，装备损耗，短暂重伤；请先休整。`, 'danger'); }
  applyWorldHealth(hp) { if (!Number.isFinite(hp) || this.state.pendingDungeon) return { ok: false, message: '生命值无效。' }; if (hp < this.state.hp) this.state.risk.lastCombatAt = this._time; this.state.hp = Math.max(0, Math.min(this.state.maxHp, hp)); if (this.state.hp <= 0) { this._revive(); return { ok: true, message: '已撤回校医院。', revived: true }; } return { ok: true, message: '生命状态已同步。' }; }
  rewardWorldKill({ type = 'zombie', zone = 'outskirts', eventId = null, elite = false, boss = false, offline = false } = {}) {
    if (this.state.pendingDungeon) return { ok: false, message: '副本收益将在撤离时统一结算。' };
    if (!['outskirts', 'reactor'].includes(zone)) return { ok: false, message: '主城是安全区。' };
    if (eventId && !this._claimEvent(eventId)) return { ok: false, message: '此战斗事件已经结算。', duplicate: true };
    const quote = this.getWorldKillQuote({ type, zone, elite, boss, offline });
    const { credits, xp } = quote;
    const materials = { scrap: 0, circuit: 0, coreShard: 0, core: quote.cores };
    this.state.credits += credits; this._xp(xp);
    if (this._random() < quote.scrapChance) materials.scrap = Math.floor(quote.scrap) + (this._random() < quote.scrap % 1 ? 1 : 0);
    if (this._random() < quote.circuitChance) materials.circuit = 1;
    if (quote.shardChance && this._random() < quote.shardChance) materials.coreShard = 1;
    for (const [id, count] of Object.entries(materials)) if (count) this._add(id, count);
    this._count('kills'); if (elite) this._count('elites'); if (boss) this._count('bosses');
    const enemyId = boss ? `${zone}-boss` : elite ? `${zone}-elite` : ['runner', 'brute'].includes(type) ? type : 'zombie';
    this.state.collection.enemies[enemyId] = (this.state.collection.enemies[enemyId] || 0) + 1;
    if (!this.state.collection.zones.includes(zone)) this.state.collection.zones.push(zone);
    this._recordResearch({ zone, elite, boss });
    this._wearGear(offline ? .2 : .6); this._autoMaintainGear();
    const drops = [];
    this.state.risk.exposure = Math.min(100, this.state.risk.exposure + (zone === 'reactor' ? 1 : .3) * (1 - this.getCombatStats().contaminationResistance) * (offline ? .2 : 1));
    this.state.loot.pity = Math.min(20, this.state.loot.pity + 1);
    if (boss || this.state.loot.pity >= 20 || this._random() < quote.gearChance) { const g = this._rollGear({ zone, elite, boss }); drops.push({ type: 'gear', gear: g }); }
    this.log(`击败${type === 'brute' ? '装甲感染体' : type === 'runner' ? '疾行感染体' : '感染体'}，经验 +${xp}，信用点 +${credits}，废料 +${materials.scrap}${materials.coreShard ? '，隔离碎片 +1' : ''}${materials.core ? '，隔离核心 +'+materials.core : ''}。`, 'combat');
    return { ok: true, message: '击杀收益已发放。', xp, credits, materials, drops };
  }
  getPatrolDuration(modeId = this.state.expedition.mode) {
    const mode = EXPEDITION_MODES.find(m => m.id === modeId) || EXPEDITION_MODES[1], stats = this.getCombatStats();
    return mode.duration / (1 + stats.critChance * (stats.critMultiplier - 1));
  }
  _syncPatrolDuration() {
    const a = this.state.activity;
    if (a?.id !== 'patrol') return;
    const duration = this.getPatrolDuration();
    if (duration !== a.duration) { a.progress = Math.min(duration - 1e-6, a.progress / a.duration * duration); a.duration = duration; }
  }
  getWorldKillQuote(options = {}) { return worldKillRewards(this.state, { ...options, effects: this.getStoryEffects() }); }
  getDungeonEntryQuote() {
    const s = this.state, rules = { ...DUNGEON_RULES };
    const fail = reason => ({ ok: false, reason, rules });
    if (this._blocked()) return fail(this._blocked().message);
    if (s.cooldowns.dungeon > 0) return fail(`传送装置充能中（${Math.ceil(s.cooldowns.dungeon)} 秒）。`);
    if (!s.inventory.access) return fail('需要一张回声门禁卡。');
    if (s.hp < s.maxHp * .4 || this._time < s.risk.injuryUntil) return fail('生命过低或正在重伤恢复，请先休整。');
    return { ok: true, cost: { access: 1 }, rules };
  }
  getDungeonReport() { return this.state.journal.lastDungeon ? clone(this.state.journal.lastDungeon) : null; }
  prepareDungeon() {
    const blocked = this._blocked(); if (blocked) return blocked;
    const s = this.state;
    if (s.roomId !== 'stadium') return { ok: false, message: '请前往运动场集结区的副本传送点。' };
    if (s.cooldowns.dungeon > 0) return { ok: false, message: `传送装置充能中（${Math.ceil(s.cooldowns.dungeon)} 秒）。` };
    if (!s.inventory.access) return { ok: false, message: '需要一张回声门禁卡。' };
    if (s.hp < s.maxHp * .4 || this._time < s.risk.injuryUntil) return { ok: false, message: '生命过低或正在重伤恢复，请先休整。' };
    this._remove('access', 1); s.activity = null; s.cooldowns.dungeon = 120;
    const token = `echo-${Math.floor(this._time).toString(36)}-${Math.floor(this._random() * 4294967295).toString(36)}`;
    s.pendingDungeon = { token, startedAt: this._time, startClock: s.clock, roomId: 'stadium', gearUids: Object.values(s.equippedGear).filter(Boolean) };
    return this._result(true, this.logbook?.departure ?? MUD_DEPARTURE, { token });
  }
  resolveDungeon({ token, won, kills = 0, time = 0, hp, outcome } = {}) {
    const s = this.state;
    if (!s.pendingDungeon || token !== s.pendingDungeon.token || typeof won !== 'boolean') return { ok: false, message: '副本结算凭证无效或已使用。' };
    if (outcome !== undefined && (!['won', 'defeat', 'retreat'].includes(outcome) || (outcome === 'won') !== won)) return { ok: false, message: '副本结果与结算状态不一致。' };
    if (hp !== undefined && (!Number.isFinite(hp) || hp < 0 || (won && hp === 0) || (outcome === 'defeat' && hp > 0))) return { ok: false, message: '副本生命状态无效。' };
    outcome = won ? 'won' : outcome === 'defeat' || hp === 0 ? 'defeat' : 'retreat';
    const pending = s.pendingDungeon; s.pendingDungeon = null; s.roomId = 'stadium'; s.activity = null;
    kills = integer(kills, 0, 0, 150); time = numeric(time, 0, 0, DUNGEON_RULES.duration);
    const wear = dungeonWear({ won, time });
    const beforeWear = (pending.gearUids ?? Object.values(s.equippedGear)).map(uid => ({ uid, durability: this._gear(uid)?.durability })).filter(g => Number.isFinite(g.durability));
    this._wearGear(wear, pending.gearUids);
    if (Number.isFinite(hp)) s.hp = Math.min(s.maxHp, Math.max(1, hp));
    const report = { token, outcome, seconds: time, kills, hp: s.hp, maxHp: s.maxHp, wear, rescueFee: 0, credits: 0, coreShard: 0, core: 0, first: false, weekly: false, researchPoints: 0, settledAt: this._time };
    const finish = (message, extra = {}) => {
      report.hp = s.hp; report.maxHp = s.maxHp; report.wear = Math.max(0, ...beforeWear.map(g => g.durability - (this._gear(g.uid)?.durability ?? g.durability))); s.journal.lastDungeon = clone(report);
      return this._result(true, message, { ...extra, report: clone(report) });
    };
    s.cooldowns.dungeon = Math.max(0, s.cooldowns.dungeon - Math.max(0, time - (s.clock - pending.startClock)));
    if (won) {
      this._count('dungeons'); this._count('kills', kills); const first = !s.journal.firstDungeon; const week = periodKey('weekly', this._time); const weekly = !s.journal.claimedDungeonWeeks.includes(week);
      const credits = 60 + Math.min(60, kills * 2) + (first ? 60 : 0) + (weekly ? 40 : 0); s.credits += credits; this._xp(45 + Math.min(100, kills * 3)); this._add('circuit', 3); this._add('scrap', 10); this._add('coreShard', 2); if (first) this._add('access', 1); if (weekly) { this._add('core', 1); s.journal.claimedDungeonWeeks.push(week); }
      s.journal.firstDungeon = true; const researchPoints = this._recordResearch({ source: 'dungeon' }); this._rollGear({ zone: 'reactor', boss: first, elite: true, source: 'dungeon' }); report.researchPoints = researchPoints; s.reputation += first ? 8 : 2;
      Object.assign(report, { credits, coreShard: 2, core: weekly ? 1 : 0, first, weekly });
      return finish(`回声副本${first ? '首通' : '通关'}：信用点 +${credits}，电子元件 +3，废料 +10，隔离碎片 +2${weekly ? '，本周额外核心 +1' : ''}；实例装备按本局损耗结算，带回当前生命。`, { first, weekly });
    }
    if (outcome === 'defeat') {
      const creditsBefore = s.credits;
      this._revive({ gearUids: pending.gearUids });
      report.wear += DUNGEON_RULES.rescueExtraWear; report.rescueFee = creditsBefore - s.credits;
      return finish(`副本重伤，已送回校医院：救援费 ${report.rescueFee} 配给，装备损耗已记录；本次没有通关奖励。`);
    }
    if (!Number.isFinite(hp)) s.hp = Math.max(1, Math.min(s.hp, Math.ceil(s.maxHp * .6)));
    return finish(`已主动撤离，保留当前生命，装备损耗已记录；没有通关奖励，整理补给后可以再次尝试。`);
  }

  _claimEvent(id) {
    if (typeof id !== 'string' || !id.length || id.length > 149) return false;
    if (this.state.journal.processedEvents.includes(id)) return false;
    const sequenced = id.match(/^([a-zA-Z0-9:_-]+):(\d+)$/);
    if (sequenced && !['__proto__', 'constructor', 'prototype'].includes(sequenced[1])) { const seq = Number(sequenced[2]); if (!Number.isSafeInteger(seq) || seq <= (this.state.journal.eventWatermarks[sequenced[1]] ?? -1)) return false; this.state.journal.eventWatermarks[sequenced[1]] = seq; }
    this.state.journal.processedEvents.push(id); if (this.state.journal.processedEvents.length > 2048) this.state.journal.processedEvents.shift(); return true;
  }
  _pay(cost) {
    if (Object.entries(cost).some(([id, n]) => !Number.isFinite(n) || n < 0 || (id === 'credits' ? this.state.credits : this.state.inventory[id] || 0) < n)) return false;
    for (const [id, n] of Object.entries(cost)) if (id === 'credits') this.state.credits -= n; else this._remove(id, n);
    return true;
  }
  _reward(reward) { if (reward.credits) this.state.credits = Math.min(1e6, this.state.credits + reward.credits); if (reward.xp) this._xp(reward.xp); if (reward.reputation) this.state.reputation = Math.min(10000, this.state.reputation + reward.reputation); for (const [id, n] of Object.entries(reward.items || {})) this._add(id, n); }
  _gear(uid) { return this.state.gearBag.find(g => g.uid === uid); }
  getCombatStats() { const stats = deriveCombatStats(this.state, ITEMS, uid => gearStats(this._gear(uid), ITEMS)); const effects=this.getStoryEffects();stats.damage*=effects.damageMultiplier;stats.rangeDamage*=effects.damageMultiplier;stats.turretDamage*=effects.turretMultiplier;stats.noiseMultiplier=effects.noiseMultiplier;stats.contaminationResistance=Math.max(0,Math.min(.95,stats.contaminationResistance+effects.pollutionResistance));stats.pollutionResistance=stats.contaminationResistance;stats.expeditionMode = this.state.expedition.mode; if (this._time < this.state.risk.injuryUntil) { stats.damage *= .8; stats.rangeDamage *= .8; } return stats; }
  _wearGear(amount, uids = Object.values(this.state.equippedGear)) { for (const uid of new Set(uids)) { const g = this._gear(uid); if (g) g.durability = Math.max(0, g.durability - amount); } this._syncPatrolDuration(); }
  _rollGear(context) {
    const s = this.state; const uid = `gear-${(++s.journal.sequence).toString(36)}-${Math.floor(this._random() * 4294967295).toString(36)}`;
    let baseIds = context.prototypeBaseId ? [context.prototypeBaseId] : null;
    if (!baseIds && eligibleResearch(s, context) && this._random() < (context.boss || context.source === 'dungeon' ? .65 : .35)) {
      const pool = PROTOTYPE_SETS.find(set => set.id === s.research.target);
      baseIds = pool ? pool.items : PROTOTYPE_SETS.flatMap(set => set.items);
    }
    const g = makeGear({ uid, depth: s.expedition.depth, pity: s.loot.pity, ...context, baseIds, minQuality: context.minQuality || (context.keep ? 'rare' : null) }, () => this._random());
    if (qualityRank(g.quality) >= 1) { s.loot.pity = 0; this._count('rareGear'); }
    if(!context.keep&&PROTOTYPE_SETS.some(set=>set.items.includes(g.baseId)))this._count('prototypeDrops');
    if (!s.collection.gear.includes(g.baseId)) s.collection.gear.push(g.baseId);
    const filtered = qualityRank(g.quality) < qualityRank(s.loot.filter.minQuality);
    const overflow = s.gearBag.length >= s.loot.capacity||!quotePackChange(this,{gearAdd:[g.baseId]}).ok;
    if (context.keep) { s.gearBag.push(g); this.log('研究样品已入包：'+ITEMS[g.baseId].name+'。', 'loot'); }
    else if (filtered&&s.loot.filter.action==='sell') { const sold=sellFilteredGear(this,g);if(sold.ok)this.log('自动回收'+ITEMS[g.baseId].name+'，配给 +'+sold.total+'。','loot');else{for(const [id,n]of Object.entries(salvageYield(g)))this._add(id,n);this._count('salvaged');this.log('后勤收购预算不足，改为分解'+ITEMS[g.baseId].name+'，回收材料。','loot');} }
    else if ((filtered && s.loot.filter.action === 'salvage') || overflow) { const yieldItems = salvageYield(g); for (const [id, n] of Object.entries(yieldItems)) this._add(id, n); this._count('salvaged'); this.log(`${overflow ? '随身容量已满，' : ''}自动分解${ITEMS[g.baseId].name}，保留回收材料。`, 'loot'); }
    else { s.gearBag.push(g); this.log(`获得${QUALITIES.find(q => q.id === g.quality).name}装备：${ITEMS[g.baseId].name}。`, 'loot'); }
    return clone(g);
  }
  setLootFilter({ minQuality = 'common', action = 'keep', autoSalvage = false, autoSell = false } = {}) {
    if (this._blocked()) return this._blocked(); if (autoSalvage) action = 'salvage'; else if (autoSell) action = 'sell';
    if (!QUALITIES.some(q => q.id === minQuality) || !['keep', 'salvage', 'sell'].includes(action)) return { ok: false, message: '掉落筛选设置无效。' };
    this.state.loot.filter = { minQuality, action }; return this._result(true, '掉落筛选已更新；背包满时自动分解新掉落，避免丢失材料。');
  }
  equipGear(uid) {
    if (this._blocked()) return this._blocked(); const g = this._gear(uid); if (!g) return { ok: false, message: '背包中没有这件装备。' };
    const slot = ITEMS[g.baseId].slot; this.state.equippedGear[slot] = uid; this.state.equipment[slot] = g.baseId; this._syncPatrolDuration(); return this._result(true, `装备${ITEMS[g.baseId].name}。`);
  }
  getGearActionQuote(action, uid) {
    const g = this._gear(uid); const fail = reason => ({ ok: false, reason, cost: {} });
    if (!g) return fail('装备不存在。'); if (this._blocked()) return fail(this._blocked().message);
    let cost = {}, returns = {};
    if (action === 'repair') { if (g.durability >= g.maxDurability) return fail('装备耐久已满。'); cost = { credits: Math.max(2, Math.ceil((100 - g.durability) * .35)), scrap: Math.max(1, Math.ceil((100 - g.durability) / 25)) }; }
    else if (action === 'enhance') { if (!this.getUnlocks().services.enhance) return fail('需要一级改装工坊。'); if (g.enhance >= 8) return fail('强化已达 +8。'); cost = { credits: Math.floor(30 * 1.65 ** g.enhance), scrap: 3 + g.enhance * 2, circuit: 1 + Math.floor(g.enhance / 2), ...(g.enhance >= 4 ? { core: 1 } : {}) }; }
    else if (action === 'reforge') { if (!this.getUnlocks().services.reforge) return fail('需要二级工坊与 20 声望。'); if (g.quality === 'common') return fail('普通装备没有可改造词条。'); cost = { credits: 60 + g.enhance * 10, circuit: 3, scrap: 5 }; }
    else if (action === 'salvage' || action === 'sell') { if (Object.values(this.state.equippedGear).includes(uid)) return fail('请先更换已装备物品。'); if(action==='salvage'){returns=salvageYield(g);const q=quotePackChange(this,{gearRemove:[uid],add:returns});if(!q.ok)return fail(q.reason);}else{const q=quoteMarketTrade(this,{direction:'sell',entries:[{key:'gear:'+uid,qty:1}]});if(!q.ok)return fail(q.reason);returns={credits:q.total};} }
    else return fail('未知装备操作。');
    const affordable = Object.entries(cost).every(([id, n]) => (id === 'credits' ? this.state.credits : this.state.inventory[id] || 0) >= n);
    return { ok: affordable, reason: affordable ? '' : '资源不足。', cost, returns, nextEnhance: Math.min(8, g.enhance + 1), maxEnhance: 8 };
  }
  repairGear(uid) { if (this.state.roomId !== 'workshop') return { ok: false, message: '请前往工程实训车间使用工作台。' }; const q = this.getGearActionQuote('repair', uid); if (!q.ok) return { ok: false, message: q.reason }; if (!this._pay(q.cost)) return { ok: false, message: '资源不足。' }; this._gear(uid).durability = 100; this._syncPatrolDuration(); return this._result(true, '装备耐久已恢复。'); }
  enhanceGear(uid) { if (this.state.roomId !== 'workshop') return { ok: false, message: '请前往工程实训车间使用工作台。' }; const q = this.getGearActionQuote('enhance', uid); if (!q.ok) return { ok: false, message: q.reason }; if (!this._pay(q.cost)) return { ok: false, message: '资源不足。' }; this._gear(uid).enhance++; return this._result(true, `强化成功，装备达到 +${this._gear(uid).enhance}。`); }
  reforgeGear(uid) { if (this.state.roomId !== 'workshop') return { ok: false, message: '请前往工程实训车间使用工作台。' }; const q = this.getGearActionQuote('reforge', uid); if (!q.ok) return { ok: false, message: q.reason }; if (!this._pay(q.cost)) return { ok: false, message: '资源不足。' }; const g = this._gear(uid); g.affixes = rollAffixes(g.quality, () => this._random()); return this._result(true, '装备词条已重新改造；品质与强化保持。'); }
  salvageGear(uid) { const q = this.getGearActionQuote('salvage', uid); if (!q.ok) return { ok: false, message: q.reason }; const changed=applyPackChange(this,{gearRemove:[uid],add:q.returns});if(!changed.ok)return {ok:false,message:changed.reason}; this._count('salvaged'); return this._result(true, '装备已分解为材料。'); }
  sellItem(id,count=1,options={}) {
    if(this._blocked())return this._blocked();if(this.state.roomId!=='canteen')return {ok:false,message:'请前往食堂交易员出售物资。'};
    const key=this._gear(id)?'gear:'+id:'stack:'+id,r=commitMarketTrade(this,{direction:'sell',entries:[{key,qty:count}],minReturn:options?.minReturn});return r.ok?this._result(true,r.message,{total:r.total}):r;
  }
  getSpecializationQuote(id) {
    if (!SPECIALIZATIONS.some(b => b.id === id)) return { ok: false, reason: '没有这项专精。', cost: {} };
    if (this.state.specialization === id) return { ok: false, reason: '已经选择这项专精。', cost: {} };
    if (!this.getUnlocks().services.specialization) return { ok: false, reason: '先完成四轮技能训练。', cost: {} };
    const cost = this.state.specialization ? { credits: 120, scrap: 12, circuit: 2 } : {};
    const ok = Object.entries(cost).every(([key, n]) => (key === 'credits' ? this.state.credits : this.state.inventory[key] || 0) >= n);
    return { ok, reason: ok ? '' : '改选资源不足。', cost };
  }
  chooseSpecialization(id) { if (this._blocked()) return this._blocked(); const q = this.getSpecializationQuote(id); if (!q.ok) return { ok: false, message: q.reason }; if (!this._pay(q.cost)) return { ok: false, message: '资源不足。' }; this.state.specialization = id; return this._result(true, `专精已切换为${SPECIALIZATIONS.find(b => b.id === id).name}。`); }
  getFacilityStatus(id) {
    const f = FACILITIES.find(f => f.id === id); if (!f) return null; const level = this.state.facilities[id]; const cost = facilityCost(f, level);
    const prerequisite = id === 'grid' ? this.state.facilities.workshop >= 1 : id === 'purifier' ? this.state.facilities.grid >= 1 : true;
    const unlocked = level < f.maxLevel && this.state.reputation >= f.reputation && prerequisite;
    return { ...f, level, cost, unlocked, reason: level >= f.maxLevel ? '已达最高等级。' : !prerequisite ? '先恢复前置设施。' : this.state.reputation < f.reputation ? `需要 ${f.reputation} 声望。` : '' };
  }
  upgradeFacility(id) {
    if (this._blocked()) return this._blocked(); if (this.state.roomId !== 'workshop') return { ok: false, message: '请前往工程实训车间升级设施。' };
    const f = this.getFacilityStatus(id); if (!f || !f.unlocked) return { ok: false, message: f?.reason || '设施不存在。' };
    if (!this._pay(f.cost)) return { ok: false, message: '设施升级资源不足。' };
    this.state.facilities[id]++; this.state.loot.capacity = 20 + this.state.facilities.workshop * 4; this._count('facilityUpgrades'); return this._result(true, `${f.name}升级至 ${this.state.facilities[id]} 级。`);
  }
  getObjectivePlan(id, context) { return objectivePlan(this, id, context); }
  getObjectives() { return objectivesFor(this.state).map(o => ({ ...o, roomId: o.goal === 'trained' ? 'clinic' : o.goal === 'scavenges' ? 'shelter' : o.goal === 'dungeons' ? 'stadium' : o.goal.includes('facility') || ['infrastructure', 'stableInfrastructure', 'crafted', 'worldRepair'].includes(o.goal) ? 'workshop' : 'gate', action: o.goal === 'trained' ? 'train' : o.goal === 'scavenges' ? 'scavenge' : o.goal === 'dungeons' ? 'dungeon' : o.goal.includes('facility') || ['infrastructure', 'stableInfrastructure', 'worldRepair'].includes(o.goal) ? 'facilities' : o.goal === 'crafted' ? 'craft' : 'expedition' })); }
  getUnlocks() { const u = unlocksFor(this.state); u.services.specialization = this.state.total.trained >= 4 || !!this.state.specialization || this.state.story.legacyAccess; u.zones = ['campus', 'outskirts', ...(this.state.level >= 3 && (this.state.story.claimed.includes('ch2-grid') || this.state.story.legacyAccess) ? ['reactor'] : [])]; return u; }
  claimObjective(id) { if (this._blocked()) return this._blocked(); const o = this.getObjectives().find(o => o.id === id); if (!o?.canClaim) return { ok: false, message: '目标尚未完成、前置章节未领取或奖励已领取。' }; this.state.story.claimed.push(id); this._reward(o.reward); return this._result(true, `目标完成：${o.name}。新的成长路线已解锁。`); }
  getStoryChoices(){
    const gates=STORY_CHAPTERS.map(c=>STORY_OBJECTIVES.filter(o=>o.chapter===c.id).at(-1)?.id);
    return STORY_CHAPTERS.map(c=>({...clone(c),unlocked:this.state.story.claimed.includes(gates[c.id-1]),selected:this.state.story.choices['chapter-'+c.id]||null}));
  }
  getStoryEffects(){
    const effects={offlineEfficiency:0,gearChance:0,pollutionResistance:0,noiseMultiplier:1,materialMultiplier:1,damageMultiplier:1,turretMultiplier:1,contractMultiplier:1};
    for(const chapter of STORY_CHAPTERS){const selected=chapter.branches.find(b=>b.id===this.state.story.choices['chapter-'+chapter.id]);for(const [key,value] of Object.entries(selected?.effects||{})){if(['offlineEfficiency','gearChance','pollutionResistance'].includes(key))effects[key]+=value;else if(key in effects)effects[key]*=value;}}
    return effects;
  }
  resolveStoryChoice(id){
    if(this._blocked())return this._blocked();
    const chapter=this.getStoryChoices().find(c=>c.branches.some(b=>b.id===id));
    if(chapter){
      if(!chapter.unlocked)return {ok:false,message:'请先完成本章调查目标。'};
      if(chapter.selected===id)return {ok:false,message:'当前已经执行此方案。'};
      const branch=chapter.branches.find(b=>b.id===id);if(!this._pay(branch.cost))return {ok:false,message:'方案所需资源不足。'};
      this.state.story.choices['chapter-'+chapter.id]=id;return this._result(true,'校园方案已调整：'+branch.name+'。同章效果会替换，成长与地图解锁保留。');
    }
    const c=STORY_CHOICES.find(c=>c.id===id);if(!c||this.state.story.choices[id])return {ok:false,message:'此选择不存在或已经完成。'};
    if(!this.state.story.claimed.includes('ch1-patrol'))return {ok:false,message:'先完成第一章调查。'};
    if(!this._pay(c.cost))return {ok:false,message:'选择所需资源不足。'};
    this.state.story.choices[id]=true;this._reward(c.reward);return this._result(true,'已选择：'+c.name+'。');
  }
  getMapEvents(zone){
    const history=this.state.story.mapEvents||{};
    return mapEventsFor(zone).map(e=>{const record=history[e.id],availableAt=record?record.resolvedAt+MAP_EVENT_COOLDOWN:0;return {...clone(e),resolved:availableAt>this._time,availableAt,selected:record?.option||null,discovered:!!record};});
  }
  getMapEventQuote(id,optionId,context={}){
    if(this._blocked())return this._blocked();
    const event=this.getMapEvents(context.zone).find(e=>e.id===id),option=event?.options.find(o=>o.id===optionId);
    if(!event||!option||!this.getUnlocks().zones.includes(context.zone))return {ok:false,message:'此区域没有可用的调查事件。'};
    const p=context.player;
    if(!p||![p.x,p.z].every(Number.isFinite)||Math.hypot(event.x-p.x,event.z-p.z)>4.5||typeof context.sessionId!=='string'||!context.sessionId)return {ok:false,message:'请先到达调查点。'};
    if(event.resolved)return {ok:false,duplicate:true,message:'已完成调查；24 小时后可以再次查看。'};
    if(Object.entries(option.cost).some(([id,n])=>(id==='credits'?this.state.credits:this.state.inventory[id]||0)<n))return {ok:false,message:'此方案所需资源不足。',cost:clone(option.cost)};
    return {ok:true,cost:clone(option.cost),reward:mapEventReward(option,!event.discovered),effects:mapEventEffects(option)};
  }
  resolveMapEvent(id,optionId,context={}){
    const quote=this.getMapEventQuote(id,optionId,context);if(!quote.ok)return quote;
    if(!this._pay(quote.cost))return {ok:false,message:'调查资源不足。'};
    this.state.story.mapEvents||={};this.state.story.mapEvents[id]={option:optionId,resolvedAt:this._time};
    this._reward(quote.reward);this._count('events');
    this.state.risk.exposure=Math.max(0,Math.min(100,this.state.risk.exposure+(quote.effects.contamination||0)));
    const effectId='story-effect-'+(++this.state.journal.sequence);
    const event=this.getMapEvents(context.zone).find(e=>e.id===id),name=event.options.find(o=>o.id===optionId).name;
    return {...this._result(true,event.name+'：'+name+'。环境变化已应用。'),effects:quote.effects,effectId,reward:quote.reward};
  }
  getNpcStatus(roomId = this.state.roomId) {
    const r = roomById[roomId]; if (!r) return null; const u = this.getUnlocks().services;
    const map = { shelter: ['contracts','community'], clinic: ['recover', 'specialization'], library: ['training', 'specialization'], canteen: ['shop', 'autoSupply'], workshop: ['crafting', 'repair', 'enhance', 'reforge', 'facilities', 'dispatch','community'], stadium: ['dungeon', 'contracts'] };
    return { roomId, name: r.npcs[0]?.name || r.name, role: r.npcs[0]?.role || '校园设施', dialogue: r.npcs[0]?.dialogue || r.description, reputation: this.state.reputation, services: (map[roomId] || []).map(id => ({ id, name: id, unlocked: u[id] !== false, reason: u[id] === false ? '完成训练、提高声望或升级前置设施。' : '' })) };
  }
  getExpeditionPreview(zone = this.state.expedition.zone, depth = this.state.expedition.depth, modeId = this.state.expedition.mode) {
    const mode = EXPEDITION_MODES.find(m => m.id === modeId) || EXPEDITION_MODES[1]; depth = integer(depth, 1, 1, 5); const stats = this.getCombatStats();
    const damage = expeditionDamage(this.state, stats, { zone, depth, mode: mode.id });
    const maxDamage = expeditionDamage(this.state, stats, { zone, depth, mode: mode.id, roll: 1 });
    const supplies = this.state.inventory.medkit || 0; const risk = damage > stats.maxHp * .3 || depth >= 4 && stats.contaminationResistance < .3 ? '高' : damage > stats.maxHp * .13 ? '中' : '低';
    const normal = this.getWorldKillQuote({ zone, depth, mode: mode.id, offline: true });
    const elite = this.getWorldKillQuote({ zone, depth, mode: mode.id, type: 'brute', elite: true, offline: true });
    const average = key => normal[key] * (1 - mode.eliteChance) + elite[key] * mode.eliteChance;
    const offlineExpected = { xp: average('xp'), credits: average('credits'), scrap: average('scrap') * normal.efficiency, circuit: normal.circuitChance };
    const requiredLevel = zone === 'reactor' ? 3 + depth - 1 : Math.max(1, depth - 1);
    const requirements = []; if (!this.getUnlocks().zones.includes(zone)) requirements.push('完成第二章供能目标以解锁地下设施。'); if (this.state.level < requiredLevel) requirements.push(`角色等级 ${requiredLevel}`);
    if (mode.id === 'elite' && !this.state.story.claimed.includes('ch1-patrol') && !this.state.story.legacyAccess) requirements.push('完成第一章边界调查。');
    if (mode.id === 'containment' && !this.state.story.claimed.includes('ch2-grid') && !this.state.story.legacyAccess) requirements.push('完成第二章基础设施修复。');
    return { zone, depth, mode: mode.id, name: mode.name, offlineRecoveryDelay:mode.offlineRecoveryDelay, duration: this.getPatrolDuration(mode.id), offlineEfficiency: Math.min(.95,mode.offlineEfficiency+this.getStoryEffects().offlineEfficiency), risk, damagePerCycle: damage, damageRange: [expeditionDamage(this.state, stats, { zone, depth, mode: mode.id, roll: 0 }), maxDamage], supplies, expected: this.getWorldKillQuote({ zone, depth, mode: mode.id }), offlineExpected, offlineEncounters: { eliteChance: mode.eliteChance, normal, elite }, incomingDamageMultiplier: expeditionEnemyDamage(mode.id), eliteInterval: mode.eliteInterval, gearChance: Math.max(0,mode.gearChance+this.getStoryEffects().gearChance), requirements, sustainable: damage * 5 < this.state.hp + supplies * stats.heal, recoveryTarget: Math.min(1, Math.max(.7, this.state.expedition.retreatHp + .15)) };
  }
  configureExpedition(options = {}) {
    if (this._blocked()) return this._blocked(); const current = this.state.expedition; const zone = options.zone ?? current.zone, mode = options.mode ?? current.mode;
    if (!['outskirts', 'reactor'].includes(zone) || !EXPEDITION_MODES.some(m => m.id === mode) || (options.depth !== undefined && (!Number.isInteger(options.depth) || options.depth < 1 || options.depth > 5))) return { ok: false, message: '远征配置无效。' };
    const depth = options.depth ?? current.depth; const p = this.getExpeditionPreview(zone, depth, mode); if (p.requirements.length) return { ok: false, message: p.requirements.join('；') };
    if (options.autoSupply === true && !this.getUnlocks().services.autoSupply) return { ok: false, message: '自动补给需要电网一级与 15 声望。' };
    this.state.expedition = { zone, depth, mode, retreatHp: numeric(options.retreatHp, current.retreatHp, .15, .8), autoHeal: options.autoHeal === undefined ? current.autoHeal : options.autoHeal === true, autoSupply: options.autoSupply === undefined ? current.autoSupply : options.autoSupply === true };
    this.state.risk.safeRecovery = false;
    if (this.state.activity?.id === 'patrol') { this.state.activity.duration = p.duration; this.state.activity.progress = 0; }
    return this._result(true, `远征策略：${p.name}，深度 ${depth}，离线单次奖励折算 ${Math.round(p.offlineEfficiency * 100)}%；实际收益受体力与避险影响。`);
  }
  getOfflineForecast({ zone = this.state.expedition.zone, depth = this.state.expedition.depth, mode = this.state.expedition.mode, seconds = 3600 } = {}) {
    if(this.state.schedule.status==='running')return {ok:false,message:'排程正在运行；请暂停后再比较独立巡逻策略。'};
    if (this.state.pendingDungeon) return { ok: false, message: '副本进行中，主世界离线活动暂停。' };
    if (!['outskirts', 'reactor'].includes(zone) || !EXPEDITION_MODES.some(m => m.id === mode) || !Number.isInteger(depth) || depth < 1 || depth > 5) return { ok: false, message: '远征配置无效。' };
    const preview = this.getExpeditionPreview(zone, depth, mode);
    if (preview.requirements.length) return { ok: false, message: preview.requirements.join('；') };
    seconds = integer(seconds, 3600, 1, OFFLINE_LIMIT);
    // Forecast on an isolated save: never spend the player's supplies or advance their RNG.
    const { fieldSnapshot, fieldSnapshots, fieldSessions, fieldState, worldPlayer, logs, offline, ...source } = this.state;
    const save = clone({ ...source, logs: [], offline: null, roomId: 'gate', savedAt: this._time });
    save.expedition = { ...save.expedition, zone, depth, mode };
    save.activity = { id: 'patrol', progress: 0, duration: preview.duration };
    if (zone !== this.state.expedition.zone || mode !== this.state.expedition.mode || depth !== this.state.expedition.depth) save.risk.safeRecovery = false;
    const key = JSON.stringify([seconds, save]);
    if (this._offlineForecastCache?.key === key) return clone(this._offlineForecastCache.value);
    const projected = new MudGame({ save, now: this._time + seconds * 1000 });
    const report = projected.getOfflineReport();
    const maintenance=maintenanceBudget(projected);
    const value = { ok: true, ...report, finalHp: projected.state.hp, finalMaxHp: projected.state.maxHp, maintenance, netAfterRepair:reserveMaintenance(report.gains,maintenance) };
    this._offlineForecastCache = { key, value };
    return clone(value);
  }
  getOfflineComparison({seconds=3600,zone=this.state.expedition.zone,depth=this.state.expedition.depth}={}) {
    if(this.state.schedule.status==='running')return {ok:false,message:'排程正在运行；请暂停后再比较独立巡逻策略。'};
    if(this.state.pendingDungeon)return {ok:false,message:'副本进行中，主世界离线活动暂停。'};
    if(!['outskirts','reactor'].includes(zone)||!Number.isInteger(depth)||depth<1||depth>5)return {ok:false,message:'远征配置无效。'};
    seconds=integer(seconds,3600,1,OFFLINE_LIMIT);
    return {ok:true,zone,depth,seconds,at:this._time,level:this.state.level,initialHp:this.state.hp,initialMaxHp:this.state.maxHp,
      options:EXPEDITION_MODES.map(mode=>({id:mode.id,name:mode.name,...this.getOfflineForecast({zone,depth,mode:mode.id,seconds})}))};
  }
  getOfflineReport() { return this.state.offline||this.state.lastOfflineReport ? clone(this.state.offline||this.state.lastOfflineReport) : null; }
  getContracts() {
    return CONTRACTS.map(c => { const key = periodKey(c.period, this._time); let p = this.state.contracts[c.id]; if (!p || p.periodKey !== key) p = this.state.contracts[c.id] = { periodKey: key, accepted: false, progress: 0, claimed: false };
      const unit = c.period === 'daily' ? 86400000 : 7 * 86400000; const shift = c.period === 'weekly' ? 3 * 86400000 : 0; const expiresAt = (Math.floor((this._time + shift) / unit) + 1) * unit - shift;
      return { ...c, ...p, canClaim: p.accepted && !p.claimed && p.progress >= c.target, expiresAt }; });
  }
  acceptContract(id) { if (this._blocked()) return this._blocked(); const c = this.getContracts().find(c => c.id === id); if (!c || c.accepted) return { ok: false, message: '悬赏不存在或已接取。' }; this.state.contracts[id].accepted = true; return this._result(true, `接取${c.name}。`); }
  claimContract(id) { if (this._blocked()) return this._blocked(); const c = this.getContracts().find(c => c.id === id); if (!c?.canClaim) return { ok: false, message: '悬赏尚未完成或已领取。' }; this.state.contracts[id].claimed = true; this._reward({...c.reward,credits:Math.round(c.reward.credits*this.getStoryEffects().contractMultiplier)}); return this._result(true, `领取${c.name}奖励。`); }
  getDispatchStatus(id) { const d = DISPATCHES.find(d => d.id === id); if (!d) return null; const current = this.state.dispatches.find(v => v.id === id); return { ...d, unlocked: this.getUnlocks().services.dispatch, current: current ? { ...current, remaining: Math.max(0, (current.endsAt - this._time) / 1000) } : null }; }
  dispatch(id) { if (this._blocked()) return this._blocked(); const d = this.getDispatchStatus(id); if (!d || !d.unlocked || d.current) return { ok: false, message: '派遣未解锁或该队伍已经出发。' }; if (!this._pay(d.cost)) return { ok: false, message: '派遣资源不足。' }; this.state.dispatches.push({ id, startedAt: this._time, endsAt: this._time + d.duration * 1000 }); return this._result(true, `${d.name}出发，${d.duration} 秒后自动领取回收物资。`); }
  _processDispatches() { const completed = this.state.dispatches.filter(d => d.endsAt <= this._time); this.state.dispatches = this.state.dispatches.filter(d => d.endsAt > this._time); for (const current of completed) { const d = DISPATCHES.find(d => d.id === current.id); if (d) { for (const [id, n] of Object.entries(d.reward)) this._add(id, n); this._count('dispatches'); this.log(`${d.name}完成，物资已入库。`, 'loot'); } } }
  buySupplies({medkit=2,ration=2}={}) {
    if(this._blocked())return this._blocked();if(this.state.roomId!=='canteen'&&!this.getUnlocks().services.autoSupply)return {ok:false,message:'需要食堂交易员或已解锁自动补给。'};
    if(!Number.isInteger(medkit)||medkit<0||medkit>10||!Number.isInteger(ration)||ration<0||ration>10)return {ok:false,message:'补给数量须为0至10的整数。'};
    const entries=[{key:'stack:medkit',qty:medkit},{key:'stack:ration',qty:ration}].filter(e=>e.qty);if(!entries.length)return {ok:false,message:'补给数量为空。'};
    const r=commitMarketTrade(this,{direction:'buy',entries});return r.ok?this._result(true,'补给送达，支出 '+r.total+' 配给点。',{total:r.total}):r;
  }
  _autoSupply() {
    const s = this.state;
    if (!s.expedition.autoSupply || !this.getUnlocks().services.autoSupply) return;
    this._autoMaintainGear();
    if(s.community.autoMedicine&&s.community.settled.includes('medics')&&s.expedition.autoHeal&&s.hp<=s.maxHp*.55&&!s.inventory.medkit&&s.inventory.scrap>=3&&s.inventory.ration>=2&&quotePackChange(this,{remove:{scrap:3,ration:1},add:{medkit:1}}).ok){
      this._remove('scrap',3);this._remove('ration',1);this._add('medkit',1);this._count('crafted');
    }
    const failures=[];if(s.expedition.autoHeal&&s.hp<=s.maxHp*.55&&!s.inventory.medkit){const r=this.buySupplies({medkit:1,ration:0});if(!r.ok)failures.push(r.message);}
    if(s.energy<8&&!s.inventory.ration){const r=this.buySupplies({medkit:0,ration:1});if(!r.ok)failures.push(r.message);}
    s.supply.blockedReason=[...new Set(failures)].join('；')||null;s.supply.blockedAt=failures.length?this._time:0;if(failures.length&&this._offline)s.session.supplyBlockedReason=s.supply.blockedReason;
  }
  getShopPrice(id){return shopUnitPrice(this,id);}
  getCommunityStatus() {
    const s=this.state,c=s.community;
    return {unlocked:s.story.claimed.includes('ch4-repair'),people:COMMUNITY_GROUPS.filter(g=>c.settled.includes(g.id)).reduce((n,g)=>n+g.people,0),autoMedicine:c.autoMedicine,autoMaintenance:c.autoMaintenance,
      active:c.active?{...clone(c.active),remaining:Math.max(0,Math.ceil((c.active.endsAt-this._time)/1000))}:null,
      groups:COMMUNITY_GROUPS.map(g=>({...g,settled:c.settled.includes(g.id)})),routes:clone(RESCUE_ROUTES)};
  }
  getRescueQuote(id,routeId) {
    const s=this.state,g=COMMUNITY_GROUPS.find(g=>g.id===id),route=RESCUE_ROUTES.find(r=>r.id===routeId),cost=clone(route?.cost||{});
    const fail=reason=>({ok:false,reason,cost});
    if(!g||!route)return fail('接引方案无效。');
    if(this._blocked())return fail(this._blocked().message);
    if(!s.story.claimed.includes('ch4-repair'))return fail('完成校园修复后才能接纳新的幸存者。');
    if(s.community.settled.includes(id))return fail('这组幸存者已在校园安置。');
    if(s.community.active)return fail('接引队正在执行任务，请等待其返回。');
    if(Object.entries(cost).some(([key,n])=>(key==='credits'?s.credits:s.inventory[key]||0)<n))return fail('接引补给不足。');
    return {ok:true,cost,duration:route.duration};
  }
  startRescue(id,routeId) {
    if(this.state.roomId!=='shelter')return {ok:false,message:'请到避难所与值班员协调接引。'};
    const q=this.getRescueQuote(id,routeId);if(!q.ok)return {ok:false,message:q.reason};
    if(!this._pay(q.cost))return {ok:false,message:'接引补给不足。'};
    this.state.community.active={id,route:routeId,startedAt:this._time,endsAt:this._time+q.duration*1000};
    return this._result(true,'接引队已出发，返校后自动安置；你可以继续其他活动。');
  }
  setAutoMedicine(enabled) {
    if(this._blocked())return this._blocked();
    if(!this.state.community.settled.includes('medics'))return {ok:false,message:'请先接纳医疗协助组。'};
    this.state.community.autoMedicine=enabled===true;
    return this._result(true,enabled?'自动制药已开启；需要同时启用远征自动补给。':'自动制药已关闭。');
  }
  setAutoMaintenance(enabled) {
    if(this._blocked())return this._blocked();
    if(!this.state.community.settled.includes('machinists'))return {ok:false,message:'请先接纳工程协助组。'};
    this.state.community.autoMaintenance=enabled===true;
    return this._result(true,enabled?'自动维护已开启；需启用远征自动补给并备好维修包。':'自动维护已关闭。');
  }
  _autoMaintainGear() {
    const s=this.state;
    if(!s.expedition.autoSupply||!this.getUnlocks().services.autoSupply||!s.community.autoMaintenance||!s.community.settled.includes('machinists')||s.pendingDungeon||!s.inventory.repairkit)return false;
    if(!Object.values(s.equippedGear).some(uid=>{const g=this._gear(uid);return g&&g.durability<=20;}))return false;
    return this.use('repairkit').ok;
  }
  _processRescue() {
    const c=this.state.community,a=c.active;if(!a||a.endsAt>this._time)return;
    c.active=null;if(c.settled.includes(a.id))return;
    const g=COMMUNITY_GROUPS.find(g=>g.id===a.id);if(!g)return;
    c.settled.push(g.id);this.log(g.name+'已抵达，安置'+g.people+'人。'+g.service,'system');
  }
  getResearchStatus() {
    const s = this.state, active = new Set(activePrototypeSets(s).map(set => set.id));
    return { unlocked: s.story.claimed.includes('ch4-repair'), target: s.research.target, required: RESEARCH_TARGET,
      projects: PROTOTYPE_SETS.map(set => ({ ...clone(set), progress: s.research.progress[set.id], claims: s.research.claims[set.id], required: researchRequirement(s.research.claims[set.id]), minQuality: researchMinimumQuality(s.research.claims[set.id]), active: active.has(set.id), parts: set.items.map(id => ({ id, name: ITEMS[id].name, owned: s.gearBag.some(g => g.baseId === id), discovered: s.collection.gear.includes(id) })) })) };
  }
  getResearchQuote(action, id) {
    const s = this.state, set = PROTOTYPE_SETS.find(set => set.id === id), count = s.research.claims[id] || 0, required = researchRequirement(count), minQuality = researchMinimumQuality(count), cost = action === 'claim' ? researchCost(count) : clone(RESEARCH_COSTS[action] || {});
    const fail = reason => ({ ok: false, reason, cost, required, minQuality });
    if (!set || !['select','claim'].includes(action)) return fail('研究项目无效。');
    if (this._blocked()) return fail(this._blocked().message);
    if (!s.story.claimed.includes('ch4-repair')) return fail('完成校园修复后解锁原型研究。');
    if (s.facilities.workshop < 3) return fail('原型研究需要三级工坊。');
    if (action === 'select' && s.research.target === id) return fail('当前已在研究此路线。');
    if (action === 'claim' && s.research.progress[id] < required) return fail(`研究记录 ${s.research.progress[id]} / ${required}。`);
    if (action === 'claim' && s.gearBag.length >= s.loot.capacity) return fail('请先清理一个装备空位，样品不会自动出售或分解。');
    if (Object.entries(cost).some(([key,n]) => (key === 'credits' ? s.credits : s.inventory[key] || 0) < n)) return fail('研究所需资源不足。');
    const missing = set.items.filter(id => !s.gearBag.some(g => g.baseId === id));const baseId=missing[0]||set.items[s.research.claims[id]%set.items.length];if(action==='claim'){const q=quotePackChange(this,{remove:Object.fromEntries(Object.entries(cost).filter(([id])=>id!=='credits')),gearAdd:[baseId]});if(!q.ok)return fail(q.reason);}
    return { ok: true, cost, required, minQuality, baseId };
  }
  selectResearch(id) {
    if (this.state.roomId !== 'workshop') return { ok: false, message: '请前往工坊设置研究路线。' };
    const q = this.getResearchQuote('select', id); if (!q.ok) return { ok: false, message: q.reason };
    if (!this._pay(q.cost)) return { ok: false, message: '研究所需资源不足。' };
    this.state.research.target = id; return this._result(true, '原型研究路线已设置；已有研究记录保留。');
  }
  claimResearch(id) {
    if (this.state.roomId !== 'workshop') return { ok: false, message: '请前往工坊领取原型样品。' };
    const q = this.getResearchQuote('claim', id); if (!q.ok) return { ok: false, message: q.reason };
    if (!this._pay(q.cost)) return { ok: false, message: '研究所需资源不足。' };
    this.state.research.progress[id] -= q.required; this.state.research.claims[id]++;
    const gear = this._rollGear({ zone: 'reactor', prototypeBaseId: q.baseId, keep: true, minQuality: q.minQuality });
    return this._result(true, '已交付原型样品：'+ITEMS[gear.baseId].name+'。', { gear });
  }
  _recordResearch(context) {
    const s = this.state, id = s.research.target;
    if (!id || !eligibleResearch(s, context)) return 0;
    const points = context.source === 'dungeon' || context.boss ? 3 : 1;
    s.research.progress[id] = Math.min(1e6, s.research.progress[id] + points); return points;
  }
  getCollection() {
    return { enemies: Object.entries(this.state.collection.enemies).map(([id, kills]) => ({ id, name: id.includes('boss') ? '地区核心首领' : id.includes('elite') ? '精英感染体' : id === 'brute' ? '装甲感染体' : id === 'runner' ? '疾行感染体' : '感染体', kills })),
      gear: Object.entries(ITEMS).filter(([, i]) => i.slot).map(([id, i]) => ({ id, name: i.name, discovered: this.state.collection.gear.includes(id) || !!this.state.inventory[id] })),
      achievements: ACHIEVEMENTS.map(a => ({ ...a, progress: Math.min(a.target, this.state.total[a.goal] || 0), claimed: this.state.collection.achievements.includes(a.id), canClaim: (this.state.total[a.goal] || 0) >= a.target && !this.state.collection.achievements.includes(a.id) })) };
  }
  claimAchievement(id) { if (this._blocked()) return this._blocked(); const a = this.getCollection().achievements.find(a => a.id === id); if (!a?.canClaim) return { ok: false, message: '成就尚未完成或已领取。' }; this.state.collection.achievements.push(id); this.state.reputation += a.reward; return this._result(true, `成就「${a.name}」奖励：声望 +${a.reward}。`); }
  recordObjective({ id, zone = 'outskirts', eventId = null, rewardKey = null } = {}) {
    if (this._blocked()) return this._blocked(); if (!['outskirts', 'reactor'].includes(zone) || typeof id !== 'string') return { ok: false, message: '地图目标无效。' };
    const key = rewardKey ? `objective:${zone}:${rewardKey}` : eventId; if (!key || this.state.journal.objectiveKeys.includes(key) || !this._claimEvent(key)) return { ok: false, message: '该地图目标已记录或缺少凭证。', duplicate: true }; this.state.journal.objectiveKeys.push(key);
    this._count('objectives'); this._reward({ credits: 12, xp: 10, reputation: 2, items: { scrap: 2 } }); if (/purif|clean/.test(id)) this.state.risk.exposure = Math.max(0, this.state.risk.exposure - 15);
    return this._result(true, '地图设施目标已完成并计入校园修复记录。');
  }
  exportSave(now = Date.now()) { const save = clone(this.state); save.savedAt = numeric(now, this._time, 0, 1e15); save.offline = null; this.state.savedAt = save.savedAt; return save; }
}
