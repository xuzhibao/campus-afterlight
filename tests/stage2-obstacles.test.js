import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {SimEngine,FIXED_DT} from '../src/ember/core/sim-engine.js';
import {CommandQueue} from '../src/ember/core/command-queue.js';
import {MapLoader} from '../src/ember/core/map-loader.js';
import {previewBuild} from '../src/ember/core/blueprint-system.js';
import {worldFromPixel,tiledLineClear,tiledFootFree} from '../src/ember/tiled-campus.js';

const json=path=>JSON.parse(readFileSync(new URL('../public/'+path,import.meta.url)));
const data='ember-campus/data/',config=json(data+'maps/r277_south.json');
const world=json(config.source.manifest),buildings=json(config.source.buildings);
const factions=json(data+'factions.json'),events=json(data+'events.json');
const [iron,band]=Object.keys(factions.factions);
const block=config.mvp.barriers[0].id;
const engineer=id=>id+'-engineer';
const xy=({x,z})=>[x,z];
const point=(px,py)=>{const [x,z]=worldFromPixel(px,py);return {x,z};};
const north=point(1072,1200),south=point(1072,1264),wall=point(1104,1232);

function field(side,setup=config) {
  const map=MapLoader.load(setup,world,buildings,{factions,events,playerFactionId:side});
  const sim=new SimEngine({map,seed:2042});
  assert.ok(sim.queue instanceof CommandQueue);
  const view=(id=side)=>sim.snapshot(id),worker=(id=side)=>view(id).entities.units[engineer(id)];
  const ledger=(id=side)=>view(id).factions[id].resources;
  const seq={[iron]:0,[band]:0};
  function send(type,payload,factionId=side,actorId=engineer(factionId)) {
    const cmd={type,payload,actorId,factionId,tick:view().meta.tick+1,seq:++seq[factionId]};
    const ack=sim.queue.enqueue(cmd);
    assert.ok(ack.ok,JSON.stringify(ack));
  }
  const move=(targetPos,id=side)=>send('UNIT_ORDER',{unitIds:[engineer(id)],order:'move',targetPos},id);
  const clear=(id=side,actorId=engineer(id))=>send('DEMOLISH_STRUCTURE',{structureId:block},id,actorId);
  function step(n=1) {
    let result;
    for(let i=0;i<n;i++) result=sim.step(FIXED_DT);
    return result;
  }
  function station(target,id=side) {
    move(target,id);
    assert.ok(step().results[0].ok);
    step(650);
    assert.deepEqual(xy(worker(id)),xy(target));
    assert.deepEqual(worker(id).orders,[]);
  }
  return {map,sim,view,ledger,worker,move,clear,send,step,station};
}

