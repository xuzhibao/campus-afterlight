import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {worldFromPixel,pixelFromWorld,TILED_BOUNDS,BLOCKED} from '../src/ember/tiled-campus.js';
import {makeNorthRail} from '../src/ember/tiled-look-north-rail.js';
import {mapLayerVisible} from '../src/ember/renderer.js';
import {resolveGroundPick} from '../src/ember/world-ground-pick.js';
import {CameraRig} from '../src/ember/camera-rig.js';

const rail=makeNorthRail(worldFromPixel);
const {navigation}=JSON.parse(readFileSync(new URL('../public/ember-campus/tiled-r277/r277-world.json',import.meta.url)));
test('nursery: all contacts are inside the blocked margin; low shots clear both the crest and the stayed rail',()=>{
 assert.equal(rail.tiledView,'angled');
 assert.ok(!mapLayerVisible(rail,{pitch:Math.PI/2}));
 assert.ok(!('id' in rail||'entrance' in rail||'nav' in rail||'billboard' in rail||'tiledStructure' in rail));
 assert.ok(rail.idx.length/3<20000&&rail.idx.every(i=>i<rail.pos.length/3));
 assert.ok(rail.color.length===rail.pos.length&&rail.color.every(v=>v>0&&v<3.6));
 assert.ok(rail.uv.every(v=>v>0&&v<1)&&rail.normal.every(Number.isFinite));
 const feet=new Set(),slope=Math.tan(Math.PI/9);
 for(let k=0;k<rail.pos.length;k+=3){
  const [x,h,z]=rail.pos.subarray(k,k+3),[u,v]=pixelFromWorld(x,z);
  assert.ok(u>0&&u<2816&&v>0&&v<96);
  assert.equal(navigation.cells[Math.floor(v/32)*88+Math.floor(u/32)],BLOCKED);
  assert.ok(h+.09<3.25+slope*.2*(96-v));
  if(h<3&&v>70){
   // All buried sockets stand between the stepping stones and the theatre.
   assert.ok(v>88.54&&v<91);
   feet.add(x);
  }
 }
 assert.equal(feet.size,2*145);
});
test('all eight low and standard projections distinguish the two sides of the rail',()=>{
 const rig=new CameraRig({clientWidth:1160,clientHeight:690});
 const foot=(x,y)=>{const [a,b]=worldFromPixel(x,y);return [a,3.25,b]};
 for(const yaw of [45,135,225,315])for(const pitch of [20,30]){
  Object.assign(rig,{target:foot(1440,96),height:32,yaw:yaw*Math.PI/180,pitch:pitch*Math.PI/180});
  rig.update();assert.ok(mapLayerVisible(rail,rig));
  for(const u of [1415,1440,1465])for(const v of [48,85,90,95,97,98,112]){
   const p=rig.project(foot(u,v)),q=rig.ground(Math.round(p.x),Math.round(p.y));
   assert.equal(Boolean(resolveGroundPick(null,q,TILED_BOUNDS)),v>=96);
  }
 }
});

test('free yaw: the reverse 20° camera reads all three R194 paint rows clear of the rail',()=>{
 // Lowest ray to the ink starts at y=96, h=3.043. The land loses
 // 12 mm/px, less than the 73 mm/px gained by each extra pixel of run.
 // Split the yaw circle on a 3:4:5 triangle. For more oblique views
 // the vertical gain per northward metre is at least tan(20°)/.8.
 const rise=Math.tan(Math.PI/9)*.2;
 const verts=Array.from({length:rail.pos.length/3},(_,i)=>{
  const [x,h,z]=rail.pos.subarray(i*3,i*3+3),[u,v]=pixelFromWorld(x,z);
  assert.ok(h+.03<3.043+rise*(96-v)/.8);
  return [u,v,h];
 });
 // In the steeper reverse cone, bound every triangle's east-west
 // sweep against all 228 marks in the native x[502,694) window.
 for(let k=0;k<rail.idx.length;k+=3){
  const tri=[verts[rail.idx[k]],verts[rail.idx[k+1]],verts[rail.idx[k+2]]];
  if(tri.every(([x,v])=>x+.75*(99-v)<502)||tri.every(([x,v])=>x-.75*(99-v)>694))continue;
  for(const [,v,h]of tri)assert.ok(h+.03<3.043+rise*(96-v));
 }
});
