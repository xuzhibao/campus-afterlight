import test from 'node:test';
import assert from 'node:assert/strict';
import {isDeepStrictEqual} from 'node:util';
import {readFileSync} from 'node:fs';
import {MapLoader} from '../src/ember/core/map-loader.js';
import {SimEngine,FIXED_DT} from '../src/ember/core/sim-engine.js';
import {CommandQueue} from '../src/ember/core/command-queue.js';
import {sessionInfo} from '../src/ember/core/persistence.js';
import {createMcpAdapter} from '../src/ember/core/mcp-adapter.js';
import {worldFromPixel} from '../src/ember/tiled-campus.js';

const iron='ironhearth', band='freeband';
const read=path=>JSON.parse(readFileSync(new URL('../public/'+path,import.meta.url)));
const cfg=read('ember-campus/data/maps/r277_south.json');
const manifest=read(cfg.source.manifest),footprints=read(cfg.source.buildings);
const factions=read('ember-campus/data/factions.json'),events=read('ember-campus/data/events.json');
const loadMap=playerFactionId=>MapLoader.load(cfg,manifest,footprints,{factions,events,playerFactionId});
function deploy(seat=band,seed=2042,localRival=false) {
  const sim=new SimEngine({map:loadMap(seat),seed,localRival});
  assert.ok(sim.queue instanceof CommandQueue);
  return sim;
}
const point=(a,b)=>{const [x,z]=worldFromPixel(a,b);return {x,z};};
function send(sim,id,type,payload,role='hero') {
  const seq=sim.queue.nextSequence(id),tick=sim.snapshot(id).meta.tick+1;
  const admission=sim.queue.enqueue({seq,tick,factionId:id,actorId:id+'-'+role,type,payload});
  assert.ok(admission.ok,admission.code);
  return seq;
}
function advance(sim,n=1) {
  let result;
  for(let i=0;i<n;i++)result=sim.step(FIXED_DT);
  return result;
}
function resume(sim,id=band) {
  send(sim,id,'SET_PAUSED',{paused:false});
  const result=advance(sim);
  assert.ok(result.results.every(r=>r.ok));
  return result;
}
function open(text,seat=band,localRival=false) {
  const result=SimEngine.importSession(text,{map:loadMap(seat),localRival});
  assert.ok(result.ok,result.code);
  return result.engine;
}
function view(adapter,kind='tactical-state') {
  const result=adapter.readResource('ember://'+kind+'/'+band);
  assert.ok(result.ok,result.code);
  return result.data;
}
function sameStreams(a,b) {
  for(const kind of ['tactical-state','event-log','blueprints']) {
    assert.ok(isDeepStrictEqual(view(a,kind),view(b,kind)),kind+' distinguished two hidden histories');
  }
}

// Same map, seed, crew and orders: observe a construction site, break line of
// sight between the two high-band pulses, then lose contact until handover.
function midPulse() {
  const sim=deploy(),mark=point(1572,1520),aim=point(1488,1520);
  send(sim,band,'UNIT_ORDER',{unitIds:[band+'-hero'],order:'move',targetPos:mark});
  advance(sim,686);
  send(sim,band,'HERO_CONTROL',{moveVec:{x:0,z:0}});
  send(sim,iron,'BUILD_BLUEPRINT',{blueprintId:'turret',pos:aim,rotation:0},'engineer');
  const started=advance(sim).results.find(r=>r.structureId);
  assert.ok(started?.ok);
  const site=started.structureId;
  send(sim,band,'HERO_CONTROL',{castSlot:'R',aimPos:aim,audioMod:{band:'high',rms:1,beat:true}});
  assert.ok(advance(sim).results[0].ok);
  const memory=sim.snapshot(band).entities.structures[site];
  assert.deepEqual([memory.lastSeenTick,memory.hp,Object.keys(memory.construction)],[688,186,['progress']]);
  send(sim,band,'HERO_CONTROL',{castSlot:'Shift',aimPos:point(1602,1520)});
  return {sim,site,memory,mark};
}

