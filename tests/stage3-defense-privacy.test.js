import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MapLoader} from '../src/ember/core/map-loader.js';
import {SimEngine,FIXED_DT} from '../src/ember/core/sim-engine.js';
import {CommandQueue} from '../src/ember/core/command-queue.js';
import {createMcpAdapter} from '../src/ember/core/mcp-adapter.js';
import {previewDefense} from '../src/ember/core/defense-preview.js';
import {planDefense} from '../src/ember/core/defense-planner.js';
import {worldFromPixel} from '../src/ember/tiled-campus.js';

const home='ironhearth',away='freeband';
const json=key=>JSON.parse(readFileSync(new URL('../public/'+key,import.meta.url)));
const data='ember-campus/data/',cfg=json(data+'maps/r277_south.json');
const map=MapLoader.load(cfg,json(cfg.source.manifest),json(cfg.source.buildings),{
  factions:json(data+'factions.json'),events:json(data+'events.json'),playerFactionId:home
});
const [block]=Object.values(map.barriers);
const point=(a,b)=>{const [x,z]=worldFromPixel(a,b);return {x,z};};
const tick=(sim,count=1)=>{
  let frame;
  for(let i=0;i<count;i++)frame=sim.step(FIXED_DT);
  return frame;
};
function issue(sim,factionId,type,payload) {
  const seq=sim.queue.nextSequence(factionId);
  const admitted=sim.queue.enqueue({seq,tick:sim.snapshot(factionId).meta.tick+1,
    factionId,actorId:factionId+'-engineer',type,payload});
  assert.ok(admitted.ok,admitted.code);
}
function visit(sim,id,targetPos) {
  const key=id+'-engineer';
  issue(sim,id,'UNIT_ORDER',{unitIds:[key],order:'move',targetPos});
  assert.ok(tick(sim).results[0].ok);
  tick(sim,650);
  const unit=sim.snapshot(id).entities.units[key];
  assert.deepEqual([unit.x,unit.z,unit.orders],[targetPos.x,targetPos.z,[]]);
}
function load(sim) {
  const text=sim.exportSession();
  const result=SimEngine.importSession(text,{map,localRival:false});
  assert.ok(result.ok,result.code);
  assert.equal(result.engine.exportSession(),text);
  return result.engine;
}
function inputs(adapter,seq) {
  const read=key=>{
    const answer=adapter.readResource('ember://'+key+'/'+home);
    assert.ok(answer.ok,answer.code);
    return JSON.parse(JSON.stringify(answer.data));
  };
  return {factionId:home,seq,tactical:read('tactical-state'),blueprints:read('blueprints'),log:read('event-log')};
}

test('an unseen clearance changes neither radio terrain, a denied worksite nor a defense order until rescout',()=>{
  // See the barricade, return to the home line, then let the other crew approach from the north.
  const held=new SimEngine({map,seed:7289});
  assert.ok(held.queue instanceof CommandQueue);
  const south=point(1072,1264);
  visit(held,home,south);
  visit(held,home,map.units[home+'-engineer']);
  visit(held,away,point(1072,1200));
  const memory=held.snapshot(home).map.barriers[block.id];
  assert.ok(memory.lastSeenTick<held.snapshot(home).meta.tick);
  const cleared=load(held);
  issue(cleared,away,'DEMOLISH_STRUCTURE',{structureId:block.id});
  tick(held,block.clearTicks);
  tick(cleared,block.clearTicks);
  assert.deepEqual([held,cleared].map(g=>g.snapshot(away).factions[away].resources.scrap),[180,192]);

  const outcomes=[held,cleared].map(sim=>{
    const radio=createMcpAdapter(sim,home);
    // A manual placement supersedes older radio work. Give the radio the last word.
    const pos={x:block.x,z:block.z};
    const blind=radio.callTool('build_blueprint',{blueprintId:'relay',pos,rotation:0});
    assert.ok(blind.ok,blind.code);
    const request=sim.submit(home,'SEND_TEAM_CHAT',{targetAgentId:'adjutant',text:'副官，在主站旁建一座守路炮塔'});
    const [denied,confirmed]=tick(sim).results;
    assert.ok(request.ok && confirmed.ok);
    const resources=inputs(radio,request.seq);
    const {tactical,blueprints}=resources;
    const index=block.cell[1]*map.nav.width+block.cell[0];
    assert.equal(tactical.factions[home].fogGrid[index],1);
    assert.equal(tactical.map.survey.grid[index],map.nav.grid[index]);
    assert.deepEqual(tactical.map.barriers[block.id],memory);
    assert.equal(tactical.entities.units[away+'-engineer'],undefined);
    const quote=previewDefense(tactical,blueprints,'relay',pos);
    assert.equal(quote.code,'BLOCKED');
    const plan=planDefense(resources);
    assert.ok(plan.ok,plan.code);
    assert.equal(plan.tool.name,'build_blueprint');
    assert.equal(denied.code,quote.code);
    assert.equal(denied.pos,undefined);
    const pick=radio.callTool(plan.tool.name,{...plan.tool.arguments,requestSeq:request.seq});
    assert.ok(pick.ok,pick.code);
    const built=tick(sim).results[0];
    assert.ok(built.ok,built.code);
    assert.equal(built.spent.scrap,40);
    return {resources,quote,plan,denied,built,after:inputs(radio,request.seq)};
  });
  assert.deepEqual(outcomes[0],outcomes[1]);
  for(const sim of [held,cleared]) {
    tick(sim,59);
    visit(sim,home,south);
  }
  assert.deepEqual([held,cleared].map(g=>!!g.snapshot(home).map.barriers[block.id]),[true,false]);
});

