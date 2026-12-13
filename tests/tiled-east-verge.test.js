import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {makeEastVerge} from '../src/ember/tiled-look-east-verge.js';
import {makeSouthVerge} from '../src/ember/tiled-look-south-verge.js';
import {makeNorthVerge} from '../src/ember/tiled-look-north-verge.js';
import {EAST_BANK_BANDS} from '../src/ember/tiled-east-bank-mask.js';
import {TILED_BOUNDS,worldFromPixel} from '../src/ember/tiled-campus.js';

const [land,detail]=makeEastVerge(TILED_BOUNDS);
const [,north,east]=TILED_BOUNDS;
const bands=EAST_BANK_BANDS.map(([x,y,u,v])=>[...worldFromPixel(x,y),...worldFromPixel(u,v)]);
const [,start]=worldFromPixel(2752,96),[,end]=worldFromPixel(2752,2752);
const eps=.0001,close=(a,b)=>Math.abs(a-b)<eps;

test('east soil exactly covers the five unpainted spans; no geometry runs across a printed notch or a legal step',()=>{
 const grid=JSON.parse(readFileSync(new URL('../public/ember-campus/tiled-r277/r277-world.json',import.meta.url))).navigation.cells;
 for(let j=3;j<86;j++){
  assert.notEqual(grid[j*88+85],2);
  assert.deepEqual(grid.slice(j*88+86,j*88+88),[2,2]);
 }
 let area=0;
 for(let i=0;i<land.idx.length;i+=3){
  const v=[0,1,2].map(k=>{
   const j=land.idx[i+k]*3;
   return [land.pos[j],land.pos[j+2]];
  });
  if(v.every(([x])=>x>=east-eps))continue;
  assert.ok(bands.some(([l,t,r,b])=>v.every(([x,z])=>x>=l-eps&&x<=r+eps&&z>=t-eps&&z<=b+eps)));
  const [[x,z],[X,Z],[u,w]]=v;
  area+=((Z-z)*(u-x)-(X-x)*(w-z))/2;
 }
 assert.ok(Math.abs(area-169894*.2*.2)<.02);
 for(let i=0;i<detail.pos.length;i+=3){
  const [x,y,z]=detail.pos.subarray(i,i+3);
  assert.ok(x>worldFromPixel(2756,0)[0]&&z>start&&z<end);
  assert.ok(y<3+(x-bands[0][0])*Math.tan(Math.PI/9),[x,y,z].join(','));
 }
});
test('both eastern returns share their shoulder, channel and outer station vertices',()=>{
 const vertices=(g,p)=>{
  const points=new Set();
  for(let i=0;i<g.pos.length;i+=3){
   const [x,y,z]=g.pos.subarray(i,i+3);
   if(p(x,z))points.add([x,y,z].join('/'));
  }
  return points;
 };
 const n=(x,z)=>(close(x,east)&&z>=north-eps&&z<=start+eps)||(close(z,north)&&x>=east-eps);
 const s=(x,z)=>close(z,end)&&x>=bands[0][0]-eps;
 const N=vertices(land,n),S=vertices(land,s);
 assert.equal(N.size,20);assert.equal(S.size,28);
 assert.deepEqual(N,vertices(makeNorthVerge(TILED_BOUNDS)[0],n));
 assert.deepEqual(S,vertices(makeSouthVerge(TILED_BOUNDS)[0],s));
});
test('the willow bank adds only two angled-only material batches; ground faces point up, only foliage and masonry cast',()=>{
 assert.ok((land.idx.length+detail.idx.length)/3<25000);
 for(const g of [land,detail]){
  assert.equal(g.tiledView,'angled');
  assert.equal(g.tiledCastShadow,g===detail);
  assert.ok(!('id' in g||'billboard' in g||'entrance' in g||'nav' in g||'tiledStructure' in g));
  assert.ok(g.pos.every(Number.isFinite)&&g.normal.every(Number.isFinite));
  assert.ok(g.uv.every(v=>v>0&&v<1)&&g.idx.every(v=>v<g.pos.length/3));
  assert.ok(g.color.every(v=>v>0&&v<3));
  if(g===land)assert.ok(g.normal.every((v,i)=>i%3!==1||v>0));
 }
});
