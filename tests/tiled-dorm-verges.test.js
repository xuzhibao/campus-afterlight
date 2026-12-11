import test from 'node:test';
import assert from 'node:assert/strict';
import {DORM_VERGE_SOURCES as sites,DORM_CURBS as curbs,DORM_VERGE_ROOTS as roots} from '../src/ember/tiled-dorm-verge-registration.js';
import {makeDormVergeKerbs} from '../src/ember/tiled-look-dorm-verges.js';
import {makeDormGrass} from '../src/ember/tiled-look-dorm-grass.js';
import {worldFromPixel,pixelFromWorld} from '../src/ember/tiled-campus.js';
import {mapLayerVisible} from '../src/ember/renderer.js';
const bounds=[[1608.75,3107,2003.75],[2113.75,3107,2508.75],[1608.75,3291,2003.75],[1608.75,3471,2003.75]];
test('four R277 masked ground prints preserve the original 05 crossing and front steps',()=>{
 assert.deepEqual(sites.map(p=>[p.dorm,p.object,p.seed,p.island,p.exterior]),[
   [1,357,[1885,3043],64485,28280],[2,358,[2390,3043],64485,28280],
   [3,359,[1885,3227],64168,28280],[5,361,[1885,3407],64485,28280]]);
 assert.deepEqual(sites.map(p=>p.groundInk),[{},{},{},{1142:3,1175:14}]);
 assert.equal(new Set(sites.map(p=>p.maskSha)).size,1);
 assert.deepEqual(sites.map(p=>p.rgbSha),[
  '3ab7dd2cf5e814777c977f108152044dc63d6c0f3c6bfbe831feb40fe44ff56d',
  '906d6803423b7e87a71bcaea99e0c88e92d0a915e3b561e1c3b482fbbe284223',
  '30d4a77862d4a8955708b97169640f95a1dcceffbbd59fda2666fccc21e73dc5',
  'b81e9f44782a66f87bd98ca9a46ac0018bd8f10e4dd06039ded7c82977382d4f']);
});
test('kerbs follow only original mortar seams and never extend into turf or form a false wall',()=>{
 assert.deepEqual(curbs.map(v=>v.length),[24,22,20,23]);
 for(const [i,row] of curbs.entries())for(const [x,z,level,fall] of row){
  const [w,n,e]=bounds[i];assert.ok(x>=w-8&&x+10<=e+7);
  assert.equal(x%10,6);assert.equal(z,i===3?n-25:n-29);
  assert.ok(level>=48&&level<=104);assert.ok(fall<=21);
 }
 const g=makeDormVergeKerbs(worldFromPixel,'native');
 assert.equal(g.tiledAsset,'native');assert.equal(g.tiledMaterial,2);assert.equal(g.tiledStructure,undefined);
 assert.equal(mapLayerVisible(g,{pitch:Math.PI/2}),false);assert.equal(mapLayerVisible(g,{pitch:Math.PI/6}),true);
 assert.equal(g.idx.length/3,3560);
 let low=Infinity,hi=-Infinity;
 for(let i=0;i<g.pos.length/3;i++){
  const [x,y,z]=g.pos.subarray(i*3,i*3+3),[px,pz]=pixelFromWorld(x,z);
  assert.ok(Math.abs(px/2816-g.uv[i*2])<1e-6&&Math.abs(pz/3840-g.uv[i*2+1])<1e-6);
  assert.ok(Math.abs(Math.hypot(...g.normal.subarray(i*3,i*3+3))-1)<1e-6);
  low=Math.min(low,y);hi=Math.max(hi,y);
 }
 assert.ok(low>3&&hi>3.10&&hi<3.12);
});
test('broad leaves and seed grasses have fixed local roots on the turf side of the same curb',()=>{
 assert.deepEqual(roots.map(v=>v.length),[65,67,36,51]);
 for(const [i,row] of roots.entries())for(const [x,z,k,h,r,g,b] of row){
  const [w,n,e]=bounds[i];assert.ok(x>w+4&&x<e-5&&z>n-(i===3?25:29)+3&&z<n-3);
  assert.ok(g>r+9&&g>b+10);assert.ok(i<2?h>=11&&h<=21:h>=18&&h<=35);
 }
 const old=makeDormGrass(worldFromPixel,false),all=makeDormGrass(worldFromPixel);
 assert.deepEqual(all.pos.slice(0,old.pos.length),old.pos);assert.equal(all.idx.length/3-old.idx.length/3,5623);
 assert.ok(all.tiledCastShadow);assert.equal(all.billboard,undefined);assert.equal(all.tiledStructure,undefined);
 assert.equal(all.tiledView,'angled');
 for(let i=old.pos.length;i<all.pos.length;i+=3){
   assert.ok(Number.isFinite(all.pos[i+1])&&all.pos[i+1]>=3.005&&all.pos[i+1]<3.46);
   assert.ok(Math.abs(Math.hypot(...all.normal.subarray(i,i+3))-1)<1e-5);
 }
});
