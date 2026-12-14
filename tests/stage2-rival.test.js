import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MapLoader } from '../src/ember/core/map-loader.js';
import { CommandQueue } from '../src/ember/core/command-queue.js';
import { SimEngine, FIXED_DT } from '../src/ember/core/sim-engine.js';
import { tiledLineClear } from '../src/ember/tiled-campus.js';

const read=path=>JSON.parse(readFileSync(new URL('../public/'+path,import.meta.url)));
const base='ember-campus/data/';
const config=read(base+'maps/r277_south.json');
const world=read(config.source.manifest), buildings=read(config.source.buildings);
const factions=read(base+'factions.json'), events=read(base+'events.json');
const seats=Object.keys(factions.factions);
function session(playerFactionId) {
  const map=MapLoader.load(config,world,buildings,{factions,events,playerFactionId});
  const sim=new SimEngine({map,seed:2042,localRival:true});
  assert.ok(sim.queue instanceof CommandQueue);
  const rival=seats.find(id=>id!==playerFactionId);
  const actor=side=>Object.values(map.units).find(u=>u.kind==='vanguard'&&u.factionId===side).id;
  const objective=Object.values(map.zones).find(z=>z.node);
  const snap=(side=playerFactionId)=>sim.snapshot(side);
  const send=(seq,type,payload,actorId=actor(playerFactionId),factionId=playerFactionId)=>
    sim.queue.enqueue({seq,tick:snap().meta.tick+1,factionId,actorId,type,payload});
  function step(n=1) {
    let receipt;
    for(let i=0;i<n;i++) receipt=sim.step(FIXED_DT);
    return receipt;
  }
  return {sim,map,rival,actor,objective,snap,send,step};
}

for (const seat of seats) {
  test(seat+': 60s with no player input: rival rolls out on the queue, secures the radio and leaves a recoverable decision',()=>{
    const run=()=>{
      const {map,rival,actor,objective,snap,step,send}=session(seat);
      const guard=()=>snap(rival).entities.units[actor(rival)];
      const coord=b=>[b.x,b.z];
      const start=coord(guard());
      const orders=[];
      let farthest=0;
      for(let i=0;i<1200;i++) {
        const {tick,results}=step();
        for(const result of results) {
          assert.equal(result.factionId,rival);
          assert.ok(result.ok);
          orders.push([tick,result.seq]);
        }
        if(tick===200) assert.deepEqual(coord(guard()),start);
        if(tick===201) {
          const u=guard();
          assert.equal(u.orders[0].order,'capture');
          assert.equal(u.orders[0].targetId,objective.id);
          let prev=start;
          for(const waypoint of u.path) {
            assert.ok(tiledLineClear(map.nav,prev,waypoint));
            prev=waypoint;
          }
          assert.deepEqual(prev,coord(objective));
          assert.equal(snap().entities.units[u.id],undefined);
        }
        if(tick%100===0) {
          const u=guard();
          farthest=Math.max(farthest,Math.hypot(u.x-start[0],u.z-start[1]));
        }
        if(tick===623) assert.equal(snap(rival).map.zones[objective.id].captureProgress,59/60);
        if(tick===624) {
          assert.equal(snap(rival).map.zones[objective.id].ownerFactionId,rival);
          assert.equal(snap(rival).campaign.activeEvents.length,1);
          assert.equal(snap().campaign.activeEvents.length,0);
        }
      }
      assert.ok(farthest>60);
      assert.equal(snap().meta.tick,1200);
      assert.deepEqual(orders.map(([tick])=>tick),[201,781]);
      assert.ok(orders[0][1]<orders[1][1]);
      assert.equal(snap(rival).campaign.activeEvents.length,1);
      assert.deepEqual(snap(rival).campaign.choicesMade,{});
      // A later player must still be able to take the unspent broadcast.
      assert.ok(send(1,'UNIT_ORDER',{order:'capture',unitIds:[actor(seat)],targetId:objective.id}).ok);
      assert.ok(step().results.find(r=>r.factionId===seat&&r.ok));
      step(423);
      const [event]=snap().campaign.activeEvents;
      assert.equal(event.zoneId,objective.id);
      assert.equal(snap(rival).campaign.activeEvents.length,0);
      const choiceId=event.choices[0].id;
      assert.ok(send(2,'RESOLVE_EVENT',{eventId:event.id,choiceId}).ok);
      assert.ok(step().results.find(r=>r.factionId===seat&&r.ok));
      assert.equal(snap().campaign.choicesMade[event.id],choiceId);
      assert.deepEqual(snap(rival).campaign.choicesMade,{});
      return [orders,farthest,snap(),snap(rival)];
    };
    assert.deepEqual(run(),run());
  });

  test(seat+': pause on the exact decision tick, foreign sequence ownership and a human-first opening',()=>{
    const {sim,rival,actor,objective,snap,send,step}=session(seat);
    const move={order:'capture',unitIds:[actor(seat)],targetId:objective.id};
    assert.equal(send(1,'UNIT_ORDER',{...move,unitIds:[actor(rival)]},actor(rival),rival).code,'NO_AUTHORITY');
    assert.ok(send(1,'UNIT_ORDER',move).ok);
    assert.ok(step().results[0].ok);
    step(199);
    assert.ok(send(2,'SET_PAUSED',{paused:true}).ok);
    assert.equal(step().tick,200);
    const paused=sim.snapshot();
    step(100);
    assert.deepEqual(sim.snapshot(),paused);
    assert.equal(sim.queue.size,1);
    assert.ok(send(3,'SET_PAUSED',{paused:false}).ok);
    assert.deepEqual(step().results.map(r=>[r.factionId,r.ok]),[[seat,true],[rival,true]]);
    assert.equal(sim.queue.size,0);
    step(223);
    const [event]=snap().campaign.activeEvents;
    assert.equal(event.zoneId,objective.id);
    assert.ok(send(4,'RESOLVE_EVENT',{eventId:event.id,choiceId:event.choices[1].id}).ok);
    assert.ok(step().results[0].ok);
    step(775);
    assert.equal(snap().meta.tick,1200);
    assert.equal(snap().campaign.choicesMade[event.id],event.choices[1].id);
    assert.deepEqual(snap(rival).campaign.choicesMade,{});
  });
}

