import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {buildTiledModel,prepareTiledWorld,worldFromPixel} from '../src/ember/tiled-campus.js';
import {makeBox} from '../src/ember/renderer.js';

const read=f=>readFileSync(new URL('../public/ember-campus/tiled-r277/'+f,import.meta.url));
const json=f=>JSON.parse(read(f));
const atlas=json('sprites.json'),world=prepareTiledWorld(json('r277-world.json'),json('buildings.json'),json('game-bindings.json'));
const bitmaps=Object.fromEntries(atlas.pages.map(({file,size:[width,height]})=>[file,{width,height}]));
const signature=(page,x,z,u,v)=>[page,...[x,z,u,v].map(Math.fround)].join(':');
const sourceKey=({file,footPx,crop:[u,v]})=>signature(file,...worldFromPixel(...footPx),(u+.5)/bitmaps[file].width,(v+.5)/bitmaps[file].height);
function instances(model){
 const keys=[];
 for(const g of model.groups.filter(g=>g.billboard)){
  assert.equal(g.tiledView,'angled');
  for(let first=0;first<g.pos.length/3;first+=4)
   keys.push(signature(g.tiledAsset,g.pos[first*3],g.pos[first*3+2],g.uv[first*2],g.uv[first*2+1]));
 }
 return keys.sort();
}

test('R53 roof artwork survives on the original north sheet; only its two false courtyard billboards retire',()=>{
 const marks=atlas.sprites.filter(s=>s.sourceLayerId===110);
 assert.deepEqual(marks.map(s=>[s.id,s.source.gid]),[[775,15210],[776,15209]]);
 assert.equal(createHash('sha256').update(read(world.manifest.art.northReference)).digest('hex'),'5a047d0f11820743cdf871b48357d2b536c4e3ac6313c0e4ac1ad5b3c2b806a7');
 const model=buildTiledModel(world,bitmaps,makeBox,{sprites:atlas.sprites});
 const excluded=new Set([61,536,537,775,776]); // three earlier station replacements plus the two R53 roof marks
 assert.equal(model.sourceSpriteCount,668);
 assert.deepEqual(instances(model),atlas.sprites.filter(s=>!excluded.has(s.id)).map(sourceKey).sort());
 assert.equal(model.groups.find(g=>g.tiledView==='north').tiledAsset,world.manifest.art.northReference);
});

test('a reused roof crop or another prop on layer 110 can still stand in the scene',()=>{
 const [scratches,toolbox]=atlas.sprites.filter(s=>s.sourceLayerId===110);
 const newObjects=[{...scratches,id:9001},{...toolbox,sourceLayerId:9002}];
 const model=buildTiledModel(world,bitmaps,makeBox,{sprites:[scratches,toolbox,...newObjects]});
 assert.deepEqual(instances(model),newObjects.map(sourceKey).sort());
});
