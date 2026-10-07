import test from 'node:test';
import assert from 'node:assert/strict';
import { MudGame } from '../src/mud-engine.js';
import { GameSimulation } from '../src/simulation.js';
import { dungeonRunFor, applyDungeonLoadout } from '../src/rpg-dungeon-loadout.js';

// Regression for simulation.combat.mitigation_mode_guard:
// A paid expedition dungeon is a default 'survival' GameSimulation carrying the
// player's equipped armor loadout, so incoming enemy attack damage must be
// mitigated by damageReduction exactly like the existing 'field' combat test.
test('paid survival dungeon mitigates live enemy attack damage with equipped armor', () => {
  const game = new MudGame({ now: 10000, seed: 7 });
  game.state.inventory.armor = 1;
  game.equip('armor');
  const stats = game.getCombatStats();
  assert.ok(stats.damageReduction > 0, 'setup: equipped armor must produce a positive damageReduction');

  const run = dungeonRunFor(game, 'mitigation-run', 10000);
  const sim = new GameSimulation(); // default mode 'survival', as loaded by /dungeon.html
  assert.equal(applyDungeonLoadout(sim, run), true);
  assert.equal(sim.damageReduction, stats.damageReduction);

  sim.start();
  sim.state.enemies = [];
  sim._waveAt = Infinity;
  sim._spawn = Infinity;
  sim.stats.regen = 0;
  sim._lastHurt = 0; // keep out-of-combat regeneration from masking the hit

  const enemyDamage = 20;
  sim.state.enemies.push({ id: 1, x: sim.state.player.x, z: sim.state.player.z, type: 'zombie',
    hp: 1000, maxHp: 1000, radius: 0.68, speed: 0, damage: enemyDamage, cooldown: 0, hitFlash: 0 });

  const before = sim.state.hp;
  sim.update(0.05);
  const afterMitigation = before - enemyDamage * (1 - sim.damageReduction);
  assert.ok(Math.abs(sim.state.hp - afterMitigation) < 1e-9,
    'paid survival dungeon run must apply equipped armor damageReduction to live enemy attacks');
});

test('free practice survival keeps the baseline parameters without armor mitigation', () => {
  const sim = new GameSimulation(); // standalone practice: no paid loadout applied
  sim.start();
  sim.state.enemies = [];
  sim._waveAt = Infinity;
  sim._spawn = Infinity;
  sim.stats.regen = 0;
  sim._lastHurt = 0;
  sim.state.enemies.push({ id: 1, x: sim.state.player.x, z: sim.state.player.z, type: 'zombie',
    hp: 1000, maxHp: 1000, radius: 0.68, speed: 0, damage: 20, cooldown: 0, hitFlash: 0 });

  const before = sim.state.hp;
  sim.update(0.05);
  assert.equal(sim.state.hp, before - 20, 'free practice must retain baseline survival parameters (no mitigation)');
});
