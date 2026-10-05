import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GameSimulation } from '../src/simulation.js';
import { createWorldData } from '../src/world-data.js';

function advance(game, seconds, input) {
  for (let i = 0; i < Math.ceil(seconds * 10); i++) game.update(0.1, input);
}
function quietGame(options) {
  const game = new GameSimulation(options); game.start(); game.state.auto = false;
  game.state.enemies = []; game._spawn = Infinity; game._waveAt = Infinity; return game;
}

test('manual movement collides with buildings and slides along their edge', () => {
  const game = quietGame({ obstacles: [{ x: 8, z: 12, w: 4, d: 30 }] });
  advance(game, 3, { x: 1, z: 0 });
  assert.ok(game.state.player.x <= 5.21);
  advance(game, 1, { x: 1, z: 1 });
  assert.ok(game.state.player.z > 15);
  assert.ok(game.state.player.x <= 5.21);
});

test('breaking a barricade removes collision and emits exactly one destroy event', () => {
  const game = quietGame({ obstacles: [{ id: 'gate', x: 3, z: 12, w: 2, d: 4 }],
    destructibles: [{ id: 'gate', x: 3, z: 12, w: 2, d: 4, hp: 40, type: 'fence' }] });
  assert.equal(game.smash(), true);
  assert.equal(game.state.destroyed, 0);
  advance(game, 0.6);
  assert.equal(game.smash(), true);
  assert.equal(game.state.destroyed, 1);
  assert.equal(game.obstacles.length, 0);
  assert.equal(game.destructibles[0].hp, 0);
  assert.equal(game.smash(), false);
  assert.equal(game.consumeEvents().filter(e => e.type === 'destroy').length, 1);
  advance(game, 1, { x: 1, z: 0 });
  assert.ok(game.state.player.x > 4);
});

test('experience triggers three distinct upgrades and only offered choices apply', () => {
  const game = quietGame(); game.state.xp = 24; game.update(0.1);
  assert.equal(game.state.phase, 'upgrade');
  assert.equal(game.state.level, 2);
  assert.equal(new Set(game.state.upgrades.map(u => u.id)).size, 3);
  assert.equal(game.chooseUpgrade('unknown'), false);
  const choice = game.state.upgrades[0].id;
  assert.equal(game.chooseUpgrade(choice), true);
  assert.equal(game.ranks[choice], 1);
  assert.equal(game.state.phase, 'playing');
});

test('paused simulation freezes survival, enemies, movement and wave clocks', () => {
  const game = new GameSimulation(); game.start(); game.togglePause();
  const before = JSON.stringify(game.state); advance(game, 8, { x: 1, z: 1, sprint: true });
  assert.equal(JSON.stringify(game.state), before);
  assert.equal(game.interact(), false);
  game.togglePause(); game.update(0.1); assert.ok(game.state.time > 0);
});

test('seeded waves are reproducible and do not spawn inside buildings', () => {
  const options = { seed: 50, obstacles: [{ x: 20, z: 12, w: 14, d: 25 }] };
  const a = new GameSimulation(options), b = new GameSimulation(options); a.start(); b.start();
  assert.deepEqual(a.state.enemies, b.state.enemies);
  for (const enemy of a.state.enemies) assert.equal(a._free(enemy.x, enemy.z, enemy.radius), true);
});

test('a pursuer navigates around a solid building instead of crossing it', () => {
  const game = quietGame({ obstacles: [{ x: 0, z: 0, w: 18, d: 8 }] });
  game.state.player = { x: 0, z: 14, angle: 0 };
  game.state.enemies.push({ id: 999, x: 0, z: -14, hp: 1e6, maxHp: 1e6, radius: 0.7, speed: 4,
    damage: 0, cooldown: 0, type: 'zombie' });
  advance(game, 15);
  const enemy = game.state.enemies[0];
  assert.ok(enemy.z > 7, `pursuer remained at ${enemy.x}, ${enemy.z}`);
  assert.ok(game._free(enemy.x, enemy.z, enemy.radius));
});

test('surviving five minutes wins; terminal state freezes until restart', () => {
  const game = quietGame(); advance(game, 301);
  assert.equal(game.state.phase, 'won'); assert.equal(game.state.time, 300);
  const hp = game.state.hp; advance(game, 5); assert.equal(game.state.hp, hp);
  game.restart(); assert.equal(game.state.phase, 'ready'); assert.equal(game.state.time, 0);
  assert.equal(game.state.kills, 0); assert.equal(game.state.resources, 6);
});

