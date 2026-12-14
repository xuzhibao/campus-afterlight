import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MapLoader} from '../src/ember/core/map-loader.js';
import {SimEngine,FIXED_DT} from '../src/ember/core/sim-engine.js';
import {CommandQueue} from '../src/ember/core/command-queue.js';
import {encodeSession,sessionInfo} from '../src/ember/core/persistence.js';
import {worldFromPixel} from '../src/ember/tiled-campus.js';

const read=path=>JSON.parse(readFileSync(new URL('../public/'+path,import.meta.url)));
const data='ember-campus/data/',cfg=read(data+'maps/r277_south.json');
const world=read(cfg.source.manifest),buildings=read(cfg.source.buildings);
const factions=read(data+'factions.json'),events=read(data+'events.json');
const iron='ironhearth',band='freeband';
const load=playerFactionId=>MapLoader.load(cfg,world,buildings,{factions,events,playerFactionId});
const pos=(px,py)=>{const [x,z]=worldFromPixel(px,py);return {x,z};};
function run(sim,count) {
  let frame;
  for(let i=0;i<count;i++) frame=sim.step(FIXED_DT);
  return frame;
}
function restore(sim,map) {
  const text=sim.exportSession(), restored=SimEngine.importSession(text,{map});
  assert.ok(restored.ok,restored.message);
  const other=restored.engine;
  assert.notEqual(other,sim);
  assert.ok(other.queue instanceof CommandQueue);
  assert.deepEqual(other.snapshot(),sim.snapshot());
  for (const id of Object.keys(map.factions)) assert.deepEqual(other.snapshot(id),sim.snapshot(id));
  assert.equal(other.exportSession(),text);
  return other;
}
function parallel(a,b,count) {
  for (let i=0;i<count;i++) assert.deepEqual(a.step(FIXED_DT),b.step(FIXED_DT));
  assert.deepEqual(a.snapshot(),b.snapshot());
  assert.equal(a.exportSession(),b.exportSession());
}

for (const side of [iron,band]) {
  test(side+': freeze, archive and resume a powered site at 17/60 with shroud, deferred moves and both team radios',()=>{
    const map=load(side),sim=new SimEngine({map,seed:2042,localRival:true,matchId:side+':乙班'});
    const enemy=side===iron?band:iron,worker=side+'-engineer';
    const target=side===iron?pos(1488,1520):pos(1184,912);
    const send=(type,payload)=>assert.ok(sim.submit(side,type,payload).ok);
    send('UNIT_ORDER',{order:'capture',unitIds:[side+'-vanguard'],targetId:'teaching-corridor'});
    run(sim,183);
    send('SEND_TEAM_CHAT',{text:'西场留灯。',targetAgentId:'adjutant'});
    send('BUILD_BLUEPRINT',{blueprintId:'turret',pos:target,rotation:0});
    const [{ok},{structureId}]=sim.step().results;
    assert.ok(ok && structureId);
    run(sim,16);
    // This reservation predates both lifecycle commands and must still land.
    const command={seq:27,factionId:side,actorId:worker,tick:245,type:'UNIT_ORDER',
      payload:{unitIds:[worker],order:'move',targetPos:target,queue:true}};
    assert.ok(sim.queue.enqueue(command).ok);
    send('SEND_TEAM_CHAT',{text:'待复线。'});
    const underway=sim.snapshot();
    const unpaused=restore(sim,map);
    assert.equal(unpaused.snapshot().meta.paused,false);
    assert.deepEqual(sim.snapshot(),underway);
    const frozen=sim.freezeSession();
    assert.equal(sim.snapshot().meta.tick,200);
    assert.equal(sim.snapshot().meta.paused,true);
    assert.equal(sim.snapshot().entities.structures[structureId].construction.remainingTicks,43);
    assert.equal(sim.queue.size,3); // t201 transmission + rival on the decision edge + t245 movement
    assert.equal(sim.freezeSession(),frozen);
    assert.deepEqual(sessionInfo(frozen),{ok:true,mapId:map.mapId,hostFactionId:side,
      seed:2042,mode:'mvp',tick:200,matchId:side+':乙班',paused:true,localRival:true});
    assert.ok(sim.snapshot(side).factions[side].fogGrid.includes(1));
    const next=restore(sim,map);
    for(const e of [next,sim]) {
      run(e,240);
      assert.equal(e.exportSession(),frozen);
      assert.equal(e.queue.enqueue(command).code,'DUPLICATE');
      assert.equal(e.queue.enqueue({...command,factionId:enemy}).code,'NO_AUTHORITY');
      assert.equal(e.submit(side,'SET_PAUSED',{paused:false}).seq,30);
    }
    parallel(sim,next,1);
    assert.equal(next.snapshot(side).factions[side].eventLog.at(-1).text,'待复线。');
    assert.equal(next.snapshot(enemy).factions[side],undefined);
    parallel(sim,next,41);
    assert.equal(next.snapshot().entities.structures[structureId].construction.remainingTicks,1);
    parallel(sim,next,3);
    assert.equal(next.snapshot().entities.structures[structureId].powered,true);
    assert.equal(next.snapshot().factions[side].resources.scrap,140);
    assert.equal(next.snapshot().entities.units[worker].orders[0].order,'move');
    parallel(sim,next,600);
    assert.equal(next.snapshot().meta.tick,845);
    assert.deepEqual(map.nav.grid,world.navigation.cells);
  });
}

