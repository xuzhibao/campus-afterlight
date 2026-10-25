import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { MudGame } from '../src/mud-engine.js';
import { GameSimulation } from '../src/simulation.js';
import { createWorldData } from '../src/world-data.js';
import { dungeonRunFor } from '../src/rpg-dungeon-loadout.js';
import { DungeonSession, ensureDungeonRun, settleDungeonReturn, abandonDungeonRun } from '../src/rpg-dungeon-session.js';
import { SAVE_KEY, RUN_KEY, RESULT_KEY, readJSON, writeJSON } from '../src/mud-storage.js';
import { createSystemMenus } from '../src/rpg-system-menus.js';

class Storage {
  data = new Map(); blocked = new Set(); writes = 0; failRemoval = false;
  getItem(key) { return this.data.get(key) ?? null; }
  setItem(key, value) { if (this.blocked.has(key)) throw new Error('quota'); this.writes++; this.data.set(key, value); }
  removeItem(key) { if (this.failRemoval) throw new Error('blocked'); this.data.delete(key); }
}
const NOW = 100000;
function role() {
  const g = new MudGame({ now: NOW, seed: 31 });
  Object.assign(g.state, { level: 10, hp: 154, maxHp: 154, xpNext: 238, roomId: 'stadium', credits: 100, zoneId: 'campus' });
  for (const [slot, baseId] of [['weapon', 'baton'], ['armor', 'armor']]) {
    const uid = 'gear-session-' + slot;
    g.state.gearBag.push({ uid, baseId, quality: 'rare', affixes: [], enhance: 0, durability: 100, maxDurability: 100 });
    g.state.equippedGear[slot] = uid; g.state.equipment[slot] = baseId; g.state.inventory[baseId] = 1;
  }
  return g;
}
function prepared() {
  const g = role(), { token } = g.prepareDungeon(); return { g, token };
}
function simulation(seed = 31) {
  return new GameSimulation({ seed, destructibles: [{ id: 'crate-test', x: 0, z: 14, hp: 10 }], lootSites: [{ id: 'food-test', x: 0, z: 12, kind: 'food' }] });
}
function sessionFor(g, storage = new Storage(), clock = { value: NOW }) {
  assert.equal(ensureDungeonRun(g, storage, NOW), true);
  return { storage, clock, session: new DungeonSession({ storage, run: readJSON(storage, RUN_KEY), now: () => clock.value }) };
}

test('won dungeons return actual life, wear only entry equipment and settle exactly once', () => {
  const { g, token } = prepared(), gear = g.state.gearBag.slice();
  const result = g.resolveDungeon({ token, won: true, outcome: 'won', hp: 53, time: 300, kills: 30 });
  assert.equal(result.ok, true); assert.equal(g.state.hp, 53);
  for (const item of gear) assert.equal(item.durability, 95);
  assert.equal(g.getDungeonReport().wear, 5); assert.equal(g.getDungeonReport().coreShard, 2);
  const after = structuredClone(g.state);
  assert.equal(g.resolveDungeon({ token, won: true, hp: 100, time: 300 }).ok, false);
  assert.deepEqual(g.state, after);
});

test('death uses hospital rescue, bounded fee and extra durability while retreat avoids those penalties', () => {
  const { g, token } = prepared();
  g.resolveDungeon({ token, won: false, outcome: 'defeat', hp: 0, time: 180, kills: 30 });
  assert.equal(g.state.roomId, 'clinic'); assert.equal(g.state.total.deaths, 1);
  assert.equal(g.state.hp, 77); assert.equal(g.state.credits, 97);
  assert.equal(g.getDungeonReport().wear, 15); assert.equal(g.getDungeonReport().rescueFee, 3);
  assert.equal(g.state.inventory.coreShard || 0, 0);
  assert.equal(g.getDungeonEntryQuote().ok, false);
  const next = prepared();
  next.g.resolveDungeon({ token: next.token, won: false, outcome: 'retreat', hp: 91, time: 61 });
  assert.equal(next.g.state.roomId, 'stadium'); assert.equal(next.g.state.hp, 91);
  assert.equal(next.g.state.credits, 100); assert.equal(next.g.getDungeonReport().wear, 2);
  assert.equal(next.g.state.total.deaths, 0);
});

test('legacy payloads remain valid and invalid outcomes cannot spend gear or consume the token', () => {
  const { g, token } = prepared(), before = structuredClone(g.state);
  for (const result of [{ won: true, hp: 0 }, { won: false, outcome: 'won' }, { won: false, hp: NaN }, { won: false, hp: -1 }, { won: false, outcome: 'defeat', hp: 30 }]) {
    assert.equal(g.resolveDungeon({ token, ...result }).ok, false); assert.deepEqual(g.state, before);
  }
  assert.equal(g.resolveDungeon({ token, won: false, time: 180 }).ok, true);
  assert.equal(g.state.hp, Math.ceil(154 * .6));
});

