import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MapLoader} from '../src/ember/core/map-loader.js';
import {SimEngine,FIXED_DT} from '../src/ember/core/sim-engine.js';
import {CommandQueue} from '../src/ember/core/command-queue.js';
import {worldFromPixel} from '../src/ember/tiled-campus.js';
import {previewBuild,blueprintStats,BLUEPRINTS} from '../src/ember/core/blueprint-system.js';
import {clear} from '../src/ember/core/combat.js';
import {forecastLoad} from '../src/ember/core/load-forecast.js';
import {caretakerPlan,caretakerTurn} from '../src/ember/core/caretaker-tactics.js';

const read=key=>JSON.parse(readFileSync(new URL('../public/'+key,import.meta.url)));
const base='ember-campus/data/', cfg=read(base+'maps/r277_south.json');
const manifest=read(cfg.source.manifest), buildings=read(cfg.source.buildings);
const factions=read(base+'factions.json'), events=read(base+'events.json');
const iron='ironhearth',band='freeband';
const campus=playerFactionId=>MapLoader.load(cfg,manifest,buildings,{factions,events,playerFactionId});
const steps=(sim,n=1)=>{let last; for(let i=0;i<n;i++) last=sim.step(FIXED_DT); return last;};

for(const [id,other] of [[iron,band],[band,iron]]){
  test(id+': local play has no unattended seat and a full-world frame never qualifies as a field survey',()=>{
    const sim=new SimEngine({map:campus(id),seed:2042});
    assert.ok(sim.queue instanceof CommandQueue);
    const survey=sim.survey();
    const unit=id+'-vanguard';
    const start=sim.snapshot(id);
    assert.equal(caretakerPlan(start,id,survey),null);
    assert.equal(caretakerPlan(start,other,survey),null);
    assert.equal(caretakerPlan(sim.snapshot(),id,survey),null);
    steps(sim,120);
    assert.deepEqual(sim.snapshot(id).entities.units[unit],start.entities.units[unit]);
    assert.equal(sim.queue.size,0);
    assert.equal(sim.snapshot(id).factions[id].resources.scrap,180);
  });
}

test('the local field planner uses the 20 Hz clock at one decision per two seconds',()=>{
  const due=[];
  for(let tick=-1;tick<=121;tick++) if(caretakerTurn(tick)) due.push(tick);
  assert.deepEqual(due,[0,40,80,120]);
});

const pos=({x,z})=>({x,z});
function room(id,other) {
  const map=campus(iron);
  const sim=new SimEngine({map,seed:2042,humanSeats:true,matchId:'两席值守'});
  assert.ok(sim.queue instanceof CommandQueue);
  const seat=sim.claimSeat(id).lease;
  const peer=sim.claimSeat(other).lease;
  const view=()=>sim.snapshot(id);
  const plan=()=>caretakerPlan(view(),id,sim.survey());
  const base=map.powerGraph.nodes.find(n=>n.home && n.factionId===id);
  const move=(lease,unitId,to)=>sim.submitSeat(lease,'UNIT_ORDER',
    {unitIds:[unitId],order:'move',targetPos:pos(to)},unitId);
  return {sim,seat,peer,view,plan,map,base,move};
}
const pads={
  [iron]:[[1488,1520],[1488,1536],[1488,1552],[1504,1552],[1510,1490]],
  [band]:[[1184,912],[1184,928],[1184,944],[1216,944],[1216,928]]
};
function work(sim,seat,index,blueprintId) {
  const [x,z]=worldFromPixel(...pads[seat.factionId][index]);
  const sent=sim.submitSeat(seat,'BUILD_BLUEPRINT',{blueprintId,rotation:0,pos:{x,z}});
  assert.ok(sent.ok);
  const [placed]=steps(sim).results;
  assert.ok(placed.ok);
  return placed;
}

