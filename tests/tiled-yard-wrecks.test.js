import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {makeYardWrecks,yardWreck} from '../src/ember/tiled-look-yard-wrecks.js';
import {prepareTiledWorld,worldFromPixel,pixelFromWorld,tiledNavClass,buildTiledModel,tiledFootFree,tiledLineClear,BLOCKED} from '../src/ember/tiled-campus.js';
import {makeBox,mapLayerVisible} from '../src/ember/renderer.js';

const read=f=>readFileSync(new URL('../public/ember-campus/tiled-r277/'+f,import.meta.url));
const json=f=>JSON.parse(read(f+'.json')),manifest=json('r277-world'),{sprites,pages}=json('sprites');
const world=prepareTiledWorld(manifest,json('buildings'),json('game-bindings'));
const {northReference:north,ground}=manifest.art;
const atlas=Object.fromEntries(pages.map(({file,size})=>[file,{width:size[0],height:size[1]}]));
const yard=makeYardWrecks(worldFromPixel,north,ground,sprites,atlas);

test('only the depot and gallery wrecks and their adjacent rubble lift, never the eastern lamp car or DEP tent',()=>{
  assert.deepEqual(sprites.filter(yardWreck).map(p=>p.id),[53,83,113]);
  assert.deepEqual([...yard.lifted].map(p=>p.id).sort((a,b)=>a-b),[53,56,83,86,113,118]);
  for(const p of yard.lifted){
    const car=yardWreck(p);
    assert.equal(p.sourceRgbaSha256,car?'2f74e44730b0fb4ccb3821fbb9c71bc0eaca375b80c1cb10589ba30f3b7e326e':
      '0aa3d4344cd571e200aa4ed939a52ca1262ff8a55e318a5a0b8a2fa9652e1210');
    const reused=[{...p,id:20000},{...p,sourceLayerId:19},{...p,footPx:[11,22]},{...p,source:{...p.source,gid:14493}},
      {...p,crop:[0,0,64,64]},{...p,pixelRect:[0,0,64,64]}];
    assert.equal(makeYardWrecks(worldFromPixel,north,ground,reused,atlas).lifted.size,0);
  }
  assert.equal(sprites.filter(p=>p.source?.gid===14495).length,11);
  for(const id of [70,92,93])assert.ok(!yard.lifted.has(sprites.find(p=>p.id===id)));
});

test('four separate tyre contact flats per body sit exactly on the original three blocked cells',()=>{
  assert.equal(yard.feet.length,12);
  const touched=new Set(),flats=yard.feet.map(()=>new Set());
  for(const g of yard.groups.filter(g=>g.name.startsWith('r277-wreck-'))){
    const owner={53:'27:24',83:'21:32',113:'63:44'}[g.name.split('-')[2]];
    for(let i=0;i<g.pos.length;i+=3){
      const [x,y,z]=g.pos.subarray(i,i+3),[px,pz]=pixelFromWorld(x,z);
      const tile=Math.floor(px/32)+':'+Math.floor(pz/32);
      assert.equal(tile,owner);
      assert.equal(tiledNavClass(world.nav,x,z),BLOCKED);
      assert.ok(y>=3&&y<5.14);
      if(y!==3)continue;
      touched.add(tile);
      const k=yard.feet.findIndex(([l,t,r,b])=>px>=l&&px<=r&&pz>=t-.0001&&pz<=b+.0001);
      assert.ok(k>=0);flats[k].add(x+':'+z);
    }
  }
  assert.equal(touched.size,3);
  for(const flat of flats)assert.equal(flat.size,4);
  for(const g of yard.groups.filter(g=>g.name==='r277-broken-masonry')){
    for(let i=0;i<g.pos.length;i+=3){
      const [x,y,z]=g.pos.subarray(i,i+3);
      if(tiledNavClass(world.nav,x,z)!==BLOCKED)assert.ok(y<3.085);
    }
  }
  assert.ok(tiledFootFree(world.nav,...worldFromPixel(720,1104)));
  assert.equal(world.nav.grid.length,10560);assert.deepEqual([...world.nav.grid],manifest.navigation.cells);
  assert.equal(world.tactical.length,6);
});

