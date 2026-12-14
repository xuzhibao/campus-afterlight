import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {CameraRig} from '../src/ember/camera-rig.js';
import {worldFromPixel, pixelFromWorld, tiledFootFree} from '../src/ember/tiled-campus.js';
import {MapLoader} from '../src/ember/core/map-loader.js';
import {createGroundPicker,createCoverTest} from '../src/ember/render/ground-pick.js';
import {geometry} from '../src/ember/render/battlefield.js';

const root = new URL('../public/ember-campus/',import.meta.url);
const json = path => JSON.parse(readFileSync(new URL(path,root)));
const config = json('data/maps/r277_south.json');
const map = MapLoader.load(config,json('tiled-r277/r277-world.json'),json('tiled-r277/buildings.json'));
const index = json('data/maps/'+config.sceneGeometry);
const data = readFileSync(new URL('data/maps/'+index.buffer,root));
const material = new THREE.MeshBasicMaterial({side:THREE.DoubleSide});
const layers = index.groups.map(group => ({
  group,mesh:new THREE.Mesh(geometry(group,data.buffer),material)
}));
const covered = createCoverTest(layers,index.materials);
const pick = createGroundPicker(index.pickMasks,covered);

function camera(x,z,height) {
  const rig = new CameraRig({clientWidth:854,clientHeight:480});
  const [east,south] = worldFromPixel(x,z);
  rig.target = [east,3.25,south];
  rig.height = height;
  rig.setAnglePreset('dimetric');
  return rig;
}

test('a real roof blocks two oblique rays even though the ground behind it is reachable', () => {
  const rig = camera(2400,2128,68);
  for (const expectedX of [2283.8,2516.2]) {
    rig.turnDimetric();
    const p = rig.ground(427,124);
    const [px,py] = pixelFromWorld(p[0],p[2]);
    assert.ok(Math.abs(px-expectedX)<.01 && Math.abs(py-2244.2)<.01);
    assert.equal(tiledFootFree(map.nav,p[0],p[2]),true);
    assert.equal(pick(null,p,index.contact.bounds,rig).kind,'cover');
  }
});

test('the western post keeps a clear north view and all four bearings can order open paving', () => {
  const rig = camera(336,2896,42);
  for (let i=0;i<5;i++) {
    if (i===4) rig.setAnglePreset('north');
    const [x,z] = worldFromPixel(400,2896);
    const screen = rig.project([x,3.25,z]);
    const hit = pick(null,rig.ground(screen.x,screen.y),index.contact.bounds,rig);
    assert.equal(hit.kind,'ground');
    rig.turnDimetric();
  }
});

test('the original western post has a real foreground occluder at every oblique bearing', () => {
  const rig = camera(336,2896,42);
  for (const screen of [[496,184],[504,240],[280,232],[344,184]]) {
    const p = rig.ground(...screen);
    assert.equal(tiledFootFree(map.nav,p[0],p[2]),true);
    assert.equal(pick(null,p,index.contact.bounds,rig).kind,'cover');
    rig.turnDimetric();
  }
});
