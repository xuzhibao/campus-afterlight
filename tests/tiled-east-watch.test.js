import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {prepareTiledWorld,worldFromPixel,tiledLineClear,tiledNavClass,tiledFootFree,wireTiledServices} from '../src/ember/tiled-campus.js';
import {TILED_DISTRIBUTION_POWER} from '../src/ember/tiled-look-distribution.js';
import {EAST_DISTRIBUTION} from '../src/ember/tiled-grid-service.js';
import {tiledRegisterFolio} from '../src/ember/tiled-building-register.js';
import {eastReceipt,eastVisit,signEastWatch,EAST_LAMP,keepEastReceipt,eastOrder} from '../src/ember/tiled-east-watch.js';
import {parseCampusImport} from '../src/ember/import-candidate.js';

const data=name=>JSON.parse(readFileSync(new URL('../public/ember-campus/tiled-r277/'+name,import.meta.url)));
const world=prepareTiledWorld(data('r277-world.json'),data('buildings.json'),data('game-bindings.json'));
const services={shelter:{},clinic:{},stadium:{},library:{},workshop:{},canteen:{}};
wireTiledServices(world,services,{}, {'campus-locker':{},'campus-workshop':{}});
const {nav}=world;
const pad=worldFromPixel(...EAST_LAMP.paverPx),pole=worldFromPixel(...EAST_LAMP.footPx);
const cabinet=worldFromPixel(...EAST_DISTRIBUTION.approachPx);
const desk=[services.workshop.x,services.workshop.z];
const pos=([x,z])=>({x,z});
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const at=from=>({
 active:true,atLamp:distance(from,pole)<=EAST_LAMP.reach&&tiledFootFree(nav,...from)&&tiledLineClear(nav,from,pole),
 atDesk:distance(from,desk)<=EAST_LAMP.deskReach&&tiledFootFree(nav,...from)&&tiledLineClear(nav,from,desk),
});
const active=at(pad),delivery=at(desk);
const grid={site:'east-distribution',state:'restored'};
const cell=qty=>({id:'cell',type:'battery',qty,dur:100,equipped:false});
const fed=()=>({mapId:world.manifest.id,gridService:grid,player:pos(pad),bag:[],pz:{dayNumber:7,clockMinutes:1087.05}});
const linked=()=>({...fed(),fieldNote:{site:'west-relay-255',state:'recorded'},aidCache:{site:'west-stand-aid',state:'issued'},
 westWatch:{site:'west-relay-255',state:'linked',day:7,minute:1042},relayDispatch:{id:'original',tick:37},bag:[cell(2)]});
const succeed=()=>true;
const never=()=>assert.fail('unavailable actions do not write');

test('the original paver sees #627 on the two actual WALK legs; nearby occluded turf does not',()=>{
 const lamp=world.manifest.authoredObjects.find(o=>o.id===EAST_LAMP.id);
 assert.equal(lamp.visible,true);assert.equal(lamp.layerId,EAST_LAMP.layer);assert.equal(lamp.asset.gid,EAST_LAMP.gid);
 assert.deepEqual(lamp.footOpaquePx,EAST_LAMP.footPx);
 assert.deepEqual(TILED_DISTRIBUTION_POWER.receiver.footPx,EAST_LAMP.footPx);
 assert.equal(TILED_DISTRIBUTION_POWER.receiver.sourceLampObjectId,EAST_LAMP.id);
 assert.deepEqual(desk,worldFromPixel(2027,954));
 for(const p of [cabinet,desk,pad,pole])assert.equal(tiledNavClass(nav,...p),0);
 assert.ok(tiledLineClear(nav,cabinet,pad,true)&&tiledLineClear(nav,pad,desk,true));
 assert.equal(distance(cabinet,pad).toFixed(3),'56.744');assert.equal(distance(pad,desk).toFixed(3),'55.961');
 assert.ok(active.atLamp&&delivery.atDesk&&!at(cabinet).atDesk);
 const occluded=worldFromPixel(2312,995);
 assert.ok(distance(occluded,pole)<EAST_LAMP.reach&&tiledFootFree(nav,...occluded)&&!at(occluded).atLamp);
 for(const from of [occluded,cabinet,desk])assert.equal(signEastWatch(fed(),'sign',at(from),never),'unavailable');
});

