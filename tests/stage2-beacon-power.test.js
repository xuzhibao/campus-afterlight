import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MapLoader} from '../src/ember/core/map-loader.js';
import {SimEngine, FIXED_DT} from '../src/ember/core/sim-engine.js';
import {CommandQueue} from '../src/ember/core/command-queue.js';
import * as grid from '../src/ember/core/power-graph.js';
import {worldFromPixel} from '../src/ember/tiled-campus.js';

const read=file=>JSON.parse(readFileSync(new URL('../public/'+file,import.meta.url)));
const config=read('ember-campus/data/maps/r277_south.json');
const manifest=read(config.source.manifest), buildings=read(config.source.buildings);
const factions=read('ember-campus/data/factions.json'), events=read('ember-campus/data/events.json');
const positions={ironhearth:[1488,1520],freeband:[1184,912]};
const pos=(x,z)=>{const [a,b]=worldFromPixel(x,z);return {x:a,z:b};};
const plan=overdrive=>({lifeSupport:20,overdrive,beacon:80-overdrive});

function field(side,localRival=true,setup=config) {
  const map=MapLoader.load(setup,manifest,buildings,{factions,events,playerFactionId:side});
  const sim=new SimEngine({map,seed:2042,localRival});
  assert.ok(sim.queue instanceof CommandQueue);
  const rival=Object.keys(positions).find(id=>id!==side);
  const seq={[side]:0,[rival]:0};
  let tick=0;
  const view=(id=side)=>sim.snapshot(id);
  function send(type,payload,factionId=side,role='hero') {
    const cmd={seq:++seq[factionId],tick:tick+1,factionId,actorId:factionId+'-'+role,type,payload};
    assert.ok(sim.queue.enqueue(cmd).ok);
    return cmd.seq;
  }
  function step(n=1,recipient=side) {
    let frame;
    for(let i=0;i<n;i++) frame=sim.step(FIXED_DT);
    tick=frame.tick;
    return frame.results.filter(r=>r.factionId===recipient);
  }
  function build(count) {
    const [x,z]=positions[side];
    const ids=[];
    for(let i=0;i<count;i++) {
      const seq=send('BUILD_BLUEPRINT',{blueprintId:'turret',pos:pos(x,z+16*i),rotation:0},side,'engineer');
      ids.push(side+'-built-'+seq);
      // The same engineer signs each pad over before taking the next.
      if (i+1<count) {
        const receipt=step().find(r=>r.seq===seq);
        assert.equal(receipt.structureId,ids.at(-1));
        step(59);
        assert.equal(view().entities.structures[receipt.structureId].powered,true);
      }
    }
    return ids;
  }
  const loads=()=>{
    const {resources:r,powerRate}=view().factions[side];
    return [r.powerUsed,r.powerProduced,powerRate,r.scrap];
  };
  return {view,send,step,build,loads,rival};
}

