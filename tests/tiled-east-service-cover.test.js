import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {TILED_EAST_CABINET_PARTS,TILED_EAST_CABINET_REPLACES_SPRITES,TILED_EAST_CABINET_GROUND} from '../src/ember/tiled-look-distribution-cabinet.js';
import {prepareTiledWorld,worldFromPixel,tiledLineClear,buildTiledModel} from '../src/ember/tiled-campus.js';
import {makeBox,mapLayerVisible} from '../src/ember/renderer.js';

const read=name=>readFileSync(new URL('../public/ember-campus/tiled-r277/'+name,import.meta.url));
const json=name=>JSON.parse(read(name));
const world=prepareTiledWorld(json('r277-world.json'),json('buildings.json'),json('game-bindings.json'));

test('east 02 service cover stays flush with the existing canonical walkway',()=>{
 assert.deepEqual(TILED_EAST_CABINET_REPLACES_SPRITES,[536,537]);
 assert.ok(TILED_EAST_CABINET_PARTS.length>4);
 for(const part of TILED_EAST_CABINET_PARTS) {
  assert.ok(part.y[0]>=3&&part.y[1]<=3.12,part.id);
 }
 const a=worldFromPixel(2188,992),b=worldFromPixel(2188,925);
 assert.ok(tiledLineClear(world.nav,a,b));
 const png=read(TILED_EAST_CABINET_GROUND.file);
 assert.equal(png.readUInt32BE(16),94);assert.equal(png.readUInt32BE(20),45);
 assert.equal(createHash('sha256').update(png).digest('hex'),'9605f16629c11d4c8d285d81458579dbf9c06bd5496da383788ab3128fbf0de3');
 const assets={[TILED_EAST_CABINET_GROUND.file]:{width:94,height:45}};
 const model=buildTiledModel(world,assets,makeBox);
 assert.equal(model.eastCoverParts,TILED_EAST_CABINET_PARTS.length);
 const patch=model.groups.find(g=>g.tiledAsset===TILED_EAST_CABINET_GROUND.file);
 assert.ok(patch&&!mapLayerVisible(patch,{pitch:Math.PI/2})&&mapLayerVisible(patch,{pitch:Math.PI/6}));
 assert.equal(model.distributionLights,35);
});
