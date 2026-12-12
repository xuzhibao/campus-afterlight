import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {worldFromPixel,pixelFromWorld,TILED_BOUNDS} from '../src/ember/tiled-campus.js';
import {makeNorthLip} from '../src/ember/tiled-look-north-lip.js';
import {mapLayerVisible} from '../src/ember/renderer.js';
import {resolveGroundPick} from '../src/ember/world-ground-pick.js';

const art='art/ground-oblique.png',lip=makeNorthLip(worldFromPixel,art);
const source=readFileSync(new URL('../public/ember-campus/tiled-r277/'+art,import.meta.url));
const point=i=>{
 const [x,y,z]=lip.pos.subarray(i*3,i*3+3);
 const [u,v]=pixelFromWorld(x,z);
 return [u,v,y];
};
test('north lawn: all exposed R194 theatre pixels survive in place; donor never reads the matte',()=>{
 assert.equal(createHash('sha256').update(source).digest('hex'),'5c06dcfcb54c8bf9ab255da3834831aef1faa9b511a6345c2512e30f9dba58a8');
 const omitted=new Set(),rebased=new Set();
 for(let y=96;y<99;y++)for(let x=66;x<2746;x++)omitted.add(y*2816+x);
 const {idx,uv}=lip;
 for(let i=0;i<idx.length;i+=3){
  const tri=[idx[i],idx[i+1],idx[i+2]],pos=tri.map(point);
  if(pos.every(([,v])=>v<96.0001))continue;
  const u=pos.map(([x])=>x),v=pos.map(([,y])=>y);
  assert.ok(Math.min(...v)>95.9999&&Math.max(...v)<99.0001);
  assert.ok(pos.every(([,v,y])=>Math.abs(y-(3.043-(v-96)*.012))<1e-5));
  const y=Math.round(Math.min(...v));
  for(let x=Math.round(Math.min(...u));x<Math.round(Math.max(...u));x++)omitted.delete(2816*y+x);
  const stamp=tri.every(k=>uv[2*k]===uv[2*tri[0]]&&uv[2*k+1]===uv[2*tri[0]+1]);
  if(stamp)rebased.add(2816*y+Math.round(Math.min(...u)));
  assert.ok(tri.every(k=>uv[2*k+1]*3840>99.9999&&uv[2*k+1]*3840<(stamp?122:103.0001)));
 }
 assert.equal(omitted.size,0);assert.equal(rebased.size,228);
 const hash=createHash('sha256').update([...rebased].join(',')).digest('hex');
 assert.equal(hash,'a6ae349d15e56e37ad19ca91f4496b629f828777c7edfd8b8f98f85b6d228821');
 for(const u of [1328,1552]){
  const p=v=>{const [x,z]=worldFromPixel(u,v);return resolveGroundPick(null,[x,3.25,z],TILED_BOUNDS)};
  assert.equal(p(95),null);assert.equal(p(96).kind,'ground');assert.equal(p(112).kind,'ground');
 }
});

test('folded grasses and chipped flags stay rooted north of the first foot and below every low sight line',()=>{
 assert.equal(lip.tiledView,'angled');assert.equal(lip.tiledAsset,art);
 assert.equal(mapLayerVisible(lip,{pitch:Math.PI/2}),false);
 assert.ok(!lip.tiledStructure&&!lip.id&&!lip.billboard&&!lip.nav&&!lip.tiledCastShadow);
 assert.ok(lip.idx.length/3<7200);
 assert.ok(lip.uv.every(v=>v>0&&v<1));
 let blades=0,flags=0;
 for(let i=0;i<lip.pos.length/3;i++){
  const [u,v,h]=point(i),n=lip.normal.subarray(i*3,i*3+3);
  assert.ok(Number.isFinite(h)&&Math.abs(Math.hypot(...n)-1)<1e-5);
  assert.ok(h<3.25+.2*(96-v)*Math.tan(Math.PI/9));
  assert.ok(u>65.999&&u<2746.001&&v<99.001);
  if(Math.abs(lip.uv[i*2]*2816-400.5)<1e-3)blades++;
  if(Math.abs(lip.uv[i*2]*2816-554.5)<1e-3)flags++;
 }
 assert.equal(blades/3,626);assert.equal(flags/20,82);
});
