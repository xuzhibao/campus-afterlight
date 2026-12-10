import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {makeDorm08Roof} from '../src/ember/tiled-look-dorm08-roof.js';
import {makeDorm09Roof} from '../src/ember/tiled-look-dorm09-roof.js';
import {prepareTiledWorld,worldFromPixel} from '../src/ember/tiled-campus.js';

const root=new URL('../public/ember-campus/tiled-r277/',import.meta.url);
const json=f=>JSON.parse(readFileSync(new URL(f,root),'utf8'));
const book=json('r277-world.json');
const world=prepareTiledWorld(book,json('buildings.json'),json('game-bindings.json'));
const roofs=[['dorm-08',makeDorm08Roof],['dorm-09',makeDorm09Roof]];

// Real world-space triangle hit, along a vertical ray. A curved screen-space
// drawing or a second plane below a gable must not pass these tests.
function samplesAt(groups,x,z){
 const hits=[];
 for(const {pos:p,idx,uv} of groups){
  for(let i=0;i<idx.length;i+=3){
   const a=3*idx[i],b=3*idx[i+1],c=3*idx[i+2];
   const bx=p[b]-p[a],bz=p[b+2]-p[a+2],cx=p[c]-p[a],cz=p[c+2]-p[a+2],det=bx*cz-bz*cx;
   if(Math.abs(det)<1e-8)continue;
   const dx=x-p[a],dz=z-p[a+2],u=(dx*cz-dz*cx)/det,v=(dz*bx-dx*bz)/det;
   if(Math.min(u,v,1-u-v)>-1e-6){
    const j=2*idx[i],k=2*idx[i+1],l=2*idx[i+2];
    hits.push({y:p[a+1]+u*(p[b+1]-p[a+1])+v*(p[c+1]-p[a+1]),
     sx:2816*((1-u-v)*uv[j]+u*uv[k]+v*uv[l]),sy:3840*((1-u-v)*uv[j+1]+u*uv[k+1]+v*uv[l+1])});
   }
  }
 }
 return hits;
}
test('both roof shells cover their native footprint, climb to the original ridge and meet the opposite eaves',()=>{
 for(const [id,make] of roofs){
  const b=world.getBuilding(id),[l,n,r,s]=b.bounds,groups=make(worldFromPixel,book.art.northReference);
  assert.ok(b.ridgeWorld>0);
  for(const fx of [.0005,.09,.27,.488,.69,.87,.9995]){
   for(const fz of [.0005,.14,.32,.499,.501,.68,.86,.9995]){
    const x=l+(r-l)*fx,z=n+(s-n)*fz,h=3+b.h+b.ridgeWorld*2*Math.min(fz,1-fz);
    const hits=samplesAt(groups,x,z);
    assert.ok(hits.some(q=>Math.abs(q.y-h)<.17),id+' roof missing at '+[fx,fz,h]);
   }
  }
 }
});
test('both physical slopes register to different halves of the correct Tiled roof, in either approach direction',()=>{
 for(const [id,make] of roofs){
  const b=world.getBuilding(id),[l,n,r,s]=b.bounds,groups=make(worldFromPixel,book.art.northReference);
  const top=id==='dorm-08'?3320:3564;
  // The artwork shears east by a few native pixels. Ignore the extracted
  // hardware islands and their small donor patches when sampling the pitch.
  for(const half of [0,.5]){
   let registered=0;
   for(const fx of [.065,.155,.235,.345,.475,.575,.675,.755,.845,.945]){
    for(const fy of [.04,.13,.23,.33,.43]){
     const fz=half+fy,h=3+b.h+b.ridgeWorld*2*Math.min(fz,1-fz);
     const hits=samplesAt(groups,l+(r-l)*fx,n+(s-n)*fz);
     if(hits.some(q=>Math.abs(q.y-h)<.17&&Math.abs(q.sx-(1231+320*fx))<17&&Math.abs(q.sy-(top+94*fz))<10))registered++;
    }
   }
   assert.ok(registered>=40,`${id}/${half?'south':'north'} registered ${registered}/50 probes`);
  }
 }
});
test('every roof vertex has a real normal and a registered UV; the materials write opaque depth only in oblique views',()=>{
 for(const [id,make] of roofs){
  const {bounds:[l,n,r,s],h}=world.getBuilding(id);
  const groups=make(worldFromPixel,book.art.northReference);
  assert.ok(groups.length>0);
  for(const g of groups){
   const count=g.pos.length/3;
   assert.equal(g.tiledAsset,book.art.northReference);
   assert.equal(g.tiledView,'angled');assert.equal(g.tiledTextureMode,2);assert.equal(g.tiledCastShadow,true);
   assert.equal(g.uv.length,2*count);assert.equal(g.normal.length,3*count);
   assert.ok(g.idx.every(i=>i<count));assert.ok(g.uv.every(x=>x>=0&&x<=1));
   let up=0;
   for(let i=0;i<count;i++){
    const [nx,ny,nz]=g.normal.subarray(i*3,i*3+3);
    assert.ok(Math.abs(Math.hypot(nx,ny,nz)-1)<1e-4);
    if(ny>.9)up++;
    const [x,y,z]=g.pos.subarray(i*3,i*3+3);
    assert.ok(x>=l-.8&&x<=r+.8&&n-.8<=z&&z<=s+.8&&y>=3+h-.6,id+' near native roof');
   }
   assert.ok(up>0);
  }
 }
});