test('a paid work order and the next patrol survive a frozen handover; journal turnover cannot repeat the payment',()=>{
  const sim=new SimEngine({map,seed:2451});
  const radio=createMcpAdapter(sim,home);
  const request=sim.submit(home,'SEND_TEAM_CHAT',{targetAgentId:'adjutant',text:'副官，在主站旁建一座守路炮塔'});
  assert.ok(request.ok && tick(sim).results[0].ok);
  const plan=planDefense(inputs(radio,request.seq));
  assert.ok(plan.ok,plan.code);
  const args={...plan.tool.arguments,requestSeq:request.seq};
  const submitted=radio.callTool(plan.tool.name,args);
  assert.ok(submitted.ok,submitted.code);
  const [paid]=tick(sim).results;
  assert.ok(paid.ok && paid.spent.scrap===40);
  tick(sim,33);
  const patrol=home+'-vanguard';
  const next=sim.submit(home,'UNIT_ORDER',{unitIds:[patrol],order:'capture',targetId:'teaching-corridor'});
  assert.ok(next.ok);
  const text=sim.freezeSession(),resumed=load(sim);
  tick(resumed,1200);
  assert.equal(resumed.exportSession(),text);
  for(const world of [sim,resumed]) {
    const read=()=>world.snapshot(home);
    const site=()=>read().entities.structures[paid.structureId];
    assert.equal(read().factions[home].resources.scrap,140);
    assert.equal(site().construction.remainingTicks,26);
    assert.ok(world.submit(home,'SET_PAUSED',{paused:false}).ok);
    const frame=tick(world);
    assert.equal(frame.results.filter(r=>r.seq===next.seq && r.ok).length,1);
    assert.equal(read().entities.units[patrol].orders[0].targetId,'teaching-corridor');
    tick(world,24);
    assert.equal(site().construction.remainingTicks,1);
    tick(world);
    assert.equal(site().powered,true);
    const link=createMcpAdapter(world,home);
    for(let n=0;n<41;n++) {
      assert.ok(link.callTool('send_team_chat',{text:'巡防交班 '+n}).ok);
      assert.ok(tick(world).results[0].ok);
    }
    const expired=inputs(link,request.seq);
    assert.equal(expired.log.entries.length,40);
    assert.ok(!expired.log.entries.some(entry=>entry.seq===request.seq));
    assert.equal(planDefense(expired).ok,false);
    assert.equal(link.callTool(plan.tool.name,args).ok,false);
    assert.equal(world.queue.size,0);
    assert.equal(read().factions[home].resources.scrap,140);
    assert.deepEqual(Object.values(read().entities.structures).filter(s=>s.kind==='turret').map(s=>s.id),[paid.structureId]);
  }
  assert.equal(resumed.exportSession(),sim.exportSession());
});
