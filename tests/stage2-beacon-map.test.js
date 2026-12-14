import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MapLoader} from '../src/ember/core/map-loader.js';
import {SimEngine,FIXED_DT} from '../src/ember/core/sim-engine.js';
import {BLUEPRINTS} from '../src/ember/core/blueprint-system.js';
import {CommandQueue} from '../src/ember/core/command-queue.js';

const read = path => JSON.parse(readFileSync(new URL('../public/'+path,import.meta.url)));
const config = read('ember-campus/data/maps/r277_south.json');
const world = read(config.source.manifest), buildings = read(config.source.buildings);
const factions = read('ember-campus/data/factions.json'), events = read('ember-campus/data/events.json');
const load = (data,playerFactionId='ironhearth') =>
  MapLoader.load(data,world,buildings,{playerFactionId,factions,events});

test('both seats receive the same frozen scenario policy; a command changes only the requested allocation, never the tuning',()=>{
  for (const seat of Object.keys(factions.factions)) {
    const map=load(config,seat), {policy}=map.beacon;
    assert.deepEqual(map.beacon.alloc,{lifeSupport:40,overdrive:30,beacon:30});
    assert.equal(map.beacon.totalCompute,100);
    assert.equal(map.beacon.ownerFactionId,seat);
    assert.deepEqual(policy.lifeSupport,{lowBelow:20,lowRate:.6,careTicks:100,hpPerCare:10,careRange:2.5});
    assert.deepEqual(policy.overdrive,{highAbove:60,bonusPower:20,buildRate:1.2,turretRate:1.1,turretShield:10});
    assert.equal(policy.beacon.highAbove,40);
    assert.ok(Object.isFrozen(policy.lifeSupport) && Object.isFrozen(policy.overdrive));
    assert.deepEqual(map.nav.grid,world.navigation.cells);
    assert.equal(map.units[seat+'-logistics'].transport.maxRations,14);
    const sim=new SimEngine({map,seed:2042,localRival:true});
    assert.ok(sim.queue instanceof CommandQueue);
    const command={seq:1,tick:1,type:'ALLOCATE_BEACON',factionId:seat,actorId:map.factions[seat].heroEntityId,
      payload:{lifeSupport:20,overdrive:60,beacon:20}};
    assert.ok(sim.queue.enqueue(command).ok);
    assert.ok(sim.step(FIXED_DT).results[0].ok);
    const current=sim.snapshot(seat);
    assert.deepEqual(current.beacon.alloc,command.payload);
    assert.deepEqual(current.beacon.policy,policy);
    assert.equal(current.beacon.cooldownTicks,600);
    assert.deepEqual(map.beacon.alloc,config.mvp.beacon.alloc);
  }
});

test('the field tuning is data, while v3 thresholds and the opening 100-point ledger cannot drift',()=>{
  const tune=structuredClone(config);
  tune.mvp.beacon.policy.lifeSupport.careTicks=120;
  tune.mvp.beacon.policy.overdrive.bonusPower=15;
  tune.mvp.beacon.policy.overdrive.buildRate=1.25;
  const loaded=load(tune);
  tune.mvp.beacon.policy.overdrive.bonusPower=40;
  assert.equal(loaded.beacon.policy.lifeSupport.careTicks,120);
  assert.equal(loaded.beacon.policy.overdrive.bonusPower,15);
  assert.equal(loaded.beacon.policy.overdrive.buildRate,1.25);
  for(const edit of [
    b=>b.operator='other',b=>b.totalCompute=150,b=>b.cooldownTicks=1,b=>b.decayProgress=-1,
    b=>b.alloc.lifeSupport=50,b=>b.alloc={lifeSupport:25,overdrive:45,beacon:30},
    b=>b.alloc={lifeSupport:-10,overdrive:70,beacon:40},b=>b.alloc.extra=10,
    b=>delete b.policy,b=>b.policy.lifeSupport.lowBelow=30,b=>b.policy.lifeSupport.lowRate=.4,
    b=>b.policy.lifeSupport.careTicks=1.5,b=>b.policy.lifeSupport.hpPerCare=0,b=>b.policy.lifeSupport.careRange=NaN,
    b=>b.policy.overdrive.highAbove=50,b=>b.policy.overdrive.bonusPower=-20,
    b=>delete b.policy.overdrive.buildRate,b=>b.policy.overdrive.buildRate=1,
    b=>b.policy.overdrive.buildRate=Infinity,b=>b.policy.overdrive.buildRate='1.2',
    b=>b.policy.overdrive.turretRate=Infinity,b=>b.policy.overdrive.turretShield='10',
    b=>b.policy.beacon.highAbove=50
  ]) {
    const next=structuredClone(config);
    edit(next.mvp.beacon);
    assert.throws(()=>load(next),/地图登记不符/);
  }
});

test('the worksite recipe does not retime field refits or corridor clearance',()=>{
  assert.ok(Object.isFrozen(BLUEPRINTS));
  assert.equal(BLUEPRINTS.buildTicks,60);
  assert.equal(BLUEPRINTS.retrofitTicks,80);
  assert.equal(load(config).barriers['courtyard-blockade'].clearTicks,60);
});