test('frozen 100th-step disconnection and a pending 80-step retrofit finish identically after reopening',()=>{
  const map=load(iron), sim=new SimEngine({map,seed:5});
  const targetStructureId=iron+'-relay';
  assert.ok(sim.submit(iron,'MODIFY_BLUEPRINT_SLOT',{blueprintId:'relay',targetStructureId,moduleId:'sonic',slot:'trigger'}).ok);
  assert.ok(sim.step().results[0].ok);
  const relay=()=>sim.snapshot().entities.structures[targetStructureId];
  for(let i=0;i<60 && relay().retrofit.approaching;i++) sim.step();
  assert.equal(relay().retrofit.approaching,false);
  assert.equal(relay().retrofit.remainingTicks,80);
  assert.ok(sim.submit(iron,'DEMOLISH_STRUCTURE',{structureId:iron+'-supply'}).ok);
  run(sim,20);
  assert.equal(relay().holdTicks,80);
  assert.equal(relay().retrofit.remainingTicks,60);
  sim.freezeSession();
  const next=restore(sim,map);
  for(const e of [sim,next]) assert.ok(e.submit(iron,'SET_PAUSED',{paused:false}).ok);
  parallel(sim,next,59);
  assert.equal(relay().retrofit.remainingTicks,1);
  parallel(sim,next,1);
  assert.equal(relay().blueprint.trigger,'sonic');
  parallel(sim,next,19);
  assert.ok(relay().powered);
  parallel(sim,next,1);
  assert.equal(relay().powered,false);
  assert.equal(relay().holdTicks,0);
});

test('a dismantled R277 blockade stays absent; the saved observer still crosses the real reopened tile',()=>{
  const map=load(iron), sim=new SimEngine({map,seed:9});
  const actor=iron+'-engineer',structureId=cfg.mvp.barriers[0].id;
  const go=targetPos=>sim.submit(iron,'UNIT_ORDER',{unitIds:[actor],order:'move',targetPos},actor);
  assert.ok(go(pos(1072,1200)).ok);
  run(sim,650);
  assert.ok(sim.submit(iron,'DEMOLISH_STRUCTURE',{structureId},actor).ok);
  run(sim,59);
  const next=restore(sim,map);
  parallel(sim,next,1);
  assert.equal(next.snapshot().map.barriers[structureId],undefined);
  assert.equal(next.snapshot().factions[iron].resources.scrap,192);
  assert.ok(go(pos(1072,1264)).ok);
  const after=restore(sim,map);
  parallel(sim,after,1);
  assert.equal(after.snapshot().entities.units[actor].path.length,1);
  parallel(sim,after,51);
  const {x,z}=after.snapshot().entities.units[actor];
  assert.deepEqual([x,z],worldFromPixel(1072,1264));
  assert.ok(after.submit(iron,'UNIT_ORDER',{unitIds:[actor],order:'move',targetPos:pos(1104,1232)},actor).ok);
  assert.equal(after.step().results[0].code,'UNREACHABLE');
  assert.deepEqual(map.nav.grid,world.navigation.cells);
});

