import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CommandQueue} from '../src/ember/core/command-queue.js';
import {MapLoader} from '../src/ember/core/map-loader.js';
import {SimEngine,FIXED_DT} from '../src/ember/core/sim-engine.js';
import {tiledLineClear} from '../src/ember/tiled-campus.js';

const json=path=>JSON.parse(readFileSync(new URL('../public/'+path,import.meta.url)));
const data='ember-campus/data/';
const config=json(data+'maps/r277_south.json'), world=json(config.source.manifest), buildings=json(config.source.buildings);
const roster=json(data+'factions.json'),events=json(data+'events.json'),seats=Object.keys(roster.factions);
const xy=({x,z})=>[x,z];
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

function run(seat,{localRival=true,factions=roster}={}) {
  const map=MapLoader.load(config,world,buildings,{playerFactionId:seat,factions,events});
  const sim=new SimEngine({map,seed:1,localRival});
  assert.ok(sim.queue instanceof CommandQueue);
  const rival=seats.find(id=>id!==seat);
  const truck=seat+'-logistics',guard=seat+'-vanguard',worker=seat+'-engineer',hero=seat+'-hero';
  const post=map.spawns.find(s=>s.factionId===seat).zoneId;
  const depot=map.powerGraph.nodes.find(n=>n.factionId===seat&&n.home);
  const radio=Object.values(map.zones).find(z=>z.node).id;
  const view=(id=seat)=>sim.snapshot(id), unit=id=>view().entities.units[id];
  const snapshot=()=>{
    const s=view(),cart=s.entities.units[truck],zone=s.map.zones[post];
    return {tick:s.meta.tick,cart,service:cart.transport,zone,ledger:s.factions[seat].resources};
  };
  function step(n=1) {
    let r;
    for(let i=0;i<n;i++) r=sim.step(FIXED_DT);
    return r;
  }
  let seq=0;
  function send(type,payload,actorId=hero,factionId=seat) {
    const command={seq:++seq,tick:view().meta.tick+1,factionId,actorId,type,payload};
    const receipt=sim.queue.enqueue(command);
    assert.ok(receipt.ok,JSON.stringify(receipt));
    return command;
  }
  const order=(id,order,params={},side=seat)=>send('UNIT_ORDER',{unitIds:[id],order,...params},id,side);
  const take=(id=worker)=>order(id,'capture',{targetId:post});
  function until(predicate,n=550) {
    for(let i=0;i<n;i++) {
      step();
      const frame=snapshot();
      if (predicate(frame)) return frame;
    }
    assert.fail('班组未抵达指定阶段：'+JSON.stringify(snapshot()));
  }
  return {sim,map,seat,rival,truck,guard,worker,hero,post,depot,radio,view,unit,snapshot,step,send,order,take,until};
}

