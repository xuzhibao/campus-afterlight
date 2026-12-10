import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {R277_SUN,makeTiledContactField,linearColor,reliefPatches,landmarkWeatherCode,facadeWeather} from '../src/ember/tiled-light.js';
import {TILED_LOOK_PARTS,TILED_LOOK_REPLACED_FACES} from '../src/ember/tiled-look-landmarks.js';
import {TILED_ANNEX_ZINC_PARTS,TILED_ANNEX_ZINC_REPLACES} from '../src/ember/tiled-look-annex-zinc.js';
import {prepareTiledWorld,buildTiledModel,worldFromPixel} from '../src/ember/tiled-campus.js';
import {makeBox,mapLayerVisible} from '../src/ember/renderer.js';
const path=new URL('../public/ember-campus/tiled-r277/',import.meta.url);
const read=f=>readFileSync(new URL(f,path));
const parse=f=>JSON.parse(read(f));
const manifest=parse('r277-world.json'),buildings=parse('buildings.json'),bind=parse('game-bindings.json'),sprites=parse('sprites.json');
const world=prepareTiledWorld(manifest,buildings,bind);

test('R277 north image and source navigation remain independent of oblique lighting',()=>{
  const north=createHash('sha256').update(read(manifest.art.northReference)).digest('hex');
  assert.equal(north,'5a047d0f11820743cdf871b48357d2b536c4e3ac6313c0e4ac1ad5b3c2b806a7');
  const navigation=createHash('sha256').update(world.nav.grid).digest('hex');
  assert.equal(navigation,'7db08620e33f38397508794d13d3add621318efe0e7e1a3b16bfdff4854fcdce');
  assert.ok(Math.abs(1-Math.hypot(...R277_SUN))<1e-12);
  assert.ok(R277_SUN[0]<0&&R277_SUN[1]>0&&R277_SUN[2]>0);
});
test('contact occlusion fades with distance from actual building toes',()=>{
  const mock={bounds:[0,0,100,100],buildings:[{bounds:[21,30,32,40],h:12}]};
  const tex=makeTiledContactField(mock,[],worldFromPixel);
  const at=(x,z)=>tex.rgba[(Math.floor(z*tex.height/100)*tex.width+Math.floor(x*tex.width/100))*4];
  assert.ok(at(30,39)>at(33,39));
  assert.ok(at(33,39)>at(35,39));
  assert.equal(at(45,45),0);
  assert.deepEqual(linearColor([0,255,128]).slice(0,2),[0,1]);
});
test('regional relief data preserves exact R277 albedo and verified limits',()=>{
  const look=parse(manifest.art.look);
  assert.equal(look.source.albedoSha256,createHash('sha256').update(read(manifest.art.ground)).digest('hex'));
  const images=Object.fromEntries(look.patches.map(p=>{
    const png=read(p.file);
    assert.equal(createHash('sha256').update(png).digest('hex'),p.sha256);
    return [p.file,{width:png.readUInt32BE(16),height:png.readUInt32BE(20)}];
  }));
  const details=reliefPatches(look,images,worldFromPixel);
  assert.equal(details.length,2);
  assert.ok(details.every(s=>s.height>0&&s.height<=.25));
});
test('recessed facades are real geometry batched by wall materials, never baked into the north raster',()=>{
  const geometry=buildTiledModel(world,{},makeBox);
  const parts=geometry.groups.filter(g=>g.name==='r277-rebuilt-depth');
  assert.ok(geometry.lookPartCount>2200);
  assert.ok(parts.length<=5);
  assert.ok(parts.every(p=>p.color.length===p.pos.length&&p.weather.length===p.pos.length*4/3));
  assert.ok(parts.every(p=>p.tiledView==='angled'&&!mapLayerVisible(p,{pitch:Math.PI/2})&&p.tiledMaterial>=2));
  for(const [id,faces] of Object.entries(TILED_LOOK_REPLACED_FACES)){
    assert.ok(world.getBuilding(id));
    assert.ok(faces.every(f=>['s','e','n','w'].includes(f)));
    const [x0,z0,x1,z1]=world.getBuilding(id).footprintPx;
    for(const face of faces){
      assert.ok(TILED_LOOK_PARTS.some(p=>{
        if(!['inset-opaque-glass','sealed-facade-rear','sealed-exposed-return','masonry-pier','rear-closed-louver','closed-seam-wall'].includes(p.role))return false;
        const [a,b,c,d]=p.boxPx,X=(a+c)/2,Z=(b+d)/2;
        const dist={s:z1-Z,e:x1-X,n:Z-z0,w:X-x0}[face];
        const span=face==='n'||face==='s'?X>x0&&X<x1:Z>z0&&Z<z1;
        return span&&dist>=0&&dist<8;
      }),id+' '+face);
    }
  }
});

