import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {makeGalleryCanopy} from '../src/ember/tiled-look-gallery-canopy.js';
import {makeBox,mapLayerVisible,receivesLocalTrace} from '../src/ember/renderer.js';
import {worldFromPixel,pixelFromWorld,prepareTiledWorld,tiledNavClass,tiledFootFree,buildTiledModel,SLOW} from '../src/ember/tiled-campus.js';

const read=f=>JSON.parse(readFileSync(new URL('../public/ember-campus/tiled-r277/'+f+'.json',import.meta.url)));
const manifest=read('r277-world'),world=prepareTiledWorld(manifest,read('buildings'),read('game-bindings'));
const {sprites,pages}=read('sprites'),images=Object.fromEntries(pages.map(p=>[p.file,{width:p.size[0],height:p.size[1]}]));
const grove=parts=>makeGalleryCanopy(worldFromPixel,parts,images);
const {item,groups,contacts}=grove(sprites);
const cuts=sprites.filter(p=>p.sourceComponent===item.sourceComponent);

test('only the surveyed centre cut of layer-3 canopy 117 leaves the old camera-facing atlas',()=>{
  assert.deepEqual(cuts.map(s=>s.id),[1,2,3].map(i=>'canopy-component-117-part-'+i));
  assert.equal(item,cuts[1]);
  assert.equal(item.sourceRgbaSha256,'6c8634acfa829e8e7a9d8741785afdc05bc25e689bb8de6e72f74875d3449d6b');
  assert.deepEqual(item.crop,[208,305,33,72]);
  assert.equal(grove(sprites.filter(s=>s!==item)),undefined);
  for(const patch of [{sourceLayerId:4},{id:'copy'},{role:'prop'},{pixelRect:[1945,1378,33,72]},{footPx:[1960,1451]}])
    assert.equal(grove([{...item,...patch}]),undefined);
});

test('three closed crowns use the original UV cut, retain the player trace and never enter an adjacent strip',()=>{
  assert.equal(groups.length,2);
  for(const g of groups){
    assert.equal(g.tiledAsset,item.file);
    assert.ok(!g.billboard&&!g.id&&!g.entrance&&!g.tiledSignal&&receivesLocalTrace(g));
    assert.equal(mapLayerVisible(g,{pitch:Math.PI/2}),false);
    for(const yaw of [45,135,225,315])assert.ok(mapLayerVisible(g,{pitch:Math.PI/6,yaw:yaw*Math.PI/180}));
    assert.ok(g.pos.every(Number.isFinite)&&g.color.every(Number.isFinite));
    if(g.tiledMaterial===6)assert.equal(g.color.length,g.pos.length);
    const edges=new Map();
    for(let i=0;i<g.pos.length;i+=3){
      const [x,h,z]=g.pos.subarray(i,i+3),[a,b]=pixelFromWorld(x,z);
      assert.ok(a>=1945&&a<1978&&b>=1379&&b<1451&&h>=3&&h<9.64);
      if(h<=5)assert.equal(tiledNavClass(world.nav,x,z),SLOW);
      const u=g.uv[i/3*2]*1024,v=g.uv[i/3*2+1]*1024;
      assert.ok(u>=208&&u<241&&v>=305&&v<377);
    }
    for(let i=0;i<g.idx.length;i+=3){
      const tri=[...g.idx.subarray(i,i+3)].map(j=>g.pos.subarray(j*3,j*3+3).join(':'));
      for(let j=0;j<3;j++){
        const a=tri[j],b=tri[(j+1)%3];assert.notEqual(a,b);
        const k=[a,b].sort().join('|'),edge=edges.get(k)??[0,0];
        edge[a<b?0:1]++;edges.set(k,edge);
      }
    }
    for(const counts of edges.values())assert.deepEqual(counts,[1,1]);
  }
});

test('only three local sockets replace the old single contact; all original ground orders remain valid',()=>{
  const build=parts=>buildTiledModel(world,images,makeBox,{sprites:parts});
  const before=build(sprites.map(p=>p===item?{...p,sourceComponent:'archived'}:p)),after=build(sprites);
  const cards=model=>model.groups.filter(g=>g.billboard).reduce((sum,g)=>sum+g.idx.length/6,0);
  assert.equal(cards(before)-cards(after),1);
  assert.equal(after.sourceSpriteCount,668);
  assert.deepEqual(before.groups.filter(g=>g.tiledView==='north'),after.groups.filter(g=>g.tiledView==='north'));
  assert.deepEqual(contacts.map(s=>s.footPx),[[1958.5,1397.5],[1958.5,1423.5],[1957.5,1450.5]]);
  for(const c of [item,...contacts])assert.ok(tiledFootFree(world.nav,...worldFromPixel(...c.footPx)));
  const old=before.tiledLook.contact,now=after.tiledLook.contact;
  let changes=0;
  for(let i=0;i<old.rgba.length;i+=4)if(old.rgba[i]!==now.rgba[i]){
    const a=i/4%now.width*8+4,b=Math.floor(i/4/now.width)*8+4;
    assert.ok([item,...contacts].some(({footPx:[x,z]})=>Math.hypot(a-x,b-z)<13));
    changes++;
  }
  assert.ok(changes>0);
  assert.deepEqual([...world.nav.grid],manifest.navigation.cells);
  assert.equal(world.nav.grid.length,10560);assert.equal(world.tactical.length,6);
});