test('tinted metal, non-emissive glass and broken masonry have coherent faces and stay off the north plate',()=>{
  for(const g of yard.groups){
    assert.ok(!g.billboard&&!g.tiledSignal);
    assert.ok(!mapLayerVisible(g,{pitch:Math.PI/2}));
    assert.ok(mapLayerVisible(g,{pitch:.35}));
    assert.ok(g.uv.every(x=>Number.isFinite(x)&&x>0&&x<1));
    assert.equal(g.tiledCastShadow,g.tiledMaterial!==1);
    for(let i=0;i<g.idx.length;i+=3){
      const [a,b,c]=Array.from(g.idx.subarray(i,i+3),j=>j*3);
      const u=[0,1,2].map(j=>g.pos[b+j]-g.pos[a+j]),v=[0,1,2].map(j=>g.pos[c+j]-g.pos[a+j]);
      const n=[0,1,2].map(j=>u[(j+1)%3]*v[(j+2)%3]-u[(j+2)%3]*v[(j+1)%3]);
      assert.ok(n.reduce((f,t,j)=>f+t*g.normal[a+j],0)/Math.hypot(...n)>.999,g.name);
    }
  }
  const glass=yard.groups.filter(g=>g.tiledMaterial===3);
  assert.equal(glass.length,3);
  for(const group of glass)assert.equal(group.idx.length,4*6);
  assert.equal(createHash('sha256').update(read(north)).digest('hex'),'5a047d0f11820743cdf871b48357d2b536c4e3ac6313c0e4ac1ad5b3c2b806a7');
});

test('shipping render hook retires precisely six upright cards; tyre shadows stay on the local shoulders',()=>{
  const build=assets=>buildTiledModel(world,{...atlas,[north]:{width:2816,height:3840},...assets},makeBox,{sprites});
  const before=build({}),after=build({[ground]:{width:2816,height:3840}});
  const cards=m=>m.groups.filter(g=>g.billboard).reduce((n,g)=>n+g.pos.length/12,0);
  assert.equal(cards(before)-cards(after),6);
  assert.equal(after.sourceSpriteCount,668);
  const plate=m=>m.groups.filter(g=>g.tiledView==='north');
  assert.deepEqual(plate(before),plate(after));
  const old=before.tiledLook.contact.rgba,now=after.tiledLook.contact.rgba;
  const changed=new Set();
  for(let i=0;i<old.length;i+=4)if(old[i]!==now[i]){
    const x=i/4%352*8+4,z=Math.floor(i/4/352)*8+4;
    const k=yard.feet.findIndex(([l,t,r,b])=>x>=l-6.5&&x<=r+6.5&&z>=t-6.5&&z<=b+6.5);
    assert.ok(k>=0);changed.add(k);
  }
  assert.equal(changed.size,12);
});

test('west gallery shoulder: only the folded rear rises; the exact sprite footprints remain passable',()=>{
  const pair=sprites.filter(p=>p.id===113||p.id===118);
  assert.deepEqual(pair.map(p=>p.footPx),[[2044.5,1448],[2075,1462]]);
  for(const p of pair)assert.ok(tiledFootFree(world.nav,...worldFromPixel(...p.footPx)));
  // Both the east and the south lane skim the old wreck's actual cell.
  for(const [a,b] of [[[2064,1392],[2064,1488]],[[2000,1456],[2064,1456]]]){
    assert.ok(tiledLineClear(world.nav,worldFromPixel(...a),worldFromPixel(...b)));
  }
  const art=makeYardWrecks(worldFromPixel,north,ground,pair,atlas);
  const body=art.groups.find(g=>g.name==='r277-wreck-113-4');
  const deck=new Set();
  for(let i=0;i<body.pos.length;i+=3){
    const [x,y,z]=body.pos.subarray(i,i+3),[px,pz]=pixelFromWorld(x,z);
    if(px>2042&&y>4.2)deck.add(Math.round(100*(y-3)));
    assert.ok(px<2048&&pz<1440);
  }
  assert.ok(deck.has(153)&&deck.has(147));
  const chips=art.groups.filter(g=>g.name==='r277-broken-masonry');
  for(const g of chips)for(let i=0;i<g.pos.length;i+=3){
    const [x,y,z]=g.pos.subarray(i,i+3),[px,pz]=pixelFromWorld(x,z);
    assert.ok(px>=2050&&px<2100&&pz>=1438&&pz<1462&&y>=3&&y<3.085);
  }
  const print=art.groups.find(g=>g.name==='r277-masonry-print');
  assert.deepEqual([...print.uv].map(n=>n*1024),[314,152,314,176,364,176,364,152]);
  assert.ok(print.normal[1]>.999);
});