test('returned report and entry gear reservation survive saving and loading', () => {
  const { g, token } = prepared();
  const loaded = new MudGame({ save: g.exportSave(NOW), now: NOW });
  assert.deepEqual(loaded.state.pendingDungeon.gearUids, g.state.pendingDungeon.gearUids);
  loaded.resolveDungeon({ token, won: true, hp: 71, time: 300, kills: 30 });
  const next = new MudGame({ save: loaded.exportSave(NOW), now: NOW });
  assert.deepEqual(next.getDungeonReport(), loaded.getDungeonReport());
  assert.equal(next.getDungeonReport().wear, 5);
});

test('a refresh restores paid time, life, upgrades, RNG, destroyed props and consumed supplies', () => {
  const { g } = prepared(), { storage, session, clock } = sessionFor(g), sim = simulation();
  assert.equal(session.prepare(sim), true); sim.start();
  sim.state.phase = 'upgrade'; sim.state.upgrades = [{ id: 'power' }]; sim.chooseUpgrade('power');
  Object.assign(sim.state, { time: 87.5, hp: 55, kills: 7, phase: 'paused' });
  sim.destructibles[0].destroyed = true; sim.lootSites[0].availableAt = 500; sim.lootSites[0].looted = true;
  clock.value += 3000; assert.equal(session.checkpoint(sim, true), true);
  const saved = readJSON(storage, RUN_KEY), restored = simulation(999);
  const next = new DungeonSession({ storage, run: saved });
  assert.equal(next.prepare(restored), true);
  assert.equal(restored.state.time, 87.5); assert.equal(restored.state.hp, 55); assert.equal(restored.state.phase, 'paused');
  assert.equal(restored.stats.damage, sim.stats.damage); assert.equal(restored._rng, sim._rng);
  assert.equal(restored.destructibles[0].destroyed, true); assert.equal(restored.lootSites[0].availableAt, 500);
  assert.equal(ensureDungeonRun(g, storage), true);
  assert.equal(readJSON(storage, RUN_KEY).checkpoint.state.time, 87.5);
});

test('repeated prepare calls do not replace in-run upgrades or reset health', () => {
  const { g } = prepared(), { session } = sessionFor(g), sim = simulation();
  assert.equal(session.prepare(sim), true);
  sim.state.hp = 49; sim.stats.damage *= 2;
  const damage = sim.stats.damage;
  for (let i = 0; i < 50; i++) assert.equal(session.prepare(sim), true);
  assert.equal(sim.state.hp, 49); assert.equal(sim.stats.damage, damage);
});

test('a terminal result freezes the token across refresh and cannot be changed into a later win', () => {
  const { g } = prepared(), { session, storage } = sessionFor(g), sim = simulation();
  session.prepare(sim); sim.start(); Object.assign(sim.state, { phase: 'dead', hp: 0, time: 130 }); session.update(sim);
  const result = readJSON(storage, RESULT_KEY); assert.equal(result.outcome, 'defeat');
  Object.assign(sim.state, { phase: 'won', hp: 100, time: 300 }); session.update(sim);
  assert.deepEqual(readJSON(storage, RESULT_KEY), result);
  const fresh = new DungeonSession({ storage, run: readJSON(storage, RUN_KEY) });
  assert.equal(fresh.prepare(simulation()), false);
});

test('corrupt checkpoints and quota failures preserve the existing run rather than silently restart', () => {
  const { g } = prepared(), { session, storage } = sessionFor(g), sim = simulation();
  session.prepare(sim); const previous = storage.getItem(RUN_KEY);
  storage.blocked.add(RUN_KEY); sim.state.hp = 31;
  assert.equal(session.checkpoint(sim, true), false); assert.equal(storage.getItem(RUN_KEY), previous);
  storage.blocked.clear(); const run = readJSON(storage, RUN_KEY); run.checkpoint.state.phase = 'invalid';
  const errors = [], bad = new DungeonSession({ storage, run, onError: message => errors.push(message) });
  const target = simulation(); assert.equal(bad.prepare(target), false); assert.equal(target.state.phase, 'ready'); assert.equal(errors.length, 1);
});

test('result persistence failure keeps the run unsettled and retries without replacing the first successful result', () => {
  const { g } = prepared(), { session, storage } = sessionFor(g), sim = simulation(); session.prepare(sim);
  storage.blocked.add(RESULT_KEY); Object.assign(sim.state, { phase: 'won', time: 300, hp: 75 });
  assert.equal(session.settle(sim.state), false); assert.equal(session.result, null);
  storage.blocked.clear(); assert.equal(session.settle(sim.state), true);
  const result = readJSON(storage, RESULT_KEY); sim.state.hp = 100; session.settle(sim.state);
  assert.deepEqual(readJSON(storage, RESULT_KEY), result);
});

