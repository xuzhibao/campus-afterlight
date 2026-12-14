import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createActor, createCrate, createBarricade, createSupplyCase } from '../art/reference/models.js';

function bounds(model) { model.updateMatrixWorld(true); return new THREE.Box3().setFromObject(model); }
function near(actual, expected, tolerance = .006) { assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} != ${expected}`); }
function verifyGeometry(model) {
  let calls = 0;
  model.traverse(object => {
    if (!object.isMesh) return;
    calls++;
    for (const value of object.geometry.attributes.position.array) assert.ok(Number.isFinite(value));
    assert.ok(object.geometry.attributes.normal);
    assert.ok(object.geometry.attributes.position.count > 0);
  });
  return calls;
}

test('actors have grounded adult proportions, working joint pivots, and bounded draw calls', () => {
  for (const kind of ['survivor', 'zombie', 'runner', 'brute']) {
    const actor = createActor({ kind, scale: .55 });
    const box = bounds(actor);
    near(box.min.y, 0); near(box.max.y, 1.9 * .55);
    near(actor.userData.height, 1.9 * .55);
    assert.ok(verifyGeometry(actor) <= 22);
    assert.ok(actor.userData.chest.isMesh);
    for (const name of ['leftLeg', 'rightLeg', 'leftArm', 'rightArm', 'torso']) assert.ok(actor.userData.rig[name].isGroup);
    near(actor.userData.rig.leftLeg.position.y, .89);
    near(actor.userData.rig.rightArm.position.y, 1.448);
    actor.userData.rig.leftLeg.rotation.x = .45;
    assert.ok(bounds(actor).max.z > box.max.z || bounds(actor).min.z < box.min.z);
  }
});

test('wooden crate geometry matches supplied collision footprints and sits on the ground', () => {
  for (const [w, d] of [[1.3, 1.3], [2.6, .65], [.6, 2]]) {
    const crate = createCrate({ w, d }), box = bounds(crate), size = box.getSize(new THREE.Vector3());
    near(box.min.y, 0); near(size.x, w); near(size.z, d); near(size.y, 1.2);
    assert.equal(verifyGeometry(crate), 4);
  }
});

test('barricade feet and painted panels stay inside the requested footprint', () => {
  for (const [w, d] of [[2.6, .45], [3.4, .7], [1.4, .3]]) {
    const barricade = createBarricade({ w, d }), box = bounds(barricade), size = box.getSize(new THREE.Vector3());
    near(box.min.y, 0); near(size.x, w); near(size.z, d);
    assert.ok(size.y > 1.15 && size.y < 1.25);
    assert.ok(verifyGeometry(barricade) <= 4);
  }
});

test('supply case has valid merged geometry and grounded feet', () => {
  const supply = createSupplyCase(), box = bounds(supply);
  near(box.min.y, 0); assert.ok(box.max.y > .85 && box.max.y < 1.0);
  assert.equal(verifyGeometry(supply), 4);
});
