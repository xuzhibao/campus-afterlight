import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MapLoader} from '../src/ember/core/map-loader.js';
import {CommandQueue} from '../src/ember/core/command-queue.js';
import {SimEngine,FIXED_DT} from '../src/ember/core/sim-engine.js';

const read=path=>JSON.parse(readFileSync(new URL('../public/'+path,import.meta.url)));
const dir='ember-campus/data/';
const config=read(dir+'maps/r277_south.json'), factions=read(dir+'factions.json'), events=read(dir+'events.json');
const manifest=read(config.source.manifest), buildings=read(config.source.buildings);
const point=u=>({x:u.x,z:u.z});

// The guards start at full health. The rival patrol, real fire and either
// normal movement or an actual convoy provide the wound and the arrival.
function admit(seat='freeband',captureDistrict=false) {
  const map=MapLoader.load(config,manifest,buildings,{playerFactionId:seat,factions,events});
  const sim=new SimEngine({map,seed:1,localRival:true});
  assert.ok(sim.queue instanceof CommandQueue);
  const guard=seat+'-vanguard', truck=seat+'-logistics';
  const depot=map.powerGraph.nodes.find(n=>n.home && n.factionId===seat);
  const radio=Object.values(map.zones).find(z=>z.node);
  const frame=()=>sim.snapshot(seat);
  const unit=()=>frame().entities.units[guard];
  const side=()=>frame().factions[seat];
  let seq=0;
  const send=(type,payload,actorId=seat+'-hero')=>{
    assert.ok(sim.queue.enqueue({seq:++seq,tick:frame().meta.tick+1,factionId:seat,actorId,type,payload}).ok);
  };
  const order=(id,order,extra)=>send('UNIT_ORDER',{unitIds:[id],order,...extra},id);
  function step(count=1) {
    for(let i=0;i<count;i++) {
      const {results}=sim.step(FIXED_DT);
      for (const result of results) if (result.factionId===seat) assert.ok(result.ok,result.message);
    }
  }
  assert.equal(unit().hp,unit().maxHp);
  step(200);
  assert.equal(side().care.depotId,depot.id);
  assert.equal(side().care.unitId,null);
  order(guard,'capture',{targetId:radio.id});
  step(700);
  const wounded=unit();
  assert.ok(wounded.hp>0 && wounded.hp<wounded.maxHp);
  assert.equal(wounded.shield,0);
  assert.ok(Math.hypot(wounded.x-depot.x,wounded.z-depot.z)>60);
  if (captureDistrict) order(seat+'-engineer','capture',{targetId:'distribution'});
  if (seat==='freeband') {
    order(truck,'capture',{targetId:radio.id});
    step(400);
    assert.equal(unit().escortWith,truck);
    assert.equal(unit().hp,wounded.hp);
    step(290);
    assert.equal(frame().entities.units[truck].transport.lastEscort.tick,frame().meta.tick);
  } else {
    order(guard,'retreat');
    step(459);
  }
  const patient=unit();
  assert.equal(patient.hp,wounded.hp);
  assert.equal(patient.escortWith,undefined);
  assert.ok(Math.hypot(patient.x-depot.x,patient.z-depot.z)<=2.5+1e-10);
  assert.equal(side().care.unitId,guard);
  assert.equal(side().care.depotId,depot.id);
  assert.equal(side().care.progress,0);
  assert.equal(side().care.used,0);
  return {sim,guard,truck,depot,radio,frame,unit,side,send,order,step,patient,arrival:frame().meta.tick};
}

