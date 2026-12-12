import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {structureTags,localSurvivorRange,friendlyCoverRuns} from '../src/ember/survivor-cover.js';
import {prepareTiledWorld,buildTiledModel,worldFromPixel} from '../src/ember/tiled-campus.js';
import {makeDorm07StreetPlates} from '../src/ember/tiled-look-07-street.js';
import {makeBox} from '../src/ember/renderer.js';

test('the local survivor owns exactly their draw indices even between identical neighbouring actors',()=>{
  const stamp=(n,localSurvivor=false)=>({pos:new Float32Array(n*3),localSurvivor});
  const npc=stamp(36),survivor=stamp(36,true),bag=stamp(12);
  assert.deepEqual(localSurvivorRange([bag,npc,survivor,npc,bag]),{first:48,count:36});
  assert.deepEqual(localSurvivorRange([survivor,bag,npc]),{first:0,count:36});
  assert.equal(localSurvivorRange([bag,npc,npc]),null);
  assert.equal(localSurvivorRange([]),null);
});

test('structure runs cover a whole material bin exactly without letting a prop inherit a wall mark',()=>{
  const tag=p=>structureTags(p,v=>Math.abs(v),v=>v>0);
  assert.deepEqual(tag([3,6,3]),{tiledStructure:true});
  assert.deepEqual(tag([-3,-6]),{tiledStructure:false});
  assert.deepEqual(tag([0,-3,6,3,0,-6,3]),{tiledStructure:false,tiledCoverRuns:[[0,3,0],[3,9,1],[12,6,0],[18,3,1]]});
});

test('the production model marks opaque walls and roof indices, excluding route plates, sprites and ground',()=>{
  const read=file=>JSON.parse(readFileSync(new URL('../public/ember-campus/tiled-r277/'+file,import.meta.url),'utf8'));
  const book=read('r277-world.json'),b=read('buildings.json'),w=prepareTiledWorld(book,b,read('game-bindings.json'));
  const atlas='art/building-materials.png', [width,height]=b.materialAtlas.size;
  const sprites=read('sprites.json').sprites,images=Object.fromEntries(sprites.map(s=>[s.file,{width:1024,height:1024}]));
  const model=buildTiledModel(w,{...images,[atlas]:{width,height}},makeBox,{buildingAtlas:atlas,sprites,atlasSize:[width,height]});
  const plates=makeDorm07StreetPlates(worldFromPixel,book.art.northReference)[0];
  const materials=model.groups.filter(g=>g.name.startsWith('r277-dorm-courtyard-material-'));
  assert.ok(materials.length>=3);
  for(const g of materials){
    if(g.tiledMaterial!==plates.tiledMaterial)assert.equal(g.tiledStructure,true);
    else assert.deepEqual(g.tiledCoverRuns,[[0,g.idx.length-plates.idx.length,1],[g.idx.length-plates.idx.length,plates.idx.length,0]]);
  }
  assert.ok(model.groups.filter(g=>g.tiledAsset===atlas).every(g=>g.tiledStructure));
  const nonWalls=model.groups.filter(g=>g.billboard||g.tiledSignal||g.tiledView==='north'||g.tiledAsset===book.art.ground);
  for(const predicate of [g=>g.billboard,g=>g.tiledSignal,g=>g.tiledView==='north',g=>g.tiledAsset===book.art.ground])assert.ok(nonWalls.some(predicate));
  assert.ok(nonWalls.every(g=>!g.tiledStructure&&!g.tiledCoverRuns));
  for(const g of model.groups.filter(g=>g.tiledCoverRuns)){
    let offset=0;for(const [first,count,mark] of g.tiledCoverRuns){
      assert.equal(first,offset);assert.ok(count>0&&count%3===0);assert.ok(mark===0||mark===1);offset+=count;
    }
    assert.equal(offset,g.idx.length);
  }
});

test('the escort and supply block can receive the player trace without tinting a hostile, marker or visible survivor',()=>{
 const stamp=(n,flags={})=>({pos:new Float32Array(n*3),...flags});
 const hero=stamp(24,{localSurvivor:true}),hostile=stamp(12),tech=stamp(18,{friendlyCover:true}),box=stamp(9,{friendlyCover:true}),ring=stamp(3);
 assert.equal(friendlyCoverRuns([hero,hostile,ring]),null);
 assert.deepEqual(friendlyCoverRuns([hero,hostile,tech,box,ring]),[[0,36,0],[36,27,1],[63,3,0]]);
 assert.deepEqual(friendlyCoverRuns([tech,ring,{...hero,friendlyCover:true},box]),[[0,18,1],[18,27,0],[45,9,1]]);
});