for(const side of Object.keys(positions)) {
  test(side+': 85/80, immediate 85/100, one paused lock and an exact 600-step return to 85/80',()=>{
    const {view,send,step,build,loads,rival}=field(side);
    assert.deepEqual(view().factions[side].care,
      {unitId:null,depotId:side+'-supply',used:0,progress:0,rate:1});
    const ids=build(3);
    assert.equal(step()[0].structureId,ids.at(-1));
    step(59);
    assert.equal(view().meta.tick,180);
    assert.deepEqual(loads(),[85,80,.6,60]);
    const prior=view(), base=prior.factions[side].traits.autoShield;
    const root=prior.map.powerGraph.nodes.find(n=>n.root);
    send('ALLOCATE_BEACON',plan(70));
    assert.ok(step()[0].ok);
    assert.deepEqual(loads(),[85,100,1,60]);
    assert.equal(view().beacon.cooldownTicks,600);
    assert.deepEqual(view().map.powerGraph.nodes.find(n=>n.root),root);
    for(const id of ids) {
      const tower=view().entities.structures[id];
      assert.equal(tower.shield,base+10);
      assert.equal(tower.industrialShield,10);
      assert.equal(tower.industrialRate,1.1);
    }
    assert.equal(view().entities.structures[side+'-relay'].industrialRate,undefined);
    assert.equal(view(rival).factions[rival].resources.powerProduced,80);
    send('SET_PAUSED',{paused:true});step();
    const frozen=view();
    step(80);assert.deepEqual(view(),frozen);
    send('SET_PAUSED',{paused:false});step(598);
    send('ALLOCATE_BEACON',plan(60));
    const [receipt]=step();
    assert.equal(receipt.code,'COOLDOWN');
    assert.deepEqual(receipt.missing,{ticks:1});
    assert.deepEqual(loads(),[85,100,1,60]);
    send('ALLOCATE_BEACON',plan(60));
    assert.ok(step()[0].ok);
    assert.equal(view().meta.tick,prior.meta.tick+601);
    assert.deepEqual(loads(),[85,80,.6,60]);
    for(const id of ids) {
      const tower=view().entities.structures[id];
      assert.equal(tower.shield??0,base);
      assert.equal(tower.industrialRate,undefined);
    }
  });

  test(side+': a hidden allocation cannot be recovered from the other seat or its queue receipts',()=>{
    function record(overdrive) {
      const {view,send,step,build,rival}=field(side,false);
      build(1);
      send('ALLOCATE_BEACON',plan(overdrive));
      send('ALLOCATE_BEACON',plan(70),rival);
      assert.equal(step(1,rival)[0].code,'NOT_OWNER');
      step(2);
      const observer=view(rival);
      assert.equal(observer.beacon.alloc,undefined);
      assert.equal(observer.beacon.cooldownTicks,undefined);
      assert.equal(observer.factions[side],undefined);
      assert.ok(observer.map.powerGraph.nodes.every(n=>n.factionId===rival));
      assert.equal(observer.factions[rival].resources.powerProduced,80);
      assert.equal(view().beacon.alloc.overdrive,overdrive);
      return observer;
    }
    assert.deepEqual(record(70),record(60));
  });

  test(side+': the shot interval responds to both load and tower tuning, with identical R277 approach and first impact',()=>{
    function assault(count,overdrive) {
      const {view,send,step,build,rival}=field(side,false);
      send('UNIT_ORDER',{unitIds:[rival+'-hero'],order:'move',targetPos:pos(...positions[side])},rival);
      const [id]=build(count);
      send('ALLOCATE_BEACON',plan(overdrive));
      assert.ok(step().every(r=>r.ok));
      step(541-view().meta.tick);
      const times=[];
      let first;
      for (let n=0;n<100 && times.length<2;n++) {
        step();
        const frame=view(), tower=frame.entities.structures[id];
        if(!frame.entities.effects.some(e=>e.kind==='arc_chain' && e.remainingTicks===e.totalTicks &&
          e.from.x===tower.x && e.from.z===tower.z)) continue;
        times.push(frame.meta.tick);
        if(times.length===1) {
          const target=frame.entities.units[rival+'-hero'];
          first=[frame.meta.tick,target.x,target.z,target.hp,target.shield];
        }
      }
      assert.equal(times.length,2);
      return {first,period:times[1]-times[0]};
    }
    const over=assault(3,60), normal=assault(1,60), boosted=assault(3,70);
    assert.deepEqual(boosted.first,over.first);
    assert.deepEqual(boosted.first,normal.first);
    assert.deepEqual([over.period,normal.period,boosted.period],side==='ironhearth'?[26,16,14]:[34,20,19]);
  });
}

test('only one live network bonus with two real roots, no home depot substituted by a district',()=>{
  const {view,send,step,loads}=field('freeband');
  send('ALLOCATE_BEACON',plan(70));
  send('UNIT_ORDER',{order:'capture',unitIds:['freeband-engineer'],targetId:'distribution'});
  step(180);
  assert.equal(view().map.zones.distribution.ownerFactionId,'freeband');
  assert.equal(view().map.powerGraph.nodes.filter(n=>n.root).length,2);
  assert.equal(loads()[1],180);
  send('DEMOLISH_STRUCTURE',{structureId:'freeband-supply'});
  assert.ok(step()[0].ok);
  assert.equal(loads()[1],100);
  assert.equal(view().entities.structures['freeband-supply'],undefined);
  assert.equal(view().factions.freeband.care.unitId,null);
});

test('no production or live industrial shield remains without a source; normal 100-step disconnection still applies',()=>{
  const {view,send,step,build,loads}=field('ironhearth');
  send('ALLOCATE_BEACON',plan(70));
  const [id]=build(1);
  assert.ok(step().every(r=>r.ok));
  const tower=()=>view().entities.structures[id];
  step(49);
  assert.equal(tower().shield,35);
  send('DEMOLISH_STRUCTURE',{structureId:'ironhearth-supply'});
  step();
  assert.deepEqual(loads(),[0,0,1,140]);
  assert.equal(tower().shield,25);
  assert.equal(tower().industrialRate,undefined);
  assert.equal(tower().holdTicks,99);
  step(98);
  assert.ok(tower().powered);
  step();
  assert.equal(tower().powered,false);
});

