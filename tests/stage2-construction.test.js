import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MapLoader} from '../src/ember/core/map-loader.js';
import {CommandQueue} from '../src/ember/core/command-queue.js';
import {SimEngine,FIXED_DT} from '../src/ember/core/sim-engine.js';
import * as plans from '../src/ember/core/blueprint-system.js';
import {sightRadius} from '../src/ember/core/fog-of-war.js';
import {worldFromPixel} from '../src/ember/tiled-campus.js';

const read=p=>JSON.parse(readFileSync(new URL('../public/'+p,import.meta.url)));
const config=read('ember-campus/data/maps/r277_south.json');
const world=read(config.source.manifest),buildings=read(config.source.buildings);
const factions=read('ember-campus/data/factions.json'),events=read('ember-campus/data/events.json');
const iron='ironhearth',band='freeband';
const pos=(px,py)=>{const [x,z]=worldFromPixel(px,py);return {x,z};};
const pads={
  [iron]:[[1488,1520],[1488,1536],[1488,1552],[1504,1552],[1504,1520]],
  [band]:[[1184,912],[1184,928],[1184,944],[1216,944],[1216,912]]
};
const high={lifeSupport:20,overdrive:70,beacon:10};

function deploy(id=iron,setup=config,localRival=false) {
  const map=MapLoader.load(setup,world,buildings,{factions,events,playerFactionId:id});
  const sim=new SimEngine({map,seed:2042,localRival});
  assert.ok(sim.queue instanceof CommandQueue);
  let tick=0;
  const serial={[iron]:0,[band]:0};
  const view=(side=id)=>sim.snapshot(side);
  const worker=id+'-engineer', enemy=id===iron?band:iron;
  const at=key=>view().entities.structures[key];
  const ledger=()=>view().factions[id].resources;
  const pad=n=>pos(...pads[id][n]);
  function send(type,payload,side=id,actorId=side+'-hero') {
    const cmd={seq:++serial[side],tick:tick+1,actorId,factionId:side,type,payload};
    assert.ok(sim.queue.enqueue(cmd).ok);
    return cmd;
  }
  function step(count=1){
    let frame;
    for(let i=0;i<count;i++){frame=sim.step(FIXED_DT);tick=frame.tick;}
    return frame?.results;
  }
  const build=(n=0,blueprintId='turret',engineerId=worker)=>send('BUILD_BLUEPRINT',
    {blueprintId,pos:typeof n==='number'?pad(n):n,rotation:0,engineerId});
  function ready(n,expected=60) {
    build(n);
    const [placed]=step();
    assert.ok(placed.ok,placed.message);
    assert.equal(at(placed.structureId).construction.remainingTicks,expected-1);
    step(expected-1);
    assert.ok(at(placed.structureId).powered);
    return placed.structureId;
  }
  return {map,sim,view,at,ledger,send,step,build,ready,worker,enemy,pad};
}

