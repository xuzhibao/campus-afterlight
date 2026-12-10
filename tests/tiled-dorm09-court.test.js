import test from 'node:test';
import assert from 'node:assert/strict';
import {DORM09_SOURCE} from '../src/ember/tiled-dorm09-registration.js';
import {DORM09_COURT as d,makeDorm09CourtFacades} from '../src/ember/tiled-look-dorm09-court.js';
const world=(x,z)=>[-253.25+x*.2,-263.2+z*.2],groups=makeDorm09CourtFacades(world,'art/north-reference.png');
const near=(a,b)=>assert.ok(Math.abs(a-b)<.00013,`expected ${a} near ${b}`);
// Ray parallel to Z. Restrict hits to the tested face; the far wall may legitimately
// close a line of sight. Normalization gives positive depth for outward projections.
function hit(side,x,y){
 const sign=side==='s'?1:-1,wall=world(0,side==='s'?3721:3629)[1],wx=world(x,0)[0];let best;
 for(const g of groups){
  const p=g.pos,t=g.uv;
  for(let i=0;i<g.idx.length;i+=3){
   const ix=[g.idx[i],g.idx[i+1],g.idx[i+2]],a=ix[0]*3,b=ix[1]*3,c=ix[2]*3;
   const ux=p[b]-p[a],uy=p[b+1]-p[a+1],vx=p[c]-p[a],vy=p[c+1]-p[a+1],det=ux*vy-vx*uy;
   if(Math.abs(det)<1e-8)continue;
   const dx=wx-p[a],dy=y-p[a+1],u=(dx*vy-dy*vx)/det,v=(ux*dy-uy*dx)/det;
   if(u<-1e-5||v<-1e-5||u+v>1.00001)continue;
   const depth=sign*(p[a+2]+u*(p[b+2]-p[a+2])+v*(p[c+2]-p[a+2])-wall);
   if(depth<-.55||best&&best.depth>=depth)continue;
   best={depth,mat:g.tiledMaterial};
  }
 }return best;
}
test('09 south is its own 82 native openings; rear landings are independently arranged and never imply an entry',()=>{
 assert.deepEqual(d.extentPx,[1221.25,3629,1541.25,3721]);assert.equal(d.southArt,1237);assert.equal(d.footprintSource,365);
 assert.deepEqual(Array.from({length:6},(_,i)=>d.south.filter(b=>b.row===i).length),[12,14,14,14,14,14]);
 assert.deepEqual(Array.from({length:6},(_,i)=>d.north.filter(b=>b.row===i).length),[10,12,12,12,12,12]);
 assert.equal(d.northLandings,10);assert.equal(d.doorsPlayable,0);
 assert.deepEqual(DORM09_SOURCE.accents.map(([r,c])=>[r,c]),[[3,5],[5,2]]);
 assert.ok(d.south.filter(b=>b.row===0).every(b=>b.b<1366.6||b.a>1401.4));
 near(hit('s',1373,4.8).depth,-.245);assert.equal(hit('s',1373,4.8).mat,4);
 near(hit('n',1290,4.3).depth,0);assert.equal(hit('n',1290,4.3).mat,2);
});
test('every one of the 152 openings is visibly inset behind the old wall plane, with a projecting sill and no backdrop filling it',()=>{
 for(const [side,arr,setback] of [['s',d.south,d.southSetback],['n',d.north,d.northSetback]]){
  for(const b of arr){
   const x=b.a+(b.b-b.a)*.24,y=b.lo+(b.hi-b.lo)*.22;
   const glass=hit(side,x,y);assert.equal(glass?.mat,3,`${side} ${b.row} ${b.col}`);near(glass.depth,-setback);
   const sill=hit(side,x,b.lo-.072);assert.equal(sill?.mat,2);assert.ok(sill.depth>.17&&sill.depth<.25);
  }
 }
});
test('both facades close their entire span with a finite, opaque, native-pigment mesh; no new north-plan or light pass',()=>{
 assert.deepEqual(groups.map(g=>g.tiledMaterial),[2,3,4]);
 for(const g of groups){
  assert.equal(g.tiledTextureMode,2);assert.equal(g.tiledView,'angled');assert.equal(g.tiledAsset,'art/north-reference.png');
  assert.equal(g.tiledSignal,undefined);assert.equal(g.billboard,undefined);assert.ok(g.tiledCastShadow);
  assert.equal(g.pos.length,g.normal.length);assert.equal(g.pos.length/3,g.uv.length/2);assert.ok(g.uv.every(v=>v>0&&v<1));
  for(let i=0;i<g.pos.length;i+=3){near(Math.hypot(...g.normal.subarray(i,i+3)),1);assert.ok(Number.isFinite(g.pos[i]+g.pos[i+1]+g.pos[i+2]));}
 }
 for(const side of ['n','s'])for(const px of [1221.36,1310,1366.66,1382,1401.3,1538.7,1541.15]){
  for(const h of [3.08,5.2,6.44,7.21,7.23,9.15,14.94,23.32]){
   assert.ok(hit(side,px,h),`${side} gap at ${px}, ${h}`);
  }
 }
});
