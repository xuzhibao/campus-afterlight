import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildTiledModel,prepareTiledWorld,worldFromPixel} from '../src/ember/tiled-campus.js';
import {makeBox,mapLayerVisible} from '../src/ember/renderer.js';
import {TILED_LOOK_REPLACED_FACES} from '../src/ember/tiled-look-landmarks.js';
import {makeDormPair} from '../src/ember/tiled-look-dorm-pair.js';
import {makeDormFirst} from '../src/ember/tiled-look-dorm-first.js';
import {makeDormMiddle} from '../src/ember/tiled-look-dorm-middle.js';
import {makeDorm07Street} from '../src/ember/tiled-look-dorm07-street.js';
import {makeDormSouthFacade} from '../src/ember/tiled-look-dorm-window.js';
import {makeDorm08NorthFacade} from '../src/ember/tiled-look-dorm08-north.js';
import {makeDormEndwalls} from '../src/ember/tiled-look-dorm-endwalls.js';
import {makeDorm09CourtFacades} from '../src/ember/tiled-look-dorm09-court.js';
import {makeDorm09Endwalls} from '../src/ember/tiled-look-dorm09-ends.js';
import {makeDorm08Roof} from '../src/ember/tiled-look-dorm08-roof.js';
import {makeDorm09Roof} from '../src/ember/tiled-look-dorm09-roof.js';
import {makeDorm07StreetPlates} from '../src/ember/tiled-look-07-street.js';

const assetsRoot=new URL('../public/ember-campus/tiled-r277/',import.meta.url);
const read=n=>JSON.parse(readFileSync(new URL(n,assetsRoot),'utf8'));
const book=read('r277-world.json'),buildings=read('buildings.json');
const w=prepareTiledWorld(book,buildings,read('game-bindings.json'));
const atlas='art/building-materials.png',size=buildings.materialAtlas.size;
const model=buildTiledModel(w,{[atlas]:{width:size[0],height:size[1]}},makeBox,{buildingAtlas:atlas,atlasSize:size});

