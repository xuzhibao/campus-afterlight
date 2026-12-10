import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {worldFromPixel,pixelFromWorld,prepareTiledWorld,tiledNavClass} from '../src/ember/tiled-campus.js';
import {makeDormCourtPaving,DORM_COURT_PAVING} from '../src/ember/tiled-look-dorm-court.js';
const root=new URL('../public/ember-campus/tiled-r277/',import.meta.url);
const read=n=>JSON.parse(readFileSync(new URL(n,root),'utf8'));
const hash=b=>createHash('sha256').update(b).digest('hex');
const raw=read('r277-world.json'),world=prepareTiledWorld(raw,read('buildings.json'),read('game-bindings.json'));
const g=makeDormCourtPaving(worldFromPixel,raw.art.ground);
test('08 forecourt stones reuse the authored ground and take light from geometry only in oblique views',()=>{
 assert.equal(g.tiledAsset,raw.art.ground);assert.equal(g.tiledTextureMode,2);assert.equal(g.tiledMaterial,1);
 assert.equal(g.tiledView,'angled');assert.equal(g.tiledCastShadow,false);
 assert.equal(DORM_COURT_PAVING.flags,33);assert.equal(g.idx.length/3,828);
 assert.equal(g.uv.length,g.pos.length/3*2);assert.equal(g.normal.length,g.pos.length);
 const ys=[],ns=[];
 for(let i=0;i<g.pos.length/3;i++){
  const [x,y,z]=g.pos.subarray(3*i,3*i+3),[u,v]=pixelFromWorld(x,z),[nx,ny,nz]=g.normal.subarray(3*i,3*i+3);
  assert.ok(u>=1326&&u<1437&&v>=3484&&v<=3502);
  assert.ok(!(u>=1367.7&&u<=1400.65&&v<=3486.8));
  assert.ok(Math.abs(Math.hypot(nx,ny,nz)-1)<1e-6&&ny>.49);
  const su=g.uv[2*i]*2816,sv=g.uv[2*i+1]*3840;
  assert.ok(Math.abs(u-su)<.0005);
  assert.ok(Math.abs(v-sv)<.0005||Math.abs(sv-3490.5)<.0005);
  ys.push(y);ns.push(ny);
 }
 assert.ok(Math.min(...ys)>3&&Math.max(...ys)<3.09);
 assert.ok(Math.max(...ys)-Math.min(...ys)>.08);
 assert.ok(Math.min(...ns)<.53&&Math.max(...ns)>.999&&new Set(ns).size>100);
});
test('no new passability, extra door or drop for courtyard flags',()=>{
 const [x,z]=worldFromPixel(...DORM_COURT_PAVING.doorWalkPx);
 assert.equal(tiledNavClass(world.nav,x,z),0);
 assert.equal(raw.buildings.find(v=>v.id==='dorm-08').objectId,DORM_COURT_PAVING.sourceBuilding);
 assert.deepEqual(world.getBuilding('dorm-08').entryVisualPx,[1384,3483]);
 assert.deepEqual(world.tactical.map(p=>p.id),[351,352,353,354,355,356]);
 assert.equal(hash(Buffer.from(world.nav.grid)),'7db08620e33f38397508794d13d3add621318efe0e7e1a3b16bfdff4854fcdce');
});