test('a saved live echo, unspent dash and unseen demolition stay private until a real rescout',()=>{
  const {sim,site,memory,mark}=midPulse();
  const text=sim.freezeSession(),restored=open(text);
  const checkpoint=sim.snapshot(),info=sessionInfo(text);
  assert.equal(info.ok,true);
  assert.deepEqual([info.tick,info.seed,info.paused,info.hostFactionId],[688,2042,true,band]);
  assert.ok(isDeepStrictEqual(checkpoint,restored.snapshot()));
  assert.deepEqual(restored.freezeSession(),text);
  advance(restored,243);
  assert.equal(restored.exportSession(),text);
  assert.deepEqual(resume(sim),resume(restored));
  assert.ok(isDeepStrictEqual(sim.snapshot(),restored.snapshot()));
  const present=createMcpAdapter(sim,band),removed=createMcpAdapter(restored,band);
  const last=()=>view(present).entities.structures[site];
  assert.deepEqual(last(),memory);
  send(restored,iron,'DEMOLISH_STRUCTURE',{structureId:site});
  assert.equal(advance(restored).results[0].refund,30);
  advance(sim);
  sameStreams(present,removed);
  assert.equal(restored.snapshot(iron).entities.structures[site],undefined);
  assert.equal(sim.snapshot(iron).entities.structures[site].hp,186);

  const issue=a=>a.callTool('dispatch_squad',{unitIds:[band+'-vanguard'],order:'attack_move',targetId:site});
  const request=issue(present);
  assert.ok(request.ok);
  assert.deepEqual(issue(removed),request);
  const left=advance(sim),right=advance(restored);
  assert.deepEqual(left.results,right.results);
  const refusal=left.results.find(r=>r.seq===request.seq && r.factionId===band);
  assert.equal(refusal.ok,false);
  assert.equal(refusal.code,'NO_TARGET');
  assert.ok(!Object.hasOwn(refusal,'pos'));
  const alert=view(present,'event-log').entries.at(-1);
  assert.equal(alert.code,'NO_TARGET');
  assert.equal(alert.pos,undefined);
  advance(sim,62);advance(restored,62);
  sameStreams(present,removed);
  assert.equal(sim.snapshot(iron).entities.structures[site].hp,186);
  assert.equal(sim.snapshot(iron).entities.structures[site].powered,true);
  assert.deepEqual(last(),memory);

  for(const engine of [sim,restored]) {
    send(engine,band,'HERO_CONTROL',{castSlot:'Shift',aimPos:mark});
    assert.ok(advance(engine).results[0].ok);
  }
  assert.deepEqual([last().lastSeenTick,last().hp,last().powered],[754,186,true]);
  assert.equal(view(removed).entities.structures[site],undefined);
});

test('host freeze on a rival decision boundary preserves the same pending squad and sequence',()=>{
  for(const side of [band,iron]) {
    const sim=deploy(side,8074,true);
    advance(sim,200);
    send(sim,side,'UNIT_ORDER',{unitIds:[side+'-vanguard'],order:'capture',targetId:'teaching-corridor'});
    const text=sim.freezeSession(),back=open(text,side,true);
    assert.equal(sim.snapshot().meta.tick,200);
    const before=sim.snapshot().meta.commands.pending;
    assert.equal(before.filter(c=>c.factionId!==side).length,1);
    assert.equal(back.queue.nextSequence(side),sim.queue.nextSequence(side));
    advance(back,401);
    assert.equal(back.freezeSession(),text);
    assert.deepEqual(resume(sim,side),resume(back,side));
    for(const n of [19,20,200,400]) {
      assert.deepEqual(advance(sim,n),advance(back,n));
      assert.ok(isDeepStrictEqual(sim.snapshot(),back.snapshot()));
    }
    assert.equal(back.snapshot().meta.seed,8074);
  }
});

test('a queued south-to-north crossing survives a same-tick pause without opening the adjoining wall',()=>{
  const sim=deploy(band,3703),worker=band+'-engineer';
  const barrier=cfg.mvp.barriers[0].id;
  const south=point(1072,1264),north=point(1072,1200),wall=point(1104,1232);
  const crew=s=>s.snapshot(band).entities.units[worker];
  const move=(s,targetPos)=>send(s,band,'UNIT_ORDER',{unitIds:[worker],order:'move',targetPos},'engineer');
  move(sim,south);
  advance(sim,650);
  assert.deepEqual([crew(sim).x,crew(sim).z],[south.x,south.z]);
  send(sim,band,'DEMOLISH_STRUCTURE',{structureId:barrier},'engineer');
  advance(sim,60);
  assert.equal(crew(sim).lastClearance.scrap,12);
  const seq=move(sim,north);
  send(sim,band,'SET_PAUSED',{paused:true});
  assert.equal(advance(sim).tick,710);
  assert.equal(sim.queue.size,1);
  assert.deepEqual(crew(sim).path,[]);
  const paused=sim.exportSession(),copied=open(paused);
  advance(copied,600);
  assert.equal(copied.exportSession(),paused);
  for (const engine of [sim,copied]) {
    const result=resume(engine);
    assert.equal(result.tick,711);
    assert.equal(result.results.filter(r=>r.seq===seq && r.ok).length,1);
    assert.equal(engine.queue.size,0);
    assert.deepEqual(crew(engine).path,[[north.x,north.z]]);
    assert.equal(engine.queue.enqueue({seq,tick:712,actorId:worker,factionId:band,type:'UNIT_ORDER',
      payload:{unitIds:[worker],order:'move',targetPos:north}}).code,'DUPLICATE');
    advance(engine,23);
    assert.ok(Math.abs(crew(engine).z-point(1072,1232).z)<1);
    advance(engine,36);
    assert.deepEqual([crew(engine).x,crew(engine).z],[north.x,north.z]);
    move(engine,wall);
    send(engine,band,'DEMOLISH_STRUCTURE',{structureId:barrier},'engineer');
    assert.deepEqual(advance(engine).results.map(r=>r.code),['UNREACHABLE','NO_TARGET']);
    assert.equal(engine.snapshot(band).factions[band].resources.scrap,192);
  }
  assert.ok(isDeepStrictEqual(copied.snapshot(),sim.snapshot()));
});
