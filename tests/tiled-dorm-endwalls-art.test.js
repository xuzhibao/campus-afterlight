import test from 'node:test';
import assert from 'node:assert/strict';
import {makeDormEndwalls,DORM_ENDWALL_ART as art,DORM_END_REPLACES} from '../src/ember/tiled-look-dorm-endwalls.js';

const world=(px,pz)=>[-253.25+px*.2,-263.2+pz*.2];
const model=makeDormEndwalls(world,'art/north-reference.png'),[xWest,zNorth]=world(1221.25,3385),[xEast,zSouth]=world(1541.25,3477);
const almost=(a,b,t=.00008)=>assert.ok(Math.abs(a-b)<t,`${a} != ${b}`);
const dist=(p,q)=>p.map((v,i)=>v-q[i]);
const dot=(p,q)=>p.reduce((a,v,i)=>a+v*q[i],0);
const cross=(p,q)=>[p[1]*q[2]-p[2]*q[1],p[2]*q[0]-p[0]*q[2],p[0]*q[1]-p[1]*q[0]];
// Cast from the outdoor side of each facade. A distant opposite end can never
// satisfy the close depths below; missing faces/corners therefore fail the test.
const tris=model.flatMap(g=>{
 const result=[];
 for(let i=0;i<g.idx.length;i+=3){
  const vs=Array.from(g.idx.slice(i,i+3),j=>Array.from(g.pos.slice(j*3,j*3+3)));
  result.push({a:vs[0],v:dist(vs[1],vs[0]),w:dist(vs[2],vs[0]),mat:g.tiledMaterial});
 }
 return result;
});
function hit(face,u,y,du=0,dy=0){
 const s=face==='e'?1:-1,X=face==='e'?xEast:xWest;
 const ray=[-s,dy,du],orig=[X+s*1.2,y-1.2*dy,zNorth+u-1.2*du];let best;
 for(const {a,v,w,mat} of tris){
  const h=cross(ray,w),det=dot(v,h);if(Math.abs(det)<1e-7)continue;
  const q=dist(orig,a),b1=dot(q,h)/det;if(b1<-.000012||b1>1.000012)continue;
  const p=cross(q,v),b2=dot(ray,p)/det;if(b2<-.000012||b1+b2>1.000012)continue;
  const t=dot(w,p)/det;if(t<0||best&&best.t<t)continue;best={t,d:1.2-t,mat};
 }
 return best;
}
test('two separate stairs and service elevations fit the original dorm 08 gable',()=>{
 assert.deepEqual(DORM_END_REPLACES,['e','w']);
 assert.equal(art.eastern.filter(o=>o.kind==='stair').length,6);
 assert.equal(art.western.filter(o=>o.kind==='stair').length,5);
 assert.equal(art.eastern.filter(o=>o.kind==='vent').length,2);
 assert.equal(art.western.filter(o=>o.kind==='vent').length,3);
 for(const face of ['e','w']){
  for(const u of [.1,2.37,8.9,9.2,13.3,18.3]){
   const top=23.4+2*(1-Math.abs(u-9.2)/9.2);
   assert.ok(hit(face,u,top-.01)?.d>=0,'roof/wall seam open');
   assert.equal(hit(face,u,top+.07),undefined,'end wall above roof outline');
   assert.ok(hit(face,u,3.59),'plinth missing');
  }
 }
});
test('each casement is 37cm behind masonry and has a forward sill and structural mullion',()=>{
 for(const [face,openings] of [['e',art.eastern],['w',art.western]])for(const o of openings){
  const uu=(o.u+o.v)/2,yy=(o.b+o.t)/2,ww=o.v-o.u;
  assert.ok(hit(face,o.u-.21,yy).d>-.0001);
  if(o.kind==='stair'){
   for(const du of [-.25,.25]){
    const h=hit(face,uu+ww*.22,yy,du,.13);assert.equal(h.mat,3);almost(h.d,-art.glassSetback);
   }
   assert.equal(hit(face,uu,yy).mat,4);assert.ok(hit(face,uu,yy).d>-.29);
   almost(hit(face,uu,o.b-.06).d,art.sillProjection);
  }else{
   const back=hit(face,uu,yy);assert.equal(back.mat,4);assert.ok(back.d>=-.301);
  }
  for(const u of [o.u+.04,uu,o.v-.04])for(const y of [o.b+.04,yy,o.t-.04])
   for(const slope of [-.48,.48]){
    const h=hit(face,u,y,slope,.07);assert.ok(h&&h.d>=-.371,'visible through a return or the solid back');
   }
 }
});
test('meshes stay opaque at both headings, within the original gable silhouette',()=>{
 assert.deepEqual(model.map(g=>g.tiledMaterial),[2,3,4]);
 for(const g of model){
  assert.equal(g.tiledAsset,'art/north-reference.png');assert.equal(g.tiledView,'angled');assert.equal(g.tiledTextureMode,2);
  assert.equal(g.tiledSignal,undefined);assert.equal(g.billboard,undefined);assert.equal(g.pos.length,g.normal.length);
  for(let i=0;i<g.pos.length;i+=3){
   const [x,y,z]=g.pos.slice(i,i+3),n=g.normal.slice(i,i+3);
   almost(Math.hypot(...n),1);assert.ok(z>=zNorth-.001&&z<=zSouth+.001);
   assert.ok(Math.min(Math.abs(x-xWest),Math.abs(x-xEast))<.371);
   const ridge=23.4+2*(1-Math.abs(z-zNorth-9.2)/9.2);assert.ok(y<=ridge+.001&&y>=2.999);
  }
  assert.ok(g.uv.every(v=>v>0&&v<1));
 }
});