for(const [id,other] of [[iron,band],[band,iron]]){
  const guard=id+'-vanguard',worker=id+'-engineer';
  test(id+': unseen enemy construction and radio orders have no influence on the recovering patrol',()=>{
    function patrol(hidden) {
      const {sim,seat,peer,base,view,plan}=room(id,other);
      if(hidden) {
        work(sim,peer,0,'cover');
        assert.ok(sim.submitSeat(peer,'SEND_TEAM_CHAT',{text:'前哨换班'}).ok);
        steps(sim,59);
      } else steps(sim,60);
      assert.equal(sim.seatSnapshot(peer).frame.factions[other].resources.scrap,hidden?150:180);
      assert.ok(sim.releaseSeat(seat).ok);
      const proposed=plan();
      assert.deepEqual(proposed,{actorId:guard,type:'UNIT_ORDER',
        payload:{unitIds:[guard],order:'attack_move',targetPos:pos(base)}});
      assert.equal(caretakerPlan(sim.snapshot(),id,sim.survey()),null);
      const [result]=steps(sim).results;
      assert.ok(result.ok && result.caretaker);
      steps(sim,147);
      const field=view();
      assert.deepEqual(pos(field.entities.units[guard]),pos(base));
      assert.equal(field.factions[id].eventLog.filter(e=>e.caretaker).length,1);
      assert.equal(field.factions[id].resources.scrap,180);
      return field;
    }
    assert.deepEqual(patrol(true),patrol(false));
  });

  test(id+': a paid site and a manual capture route survive the disconnect tick for tick',()=>{
    function trace(leave) {
      const {sim,seat,view}=room(id,other);
      const site=work(sim,seat,0,'turret');
      assert.ok(sim.submitSeat(seat,'UNIT_ORDER',{unitIds:[guard],order:'capture',targetId:'teaching-corridor'},guard).ok);
      steps(sim,15);
      if(leave) assert.ok(sim.releaseSeat(seat).ok);
      steps(sim,43);
      const frame=view();
      const pending=frame.entities.structures[site.structureId];
      assert.equal(pending.construction.remainingTicks,1);
      assert.equal(pending.construction.engineerId,worker);
      steps(sim);
      const live=view();
      assert.equal(live.entities.structures[site.structureId].powered,true);
      assert.equal(live.entities.units[guard].orders[0].targetId,'teaching-corridor');
      assert.equal(live.factions[id].resources.scrap,140);
      return {entities:live.entities,resources:live.factions[id].resources};
    }
    assert.deepEqual(trace(true),trace(false));
  });

  test(id+': a damaged, now quiet station gets a repair order and pays only for actual recovery',()=>{
    const {sim,seat,peer,view,plan,base,move}=room(id,other);
    assert.ok(move(peer,other+'-hero',base).ok);
    steps(sim,820);
    const frame=view(),depot=frame.entities.structures[base.structureId];
    const engineer=frame.entities.units[worker];
    assert.ok(depot.hp>0 && depot.hp<depot.maxHp);
    assert.ok(sim.releaseSeat(seat).ok);
    assert.deepEqual(plan(),{type:'UNIT_ORDER',actorId:worker,
      payload:{unitIds:[worker],order:'repair',targetId:depot.id}});
    const [result]=steps(sim).results;
    assert.ok(result.ok && result.caretaker);
    steps(sim,280);
    const restored=view();
    assert.equal(restored.entities.structures[depot.id].hp,depot.maxHp);
    const bill=(depot.maxHp-depot.hp)*engineer.repairScrap/engineer.repairRate;
    assert.equal(restored.factions[id].resources.scrap,frame.factions[id].resources.scrap-bill);
    assert.equal(restored.factions[id].presence.caretakerBuilds,0);
  });

  test(id+': an observed approach releases a single real guard tower from the common, powered site quote',()=>{
    const {sim,seat,peer,view,plan,base,map,move}=room(id,other);
    assert.ok(move(peer,other+'-hero',base).ok);
    steps(sim,640);
    const healthy=view();
    assert.equal(healthy.factions[id].resources.scrap,180);
    assert.equal(plan(),null);
    assert.ok(sim.releaseSeat(seat).ok);
    const frame=view(),contact=frame.entities.units[other+'-hero'];
    assert.ok(contact.hp>0);
    const proposal=plan();
    assert.equal(proposal.type,'BUILD_BLUEPRINT');
    assert.equal(proposal.actorId,worker);
    const {blueprintId,pos:at}=proposal.payload;
    assert.equal(blueprintId,'turret');
    const quote=previewBuild(frame,id,blueprintId,at,map.nav,worker);
    assert.ok(quote.ok);
    assert.ok(clear(map.nav,at,contact,blueprintStats(BLUEPRINTS.standards.turret).range));
    const [result]=steps(sim).results.filter(r=>r.factionId===id);
    assert.ok(result.ok);
    assert.ok(result.caretaker);
    assert.deepEqual(result.spent,quote.cost);
    const begun=view();
    assert.equal(begun.factions[id].resources.scrap,180-quote.cost.scrap);
    assert.equal(begun.factions[id].presence.caretakerBuilds,1);
    assert.deepEqual(pos(begun.entities.structures[result.structureId]),at);
    steps(sim,quote.remainingTicks-1);
    assert.equal(view().entities.structures[result.structureId].powered,true);
    assert.equal(view().factions[id].resources.powerUsed,35);
    steps(sim,160);
    assert.equal(view().factions[id].presence.caretakerBuilds,1);
    assert.equal(view().factions[id].eventLog.filter(e=>e.type==='BUILD_BLUEPRINT').length,1);
    assert.equal(sim.queue.size,0);
    const restored=SimEngine.importSession(sim.exportSession(),{map,humanSeats:true});
    assert.ok(restored.ok);
    assert.equal(restored.engine.snapshot(id).factions[id].presence.caretakerBuilds,1);
  });
}