for (const seat of seats) {
  test(seat+': an occupied R277 cache physically changes hands once, then pays only at the live home post',()=>{
    const replay=()=>{
      const {map,post,depot,sim,rival,take,snapshot,view,step,send,truck}=run(seat);
      const stock=map.zones[post].supplyCache;
      assert.deepEqual(stock,{scrap:12,rations:1});
      assert.equal(view(rival).map.zones[post].supplyCache,undefined);
      const start=snapshot(),history=[];
      assert.ok(Object.isFrozen(start.service));
      take();
      let prev=start,loaded,paid;
      for(let t=1;t<400;t++) {
        const receipt=step();
        assert.ok(receipt.results.every(r=>r.ok));
        const now=snapshot(),{cart,service,zone,ledger}=now;
        assert.ok(distance(prev.cart,cart)<=cart.speed*FIXED_DT+1e-10);
        assert.ok(tiledLineClear(map.nav,xy(prev.cart),xy(cart)));
        if (!zone.ownerFactionId) {
          assert.deepEqual(xy(cart),xy(start.cart));
          assert.equal(service.cargo,undefined);
        } else {
          assert.equal(zone.ownerFactionId,seat);
          for(const key of ['scrap','rations']) {
            const account=key==='scrap'?'scrap':'rationsCap';
            assert.equal((zone.supplyCache?.[key]??0)+(service.cargo?.[key]??0)+ledger[account]-start.ledger[account],stock[key]);
          }
        }
        assert.equal(ledger.rationsUsed,4);
        if(!loaded && service.cargo) {
          loaded=t;
          assert.deepEqual(service.cargo,{zoneId:post,...stock});
          assert.equal(zone.supplyCache,undefined);
          assert.ok(distance(cart,zone)<=2.5);
          assert.equal(ledger.scrap,start.ledger.scrap);
          assert.equal(ledger.rationsCap,start.ledger.rationsCap);
          assert.equal(view(rival).entities.units[truck],undefined);
          send('SET_PAUSED',{paused:true});
          assert.equal(step().tick,t);
          const hold=sim.snapshot();
          step(40);
          assert.deepEqual(sim.snapshot(),hold);
          send('SET_PAUSED',{paused:false});
        }
        history.push([t,cart.x,cart.z,service.phase]);
        if(service.lastDelivery) {
          paid=t;
          assert.ok(loaded<paid);
          assert.equal(service.cargo,undefined);
          assert.deepEqual(service.lastDelivery,{tick:t,zoneId:post,depotId:depot.id,...stock});
          assert.ok(distance(cart,depot)<=2.5+1e-10);
          assert.deepEqual([ledger.scrap,ledger.rationsCap],[192,13]);
          break;
        }
        prev=now;
      }
      assert.ok(paid);
      take(truck);
      step(500);
      assert.equal(snapshot().service.lastDelivery.tick,paid);
      assert.equal(snapshot().ledger.scrap,192);
      assert.equal(snapshot().ledger.rationsCap,13);
      return {loaded,paid,history};
    };
    assert.deepEqual(replay(),replay());
  });

  test(seat+': park, queued movement, follow and retreat suspend hauling without deleting or duplicating a load',()=>{
    const {truck,hero,post,depot,order,take,until,step,snapshot,unit,send}=run(seat);
    take(truck);
    const loaded=until(f=>f.service.cargo);
    const {cargo}=loaded.service;
    const {x,z}=loaded.cart;
    order(truck,'move',{targetPos:{x,z}});
    assert.ok(step().results[0].ok);
    step(100);
    assert.deepEqual(xy(unit(truck)),[x,z]);
    assert.deepEqual(snapshot().service.cargo,cargo);
    assert.equal(snapshot().service.auto,false);
    order(truck,'capture',{targetId:post});
    order(truck,'move',{targetPos:{x,z},queue:true});
    assert.ok(step().results.every(r=>r.ok));
    step(100);
    assert.deepEqual(xy(unit(truck)),[x,z]);
    assert.equal(snapshot().ledger.scrap,180);
    send('HERO_CONTROL',{moveVec:{x:0,z:0}});
    send('SQUAD_QUICK_ORDER',{order:'follow_hero'});
    step(120);
    assert.equal(unit(truck).orders[0].order,'follow');
    assert.deepEqual(snapshot().service.cargo,cargo);
    assert.equal(snapshot().ledger.scrap,180);
    send('SQUAD_QUICK_ORDER',{order:'retreat_safe'});
    assert.ok(step().results[0].ok);
    assert.equal(snapshot().service.auto,false);
    step(170);
    order(truck,'move',{targetPos:depot});
    step(170);
    assert.equal(snapshot().service.cargo,undefined);
    assert.deepEqual([snapshot().ledger.scrap,snapshot().ledger.rationsCap],[192,13]);
    assert.deepEqual(xy(unit(truck)),xy(depot));
    assert.equal(unit(hero).hp,unit(hero).maxHp);
  });

  test(seat+': losing the home station strands a real load, even when the captured power root still runs',()=>{
    const {take,send,until,depot,snapshot,step}=run(seat);
    take();
    const loaded=until(f=>f.service.cargo);
    send('DEMOLISH_STRUCTURE',{structureId:depot.structureId});
    assert.ok(step().results[0].ok);
    step(400);
    const end=snapshot();
    assert.equal(end.service.phase,'stranded');
    assert.deepEqual(end.service.cargo,loaded.service.cargo);
    assert.equal(end.zone.supplyCache,undefined);
    assert.equal(end.service.lastDelivery,undefined);
    assert.equal(end.ledger.scrap,180);
    assert.equal(end.ledger.rationsCap,12);
    assert.equal(end.ledger.powerProduced,end.zone.production);
    assert.deepEqual(xy(end.cart),xy(loaded.cart));
  });

  test(seat+': a full ration ceiling leaves the sealed cache in its district',()=>{
    const factions=structuredClone(roster);
    factions.factions[seat].resources.rationsCap=14;
    const {take,step,snapshot,map,post}=run(seat,{factions});
    take();
    step(500);
    const {service,ledger,zone}=snapshot();
    assert.equal(zone.ownerFactionId,seat);
    assert.equal(service.cargo,undefined);
    assert.deepEqual(zone.supplyCache,map.zones[post].supplyCache);
    assert.deepEqual([ledger.scrap,ledger.rationsCap],[180,14]);
  });
}

