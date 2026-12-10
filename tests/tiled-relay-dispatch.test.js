import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {prepareTiledWorld,tiledLineClear,tiledNavClass,worldFromPixel,TILED_ID} from '../src/ember/tiled-campus.js';
import {makeRelayRoute,dispatchRelay,makeRelayClock,relayObservation,reconcileRelaySave} from '../src/ember/tiled-relay-dispatch.js';
const manifest=JSON.parse(readFileSync(new URL('../public/ember-campus/tiled-r277/r277-world.json',import.meta.url)));
const world=prepareTiledWorld(manifest);
const route=makeRelayRoute(world,(x,z,dx,dz)=>[[dx,dz]]);
test('western duty uses #351 and the true WALK pad of authored relay #255; never shortcuts blocked cells',()=>{
 assert.ok(route);const [a,b]=route.nodes;
 assert.deepEqual(a,[world.start.x+1.2,world.start.z-.8]);assert.ok(Math.hypot(a[0]-world.start.x,a[1]-world.start.z)>1);
 assert.deepEqual(b,worldFromPixel(386,2858));assert.ok(tiledLineClear(world.nav,a,b));
 assert.ok(route.length>10&&route.length<13);
 assert.equal(makeRelayRoute(world,()=>[[0,0],b]),null);
 assert.equal(makeRelayRoute({...world,manifest:{...manifest,authoredObjects:[]}},()=>[b]),null);
});
test('one order under both controls, physical approach, timed check, return, exact mid-route reload, one receipt',()=>{
 const state={mapId:TILED_ID,player:{x:8,z:10}},step=makeRelayClock();
 assert.equal(relayObservation(null,route).stage,'waiting');
 assert.ok(dispatchRelay(state,route));assert.equal(dispatchRelay(state,route),false);
 let receipt=0;const complete=(s,r,clock)=>{while(clock(s,r,.05)){const u=relayObservation(s.relayDispatch,r);assert.notEqual(tiledNavClass(world.nav,u.x,u.z),2);if(u.stage==='filed')receipt++;}};
 for(let i=0;i<22;++i)step(state,route,.05);
 const current=relayObservation(state.relayDispatch,route),saved=JSON.parse(JSON.stringify(state));
 assert.equal(current.stage,'outbound');assert.ok(current.travelled>1);
 state.player={x:11,z:14};assert.deepEqual(current,relayObservation(state.relayDispatch,route));
 assert.equal(dispatchRelay(saved,route),false);const second=makeRelayClock();
 assert.deepEqual(relayObservation(saved.relayDispatch,route),current);
 while(saved.relayDispatch.tick<route.move)second(saved,route,.05);
 const at=relayObservation(saved.relayDispatch,route);
 assert.equal(at.stage,'inspect');assert.deepEqual([at.x,at.z],route.nodes.at(-1));
 for(let i=0;i<64;++i)second(saved,route,.05);
 assert.equal(relayObservation(saved.relayDispatch,route).stage,'homebound');
 complete(saved,route,second);const end=relayObservation(saved.relayDispatch,route);
 assert.equal(receipt,1);assert.deepEqual([end.x,end.z],route.nodes[0]);assert.equal(end.travelled,2*route.length);
 const restored=JSON.parse(JSON.stringify(saved));assert.ok(!dispatchRelay(restored,route));assert.ok(!second(restored,route,.25));
 assert.equal(restored.fieldNote,undefined);assert.equal(restored.gridService,undefined);
});
test('legacy untouched and no offline catch-up or foreign observations',()=>{
 const legacy={mapId:'legacy'};assert.equal(dispatchRelay(legacy,route),false);assert.equal(legacy.relayDispatch,undefined);
 const s={mapId:TILED_ID};dispatchRelay(s,route);makeRelayClock()(s,route,86400);assert.equal(s.relayDispatch.tick,5);
 assert.equal(relayObservation({id:'outside',tick:0},route),null);
 assert.equal(relayObservation({id:s.relayDispatch.id,tick:route.total+1},route),null);
});

test('stale tab retains independent hero changes and never rewinds or reissues a known order',()=>{
 const current={mapId:TILED_ID,logs:[{text:'西巡 01：已回所'},{text:'私人旧事'}]},next={mapId:TILED_ID,player:{x:8},logs:[{text:'新来信'}]};
 dispatchRelay(current,route);current.relayDispatch.tick=route.total;
 assert.ok(reconcileRelaySave(next,current,route));
 assert.deepEqual(next.relayDispatch,current.relayDispatch);assert.equal(next.player.x,8);
 assert.deepEqual(next.logs.map(x=>x.text),['西巡 01：已回所','新来信']);
 assert.equal(reconcileRelaySave(next,current,route,{newOrder:true}),false);assert.equal(next.logs.length,2);
});
