import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  GameEventBus,
  ACTIVITY_DEFS,
  ActivityRunner,
  runGoldenSimulation,
} from '../src/ember/logic-tree.js';

describe('Campus Afterlight Logic Tree v1 (EventBus, A1-A6 Activity State Machine, M5 Golden Simulation)', () => {
  it('routes Noise, Damage, Threat, and Death events through GameEventBus with bounded history', () => {
    const bus = new GameEventBus();
    const seen = [];
    const off = bus.on('NoiseEvent', (e) => seen.push(e.radius));
    bus.emit('NoiseEvent', { x: 10, z: 20, radius: 12, label: '撬锁声' });
    bus.emit('DamageEvent', { target: 'player', amount: 14, source: 'zombie' });
    off();
    bus.emit('NoiseEvent', { x: 10, z: 20, radius: 55, label: '枪声' });
    assert.deepEqual(seen, [12]);
    assert.equal(bus.count('NoiseEvent'), 2);
    assert.equal(bus.count('DamageEvent'), 1);
  });

  it('executes A1-A6 activity lifecycle: Running -> Noise -> Interrupted (saves progress) -> Resuming -> Finished', () => {
    const bus = new GameEventBus();
    const runner = new ActivityRunner(bus);
    const player = { x: 60, z: 377, stamina: 90 };
    let completed = false;

    runner.start('search', 'dorm-08-locker', { onComplete: () => { completed = true; } });
    // Run 4 seconds -> emits noise & drains stamina
    for (let i = 0; i < 4; i++) runner.tick(1, { player });
    assert.ok(bus.count('NoiseEvent') >= 1, 'Long search must emit NoiseEvent');
    assert.ok(player.stamina < 90, 'Search must consume stamina');

    // Zombie approaches -> interrupts and preserves progress (~4/8.5 = 47%)
    const inter = runner.tick(1, { player, threat: '感染体逼近' });
    assert.equal(inter.status, 'interrupted');
    assert.ok(inter.savedProgress > 0.4 && inter.savedProgress < 0.6);
    assert.equal(completed, false);
    assert.equal(bus.count('ThreatEvent'), 1);

    // Resume from saved progress -> finishes in 5 more seconds (instead of full 8.5s)
    runner.start('search', 'dorm-08-locker', { onComplete: () => { completed = true; } });
    let fin = null;
    for (let i = 0; i < 5; i++) fin = runner.tick(1, { player });
    assert.equal(fin.status, 'finished');
    assert.equal(completed, true);
    assert.equal(runner.getSavedProgress('dorm-08-locker'), 0);
  });

  it('runs deterministic M5 30-minute golden simulation with reproducible metrics and hardcore lethality', () => {
    const runA = runGoldenSimulation(20261119, 30, 'standard');
    const runB = runGoldenSimulation(20261119, 30, 'standard');
    assert.deepEqual(runA, runB, 'Fixed-seed golden run must be 100% deterministic');
    assert.ok(runA.looted > 0, 'Golden run should complete container searches');
    assert.ok(runA.interruptRate > 0.15, 'Threats should interrupt activities');
    assert.ok(runA.noiseEncounterShare >= 0.3, 'Noise-driven encounters should be >= 30%');
    assert.ok(runA.avgTtkSeconds > 1.0 && runA.avgTtkSeconds < 8.0, 'Average TTK should be balanced');

    const hard = runGoldenSimulation(20261119, 30, 'hardcore');
    assert.ok(hard.deaths >= 1 || hard.hp < runA.hp, 'Hardcore mode should exert higher lethality');
  });
});