function injured(seat) {
  const game=run(seat);
  const {step,order,guard,unit,radio}=game;
  step(200);
  order(guard,'capture',{targetId:radio});
  step(700);
  assert.ok(unit(guard).hp>0 && unit(guard).hp<unit(guard).maxHp);
  assert.equal(unit(guard).shield,0);
  assert.deepEqual(unit(guard).orders,[]);
  return game;
}

for (const seat of seats) {
  test(seat+': a real wounded defender receives bounded shield pulses on follow, then stays posted on a ground order',()=>{
    const {map,order,guard,truck,unit,snapshot,step,until,send,sim}=injured(seat);
    const before=unit(guard);
    order(truck,'follow',{targetId:guard});
    const contact=until(f=>f.service.lastShield);
    const {service}=contact;
    assert.equal(service.lastShield.unitId,guard);
    assert.equal(service.lastShield.amount,10);
    assert.equal(service.lastShield.tick,contact.tick);
    assert.equal(service.charge+unit(guard).shield,service.capacity);
    assert.ok(distance(contact.cart,before)<=4);
    assert.ok(tiledLineClear(map.nav,xy(contact.cart),xy(before)));
    assert.equal(contact.cart.orders[0].order,'follow');
    send('SET_PAUSED',{paused:true});
    step();
    const paused=sim.snapshot();
    step(60);
    assert.deepEqual(sim.snapshot(),paused);
    send('SET_PAUSED',{paused:false});
    step(service.cooldownTicks-1);
    assert.equal(unit(guard).shield,10);
    step();
    assert.equal(unit(guard).shield,20);
    step(1200);
    const nominal=map.units[guard].shield;
    assert.equal(unit(guard).shield,nominal);
    assert.equal(snapshot().service.charge,service.capacity-nominal);
    order(truck,'move',{targetPos:before});
    step(1241);
    const end=snapshot();
    assert.deepEqual(xy(end.cart),xy(before));
    assert.deepEqual(xy(unit(guard)),xy(before));
    assert.equal(unit(guard).hp,before.hp);
    assert.equal(unit(guard).shield,nominal);
    assert.equal(end.service.charge,service.capacity-nominal);
    assert.deepEqual([end.ledger.scrap,end.ledger.rationsCap],[180,12]);
  });
}

// Both guards race from their actual posts. Unlike automatic relief at 35%,
// two legal seats can keep the exchange going until either defender is hurt.
function rendezvous(seat) {
  const game=run(seat,{localRival:false});
  const {step,order,guard,truck,view,radio,rival,unit,until}=game;
  step(200);
  order(guard,'capture',{targetId:radio});
  order(rival+'-vanguard','capture',{targetId:radio},rival);
  step(490);
  while(view().meta.tick<780 && unit(guard).hp>=unit(guard).maxHp*.35) step();
  const patient=unit(guard);
  assert.ok(patient.hp>0 && patient.hp<patient.maxHp*.35);
  order(rival+'-vanguard','retreat',{},rival);
  step(200);
  assert.equal(view().map.zones[radio].ownerFactionId,seat);
  assert.deepEqual(unit(guard).orders,[]);
  order(truck,'capture',{targetId:radio});
  const at=until(f=>f.service.phase==='rendezvous');
  assert.ok(distance(at.cart,patient)<=at.service.radius+1e-10);
  assert.deepEqual(xy(unit(guard)),xy(patient));
  const pickup=until(f=>f.service.phase==='escort',30);
  assert.equal(pickup.service.patientId,guard);
  assert.deepEqual(xy(unit(guard)),xy(pickup.cart));
  assert.ok(distance(pickup.cart,patient)<=patient.speed*FIXED_DT+1e-10);
  return {...game,patient,pickup};
}

