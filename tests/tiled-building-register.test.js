import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {prepareTiledWorld,tiledDoorReachable} from '../src/ember/tiled-campus.js';
import {tiledBuildingOrders} from '../src/ember/tiled-building-orders.js';
import {CameraRig} from '../src/ember/camera-rig.js';
import {tiledRegisterSites,tiledRegisterFolio,latestRegisterReceipt,tiledRegisterEntry,frameTiledBuilding} from '../src/ember/tiled-building-register.js';

const read=id=>JSON.parse(readFileSync(new URL('../public/ember-campus/tiled-r277/'+id+'.json',import.meta.url)));
const world=prepareTiledWorld(read('r277-world'),read('buildings'),read('game-bindings'));
const sites=tiledRegisterSites(world.buildings),site=id=>sites.find(s=>s.b.id===id);
const keys=r=>r.orders.map(([key])=>key);
const near=b=>({x:b.entrance[0],z:b.entrance[2]});

test('33 source volumes form 16 named register locations; 07A and B share the one authored building',()=>{
 assert.equal(world.buildings.length,33);
 assert.equal(sites.length,16);
 assert.deepEqual(sites.filter(s=>s.b.playableInterior).map(s=>s.b.id),['dorm-08','dining-01']);
 assert.deepEqual(sites.filter(s=>s.b.id.startsWith('dorm-07')).map(s=>s.b.tmxObjectId),[363]);
 const seven=tiledRegisterEntry(world.nav,site('dorm-07'),world.start);
 assert.match(seven.note,/07A、07B 楼门关闭/);
 for(const s of sites.filter(s=>!s.b.playableInterior)){
  const p=near(s.b),row=tiledRegisterEntry(world.nav,s,p,{barricade:{planks:3,maxPlanks:4,scavengedFloors:2}});
  assert.doesNotMatch(row.note,/搜|板|\d\s*[F层]|开放/);
  assert.ok(keys(row).every(k=>['focus','outside'].includes(k)));
  assert.ok(keys(row).includes('focus'));
  assert.ok(keys(row).every(k=>tiledBuildingOrders(world.nav,s.b,p).some(([right])=>right===k)));
  if(s.compound){
   assert.deepEqual(keys(row),['focus']);
   for(const b of world.buildings.filter(b=>b.clusterId===s.b.clusterId)){
    assert.ok(b.bounds[0]>=s.frame.x-s.frame.w/2-1e-5&&b.bounds[2]<=s.frame.x+s.frame.w/2+1e-5);
    assert.ok(b.bounds[1]>=s.frame.z-s.frame.d/2-1e-5&&b.bounds[3]<=s.frame.z+s.frame.d/2+1e-5);
   }
  }
 }
});

test('B, E and the world menu agree at both bound doors; the food register uses real counters, the study its own receipt',()=>{
 for(const id of ['dorm-08','dining-01']){
  const s=site(id),b=s.b;
  for(const p of [world.start,near(b),{x:b.x,z:b.bounds[1]-.5}]){
   const row=tiledRegisterEntry(world.nav,s,p,{barricade:{planks:2,maxPlanks:4,scavengedFloors:1},searched:true});
   assert.deepEqual(keys(row),tiledBuildingOrders(world.nav,b,p).map(([key])=>key).filter(k=>k!=='mark'));
   assert.equal(keys(row).includes('enter'),tiledDoorReachable(world.nav,b,p));
   if(id==='dining-01'){
    assert.match(row.note,/门板 2\/4 · 已搜 1\/3 层/);
    assert.equal(keys(row).includes('brace'),tiledDoorReachable(world.nav,b,p));
   }else{
    assert.match(row.note,/一楼书房.*衣柜已搜空/);
    assert.doesNotMatch(row.note,/防暴板|已搜 \d|6F/);
    assert.doesNotMatch(tiledRegisterEntry(world.nav,s,p).note,/搜空/);
   }
  }
 }
});
test('indoors the campus register never moves the camera beyond the room or sends cross-campus orders',()=>{
 for(const s of sites)assert.deepEqual(tiledRegisterEntry(world.nav,s,near(s.b),{inside:true}).orders,[]);
});

test('looking at a building preserves the active bearing and fits the entire site in all five play views',()=>{
 for(const s of sites){
  for(const [width,height] of [[854,480],[1366,768]]){
   for(let angle=0;angle<5;angle++){
    const rig=new CameraRig({clientWidth:width,clientHeight:height});
    rig.setAnglePreset(angle===0?'north':'dimetric');
    for(let q=1;q<angle;q++)rig.turnDimetric();
    const orientation=[rig.yaw,rig.pitch,rig.anglePreset,rig.dimetricIndex];
    const b=s.frame;
    frameTiledBuilding(rig,b);
    assert.deepEqual([rig.yaw,rig.pitch,rig.anglePreset,rig.dimetricIndex],orientation);
    for(const x of [b.x-b.w/2,b.x+b.w/2])for(const z of [b.z-b.d/2,b.z+b.d/2])for(const y of [3.25,3.25+b.h]){
     const p=rig.project([x,y,z]);
     assert.ok(p.x>width*.05&&p.x<width*.95&&p.y>height*.05&&p.y<height*.95,s.b.id);
    }
   }
  }
 }
});