for(const id of [iron,band]) {
  test(id+': one surveyed site commissions in 60, 100 or 50 steps; the footprint pays once and draws only on handover',()=>{
    for (const [prebuilt,industrial,n,rate] of [[0,false,60,1],[3,false,100,.6],[3,true,50,1.2]]) {
      const {map,view,at,ledger,send,step,build,ready,worker,pad}=deploy(id,config,true);
      for(let i=0;i<prebuilt;i++) ready(i);
      if (industrial) {
        send('ALLOCATE_BEACON',high);
        assert.ok(step()[0].ok);
      }
      const prior=ledger();
      const quote=plans.previewBuild(view(),id,'turret',pad(3),map.nav);
      assert.equal(quote.rate,rate);
      assert.equal(quote.remainingTicks,n);
      build(3);
      const [result]=step();
      assert.ok(result.ok,result.message);
      const key=result.structureId;
      assert.equal(result.engineerId,worker);
      assert.equal(ledger().scrap,prior.scrap-40);
      assert.equal(ledger().powerUsed,prior.powerUsed);
      assert.equal(plans.engineerAssignment(view(),worker).id,key);
      step(n-2);
      const site=at(key);
      assert.equal(site.construction.remainingTicks,1);
      assert.equal(site.construction.totalTicks,60);
      assert.equal(site.construction.rate,rate);
      assert.equal(site.powered,false);
      assert.equal(site.shield,undefined);
      assert.equal(sightRadius(site,true),0);
      assert.ok(!view().map.powerGraph.nodes.some(node=>node.structureId===key));
      assert.equal(ledger().powerUsed,prior.powerUsed);
      step();
      assert.equal(at(key).construction,undefined);
      assert.equal(plans.engineerAssignment(view(),worker),undefined);
      assert.equal(at(key).powered,true);
      assert.equal(at(key).shield??0,(id===iron?25:0)+(industrial?10:0));
      assert.equal(ledger().powerUsed,prior.powerUsed+25);
      assert.equal(ledger().scrap,prior.scrap-40);
      assert.deepEqual(map.nav.grid,world.navigation.cells);
      if (industrial) {
        build(4,'relay');
        const [{structureId:relay}]=step();
        assert.equal(at(relay).construction.rate,.72);
        assert.equal(at(relay).construction.remainingTicks,83);
        step(82);
        assert.equal(at(relay).construction.remainingTicks,1);
        step();
        assert.equal(at(relay).powered,true);
        assert.equal(ledger().powerUsed,120);
        assert.equal(ledger().scrap,0);
      }
    }
  });

  test(id+': only an idle friendly engineer can hold a pad, and a failed redirect never cancels it',()=>{
    const {build,send,step,worker,enemy,at,ledger,pad,view,sim}=deploy(id);
    build(0,'turret',enemy+'-engineer');
    const command=build();
    assert.equal(sim.queue.enqueue(command).code,'DUPLICATE');
    build(); build(1);
    const [wrong,opened,overlap,busy]=step(), key=opened.structureId;
    assert.deepEqual([wrong.code,opened.ok,overlap.code,busy.code],['NO_ENGINEER',true,'OCCUPIED','NO_ENGINEER']);
    assert.equal(ledger().scrap,140);
    send('MODIFY_BLUEPRINT_SLOT',{targetStructureId:key,blueprintId:'turret',slot:'trigger',moduleId:'sonic'});
    send('UNIT_ORDER',{unitIds:[worker],order:'repair',targetId:key});
    send('UNIT_ORDER',{unitIds:[worker,enemy+'-hero'],order:'move',targetPos:pad(2)});
    send('DEMOLISH_STRUCTURE',{structureId:key},enemy);
    assert.ok(step().every(r=>!r.ok));
    assert.equal(at(key).construction.remainingTicks,58);
    send('SET_PAUSED',{paused:true});
    step();const frozen=sim.snapshot();step(90);
    assert.deepEqual(sim.snapshot(),frozen);
    send('SET_PAUSED',{paused:false});
    send('UNIT_ORDER',{unitIds:[worker],order:'move',targetPos:pad(1)});
    const [,moved]=step();
    assert.equal(moved.refund,30);
    assert.deepEqual(moved.cancelledSites,[key]);
    assert.equal(at(key),undefined);
    assert.equal(ledger().scrap,170);
    assert.equal(view().entities.units[worker].orders[0].order,'move');
    build();
    send('DEMOLISH_STRUCTURE',{structureId:key});
    assert.ok(step().every(r=>!r.ok));
    step(100);
    assert.equal(ledger().scrap,170);
    assert.equal(ledger().powerUsed,10);
  });
}

test('a variant is locked at placement; cancelling at 59/60 refunds scrap exactly once and never yields a core',()=>{
  const {send,step,build,at,ledger,worker,view}=deploy();
  send('MODIFY_BLUEPRINT_SLOT',{blueprintId:'turret',slot:'delivery',moduleId:'chain',saveAs:'西院监守'});
  const [{blueprintId}]=step();
  build(0,blueprintId);
  const [{structureId}]=step();
  send('MODIFY_BLUEPRINT_SLOT',{blueprintId,slot:'delivery',moduleId:'direct',saveAs:'西院监守'});
  assert.ok(step()[0].ok);
  step(57);
  assert.equal(at(structureId).construction.remainingTicks,1);
  assert.equal(at(structureId).blueprint.delivery,'chain');
  assert.equal(plans.demolitionRefund(at(structureId)),36);
  assert.deepEqual([ledger().scrap,ledger().emberCore],[132,2]);
  send('DEMOLISH_STRUCTURE',{structureId});
  send('DEMOLISH_STRUCTURE',{structureId});
  const [first,second]=step();
  assert.equal(first.refund,36);
  assert.equal(second.ok,false);
  assert.equal(plans.engineerAssignment(view(),worker),undefined);
  assert.deepEqual([ledger().scrap,ledger().emberCore],[168,2]);
  assert.equal(at(structureId),undefined);
  build(0,'relay');
  assert.ok(step()[0].ok);
});

