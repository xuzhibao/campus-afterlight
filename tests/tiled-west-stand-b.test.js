import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {STAND_B_SOURCE} from '../src/ember/tiled-stand-b-registration.js';
import {makeWestStandB,westStandFeet,STAND_B_ID,STAND_B_ART,isWestStandCase} from '../src/ember/tiled-look-stand-b.js';
import {makeTiledContactField} from '../src/ember/tiled-light.js';
import {makeBox,mapLayerVisible} from '../src/ember/renderer.js';
import {prepareTiledWorld,worldFromPixel,buildTiledModel,tiledNavClass,WALK,tiledFootFree} from '../src/ember/tiled-campus.js';
const read=f=>JSON.parse(readFileSync(new URL('../public/ember-campus/tiled-r277/'+f,import.meta.url)));
const world=prepareTiledWorld(read('r277-world.json'),read('buildings.json'),read('game-bindings.json'));
const mesh=makeWestStandB((x,z)=>[x*.2,z*.2]); // origin translated to (0,0), still in metres
const highAt=(x,z)=>{
 x*=.2;z*=.2;const heights=[];
 for(const g of mesh.groups.filter(g=>g.tiledMaterial===2))for(let i=0;i<g.idx.length;i+=3){
   const [a,b,c]=[0,1,2].map(k=>Array.from(g.pos.subarray(g.idx[i+k]*3,g.idx[i+k]*3+3)));
   const den=(b[2]-c[2])*(a[0]-c[0])+(c[0]-b[0])*(a[2]-c[2]);if(Math.abs(den)<1e-6)continue;
   const u=((b[2]-c[2])*(x-c[0])+(c[0]-b[0])*(z-c[2]))/den;
   const v=((c[2]-a[2])*(x-c[0])+(a[0]-c[0])*(z-c[2]))/den;
   if(u>=0&&v>=0&&u+v<=1)heights.push(u*a[1]+v*b[1]+(1-u-v)*c[1]);
 }
 return Math.max(...heights);
};
test('the two R09 stamps retain their individual intact and stripped seats and the four R68 base features between them',()=>{
 assert.deepEqual(STAND_B_SOURCE.objects.map(o=>o[0]),[465,466,474,831,832,833,834,835,963,1146,1147,1148,1149]);
 assert.deepEqual([mesh.stats.occupied,mesh.stats.missing,mesh.stats.middleMounts,mesh.stats.seatRepairs,mesh.stats.sheds],[54,10,4,3,2]);
 const a=STAND_B_SOURCE.seatMarks.filter(m=>m[0]===465);const b=STAND_B_SOURCE.seatMarks.filter(m=>m[0]===466);
 assert.equal(a.length,32);assert.deepEqual(b.map(m=>[m[1],m[2],m[3],m[4]-6,m[5]-124]),a.map(m=>m.slice(1)));
 for(const c of [0,1,2,3])assert.ok(Math.abs(highAt(571+c*10,2667)-(3+.66+(3-c)*.68))<.006);
 assert.equal(highAt(531,2700),-Infinity); // former solid box; the concourse is open
});
test('all 72 surveyed footings meet original blocked ground, the installed catwalk is closed, and the west aid route remains outside them',()=>{
 const p=westStandFeet();assert.equal(p.length,72);
 for(const [a,b,c,d] of p)for(const x of [a,c])for(const z of [b,d])assert.equal(tiledNavClass(world.nav,...worldFromPixel(x,z)),2);
 for(const z of [2608,2704,2800])assert.ok(tiledFootFree(world.nav,...worldFromPixel(438,z)));
 const reg=world.getBuilding(STAND_B_ID);assert.equal(reg.playableInterior,false);
 const field=makeTiledContactField(world,[],worldFromPixel,true),old=makeTiledContactField(world,[],worldFromPixel);
 const at=(buf,x,z)=>buf.rgba[(Math.floor(z/8)*352+Math.floor(x/8))*4];
 assert.equal(at(field,530,2700),0);assert.ok(at(old,530,2700)>0); // no obsolete rectangular contact print in open aisle
});
test('only the southern stand visual shell is swapped; one exact north pass and the separate aid tin remains; #474 alone becomes three fixed equipment cases',()=>{
 const opts={buildingAtlas:'art/building-materials.png',atlasSize:[320,928],sprites:read('sprites.json').sprites};
 const mk={width:1024,height:1024},assets=Object.fromEntries([opts.buildingAtlas,...read('sprites.json').pages.map(p=>p.file)].map(k=>[k,mk]));
 const a=buildTiledModel(world,assets,makeBox,opts),b=buildTiledModel(world,{...assets,[STAND_B_ART]:{width:512,height:384}},makeBox,opts);
 const north=m=>m.groups.filter(g=>g.tiledView==='north');assert.deepEqual(north(a),north(b));assert.equal(north(b).length,1);
 const cave=m=>m.groups.filter(g=>g.tiledAsset===opts.buildingAtlas).reduce((n,g)=>n+g.idx.length/3,0);
 assert.equal(cave(a)-cave(b),10);assert.equal(a.volumeCount,b.volumeCount);assert.equal(a.standAidParts,b.standAidParts);
 const c=buildTiledModel(world,assets,makeBox,{...opts,sprites:opts.sprites.filter(s=>!isWestStandCase(s))});
 assert.deepEqual(b.groups.filter(g=>g.billboard),c.groups.filter(g=>g.billboard));
 assert.equal(opts.sprites.filter(isWestStandCase).length,1);assert.equal(mesh.stats.cases,3);
 assert.deepEqual(STAND_B_SOURCE.cases.map(c=>c.slice(0,5)),[[478,2676,499,2690,244],[498,2681,519,2694,243],[528,2684,549,2697,243]]);
 for(const g of b.groups.filter(g=>g.tiledAsset===STAND_B_ART)){
  assert.equal(mapLayerVisible(g,{pitch:Math.PI/2}),false);assert.ok(g.normal.every(Number.isFinite)&&g.pos.every(Number.isFinite));
  assert.ok(g.uv.every(v=>v>=0&&v<=1));assert.equal(g.tiledStructure,g.tiledCastShadow);
 }
});
