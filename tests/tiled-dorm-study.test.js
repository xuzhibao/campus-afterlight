import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {tiledNavClass,tiledDoorReachable,worldFromPixel,prepareTiledWorld} from '../src/ember/tiled-campus.js';
import {DORM_STUDY,isDormStudy,dormStudySearched,searchDormStudy} from '../src/ember/tiled-dorm-study.js';
import {TILED_DORM_THRESHOLD_ART,TILED_DORM_THRESHOLD_PARTS} from '../src/ember/tiled-look-dorm-threshold.js';
import {ALL_SCENES_ATLAS,createIndoorScene} from '../src/ember/pz-interiors.js';
const read=p=>JSON.parse(readFileSync(new URL('../public/ember-campus/tiled-r277/'+p,import.meta.url),'utf8'));
const raw=read('r277-world.json'),world=prepareTiledWorld(raw,read('buildings.json'),read('game-bindings.json'));
const dorm=world.getBuilding('dorm-08'),[x,,z]=dorm.entrance;
const actor=(x=0,z=0)=>({mapId:'ember-campus-r277',player:{x,z},bag:[{id:'carry',type:'bandage',qty:4}]});
const scene={buildingId:'dorm-08',floor:1,roomMode:'living'};
const wardrobe={id:'study-wardrobe',x:0,z:0};
const makeItem=(type,qty)=>({id:type,type,qty,dur:100,equipped:false});
const search=(s,options={},at=scene,prop=wardrobe)=>searchDormStudy(s,at,prop,{canCarry:true,makeItem,commit:()=>true,...options});

test('08 authored south threshold, local WALK reach and existing living room are different verified coordinates',()=>{
 assert.deepEqual(dorm.entryVisualPx,[1384,3483]);
 assert.deepEqual(dorm.entrance,[...worldFromPixel(1384,3494).slice(0,1),3.25,worldFromPixel(1384,3494)[1]]);
 assert.equal(tiledNavClass(world.nav,...worldFromPixel(...dorm.entryVisualPx)),2);
 assert.equal(tiledDoorReachable(world.nav,dorm,{x,z}),true);
 assert.equal(tiledDoorReachable(world.nav,dorm,{x,z:z+3.21}),false);
 assert.equal(tiledDoorReachable(world.nav,dorm,{x,z:z-3}),false);
 assert.equal(dorm.openFloors,1);
 assert.equal(raw.authoredObjects.find(o=>o.id===1236).layerId,513);
 assert.equal(ALL_SCENES_ATLAS.find(s=>s.id==='indoor_living').buildingId,'dorm-08');
 const existing=createIndoorScene(dorm,1,undefined,0,null,'living');
 assert.ok(existing.props.some(p=>p.id===DORM_STUDY.prop&&p.kind==='loot'));
 assert.ok(existing.props.some(p=>p.kind==='exit'));
});
test('registered old-stone door relief adds no walk cell collision and preserves the living entry',()=>{
 assert.ok(TILED_DORM_THRESHOLD_ART);
 for(const g of TILED_DORM_THRESHOLD_PARTS){
  const [a,b,c,d]=g.boxPx;
  for(const xx of [a,c])for(const zz of [b,d])assert.equal(tiledNavClass(world.nav,...worldFromPixel(xx,zz)),2);
 }
 for(const dx of [-6.5,6.5])for(const dz of [-1.15,1.15])
  assert.equal(tiledNavClass(world.nav,...worldFromPixel(DORM_STUDY.oldBoardPx[0]+dx,DORM_STUDY.oldBoardPx[1]+dz)),2);
 assert.equal(world.tactical.length,6);
 assert.equal(world.getBuilding('dining-01').playableInterior,true);
});
test('closet searched only once, exact actual inventory yield survives reopening even after manual use',()=>{
 const s=actor(),before=s.bag;
 assert.equal(search(s,{commit:()=>{assert.equal(s.bag[0].qty,6);assert.equal(s.bag[1].type,'book');return true;}}),'searched');
 assert.equal(before[0].qty,4);
 assert.deepEqual(s.dormStudy,{site:'dorm-08-study',state:'searched'});
 const disk=JSON.parse(JSON.stringify(s));disk.bag=disk.bag.filter(x=>x.type!=='book');
 assert.equal(dormStudySearched(disk),true);
 assert.equal(search(disk,{commit:()=>{throw Error('must not write');}}),'already-searched');
 assert.equal(search({...s,mapId:'legacy'}),'out-of-reach');
});
test('closet rejects wrong scene, prop, too far, full pack and failed write without changing bag or receipt',()=>{
 const s=actor(),bag=s.bag;
 assert.ok(isDormStudy(scene));
 assert.equal(search(s,{}, {...scene,floor:2}),'out-of-reach');
 assert.equal(search(s,{}, {...scene,roomMode:'bathroom'}),'out-of-reach');
 assert.equal(search(s,{},scene,{...wardrobe,id:'other'}),'out-of-reach');
 assert.equal(search(actor(4,0)),'out-of-reach');
 assert.equal(search(s,{canCarry:false}),'pack-unavailable');
 assert.equal(search(s,{commit:()=>false}),'save-unavailable');
 assert.equal(search(s,{commit:()=>{throw Error('blocked');}}),'save-unavailable');
 assert.equal(s.bag,bag);assert.equal(s.bag[0].qty,4);assert.equal(s.dormStudy,undefined);
});