test('queued movement waits for handover and starts at the original feet, without a refund',()=>{
  const {build,send,step,view,at,worker,ledger,pad}=deploy();
  const original=view().entities.units[worker];
  build();
  const [{structureId}]=step();
  send('UNIT_ORDER',{unitIds:[worker],order:'move',targetPos:pad(1),queue:true});
  assert.ok(step()[0].ok);
  step(58);
  assert.equal(at(structureId).powered,true);
  const next=view().entities.units[worker];
  assert.deepEqual([next.x,next.z],[original.x,original.z]);
  assert.equal(next.orders[0].order,'move');
  step();
  assert.notEqual(view().entities.units[worker].x,next.x);
  assert.equal(ledger().scrap,140);
});

test('a 160-tick relay drain suspends but never powers an isolated pad; the exact remaining work resumes',()=>{
  const {send,step,view,build,at,ledger}=deploy();
  const point=pos(1466,1482);
  send('UNIT_ORDER',{unitIds:[iron+'-hero'],order:'move',targetPos:pos(1510,1519)});
  step(120);
  build(point);
  const [{structureId}]=step();
  step(18);
  const before=at(structureId);
  assert.equal(before.construction.linkId,'ironhearth-relay');
  send('HERO_CONTROL',{moveVec:{x:0,z:0}});
  send('HERO_CONTROL',{castSlot:'R',aimPos:point});
  assert.ok(step().every(r=>r.ok));
  step(159);
  const stalled=at(structureId);
  assert.equal(stalled.construction.stalled,'NO_LINK');
  assert.equal(stalled.construction.rate,0);
  assert.equal(stalled.construction.remainingTicks,null);
  assert.equal(stalled.construction.progress,before.construction.progress);
  assert.equal(stalled.powered,false);
  assert.equal(stalled.temporaryShield,undefined);
  assert.equal(stalled.shield,undefined);
  assert.equal(ledger().powerUsed,0);
  step();
  assert.equal(at(structureId).construction.remainingTicks,40);
  step(40);
  assert.equal(at(structureId).powered,true);
  assert.equal(ledger().powerUsed,35);
  assert.equal(view().meta.tick,340);
});

test('same tick enemy engineers contest a real visible footprint: one charge, no rival crew ledger',()=>{
  function race(reverse) {
    const scenario=structuredClone(config);
    scenario.mvp.spawns.find(s=>s.factionId===band).formation.engineer=[1472,1504];
    scenario.mvp.powerNodes.find(n=>n.id===band+'-supply').pixel=[1460,1520];
    const {send,view,step,pad}=deploy(iron,scenario);
    for(const side of reverse?[band,iron]:[iron,band]) {
      send('BUILD_BLUEPRINT',{blueprintId:'cover',pos:pad(0),rotation:0},side,side+'-engineer');
    }
    const [winner,blocked]=step();
    assert.ok(winner.ok);
    assert.equal(blocked.code,'OCCUPIED');
    const other=view(blocked.factionId);
    assert.equal(other.factions[blocked.factionId].resources.scrap,180);
    const site=other.entities.structures[winner.structureId];
    assert.deepEqual(Object.keys(site.construction),['progress']);
    assert.equal(site.blueprint,undefined);
    assert.equal(site.scrapCost,undefined);
    assert.equal(view(winner.factionId).factions[winner.factionId].resources.scrap,150);
    return [winner,blocked,site];
  }
  assert.deepEqual(race(false),race(true));
});
