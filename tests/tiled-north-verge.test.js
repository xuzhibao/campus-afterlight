import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CameraRig} from '../src/ember/camera-rig.js';
import {TILED_BOUNDS,worldFromPixel} from '../src/ember/tiled-campus.js';
import {mapLayerVisible} from '../src/ember/renderer.js';
import {makeNorthVerge} from '../src/ember/tiled-look-north-verge.js';
import {NORTH_MATTE_PX} from '../src/ember/tiled-north-matte.js';
import {resolveGroundPick} from '../src/ember/world-ground-pick.js';

const [land,relief]=makeNorthVerge(TILED_BOUNDS);
const [west,north,east]=TILED_BOUNDS;
const manifest=JSON.parse(readFileSync(new URL('../public/ember-campus/tiled-r277/r277-world.json',import.meta.url)));
const native=(x,y)=>{const [a,b]=worldFromPixel(x,y);return [a,3.25,b]};

test('the north botany plots are two static angled passes and have no pickable actors',()=>{
 for(const g of [land,relief]){
  assert.ok(!mapLayerVisible(g,{pitch:Math.PI/2}));
  assert.ok(mapLayerVisible(g,{pitch:Math.PI/6}));
  assert.ok(!('id' in g||'billboard' in g||'entrance' in g||'nav' in g||'tiledStructure' in g));
  assert.equal(g.tiledCastShadow,g===relief);
  assert.equal(g.tiledTextureMode,3);
  assert.equal(g.color.length,g.pos.length);
  assert.ok(g.color.every(c=>c>0&&c<3));
  assert.equal(g.normal.length,g.pos.length);
  assert.equal(g.uv.length,g.pos.length*2/3);
  assert.ok(g.normal.every(Number.isFinite)&&g.pos.every(Number.isFinite));
  assert.ok(g.uv.every(v=>v>0&&v<1)&&g.idx.every(i=>i<g.pos.length/3));
 }
 // Stay under 8% of the previous 351,350 triangles, including hidden returns.
 assert.ok((land.idx.length+relief.idx.length)/3<28000);
});

test('north relief stays entirely outside the survey and below the 20 degree sight line',()=>{
 const [,margin]=worldFromPixel(0,NORTH_MATTE_PX[3]);
 const slope=Math.tan(Math.PI/9);
 for(let i=0;i<relief.pos.length;i+=3){
  const y=relief.pos[i+1],d=north-relief.pos[i+2];
  assert.ok(d>0&&y<3.25+slope*d);
 }
 for(let i=0;i<land.pos.length;i+=3){
  const [x,y,z]=land.pos.subarray(i,i+3);
  if(z<=north+.0001)continue;
  assert.ok(x>=west-.0001&&x<=east+.0001&&z<=margin+.0001);
  assert.ok(y>3&&y<3.25);
 }
 assert.deepEqual(NORTH_MATTE_PX,[0,0,2816,96]);
 assert.ok(manifest.navigation.cells.slice(0,3*88).every(v=>v===2));
});

test('all four north teaching views cover the exterior ground rays, including the previously empty upper corners',()=>{
 let minX=Infinity,minZ=Infinity,maxX=-Infinity;
 for(let i=0;i<land.pos.length;i+=3){
  minX=Math.min(minX,land.pos[i]);maxX=Math.max(maxX,land.pos[i]);minZ=Math.min(minZ,land.pos[i+2]);
 }
 for(const yaw of [45,135,225,315])for(const pitch of [20,30])for(const height of [48,98.61654759557356,250]){
  const rig=new CameraRig({clientWidth:1160,clientHeight:690}),[x,z]=worldFromPixel(1504,256);
  Object.assign(rig,{target:[x,15,z],height,yaw:yaw*Math.PI/180,pitch:pitch*Math.PI/180});rig.update();
  for(const [u,v] of [[0,0],[0,690],[1160,0],[1160,690]]){
   const [rx,,rz]=rig.ground(u,v);
   assert.ok(rz>minZ&&rx>minX&&rx<maxX);
  }
 }
});

test('north empty-ground ray cannot replace an order in the plots or matte; first native lawn and object hits survive',()=>{
 const rig=new CameraRig({clientWidth:1160,clientHeight:690});
 const object={kind:'building',obj:{id:'north-teaching'}};
 for(const yaw of [45,135,225,315])for(const pitch of [20,30]){
  Object.assign(rig,{target:native(1504,64),height:98.61654759557356,yaw:yaw*Math.PI/180,pitch:pitch*Math.PI/180});rig.update();
  for(const [x,y] of [[1520,-40],[1488,48],[1552,112],[1328,112]]){
   const p=rig.project(native(x,y)),pos=rig.ground(Math.round(p.x),Math.round(p.y));
   assert.equal(!!resolveGroundPick(null,pos,TILED_BOUNDS),y>=96);
   assert.equal(resolveGroundPick(object,pos,TILED_BOUNDS),object);
   assert.equal(resolveGroundPick(null,pos,null).kind,'ground');
  }
 }
});
