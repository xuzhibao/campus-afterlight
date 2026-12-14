import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {groundTexel,groundTriangle,groundSurfaceName,prepareGroundMaterial} from '../src/ember/ground-material.js';
import {bindThreeGroundMaterial} from '../src/ember/render/ground-material.js';

const square={format:'ember-local-ground-material/v1',mapRevision:'R277',cropPx:[50,80,52,82],worldXZ:[-12,40,-8,46]};
const samples=new Uint8Array([32,81,45,255,64,86,42,0,128,89,39,255,243,63,55,255]);

test('north-west pixel is world minimum X/Z; half-open edges do not stretch texels',()=>{
  const ground=prepareGroundMaterial(square,2,2,samples);
  assert.deepEqual(ground.bounds,[-12,40,-8,46]);
  assert.deepEqual(ground.scale,[.25,1/6]);
  assert.equal(groundTexel(ground,-12,40),0);
  assert.equal(groundTexel(ground,-10,40),4);
  assert.equal(groundTexel(ground,-12,43),8);
  assert.equal(groundTexel(ground,-8.01,45.99),12);
  assert.equal(groundTexel(ground,-8,43),-1);
  assert.equal(groundTexel(ground,-10,46),-1);
  assert.equal(groundTexel(ground,-12.01,42),-1);
  assert.equal(groundTexel(ground,-11,39.99),-1);
  assert.equal(ground.rgba[groundTexel(ground,-10,40)+3],0);
  assert.throws(()=>prepareGroundMaterial(square,2,1,samples));
  assert.throws(()=>prepareGroundMaterial({...square,worldXZ:[-8,40,-12,46]},2,2,samples));
});

test('only original horizontal surface material may receive the projected paint',()=>{
  const ground=prepareGroundMaterial(square,2,2,samples);
  const upward=[0,1,0,0,1,0,0,1,0];
  const right=[1,0,0,1,0,0,1,0,0];
  const pts=(y,x=-11)=>[x,y,42,x+1,y,42,x,y,43];
  assert.equal(groundSurfaceName('roof'),false);
  assert.equal(groundSurfaceName('curb'),false);
  assert.equal(groundTriangle(ground,'paving',pts(3.10),upward,0,3,6),true);
  assert.equal(groundTriangle(ground,'stone',pts(3.1275),upward,0,3,6),true);
  assert.equal(groundTriangle(ground,'grass',pts(3.00),upward,0,3,6),true);
  assert.equal(groundTriangle(ground,'paving',pts(3.25),upward,0,3,6),false);
  assert.equal(groundTriangle(ground,'roof',pts(3.10),upward,0,3,6),false);
  assert.equal(groundTriangle(ground,'paving',pts(3.10),right,0,3,6),false);
  assert.equal(groundTriangle(ground,'stone',pts(3.10,-6),upward,0,3,6),false);
  assert.equal(groundTriangle(null,'grass',pts(3.00),upward,0,3,6),false);
});

test('Three material uses the identical local bounds without replacing depth or lighting',()=>{
  const material={},texture={};
  const terrain=prepareGroundMaterial(square,2,2,samples);
  bindThreeGroundMaterial(material,texture,terrain);
  const shader={uniforms:{},vertexShader:'#include <common>\n#include <worldpos_vertex>',
    fragmentShader:'#include <common>\n#include <color_fragment>\n#include <lights_fragment_begin>'};
  material.onBeforeCompile(shader);
  assert.equal(shader.uniforms.uTerrain.value,texture);
  assert.deepEqual(shader.uniforms.uTerrainBounds.value.toArray(),square.worldXZ);
  assert.match(shader.fragmentShader,/diffuseColor\.rgb=mix/);
  assert.match(shader.fragmentShader,/<lights_fragment_begin>/);
  assert.doesNotMatch(shader.fragmentShader,/gl_FragDepth|discard/);
});

test('shipped terrain manifest names exact R277 source and closed native render bounds',()=>{
  const file=name=>readFileSync(new URL('../public/ember-campus/terrain-r277/'+name,import.meta.url));
  const manifest=JSON.parse(file('ground-patch.json'));
  const png=file('ground-patch.png');
  const [x0,y0,x1,y1]=manifest.cropPx;
  assert.equal(manifest.mapRevision,'R277');
  assert.equal(manifest.sourceLayerId,459);
  assert.match(manifest.sourceZipSha256,/^[0-9a-f]{64}$/);
  assert.equal(createHash('sha256').update(png).digest('hex'),manifest.pngSha256);
  assert.equal(png.readUInt32BE(16),x1-x0);
  assert.equal(png.readUInt32BE(20),y1-y0);
  assert.equal(png[25],6);
  const toXZ=(x,y)=>[(x-1266.25)/5,(y-1747)/4];
  assert.deepEqual(manifest.worldXZ,[...toXZ(x0,y0),...toXZ(x1,y1)]);
  assert.ok(manifest.worldXZ[1]>474);
  assert.ok(manifest.worldXZ[3]<=488);
  assert.ok(manifest.worldXZ[0]>-176&&manifest.worldXZ[2]<-122);
  assert.doesNotThrow(()=>prepareGroundMaterial(manifest,x1-x0,y1-y0,new Uint8Array((x1-x0)*(y1-y0)*4)));
});
