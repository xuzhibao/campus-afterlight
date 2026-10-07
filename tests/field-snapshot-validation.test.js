import test from 'node:test';
import assert from 'node:assert/strict';
import { GameSimulation } from '../src/simulation.js';

function fieldGame() {
  const game = new GameSimulation({ mode: 'field', zoneId: 'outskirts', seed: 20261002 });
  game.start();
  return game;
}

function snapshotOf(game) {
  return JSON.parse(JSON.stringify(game.exportSnapshot()));
}

// A malformed or incompatible snapshot must be rejected up front (return false)
// and must not replace live state, stats or simulation methods/timers.
function assertRejected(label, mutate) {
  const game = fieldGame();
  const snapshot = snapshotOf(game);
  mutate(snapshot);
  const liveState = JSON.stringify(game.state);
  const liveStats = JSON.stringify(game.stats);
  const result = game.restoreSnapshot(snapshot);
  assert.equal(result, false, `restoreFieldSnapshot must reject malformed snapshot: ${label}`);
  assert.equal(JSON.stringify(game.state), liveState, `rejected snapshot (${label}) must not replace live state`);
  assert.equal(JSON.stringify(game.stats), liveStats, `rejected snapshot (${label}) must not replace live stats`);
  assert.equal(typeof game._step, 'function', `rejected snapshot (${label}) must not overwrite simulation methods`);
  return game;
}

test('a well-formed field snapshot still restores successfully', () => {
  const game = fieldGame();
  const snapshot = snapshotOf(game);
  assert.equal(game.restoreSnapshot(snapshot), true);
  assert.equal(Array.isArray(game.state.enemies), true);
  assert.equal(Array.isArray(game.state.field.turrets), true);
});

test('snapshot missing a simulation collection is rejected without replacing state', () => {
  assertRejected('missing state.enemies', s => { delete s.state.enemies; });
  assertRejected('missing state.effects', s => { delete s.state.effects; });
  assertRejected('missing state.drops', s => { delete s.state.drops; });
  assertRejected('missing state.traps', s => { delete s.state.traps; });
  assertRejected('missing state.field.warnings', s => { delete s.state.field.warnings; });
  assertRejected('missing state.field.turrets', s => { delete s.state.field.turrets; });
});

test('snapshot with unknown or non-finite timer entries is rejected', () => {
  assertRejected('unknown timer key _step', s => { s.timers._step = 3; });
  assertRejected('unknown timer key _random', s => { s.timers._random = 1; });
  assertRejected('non-finite timer value _melee', s => { s.timers._melee = NaN; });
});

test('snapshot with non-finite stats is rejected', () => {
  assertRejected('non-finite stats.damage', s => { s.stats.damage = NaN; });
  assertRejected('non-finite stats.moveSpeed', s => { s.stats.moveSpeed = Infinity; });
});

test('snapshot with an incompatible flow grid is rejected', () => {
  assertRejected('incompatible flow grid length', s => { s.flow = [1, 2, 3]; });
});
