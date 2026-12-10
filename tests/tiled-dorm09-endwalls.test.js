import test from 'node:test';
import assert from 'node:assert/strict';
import {makeDorm09Endwalls,DORM09_END as art} from '../src/ember/tiled-look-dorm09-ends.js';
const world=(x,z)=>[-253.25+x*.2,-263.2+z*.2];
const mesh=makeDorm09Endwalls(world,'native-09');
const [W,N]=world(1221.25,3629),[E,S]=world(1541.25,3721);
const almost=(a,b)=>assert.ok(Math.abs(a-b)<.0001,`${a} != ${b}`);
const triangles=mesh.flatMap(g=>{
 const out=[],v=i=>Array.from(g.pos.subarray(g.idx[i]*3,g.idx[i]*3+3));
 for(let i=0;i<g.idx.length;i+=3)out.push([v(i),v(i+1),v(i+2),g.tiledMaterial]);
 return out;
});
function strike(side,u,y,slant=0,rise=0){
 const x=side==='e'?E:W,s=side==='e'?1:-1;
 let best;
 for(const [a,b,c,m] of triangles){
  // Project to the entry plane along the sight vector. The three signed
  // depths interpolate affinely across this triangle at the given ray.
  const ds=[a,b,c].map(v=>s*(v[0]-x));if(ds.some(d=>Math.abs(d)>1))continue;
  const [p,q,r]=[a,b,c].map((v,i)=>[v[2]-N-slant*ds[i],v[1]-rise*ds[i]]);
  const qx=q[0]-p[0],qy=q[1]-p[1],rx=r[0]-p[0],ry=r[1]-p[1],z=qx*ry-qy*rx;
  if(Math.abs(z)<1e-8)continue;
  const tx=u-p[0],ty=y-p[1],h=(tx*ry-ty*rx)/z,k=(qx*ty-qy*tx)/z;
  if(h<-.00001||k<-.00001||h+k>1.00001)continue;
  const d=ds[0]*(1-h-k)+ds[1]*h+ds[2]*k;
  if(!best||d>best.d)best={d,m};
 }
 return best;
}
test('09 end-wall mesh is closed, uses only its own native paint, and stays under the original gable',()=>{
 assert.deepEqual(art.footprintPx,[1221.25,3629,1541.25,3721]);assert.equal(art.tmx,365);
 assert.equal(art.east.length,10);assert.equal(art.west.filter(x=>x.kind==='wash').length,3);
 for(const g of mesh){
  assert.equal(g.tiledView,'angled');assert.equal(g.tiledTextureMode,2);assert.equal(g.tiledAsset,'native-09');assert.equal(g.tiledSignal,undefined);
  assert.equal(g.uv.length*3,g.pos.length*2);assert.equal(g.normal.length,g.pos.length);
  for(let i=0;i<g.pos.length/3;i++){
   const [x,y,z]=g.pos.subarray(i*3,i*3+3);almost(Math.hypot(...g.normal.subarray(i*3,i*3+3)),1);
   const u=g.uv[i*2]*2816,v=g.uv[i*2+1]*3840;
   assert.ok(u>=1238&&u<1535&&v>=3661&&v<3719);
   assert.ok(z>=N-.0001&&z<=S+.0001&&y>=3-.0001&&y<=23.4+2*(1-Math.abs(z-N-9.2)/9.2)+.0001);
   assert.ok(Math.min(Math.abs(x-E),Math.abs(x-W))<=art.eye.depth+.0001);
  }
 }
 for(const tag of ['e','w'])for(const u of [.15,1.2,6.15,9.2,16.61,18.26]){
  const y=23.4+2*(1-Math.abs(u-9.2)/9.2);
  almost(strike(tag,u,y-.022).d,0);assert.equal(strike(tag,u,y+.03),undefined);
  almost(strike(tag,u,3.08).d,0);
 }
});
test('09 has genuinely recessed split-level stair lights and three closed wash sashes, with a solid return at oblique incidence',()=>{
 for(const [side,holes] of [['e',art.east],['w',art.west.filter(h=>h.kind==='wash')]]){
  for(const h of holes){
   const stair=h.kind==='landing',u=h.u+(h.v-h.u)*.27,y=h.b+(h.t-h.b)*.30;
   for(const s of [-.22,0,.22]){const p=strike(side,u,y,s,.04);assert.equal(p.m,3);almost(p.d,stair?-art.glassDepth:-art.washDepth)}
   const mid=(h.u+h.v)/2;almost(strike(side,mid,h.b-.075).d,stair?.252:.163);
   for(const a of [h.u+.035,h.v-.035]){
    for(const slope of [-.50,.50])assert.ok(strike(side,a,y,slope,.06)?.d>=-(stair?art.glassDepth:art.washDepth)-.0001);
   }
  }
 }
});
test('the 09 west annular grille has a closed metal back, recessed slats, raised masonry arch, and no matching mark on the east',()=>{
 const {u,y,depth}=art.eye;
 for(const off of [-.47,.15,.455]){
  const h=strike('w',u,y+off);assert.equal(h.m,4);almost(h.d,-depth);
 }
 for(const off of [-.3,0,.3]){
  const h=strike('w',u+.20,y+off-.038);assert.equal(h.m,4);almost(h.d,-.303);
 }
 for(const v of [-1.045,1.045]){const h=strike('w',u+v,y);assert.equal(h.m,2);almost(h.d,.105)}
 for(const v of [-1.27,1.27])almost(strike('w',u+v,y+.26).d,0);
 const blank=strike('e',u+.3,y+.46);assert.equal(blank.m,2);almost(blank.d,0);
});
test('warm brick courses keep the same physical height all the way up both sloping gables',()=>{
 for(const face of [E,W]){
  const tris=triangles.filter(([a,b,c,m])=>m===2&&[a,b,c].every(p=>Math.abs(p[0]-face)<.0001&&p[1]>=23.4-.0001));
  assert.ok(tris.length>80);
  for(const [a,b,c] of tris){
   const heights=[a[1],b[1],c[1]];assert.ok(Math.max(...heights)-Math.min(...heights)<.301);
  }
 }
});
