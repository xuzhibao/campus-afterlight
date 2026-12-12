import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {TILED_BOUNDS,worldFromPixel,pixelFromWorld} from '../src/ember/tiled-campus.js';
import {makeWestVerge} from '../src/ember/tiled-look-west-verge.js';
import {makeNorthVerge} from '../src/ember/tiled-look-north-verge.js';
import {makeSouthVerge} from '../src/ember/tiled-look-south-verge.js';
import {mapLayerVisible} from '../src/ember/renderer.js';
import {WEST_MATTE_PX} from '../src/ember/tiled-west-matte.js';
import {CameraRig} from '../src/ember/camera-rig.js';
import {resolveGroundPick} from '../src/ember/world-ground-pick.js';

const [land,stone]=makeWestVerge(TILED_BOUNDS),[west,north]=TILED_BOUNDS;
const [lip,start]=worldFromPixel(64,96),[,end]=worldFromPixel(64,2752);
const grid=JSON.parse(readFileSync(new URL('../public/ember-campus/tiled-r277/r277-world.json',import.meta.url))).navigation.cells;
const close=(a,b)=>Math.abs(a-b)<.0001;
const point=(x,y)=>{const [a,b]=worldFromPixel(x,y);return [a,3.25,b];};

test('the western bank uses only the two blank columns and clears the first stride even at 20 degrees',()=>{
 assert.deepEqual(WEST_MATTE_PX,[0,96,64,2752]);
 for(let j=3;j<86;j++)assert.deepEqual(grid.slice(j*88,j*88+2),[2,2]);
 assert.ok((land.idx.length+stone.idx.length)/3<27000);
 for(const g of [land,stone]){
  assert.equal(g.tiledCastShadow,g===stone);
  assert.ok(mapLayerVisible(g,{pitch:Math.PI/6})&&!mapLayerVisible(g,{pitch:Math.PI/2}));
  assert.ok(!('id' in g||'nav' in g||'billboard' in g||'tiledStructure' in g));
  assert.ok(g.color.every(v=>v>0&&v<3)&&g.normal.every(Number.isFinite)&&g.pos.every(Number.isFinite));
  assert.ok(g.uv.every(v=>v>0&&v<1)&&g.idx.every(v=>v<g.pos.length/3));
  for(let i=0;i<g.pos.length;i+=3){
   const [x,y,z]=g.pos.subarray(i,i+3);
   assert.ok(x<=lip+.0001&&z>=north-.0001&&z<=end+.0001);
   if(x>west+.0001)assert.ok(z>=start-.0001);
   if(g===stone)assert.ok(y<3+(lip-x)*Math.tan(Math.PI/9));
   else assert.ok(y<3.25+(lip-x)*Math.tan(Math.PI/9));
  }
 }
});

test('north shoulder and returning south swale share the same end vertices with the west bank',()=>{
 function seam(g,at){
  const verts=new Set();
  for(let i=0;i<g.pos.length;i+=3){
   const [x,y,z]=g.pos.subarray(i,i+3);
   if(at(x,z))verts.add([x,y,z].join('/'));
  }
  return verts;
 }
 const n=(x,z)=>close(x,west)&&z>=north-.0001&&z<=start+.0001,s=(x,z)=>close(z,end)&&x<=west+.0001;
 const northEdge=seam(land,n),southEdge=seam(land,s);
 assert.equal(northEdge.size,7);assert.equal(southEdge.size,24);
 assert.deepEqual(northEdge,seam(makeNorthVerge(TILED_BOUNDS)[0],n));
 assert.deepEqual(southEdge,seam(makeSouthVerge(TILED_BOUNDS)[0],s));
});

test('the real A retreat screen crosses a blank strip and an existing outside bank; the northwestern ground continues through the former open sector',()=>{
 const rig=new CameraRig({clientWidth:854,clientHeight:480});
 const [x,z]=worldFromPixel(336,2406);
 Object.assign(rig,{height:86,target:[x,4,z]});rig.setAnglePreset('dimetric');
 for(const [u,v,side] of [[375,27,'matte'],[345,43,'matte'],[354,4,'bank']]){
  const p=rig.ground(u,v),[px,py]=pixelFromWorld(p[0],p[2]);
  assert.ok(py>990&&py<2752&&px<64);
  assert.equal(px<0,side==='bank');
  assert.equal(resolveGroundPick(null,p,TILED_BOUNDS),null);
 }
 const minX=Math.min(...land.pos.filter((_,i)=>i%3===0));
 for(const yaw of [45,135,225,315])for(const pitch of [20,30]){
  for(const [px,py] of [[150,609],[336,2406]]){
   Object.assign(rig,{height:86,target:point(px,py),yaw:yaw*Math.PI/180,pitch:pitch*Math.PI/180});rig.update();
   const p=rig.project(point(32,py)),r=rig.ground(Math.round(p.x),Math.round(p.y));
   assert.equal(resolveGroundPick(null,r,TILED_BOUNDS),null);
   const hit={kind:'building',obj:{id:'stand-a'}};
   assert.equal(resolveGroundPick(hit,r,TILED_BOUNDS),hit);
   for(const [u,v] of [[0,0],[0,480],[854,480],[854,0]])assert.ok(rig.ground(u,v)[0]>minX);
  }
 }
});