test('only the thirty-six rebuilt dorm walls and nine pairs of roof slopes lose their generic atlas material',()=>{
 const counters=new Map();
 const numSlotsX=size[0]/64;
 for(const g of model.groups.filter(m=>m.tiledAsset===atlas)){
  for(const i of g.idx){
   const col=Math.floor(g.uv[i*2]*size[0]/64),row=Math.floor(g.uv[i*2+1]*size[1]/32);
   const key=row*numSlotsX+col;
   counters.set(key,(counters.get(key)??0)+1);
  }
 }
 const expectedCounts=new Map(),labels=new Map();
 for(const b of buildings.buildings){
  const gabled=b.ridgeWorld>0&&b.roofShape==='gable-ridge-x';
  for(const [tag,entry] of Object.entries(b.atlasRegions)){
   const [x,y]=entry.rect,key=(y/32)*numSlotsX+x/64;
   const retired=['dorm-01','dorm-02','dorm-03','dorm-04','dorm-05','dorm-06','dorm-07','dorm-08','dorm-09'].includes(b.id)&&['s','n','e','w','roof'].includes(tag)||TILED_LOOK_REPLACED_FACES[b.id]?.includes(tag);
   const expected=retired?0:gabled&&tag==='roof'?12:gabled&&['e','w'].includes(tag)?9:6;
   expectedCounts.set(key,(expectedCounts.get(key)??0)+expected);
   labels.set(key,[...(labels.get(key)??[]),b.id+' '+tag]);
  }
 }
 for(const [key,expected] of expectedCounts)assert.equal(counters.get(key)??0,expected,labels.get(key).join(', '));
});
test('material batching preserves every source triangle, UV, normal and position of the courtyard including the accepted 08 south',()=>{
 const native=book.art.northReference;
 const sections=[...makeDormFirst(worldFromPixel,native),...makeDormMiddle(worldFromPixel,native),...makeDormPair(worldFromPixel,native),...makeDorm07Street(worldFromPixel,native),...makeDormSouthFacade(worldFromPixel,native),...makeDorm08NorthFacade(worldFromPixel,native),...makeDormEndwalls(worldFromPixel,native),...makeDorm09CourtFacades(worldFromPixel,native),...makeDorm09Endwalls(worldFromPixel,native),...makeDorm08Roof(worldFromPixel,native),...makeDorm09Roof(worldFromPixel,native),...makeDorm07StreetPlates(worldFromPixel,native)];
 const courtyard=model.groups.filter(g=>g.name.startsWith('r277-dorm-courtyard-material-'));
 assert.equal(new Set(courtyard.map(g=>g.tiledMaterial)).size,courtyard.length);
 for(const g of courtyard){
  const sources=sections.filter(s=>s.tiledMaterial===g.tiledMaterial);
  assert.ok(sources.length>0);assert.equal(g.tiledAsset,native);assert.equal(g.tiledView,'angled');assert.equal(g.tiledTextureMode,2);
  let vertices=0,at=0;
  for(const s of sources){
   for(const [field,stride] of [['pos',3],['normal',3],['uv',2]]){
    const a=g[field].subarray(vertices*stride,vertices*stride+s[field].length),b=s[field];
    assert.equal(a.constructor,b.constructor);
    const bytes=v=>Buffer.from(v.buffer,v.byteOffset,v.byteLength);
    assert.ok(bytes(a).equals(bytes(b)),`native material ${g.tiledMaterial} ${field} at vertex ${vertices}`);
   }
   for(const index of s.idx)assert.equal(g.idx[at++],index+vertices);
   vertices+=s.pos.length/3;
  }
  assert.equal(g.idx.length,at);assert.equal(g.pos.length,vertices*3);
 }
 assert.equal(courtyard.reduce((n,g)=>n+g.idx.length,0),sections.reduce((n,s)=>n+s.idx.length,0));
});
test('08 window groups sample native art in the angled lighting pass, without touching the plan or the door',()=>{
 const native=book.art.northReference;
 const north=model.groups.filter(m=>m.tiledView==='north');
 assert.equal(north.length,1);
 assert.deepEqual([north[0].tiledAsset,north[0].tiledTextureMode,north[0].idx.length],[native,1,6]);
 const relief=model.groups.filter(m=>m.tiledAsset===native&&m.tiledView==='angled');
 assert.ok(relief.length);
 assert.ok(relief.every(m=>m.tiledTextureMode===2&&mapLayerVisible(m,{pitch:Math.PI/6})&&!mapLayerVisible(m,{pitch:Math.PI/2})));
 const dorm=w.getBuilding('dorm-08');
 assert.deepEqual([dorm.entrance[0],dorm.entrance[2]],worldFromPixel(1384,3494));
 assert.equal(model.dormThresholdParts,37);
 assert.equal(w.getBuilding('dorm-09').playableInterior,false);
 assert.equal(model.triangles,model.groups.reduce((n,m)=>n+m.idx.length/3,0));
});