for (const seat of seats) {
  test(seat+': a critically wounded defender is brought back along a physical, speed-limited route, without free healing',()=>{
    const {guard,truck,depot,map,patient,pickup,step,view,send,sim}=rendezvous(seat);
    assert.ok(distance(pickup.cart,depot)>60);
    let prev=pickup.cart;
    for(let i=1;i<=600;i++) {
      if (i===30) {
        send('SET_PAUSED',{paused:true});
        step();
        const hold=sim.snapshot();
        step(60);
        assert.deepEqual(sim.snapshot(),hold);
        send('SET_PAUSED',{paused:false});
      }
      step();
      const frame=view(), cart=frame.entities.units[truck], ward=frame.entities.units[guard];
      assert.deepEqual(xy(cart),xy(ward));
      assert.ok(distance(prev,cart)<=Math.min(cart.speed,ward.speed)*FIXED_DT+1e-10);
      assert.ok(tiledLineClear(map.nav,xy(prev),xy(cart)));
      assert.equal(ward.hp,patient.hp);
      assert.equal(ward.shield+cart.transport.charge,cart.transport.capacity);
      if (cart.transport.lastEscort) {
        assert.deepEqual(cart.transport.lastEscort,{tick:frame.meta.tick,unitId:guard,depotId:depot.id});
        assert.ok(distance(ward,depot)<=2.5+1e-10);
        assert.equal(ward.escortWith,undefined);
        assert.equal(cart.escortWith,undefined);
        assert.equal(frame.factions[seat].resources.scrap,180);
        return;
      }
      prev=cart;
    }
    assert.fail('运输班组未护送到站');
  });

  test(seat+': recalling either escort member breaks the route, releases the other and never overwrites the new order',()=>{
    const {truck,guard,order,step,unit,radio,map}=rendezvous(seat);
    step(40);
    const [selected,other]=seat==='ironhearth'?[truck,guard]:[guard,truck];
    const before=unit(other);
    order(selected,'move',{targetPos:map.zones[radio]});
    assert.ok(step().results[0].ok);
    assert.equal(unit(selected).orders[0].order,'move');
    assert.equal(unit(selected).escortWith,undefined);
    assert.equal(unit(other).escortWith,undefined);
    assert.deepEqual(xy(unit(other)),xy(before));
    assert.deepEqual(unit(other).path,[]);
    step(8);
    assert.ok(distance(unit(selected),before)>0);
    assert.deepEqual(xy(unit(other)),xy(before));
    assert.equal(unit(truck).transport.lastEscort,undefined);
  });
}