test('A convoy hands over a real casualty: no free arrival heal, 100 live ticks per portion, bounded final pulse',()=>{
  const {sim,guard,depot,frame,unit,side,send,step,patient,arrival}=admit();
  const {careTicks,hpPerCare}=frame().beacon.policy.lifeSupport;
  const before=side().resources;
  assert.equal(patient.shield,patient.issuedShield);
  step(careTicks-1);
  assert.equal(side().care.progress,.99);
  assert.equal(unit().hp,patient.hp);
  send('SET_PAUSED',{paused:true});
  step();
  const paused=sim.snapshot();
  step(60);
  assert.deepEqual(sim.snapshot(),paused);
  send('SET_PAUSED',{paused:false});
  step();
  assert.equal(side().care.used,1);
  assert.deepEqual(side().care.lastCare,{unitId:guard,depotId:depot.id,tick:arrival+careTicks,
    beforeHp:patient.hp,afterHp:patient.hp+hpPerCare,hpGained:hpPerCare});
  assert.equal(unit().shield,patient.shield);
  assert.deepEqual(point(unit()),point(patient));
  assert.equal(sim.snapshot('ironhearth').factions.freeband,undefined);
  const portions=Math.ceil((patient.maxHp-patient.hp)/hpPerCare);
  step((portions-1)*careTicks);
  assert.equal(unit().hp,patient.maxHp);
  assert.equal(side().care.used,portions);
  assert.ok(side().care.lastCare.hpGained>0 && side().care.lastCare.hpGained<hpPerCare);
  assert.equal(side().care.unitId,null);
  assert.equal(side().care.depotId,depot.id);
  step(300);
  assert.equal(side().care.used,portions);
  assert.deepEqual(side().resources,before);
  assert.equal(before.rationsCap,12);
  assert.equal(before.rationsUsed,4);
});

test('Life support at 20 and below 20 issues five and three portions in 500 ticks without losing the fractional pulse',()=>{
  for(const lifeSupport of [20,10]) {
    const {side,send,step,patient,unit,arrival}=admit('ironhearth');
    send('ALLOCATE_BEACON',{lifeSupport,overdrive:60-lifeSupport,beacon:40});
    const first=lifeSupport===20 ? 100 : 167;
    step(first-1);
    assert.equal(side().care.rate,lifeSupport===20 ? 1 : .6);
    assert.equal(side().care.used,0);
    assert.equal(unit().hp,patient.hp);
    step();
    assert.equal(side().care.lastCare.tick,arrival+first);
    step(500-first);
    const used=lifeSupport===20 ? 5 : 3;
    assert.equal(side().care.used,used);
    assert.equal(side().care.lastCare.tick,arrival+500);
    assert.equal(unit().hp,patient.hp+10*used);
    assert.equal(side().care.progress,0);
    assert.equal(side().resources.scrap,180);
    assert.equal(side().resources.rationsCap,12);
  }
});

test('A follow order at the station and an outbound move both outrank treatment',()=>{
  const {side,guard,truck,unit,order,step,patient,radio}=admit();
  step(99);
  order(guard,'follow',{targetId:truck});
  step(125);
  assert.equal(unit().orders[0].order,'follow');
  assert.deepEqual(point(unit()),point(patient));
  assert.equal(side().care.unitId,null);
  assert.equal(side().care.used,0);
  order(guard,'move',{targetPos:point(radio)});
  step(20);
  assert.equal(unit().orders[0].order,'move');
  assert.notDeepEqual(point(unit()),point(patient));
  assert.equal(unit().hp,patient.hp);
  assert.equal(side().care.used,0);
});

test('Losing the home station on the last treatment step voids the issue; a captured power root is no hospital',()=>{
  const {side,depot,frame,send,unit,step,patient}=admit('freeband',true);
  assert.equal(frame().map.zones.distribution.ownerFactionId,'freeband');
  step(99);
  send('DEMOLISH_STRUCTURE',{structureId:depot.structureId});
  step(220);
  assert.equal(frame().entities.structures[depot.structureId],undefined);
  assert.ok(frame().map.powerGraph.nodes.some(n=>n.zoneId && n.connected && n.root));
  assert.equal(side().care.used,0);
  assert.equal(side().care.unitId,null);
  assert.equal(side().care.depotId,null);
  assert.equal(side().care.progress,0);
  assert.equal(unit().hp,patient.hp);
});
