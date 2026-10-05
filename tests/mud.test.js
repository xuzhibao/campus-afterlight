import test from 'node:test';
import assert from 'node:assert/strict';
import { MudGame } from '../src/mud-engine.js';
import { ROOMS, SKILLS, ITEMS, QUESTS, RECIPES } from '../src/mud-data.js';

const game = () => new MudGame({ now: 1000000, seed: 17 });
function travel(g, ...rooms) { for (const id of rooms) assert.equal(g.move(id).ok, true); }

test('campus map has connected reciprocal exits, valid content and three skill paths', () => {
  assert.ok(ROOMS.length >= 10); assert.ok(SKILLS.length >= 3); assert.ok(RECIPES.length >= 3); assert.ok(QUESTS.length >= 3);
  const seen = new Set(['shelter']); const queue = ['shelter'];
  while (queue.length) { const current = queue.shift(); const r = ROOMS.find(r => r.id === current); for (const id of r.exits) { const next = ROOMS.find(r => r.id === id); assert.ok(next); assert.ok(next.exits.includes(r.id)); if (!seen.has(id)) { seen.add(id); queue.push(id); } } }
  assert.equal(seen.size, ROOMS.length);
});

test('movement only allows adjacent rooms and stops old room activity', () => {
  const g = game(); g.startActivity('scavenge'); assert.equal(g.move('tower').ok, false); assert.equal(g.state.activity.id, 'scavenge');
  travel(g, 'courtyard'); assert.equal(g.state.activity, null); assert.equal(g.startActivity('train').ok, false);
});

test('scavenge continues cycles and accepted quest can be rewarded only once', () => {
  const g = game(); assert.equal(g.acceptQuest('supplies').ok, true); g.startActivity('scavenge');
  assert.equal(g.advance(60), 5); assert.equal(g.state.total.scavenges, 5); assert.equal(g.state.xp, 35); assert.equal(g.state.quests.supplies.progress, 5);
  const before = g.state.credits; assert.equal(g.claimQuest('supplies').ok, true); assert.equal(g.state.credits, before + 35); assert.ok(g.state.level >= 2); assert.equal(g.claimQuest('supplies').ok, false);
});

test('partial progress survives saving and loading without multiplying rewards', () => {
  const g = game(); g.startActivity('scavenge'); g.advance(7); const saved = g.exportSave(1000000);
  const restored = new MudGame({ save: saved, now: 1000000 }); restored.advance(5);
  assert.equal(restored.state.total.scavenges, 1); assert.equal(restored.state.activity.progress, 0);
});

test('offline simulation caps at eight hours and a fresh export cannot claim twice', () => {
  const g = game(); g.startActivity('scavenge'); const save = g.exportSave(1000000);
  const now = 1000000 + 24 * 3600000; const loaded = new MudGame({ save, now });
  assert.equal(loaded.state.offline.seconds, 8 * 3600); assert.ok(loaded.state.offline.cycles > 0); assert.ok(loaded.state.total.scavenges > 100);
  const after = loaded.state.total.scavenges; const again = new MudGame({ save: loaded.exportSave(now), now });
  assert.equal(again.state.total.scavenges, after); assert.equal(again.state.offline, null);
});

test('event based simulation is independent of advance step sizes', () => {
  const a = game(), b = game(); a.startActivity('scavenge'); b.startActivity('scavenge'); a.advance(240);
  for (let i = 0; i < 240; i++) b.advance(1);
  for (const key of ['inventory', 'total', 'skills', 'level', 'xp', 'credits', 'rng']) assert.deepEqual(a.state[key], b.state[key]);
  assert.ok(Math.abs(a.state.energy - b.state.energy) < 1e-8);
});

test('training requires an instructor location and increases skill and character progress', () => {
  const g = game(); assert.equal(g.train('combat').ok, false); travel(g, 'clinic'); assert.equal(g.train('engineering').ok, false);
  assert.equal(g.train('survival').ok, true); g.advance(40); assert.equal(g.state.skills.survival.level, 2); assert.equal(g.state.total.trained, 5); assert.equal(g.state.maxEnergy, 104);
});

test('automatic ration and rest keep depleted training looping without negative resources', () => {
  const g = game(); travel(g, 'clinic'); g.train('survival'); g.state.energy = 0; delete g.state.inventory.ration; g.advance(8);
  assert.equal(g.state.total.trained, 0); assert.ok(g.state.energy > 20); assert.equal(g.state.activity.id, 'train'); g.advance(8); assert.equal(g.state.total.trained, 1);
});

test('medical consumables have real cooldown and full stats do not waste inventory', () => {
  const g = game(); assert.equal(g.use('medkit').ok, false); assert.equal(g.state.inventory.medkit, 2);
  g.state.hp = 10; assert.equal(g.use('medkit').ok, true); assert.equal(g.use('medkit').ok, false); assert.equal(g.state.inventory.medkit, 1);
  g.advance(5); assert.equal(g.use('medkit').ok, true); assert.equal(g.state.hp, 100);
});

test('shop and manufacturing form a material to equipment progression', () => {
  const g = game(); assert.equal(g.buy('scrap').ok, false); travel(g, 'courtyard', 'canteen');
  assert.equal(g.buy('scrap').ok, true); assert.equal(g.state.credits, 30); assert.equal(g.craft('armor').ok, false);
  travel(g, 'workshop'); g.state.inventory.scrap = 30; g.state.inventory.circuit = 10;
  assert.equal(g.acceptQuest('maker').ok, true); assert.equal(g.craft('armor').ok, true); assert.equal(g.equip('armor').ok, true); assert.equal(g.state.equipment.armor, 'armor');
  assert.equal(g.craft('shockbaton').ok, true); assert.equal(g.equip('shockbaton').ok, true); assert.equal(g.craft('access').ok, true); assert.equal(g.state.quests.maker.progress, 3);
  assert.equal(g.craft('nonexistent').ok, false); assert.equal(g.equip('circuit').ok, false);
});

