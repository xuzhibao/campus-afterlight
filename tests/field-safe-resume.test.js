import test from 'node:test';
import assert from 'node:assert/strict';
import { GameSimulation } from '../src/simulation.js';

function fieldSession(seed = 7) {
  const game = new GameSimulation({ mode: 'field', zoneId: 'outskirts', seed, spawn: { x: 0, z: 0 } });
  game.start();
  game.state.enemies = [];
  game._spawn = Infinity;
  game._waveAt = Infinity;
  return game;
}

// A field run can end in the hospital. The snapshot taken when the player is
// escorted back to campus still carries the 'dead' phase and zero health; safely
// resuming it must hand back a live, playable run instead of forcing the next
// zone entry/reload to immediately evacuate again.
test('safe field resume after a lethal hit clears the dead phase and revives the run', () => {
  const fallen = fieldSession(11);
  fallen.state.hp = 1;
  fallen.state.enemies.push({ id: 999, x: fallen.state.player.x, z: fallen.state.player.z, hp: 100, maxHp: 100, speed: 0, radius: 0.7, damage: 200, cooldown: 0, type: 'zombie' });
  fallen.update(0.1);
  assert.equal(fallen.state.phase, 'dead');
  assert.equal(fallen.state.hp, 0);

  const snapshot = fallen.exportSnapshot();
  assert.equal(snapshot.state.phase, 'dead');

  const revived = fieldSession(11);
  assert.equal(revived.restoreSnapshot(snapshot, { safeResume: true }), true);
  assert.equal(revived.state.phase, 'playing', 'safe field resume must clear the dead phase');
  assert.ok(revived.state.hp > 0, 'safe field resume must restore non-zero health');

  const before = revived.state.time;
  revived.update(0.1, {});
  assert.equal(revived.state.phase, 'playing', 'safe field resume must leave the session playable');
  assert.ok(revived.state.time > before, 'safe field resume must let the session clock advance');
});
