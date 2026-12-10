import test from 'node:test';
import assert from 'node:assert/strict';
import {DORM08_NORTH as art,makeDorm08NorthFacade} from '../src/ember/tiled-look-dorm08-north.js';
const world=(x,z)=>[.2*x-253.25,.2*z-263.2],groups=makeDorm08NorthFacade(world,'art/north-reference.png');
const [worldL,wall]=world(1221.25,3385),close=(a,b)=>assert.ok(Math.abs(a-b)<.00011,`${a} is not near ${b}`);
const kindCounts=(list)=>list.reduce((set,o)=>{set[o.kind]=(set[o.kind]??0)+1;return set;},{});
// Independently intersect the first opaque face looking due south, with sided
// triangles only. A returned zero plane through a window catches old wall fill.
function sample(u,height){
 const px=worldL+u;let first;
 for(const g of groups)for(let j=0;j<g.idx.length;j+=3){
  const i=g.idx[j]*3,k=g.idx[j+1]*3,m=g.idx[j+2]*3,p=g.pos;
  if(g.normal[i+2]>-.00001)continue;
  const ux=p[k]-p[i],uy=p[k+1]-p[i+1],vx=p[m]-p[i],vy=p[m+1]-p[i+1],det=ux*vy-vx*uy;
  if(Math.abs(det)<1e-9)continue;
  const x=px-p[i],y=height-p[i+1],s=(x*vy-y*vx)/det,t=(ux*y-uy*x)/det;
  if(s<-.000005||t<-.000005||s+t>1.000005)continue;
  const z=p[i+2]+s*(p[k+2]-p[i+2])+t*(p[m+2]-p[i+2]),distance=wall-z;
  if(!first||distance>first.distance)first={distance,mat:g.tiledMaterial};
 }return first;
}
test('08 back composition responds to the old north commons: two reading levels, six offset lights, washroom sashes, no entry',()=>{
 assert.equal(art.tmxObject,364);assert.deepEqual(art.extentPx,[1221.25,3385,1541.25,3477]);
 assert.deepEqual(art.northCommonsLayers,[555,556,557,558,559,560,561,562]);assert.equal(art.openings.length,66);
 assert.deepEqual(kindCounts(art.openings),{room:42,gallery:6,clerestory:12,'half-landing':6});
 assert.deepEqual(art.openings.filter(o=>o.kind==='gallery').map(o=>o.storey),[0,0,0,1,1,1]);
 for(let level=0;level<6;level++){
  const lighting=art.openings.filter(o=>o.storey===level);
  const stair=lighting.filter(o=>o.kind==='half-landing');assert.equal(stair.length,1);
  if(level<5)assert.ok(stair[0].lo<3+(level+1)*3.4&&stair[0].hi>3+(level+1)*3.4);
  assert.ok(lighting.filter(o=>o.kind==='clerestory').every(o=>o.lo>=3+level*3.4+1.8));
 }
 for(const o of art.openings){
  assert.ok(o.lo>=art.base+.9&&o.hi<art.eave);
  assert.ok(!art.openings.some(p=>p!==o&&p.a<o.b&&p.b>o.a&&p.lo<o.hi&&p.hi>o.lo));
 }
});
test('every 08 north pane is opaque at its constructed depth, with metal frame, outward sill, and masonry pier',()=>{
 for(const o of art.openings){
  const left=o.a+.095,right=o.b-.095,w=(right-left)/o.panes;
  for(let i=0;i<o.panes;i++){
   const x=left+(i+.37)*w,y=o.lo+(o.hi-o.lo)*.32,hit=sample(x,y);assert.ok(hit,JSON.stringify(o));
   assert.equal(hit.mat,3,`closed glazing ${o.storey}/${o.bay} pane ${i}`);close(hit.distance,-o.setback);
  }
  const frame=sample(o.a+.045,o.lo+(o.hi-o.lo)*.25);assert.equal(frame?.mat,4);close(frame.distance,-o.setback+.13);
  const sill=sample((o.a+o.b)/2,o.lo-.087);assert.equal(sill?.mat,2);close(sill.distance,o.sill);
  // A small offset beside the aperture is still a closed wall, including
  // where an actual stair pilaster projects in front of the masonry.
  const pier=sample(o.b+.21,o.lo+(o.hi-o.lo)*.44);assert.equal(pier?.mat,2);assert.ok(pier.distance>=-.0001);
 }
});
test('every level of courtyard wall is closed; sloping sills, jambs and opaque backs have finite front-facing triangles; top silhouette remains in its own pass',()=>{
 for(const y of [3.001,3.47,3.74,4.0,5.43,6.61,8.21,9.94,11.35,13.99,17.07,20.71,22.09,23.397])
  for(let x=.06;x<64;x+=.47)assert.ok(sample(x,y),`hole at ${x}, ${y}`);
 for(let u=.17;u<64;u+=1.21){
  const plinth=sample(u,3.4);assert.equal(plinth?.mat,2);close(plinth.distance,.008);
 }
 assert.deepEqual(groups.map(g=>g.tiledMaterial),[2,3,4]);
 for(const g of groups){
  assert.equal(g.tiledView,'angled');assert.equal(g.tiledTextureMode,2);assert.equal(g.tiledCastShadow,true);
  assert.equal(g.tiledAsset,'art/north-reference.png');assert.equal(g.tiledSignal,undefined);
  const p=g.pos,n=g.normal,uv=g.uv;assert.equal(p.length,n.length);assert.equal(p.length/3,uv.length/2);
  for(let j=0;j<p.length;j+=3){
   assert.ok(Number.isFinite(p[j]+p[j+1]+p[j+2]+n[j]+n[j+1]+n[j+2]));close(Math.hypot(n[j],n[j+1],n[j+2]),1);
   assert.ok(p[j]>=worldL-.0001&&p[j]<=worldL+64.0001);
   assert.ok(p[j+1]>=3-.0001&&p[j+1]<=23.4+.0001);
   const a=j/3*2;assert.ok(uv[a]*2816>1220&&uv[a]*2816<1542&&uv[a+1]*3840>3414&&uv[a+1]*3840<3477);
  }
  for(let j=0;j<g.idx.length;j+=3){
   const [a,b,c]=[g.idx[j]*3,g.idx[j+1]*3,g.idx[j+2]*3],ux=p[b]-p[a],uy=p[b+1]-p[a+1],uz=p[b+2]-p[a+2],vx=p[c]-p[a],vy=p[c+1]-p[a+1],vz=p[c+2]-p[a+2];
   assert.ok((uy*vz-uz*vy)*n[a]+(uz*vx-ux*vz)*n[a+1]+(ux*vy-uy*vx)*n[a+2]>1e-9,`${g.name} winding at ${j}`);
  }
 }
 const mats=groups[0].normal;assert.ok(mats.some((v,i)=>i%3===0&&v>.999));assert.ok(mats.some((v,i)=>i%3===0&&v<-.999));
 assert.ok(mats.some((v,i)=>i%3===1&&v>.99));assert.ok(mats.some((v,i)=>i%3===1&&v<-.99));
 assert.ok(groups.reduce((n,g)=>n+g.idx.length/3,0)<6700);
});