test('patrol automatically heals and fatal encounter stops safely in clinic', () => {
  const g = game(); travel(g, 'courtyard'); g.startActivity('patrol'); g.state.hp = 20; g.advance(12);
  assert.ok(g.state.hp > 20); assert.equal(g.state.inventory.medkit, 1); assert.equal(g.state.total.kills, 1);
  g.state.hp = 1; delete g.state.inventory.medkit; g.advance(12);
  assert.equal(g.state.roomId, 'clinic'); assert.equal(g.state.activity, null); assert.equal(g.state.hp, 50); assert.equal(g.state.total.kills, 1);
});

test('external 3D combat advances cooldown but does not duplicate abstract kills', () => {
  const g = game(); travel(g, 'courtyard', 'gate'); g.startActivity('patrol'); g.state.cooldowns.heal = 5;
  const energy = g.state.energy; assert.equal(g.advance(100, { externalCombat: true }), 0); assert.equal(g.state.total.kills, 0); assert.equal(g.state.energy, energy); assert.equal(g.state.cooldowns.heal, 0);
  assert.equal(g.rewardWorldKill({ zone: 'campus' }).ok, false); g.rewardWorldKill({ type: 'brute', zone: 'reactor' }); assert.equal(g.state.total.kills, 1); assert.ok(g.state.credits > 35);
  assert.equal(g.applyWorldHealth(NaN).ok, false); assert.equal(g.applyWorldHealth(0).revived, true); assert.equal(g.state.roomId, 'clinic'); assert.equal(g.state.activity, null);
});

test('dungeon token pauses idle and pays only one bounded reward after returning', () => {
  const g = game(); travel(g, 'courtyard', 'library', 'teaching', 'stadium'); g.startActivity('patrol');
  const entry = g.prepareDungeon(); assert.equal(entry.ok, true); assert.equal(g.state.activity, null); assert.equal(g.state.inventory.access, undefined);
  assert.equal(g.startActivity('recover').ok, false); assert.equal(g.move('tower').ok, false); assert.equal(g.rewardWorldKill().ok, false);
  const now = 1000000 + 8 * 3600000; const restored = new MudGame({ save: g.exportSave(1000000), now });
  assert.equal(restored.state.offline, null); assert.equal(restored.state.total.kills, 0); assert.equal(restored.state.pendingDungeon.token, entry.token);
  assert.equal(restored.resolveDungeon({ token: 'wrong', won: true }).ok, false);
  const before = restored.state.credits; assert.equal(restored.resolveDungeon({ token: entry.token, won: true, kills: 1e20, time: 30 }).ok, true);
  assert.equal(restored.state.total.dungeons, 1); assert.equal(restored.state.total.kills, 150); assert.equal(restored.state.credits, before + 220);
  assert.equal(restored.resolveDungeon({ token: entry.token, won: true }).ok, false); assert.equal(restored.prepareDungeon().ok, false);
  restored.advance(90); assert.equal(restored.prepareDungeon().ok, true);
});

test('dungeon failure grants no completion rewards and permits later retry', () => {
  const g = game(); travel(g, 'courtyard', 'canteen', 'workshop', 'stadium'); const { token } = g.prepareDungeon(); const credits = g.state.credits;
  assert.equal(g.resolveDungeon({ token, won: false, kills: 999, time: 180 }).ok, true); assert.equal(g.state.credits, credits); assert.equal(g.state.total.dungeons, 0); assert.equal(g.state.total.kills, 0); assert.equal(g.state.hp, 60);
});

test('corrupt saves are repaired using known fields and derived stats', () => {
  const invalid = new MudGame({ save: '{broken', now: 100 }); assert.equal(invalid.state.level, 1);
  const g = new MudGame({ now: 100, save: { version: 1, roomId: 'bad', level: Infinity, hp: -100, maxHp: 1e30, energy: NaN, inventory: { scrap: -4, medkit: 1e100, godmode: 4 }, equipment: { weapon: 'shockbaton' }, skills: { survival: { level: 1e30 } }, activity: { id: 'invalid' }, savedAt: 1e30 } });
  assert.equal(g.state.roomId, 'shelter'); assert.equal(g.state.level, 1); assert.equal(g.state.maxHp, 100); assert.equal(g.state.hp, 1); assert.equal(g.state.inventory.godmode, undefined); assert.equal(g.state.inventory.scrap, undefined); assert.equal(g.state.inventory.medkit, 1e6); assert.equal(g.state.equipment.weapon, null); assert.equal(g.state.activity, null);
  assert.doesNotThrow(() => JSON.stringify(g.exportSave(100))); assert.ok(g.state.maxEnergy <= 216);
});

test('invalid advances and unavailable actions cannot create or spend resources', () => {
  const g = game(); const before = g.exportSave(1000000); assert.equal(g.advance(Infinity), 0); assert.equal(g.advance(-1), 0); assert.equal(g.advance(NaN), 0);
  assert.equal(g.acceptQuest('patrol').ok, false); assert.equal(g.claimQuest('patrol').ok, false); assert.equal(g.talk('missing').ok, false); assert.equal(g.use('scrap').ok, false); assert.equal(g.prepareDungeon().ok, false);
  assert.deepEqual(g.state.inventory, before.inventory); assert.equal(g.state.credits, before.credits);
});