test('old powered saves can sign once, with no auto receipt or dependence on west patrol',()=>{
 const world=fed(),old=structuredClone(world);
 assert.equal(eastReceipt(world),null);
 assert.equal(eastOrder(eastVisit(world,at(cabinet))).walk,'走到灯下');
 assert.equal(eastVisit(world,active).action,'sign');
 assert.deepEqual(world,old);
 assert.equal(signEastWatch(world,'hand',delivery,never),'unavailable');
 assert.equal(signEastWatch(world,'sign',active,({eastAction})=>keepEastReceipt(world,old,eastAction)),'sign');
 assert.deepEqual(world.eastWatch,{lamp:627,stage:'sighted',day:7,minute:1087});
 const reloaded=JSON.parse(JSON.stringify(world));
 assert.equal(eastVisit(reloaded,active).radio,false);assert.equal(eastOrder(eastVisit(reloaded,active)).walk,'送纸单');
 assert.equal(signEastWatch(reloaded,'sign',active,never),'unavailable');
 assert.equal(signEastWatch(reloaded,'radio',active,never),'unavailable');
 assert.equal(signEastWatch(reloaded,'hand',at(cabinet),never),'unavailable');
 const before=structuredClone(reloaded);
 reloaded.pz.dayNumber=8;reloaded.pz.clockMinutes=2;
 assert.equal(signEastWatch(reloaded,'hand',delivery,({eastAction})=>keepEastReceipt(reloaded,before,eastAction)),'hand');
 assert.deepEqual(reloaded.eastWatch.filed,{day:8,minute:2});
 assert.equal(reloaded.eastWatch.via,'hand');assert.equal(reloaded.westWatch,undefined);
 assert.equal(signEastWatch(reloaded,'hand',delivery,never),'unavailable');
 assert.deepEqual(reloaded.bag,[]);assert.deepEqual(reloaded.gridService,grid);
 const folio=tiledRegisterFolio([],reloaded);
 assert.deepEqual(folio.receipts.map(r=>r[0]),['feeder','east']);
 assert.match(folio.receipts[1][2],/00:02 周衡工坊/);
});

test('west alone cannot sign; no logging while down, driving, away or paused',()=>{
 const off=linked();delete off.gridService;
 for(const s of [off,{...linked(),mapId:'other'}]){
  assert.equal(eastVisit(s,active),null);assert.equal(signEastWatch(s,'sign',active,never),'unavailable');
 }
 for(const flag of ['knockoutPending','fallenSurvivor','drivingVehicleId']){
  const s=linked();s.pz[flag]=true;
  assert.equal(signEastWatch(s,'sign',active,never),'unavailable');
 }
 assert.equal(signEastWatch(fed(),'sign',{...active,active:false},never),'unavailable');
});

test('a one-cell transmission is atomic, single use and preserves the prior western technician',()=>{
 for(const qty of [1,2]){
  const s=linked(),prior=structuredClone(s);
  s.bag=[{...cell(1),id:'fitted',equipped:true},{...cell(1),id:'gear',coreGear:{}},cell(qty)];
  assert.equal(signEastWatch(s,'sign',active,succeed),'sign');
  const snapshot=structuredClone(s);
  assert.equal(eastVisit(s,active).radio,true);assert.deepEqual(s,snapshot);
  for(const ctx of [delivery,at(cabinet),{...active,locked:true},{...active,active:false}])
   assert.equal(signEastWatch(s,'radio',ctx,never),'unavailable');
  assert.equal(signEastWatch(s,'radio',active,({eastAction})=>{
   assert.equal(s.eastWatch.via,'radio');assert.equal(s.bag[2]?.qty??0,qty-1);return keepEastReceipt(s,snapshot,eastAction);
  }),'radio');
  assert.deepEqual(s.bag.slice(0,2),snapshot.bag.slice(0,2));assert.deepEqual(s.relayDispatch,prior.relayDispatch);
  assert.deepEqual(s.westWatch,prior.westWatch);
  const reload=JSON.parse(JSON.stringify(s));
  assert.equal(signEastWatch(reload,'radio',active,never),'unavailable');
  assert.equal(signEastWatch(reload,'hand',delivery,never),'unavailable');
  assert.match(eastOrder(eastVisit(reload,active)).detail,/西台收报/);
  assert.equal(keepEastReceipt(reload,s),true);
  assert.equal(keepEastReceipt(snapshot,s),false);
  assert.equal(keepEastReceipt(prior,s),false);
  assert.equal(keepEastReceipt(s,s,'radio'),false);
 }
});