for(const [id,other,contactTick] of [[iron,band,627],[band,iron,607]]){
  test(id+': a live contact cannot spend the crew reserve or push the commissioned load into overload',()=>{
    for(const [kind,count,stock,used] of [['cover',4,60,30],['relay',5,80,60]]){
      const {sim,seat,peer,view,plan,base,move,map}=room(id,other);
      for(let i=0;i<count;i++) {
        const result=work(sim,seat,i,kind);
        steps(sim,result.remainingTicks-1);
      }
      assert.ok(move(peer,other+'-hero',base).ok);
      steps(sim,contactTick);
      assert.ok(sim.releaseSeat(seat).ok);
      const before=view(),enemy=before.entities.units[other+'-hero'];
      assert.ok(enemy.hp>0);
      assert.ok(clear(map.nav,base,enemy,blueprintStats(BLUEPRINTS.standards.turret).range));
      assert.equal(before.factions[id].resources.scrap,stock);
      assert.equal(before.factions[id].resources.powerUsed,used);
      const forecast=forecastLoad(before,id,BLUEPRINTS.standards.turret);
      assert.equal(forecast.powerUsed,kind==='relay'?85:55);
      assert.equal(forecast.powerRate,kind==='relay'?.6:1);
      const proposed=plan();
      assert.equal(proposed.type,'UNIT_ORDER');
      assert.equal(proposed.payload.order,'attack_move');
      assert.deepEqual(proposed.payload.targetPos,pos(enemy));
      assert.equal(proposed.payload.targetId,undefined);
      const [order]=steps(sim).results.filter(r=>r.factionId===id);
      assert.ok(order.ok);
      steps(sim,39);
      const after=view();
      assert.equal(after.factions[id].resources.scrap,stock);
      assert.equal(after.factions[id].presence.caretakerBuilds,0);
    }
  });

  test(id+': disconnected or never-started rooms do not even plan a new duty',()=>{
    const sim=new SimEngine({map:campus(iron),humanSeats:true,seed:2042});
    const first=sim.claimSeat(id).lease;
    assert.ok(sim.releaseSeat(first).frozen);
    const plan=()=>caretakerPlan(sim.snapshot(id),id,sim.survey());
    assert.equal(plan(),null);
    const second=sim.claimSeat(id).lease,peer=sim.claimSeat(other).lease;
    assert.ok(sim.releaseSeat(second).ok);
    assert.equal(plan().type,'UNIT_ORDER');
    assert.ok(sim.releaseSeat(peer).frozen);
    assert.equal(plan(),null);
    const clock=sim.snapshot(id).meta.tick;
    assert.equal(steps(sim,200).tick,clock);
  });
}