for (const seat of seats) {
  test(seat+': even an eyewitness cannot see enemy stores or the load; retaking a cleared point mints nothing',()=>{
    const {map,rival,truck,worker,hero,guard,step,send,order,post,depot,take,snapshot,view}=run(seat,{localRival:false});
    const observer=rival+'-hero',at=map.zones[post];
    order(truck,'move',{targetPos:at});
    take();
    order(observer,'move',{targetPos:at},rival);
    step(450);
    for(let n=0;n<180 && !view(rival).entities.units[truck];n++) step();
    const seen=view(rival);
    assert.ok(seen.entities.units[truck].hp>0);
    assert.equal(seen.map.zones[post].ownerFactionId,seat);
    assert.deepEqual(snapshot().zone.supplyCache,at.supplyCache);
    assert.equal(seen.map.zones[post].supplyCache,undefined);
    take(truck);
    step(8);
    assert.equal(snapshot().service.cargo.zoneId,post);
    const during=view(rival);
    assert.ok(during.entities.units[truck].hp>0);
    assert.equal(during.entities.units[truck].transport,undefined);
    assert.equal(during.factions[seat],undefined);
    send('UNIT_ORDER',{order:'move',unitIds:[worker,guard,hero],targetPos:depot});
    order(observer,'capture',{targetId:post},rival);
    step(240);
    assert.equal(view(rival).map.zones[post].ownerFactionId,rival);
    assert.equal(view(rival).map.zones[post].supplyCache,undefined);
    assert.equal(view(rival).entities.units[rival+'-logistics'].transport.phase,'idle');
    assert.equal(view(rival).factions[rival].resources.scrap,180);
    assert.equal(snapshot().ledger.scrap,192);
  });

  test(seat+': losing a district cancels collection; intercepting the new owner on the return leg credits neither ledger',()=>{
    const {map,rival,truck,worker,hero,guard,step,send,order,post,radio,depot,take,snapshot,view}=run(seat,{localRival:false});
    const foe=rival+'-hero',enemyTruck=rival+'-logistics';
    order(truck,'move',{targetPos:map.zones[radio]});
    order(guard,'capture',{targetId:radio});
    take();
    order(foe,'move',{targetPos:map.zones[post]},rival);
    step(433);
    assert.equal(snapshot().zone.ownerFactionId,seat);
    assert.equal(view().map.zones[radio].ownerFactionId,seat);
    send('UNIT_ORDER',{order:'move',unitIds:[worker,hero],targetPos:depot});
    order(truck,'capture',{targetId:radio});
    order(foe,'capture',{targetId:post},rival);
    step(61);
    assert.equal(snapshot().service.phase,'pickup');
    step(240);
    const lost=snapshot();
    assert.equal(lost.service.cargo,undefined);
    assert.equal(lost.service.phase,'idle');
    assert.deepEqual(lost.cart.path,[]);
    assert.equal(view(rival).map.zones[post].ownerFactionId,rival);
    assert.equal(view(rival).entities.units[enemyTruck].transport.phase,'pickup');
    let loaded;
    for(let n=0;n<60 && !loaded;n++) {
      step(15);
      const hauler=view(rival).entities.units[enemyTruck];
      if(hauler.transport.cargo) loaded=hauler;
    }
    assert.ok(loaded.hp>0);
    assert.equal(loaded.transport.phase,'return');
    assert.equal(loaded.transport.cargo.zoneId,post);
    step(800);
    const final=view(rival),wreck=final.entities.units[enemyTruck];
    assert.equal(wreck.hp,0);
    assert.equal(wreck.transport.phase,'stranded');
    assert.deepEqual(wreck.transport.cargo,loaded.transport.cargo);
    assert.equal(final.map.zones[post].supplyCache,undefined);
    for(const id of seats) {
      const {scrap,rationsCap}=view(id).factions[id].resources;
      assert.deepEqual([scrap,rationsCap],[180,12]);
    }
  });
}

test('invalid convoy stock, capacity and cooldown are rejected at registration, not interpreted during a match',()=>{
  for(const mutate of [
    (m,f)=>f.logistics.intervalTicks=0,
    (m,f)=>f.logistics.capacity=-1,
    (m,f)=>f.logistics.rescueRatio='0.35',
    (m,f)=>f.logistics.maxRations=8,
    m=>m.zones[0].supplyCache.scrap=0.5,
    m=>m.zones[0].supplyCache.rations=-1
  ]) {
    const [m,factions]=structuredClone([config,roster]);
    mutate(m,factions);
    assert.throws(()=>MapLoader.load(m,world,buildings,{factions,events}),/地图登记不符/);
  }
});

for (const seat of seats) {
  test(seat+': two uncontested recoveries reach exactly 204 scrap and 4/14 rations on the original map',()=>{
    const {map,rival,step,order,guard,send,take,snapshot,post,view}=run(seat,{localRival:false});
    const far=map.spawns.find(s=>s.factionId===rival).zoneId;
    const foe=map.factions[rival].heroEntityId;
    const unitIds=Object.values(map.units).filter(u=>u.factionId===rival).map(u=>u.id);
    const relay=Object.values(map.structures).find(u=>u.kind==='relay' && u.factionId===rival);
    const targetPos=map.landmarks.find(p=>p.role==='spawn');
    send('DEMOLISH_STRUCTURE',{structureId:relay.id},foe,rival);
    send('UNIT_ORDER',{unitIds,order:'move',targetPos},foe,rival);
    take();
    assert.ok(step().results.every(r=>r.ok));
    step(1450);
    const first=snapshot();
    assert.equal(first.service.lastDelivery.zoneId,post);
    assert.deepEqual([first.ledger.scrap,first.ledger.rationsCap],[192,13]);
    order(guard,'capture',{targetId:far});
    assert.ok(step().results[0].ok);
    step(2400);
    const final=snapshot();
    assert.equal(final.service.lastDelivery.zoneId,far);
    assert.equal(final.service.cargo,undefined);
    assert.deepEqual([final.ledger.scrap,final.ledger.rationsUsed,final.ledger.rationsCap],[204,4,14]);
    for (const id of [post,far]) {
      assert.equal(view().map.zones[id].ownerFactionId,seat);
      assert.equal(view().map.zones[id].supplyCache,undefined);
    }
  });
}
