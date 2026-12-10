import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {CameraRig} from '../src/ember/camera-rig.js';
import {makeSouthVerge,SOUTH_MATTE_PX,SOUTH_VERGE_ART} from '../src/ember/tiled-look-south-verge.js';
import {TILED_BOUNDS,worldFromPixel,pixelFromWorld} from '../src/ember/tiled-campus.js';
import {mapLayerVisible} from '../src/ember/renderer.js';
const url=p=>new URL('../public/ember-campus/tiled-r277/'+p,import.meta.url);
const grid=JSON.parse(fs.readFileSync(url('r277-world.json'))).navigation.cells;
const groups=makeSouthVerge(TILED_BOUNDS),[w,n,e,s]=TILED_BOUNDS;
test('R277 south landscape is a spatial angled-only pair of render buffers without survey objects',()=>{
 assert.equal(groups.length,2);assert.ok(fs.statSync(url(SOUTH_VERGE_ART)).size>1024);
 for(const g of groups){
  assert.equal(g.tiledAsset,SOUTH_VERGE_ART);assert.equal(g.tiledView,'angled');
  assert.equal(mapLayerVisible(g,{pitch:Math.PI/2}),false);assert.equal(mapLayerVisible(g,{pitch:Math.PI/6}),true);
  assert.equal(g.pos.length,g.normal.length);assert.equal(g.uv.length,g.pos.length/3*2);
  assert.ok(g.pos.every(Number.isFinite));assert.ok(g.normal.every(Number.isFinite));
  assert.ok(g.idx.every(i=>i>=0&&i<g.pos.length/3));
  assert.ok(g.uv.every(x=>x>0&&x<1));assert.ok(!('billboard' in g||'id' in g||'entrance' in g||'nav' in g));
 }
 assert.equal(groups[0].tiledCastShadow,false);assert.equal(groups[1].tiledCastShadow,true);
});
test('No southern triangle crosses a gameplay cell; the only in-map surfaces dress surveyed BLOCKED blank matte',()=>{
 for(const [l,t,r,b] of SOUTH_MATTE_PX)for(let j=Math.floor(t/32);j<Math.ceil(b/32);j++)for(let i=Math.floor(l/32);i<Math.ceil(r/32);i++)
  assert.equal(grid[j*88+i],2,'matte at '+[i,j]);
 const scale=1e-4;
 for(const g of groups){
  let nativeFaces=0;
  for(let i=0;i<g.idx.length;i+=3){
   const vs=[0,1,2].map(j=>[g.pos[g.idx[i+j]*3],g.pos[g.idx[i+j]*3+2]]);
   if(vs.every(([x,z])=>x<=w+scale)||vs.every(([x,z])=>x>=e-scale)||vs.every(([x,z])=>z>=s-scale))continue;
   const lands=vs.map(([x,z])=>pixelFromWorld(x,z));
   assert.ok(SOUTH_MATTE_PX.some(([l,t,r,b])=>lands.every(([x,z])=>x>=l-.006&&x<=r+.006&&z>=t-.006&&z<=b+.006)),JSON.stringify(lands));
   nativeFaces++;
  }
  assert.equal(nativeFaces>0,g.name.endsWith('earth'),'no trees, walls or other objects can occupy the imported world');
 }
});
test('South verge encloses the unclamped normal and pulled-back camera ground rays at both signed approaches',()=>{
 const g=groups[0],maxZ=Math.max(...g.pos.filter((_,i)=>i%3===2)),minX=Math.min(...g.pos.filter((_,i)=>i%3===0)),maxX=Math.max(...g.pos.filter((_,i)=>i%3===0));
 for(const p of [[2576,3792],[1215.85,3676]])for(const [cw,ch] of [[854,480],[1160,690],[1440,900]])for(const yaw of [45,135,225,315])for(const pitch of [20,30])for(const height of [48,86,150,250]){
  const rig=new CameraRig({clientWidth:cw,clientHeight:ch}),[x,z]=worldFromPixel(...p);
  Object.assign(rig,{target:[x,4,z],height,yaw:yaw*Math.PI/180,pitch:pitch*Math.PI/180});rig.update();
  for(const [x,y] of [[0,0],[cw,0],[cw,ch],[0,ch]]){
   const [rx,,rz]=rig.ground(x,y);
   assert.ok(rz<maxZ&&rx>minX&&rx<maxX);
  }
 }
});
test('Corner at the native south edge is welded, including the trough outside both side bounds',()=>{
 const a=groups[0],seam={};
 for(let i=0;i<a.pos.length;i+=3){
  const [x,y,z]=a.pos.subarray(i,i+3);
  if(Math.abs(z-s)<.001&&(x<w-.1||x>e+.1)){
   const k=x.toFixed(2);(seam[k]??=new Set()).add(y.toFixed(3));
  }
 }
 assert.ok(Object.keys(seam).length>30);for(const shades of Object.values(seam))assert.equal(shades.size,1);
});