test('one projection for the current and proposed settings, with literal threshold boundaries',()=>{
  const {view}=field('ironhearth');
  const frame=view();
  const preview=alloc=>grid.beaconOutput(frame,'ironhearth',alloc);
  const base=preview();
  assert.deepEqual([base.online,base.careRate,base.turretRate,base.turretShield,base.bonusPower],[true,1,1,0,0]);
  const safe=preview({lifeSupport:20,overdrive:40,beacon:40});
  assert.deepEqual([safe.lowLife,safe.highDrive,safe.highSignal],[false,false,false]);
  const risk=preview({lifeSupport:10,overdrive:40,beacon:50});
  assert.deepEqual([risk.lowLife,risk.highDrive,risk.highSignal,risk.careRate],[true,false,true,.6]);
  assert.equal(preview(plan(60)).bonusPower,0);
  const boost=preview(plan(70));
  assert.deepEqual([boost.bonusPower,boost.turretRate,boost.turretShield],[20,1.1,10]);
  assert.deepEqual(view(),frame);
});

// These two surveyed sites share the same engineer and hostile approach.
// At the second site only the relay (not the plant) can reach the tower.
for (const [x,z,pulseFirst] of [[1488,1520,true],[1466,1482,true],[1466,1482,false]]) {
  test('R277 '+x+','+z+': '+(pulseFirst?'hero pulse before impact':'spent grid shield before pulse')+
    ' survives an allocation refresh and expires by layer',()=>{
    const {send,view,step,rival}=field('ironhearth',false);
    const aimPos=pos(x,z);
    send('BUILD_BLUEPRINT',{blueprintId:'turret',pos:aimPos,rotation:0},'ironhearth','engineer');
    send('ALLOCATE_BEACON',plan(70));
    send('UNIT_ORDER',{order:'move',unitIds:[rival+'-hero'],targetPos:aimPos},rival);
    send('UNIT_ORDER',{order:'move',unitIds:['ironhearth-hero'],targetPos:pos(1510,1519)});
    const [{structureId}]=step();
    const tower=()=>view().entities.structures[structureId];
    step(49);
    assert.equal(tower().shield,35);
    const cast=(id,castSlot)=>{
      send('HERO_CONTROL',{moveVec:{x:0,z:0}},id);
      send('HERO_CONTROL',{castSlot,aimPos},id);
      assert.deepEqual(step(1,id).map(r=>r.ok),[true,true]);
    };
    const isolated=x===1466;
    step(581-view().meta.tick);
    if (pulseFirst) {
      cast('ironhearth','R');
      assert.equal(tower().temporaryShield,80);
      assert.equal(tower().shield,isolated?105:115);
    }
    step((isolated?590:592)-view().meta.tick);
    cast(rival,'Q');
    assert.equal(tower().hp,200);
    if (pulseFirst) {
      assert.equal(tower().temporaryShield,45);
      assert.equal(tower().shield,isolated?70:80);
    } else {
      assert.equal(tower().shield,0);
      assert.equal(tower().industrialShield,0);
      cast('ironhearth','R');
      assert.equal(tower().shield,80);
    }
    assert.equal(tower().overdriveRate,1.5);
    assert.equal(tower().industrialRate,isolated?undefined:1.1);
    step(600-view().meta.tick);
    send('ALLOCATE_BEACON',{lifeSupport:10,overdrive:80,beacon:10});
    const prior=tower().shield;
    assert.ok(step()[0].ok);
    assert.equal(tower().shield,prior);
    if (isolated) {
      step(tower().holdTicks);
      assert.equal(tower().powered,false);
    }
    step(tower().overdriveTicks-1);
    assert.equal(tower().temporaryShield,pulseFirst?45:80);
    step();
    assert.equal(tower().powered,true);
    assert.equal(tower().temporaryShield,0);
    assert.equal(tower().industrialRate,1.1);
    assert.equal(tower().industrialShield,pulseFirst?10:0);
    assert.equal(tower().shield,pulseFirst?35:0);
    step(1200-view().meta.tick);
    send('ALLOCATE_BEACON',plan(60));
    assert.ok(step()[0].ok);
    assert.equal(tower().shield,pulseFirst?25:0);
  });
}
