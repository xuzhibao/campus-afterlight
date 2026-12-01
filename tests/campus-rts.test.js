import assert from 'node:assert/strict';
import { test } from 'node:test';
import fs from 'node:fs/promises';
import { createCampusMap, decodeCampusMap } from '../src/game/sim/campus-map.js';
import { createRuntime, createWorld, validWorld } from '../src/game/sim/campus-rts.js';
import { makeRtsStore, RTS_SAVE_KEY } from '../src/game/persistence/rts-save.js';

const layout = JSON.parse(await fs.readFile(new URL('../src/ember/campus-layout.json',import.meta.url)));
const realMap = await decodeCampusMap(layout.navigation);
const filter='campus.quest.filter_core';
const runtime=()=>createRuntime(realMap);
const order=(r,type,unitIds=['lin'],target={},queue=false)=>r.submit({type,unitIds,target,queue});
const cargo={from:'dining',to:'dorm',item:filter,maxQuantity:1};
const tick=(r,n)=>{for(let i=0;i<n;i++)r.tick();};
const settle=(r,until=()=>false)=>{for(let i=0;i<2500;i++){r.tick();if(until(r.observe()))return;}throw Error('order did not reach expected state');};
const search=(r)=>{order(r,'Search',['lin'],{site:'dining'});settle(r,s=>s.sites[1].seen);};
const haul=(r,ids=['qiao'])=>{order(r,'Haul',ids,cargo);settle(r,s=>s.sites[0].items[filter]===1);};
const unit=(r,id)=>r.observe().units.find(u=>u.id===id);
const memory=()=>{const m=new Map();return{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};

test('campus raster uses source floor/cell bounds and routes between actual entrances',()=>{
  assert.equal(layout.navigation.width,391);
  assert.equal(layout.navigation.height,541);
  const w=createWorld(), p=realMap.route(w.sites.dorm,w.sites.dining);
  assert.equal(p.status,'complete');
  assert.ok(p.path.length>100);
  assert.ok(p.path.every(realMap.isWalkable));
  assert.deepEqual(p.path.at(-1),{x:w.sites.dining.x,z:w.sites.dining.z});
  assert.equal(realMap.route(w.sites.dorm,{x:108,z:351}).status,'blocked');
});
test('route cannot diagonally cut an orthogonal corner',()=>{
  const cells=new Uint8Array(25);cells[2+1*5]=1;cells[1+2*5]=1;
  const map=createCampusMap({origin:[0,0],width:5,height:5,cell:1},cells);
  assert.notEqual(map.route({x:1.5,z:1.5},{x:2.5,z:2.5}).status,'complete');
});
test('one moving unit and three moving units share exactly 1200 ticks and six minutes',()=>{
  for(const ids of [['lin'],['lin','qiao','yu']]){
    const r=runtime();order(r,'Move',ids,{x:100,z:372});
    for(let i=0;i<1200;i++)r.advance(.05);
    assert.equal(r.observe().tick,1200);
    assert.equal(r.observe().gameMinutes,966);
  }
});
test('pause queues commands without mutation and drops accumulated wall time',()=>{
  const r=runtime();
  r.advance(.02);r.setPaused(true);
  order(r,'Search',['lin'],{site:'dining'});
  r.advance(6000);r.tick();
  assert.equal(r.observe().tick,0);
  assert.equal(r.observe().units[0].current,null);
  r.setPaused(false);r.advance(.031);assert.equal(r.observe().tick,0);
  r.advance(.02);assert.equal(r.observe().tick,1);
  assert.equal(r.observe().units[0].current,'Search');
});
test('observer does not know/search remote cargo or reveal an unknown stock',()=>{
  const r=runtime(); assert.equal(r.observe().sites[1].items,null);
  order(r,'Haul',['lin'],cargo);tick(r,10);
  assert.equal(unit(r,'lin').last,'先搜索物资来源');
  assert.equal(r.snapshot().sites.dining.stock[filter],1);
  assert.equal(r.observe().sites[1].items,null);
  search(r); assert.equal(r.observe().sites[1].items[filter],1);
});
test('one filter physically changes owner twice, under command-wide length limit',()=>{
  const r=runtime();search(r);
  assert.ok(order(r,'Haul',['lin','qiao'],cargo).accepted);
  settle(r,s=>s.units.some(u=>u.cargo[filter]===1));
  assert.equal(r.snapshot().sites.dining.stock[filter],undefined);
  assert.equal(r.snapshot().sites.dorm.stock[filter],undefined);
  assert.equal(r.observe().units.reduce((n,u)=>n+(u.cargo[filter]||0),0),1);
  settle(r,s=>s.sites[0].items[filter]===1);
  assert.equal(r.observe().units.reduce((n,u)=>n+(u.cargo[filter]||0),0),0);
  assert.equal(r.observe().sites[0].items[filter],1);
});
test('carry cancellation preserves ownership; saved haul can be resumed and unloaded',()=>{
  const r=runtime();search(r);order(r,'Haul',['lin'],cargo);
  settle(r,s=>s.units[0].cargo[filter]===1);
  const s=memory(), save=makeRtsStore(s);
  assert.equal(save.save(r.snapshot()),true);
  const next=createRuntime(realMap,save.load().world);
  order(next,'Stop',['lin']);tick(next,1);
  assert.equal(unit(next,'lin').cargo[filter],1);
  assert.equal(next.observe().sites[0].items[filter],undefined);
  order(next,'Haul',['lin'],cargo);
  settle(next,w=>w.sites[0].items[filter]===1);
  assert.equal(unit(next,'lin').cargo[filter],undefined);
});
test('install requires on-site transfer, exclusive tool, work time, and finite source water',()=>{
  const r=runtime();order(r,'Build',['yu']);tick(r,30);assert.equal(r.observe().purifier,false);
  search(r);haul(r);
  order(r,'Build',['qiao','yu']);
  settle(r,()=>r.snapshot().tool.ownerTaskId!==null);
  assert.equal(r.observe().purifier,false);
  assert.equal(r.snapshot().sites.dorm.stock[filter],undefined);
  const w=JSON.parse(JSON.stringify(r.snapshot()));assert.ok(validWorld(w));
  const next=createRuntime(realMap,w);
  settle(next,s=>s.purifier);
  const installed=next.snapshot().installedAtTick;
  order(next,'Build',['yu']);tick(next,40);assert.equal(next.snapshot().installedAtTick,installed);
  order(next,'Purify',['qiao']);
  settle(next,s=>s.sites[0].items.water===1);
  assert.equal(next.observe().sites[0].items.dirty_water,1);
});
test('queued moves remain ordered and invalid units do not stop valid units',()=>{
  const r=runtime();
  order(r,'Move',['lin','not-a-unit'],{x:92,z:370});
  order(r,'Move',['lin'],{x:86,z:370},true);tick(r,1);
  assert.equal(unit(r,'lin').queued,1);
  settle(r,()=>unit(r,'lin').current===null && unit(r,'lin').x===86);
  assert.ok(r.observe().log.some(e=>e.text.includes('未知队员')));
});
test('invalid orders do not reserve identity or mutate, and stale valid identities cannot replay',()=>{
  const r=runtime();
  const before=r.snapshot();
  assert.equal(order(r,'Haul',['qiao'],{...cargo,maxQuantity:0}).accepted,false);
  assert.deepEqual(r.snapshot(),before);
  order(r,'Move',['lin'],{x:100,z:370});
  const pending=r.snapshot();
  pending.pending.push(pending.pending[0]);const next=createRuntime(realMap,pending);
  tick(next,1);
  assert.equal(next.observe().units[0].queued,0);
});
test('RTS keys leave legacy keys untouched and recover corrupt primary from validated backup',()=>{
  const io=memory();io.setItem('old-campus-save','KEEP');
  const st=makeRtsStore(io),r=runtime();
  assert.equal(st.save(r.snapshot()),true);
  r.tick();assert.equal(st.save(r.snapshot()),true);
  io.setItem(RTS_SAVE_KEY,'{');
  assert.equal(st.load().recovered,true);
  assert.equal(st.load().world.tick,0);
  assert.equal(io.getItem('old-campus-save'),'KEEP');
  assert.equal(st.save({broken:true}),false);
  assert.equal(io.getItem(RTS_SAVE_KEY),'{');
});
test('malformed active orders or missing reservation links do not load or overwrite data',()=>{
  const r=runtime();search(r);order(r,'Haul',['qiao'],cargo);tick(r,1);
  const valid=r.snapshot();
  assert.equal(validWorld(valid),true);
  for(const edit of [
    w=>{w.units[1].current.target={};},
    w=>{delete w.units[1].current.commandId;},
    w=>{w.ledgers={};},
    w=>{w.sites.dining.id='dorm';},
    w=>{w.tool.ownerTaskId=w.units[1].current.id;},
    w=>{w.sites.dorm.stock[filter]=1;},
  ]){
    const w=structuredClone(valid);edit(w);
    assert.equal(validWorld(w),false);
    const io=memory();
    io.setItem(RTS_SAVE_KEY,JSON.stringify(w));
    assert.equal(makeRtsStore(io).load().ok,false);
    assert.equal(makeRtsStore(io).save(w),false);
    assert.throws(()=>createRuntime(realMap,w),/Invalid/);
  }
});
test('saved running state resumes deterministically; Stop does not revive an old order',()=>{
  const r=runtime();search(r);order(r,'Haul',['qiao'],cargo);
  tick(r,37);
  const next=createRuntime(realMap,JSON.parse(JSON.stringify(r.snapshot())));
  for(const game of [r,next]){
    settle(game,s=>s.sites[0].items[filter]===1);
    order(game,'Move',['lin'],{x:-146,z:474});
    order(game,'Move',['lin'],{x:-152,z:476},true);
    order(game,'Stop',['lin']);
    tick(game,5);
    assert.equal(unit(game,'lin').current,null);
    assert.equal(unit(game,'lin').queued,0);
  }
  assert.deepEqual(next.snapshot(),r.snapshot());
});
test('cancelled installation leaves materials at workshop until recovered on site',()=>{
  const r=runtime();search(r);haul(r);
  order(r,'Build',['yu']);
  settle(r,()=>r.snapshot().tool.ownerTaskId!==null);
  order(r,'Stop',['yu']);tick(r,1);
  assert.equal(r.observe().purifier,false);
  assert.equal(r.observe().sites[0].items[filter],undefined);
  assert.equal(r.observe().recovery[filter],1);
  assert.equal(r.snapshot().tool.ownerTaskId,null);
  assert.equal(validWorld(r.snapshot()),true);
  order(r,'Recover',['lin']);
  settle(r,s=>Object.keys(s.recovery).length===0);
  assert.equal(r.observe().sites[0].items[filter],1);
});
