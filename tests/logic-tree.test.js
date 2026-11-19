import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  GameEventBus,
  ACTIVITY_DEFS,
  ActivityRunner,
  countSearchedContainers,
  runGoldenSimulation,
} from '../src/ember/logic-tree.js';
import {
  SURVIVOR_CLASSES,
  applySurvivorClass,
  ensurePzState,
  emitNoiseRipple,
  tickPzCampus,
} from '../src/ember/pz-survival.js';
import { MudGame } from '../src/mud-engine.js';
import { ensureStorage, quoteContainer, performContainer } from '../src/rpg-storage.js';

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
    // Run 4 seconds -> emits concise noise label & drains stamina
    for (let i = 0; i < 4; i++) runner.tick(1, { player });
    assert.ok(bus.count('NoiseEvent') >= 1, 'Long search must emit NoiseEvent');
    assert.equal(bus.history.find(e => e.type === 'NoiseEvent').label, '翻找声', 'Search noise label must be concise "翻找声"');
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

  it('P0 smoke test: all 3 survivor classes (medic/mechanic/athlete) start cleanly without fitness crash, advance clock, and apply negative traits', () => {
    const appSrc = fs.readFileSync(new URL('../src/ember/app.js', import.meta.url), 'utf8');
    assert.ok(!appSrc.includes('pz.skills.fitness'), 'app.js must not reference non-existent pz.skills.fitness');
    assert.ok(appSrc.includes('new ActivityRunner(eventBus)'), 'app.js must reuse ActivityRunner for live queue execution');

    const waterAfterTick = {};
    const noiseRadii = {};

    for (const classId of ['medic', 'mechanic', 'athlete']) {
      const state = {
        version: 3,
        player: { x: 61, z: 375, yaw: 0, health: 86, stamina: 94, food: 67, water: 72, infection: 0, xp: 12, meters: 0 },
        bag: [],
        containers: [],
        logs: [],
        options: { difficulty: 'standard', sound: true },
      };
      const { cls, pz } = applySurvivorClass(state, classId);
      assert.equal(pz.survivorClass, classId);
      assert.ok(pz.traits.includes(cls.negativeTrait), `${classId} must include its negative trait ${cls.negativeTrait}`);

      const startClock = pz.clockMinutes;
      const rpgMock = { game: { state: { hp: 100, maxHp: 130, energy: 94, maxEnergy: 100 } } };
      tickPzCampus(state, rpgMock, 10, true, () => true);
      assert.ok(pz.clockMinutes > startClock, `${classId}: game clock must advance on tick`);
      waterAfterTick[classId] = state.player.water;

      const ripple = emitNoiseRipple(state, 61, 375, 10, '翻找声');
      noiseRadii[classId] = ripple.effectiveRadius;
    }

    assert.ok(waterAfterTick.athlete < waterAfterTick.medic, 'Athlete high-thirst negative trait must drain water faster than medic');
    assert.ok(noiseRadii.mechanic > noiseRadii.medic, 'Mechanic heavy-foot negative trait must produce larger noise radius');
  });

  it('P0 & P1: fresh spawn containers (supply/medical/workshop) start with searched=false and tutorial counts searched containers, not bag pickups', () => {
    const appSrc = fs.readFileSync(new URL('../src/ember/app.js', import.meta.url), 'utf8');
    const bridgeSrc = fs.readFileSync(new URL('../src/ember/rpg-bridge.js', import.meta.url), 'utf8');
    assert.ok(appSrc.includes("id:'supply'") && appSrc.includes("capacity:160,searched:false"), 'supply must default to searched:false');
    assert.ok(appSrc.includes("id:'medical'") && appSrc.includes("capacity:30,searched:false"), 'medical must default to searched:false');
    assert.ok(appSrc.includes("id:'workshop'") && appSrc.includes("capacity:100,searched:false"), 'workshop must default to searched:false');
    assert.ok(bridgeSrc.includes('searched:view.searched!==false'), 'rpg-bridge must preserve searched:false when mounting fresh containers');

    const game = new MudGame();
    const storage = ensureStorage(game);
    const spawnContainers = [
      { id: 'ember-supply', name: '值守点储物柜', zone: 'campus', x: 60, z: 377, type: 'locker', capacity: 160, locked: false, searched: false, marked: false, items: { ration: 2 }, gear: [], loot: {} },
      { id: 'ember-medical', name: '医疗补给箱', zone: 'campus', x: 60, z: 388, type: 'locker', capacity: 30, locked: false, searched: false, marked: false, items: { bandage: 3 }, gear: [], loot: {} },
      { id: 'ember-workshop', name: '维修工具柜', zone: 'campus', x: -102, z: 465, type: 'locker', capacity: 100, locked: false, searched: false, marked: false, items: { scrap: 5 }, gear: [], loot: {} },
    ];
    storage.containers.push(...spawnContainers);

    assert.equal(countSearchedContainers(storage.containers), 0, 'Fresh save must have 0 searched containers');

    // Adding items directly to bag (pickup) must NOT increment searched container count
    game.state.inventory.ration = (game.state.inventory.ration || 0) + 1;
    assert.equal(countSearchedContainers(storage.containers), 0, 'Bag pickup must not count as searched container');

    // Completing container search transitions ember-supply.searched -> true and increments count to 1
    const ctx = {
      zone: 'campus',
      position: { x: 61, z: 375 },
      inCombat: false,
      containerPositions: { 'ember-supply': { x: 60, z: 377 } },
    };
    const quote = quoteContainer(game, 'ember-supply', 'search', ctx);
    assert.equal(quote.ok, true, 'Unsearched supply container must be searchable');
    const res = performContainer(game, 'ember-supply', 'search', ctx);
    assert.equal(res.ok, true);
    assert.equal(storage.containers.find(c => c.id === 'ember-supply').searched, true);
    assert.equal(countSearchedContainers(storage.containers), 1, 'Searched container count must advance to 1 after searching supply');
  });

  it('P1 parity & world proactivity: ActivityRunner emits concise labels, aggregates nearby zombies via NoiseEvent, and matches across identical runs', () => {
    function runSequence() {
      const bus = new GameEventBus();
      const runner = new ActivityRunner(bus);
      const state = {
        player: { x: 60, z: 377, stamina: 100 },
        options: { difficulty: 'standard' },
      };
      const pz = ensurePzState(state);
      pz.zombies = [
        { id: 'z-near', name: '操场感染体', x: 70, z: 377, hp: 50, maxHp: 50, state: 'idle', targetX: 70, targetZ: 377 },
      ];
      const labels = [];
      let alerted = 0;
      bus.on('NoiseEvent', (evt) => {
        labels.push(evt.label);
        const r = emitNoiseRipple(state, evt.x, evt.z, evt.radius, evt.label);
        alerted += r.alertedCount;
      });

      let doneCount = 0;
      runner.start('barricade', 'bar:dorm-08', { onComplete: () => { doneCount++; } });
      for (let i = 0; i < 6; i++) runner.tick(1, { player: state.player });
      const inter = runner.tick(1, { player: state.player, threat: '操场感染体' });
      runner.start('barricade', 'bar:dorm-08', { onComplete: () => { doneCount++; } });
      let fin = null;
      for (let i = 0; i < 7; i++) { const step = runner.tick(1, { player: state.player }); fin = step; if (step.status === 'finished') break; }
      return {
        labels,
        alerted,
        zState: pz.zombies[0].state,
        zTargetX: pz.zombies[0].targetX,
        savedProgress: Number(inter.savedProgress.toFixed(4)),
        finStatus: fin.status,
        doneCount,
      };
    }

    const r1 = runSequence();
    const r2 = runSequence();
    assert.deepEqual(r1, r2, 'Identical ActivityRunner inputs must yield identical outcomes');
    assert.ok(r1.labels.every(l => l === '敲击声'), 'Barricade noise label must be concise "敲击声"');
    assert.ok(r1.alerted >= 1, 'NoiseEvent must alert nearby zombies');
    assert.ok(['alert', 'chase'].includes(r1.zState), 'Alerted zombie must transition to alert/chase');
    assert.equal(r1.zTargetX, 60, 'Alerted zombie must converge toward noise source X');
    assert.equal(r1.finStatus, 'finished');
    assert.equal(r1.doneCount, 1);
  });
});
