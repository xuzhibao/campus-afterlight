import test from 'node:test';
import assert from 'node:assert/strict';
import {DORM_PAIR,DORM_PAIR_REPLACES,makeDormPair} from '../src/ember/tiled-look-dorm-pair.js';
import {ROOF_PAIR} from '../src/ember/tiled-look-dorm-pair-roofs.js';
const world=(x,z)=>[-253.25+x*.2,-263.2+z*.2],groups=makeDormPair(world,'r277-original');
const near=(a,b,t=.00009)=>assert.ok(Math.abs(a-b)<t,`${a} != ${b}`);
function strike(d,side,u,h,slope=0){
 const [x,n,r,s]=d.footprint,[wx,wz]=world(x,n),[rx,sz]=world(r,s),long=side==='s'||side==='n',
  axis=long?2:0,across=2-axis,anchor=long?wx:wz,skirt={s:sz,n:wz,w:wx,e:rx}[side],sign=side==='s'||side==='e'?1:-1;
 let depth=-Infinity,mat;
 for(const g of groups)for(let i=0;i<g.idx.length;i+=3){
  const j=[g.idx[i]*3,g.idx[i+1]*3,g.idx[i+2]*3],dc=j.map(n=>(g.pos[n+axis]-skirt)*sign);
  if(dc.every(n=>n>2)||dc.every(n=>n< -2))continue;
  const [a,b,c]=j.map((j,i)=>[g.pos[j+across]-anchor-slope*dc[i],g.pos[j+1]]);
  const ab=b[0]-a[0],ac=c[0]-a[0],eb=b[1]-a[1],ec=c[1]-a[1],den=ab*ec-ac*eb;if(Math.abs(den)<.0000001)continue;
  const v=((u-a[0])*ec-(h-a[1])*ac)/den,w=(ab*(h-a[1])-eb*(u-a[0]))/den;
  if(v<-.000001||w<-.000001||v+w>1.000001)continue;
  const z=dc[0]*(1-v-w)+dc[1]*v+dc[2]*w;if(z>depth){depth=z;mat=g.tiledMaterial}
 }
 return [depth,mat];
}
test('05 and 06 retain separate native footprints, existing south doors, numbers and roof equipment',()=>{
 assert.deepEqual(DORM_PAIR.map(d=>[d.objectId,d.footprint,d.portalId,d.roofUnitId,d.roofLabelId]),[
  [361,[1608.75,3471,2003.75,3559],568,563,560],[362,[2113.75,3471,2508.75,3559],569,564,561]]);
 assert.deepEqual(DORM_PAIR_REPLACES,['n','s','w','e','roof']);assert.deepEqual(ROOF_PAIR.map(r=>[r.type,r.units?.length||r.centers?.length]),[['fan',3],['tank',2]]);
 assert.deepEqual(DORM_PAIR.map(d=>d.openings.s.length),[93,94]);assert.deepEqual(DORM_PAIR.map(d=>d.drain),[[958,959],null]);assert.ok(DORM_PAIR[1].curtain);
});
test('six floors of south glass, sets of stair / high windows and closed porch doors sit behind unsealed masonry',()=>{
 for(const d of DORM_PAIR){
  for(const side of ['s','n','w','e']){
   const v=d.openings[side],q=v[Math.floor(v.length/2)];
   const want=side==='s'?(d.k?-.49:-.42):q.kind==='stair'?-.50:q.kind==='bath'?-.31:-.39;
   for(const sl of [-.15,.15]){
    const [dist,k]=strike(d,side,q.a+(q.b-q.a)*.29,q.lo+(q.hi-q.lo)*.35,sl);near(dist,want);assert.equal(k,3);
   }
  }
  near(strike(d,'s',d.center-.81,4.4)[0],-d.entryDepth);near(strike(d,'s',d.center+2.31,7.7)[0],d.canopyDepth);
  near(strike(d,'s',d.center+.55,9.07)[0],.225);
 }
});
test('closed gables finish exactly at both pitches and the shadow-casting pair is angle-only',()=>{
 for(const d of DORM_PAIR)for(const side of ['w','e'])for(const u of [1.19,4.53,8.78,13.23,16.5]){
  const y=23.4+2*(1-Math.abs(u-8.8)/8.8);near(strike(d,side,u,y-.048)[0],0);
 }
 for(const g of groups){assert.equal(g.tiledView,'angled');assert.equal(g.tiledCastShadow,true);assert.equal(g.tiledAsset,'r277-original');
  assert.equal(g.pos.length,g.normal.length);assert.equal(g.uv.length*3,g.pos.length*2);assert.ok(g.uv.every(v=>Number.isFinite(v)&&v>.49&&v<.935));
  for(let i=0;i<g.normal.length;i+=3)near(Math.hypot(g.normal[i],g.normal[i+1],g.normal[i+2]),1);
 }
});
test('actual peaks, intake louvres and sealed drum lids rise above the ridge; dormant source pixels do not brighten',()=>{
 const metal=groups.find(g=>g.tiledMaterial===4),countIn=(x,z,r)=>{
  const [a,b]=world(x,z);let n=0;for(let j=0;j<metal.pos.length;j+=3)if(Math.abs(metal.pos[j]-a)<r&&Math.abs(metal.pos[j+2]-b)<r&&metal.pos[j+1]>27.54)n++;
  return n;
 };
 for(const x of [1840,1870,1900,2360,2393])assert.ok(countIn(x,3518,4.3)>0);
 assert.ok(groups.every(g=>g.tiledSignal===undefined));
});
