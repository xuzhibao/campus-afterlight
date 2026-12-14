import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {buildTiledModel,prepareTiledWorld,worldFromPixel} from '../src/ember/tiled-campus.js';
import {makeBox} from '../src/ember/renderer.js';
import {EAST_TWIN_ART} from '../src/ember/tiled-look-east-tree-roots.js';

const read=f=>readFileSync(new URL('../public/ember-campus/tiled-r277/'+f,import.meta.url));
const json=f=>JSON.parse(read(f));
const atlas=json('sprites.json'),world=prepareTiledWorld(json('r277-world.json'),json('buildings.json'),json('game-bindings.json'));
const bitmaps=Object.fromEntries(atlas.pages.map(({file,size:[width,height]})=>[file,{width,height}]));
bitmaps[EAST_TWIN_ART]={width:64,height:64};
const signature=(page,x,z,u,v)=>[page,...[x,z,u,v].map(Math.fround)].join(':');
// Fifteen layer-3 promenade crowns now pivot on the real upper trunk
// at native x2617; the full source-row check lives beside that geometry.
const grounded=new Set([315,321,325,329,335,339,347,352,354,358,365,370,374,376,383].map(id=>'canopy-component-'+id));
const sourceKeys=({file,footPx,sourceLayerId,id,crop:[u,v]})=>{
 if(sourceLayerId===3&&id==='canopy-component-339')return [
  signature(EAST_TWIN_ART,...worldFromPixel(2617,3328),1.5/64,1.5/64),
  signature(EAST_TWIN_ART,...worldFromPixel(2637,3324),32.5/64,1.5/64)];
 return [signature(file,...worldFromPixel(sourceLayerId===3&&grounded.has(id)?2617:footPx[0],footPx[1]),
  (u+.5)/bitmaps[file].width,(v+.5)/bitmaps[file].height)];
};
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
 // Match only the registered gallery objects, never a whole layer
 // or a shared crop used by a different prop.
 const exhibits=atlas.sprites.filter(s=>s.sourceLayerId===43&&s.source.file==='art/source/r19_east_gallery.png'&&
  [576,577,578,579,580,581].includes(s.id));
 assert.deepEqual(exhibits.map(s=>[s.id,s.source.gid]).sort((a,b)=>a[0]-b[0]),
  [[576,15046],[577,15047],[578,15048],[579,15049],[580,15050],[581,15050]]);
 const banners=atlas.sprites.filter(s=>s.sourceLayerId===83&&s.source.file==='art/source/r39_gallery_banners.png'&&
  [705,706,707].includes(s.id));
 assert.deepEqual(banners.map(s=>[s.id,s.source.gid,...s.footPx]).sort((a,b)=>a[0]-b[0]),
  [[705,15147,2170,1511],[706,15148,2273,1511],[707,15149,2387,1509]]);
 const windfall=atlas.sprites.filter(s=>s.id===122&&s.sourceLayerId===4&&s.source.file==='art/source/aftermath.png');
 assert.deepEqual(windfall.map(s=>[s.id,s.source.gid,...s.footPx]),[[122,14500,2070,1525]]);
 const grove=atlas.sprites.filter(s=>['canopy-component-117-part-1','canopy-component-117-part-2','canopy-component-117-part-3'].includes(s.id)&&s.sourceLayerId===3);
 assert.deepEqual(grove.map(s=>s.pixelRect),[[1947,1307,29,72],[1945,1379,33,72],[1920,1451,52,65]]);
 const bend=atlas.sprites.filter(s=>s.sourceLayerId===3&&[135,154,158,159].some(id=>s.id==='canopy-component-'+id));
 assert.deepEqual(bend.map(s=>s.pixelRect),[[1889,1433,24,27],[1891,1474,21,27],[1860,1479,20,22],[1909,1520,36,32]]);
 const excluded=new Set([61,536,537,775,776,...bend.map(s=>s.id),...grove.map(s=>s.id),...windfall.map(s=>s.id),...exhibits.map(s=>s.id),...banners.map(s=>s.id)]);
 assert.equal(model.sourceSpriteCount,668);
 assert.deepEqual(instances(model),atlas.sprites.filter(s=>!excluded.has(s.id)).flatMap(sourceKeys).sort());
 assert.equal(model.groups.find(g=>g.tiledView==='north').tiledAsset,world.manifest.art.northReference);
});

test('a reused roof crop or another prop on layer 110 can still stand in the scene',()=>{
 const [scratches,toolbox]=atlas.sprites.filter(s=>s.sourceLayerId===110);
 const newObjects=[{...scratches,id:9001},{...toolbox,sourceLayerId:9002}];
 const model=buildTiledModel(world,bitmaps,makeBox,{sprites:[scratches,toolbox,...newObjects]});
 assert.deepEqual(instances(model),newObjects.flatMap(sourceKeys).sort());
});