test('the printed index describes the named register rows, not the raw roof count',()=>{
 const state={mapId:'ember-campus-r277',get pz(){throw Error('register accessed the live simulation');}};
 const head=tiledRegisterFolio(sites,state);
 assert.deepEqual(head,{places:16,open:2,receipts:[]});
 assert.deepEqual(tiledRegisterFolio(sites.filter(s=>s.b.id==='dorm-07'),state),{places:1,open:0,receipts:[]});
});
test('only the local, map-bound action records can fill the duty notes',()=>{
 const state={mapId:'ember-campus-r277',pz:{zombies:[{hp:1}],kills:42},fieldNote:{site:'west-relay-255',state:'recorded'},aidCache:{site:'west-stand-aid',state:'ready'},gridService:{site:'wrong',state:'restored'}};
 const ids=()=>tiledRegisterFolio(sites,state).receipts.map(([id])=>id);
 assert.deepEqual(ids(),['relay']);
 state.aidCache.state='issued';state.dormStudy={site:'dorm-08-study',state:'searched'};state.gridService.site='east-distribution';
 assert.deepEqual(ids(),['relay','stand','study','feeder']);
 state.pz.zombies.push({hp:99});state.pz.kills=120;state.player={x:-77,z:10};assert.deepEqual(ids(),['relay','stand','study','feeder']);
 state.mapId='other-campus';assert.deepEqual(ids(),[]);
});

test('a single B lookup for each compound records its actual outdoor status, retaining focus-only orders',()=>{
 const all=sites.filter(s=>s.compound);
 assert.equal(all.length,6);
 for(const s of all){
  for(const inside of [false,true]){
   const row=tiledRegisterEntry(world.nav,s,near(s.b),{inside});
   assert.equal(row.note,s.b.clusterId==='west-grandstand'?'北侧 A 段 · 南侧 B 段':'楼门封闭 · 沿外墙巡察');
   assert.deepEqual(keys(row),inside?[]:['focus']);
  }
 }
});

test('the brass tab appears only for an actual filed shift, not for restored power or an unsigned visit',()=>{
 const s={mapId:'ember-campus-r277'};
 const latest=()=>latestRegisterReceipt(s);
 assert.equal(latest(),null);
 s.gridService={site:'east-distribution',state:'restored'};
 assert.equal(latest(),null);
 s.eastWatch={lamp:627,stage:'sighted',day:1,minute:970};
 assert.equal(latest(),null);
 Object.assign(s.eastWatch,{stage:'filed',via:'hand',filed:{day:1,minute:977}});
 assert.equal(latest(),'east');
 const reopened=JSON.parse(JSON.stringify(s));
 assert.equal(latestRegisterReceipt(reopened),'east');
 assert.deepEqual(tiledRegisterFolio(sites,reopened).receipts.map(r=>r[0]),['feeder','east']);
 assert.deepEqual(reopened,s);
 s.eastWatch.via='radio'; // no linked western receiver
 assert.equal(latest(),null);
 s.eastWatch.via='hand';s.eastWatch.filed.minute=969;
 assert.equal(latest(),null);
});

test('receipt shortcut uses the latest validated day and signing minute independently of book order',()=>{
 const s={mapId:'ember-campus-r277',fieldNote:{site:'west-relay-255',state:'recorded'},
  aidCache:{site:'west-stand-aid',state:'issued'},
  westWatch:{site:'west-relay-255',state:'linked',day:1,minute:1312}};
 assert.equal(latestRegisterReceipt(s),'watch');
 s.gridService={site:'east-distribution',state:'restored'};
 s.eastWatch={lamp:627,stage:'sighted',day:1,minute:1320};
 assert.equal(latestRegisterReceipt(s),'watch');
 Object.assign(s.eastWatch,{stage:'filed',via:'radio',filed:{day:1,minute:1320}});
 assert.equal(latestRegisterReceipt(s),'east');
 const order=()=>tiledRegisterFolio(sites,s).receipts.map(r=>r[0]);
 assert.deepEqual(order(),['relay','stand','watch','feeder','east']);
 s.eastWatch.via='hand';
 s.westWatch.minute=1321;
 assert.equal(latestRegisterReceipt(s),'watch');
 assert.deepEqual(order(),['relay','stand','watch','feeder','east']);
 s.eastWatch.filed={day:2,minute:10};
 assert.equal(latestRegisterReceipt(s),'east');
 s.mapId='other-campus';
 assert.equal(latestRegisterReceipt(s),null);
});