for (const seat of seats) {
  test(seat+': a simultaneous race is contested; the rival withdraws by its live injury threshold',()=>{
    const {rival,actor,objective,snap,send,step}=session(seat);
    step(200);
    assert.ok(send(1,'UNIT_ORDER',{order:'capture',unitIds:[actor(seat)],targetId:objective.id}).ok);
    const race=step();
    assert.equal(race.results.length,2);
    assert.ok(race.results.every(r=>r.seq===1&&r.ok));
    step(423);
    assert.equal(snap().map.zones[objective.id].ownerFactionId,null);
    assert.equal(snap(rival).map.zones[objective.id].captureProgress,0);
    assert.equal(snap(rival).campaign.activeEvents.length,0);
    const before=snap(rival).entities.units[actor(rival)];
    assert.ok(before.hp<before.maxHp);
    let withdrawal;
    for(let t=625;t<=780;t++) {
      const r=step();
      if (r.results.length) {withdrawal=r;break;}
    }
    assert.ok(withdrawal.results[0].ok);
    assert.equal(withdrawal.results[0].factionId,rival);
    const unit=snap(rival).entities.units[actor(rival)];
    assert.ok(unit.hp>0 && unit.hp<unit.maxHp*.35);
    assert.equal(unit.orders[0].order,'retreat');
    step(1200-withdrawal.tick);
    assert.equal(snap().map.zones[objective.id].ownerFactionId,seat);
    assert.equal(snap().campaign.activeEvents.length,1);
  });

  test(seat+': the rival sees no difference until contact and can counter a visible approach to its own feeder',()=>{
    const match=session(seat),quiet=session(seat);
    const {map,rival,snap,send,step}=match;
    const {x,z}=map.powerGraph.nodes.find(n=>n.factionId===rival&&n.home);
    const own=map.factions[seat].heroEntityId, opponent=map.factions[rival].heroEntityId;
    assert.ok(send(1,'UNIT_ORDER',{unitIds:[own],order:'move',targetPos:{x,z}},own).ok);
    step(400); quiet.step(400);
    assert.equal(snap(rival).entities.units[own],undefined);
    assert.deepEqual(snap(rival),quiet.snap(rival));
    let contact;
    for (let i=0;i<25;i++) {
      const prior=snap(rival);
      const turn=step();
      if(turn.results.length) {
        contact=turn.results[0];
        assert.equal(contact.factionId,rival);
        assert.ok(contact.ok);
        assert.ok(prior.entities.units[own].hp>0);
        assert.equal(prior.entities.units[own].orders,undefined);
        const dispatch=snap(rival).entities.units[opponent].orders[0];
        assert.equal(dispatch.order,'attack_move');
        assert.equal(dispatch.targetId,own);
        break;
      }
      step(19);
    }
    assert.ok(contact);
  });
}
