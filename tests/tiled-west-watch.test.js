import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {prepareTiledWorld,TILED_ID,worldFromPixel} from '../src/ember/tiled-campus.js';
import {dispatchRelay,makeRelayClock,makeRelayRoute,relayObservation} from '../src/ember/tiled-relay-dispatch.js';
import {WEST_CALL,linkWestWatch,tuneWestCall,westBrief,westPhase,westWatchLinked} from '../src/ember/tiled-west-watch.js';
import {tiledRegisterFolio} from '../src/ember/tiled-building-register.js';
const world=prepareTiledWorld(JSON.parse(readFileSync(new URL('../public/ember-campus/tiled-r277/r277-world.json',import.meta.url))));
const [x,z]=worldFromPixel(386,2858),relay={x,z},ctx={outdoor:true,walkable:true};
const route=makeRelayRoute(world,(a,b,u,v)=>[[u,v]]);
const fresh=()=>({mapId:TILED_ID,player:{x,z},pz:{dayNumber:7,clockMinutes:1080.5},bag:[{type:'medkit',qty:2}]});
const note={site:'west-relay-255',state:'recorded'},tin={site:'west-stand-aid',state:'issued'};
const ready=()=>({...fresh(),fieldNote:note,aidCache:tin});
test('west radio is a directional three-tone lock, not a timer or one key',()=>{
 let prefix=[];prefix=tuneWestCall(prefix,3);assert.deepEqual(prefix,[]);
 prefix=tuneWestCall(prefix,1);assert.deepEqual(prefix,[1]);assert.deepEqual(tuneWestCall(prefix,2),[]);
 prefix=tuneWestCall(prefix,3);assert.deepEqual(prefix,[1,3]);
 const locked=tuneWestCall(prefix,2);assert.deepEqual(locked,WEST_CALL);
 assert.equal(locked,tuneWestCall(locked,3));
});
test('old receipts work in either order and must match both native fixtures',()=>{
 const s=fresh();
 assert.equal(westPhase(s),'slip');
 s.aidCache=tin;assert.equal(westPhase(s),'slip');
 s.fieldNote=note;assert.equal(westPhase(s),'tune');
 delete s.aidCache;assert.equal(westPhase(s),'tin');
 assert.match(westBrief('tin',null,{phase:'full'})[2],/背包/);
 for(const bad of [{fieldNote:null},{aidCache:null},{aidCache:{...tin,state:'ready'}},{mapId:'other'},{pz:{fallenSurvivor:{}}},{pz:{knockoutPending:true}}]){
  const s={...ready(),...bad};assert.equal(linkWestWatch(s,relay,ctx,WEST_CALL,route,()=>assert.fail()),false);
  assert.equal(westWatchLinked(s),false);
 }
});
test('far, blocked, indoor, off-tone and interrupted takes neither issue a new order nor change inventory',()=>{
 for(const [at,where,tune] of [[{x:x+3,z},ctx,WEST_CALL],[relay,{...ctx,walkable:false},WEST_CALL],[relay,{...ctx,outdoor:false},WEST_CALL],[relay,ctx,[1,3]],[relay,ctx,[3,1,2]]]){
  const s=ready(),before=structuredClone(s);
  assert.equal(linkWestWatch(s,at,where,tune,route,()=>assert.fail()),false);
  assert.deepEqual(s,before);
 }
 const s=ready();assert.equal(linkWestWatch(s,relay,ctx,WEST_CALL,route,()=>false),false);assert.deepEqual(s,ready());
});
test('link dispatches a real west patrol once and reopens the signed chapter after reload',()=>{
 const s=ready();let disk=null;
 assert.ok(linkWestWatch(s,relay,ctx,WEST_CALL,route,({issueRelay})=>{
  assert.ok(issueRelay);disk=JSON.stringify(s);return true;
 }));
 const r=JSON.parse(disk);
 assert.equal(westPhase(r),'filed');assert.equal(r.westWatch.minute,1080);
 assert.deepEqual(r.player,{x,z});assert.deepEqual(r.bag,s.bag);assert.equal(r.gridService,undefined);
 assert.equal(relayObservation(r.relayDispatch,route).stage,'outbound');
 assert.equal(linkWestWatch(r,relay,ctx,WEST_CALL,route,()=>assert.fail()),false);
 assert.deepEqual(tiledRegisterFolio([],r).receipts.map(v=>v[0]),['relay','stand','watch']);
 const step=makeRelayClock();while(step(r,route,.1)){}
 assert.equal(relayObservation(r.relayDispatch,route).stage,'filed');
 assert.equal(dispatchRelay(r,route),false);assert.equal(westWatchLinked(r),true);
 assert.equal(westWatchLinked({...r,westWatch:{...r.westWatch,minute:1440}}),false);
});
test('a manual M assignment survives the radio call in transit and after return',()=>{
 for(const tick of [0,45,route.total]){
  const s=ready();dispatchRelay(s,route);s.relayDispatch.tick=tick;
  const old=structuredClone(s.relayDispatch);
  assert.equal(linkWestWatch(s,relay,ctx,WEST_CALL,route,()=>false),false);
  assert.deepEqual(s.relayDispatch,old);
  assert.ok(linkWestWatch(s,relay,ctx,WEST_CALL,route,({issueRelay})=>!issueRelay));assert.deepEqual(s.relayDispatch,old);
 }
});
