import assert from 'node:assert/strict';
import {test} from 'node:test';
import fs from 'node:fs/promises';
import {createCampusMap,decodeCampusMap} from '../src/game/sim/campus-map.js';
import {createWorld,createRuntime,validWorld} from '../src/game/sim/campus-rts.js';
import {closestOpponent,OPPONENT_ID,resolveDueMelee} from '../src/game/sim/rts-encounter.js';
import {makeRtsStore,RTS_SAVE_KEY} from '../src/game/persistence/rts-save.js';

const layout=JSON.parse(await fs.readFile(new URL('../src/ember/campus-layout.json',import.meta.url)));
const map=await decodeCampusMap(layout.navigation);
const los=()=>true;
const action=(actorId,targetId,dueTick=9)=>({id:JSON.stringify([actorId,dueTick]),actorId,targetId,dueTick});
const actor=(id,faction,x,z,hp=36,level=0)=>({id,faction,x,z,hp,level});
const fight=(r,unitIds,queue=false)=>r.submit({type:'Attack',unitIds,target:{actorId:OPPONENT_ID},queue});
const tick=(g,n)=>{for(let i=0;i<n;i++)g.tick();};
const drill=()=>createWorld('campus-rts-drill',{drill:true});
const hp=(r,id)=>r.observe().units.find(u=>u.id===id).hp;
function place(w,id,dx=0,dz=2){
  const u=w.units.find(e=>e.id===id);
  Object.assign(w.encounter.foe,{x:u.x+dx,z:u.z+dz});
}
test('LOS uses exact grid crossings, occludes corner and blocks different levels',()=>{
  const grid=new Uint8Array(70);
  grid[2+2*10]=1;
  const local=createCampusMap({origin:[0,0],width:10,height:7,cell:1},grid);
  assert.equal(local.lineOfSight({x:1.5,z:1.5},{x:3.5,z:3.5}),false);
  assert.equal(local.lineOfSight({x:1.2,z:2.2},{x:5.6,z:2.2}),false);
  assert.equal(local.lineOfSight({x:1.1,z:4.2},{x:5.7,z:4.8}),true);
  assert.equal(local.lineOfSight({x:1.5,z:1.5},{x:0.5,z:0.5}),false);
  const a=actor('a','foe',2,3), b=actor('b','crew',2,3,36,1);
  assert.equal(closestOpponent(a,[a,b],9,los),null);
  const corner=createCampusMap({origin:[0,0],width:10,height:7,cell:1},new Uint8Array(grid).map((_,i)=>i===12?1:0));
  assert.equal(corner.lineOfSight({x:1.5,z:1.5},{x:3.5,z:3.5}),false);
});
test('batch uses shared alive snapshot, stable outcomes, duplicate and cooldown misses once',()=>{
  const s=[actor('lin','crew',0,0,7),actor('qiao','crew',1,0),actor('z','foe',2,0,16)];
  const intents=[action('z','lin'),action('lin','z'),action('qiao','z')];
  const out=resolveDueMelee(s,intents,9,los);
  assert.deepEqual(resolveDueMelee([...s].reverse(),[...intents].reverse(),9,los),out);
  assert.deepEqual(out.damage,[{id:'lin',amount:7,hp:0},{id:'z',amount:32,hp:0}]);
  assert.equal(s[0].hp,7);assert.equal(s[2].hp,16);
  assert.equal(resolveDueMelee(s,[intents[0],intents[0],intents[1]],9,los).actions.length,1);
  assert.equal(resolveDueMelee(s,intents,10,los).actions.length,0);
  assert.equal(resolveDueMelee(s,intents,9,()=>false).actions.length,0);
});
test('nearest legal target includes all three survivors and stable tie-break independent of array',()=>{
  const foe=actor('z','foe',0,0);
  for(const pick of ['lin','qiao','yu']){
    const people=['lin','qiao','yu'].map((id,i)=>actor(id,'crew',id===pick?1:3+i,0));
    assert.equal(closestOpponent(foe,people.reverse(),10,los).id,pick);
  }
  const a=actor('lin','crew',1,0), b=actor('qiao','crew',-1,0);
  assert.equal(closestOpponent(foe,[b,a],2,los).id,'lin');
  assert.equal(closestOpponent(foe,[b,a],2,(_a,c)=>c.id!=='lin').id,'qiao');
});
test('formal runtime: all three targetable and damage eligible; one down does not end simulation',()=>{
  for(const id of ['lin','qiao','yu']){
    const w=drill();place(w,id);w.encounter.crew[id]=7;
    const r=createRuntime(map,w);
    tick(r,1);assert.equal(r.snapshot().encounter.pending[OPPONENT_ID].targetId,id);
    tick(r,8);assert.equal(hp(r,id),0);
    const state=r.snapshot();
    assert.equal(state.tick,9);assert.equal(validWorld(state),true);
    assert.equal(r.observe().units.filter(u=>u.hp===36).length,2);
    r.submit({type:'Move',unitIds:[id],target:{x:118,z:372}});
    tick(r,1);assert.equal(r.observe().units.find(u=>u.id===id).current,null);
  }
});
test('formal tick: same-tick mutual knockdowns both land and neither replays',()=>{
  const w=drill();place(w,'lin');w.encounter.crew.lin=7;w.encounter.foe.hp=16;
  const r=createRuntime(map,w);
  assert.equal(fight(r,['lin']).accepted,true);
  tick(r,8);assert.equal(hp(r,'lin'),7);assert.equal(r.observe().encounter.won,false);
  tick(r,1);assert.equal(hp(r,'lin'),0);assert.equal(r.observe().encounter.won,true);
  assert.equal(r.observe().log.filter(e=>e.text.includes(' → ')).length,2);
  const state=r.snapshot();
  assert.equal(validWorld(state),true);
  const next=createRuntime(map,structuredClone(state));
  tick(next,50);assert.equal(hp(next,'lin'),0);
  assert.equal(next.observe().log.filter(e=>e.text.includes(' → ')).length,2);
});
test('formal tick: movement partway through wind-up is observed by due revalidation',()=>{
  const w=drill();place(w,'lin');
  const r=createRuntime(map,w);tick(r,4);
  r.submit({type:'Move',unitIds:['lin'],target:{x:95,z:370}});
  tick(r,4);
  const before=r.snapshot();
  const f=before.encounter.foe;
  assert.equal(before.encounter.pending[OPPONENT_ID].dueTick,9);
  assert.ok(Math.hypot(before.units[0].x-f.x,before.units[0].z-f.z)<4.2);
  tick(r,1);
  assert.equal(r.observe().tick,9);
  assert.equal(hp(r,'lin'),36);
  const after=r.snapshot();
  assert.ok(Math.hypot(after.units[0].x-f.x,after.units[0].z-f.z)>4.2);
  assert.equal(r.observe().log.filter(e=>e.text.includes(' → 林遥')).length,0);
});
test('formal pause freezes combat and stop cancels own queued wind-up without cancelling enemy',()=>{
  const w=drill();place(w,'lin');const r=createRuntime(map,w);
  r.setPaused(true);
  assert.equal(fight(r,['lin'],true).accepted,false);
  assert.equal(fight(r,['lin']).accepted,true);
  tick(r,20);r.advance(100);
  assert.equal(r.observe().tick,0);
  r.setPaused(false);tick(r,1);
  assert.ok(r.snapshot().encounter.pending.lin);
  r.submit({type:'Stop',unitIds:['lin']});
  tick(r,8);
  assert.equal(r.snapshot().encounter.foe.hp,42);
  assert.equal(hp(r,'lin'),29);
});
test('peaceful snapshot stays as before, and optional drill persists separately including wind-up',()=>{
  const calm=createRuntime(map);
  assert.equal(fight(calm,['lin']).reason,'MODE_DISABLED');
  const w=drill();place(w,'lin');const r=createRuntime(map,w);
  fight(r,['lin']);tick(r,1);
  const data=new Map();
  const io={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
  const base=makeRtsStore(io), training=makeRtsStore(io,{drill:true});
  assert.equal(base.save(calm.snapshot()),true);
  assert.equal(base.save(r.snapshot()),false);
  assert.equal(training.save(r.snapshot()),true);
  assert.equal(training.save(calm.snapshot()),false);
  assert.deepEqual([...data.keys()],[RTS_SAVE_KEY,RTS_SAVE_KEY+'.drill']);
  const resumed=createRuntime(map,training.load().world);
  tick(resumed,8);tick(r,8);
  assert.deepEqual(resumed.snapshot(),r.snapshot());
  const forged=r.snapshot();forged.encounter.crew.lin=100;
  assert.equal(validWorld(forged),false);
  assert.equal(training.save(forged),false);
});

test('a due knockdown precedes work completion, frees the tool and preserves staged filter',()=>{
  const w=drill(), filter='campus.quest.filter_core';
  const lin=w.units[0];
  lin.x=w.sites.dorm.x;lin.z=w.sites.dorm.z;
  delete w.sites.dining.stock[filter];
  w.sites.dorm.stock[filter]=1;
  w.sites.dorm.lastSeenStock[filter]=1;
  w.encounter.crew.lin=7;
  place(w,'lin',0,1);
  const r=createRuntime(map,w);r.submit({type:'Build',unitIds:['lin']});
  tick(r,1);
  const midway=r.snapshot();
  assert.ok(midway.tool.ownerTaskId);
  assert.equal(midway.encounter.pending[OPPONENT_ID].dueTick,9);
  // Valid fixture sets the final construction tick to exactly the same tick as the due attack.
  midway.units[0].current.remaining=8;
  const next=createRuntime(map,midway);
  tick(next,8);
  const out=next.snapshot();
  assert.equal(out.encounter.crew.lin,0);
  assert.equal(out.purifier,false);
  assert.equal(out.tool.ownerTaskId,null);
  assert.equal(out.workbenchRecovery[filter],1);
  assert.equal(validWorld(out),true);
});
