import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {STAND_A_SOURCE} from '../src/ember/tiled-stand-a-registration.js';
import {makeWestStandA,standAFeet,STAND_A_ID,STAND_A_ART,liftedStandAProp} from '../src/ember/tiled-look-stand-a.js';
import {STAND_B_ART} from '../src/ember/tiled-look-stand-b.js';
import {makeTiledContactField} from '../src/ember/tiled-light.js';
import {makeBox,mapLayerVisible} from '../src/ember/renderer.js';
import {prepareTiledWorld,worldFromPixel,buildTiledModel,tiledNavClass,tiledFootFree} from '../src/ember/tiled-campus.js';

const read=f=>JSON.parse(readFileSync(new URL('../public/ember-campus/tiled-r277/'+f,import.meta.url)));
const world=prepareTiledWorld(read('r277-world.json'),read('buildings.json'),read('game-bindings.json'));
const {stats,groups}=makeWestStandA(worldFromPixel);

test('R277 A rows follow the two blue blocks, repairs, timing hut, three shelters and surviving PA horn',()=>{
 const {objects,seatMarks,cases}=STAND_A_SOURCE;
 assert.deepEqual(objects.map(o=>o[0]),[218,220,463,464,467,469,472,473,746,747,748,749,904,905,962,1010,1011,1062,1063,1146,1147,1148,1149]);
 assert.equal(seatMarks.length,64);
 assert.deepEqual(seatMarks.filter(m=>m[3]===2).map(m=>m.slice(0,3)),[[463,1,2],[463,7,1],[464,1,2],[464,7,1]]);
 assert.deepEqual([stats.occupied,stats.missing,stats.middleMounts,stats.seatRepairs,stats.sheds,stats.cases],[60,4,0,2,3,3]);
 assert.deepEqual([stats.clockPanes,stats.horns,stats.strippedHorns,stats.wrecks],[3,1,1,1]);
 assert.deepEqual(cases.map(c=>c.slice(0,4)),[[482,2360,503,2373],[502,2365,523,2378],[532,2368,553,2381]]);
 assert.equal(world.getBuilding(STAND_A_ID).playableInterior,false);
 assert.equal(groups.length,5);
 for(const g of groups){
  assert.equal(mapLayerVisible(g,{pitch:Math.PI/2}),false);
  assert.equal(g.tiledStructure,g.tiledCastShadow);
  assert.ok(g.pos.every(Number.isFinite)&&g.normal.every(Number.isFinite));
  assert.ok(g.uv.every(v=>v>=0&&v<=1));
  assert.ok(g.idx.every(i=>i*3<g.pos.length));
 }
});

test('the 80 ground contacts stay on BLOCK, while the empty aisle and B aid route retain daylight and access',()=>{
 const feet=standAFeet();
 assert.equal(feet.length,80);
 for(const [a,b,c,d] of feet){
  for(const x of [a,c])for(const z of [b,d])assert.equal(tiledNavClass(world.nav,...worldFromPixel(x,z)),2);
 }
 const a=makeTiledContactField(world,[],worldFromPixel,true),b=makeTiledContactField(world,[],worldFromPixel,true,true);
 const at=(buf,x,z)=>buf.rgba[(Math.floor(z/8)*buf.width+Math.floor(x/8))*4];
 assert.ok(at(a,530,2295)>0);assert.equal(at(b,530,2295),0);
 for(const [x,z] of [[565,2184],[449,2392],[581,2474]]){assert.equal(at(a,x,z),0);assert.ok(at(b,x,z)>0);}
 assert.deepEqual(a.rgba.subarray(320*a.width*4),b.rgba.subarray(320*b.width*4));
 assert.ok(tiledFootFree(world.nav,...worldFromPixel(438,2704)));
});

test('only the six matching A-side source sprites are replaced; the north pass and B structure are identical',()=>{
 const {pages,sprites}=read('sprites.json');
 const opts={buildingAtlas:'art/building-materials.png',atlasSize:[320,928],sprites};
 const art={width:512,height:384};
 const assets=Object.fromEntries([opts.buildingAtlas,...pages.map(p=>p.file)].map(k=>[k,{width:1024,height:1024}]));
 assets[STAND_B_ART]=art;
 const lifted=sprites.filter(liftedStandAProp);
 assert.deepEqual(lifted.map(s=>s.id).sort((a,b)=>a-b),[218,220,472,473,747,748]);
 assert.ok(!liftedStandAProp({...lifted[0],sourceLayerId:0}));
 assert.ok(!liftedStandAProp({...lifted[0],source:{gid:0}}));
 const before=buildTiledModel(world,assets,makeBox,{...opts,sprites:sprites.filter(p=>!liftedStandAProp(p))});
 const after=buildTiledModel(world,{...assets,[STAND_A_ART]:art},makeBox,opts);
 for(const take of [g=>g.tiledView==='north',g=>g.tiledAsset===STAND_B_ART,g=>g.billboard]){
  assert.ok(before.groups.some(take));assert.deepEqual(after.groups.filter(take),before.groups.filter(take));
 }
 assert.equal(before.volumeCount,after.volumeCount);
 assert.equal(before.standAidParts,after.standAidParts);
});
