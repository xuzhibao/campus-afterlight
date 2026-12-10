import test from 'node:test';
import assert from 'node:assert/strict';
import {makeDormSouthFacade,DORM_SOUTH_WINDOWS as art} from '../src/ember/tiled-look-dorm-window.js';
import {DORM_SOUTH_REGISTRATION as source} from '../src/ember/tiled-dorm-south-registration.js';
const toWorld=(x,z)=>[-253.25+x*.2,-263.2+z*.2],groups=makeDormSouthFacade(toWorld,'art/north-reference.png');
const close=(a,b,eps=.00008)=>assert.ok(Math.abs(a-b)<eps,`${a} differs from ${b}`);
const Z=toWorld(0,art.southWallPx)[1];
function frontHit(x,y){
 const wx=toWorld(x,0)[0];
 let hit=null;
 for(const g of groups){
  for(let i=0;i<g.idx.length;i+=3){
   const a=g.idx[i]*3,b=g.idx[i+1]*3,c=g.idx[i+2]*3,p=g.pos;
   const ux=p[b]-p[a],uy=p[b+1]-p[a+1],vx=p[c]-p[a],vy=p[c+1]-p[a+1],dx=wx-p[a],dy=y-p[a+1];
   const det=ux*vy-uy*vx;
   if(Math.abs(det)<1.e-8)continue;
   const u=(dx*vy-dy*vx)/det,v=(ux*dy-uy*dx)/det;
   if(u<-.00001||v<-.00001||u+v>1.00001)continue;
   const z=p[a+2]+u*(p[b+2]-p[a+2])+v*(p[c+2]-p[a+2]);
   if(!hit||z>hit.z)hit={z,material:g.tiledMaterial};
  }
 }
 return hit;
}
test('original 14 bay rhythms follow all 6 southern courses, leaving the old doors and clipped transoms',()=>{
 assert.deepEqual(art.courses,[12,14,14,14,14,14]);assert.equal(art.openings,82);
 assert.ok(art.bays.filter(b=>b.row===0).every(b=>b.x1<1366||b.x0>1403));
 assert.deepEqual(art.bays.filter(b=>b.short).map(b=>[b.row,b.col]),[[1,6],[1,7]]);
 for(const b of art.bays){assert.ok((b.x1-b.x0)*.2>=2.39&&(b.x1-b.x0)*.2<=2.61);assert.ok(b.hi-b.lo>=1.45&&b.hi-b.lo<=1.9);}
});
test('every pane sits 41.6 cm behind the wall with a closer independent central sash; the pier between bays is solid',()=>{
 for(const b of art.bays){
  const y=(b.lo+b.hi)/2,hit=frontHit(b.x0+.27*(b.x1-b.x0),y);
  assert.equal(hit?.material,3);close(hit.z,Z-.416);
  const sash=frontHit((b.x0+b.x1)/2,y),pier=frontHit(b.x0-1.9,y);
  assert.equal(sash?.material,4);assert.ok(sash.z>hit.z+.075&&sash.z<Z-.25);
  assert.equal(pier?.material,2);close(pier.z,Z);
  const lip=frontHit((b.x0+b.x1)/2,b.lo-.07);
  assert.equal(lip?.material,2);close(lip.z,Z+.266);
 }
});
test('native pigment stripes remain behind glass, with no emissive material, target marker or projected quad',()=>{
 const glass=groups.find(g=>g.tiledMaterial===3);
 assert.deepEqual(source.fixedOchrePanes.map(([r,c])=>[r,c]),[[0,5],[3,11],[5,8]]);
 for(const [row,col,box] of source.fixedOchrePanes){
  const i=art.bays.findIndex(b=>b.row===row&&b.col===col),q=glass.uv.slice(i*8,i*8+8);
  const u=[q[0],q[2],q[4],q[6]].map(a=>a*2816),v=[q[1],q[3],q[5],q[7]].map(a=>a*3840);
  assert.ok(Math.min(...u)<(box[0]+box[2])/2&&Math.max(...u)>(box[0]+box[2])/2);
  assert.ok(Math.floor(Math.min(...v))<=box[3]&&Math.floor(Math.max(...v))>=box[1]);
 }
 for(const g of groups){assert.equal(g.tiledView,'angled');assert.equal(g.tiledTextureMode,2);assert.equal(g.tiledSignal,undefined);assert.equal(g.billboard,undefined);}
});
test('reconstructed planes form a finite outward-facing envelope in three material batches',()=>{
 assert.deepEqual(groups.map(g=>g.tiledMaterial),[2,3,4]);
 for(const g of groups){
  for(const data of [g.pos,g.normal,g.uv])assert.ok(data.every(Number.isFinite));
  assert.ok(g.uv.every(x=>x>0&&x<1));assert.equal(g.normal.length,g.pos.length);
  for(let j=0;j<g.normal.length;j+=3)close(Math.hypot(...g.normal.subarray(j,j+3)),1);
  assert.ok(g.tiledCastShadow);
 }
});
