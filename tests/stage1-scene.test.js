import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {attribute,mapLayerVisible} from '../src/ember/render/scene-data.js';
import {CameraRig} from '../src/ember/camera-rig.js';

const root = new URL('../public/ember-campus/data/maps/',import.meta.url);
const bytes = path => readFileSync(new URL(path,root));
const scene = JSON.parse(bytes('r277_south.mesh.json'));

test('full R277 attribute stream is contiguous, in bounds and retains every UV and colour', () => {
  const data = bytes(scene.buffer);
  const uvHash = createHash('sha256');
  assert.equal(data.byteLength,scene.byteLength);
  assert.equal(data.byteOffset,0);
  let offset = 0, descriptors = 0, billboards = 0, triangles = 0, shaded = 0;
  function read(prop) {
    assert.equal(prop.offset,offset);
    const array = attribute(data.buffer,prop);
    assert.ok(array.every(Number.isFinite));
    offset += array.byteLength;
    descriptors++;
    return array;
  }
  for (const g of scene.groups) {
    const vertices = g.pos.length/3;
    for (const [key,prop] of Object.entries(g)) {
      if (!prop?.type) continue;
      const array = read(prop);
      if (key==='idx') {
        assert.equal(array.length%3,0);
        assert.ok(array.every(i=>i<vertices));
        triangles += array.length/3;
      } else {
        const size = {uv:2,billboard:1,weather:4}[key] ?? 3;
        assert.equal(array.length,size*vertices);
        if (key==='uv') uvHash.update(array);
        if (key==='billboard') billboards += vertices/4;
      }
    }
    if (g.tiledTextureMode===3) {
      assert.equal(g.color.length,vertices*3);
      shaded++;
    }
  }
  assert.equal(read(scene.contact.rgba).length,scene.contact.width*scene.contact.height*4);
  assert.equal(offset,data.byteLength);
  assert.deepEqual([descriptors,triangles,billboards,shaded],[270,525378,624,10]);
  assert.equal(uvHash.digest('hex'),'87d84e755af2c1bd4807d5e9ba125819bd45bd8765036bd67735c22529b7ac23');
});

test('the real bearing rig selects exactly the native plan or 60 relief groups; no mission lights', () => {
  const rig = new CameraRig({clientWidth:1280,clientHeight:720});
  const visible = () => scene.groups.filter(g=>mapLayerVisible(g,rig));
  rig.setAnglePreset('north');
  assert.deepEqual(visible().map(g=>g.tiledAsset),['art/north-reference.png']);
  rig.setAnglePreset('dimetric');
  for (let i=0;i<4;i++) {
    const groups = visible();
    assert.equal(groups.length,60);
    assert.ok(groups.every(g=>!g.tiledSignal && g.tiledView==='angled'));
    assert.equal(groups.reduce((n,g)=>n+g.idx.length/3,0),524956);
    rig.turnDimetric();
  }
});
