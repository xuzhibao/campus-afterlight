import test from 'node:test';
import assert from 'node:assert/strict';
import { MudGame } from '../src/mud-engine.js';
import { GameSimulation } from '../src/simulation.js';
import { EXPEDITION_MODES } from '../src/rpg-systems.js';
import { createExpansionMap } from '../src/expansion-maps.js';

function role(mode = 'patrol', seed = 31) {
  const g = new MudGame({ now: 100000, seed });
  Object.assign(g.state, { roomId: 'gate', level: 5, hp: 124, maxHp: 124, xpNext: 128, maxEnergy: 116, energy: 116, specialization: 'survival' });
  for (const skill of Object.values(g.state.skills)) { skill.level = 5; skill.xpNext = 200; }
  Object.assign(g.state.facilities, { medical: 1, workshop: 1 });
  g.state.story.legacyAccess = true;
  assert.equal(g.configureExpedition({ mode }).ok, true);
  return g;
}
function field(mode) {
  const g = new GameSimulation({ ...createExpansionMap('outskirts').data, mode: 'field', seed: 31 });
  g.start(); g.state.enemies = []; g._spawn = Infinity; g._waveAt = Infinity;
  g.setFieldPolicy({ mode });
  return g;
}

test('live mode selection changes actual contact and telegraphed attack damage while preserving patrol baseline', () => {
  const losses = [];
  for (const { id } of EXPEDITION_MODES) {
    const sim = field(id); sim._damagePlayer(10);
    losses.push(100 - sim.state.hp);
    assert.equal(sim.state.field.expeditionMode, id);
  }
  assert.ok(losses[0] < losses[1]); assert.equal(losses[1], 10);
  assert.ok(losses[1] < losses[2] && losses[2] < losses[3]);
  const sim = field('containment'); sim.applyCombatStats({ damageReduction: .5 });
  sim._damagePlayer(20); assert.equal(100 - sim.state.hp, 22.5);
  sim.state.hp = 100; sim._damagePlayer(20, false); assert.equal(sim.state.hp, 80);
  sim.state.dashTime = 1; sim._damagePlayer(20); assert.equal(sim.state.hp, 80);
});

test('applying mode every frame does not stack damage or reset the elite encounter timer', () => {
  const sim = field('elite'), next = sim.state.field.nextEliteAt;
  for (let i = 0; i < 100; i++) { sim.setFieldPolicy({ mode: 'elite' }); sim.applyCombatStats({ expeditionMode: 'elite' }); }
  assert.equal(sim.state.field.nextEliteAt, next);
  sim._damagePlayer(10); assert.equal(100 - sim.state.hp, 16.25);
  sim.setFieldPolicy({ mode: 'salvage' });
  sim.state.hp = 100; sim._damagePlayer(10); assert.equal(100 - sim.state.hp, 5.625);
});

test('elite hunt schedules more actual elite spawns after leaving arrival protection', () => {
  const counts = [];
  for (const { id } of EXPEDITION_MODES) {
    const sim = field(id); Object.assign(sim.state.player, { x: 0, z: -10 });
    for (let t = 1; t <= 180; t++) {
      sim.state.time = t; sim.fieldSystems.tick(1); sim.state.enemies = [];
    }
    counts.push(sim.state.field.eliteCount);
  }
  assert.deepEqual(counts, [2, 3, 4, 6]);
});

test('higher modes do not grant a reward bonus for ordinary enemies and grant it for elites', () => {
  const base = role(), ordinary = base.getWorldKillQuote();
  for (const mode of ['elite', 'containment']) {
    const g = role(mode);
    assert.equal(g.getWorldKillQuote().credits, ordinary.credits);
    assert.equal(g.getWorldKillQuote().xp, ordinary.xp);
    assert.equal(g.getWorldKillQuote().gearChance, ordinary.gearChance);
    assert.ok(g.getWorldKillQuote({ elite: true, type: 'brute' }).credits > base.getWorldKillQuote({ elite: true, type: 'brute' }).credits);
    const quote = g.getWorldKillQuote({ elite: true, type: 'brute' });
    const result = g.rewardWorldKill({ elite: true, type: 'brute', eventId: mode + ':1' });
    assert.equal(result.credits, quote.credits); assert.equal(result.xp, quote.xp);
  }
});

test('offline expeditions contain ordinary encounters as well as elites, not one elite every cycle', () => {
  for (const mode of ['patrol', 'elite', 'containment']) {
    const g = role(mode); g.startActivity('patrol');
    const loaded = new MudGame({ save: g.exportSave(100000), now: 3700000 });
    assert.ok(loaded.state.total.elites > 0);
    assert.ok(loaded.state.total.elites < loaded.state.total.kills);
    assert.equal(loaded.state.inventory.core || 0, 0);
    assert.ok((loaded.state.inventory.coreShard || 0) < 40);
  }
});