test('missing or reserved cells keep the free paper route; failed writes preserve prior mirrors',()=>{
 const s=linked(),prior=structuredClone(s);
 assert.equal(signEastWatch(s,'sign',active,()=>false),'not-saved');assert.deepEqual(s,prior);
 assert.equal(signEastWatch(s,'sign',active,succeed),'sign');
 s.rpg={inventory:{battery:2}};const before=structuredClone(s);
 for(const action of ['radio','hand']){
  assert.equal(signEastWatch(s,action,action==='radio'?active:delivery,()=>{s.rpg={inventory:{battery:1}};return false;}),'not-saved');
  assert.deepEqual(s,before);
 }
 for(const bag of [[],[{...cell(1),equipped:true}],[{...cell(1),coreGear:{}}]]){
  const next={...s,bag};
  assert.equal(signEastWatch(next,'radio',active,never),'unavailable');
  assert.equal(signEastWatch(next,'hand',delivery,succeed),'hand');assert.deepEqual(next.bag,bag);
 }
});

test('portable saves require a real local power record, signed time, route and west link only for radio',async()=>{
 const {MudGame}=await import('../src/mud-engine.js');
 const game=new MudGame({seed:7,now:123456});
 game.state.inventory={};
 const s={...fed(),version:3,containers:[],logs:[],options:{},layouts:{},rpg:game.exportSave(123456),
  player:{...pos(pad),health:40,stamina:75,food:80,water:80,infection:0}};
 const parse=state=>parseCampusImport(JSON.stringify({format:'ember-campus-session',version:1,createdAt:123456,state}));
 assert.equal(parse(s).ok,true);signEastWatch(s,'sign',active,succeed);
 assert.deepEqual(parse(s).candidate.state.eastWatch,s.eastWatch);
 signEastWatch(s,'hand',delivery,succeed);const r=s.eastWatch;
 assert.ok(parse(s).ready);
 for(const patch of [{lamp:628},{stage:'sighted'},{via:'slip'},{via:'radio'},{minute:-1},{filed:{day:7,minute:12}},{filed:undefined}])
  assert.equal(parse({...s,eastWatch:{...r,...patch}}).error?.code,'invalid_east_watch');
 for(const next of [{...s,gridService:undefined},{...s,gridService:undefined,mapId:'other'}])
  assert.equal(parse(next).error?.code,'invalid_east_watch');
});

test('the projected call sign clears real lamp glass at walking scale in four oblique headings',async()=>{
 const {calloutSlot}=await import('../src/ember/tiled-callouts.js');
 const {CameraRig}=await import('../src/ember/camera-rig.js');
 const {lampHeadBounds}=await import('../src/ember/tiled-grid-inspect.js');
 for(const [width,height] of [[854,480],[1160,690],[1366,650]]){
  const rig=new CameraRig({clientWidth:width,clientHeight:height});
  rig.target=[pad[0],4,pad[1]];rig.height=86;rig.setAnglePreset('dimetric');
  for(let i=0;i<4;i++){
   const lamp=lampHeadBounds(pt=>rig.project(pt),worldFromPixel);
   const anchor=rig.project([pad[0],6.35,pad[1]]);
   const slot=calloutSlot({...anchor,rank:3,width:122,height:24},[lamp],{width,height});
   assert.ok(slot&&slot.box.bottom<=lamp.top-4);
   rig.turnDimetric();
  }
 }
});
