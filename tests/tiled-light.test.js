import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {R277_SUN,makeTiledContactField,linearColor,reliefPatches} from '../src/ember/tiled-light.js';
import {TILED_LOOK_PARTS,TILED_LOOK_REPLACED_FACES} from '../src/ember/tiled-look-landmarks.js';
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
  assert.ok(geometry.lookPartCount>1100);
  assert.ok(parts.length<=48);
  assert.ok(parts.every(p=>p.tiledView==='angled'&&!mapLayerVisible(p,{pitch:Math.PI/2})&&p.tiledMaterial>=2));
  for(const [id,faces] of Object.entries(TILED_LOOK_REPLACED_FACES)){
    assert.ok(world.getBuilding(id));
    assert.ok(faces.every(f=>f==='s'||f==='e'));
    const [x0,z0,x1,z1]=world.getBuilding(id).footprintPx;
    for(const face of faces){
      assert.ok(TILED_LOOK_PARTS.some(p=>{
        if(p.role!=='inset-opaque-glass')return false;
        const [a,b,c,d]=p.boxPx,X=(a+c)/2,Z=(b+d)/2;
        return face==='s'?X>x0&&X<x1&&Z<z1-2&&Z>z1-7:Z>z0&&Z<z1&&X<x1-2&&X>x1-7;
      }),id+' '+face);
    }
  }
});