test('a malformed, foreign or truncated archive never changes the current session or its shadow queue',()=>{
  const map=load(iron), live=new SimEngine({map,seed:148,localRival:true});
  assert.ok(live.submit(iron,'SET_PAUSED',{paused:true}).ok);
  assert.ok(live.submit(iron,'SEND_TEAM_CHAT',{text:'坚守配电站。'}).ok);
  run(live,1);
  const text=live.exportSession(), envelope=JSON.parse(text);
  assert.equal(envelope.world.schemaVersion,3);
  const cases=[null,'',{},'[]','{}',text.slice(0,-1),JSON.stringify({...envelope,version:0}),
    text.replace('"scrap":180','"scrap":-1'),text.replace('"tick":0','"tick":1'),
    text.replace('"seed":148','"seed":1e999'),text.replace('"meta":','"__proto__":{},"meta":'),
    text.replace('"paused":true','"paused":false'),' '.repeat(2**21+1)];
  for (const bad of cases) {
    const result=SimEngine.importSession(bad,{map,localRival:true});
    assert.equal(result.ok,false);
    assert.ok(result.code && result.message);
    assert.equal(result.engine,undefined);
    assert.equal(sessionInfo(bad).ok,false);
  }
  const changed=structuredClone(map);
  changed.nav.grid[0]=changed.nav.grid[0]===2 ? 0 : 2;
  for (const options of [{map:load(band)},{map:changed},{map,localRival:false},{map,matchId:'other'}]) {
    assert.equal(SimEngine.importSession(text,options).ok,false);
  }
  assert.equal(live.exportSession(),text);
  assert.equal(live.queue.size,1);
  assert.ok(live.submit(iron,'SET_PAUSED',{paused:false}).ok);
  assert.equal(live.step().tick,1);
  assert.equal(live.snapshot(iron).factions[iron].eventLog.at(-1).text,'坚守配电站。');
});


test('a fresh file stamp cannot override the survey, slot ownership, shroud or the rules of an unfinished site',()=>{
  const map=load(iron),live=new SimEngine({map,seed:919,localRival:true});
  run(live,180);
  assert.ok(live.submit(iron,'BUILD_BLUEPRINT',{blueprintId:'turret',rotation:0,pos:pos(1488,1520)}).ok);
  const [{structureId}]=live.step().results;
  run(live,19);
  const original=live.freezeSession();
  const {scenario}=JSON.parse(original);
  const command={seq:7,tick:201,factionId:iron,actorId:iron+'-hero',type:'SET_PAUSED',payload:{paused:false}};
  const patches=[
    s=>s.factions[iron].fogGrid.pop(),
    s=>s.factions[iron].fogGrid[0]=2,
    s=>s.factions[iron].resources.scrap=-1,
    s=>s.factions[iron].resources.scrap=90000,
    s=>s.factions[iron].resources.rationsCap++,
    s=>s.factions[iron].eventLog[0].tick=202,
    s=>s.factions[iron].barrierMemory['courtyard-blockade'].salvageScrap++,
    s=>s.factions[iron].heroEntityId=band+'-hero',
    s=>s.factions[iron].lastSeenStructures['freeband-supply']={...pos(1262,905),id:'freeband-supply',
      factionId:band,kind:'substation',hp:260,lastSeenTick:200},
    s=>s.factions[iron].barrierMemory['courtyard-blockade'].lastSeenTick=200,
    s=>s.beacon.alloc.beacon++,
    s=>s.entities.units[band+'-hero'].skills.R.damage++,
    s=>s.entities.structures[structureId].construction.engineerId=band+'-engineer',
    s=>s.entities.structures[structureId].construction.remainingTicks=1,
    s=>s.entities.structures[structureId].powered=true,
    s=>s.entities.structures[structureId].blueprint.trigger='phantom',
    s=>s.map.powerGraph.edges.pop(),
    s=>s.map.powerGraph.nodes[1].root=true,
    s=>s.map.powerGraph.nodes[1].home=true,
    s=>s.map.zones['south-gate'].supplyCache.scrap++,
    s=>s.meta.commands.pending.push(command,command),
    s=>s.meta.commands.pending.push({...command,tick:200}),
    s=>s.meta.commands.pending[0].payload.targetId='distribution',
    s=>s.meta.commands.pending.push({...command,factionId:band,actorId:band+'-hero'}),
    s=>s.campaign.choicesMade['evening-study']='publish'
  ];
  for(const edit of patches) {
    const state=structuredClone(live.snapshot());
    edit(state);
    const sealed=encodeSession(state,scenario,true);
    assert.ok(sessionInfo(sealed).ok);
    const result=SimEngine.importSession(sealed,{map});
    assert.equal(result.ok,false,String(edit));
    assert.equal(result.engine,undefined);
    assert.equal(live.exportSession(),original);
  }
});

test('a non-existent channel cannot pollute the last-sequence book or prevent a later freeze',()=>{
  const map=load(iron),sim=new SimEngine({map});
  for (const factionId of ['unknown','__proto__','constructor']) {
    const bad=sim.queue.enqueue({seq:1,tick:1,factionId,actorId:iron+'-hero',type:'SET_PAUSED',payload:{paused:true}});
    assert.equal(bad.code,'NO_AUTHORITY');
  }
  assert.equal(sim.queue.size,0);
  sim.freezeSession();
  restore(sim,map);
});
