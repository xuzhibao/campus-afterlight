import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {isDeepStrictEqual} from 'node:util';
import {SimEngine,FIXED_DT} from '../src/ember/core/sim-engine.js';
import {CommandQueue} from '../src/ember/core/command-queue.js';
import {MapLoader} from '../src/ember/core/map-loader.js';
import {createMcpAdapter} from '../src/ember/core/mcp-adapter.js';
import {planDefense} from '../src/ember/core/defense-planner.js';
import {worldFromPixel} from '../src/ember/tiled-campus.js';

const fire='ironhearth',band='freeband',sides=[fire,band];
const json=path=>JSON.parse(readFileSync(new URL('../public/'+path,import.meta.url)));
const folder='ember-campus/data/',config=json(folder+'maps/r277_south.json');
const world=json(config.source.manifest),buildings=json(config.source.buildings);
const factions=json(folder+'factions.json'),events=json(folder+'events.json');
const load=playerFactionId=>MapLoader.load(config,world,buildings,{playerFactionId,factions,events});
const point=(a,b)=>{const [x,z]=worldFromPixel(a,b);return {x,z};};
const kinds=['tactical-state','blueprints','event-log'];
function seat(sim,id) {
  const granted=sim.claimSeat(id);
  assert.ok(granted.ok,granted.code);
  const {lease}=granted;
  const mcp=createMcpAdapter(sim,id,lease);
  const send=(type,payload,actorId)=>sim.submitSeat(lease,type,payload,actorId);
  const view=()=>{
    const answer=sim.seatSnapshot(lease);
    assert.ok(answer.ok,answer.code);
    assert.deepEqual(Object.keys(answer.frame.factions),[id]);
    assert.equal(answer.frame.meta.commands,undefined);
    return answer.frame;
  };
  const read=kind=>{
    const result=mcp.readResource('ember://'+kind+'/'+id);
    assert.ok(result.ok,result.code);
    return JSON.parse(JSON.stringify(result.data));
  };
  const streams=()=>({factionId:id,tactical:read(kinds[0]),blueprints:read(kinds[1]),log:read(kinds[2])});
  return {id,lease,send,view,mcp,streams};
}
function table(host,text) {
  const map=load(host);
  const restored=text && SimEngine.importSession(text,{map,humanSeats:true});
  if(text) assert.ok(restored.ok,restored.code);
  const sim=text?restored.engine:new SimEngine({map,humanSeats:true,seed:2042,matchId:'campus:overnight'});
  assert.ok(sim.queue instanceof CommandQueue);
  const other=host===fire?band:fire;
  const users={[host]:seat(sim,host),[other]:seat(sim,other)};
  function step(n=1) {
    let result;
    for(let i=0;i<n;i++)result=sim.step(FIXED_DT);
    return result;
  }
  return {sim,users,step};
}

for(const host of sides) test(host+': both seats may fund one site through their own channel; a retired radio carries no authority',()=>{
  const {sim,users,step}=table(host), sites={};
  for(const id of sides) {
    const {mcp,send}=users[id],other=id===fire?band:fire;
    assert.deepEqual(mcp.resources.map(r=>r.uri).sort(),kinds.map(k=>'ember://'+k+'/'+id).sort());
    for(const k of kinds) assert.equal(mcp.readResource('ember://'+k+'/'+other).code,'NOT_FOUND');
    const order=send('SEND_TEAM_CHAT',{text:'请在主站旁建一座炮塔',targetAgentId:'adjutant'});
    assert.ok(order.ok,order.code);
    sites[id]={seq:order.seq};
  }
  assert.ok(step().results.every(r=>r.ok));
  for(const id of sides) {
    const {mcp,streams}=users[id],{seq}=sites[id];
    const request=planDefense({...streams(),seq});
    assert.ok(request.ok,request.code);
    const accepted=mcp.callTool(request.tool.name,{...request.tool.arguments,requestSeq:seq});
    assert.ok(accepted.ok,accepted.code);
  }
  const receipts=step().results.filter(r=>r.structureId);
  assert.equal(receipts.length,2);
  for(const r of receipts) sites[r.factionId].key=r.structureId;
  step(29);
  const visitor=host===fire?band:fire,old=users[visitor];
  assert.equal(old.view().factions[visitor].resources.scrap,140);
  assert.equal(old.view().entities.structures[sites[visitor].key].construction.remainingTicks,30);
  assert.equal(sim.releaseSeat(old.lease).frozen,false);
  const before=sim.exportSession();
  const rivalTable=table(host);
  assert.equal(rivalTable.sim.seatSnapshot(users[host].lease).code,'STALE_SEAT');
  assert.equal(sim.seatSnapshot(structuredClone(users[host].lease)).code,'STALE_SEAT');
  assert.equal(sim.exportSession(),before);
  const fresh=seat(sim,visitor);
  const current=sim.exportSession();
  assert.equal(sim.seatSnapshot(old.lease).code,'STALE_SEAT');
  assert.equal(old.send('SEND_TEAM_CHAT',{text:'上一班的电文'}).code,'STALE_SEAT');
  assert.equal(old.mcp.readResource('ember://event-log/'+visitor).code,'STALE_SEAT');
  assert.equal(old.mcp.callTool('send_team_chat',{text:'上一班的回报'}).code,'STALE_SEAT');
  assert.equal(sim.exportSession(),current);
  const copy=table(host,current);
  step(30);copy.step(30);
  for(const who of [users[host],fresh,copy.users[host],copy.users[visitor]]) {
    const state=who.view(),side=state.factions[who.id];
    assert.equal(side.resources.scrap,140);
    assert.equal(side.resources.powerUsed,35);
    assert.equal(state.entities.structures[sites[who.id].key].powered,true);
    assert.equal(side.eventLog.filter(row=>row.type==='COMMISSIONED').length,1);
  }
});

