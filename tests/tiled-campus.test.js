import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {TILED_ID,worldFromPixel,pixelFromWorld,prepareTiledWorld,tiledNavClass,tiledLineClear,buildTiledModel} from '../src/ember/tiled-campus.js';
import {makeBox,mapLayerVisible} from '../src/ember/renderer.js';
import {TILED_CAMPUS_SAVE_KEY,LEGACY_CAMPUS_SAVE_KEY} from '../src/ember/persistence.js';

const root=new URL('../public/ember-campus/tiled-r277/',import.meta.url);
const file=p=>readFileSync(new URL(p,root));
const json=p=>JSON.parse(file(p));
const sha=p=>createHash('sha256').update(file(p)).digest('hex');
const manifest=json('r277-world.json'),buildings=json('buildings.json'),bindings=json('game-bindings.json'),sprites=json('sprites.json');
const world=prepareTiledWorld(manifest,buildings,bindings);

test('all 10,560 R277 cell classes and six tactical centers are preserved',()=>{
  assert.equal(manifest.sourceZipSha256,'f624b3d348a411b5c869bc5e82a04a7708cbc2ab09ad45066f3afd5169e3a5bb');
  const counts=[0,0,0];
  for(const n of world.nav.grid)counts[n]++;
  assert.deepEqual(counts,[5797,687,4076]);
  assert.equal(world.nav.grid.length,10560);
  assert.deepEqual(world.tactical.map(p=>p.id),[351,352,353,354,355,356]);
  for(const p of world.tactical){
    assert.equal(tiledNavClass(world.nav,p.x,p.z),0);
    const px=pixelFromWorld(p.x,p.z);
    assert.ok(px.every((n,i)=>Math.abs(n-p.pixel[i])<1e-9));
  }
  const seen=new Set([90*88+10]),q=[...seen];
  for(let i=0;i<q.length;i++){
    const j=q[i],x=j%88,z=(j/88)|0;
    for(const [a,b] of [[x-1,z],[x+1,z],[x,z-1],[x,z+1]]){
      if(a<0||a>=88||b<0||b>=120)continue;
      const k=b*88+a;
      if(!seen.has(k)&&world.nav.grid[k]<2){seen.add(k);q.push(k);}
    }
  }
  assert.equal(seen.size,6448);
  for(const p of world.tactical)assert.ok(seen.has(p.tileY*88+p.tileX));
});

test('grid supercover does not squeeze between diagonal boundaries or skip slow texels',()=>{
  const nav={origin:[0,0],cell:1,width:3,height:3,grid:Uint8Array.from([0,2,0,0,0,0,0,1,0])};
  assert.equal(tiledLineClear(nav,[.5,.5],[1.5,1.5]),false);
  assert.equal(tiledLineClear(nav,[.5,1.5],[.5,.5]),true);
  assert.equal(tiledLineClear(nav,[.5,2.5],[2.5,2.5]),true);
  assert.equal(tiledLineClear(nav,[.5,2.5],[2.5,2.5],true),false);
  assert.equal(tiledLineClear(world.nav,[-173.25,162.4],[-141.25,85.6]),false);
});
test('Tiled indoor bindings reach a verified walk cell, never an old projected door',()=>{
  const cafeteria=world.getBuilding('dining-01');
  const admitted=bindings.entries.map(x=>x.id);
  for(const b of world.buildings){
    assert.equal(b.playableInterior,admitted.includes(b.id));
    if(b.playableInterior)assert.equal(tiledNavClass(world.nav,b.entrance[0],b.entrance[2]),0);
  }
  assert.equal(cafeteria.playableInterior,true);
  assert.notDeepEqual([cafeteria.entrance[0],cafeteria.entrance[2]],worldFromPixel(521.25,3643));
  assert.notEqual(TILED_CAMPUS_SAVE_KEY,LEGACY_CAMPUS_SAVE_KEY);
});

test('native plan, oblique art and atlas stay separate with exact build assets',()=>{
  const png=file(manifest.art.northReference);
  assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[2816,3840]);
  assert.equal(sha(manifest.art.ground),'cc90832015c2d9b4f1449132f558a7e6e23472ac71e4911922179327eef806c2');
  assert.equal(sha('art/building-materials.png'),buildings.materialAtlas.sha256);
  for(const p of sprites.pages)assert.equal(sha(p.file),p.sha256);
  assert.equal(sprites.sprites.length,668);
  for(const item of sprites.sprites)assert.ok(item.footPx.every(Number.isFinite)&&item.crop[2]>0&&item.crop[3]>0);
  const names=[manifest.art.northReference,manifest.art.ground,manifest.art.unraisedArchitecture,'art/building-materials.png',...sprites.pages.map(p=>p.file)];
  const mock=Object.fromEntries(names.map(p=>[p,{width:1024,height:1024}]));
  const model=buildTiledModel(world,mock,makeBox,{buildingAtlas:'art/building-materials.png',atlasSize:buildings.materialAtlas.size,sprites:sprites.sprites});
  assert.equal(model.kind,TILED_ID);
  assert.equal(model.volumeCount,33);
  assert.equal(model.sourceSpriteCount,668);
  assert.equal(model.groups.filter(g=>g.tiledView==='north').length,1);
  assert.ok(model.groups.filter(g=>g.billboard).length>0);
  assert.ok(model.groups.filter(g=>g.tiledCastShadow).length>0);
  for(const g of model.groups){
    if(g.tiledView==='north')assert.equal(mapLayerVisible(g,{pitch:Math.PI/6}),false);
    if(g.tiledView==='angled')assert.equal(mapLayerVisible(g,{pitch:Math.PI/2}),false);
  }
});
