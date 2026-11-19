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
  getNightGameplayMods,
  fireCampusWeapon,
  barricadeBuilding,
  triggerBaseHordeProbe,
  getDifficultyMods,
  getConsumableEffectiveness,
  advanceDailyTimePressure,
  consumeSafehouseDaily,
  resupplySafehouse,
  canSafehouseRest,
  repairSafehouseDefenses,
  CRAFT_RECIPES,
  BUILDING_LOOT_TABLE,
  computeThreatCausalSummary,
  getNpcScheduleStatus,
  advanceNpcQuestScavenge,
  deliverNpcQuestSupply,
  triggerUtilityOutage,
  canUseSafehouseWater,
  repairUtilityOutage,
  getSeasonWeatherMods,
  migrateCampusHordes,
  adjustFactionReputation,
  getFactionTradeModifiers,
} from '../src/ember/pz-survival.js';
import {
  loadSurvivalData,
  getItemDefs,
  getCraftRecipes,
  getLootTables,
} from '../src/ember/data-loader.js';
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

  it('Round 3 (1): night gameplay reduces zombie detection (x0.6) & player gun range/accuracy, while flashlight exposes player (x1.35)', () => {
    const makeState = (clockMinutes, flashlightOn) => {
      const st = {
        player: { x: 60, z: 377, yaw: 0, health: 100, stamina: 100, food: 80, water: 80 },
        bag: [],
        options: { difficulty: 'standard' },
      };
      const pz = ensurePzState(st);
      pz.clockMinutes = clockMinutes;
      pz.flashlightOn = flashlightOn;
      pz.weather = 'clear';
      pz.noiseLevel = 0;
      pz.probeCooldown = 999;
      return st;
    };

    const dayMods = getNightGameplayMods(makeState(14 * 60, false));
    const nightDarkMods = getNightGameplayMods(makeState(22 * 60, false));
    const nightFlashMods = getNightGameplayMods(makeState(22 * 60, true));

    assert.equal(dayMods.isNight, false);
    assert.equal(dayMods.zombieDetectMult, 1.0);
    assert.equal(nightDarkMods.isNight, true);
    assert.equal(nightDarkMods.zombieDetectMult, 0.6);
    assert.ok(nightDarkMods.playerRangeMult < 1.0 && nightDarkMods.playerAimMult < 1.0);
    assert.equal(nightFlashMods.zombieDetectMult, 1.35);

    // 12.5m ahead: dark night stays idle (detect ~9.9m), flashlight triggers chase (detect ~22.3m)
    const rpgMock = { game: { state: { hp: 100, maxHp: 130, energy: 100, maxEnergy: 100 }, rewardWorldKill: () => {} }, refresh: () => {} };
    const stDark = makeState(22 * 60, false);
    stDark.pz.zombies = [{ id: 'z1', name: '夜行感染体', x: 60, z: 389.5, yaw: Math.PI, hp: 60, maxHp: 60, state: 'idle', homeX: 60, homeZ: 389.5 }];
    tickPzCampus(stDark, rpgMock, 0.1, false, () => true);
    assert.notEqual(stDark.pz.zombies[0].state, 'chase', 'Zombie at 12.5m must not spot player in dark night');

    const stFlash = makeState(22 * 60, true);
    stFlash.pz.zombies = [{ id: 'z1', name: '夜行感染体', x: 60, z: 389.5, yaw: Math.PI, hp: 60, maxHp: 60, state: 'idle', homeX: 60, homeZ: 389.5 }];
    tickPzCampus(stFlash, rpgMock, 0.1, false, () => true);
    assert.equal(stFlash.pz.zombies[0].state, 'chase', 'Flashlight at night must expose player at 12.5m');

    // Shooting accuracy/range penalty in dark night vs daytime
    const stDayShot = makeState(14 * 60, false);
    stDayShot.pz.zombies = [{ id: 'z-far', name: '远处感染体', x: 60, z: 392, hp: 120, maxHp: 120, state: 'idle' }];
    const dayHit = fireCampusWeapon(stDayShot, rpgMock);
    assert.equal(dayHit.ok, true, 'Daytime shot at 15m should hit');

    const stNightFar = makeState(22 * 60, false);
    stNightFar.pz.zombies = [{ id: 'z-far', name: '远处感染体', x: 60, z: 392, hp: 120, maxHp: 120, state: 'idle' }];
    const nightMiss = fireCampusWeapon(stNightFar, rpgMock);
    assert.equal(nightMiss.ok, false, 'Dark night shot at 15m should miss due to reduced effective range');

    const stNightNear = makeState(22 * 60, false);
    stNightNear.pz.zombies = [{ id: 'z-near', name: '近处感染体', x: 60, z: 385, hp: 120, maxHp: 120, state: 'idle' }];
    const nightNearHit = fireCampusWeapon(stNightNear, rpgMock);
    assert.equal(nightNearHit.ok, true);
    assert.ok(nightNearHit.dmg < dayHit.dmg, 'Dark night shot damage/accuracy must be lower than daytime');
  });

  it('Round 3 (2): bandage, craft, barricade, and sleep all run via ActivityRunner with interrupt/resume, and sleep advances game clock until interrupted', () => {
    const appSrc = fs.readFileSync(new URL('../src/ember/app.js', import.meta.url), 'utf8');
    assert.ok(appSrc.includes("enqueueActivity('sleep'"), 'Bed sleep in app.js must route through ActivityRunner');
    assert.ok(appSrc.includes("enqueueActivity('bandage'"), 'Bandage in app.js must route through ActivityRunner');
    assert.ok(appSrc.includes("enqueueActivity('craft'"), 'Craft in app.js must route through ActivityRunner');
    assert.ok(appSrc.includes("enqueueActivity('barricade'"), 'Barricade in app.js must route through ActivityRunner');

    for (const kind of ['bandage', 'craft', 'barricade', 'sleep']) {
      const bus = new GameEventBus();
      const runner = new ActivityRunner(bus);
      const player = { x: 60, z: 377, stamina: 70 };
      const pz = { clockMinutes: 23 * 60 + 30, dayNumber: 7 };
      let finished = false;
      const key = `test:${kind}`;
      const def = ACTIVITY_DEFS[kind];

      runner.start(kind, key, { onComplete: () => { finished = true; } });
      const halfSec = Math.max(3, Math.floor(def.duration / 2));
      for (let i = 0; i < halfSec; i++) runner.tick(1, { player, pz });

      const clockBeforeInterrupt = pz.clockMinutes + pz.dayNumber * 1440;
      const inter = runner.tick(1, { player, pz, threat: '感染体破门' });
      assert.equal(inter.status, 'interrupted', `${kind} must be interruptible by threat`);
      assert.ok(inter.savedProgress > 0.2, `${kind} must preserve progress on interruption`);
      assert.equal(finished, false);

      if (kind === 'sleep') {
        assert.ok(clockBeforeInterrupt > 7 * 1440 + 23 * 60 + 30, 'Sleep must advance game clock while running');
        assert.equal(pz.dayNumber, 8, 'Sleep crossing midnight must advance dayNumber');
        assert.ok(bus.count('TimeEvent') >= halfSec, 'Sleep must emit TimeEvent on clock ticks');
        // After interruption, idle tick must NOT advance clock further
        const idleAfter = runner.tick(5, { player, pz });
        assert.equal(idleAfter.status, 'idle');
        assert.equal(pz.clockMinutes + pz.dayNumber * 1440, clockBeforeInterrupt, 'Interrupted sleep must stop advancing clock');
      } else {
        assert.ok(bus.count('NoiseEvent') >= 1, `${kind} must emit NoiseEvent`);
      }

      // Resume from saved progress and finish
      runner.start(kind, key, { onComplete: () => { finished = true; } });
      let fin = null;
      for (let i = 0; i < Math.ceil(def.duration); i++) {
        fin = runner.tick(1, { player, pz });
        if (fin.status === 'finished') break;
      }
      assert.equal(fin.status, 'finished', `${kind} must finish after resuming`);
      assert.equal(finished, true);
    }
  });

  it('Round 3 (3): base horde probe event aggregates nearby zombies to safehouse, barricades/spikes mitigate damage, and damaged planks require repair', () => {
    const makeBaseState = (withDefenses) => {
      const st = {
        player: { x: 60, z: 377, health: 100, stamina: 100 },
        bag: [{ id: 's1', type: 'scrap', qty: 6, dur: 100, equipped: false }],
        options: { difficulty: 'standard' },
      };
      const pz = ensurePzState(st);
      pz.zombies = [
        { id: 'z1', name: '夜袭感染体A', x: 74, z: 377, hp: 60, maxHp: 60, state: 'idle', targetX: 74, targetZ: 377 },
        { id: 'z2', name: '夜袭感染体B', x: 60, z: 392, hp: 60, maxHp: 60, state: 'idle', targetX: 60, targetZ: 392 },
      ];
      pz.barricades['dorm-08'] = withDefenses
        ? { planks: 4, maxPlanks: 4, hp: 320, scavengedFloors: 0, maxFloors: 6, cleared: false }
        : { planks: 0, maxPlanks: 4, hp: 0, scavengedFloors: 0, maxFloors: 6, cleared: false };
      pz.traps = withDefenses
        ? [{ id: 'sp-1', kind: 'spike', name: '钢刺拒马', x: 58, z: 380, hp: 120, maxHp: 120 }]
        : [];
      return st;
    };

    const undefended = makeBaseState(false);
    const resBare = triggerBaseHordeProbe(undefended, { safehouseId: 'dorm-08', safehousePos: { x: 60, z: 377 }, reason: 'night' });
    assert.equal(resBare.ok, true);
    assert.equal(resBare.alertedCount, 2, 'Probe must aggregate nearby zombies via noise');
    assert.equal(undefended.pz.zombies[0].targetX, 60, 'Aggregated zombie must target safehouse X');
    assert.ok(resBare.breachDamage > 0, 'Undefended safehouse must suffer breach loss');

    const defended = makeBaseState(true);
    const resDef = triggerBaseHordeProbe(defended, { safehouseId: 'dorm-08', safehousePos: { x: 60, z: 377 }, reason: 'noise' });
    assert.equal(resDef.ok, true);
    assert.ok(resDef.spikeAbsorbed > 0, 'Spike trap must absorb part of probe pressure');
    assert.ok(resDef.barricadeDamage > 0, 'Barricade must take damage during probe');
    assert.ok(resDef.breachDamage < resBare.breachDamage, 'Barricades & spikes must reduce breach loss');
    assert.equal(defended.pz.barricades['dorm-08'].needsRepair, true, 'Damaged barricade must be flagged needsRepair');
    assert.ok(defended.pz.traps[0].hp < 120, 'Spike trap durability must degrade after probe');

    // Post-event repair restores barricade hp and clears needsRepair
    const repairRes = barricadeBuilding(
      defended,
      { id: 'dorm-08', name: '宿舍 08', floors: 6, entrance: [60, 0, 377] },
      () => ({ ok: true })
    );
    assert.equal(repairRes.ok, true);
    assert.equal(defended.pz.barricades['dorm-08'].needsRepair, false);
  });

  it('Round 4 (1): time pressure spoils food/meds over days, escalates zombie threat +5%/day with 1.5x cap, and logs perceivable notices', () => {
    const st = {
      player: { x: 60, z: 377, health: 100, stamina: 100 },
      bag: [
        { id: 'f1', type: 'food', qty: 2, dur: 100 },
        { id: 'm1', type: 'medkit', qty: 1, dur: 100 },
      ],
      containers: [],
      logs: [],
      options: { difficulty: 'standard' },
    };
    const pz = ensurePzState(st);
    pz.dayNumber = 7;
    assert.equal(getDifficultyMods(st).escalation, 1.0);
    assert.equal(getConsumableEffectiveness(st.bag[0]).usable, true);

    // Advance 3 days -> day 10 (+15% escalation), food spoils (unusable)
    pz.dayNumber = 10;
    const d1 = advanceDailyTimePressure(st, 3);
    assert.equal(d1.ok, true);
    assert.equal(Number(getDifficultyMods(st).escalation.toFixed(2)), 1.15);
    assert.equal(getConsumableEffectiveness(st.bag[0]).usable, false, 'Food after 3 days must spoil and become unusable');
    assert.ok(st.logs.length >= 1 && st.logs[0].text.includes('封锁第 10 日'), 'Daily evolution must be logged');

    // Advance 2 more days -> medkit degrades to 50% effectiveness; day 30 caps escalation at 1.5x
    pz.dayNumber = 30;
    advanceDailyTimePressure(st, 2);
    const medEff = getConsumableEffectiveness(st.bag[1]);
    assert.equal(medEff.usable, true);
    assert.equal(medEff.mult, 0.5, 'Expired medkit should degrade to 50% effectiveness');
    assert.equal(getDifficultyMods(st).escalation, 1.5, 'Zombie daily escalation must cap at 1.5x (+50%)');
  });

  it('Round 4 (2): safehouse loop covers daily reserve drain, resupply, mandatory post-probe repair gate, and scrap repair', () => {
    const st = {
      player: { x: 60, z: 377, health: 100, stamina: 100 },
      bag: [
        { id: 'w1', type: 'water', qty: 2, dur: 100 },
        { id: 's1', type: 'scrap', qty: 4, dur: 100 },
      ],
      logs: [],
      options: { difficulty: 'standard' },
    };
    const pz = ensurePzState(st);
    pz.barricades['dorm-08'] = { planks: 3, maxPlanks: 4, hp: 240, scavengedFloors: 0, maxFloors: 6, cleared: false };
    pz.traps = [{ id: 'sp-1', kind: 'spike', name: '钢刺拒马', x: 58, z: 380, hp: 120, maxHp: 120 }];
    pz.zombies = [{ id: 'z1', name: '夜袭感染体', x: 70, z: 377, hp: 60, maxHp: 60, state: 'idle' }];

    // Daily drain + resupply
    const beforeWater = pz.safehouse.waterReserve;
    consumeSafehouseDaily(st, 1);
    assert.ok(pz.safehouse.waterReserve < beforeWater, 'Daily safehouse upkeep must consume water reserve');
    const sup = resupplySafehouse(st, 'water', () => ({ ok: true }));
    assert.equal(sup.ok, true);
    assert.ok(pz.safehouse.waterReserve > beforeWater - 15, 'Resupplying water must restore safehouse reserve');

    // Probe damages defenses and blocks safehouse rest until repaired
    assert.equal(canSafehouseRest(st).ok, true);
    triggerBaseHordeProbe(st, { safehouseId: 'dorm-08', safehousePos: { x: 60, z: 377 }, reason: 'night' });
    assert.equal(canSafehouseRest(st).ok, false, 'Post-probe damaged safehouse must require repair before resting');

    // Scrap repair clears needsRepair and restores spike trap + barricade
    const rep = repairSafehouseDefenses(st, () => ({ ok: true }));
    assert.equal(rep.ok, true);
    assert.equal(rep.safehouseRepaired, true);
    assert.equal(canSafehouseRest(st).ok, true, 'Safehouse rest must unlock after repair');
    assert.equal(pz.traps[0].hp, 120, 'Spike trap durability must be restored after safehouse repair');
  });

  it('Round 4 (3): minimal data pipeline loads items, recipes, and loot tables from src/data/survival-data.json while preserving API', () => {
    const raw = JSON.parse(fs.readFileSync(new URL('../src/data/survival-data.json', import.meta.url), 'utf8'));
    assert.deepEqual(loadSurvivalData(), raw);
    assert.equal(Object.keys(getItemDefs()).length, 11, 'Must migrate exact 11 existing item definitions');
    assert.equal(getCraftRecipes().length, 12, 'Must migrate exact 12 existing craft recipes');
    assert.deepEqual(CRAFT_RECIPES, raw.recipes, 'CRAFT_RECIPES API must match JSON source');
    assert.deepEqual(BUILDING_LOOT_TABLE, raw.lootTables, 'BUILDING_LOOT_TABLE API must match JSON source');
    assert.deepEqual(getLootTables(), raw.lootTables);
  });

  it('Round 5 (1): threat & causal HUD summary reports latest noise, approaching zombies with nearest distance, wounds, infection, and permanent trauma', () => {
    const appSrc = fs.readFileSync(new URL('../src/ember/app.js', import.meta.url), 'utf8');
    assert.ok(appSrc.includes('id="causal-hud"') && appSrc.includes('renderCausalHud'), 'HUD must include collapsible causal panel');

    const st = {
      player: { x: 60, z: 377, infection: 18 },
      options: { difficulty: 'standard' },
    };
    const pz = ensurePzState(st);
    pz.permanentTrauma = 2;
    pz.parts.leftArm.wound = 'laceration';
    pz.parts.torso.wound = 'scratch';
    pz.zombies = [
      { id: 'z1', x: 65, z: 377, hp: 50, state: 'chase' },
      { id: 'z2', x: 72, z: 377, hp: 50, state: 'alert' },
      { id: 'z3', x: 90, z: 377, hp: 50, state: 'idle' },
    ];
    emitNoiseRipple(st, 60, 377, 12, '翻找声');

    const summary = computeThreatCausalSummary(st);
    assert.equal(summary.lastNoise.label, '翻找声');
    assert.equal(summary.lastNoise.radius, 12);
    assert.equal(summary.approachingCount, 2);
    assert.equal(summary.nearestZombieDist, 5);
    assert.equal(summary.woundCount, 2);
    assert.equal(summary.infection, 18);
    assert.equal(summary.permanentTrauma, 2);
  });

  it('Round 5 (2): NPC daytime/nighttime schedule gates Lin Che 2-step quest chain (scavenge 3 -> deliver supply) and persists in state.pz', () => {
    const st = {
      player: { x: 60, z: 377 },
      logs: [],
      options: { difficulty: 'standard' },
    };
    const pz = ensurePzState(st);
    pz.clockMinutes = 14 * 60; // daytime
    assert.equal(getNpcScheduleStatus(st, 'supply').onDuty, true);

    // Step 1: scavenge 3 containers
    advanceNpcQuestScavenge(st, 1);
    advanceNpcQuestScavenge(st, 1);
    assert.equal(pz.npcQuest.step, 1);
    advanceNpcQuestScavenge(st, 1);
    assert.equal(pz.npcQuest.step, 2);
    assert.equal(pz.npcQuest.scavengeCount, 3);

    // Nighttime blocks delivery
    pz.clockMinutes = 22 * 60;
    assert.equal(getNpcScheduleStatus(st, 'supply').onDuty, false);
    const nightFail = deliverNpcQuestSupply(st, () => ({ ok: true }), () => {});
    assert.equal(nightFail.ok, false, 'Nighttime NPC schedule must block supply delivery');

    // Daytime delivery succeeds and persists completed state across JSON round-trip
    pz.clockMinutes = 10 * 60;
    let rewarded = false;
    const dayOk = deliverNpcQuestSupply(st, () => ({ ok: true }), () => { rewarded = true; });
    assert.equal(dayOk.ok, true);
    assert.equal(rewarded, true);
    const reloaded = JSON.parse(JSON.stringify(st));
    assert.equal(reloaded.pz.npcQuest.completed, true);
    assert.equal(reloaded.pz.npcQuest.step, 3);
  });

  it('Round 5 (3): power/water outages degrade lighting, food spoilage, and water access, and can be repaired with battery/scrap', () => {
    const st = {
      player: { x: 60, z: 377 },
      bag: [{ id: 'f1', type: 'food', qty: 1, dur: 100 }],
      containers: [],
      logs: [],
      options: { difficulty: 'standard' },
    };
    const pz = ensurePzState(st);
    pz.clockMinutes = 22 * 60;
    pz.flashlightOn = false;

    const normalNight = getNightGameplayMods(st);
    // Deplete generator fuel & water reserve over 4 days -> auto triggers both outages
    const daily = consumeSafehouseDaily(st, 4);
    assert.equal(daily.powerOutage, true, 'Depleted generator fuel must trigger power outage');
    assert.equal(daily.waterOutage, true, 'Depleted water reserve must trigger water outage');

    const outageNight = getNightGameplayMods(st);
    assert.ok(outageNight.playerRangeMult < normalNight.playerRangeMult, 'Power outage must further degrade dark-night lighting/range');
    assert.equal(canUseSafehouseWater(st).ok, false, 'Water outage must block safehouse water usage');

    // Power outage accelerates food spoilage (50/day -> 2 days spoils completely)
    advanceDailyTimePressure(st, 2);
    assert.equal(getConsumableEffectiveness(st.bag[0]).usable, false, 'Power outage must accelerate food spoilage to 2 days');

    // Repair power (battery+scrap) & water (scrap)
    const pRep = repairUtilityOutage(st, 'power', (costs) => {
      assert.ok(costs.some(c => c.type === 'battery') && costs.some(c => c.type === 'scrap'));
      return { ok: true };
    });
    assert.equal(pRep.ok, true);
    assert.equal(pz.safehouse.powerOutage, false);

    const wRep = repairUtilityOutage(st, 'water', (costs) => {
      assert.ok(costs.some(c => c.type === 'scrap' && c.qty === 2));
      return { ok: true };
    });
    assert.equal(wRep.ok, true);
    assert.equal(canUseSafehouseWater(st).ok, true);
  });

  it('Round 6 (1): campus hordes migrate across zones over days and season/weather affects night temp, hunger, and zombie speed', () => {
    const st = {
      player: { x: 60, z: 377, food: 80, water: 80 },
      logs: [],
      options: { difficulty: 'standard' },
    };
    const pz = ensurePzState(st);
    pz.dayNumber = 7;
    pz.clockMinutes = 22 * 60;
    pz.weather = 'clear';
    const earlyAut = getSeasonWeatherMods(st);

    pz.dayNumber = 15; // late autumn
    const lateAut = getSeasonWeatherMods(st);
    assert.ok(lateAut.effectiveTemp < earlyAut.effectiveTemp, 'Late autumn nights must be colder than early autumn');
    assert.ok(lateAut.hungerMult > earlyAut.hungerMult, 'Colder season must increase player hunger demand');
    assert.ok(lateAut.zombieSpeedMult < earlyAut.zombieSpeedMult, 'Colder season must slightly slow zombies');

    pz.zombies = [
      { id: 'z1', x: 60, z: 377, homeX: 60, homeZ: 377, hp: 50, state: 'idle' },
    ];
    pz.dayNumber = 9; // target zone index 1: dining_plaza (-135, 432)
    const mig = migrateCampusHordes(st, 1);
    assert.equal(mig.ok, true);
    assert.equal(mig.zoneId, 'dining_plaza');
    assert.ok(pz.zombies[0].homeX < 60, 'Idle zombie homeX must slowly drift toward migration zone');
    assert.equal(pz.worldMigration.lastMigratedDay, 9);
  });

  it('Round 6 (2): faction reputation rises on quest completion, drops on hostility, and alters trade price/service availability', () => {
    const st = {
      player: { x: 60, z: 377 },
      logs: [],
      options: { difficulty: 'standard' },
    };
    const pz = ensurePzState(st);
    pz.clockMinutes = 12 * 60;
    assert.equal(getFactionTradeModifiers(st, 'camp').priceMult, 1.0);
    assert.equal(getFactionTradeModifiers(st, 'camp').serviceAvailable, true);

    // Completing Lin Che quest chain raises camp rep by +20 -> friendly discount (0.85x)
    advanceNpcQuestScavenge(st, 3);
    deliverNpcQuestSupply(st, () => ({ ok: true }), () => {});
    const friendly = getFactionTradeModifiers(st, 'camp');
    assert.equal(friendly.rep, 20);
    assert.equal(friendly.tier, '友善');
    assert.equal(friendly.priceMult, 0.85);

    // Hostile actions drop camp rep below -20 -> service refused
    adjustFactionReputation(st, 'camp', -45, '敌对交火');
    const hostile = getFactionTradeModifiers(st, 'camp');
    assert.equal(hostile.rep, -25);
    assert.equal(hostile.tier, '敌对');
    assert.equal(hostile.serviceAvailable, false);
    assert.ok(hostile.priceMult > 1.0);
  });

  it('Round 6 (3): save migration backfills Round 3-6 nested fields for legacy v3 saves without changing version or overwriting progress', () => {
    // Legacy v3 save missing safehouse, outage flags, npcQuest, factionRep, and worldMigration
    const legacySave = {
      version: 3,
      player: { x: 61, z: 375, health: 80, stamina: 90 },
      pz: {
        version: 3,
        dayNumber: 11,
        clockMinutes: 600,
        parts: {
          head: { hp: 100, wound: 'none', bandaged: false, splinted: false, disinfected: true, dirtyBandage: false, infection: 0 },
          torso: { hp: 100, wound: 'none', bandaged: false, splinted: false, disinfected: true, dirtyBandage: false, infection: 0 },
          leftArm: { hp: 85, wound: 'scratch', bandaged: true, splinted: false, disinfected: true, dirtyBandage: false, infection: 0 },
          rightArm: { hp: 100, wound: 'none', bandaged: false, splinted: false, disinfected: true, dirtyBandage: false, infection: 0 },
          leftLeg: { hp: 100, wound: 'none', bandaged: false, splinted: false, disinfected: true, dirtyBandage: false, infection: 0 },
          rightLeg: { hp: 100, wound: 'none', bandaged: false, splinted: false, disinfected: true, dirtyBandage: false, infection: 0 },
        },
        safehouse: { waterReserve: 35 }, // partial nested object from older patch
      },
    };

    const pz = ensurePzState(legacySave);
    assert.equal(legacySave.version, 3, 'Save version must remain 3');
    assert.equal(pz.version, 3, 'pz version must remain 3');
    assert.equal(pz.dayNumber, 11, 'Existing dayNumber must be preserved');
    assert.equal(pz.safehouse.waterReserve, 35, 'Existing partial safehouse.waterReserve must not be overwritten');
    assert.equal(pz.safehouse.generatorFuel, 60, 'Missing safehouse.generatorFuel must be backfilled');
    assert.equal(pz.safehouse.powerOutage, false, 'Missing safehouse.powerOutage must be backfilled');
    assert.equal(pz.safehouse.waterOutage, false, 'Missing safehouse.waterOutage must be backfilled');
    assert.equal(pz.npcQuest.step, 1, 'Missing npcQuest must be backfilled');
    assert.equal(pz.factionRep.camp, 0, 'Missing factionRep must be backfilled');
    assert.equal(pz.worldMigration.zoneId, 'south_dorm', 'Missing worldMigration must be backfilled');

    // Persistence round-trip check
    const persisted = JSON.parse(JSON.stringify(legacySave));
    assert.equal(persisted.pz.safehouse.waterReserve, 35);
    assert.equal(persisted.pz.npcQuest.npcName, '林澈');
    assert.equal(persisted.pz.worldMigration.zoneId, 'south_dorm');
  });
});