test('commit failure retains result, pending ticket and map data until the save succeeds', () => {
  const { g, token } = prepared(), storage = new Storage();
  const source = { ...g.exportSave(NOW), fieldSnapshots: { outskirts: { preserved: true } } };
  writeJSON(storage, SAVE_KEY, source); writeJSON(storage, RUN_KEY, { token });
  writeJSON(storage, RESULT_KEY, { token, won: true, outcome: 'won', hp: 70, time: 300, kills: 30 });
  storage.blocked.add(SAVE_KEY); const before = structuredClone(g.state);
  assert.equal(settleDungeonReturn(g, storage, NOW).ok, false); assert.deepEqual(g.state, before);
  assert.ok(readJSON(storage, RESULT_KEY)); assert.ok(readJSON(storage, RUN_KEY));
  storage.blocked.clear(); const settled = settleDungeonReturn(g, storage, NOW);
  assert.equal(settled.ok, true); assert.equal(settled.game.state.total.dungeons, 1);
  assert.deepEqual(readJSON(storage, SAVE_KEY).fieldSnapshots, source.fieldSnapshots);
  assert.equal(readJSON(storage, RESULT_KEY), null);
  assert.equal(settleDungeonReturn(settled.game, storage, NOW).ok, false);
});

test('unrelated stale results never remove a current run and failed cleanup cannot pay again', () => {
  const { g, token } = prepared(), storage = new Storage(); writeJSON(storage, RUN_KEY, { token });
  writeJSON(storage, RESULT_KEY, { token: 'echo-other-run', won: true });
  assert.equal(settleDungeonReturn(g, storage, NOW).ok, false); assert.equal(readJSON(storage, RUN_KEY).token, token);
  writeJSON(storage, RESULT_KEY, { token, won: true, hp: 80, time: 300, kills: 30 }); storage.failRemoval = true;
  const paid = settleDungeonReturn(g, storage, NOW); assert.equal(paid.ok, true);
  const balance = paid.game.state.credits;
  assert.equal(settleDungeonReturn(paid.game, storage, NOW).ok, false); assert.equal(paid.game.state.credits, balance);
});

test('abandoning in the hub settles the saved checkpoint, including death, rather than the initial health', () => {
  for (const phase of ['playing', 'dead']) {
    const { g, token } = prepared(), storage = new Storage();
    writeJSON(storage, RUN_KEY, { token, checkpoint: { state: { phase, hp: phase === 'dead' ? 0 : 72, kills: 20, time: 121 } } });
    const answer = abandonDungeonRun(g, storage, NOW);
    assert.equal(answer.ok, true); assert.equal(answer.game.getDungeonReport().seconds, 121);
    assert.equal(answer.game.getDungeonReport().outcome, phase === 'dead' ? 'defeat' : 'retreat');
    assert.equal(answer.game.state.hp, phase === 'dead' ? 77 : 72);
  }
});

test('the real campus dungeon map can be checkpointed and restored with practical local-storage size', () => {
  const meta = JSON.parse(fs.readFileSync(new URL('../public/assets/campus-meta.json', import.meta.url), 'utf8'));
  const data = createWorldData(meta), { g } = prepared(), { session, storage } = sessionFor(g);
  const sim = new GameSimulation({ ...data, seed: 31 }); session.prepare(sim); sim.start();
  for (let i = 0; i < 20; i++) sim.update(.1);
  assert.equal(session.checkpoint(sim, true), true);
  assert.ok(storage.getItem(RUN_KEY).length < 2 * 1024 * 1024);
  const next = new DungeonSession({ storage, run: readJSON(storage, RUN_KEY) }), restored = new GameSimulation({ ...data, seed: 99 });
  assert.equal(next.prepare(restored), true); assert.equal(restored.state.time, sim.state.time);
  assert.equal(restored.obstacles.length, sim.obstacles.length);
});

test('the compact dungeon menu shows rules and persistent results without throwing on eligible entry', () => {
  const { g, token } = prepared(); g.resolveDungeon({ token, won: false, outcome: 'retreat', hp: 100, time: 30 });
  const menus = createSystemMenus({ game: g, getZone: () => 'campus', esc: x => String(x ?? ''), button: () => '', itemArt: () => '', getSelectedGear: () => null });
  assert.match(menus.dungeon(), /上次副本/); assert.match(menus.dungeon(), /主动撤离/);
  assert.match(menus.dungeon(), /刷新继续本局/); assert.match(menus.dungeon(), /救援费/);
});


test("a stale dungeon tab cannot overwrite the new ticket or replace another tab's terminal result", () => {
  const { g } = prepared(), { storage, session } = sessionFor(g), sim = simulation(); session.prepare(sim);
  const second = new DungeonSession({ storage, run: readJSON(storage, RUN_KEY) });
  assert.equal(second.settle({ phase: 'dead', hp: 0, time: 30, kills: 2 }), true);
  assert.equal(session.settle({ phase: 'won', hp: 100, time: 300, kills: 80 }), true);
  assert.equal(readJSON(storage, RESULT_KEY).outcome, 'defeat');
  storage.removeItem(RESULT_KEY); writeJSON(storage, RUN_KEY, { token: 'echo-next-ticket', hp: 100 });
  const old = new DungeonSession({ storage, run: session.run });
  assert.equal(old.checkpoint(sim, true), false); assert.equal(old.settle(sim.state), false);
  assert.equal(readJSON(storage, RUN_KEY).token, 'echo-next-ticket');
  assert.equal(readJSON(storage, RESULT_KEY), null);
});