for(const side of [iron,band]) {
  test(side+': physical west detour, 59/60 work, pause, one salvage, then straight crossing beside a permanent wall',()=>{
    const {map,sim,view,ledger,worker,move,clear,send,step,station}=field(side);
    const obstacle=map.barriers[block];
    assert.deepEqual(view().map.barriers,{});
    clear();
    assert.equal(step().results[0].code,'NO_TARGET');
    station(north);
    const observed=view();
    assert.equal(observed.map.barriers[block].lastSeenTick,observed.meta.tick);
    assert.equal(observed.factions[side].fogGrid[38*88+33],2);
    assert.equal(previewBuild(observed,side,'relay',obstacle,map.nav).code,'BLOCKED');
    move(obstacle);
    move(wall);
    assert.deepEqual(step().results.map(r=>r.code),['UNREACHABLE','UNREACHABLE']);
    move(south);
    assert.ok(step().results[0].ok);
    const path=worker().path;
    assert.ok(path.length>1);
    assert.ok(path.some(([x])=>x<north.x));
    assert.deepEqual(path.at(-1),xy(south));
    step(130);
    assert.deepEqual(xy(worker()),xy(south));
    clear(side,side+'-hero');
    assert.equal(step().results[0].code,'NOT_ENGINEER');
    clear();
    const [accepted]=step().results;
    assert.ok(accepted.ok);
    assert.equal(accepted.refund,undefined);
    assert.equal(accepted.engineerId,engineer(side));
    assert.equal(accepted.barrierId,block);
    assert.equal(accepted.remainingTicks,60);
    assert.equal(worker().clearance.remainingTicks,59);
    clear();
    assert.equal(step().results[0].code,'IN_PROGRESS');
    step(57);
    assert.equal(worker().clearance.remainingTicks,1);
    assert.equal(ledger().scrap,180);
    assert.ok(view().map.barriers[block]);
    send('SET_PAUSED',{paused:true});
    step();
    const held=sim.snapshot();
    step(60);
    assert.deepEqual(sim.snapshot(),held);
    send('SET_PAUSED',{paused:false});
    const {tick}=step();
    assert.equal(worker().clearance,undefined);
    assert.deepEqual(worker().lastClearance,{tick,barrierId:block,scrap:12});
    assert.equal(view().map.barriers[block],undefined);
    assert.equal(sim.snapshot().map.barriers[block],undefined);
    assert.equal(ledger().scrap,192);
    clear();
    move(wall);
    move(north);
    assert.deepEqual(step().results.map(r=>r.code??r.ok),['NO_TARGET','UNREACHABLE',true]);
    assert.deepEqual(worker().path,[xy(north)]);
    let crossed=false;
    for(let i=0;i<60;i++) {
      step();
      if(Math.abs(worker().z-obstacle.z)<1) crossed=true;
      assert.ok(tiledFootFree(map.nav,...xy(worker())));
    }
    assert.ok(crossed);
    assert.deepEqual(xy(worker()),xy(north));
    assert.equal(ledger().scrap,192);
    assert.deepEqual(map.nav.grid,world.navigation.cells);
    assert.equal(tiledFootFree(map.nav,...xy(wall)),false);
  });

  test(side+': approach time never counts, reassignment releases the route and a last-tick recall prevents settlement',()=>{
    const {map,view,ledger,worker,station,move,clear,send,step}=field(side);
    const apron=map.zones['teaching-corridor'];
    station(apron);
    assert.equal(view().map.barriers[block].lastSeenTick,view().meta.tick);
    clear();
    assert.ok(step().results[0].ok);
    assert.ok(worker().clearance.approaching);
    step(6);
    assert.equal(worker().clearance.remainingTicks,60);
    move(apron);
    assert.ok(step().results[0].ok);
    assert.equal(worker().clearance,undefined);
    step(20);
    assert.deepEqual(xy(worker()),xy(apron));
    clear();
    assert.ok(step().results[0].ok);
    for(let i=0;i<120 && worker().clearance.approaching;i++) {
      assert.equal(worker().clearance.remainingTicks,60);
      step();
    }
    assert.equal(worker().clearance.approaching,false);
    assert.equal(worker().clearance.remainingTicks,60);
    step(59);
    assert.equal(worker().clearance.remainingTicks,1);
    const hero=side+'-hero';
    send('HERO_CONTROL',{moveVec:{x:0,z:0}},side,hero);
    send('SQUAD_QUICK_ORDER',{order:'retreat_safe'},side,hero);
    assert.ok(step().results.every(r=>r.ok));
    assert.equal(worker().clearance,undefined);
    assert.equal(worker().orders[0].order,'retreat');
    clear();
    assert.equal(step().results[0].code,'ENGINEER_BUSY');
    step(100);
    assert.ok(view().map.barriers[block]);
    assert.equal(ledger().scrap,180);
  });
}

test('two seats on opposite sides see the near face but not each other; stable simultaneous finish opens sight, pays once',()=>{
  function race(reverse) {
    const setup=structuredClone(config);
    if (reverse) setup.mvp.spawns.reverse();
    const {map,sim,view,worker,ledger,move,clear,step}=field(iron,setup);
    move(south,iron);move(north,band);
    assert.ok(step().results.every(r=>r.ok));
    step(650);
    for(const [seat,other] of [[iron,band],[band,iron]]) {
      assert.equal(view(seat).entities.units[engineer(other)],undefined);
      assert.equal(view(seat).map.barriers[block].lastSeenTick,view(seat).meta.tick);
    }
    for(const id of (reverse?[band,iron]:[iron,band])) clear(id);
    assert.ok(step().results.every(r=>r.ok));
    step(58);
    assert.equal(worker(iron).clearance.remainingTicks,1);
    assert.equal(worker(band).clearance.remainingTicks,1);
    assert.equal(ledger(iron).scrap+ledger(band).scrap,360);
    step();
    const winner=[];
    for(const [seat,other] of [[iron,band],[band,iron]]) {
      assert.equal(worker(seat).clearance,undefined);
      if(worker(seat).lastClearance) winner.push(seat);
      const seen=view(seat).entities.units[engineer(other)];
      assert.ok(seen.hp>0);
      assert.equal(seen.lastClearance,undefined);
      assert.equal(seen.clearance,undefined);
      assert.equal(view(seat).map.barriers[block],undefined);
    }
    assert.equal(winner.length,1);
    assert.equal(ledger(iron).scrap+ledger(band).scrap,372);
    assert.deepEqual(sim.snapshot().map.barriers,{});
    assert.ok(tiledLineClear(map.nav,xy(north),xy(south)));
    return winner;
  }
  assert.deepEqual(race(false),race(true));
});