test('new rear forms cover both lens directions without adding entrances or changing the author map',()=>{
 const faces=TILED_LOOK_REPLACED_FACES;
 assert.deepEqual(faces['dining-01'],['s','e','n','w']);
 assert.equal(Object.values(faces).flat().length,19);
 assert.ok(TILED_LOOK_PARTS.some(p=>p.role==='rear-closed-louver'));
 assert.deepEqual(bind.entries.find(b=>b.id==='dining-01'),{
  id:'dining-01',visualThresholdPx:[522.5,3630],footPx:[528,3664],cell:[16,114],class:0,interiorMode:'auto',
  visualRule:'manually checked central steps; game approach at next existing southern walkable cell',
 });
 assert.deepEqual(bind.entries.map(b=>b.id),['dining-01','dorm-08']);
});
test('weather atlas remains opt-in, world geometry anchored, nearest-profile stable, and local on disk',()=>{
 const meta=parse(manifest.art.facadeWeather),png=read(meta.file);
 assert.equal(png.readUInt32BE(16),96);
 assert.equal(png.readUInt32BE(20),128);
 const images={[meta.file]:{width:96,height:128}};
 assert.equal(facadeWeather({weather:meta},images).tileSize,32);
 assert.throws(()=>facadeWeather({weather:{...meta,rows:1}},images));
 assert.equal(facadeWeather({},{}),null);
 assert.equal(landmarkWeatherCode({id:'dining-01.s.door',response:'metal',role:'closed-door-opaque'}),0);
 const marks=TILED_LOOK_PARTS.filter(x=>x.role==='rear-sill-drip-stone');
 assert.ok(marks.length>8);
 assert.deepEqual([...new Set(marks.map(landmarkWeatherCode))].sort((a,b)=>a-b),[20,32]);
 assert.equal(landmarkWeatherCode({id:'east.north.wall',response:'stone',role:'wall'}),5);
 const glass=new Set(TILED_LOOK_PARTS.filter(x=>x.role==='inset-opaque-glass').map(landmarkWeatherCode));
 assert.deepEqual([...glass].sort((a,b)=>a-b),[2,6,10,14]);
 assert.equal(createHash('sha256').update(png).digest('hex'),meta.atlas.sha256);
});

test('food service annex preserves active core, hard-limits roof assembly to original blocked cells',()=>{
 const ids=new Set(TILED_LOOK_PARTS.map(p=>p.id));
 assert.equal(TILED_ANNEX_ZINC_REPLACES.length,4);
 assert.ok(TILED_ANNEX_ZINC_REPLACES.every(x=>ids.has(x)));
 assert.ok(TILED_ANNEX_ZINC_REPLACES.every(x=>!/body|base|tin/.test(x)));
 assert.ok(TILED_ANNEX_ZINC_PARTS.length>=35);
 const model=buildTiledModel(world,{},makeBox);
 assert.equal(model.lookPartCount,TILED_LOOK_PARTS.length-TILED_ANNEX_ZINC_REPLACES.length+TILED_ANNEX_ZINC_PARTS.length);
 const grid=manifest.navigation.cells;
 for(const part of TILED_ANNEX_ZINC_PARTS){
  const [x0,z0,x1,z1]=part.boxPx;
  assert.ok(x0>=353&&z0>=3329&&x1<=410&&z1<=3427);
  for(let x=Math.floor(x0/32);x<Math.ceil(x1/32);x++)
   for(let z=Math.floor(z0/32);z<Math.ceil(z1/32);z++)
    assert.equal(grid[z*88+x],2,part.id);
 }
});