test('enemy contact can kill and restart restores destroyed objects and loot', () => {
  const game = quietGame({ destructibles: [{ id: 'box', x: 3, z: 12, hp: 20 }], lootSites: [{ id: 'food', x: 0, z: 12 }] });
  game.smash(); game.interact(); game.state.hp = 1;
  game.state.enemies.push({ id: 999, x: 0, z: 12, hp: 100, maxHp: 100, speed: 0,
    radius: 0.7, damage: 5, cooldown: 0, type: 'zombie' });
  game.update(0.1); assert.equal(game.state.phase, 'dead'); assert.equal(game.state.hp, 0);
  game.restart(); assert.equal(game.destructibles[0].destroyed, false);
  assert.equal(game.lootSites[0].availableAt, 0); assert.equal(game.state.hp, 100);
});

test('automatic mode scavenges and resolves upgrade choices while unattended', () => {
  const game = quietGame({ lootSites: [{ id: 'canteen', x: 12, z: 12, name: '食堂' }] });
  game.state.auto = true; advance(game, 4);
  assert.ok(game.state.lootCount > 0); assert.ok(game.state.resources > 6);
  game.state.xp = game.state.xpNext; game.update(0.1);
  assert.equal(game.state.phase, 'upgrade'); advance(game, 8);
  assert.equal(game.state.phase, 'playing'); assert.equal(Object.keys(game.ranks).length, 1);
});

test('healing consumes materials only when it can restore health', () => {
  const game = quietGame(); assert.equal(game.heal(), false); assert.equal(game.state.resources, 6);
  game.state.hp = 20; assert.equal(game.heal(), true);
  assert.equal(game.state.hp, 65); assert.equal(game.state.resources, 1);
  assert.equal(game.heal(), false);
});

test('thin walls block line of sight even between old sampling intervals', () => {
  const game = quietGame({ obstacles: [{ x: 0.6, z: 12, w: 0.04, d: 8 }] });
  assert.equal(game._lineFree({ x: 0, z: 12 }, { x: 3, z: 12 }, 0.01), false);
  assert.equal(game._lineFree({ x: 0, z: 18 }, { x: 3, z: 18 }, 0.01), true);
});

test('automatic first aid cannot revive a fatal contact hit', () => {
  const game = quietGame(); game.state.auto = true; game.state.hp = 1;
  game.state.stamina = 0;
  game.state.enemies.push({ id: 999, x: 0, z: 12, hp: 100, maxHp: 100, speed: 0,
    radius: 0.7, damage: 200, cooldown: 0, type: 'zombie' });
  game.update(0.1);
  assert.equal(game.state.phase, 'dead');
  assert.equal(game.state.resources, 6);
  assert.equal(game.state.hp, 0);
});

test('custom spawn survives restart and occupied spawns relocate into open space', () => {
  const game = new GameSimulation({ spawn: { x: 0, z: -38.73 } });
  assert.equal(game.state.auto, false);
  assert.deepEqual(game.state.player, { x: 0, z: -38.73, angle: 0 });
  game.start(); game.state.player.x = 45; game.restart();
  assert.deepEqual(game.state.player, { x: 0, z: -38.73, angle: 0 });
  const blocked = new GameSimulation({ spawn: { x: 3, z: 4 }, obstacles: [{ x: 3, z: 4, w: 20, d: 20 }] });
  assert.ok(blocked._free(blocked.state.player.x, blocked.state.player.z, 0.8));
});

test('actual campus layout supports a complete autonomous combat run without crossing walls', () => {
  const meta = JSON.parse(readFileSync(new URL('../public/assets/campus-meta.json', import.meta.url), 'utf8'));
  const data = createWorldData(meta);
  const game = new GameSimulation({ ...data, seed: 20261002 });
  assert.equal(data.obstacles.length, meta.collisionRectangles.length);
  assert.deepEqual({ x: game.state.player.x, z: game.state.player.z }, data.spawn);
  game.start(); game.toggleAuto();
  const visited = new Set(); let combat = 0, upgrades = 0;
  for (let i = 0; i < 4500 && ['playing', 'upgrade'].includes(game.state.phase); i++) {
    game.update(0.1);
    const p = game.state.player;
    assert.ok(game._free(p.x, p.z, 0.79), `player crossed a wall at ${p.x}, ${p.z}`);
    visited.add(`${Math.floor(p.x / 6)},${Math.floor(p.z / 6)}`);
    for (const event of game.consumeEvents()) {
      if (event.type === 'attack') combat++;
      if (event.type === 'upgrade') upgrades++;
    }
  }
  assert.ok(['won', 'dead'].includes(game.state.phase));
  assert.ok(combat > 20, 'real enemies must be fought throughout the run');
  assert.ok(game.state.kills > 10);
  assert.ok(game.state.lootCount > 0);
  assert.ok(game.state.destroyed > 0);
  assert.ok(upgrades > 0);
  assert.ok(visited.size > 30, 'autonomous navigation must explore the campus');
});