test('a hidden clearance does not update a shrouded sighting or provide a blind route/build/demolition oracle',()=>{
  function trial(removed) {
    const {map,view,worker,move,station,clear,send,step}=field(iron);
    const obstacle=map.barriers[block];
    const blind=previewBuild(view(),iron,'relay',obstacle,map.nav);
    send('BUILD_BLUEPRINT',{blueprintId:'relay',rotation:0,pos:obstacle});
    assert.equal(step().results[0].code,blind.code);
    station(south);
    station(map.units[engineer(iron)]);
    station(north,band);
    const before=view().map.barriers[block];
    assert.ok(before.lastSeenTick<view().meta.tick);
    assert.equal(view().factions[iron].barrierMemory,undefined);
    if (removed) clear(band);
    step(60);
    const after=view();
    assert.deepEqual(after.map.barriers[block],before);
    assert.equal(after.factions[iron].fogGrid[38*88+33],1);
    assert.equal(after.entities.units[engineer(band)],undefined);
    clear();
    move(obstacle);
    send('BUILD_BLUEPRINT',{blueprintId:'relay',rotation:0,pos:obstacle});
    const probes=step().results;
    assert.deepEqual(probes.map(r=>r.code),['NO_TARGET','UNREACHABLE','BLOCKED']);
    assert.deepEqual(worker().path,[]);
    station(south);
    assert.equal(Boolean(view().map.barriers[block]),!removed);
    return {after,probes};
  }
  assert.deepEqual(trial(false),trial(true));
});

test('opening the lane reconnects the actual grid on the completion tick; blueprint work and surveying share one crew',()=>{
  const scenario=structuredClone(config);
  const owned=scenario.mvp.powerNodes.filter(n=>n.factionId===iron);
  const generator=owned.find(n=>n.root), relay=owned.find(n=>!n.root);
  generator.pixel=[1072,1200];
  relay.pixel=[1072,1264];
  const {map,view,station,worker,clear,send,step,ledger}=field(iron,scenario);
  station(south);
  const line=()=>view().map.powerGraph.edges.find(e=>e.from===generator.id && e.to===relay.id);
  const modify=(moduleId='chain')=>send('MODIFY_BLUEPRINT_SLOT',{blueprintId:'relay',slot:'delivery',moduleId,
    targetStructureId:relay.id});
  assert.equal(line(),undefined);
  assert.equal(view().entities.structures[relay.id].powered,false);
  assert.equal(ledger().powerUsed,0);
  modify();
  clear();
  assert.deepEqual(step().results.map(r=>r.code??r.ok),[true,'ENGINEER_BUSY']);
  assert.equal(worker().clearance,undefined);
  step(79);
  clear();
  modify('direct');
  assert.deepEqual(step().results.map(r=>r.code??r.ok),[true,'NO_ENGINEER']);
  step(58);
  assert.equal(line(),undefined);
  assert.equal(ledger().powerUsed,0);
  const before=ledger().scrap;
  step();
  assert.ok(line());
  assert.equal(view().entities.structures[relay.id].powered,true);
  assert.equal(ledger().powerUsed,10);
  assert.equal(ledger().scrap-before,12);
  const site=map.barriers[block];
  const quote=previewBuild(view(),iron,'relay',site,map.nav);
  assert.ok(quote.ok,quote.message);
  send('BUILD_BLUEPRINT',{blueprintId:'relay',rotation:0,pos:site});
  const [built]=step().results;
  assert.ok(built.ok);
  assert.deepEqual(built.spent,quote.cost);
  send('DEMOLISH_STRUCTURE',{structureId:built.structureId},iron,iron+'-hero');
  const [removed]=step().results;
  assert.equal(removed.refund,quote.cost.scrap*.75);
  assert.equal(ledger().scrap,before+12-quote.cost.scrap*.25);
});

test('unscouted barrier and fringe reveal no obstruction via a blueprint quote; the surveyed wall stays blocked',()=>{
  for(const seat of [iron,band]) {
    const {map,view,ledger,send,step}=field(seat);
    for(const [px,code] of [[1072,'NO_SIGHT'],[1055,'NO_SIGHT'],[1040,'NO_SIGHT'],[1089,'BLOCKED'],[1104,'BLOCKED']]) {
      const pos=point(px,1232);
      const quote=previewBuild(view(),seat,'relay',pos,map.nav);
      send('BUILD_BLUEPRINT',{blueprintId:'relay',pos,rotation:0});
      const receipt=step().results[0];
      assert.equal(receipt.code,code);
      assert.equal(receipt.message,quote.message);
      assert.equal(receipt.code,quote.code);
      assert.deepEqual(view().map.barriers,{});
      assert.equal(ledger().scrap,180);
    }
  }
});
