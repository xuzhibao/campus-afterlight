import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildTiledModel,prepareTiledWorld,worldFromPixel} from '../src/ember/tiled-campus.js';
import {makeBox,mapLayerVisible} from '../src/ember/renderer.js';
import {TILED_LOOK_REPLACED_FACES} from '../src/ember/tiled-look-landmarks.js';

const assetsRoot=new URL('../public/ember-campus/tiled-r277/',import.meta.url);
const read=n=>JSON.parse(readFileSync(new URL(n,assetsRoot),'utf8'));
const book=read('r277-world.json'),buildings=read('buildings.json');
const w=prepareTiledWorld(book,buildings,read('game-bindings.json'));
const atlas='art/building-materials.png',size=buildings.materialAtlas.size;
const model=buildTiledModel(w,{[atlas]:{width:size[0],height:size[1]}},makeBox,{buildingAtlas:atlas,atlasSize:size});

test('only the 08 south atlas face is retired; all other registered exterior faces keep their original UV slots',()=>{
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
   const retired=b.id==='dorm-08'&&tag==='s'||TILED_LOOK_REPLACED_FACES[b.id]?.includes(tag);
   const expected=retired?0:gabled&&tag==='roof'?12:gabled&&['e','w'].includes(tag)?9:6;
   expectedCounts.set(key,(expectedCounts.get(key)??0)+expected);
   labels.set(key,[...(labels.get(key)??[]),b.id+' '+tag]);
  }
 }
 for(const [key,expected] of expectedCounts)assert.equal(counters.get(key)??0,expected,labels.get(key).join(', '));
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