test('elite rare materials are shards while a boss guarantees two complete cores and cannot claim twice', () => {
  const g = role('elite');
  g._random = () => .1;
  const elite = g.rewardWorldKill({ elite: true, eventId: 'rare:1' });
  assert.equal(elite.materials.coreShard, 1); assert.equal(elite.materials.core, 0);
  const boss = g.rewardWorldKill({ boss: true, elite: true, eventId: 'rare:2' });
  assert.equal(boss.materials.core, 2); assert.equal(boss.materials.coreShard, 0);
  assert.equal(g.rewardWorldKill({ boss: true, elite: true, eventId: 'rare:2' }).duplicate, true);
  assert.equal(g.state.inventory.core, 2);
  const offline = g.getWorldKillQuote({ elite: true, offline: true });
  assert.ok(offline.shardChance < g.getWorldKillQuote({ elite: true }).shardChance);
});

test('core production consumes mid-tier and base materials, requires a workshop and cannot run unpaid', () => {
  const g = role(); g.state.roomId = 'workshop';
  Object.assign(g.state.inventory, { coreShard: 6, circuit: 3, scrap: 12 });
  g.state.facilities.workshop = 0;
  const before = structuredClone(g.state.inventory);
  assert.equal(g.craft('core').ok, false); assert.deepEqual(g.state.inventory, before);
  g.state.facilities.workshop = 1;
  assert.equal(g.getCraftQuote('core').ok, true);
  assert.equal(g.craft('core').ok, true);
  assert.equal(g.state.inventory.core, 1);
  assert.equal(g.state.inventory.coreShard || 0, 0);
  assert.equal(g.state.inventory.circuit || 0, 0);
  assert.equal(g.state.inventory.scrap || 0, 0);
  assert.equal(g.craft('core').ok, false); assert.equal(g.state.inventory.core, 1);
});

test('both first and repeat dungeon wins grant shards exactly once, failures do not', () => {
  for (const first of [true, false]) {
    const g = role(); g.state.roomId = 'stadium'; g.state.journal.firstDungeon = !first;
    const { token } = g.prepareDungeon();
    assert.equal(g.resolveDungeon({ token, won: true, time: 300, kills: 30 }).ok, true);
    assert.equal(g.state.inventory.coreShard, 2);
    assert.equal(g.resolveDungeon({ token, won: true, time: 300 }).ok, false);
    assert.equal(g.state.inventory.coreShard, 2);
  }
  const g = role(); g.state.roomId = 'stadium'; const { token } = g.prepareDungeon();
  g.resolveDungeon({ token, won: false }); assert.equal(g.state.inventory.coreShard || 0, 0);
});

test('old complete cores are preserved and new shards survive a save round trip', () => {
  const g = role(); Object.assign(g.state.inventory, { core: 17, coreShard: 5 });
  const loaded = new MudGame({ save: g.exportSave(100000), now: 100000 });
  assert.equal(loaded.state.inventory.core, 17); assert.equal(loaded.state.inventory.coreShard, 5);
});

test('survival practice and paid dungeon damage remain independent of the expedition strategy', () => {
  const sim = new GameSimulation(); sim.start(); sim.setFieldPolicy({ mode: 'containment' });
  sim._damagePlayer(10); assert.equal(sim.state.hp, 90);
});


test('real enemy contact and warned special attacks apply mode pressure before armor', () => {
  const amounts = { salvage: 5.625, patrol: 10, elite: 16.25, containment: 22.5 };
  for (const [mode, expected] of Object.entries(amounts)) {
    const sim = field(mode), player = sim.state.player;
    sim.stats.damage = 0; sim.stats.rangeDamage = 0;
    const enemy = { id: 900, x: player.x, z: player.z, hp: 1000, maxHp: 1000, radius: .7, speed: 0, damage: 10, cooldown: 0, type: 'zombie', hitFlash: 0 };
    sim.state.enemies = [enemy]; sim.update(.05);
    assert.ok(Math.abs((100 - sim.state.hp) - expected) < 1e-8, mode + '/contact');
    sim.state.hp = 100; enemy.cooldown = 100; enemy.elite = true;
    enemy.telegraph = { x: player.x, z: player.z, radius: 3, until: sim.state.time };
    sim.update(.05);
    assert.ok(Math.abs((100 - sim.state.hp) - expected * 1.3) < 1e-8, mode + '/warned strike');
  }
});

test('restored field snapshots retain strategy pressure once and allow subsequent strategy changes', () => {
  const source = field('containment'), saved = source.exportSnapshot();
  const restored = field('patrol');
  assert.equal(restored.restoreSnapshot(saved), true);
  restored.state.hp = 100; restored._damagePlayer(10);
  assert.equal(restored.state.hp, 77.5);
  restored.setFieldPolicy({ mode: 'patrol' }); restored.state.hp = 100; restored._damagePlayer(10);
  assert.equal(restored.state.hp, 90);
});