// Intersect a ray normal to a wall, from its exterior. Sample the finished
// material batches rather than relying on a count of authored apertures.
function firstWallDepth(groups,axis,forward,lateral,height,face){
 let closest=-Infinity;
 for(const g of groups){
  for(let i=0;i<g.idx.length;i+=3){
   const a=g.idx[i]*3,b=g.idx[i+1]*3,c=g.idx[i+2]*3,p=g.pos,along=2-axis;
   const u1=p[b+along]-p[a+along],w1=p[b+1]-p[a+1];
   const u2=p[c+along]-p[a+along],w2=p[c+1]-p[a+1],den=u1*w2-u2*w1;
   if(Math.abs(den)<1.e-8)continue;
   const u=lateral-p[a+along],w=height-p[a+1],s=(u*w2-u2*w)/den,t=(u1*w-u*w1)/den;
   if(s<-.00001||t<-.00001||s+t>1.00001)continue;
   const hit=forward*(p[a+axis]+s*(p[b+axis]-p[a+axis])+t*(p[c+axis]-p[a+axis])-face);
   if(Math.abs(hit)<1.35&&hit>closest)closest=hit;
  }
 }
 return closest;
}
test('the assembled 08 still has a recessed north gallery when its last atlas face retires',()=>{
 const north=w.getBuilding('dorm-08').bounds[1];
 // Include *every* angled mesh, even untextured bodies. A spare building box
 // drawn at wall depth would cover the windows and turn each hit back to zero.
 const solid=model.groups.filter(g=>g.tiledView==='angled'&&!g.billboard);
 for(const [nativeX,worldY,surface] of [[1364,4.55,-.555],[1364,3.85,.34],[1323,5.38,-.64],[1371.25,3.48,.008]]){
  const [x]=worldFromPixel(nativeX,3385);
  const actual=firstWallDepth(solid,2,-1,x,worldY,north);
  assert.ok(Math.abs(actual-surface)<.0002,`08 north x=${nativeX}, y=${worldY}: ${actual} vs ${surface}`);
 }
});
test('08 north, both its end walls and the four 09 walls close at human and upper-storey heights under their original rooflines',()=>{
 const court=model.groups.filter(g=>g.name.startsWith('r277-dorm-courtyard-material-'));
 const native=book.art.northReference;
 const wallShells=[...makeDormSouthFacade(worldFromPixel,native),...makeDorm08NorthFacade(worldFromPixel,native),...makeDormEndwalls(worldFromPixel,native),...makeDorm09CourtFacades(worldFromPixel,native),...makeDorm09Endwalls(worldFromPixel,native)];
 for(const [id,faces] of [['dorm-08',['n','e','w']],['dorm-09',['n','s','e','w']]]){
  const b=w.getBuilding(id),[x0,z0,x1,z1]=b.bounds;
  for(const tag of faces){
   const end=tag==='e'||tag==='w',axis=end?0:2,forward=tag==='s'||tag==='e'?1:-1,face={s:z1,n:z0,e:x1,w:x0}[tag];
   for(const f of [.09,.27,.48,.68,.91]){
    const at=end?z0+(z1-z0)*f:x0+(x1-x0)*f;
    const rim=3+b.h+(end?2*Math.min(f,1-f)*b.ridgeWorld:0);
    for(const y of [3+.68,3+2.2,3+b.h*.54,3+b.h-.16,...(end?[rim-.1]:[])]){
     const d=firstWallDepth(court,axis,forward,at,y,face);
     assert.ok(Number.isFinite(d),`${id}/${tag} open at ${f}, y=${y}`);
    }
    // A side ray above the wall can legitimately meet the pitched roof behind
    // its eave. Hold the original end-wall silhouette independently of the roof.
    assert.equal(firstWallDepth(wallShells,axis,forward,at,rim+.18,face),-Infinity,'no floating wall over the original roofline');
   }
  }
 }
});
test('the full 09 shell keeps its east staircase and west attic outlet open down to the intended closed surfaces',()=>{
 const [west,north,east]=w.getBuilding('dorm-09').bounds;
 const solid=model.groups.filter(g=>g.tiledView==='angled'&&!g.billboard);
 for(const [face,direction,u,y,depth] of [[east,1,6.63,5.32,-.46],[east,1,8.66,5.48,.252],
  [west,-1,8.35,21.47,-.465],[west,-1,9.395,21.32,.105],[west,-1,3.26,3.14,0]]){
  const d=firstWallDepth(solid,0,direction,north+u,y,face);
  assert.ok(Math.abs(d-depth)<.0002,`09 end wall u=${u}, y=${y}: ${d} vs ${depth}`);
 }
});
