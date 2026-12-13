import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {makeGalleryWindfall} from '../src/ember/tiled-look-gallery-windfall.js';
import {buildTiledModel,prepareTiledWorld,pixelFromWorld,worldFromPixel,tiledFootFree,tiledLineClear} from '../src/ember/tiled-campus.js';
import {makeBox,mapLayerVisible} from '../src/ember/renderer.js';

const read=f=>JSON.parse(readFileSync(new URL('../public/ember-campus/tiled-r277/'+f+'.json',import.meta.url)));
const manifest=read('r277-world'),world=prepareTiledWorld(manifest,read('buildings'),read('game-bindings'));
const {sprites,pages}=read('sprites'),atlas=Object.fromEntries(pages.map(p=>[p.file,{width:p.size[0],height:p.size[1]}]));
const make=items=>makeGalleryWindfall(worldFromPixel,items,atlas);
const {item,group,feet}=make(sprites);

test('the west shoulder lifts only #122; the matching #132 and the upright DEP props keep their poses',()=>{
  assert.equal(item.id,122);
  assert.equal(item.sourceRgbaSha256,'9d69ccc2873fdf1ebbc838da8bc76b5f04c1102cadae8887235cbd2016ed1c51');
  assert.equal(sprites.find(p=>p.id===132).sourceRgbaSha256,item.sourceRgbaSha256);
  assert.equal(make(sprites.filter(p=>p!==item)),undefined);
  for(const patch of [{sourceLayerId:3},{source:{...item.source,gid:14495}},{footPx:[2070,1526]},{crop:[0,0,64,64]}]){
    assert.equal(make([{...item,...patch}]),undefined);
  }
});

test('six low forked sections stay on the old two-ink cut; the path under the broken trunk is clear',()=>{
  assert.equal(group.tiledMaterial,5);
  assert.ok(group.tiledCastShadow&&!group.tiledStructure&&!group.billboard&&!group.tiledSignal);
  assert.equal(mapLayerVisible(group,{pitch:Math.PI/2}),false);
  for(const yaw of [45,135,225,315])assert.ok(mapLayerVisible(group,{yaw:yaw*Math.PI/180,pitch:Math.PI/6}));
  const [u,v]=item.crop,texture=atlas[item.file],tones=new Set();
  for(let i=0;i<group.pos.length;i+=3){
    const [x,h,z]=group.pos.subarray(i,i+3),[a,b]=pixelFromWorld(x,z);
    assert.ok(a>=2054&&a<2086&&b>=1485&&b<1525);
    assert.ok(h>=3&&h<=3.16001);
    tones.add(group.uv[i/3*2]*texture.width-u);
    assert.equal(group.uv[i/3*2+1]*texture.height-v,38.5);
  }
  assert.deepEqual(tones,new Set([15.5,17.5]));
  // Every physical edge has a return face, including both splinter ends.
  const edges=new Map(),uses=new Map();
  for(let i=0;i<group.idx.length;i+=3){
    const tri=[...group.idx.subarray(i,i+3)].map(n=>group.pos.subarray(3*n,3*n+3).join(':'));
    for(let j=0;j<3;j++){
      const a=tri[j],b=tri[(j+1)%3];assert.notEqual(a,b);
      const key=[a,b].sort().join('|');
      edges.set(key,(edges.get(key)??0)+(a<b?1:-1));
      uses.set(key,(uses.get(key)??0)+1);
    }
  }
  for(const [edge,balance] of edges){assert.equal(balance,0);assert.equal(uses.get(edge),2);}
  assert.ok(tiledFootFree(world.nav,...worldFromPixel(...item.footPx)));
  assert.ok(tiledLineClear(world.nav,worldFromPixel(2064,1392),worldFromPixel(2064,1525)));
  assert.deepEqual([...world.nav.grid],manifest.navigation.cells);
  assert.equal(world.nav.grid.length,10560);assert.equal(world.tactical.length,6);
});

test('shipping model retires exactly one card; contact stays local and the native north pass is identical',()=>{
  const build=parts=>buildTiledModel(world,atlas,makeBox,{sprites:parts});
  const before=build(sprites.map(p=>p===item?{...p,sourceLayerId:99}:p)),after=build(sprites);
  const cards=m=>m.groups.filter(g=>g.billboard).reduce((n,g)=>n+g.idx.length/6,0);
  assert.equal(cards(before)-cards(after),1);
  assert.equal(after.sourceSpriteCount,668);
  // A mode-2 sprite batch on this same atlas must not eat the vertex colours.
  const timber=after.groups.filter(g=>g.tiledAsset===item.file&&g.tiledTextureMode===3&&g.tiledMaterial===5);
  assert.equal(timber.length,1);
  assert.equal(timber[0].color.length,timber[0].pos.length);
  assert.deepEqual(timber[0].color,group.color);
  const plate=m=>m.groups.filter(g=>g.tiledView==='north');
  assert.deepEqual(plate(before),plate(after));
  const prev=before.tiledLook.contact,now=after.tiledLook.contact;
  let change=0;
  for(let i=0;i<prev.rgba.length;i+=4)if(now.rgba[i]!==prev.rgba[i]){
    const x=i/4%now.width*8+4,z=Math.floor(i/4/now.width)*8+4;
    assert.ok(feet.some(([l,t,r,b])=>x>=l-6.5&&x<=r+6.5&&z>=t-6.5&&z<=b+6.5));
    change++;
  }
  assert.ok(change>0);
});

test('weathered rind, recessed split and exposed fibres share the six original feet lines',()=>{
  assert.equal(feet.length,10);
  assert.equal(group.tiledTextureMode,3);
  assert.equal(group.color.length,group.pos.length);
  const seam=[],joint=[],top=[],end=[];
  for(let i=0;i<group.pos.length;i+=3){
    const [x,h,z]=group.pos.subarray(i,i+3),[a,b]=pixelFromWorld(x,z);
    const [r,g,blue]=group.color.subarray(i,i+3);
    assert.ok(r>=g&&g>=blue&&blue>0&&r<1.5);
    if(h===3)joint.push(r);
    if(h>=3.09)top.push(r);
    if(b>1522&&h>3.06&&a<2074){
      end.push(r);
      if(a>2070&&a<2072.5&&h>3.10&&h<3.11)seam.push(b);
    }
  }
  assert.ok(Math.max(...joint)<.45);
  assert.ok(Math.min(...top)<.2&&Math.max(...top)>1);
  assert.ok(Math.min(...end)<.3&&Math.max(...end)>1.3);
  assert.ok(Math.min(...seam)<1523.1);
  assert.ok(Math.abs(Math.max(...group.pos.filter((v,i)=>i%3===1))-3.16)<1e-5);
});