test('both players share one tick; a remote worksite stays at last sight until the observing guest returns',()=>{
  const {users,step,sim}=table(fire),owner=users[fire],scout=users[band];
  const targetPos=point(1572,1520),aimPos=point(1488,1520);
  assert.ok(scout.send('UNIT_ORDER',{unitIds:[band+'-hero'],order:'move',targetPos}).ok);
  step(686);
  assert.ok(scout.send('HERO_CONTROL',{moveVec:{x:0,z:0}}).ok);
  assert.ok(owner.send('BUILD_BLUEPRINT',{blueprintId:'turret',pos:aimPos,rotation:0},fire+'-engineer').ok);
  const key=step().results.find(r=>r.structureId).structureId;
  assert.ok(scout.send('HERO_CONTROL',{castSlot:'R',aimPos,audioMod:{band:'high',rms:1,beat:true}}).ok);
  step();
  const memory=scout.view().entities.structures[key];
  assert.deepEqual([memory.lastSeenTick,memory.hp,Object.keys(memory.construction)],[688,186,['progress']]);
  assert.ok(scout.send('HERO_CONTROL',{castSlot:'Shift',aimPos:point(1602,1520)}).ok);
  step();

  // Start two counterfactual continuations at the same retreat, with two
  // human seats on each single clock. Only one owner dismantles the work.
  const checkpoint=sim.exportSession(),keep=table(fire,checkpoint),remove=table(fire,checkpoint);
  assert.ok(remove.users[fire].send('DEMOLISH_STRUCTURE',{structureId:key}).ok);
  const views=[keep,remove].map(branch=>{
    branch.step(64);
    const peer=branch.users[band];
    const {seq}=peer.send('SEND_TEAM_CHAT',{targetAgentId:'adjutant',text:'在主站旁建一座守路炮塔'});
    branch.step();
    const inputs=peer.streams(),plan=planDefense({...inputs,seq});
    assert.ok(plan.ok,plan.code);
    assert.deepEqual(inputs.tactical.entities.structures[key],memory);
    assert.ok(peer.mcp.callTool('dispatch_squad',{order:'attack_move',unitIds:[band+'-vanguard'],targetId:key}).ok);
    const denied=branch.step().results.find(r=>r.factionId===band);
    assert.equal(denied.code,'NO_TARGET');
    assert.equal(denied.pos,undefined);
    return {inputs,plan,denied,after:peer.streams()};
  });
  assert.ok(isDeepStrictEqual(views[0],views[1]));
  assert.ok(keep.users[fire].view().entities.structures[key].powered);
  assert.equal(remove.users[fire].view().entities.structures[key],undefined);
  const seen=[keep,remove].map(branch=>{
    const peer=branch.users[band];
    assert.ok(peer.send('HERO_CONTROL',{castSlot:'Shift',aimPos:targetPos}).ok);
    branch.step();
    return !!peer.streams().tactical.entities.structures[key];
  });
  assert.deepEqual(seen,[true,false]);
});
