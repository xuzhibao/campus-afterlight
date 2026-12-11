import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {SHOULDER_PLATES as plates,GRASS_CLUMPS as roots} from '../src/ember/tiled-dorm-grass-registration.js';
import {makeDormGrass} from '../src/ember/tiled-look-dorm-grass.js';
import {prepareTiledWorld,worldFromPixel,tiledNavClass} from '../src/ember/tiled-campus.js';
import {mapLayerVisible} from '../src/ember/renderer.js';
import {isDormCrosscourtOccupiedPixel as closedCourt} from '../src/ember/tiled-dorm-crosscourt-mask.js';

const base=new URL('../public/ember-campus/tiled-r277/',import.meta.url);
const json=f=>JSON.parse(readFileSync(new URL(f,base)));const m=json('r277-world.json');
const world=prepareTiledWorld(m,json('buildings.json'),json('game-bindings.json'));
test('04/06 eaves address two disjoint native projection islands, never a dark-colour class or the front steps',()=>{
  assert.deepEqual(plates.map(p=>[p.object,p.seed,p.nativeIsland,p.outdoors]),[
    [360,[2390,3227],64485,28280],[362,[2390,3407],64466,28280]]);
  assert.deepEqual(plates.map(p=>p.restoredRgbSha),['2b9c45b7cec487e314a7b7c94074db16050129676372bdd7fc94294683f2e79b','915fa4ff3989ef4ae2361727eb92e430fff7f4e64e660521c3e6bd721fa9be73']);
  const ground=readFileSync(new URL(m.art.ground,base));
  assert.equal(createHash('sha256').update(ground).digest('hex'),m.renderContract.runtimeArt['ground-oblique.png']);
  for(const point of [[2390,3227],[2528,3277],[2544,3248],[2544,3436]]){
    assert.equal(tiledNavClass(world.nav,...worldFromPixel(...point)),0);assert.equal(closedCourt(...point),false);
  }
  for(const point of [[2480,3248],[2480,3436]]){
    assert.equal(tiledNavClass(world.nav,...worldFromPixel(...point)),2);assert.equal(closedCourt(...point),true);
  }
});
test('grass tips are raised folded surfaces rooted in measured turf, well clear of each closed footway',()=>{
  assert.deepEqual(roots.map(r=>r.length),[53,49]);
  for(const [i,row] of roots.entries())for(const [x,z,seed,cm,r,g,b] of row){
    assert.ok(x>2113&&x<2509);assert.ok(z>(i?3447:3263)&&z<(i?3471:3291));
    assert.ok(cm>=17&&cm<=33&&seed>=0&&seed<=255&&g>r+9&&g>b+10);assert.equal(closedCourt(x,z),false);
  }
  const grass=makeDormGrass(worldFromPixel,false);assert.equal(grass.tiledMaterial,6);assert.equal(grass.billboard,undefined);
  assert.equal(grass.tiledStructure,undefined);assert.ok(grass.tiledCastShadow);
  assert.ok(mapLayerVisible(grass,{pitch:Math.PI/6}));assert.ok(!mapLayerVisible(grass,{pitch:Math.PI/2}));
  assert.equal(grass.pos.length,grass.normal.length);assert.equal(grass.pos.length,grass.color.length);
  let low=Infinity,top=-Infinity;const directions=new Set();
  for(let i=0;i<grass.pos.length;i+=3){
    const y=grass.pos[i+1],n=grass.normal.subarray(i,i+3);low=Math.min(low,y);top=Math.max(top,y);
    assert.ok(Math.abs(Math.hypot(...n)-1)<.00001);
    directions.add(Math.floor((Math.atan2(n[2],n[0])+Math.PI)/.79));
  }
  assert.ok(Math.abs(low-3.008)<1e-6&&top>3.31&&top<3.39&&directions.size>=8);
  assert.ok(grass.idx.length/3>1800&&grass.idx.length/3<2600);
});
