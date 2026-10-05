import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createExpansionMap, ZONES } from '../src/expansion-maps.js';

function isFree(data, x, z, radius = .8) {
  return ![...data.obstacles, ...data.destructibles].some(o => Math.abs(x - o.x) < o.w / 2 + radius && Math.abs(z - o.z) < o.d / 2 + radius);
}

function reachableCells(data) {
  const start = data.spawn, visited = new Set([`${start.x},${start.z}`]), queue = [[start.x, start.z]];
  for (let index = 0; index < queue.length; index++) {
    const [x, z] = queue[index];
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, nz = z + dz, key = `${nx},${nz}`;
      if (Math.abs(nx) > 43 || Math.abs(nz) > 43 || visited.has(key) || !isFree(data, nx, nz)) continue;
      visited.add(key); queue.push([nx, nz]);
    }
  }
  return visited;
}

test('zone catalog separates safe campus town from increasingly difficult 3D fields', () => {
  assert.deepEqual(ZONES.map(z => z.id), ['campus', 'outskirts', 'reactor']);
  assert.equal(ZONES[0].kind, 'town'); assert.equal(ZONES[0].level, 0);
  assert.ok(ZONES[2].level > ZONES[1].level);
  for (const zone of ZONES) assert.ok(zone.name && zone.description);
  assert.throws(() => createExpansionMap('campus'), /Unknown expansion map/);
});

for (const id of ['outskirts', 'reactor']) {
  test(`${id} geometry is finite, instanced, bounded and detailed with lit landmarks`, () => {
    const map = createExpansionMap(id), { scene, sun } = map;
    assert.ok(scene.isScene && sun.isDirectionalLight && sun.castShadow);
    let calls = 0, detailCount = 0, emissiveInstances = 0;
    scene.updateMatrixWorld(true);
    scene.traverse(object => {
      if (!object.isMesh) return;
      calls++;
      assert.ok(object.isInstancedMesh, 'Static detail must share draw calls');
      assert.ok(object.count > 0); detailCount += object.count;
      assert.ok(object.geometry.attributes.normal);
      for (const n of object.geometry.attributes.position.array) assert.ok(Number.isFinite(n));
      for (const n of object.instanceMatrix.array) assert.ok(Number.isFinite(n));
      const bounds = new THREE.Box3().setFromObject(object);
      assert.ok(bounds.min.x >= -46.01 && bounds.max.x <= 46.01);
      assert.ok(bounds.min.z >= -46.01 && bounds.max.z <= 46.01);
      assert.ok(bounds.min.y >= -.61 && bounds.max.y <= 8);
      if (object.material.emissiveIntensity > 1) emissiveInstances += object.count;
    });
    assert.ok(calls <= 40, `Map needs ${calls} draw calls`);
    assert.ok(detailCount >= 150, `Only ${detailCount} static details`);
    assert.equal(detailCount, scene.userData.detailCount);
    assert.ok(emissiveInstances >= 5, 'Arrival and hazard landmarks must remain readable');
    assert.ok(scene.fog.far - scene.fog.near >= 100);
  });

  test(`${id} arrival, every supply site and separate combat regions are traversable`, () => {
    const { data, portal } = createExpansionMap(id);
    assert.ok(isFree(data, data.spawn.x, data.spawn.z, 2.2), 'Arrival needs room for player and portal');
    assert.ok(isFree(data, portal.x, portal.z, 2.2));
    const cells = reachableCells(data);
    assert.ok(cells.size > 3500, `Only ${cells.size} connected walking cells`);
    assert.ok(data.combatAreas.length >= 2);
    for (const area of [...data.combatAreas, ...data.lootSites]) {
      assert.ok(cells.has(`${area.x},${area.z}`), `Unreachable area ${JSON.stringify(area)}`);
    }
    for (let x = -44; x <= 44; x++) assert.ok(!isFree(data, x, -44) && !isFree(data, x, 44));
    for (let z = -44; z <= 44; z++) assert.ok(!isFree(data, -44, z) && !isFree(data, 44, z));
    assert.ok(data.lootSites.some(site => site.kind === 'medical'));
    assert.ok(data.lootSites.some(site => site.kind === 'tools'));
    assert.ok(data.destructibles.some(prop => prop.type === 'crate'));
    assert.ok(data.destructibles.some(prop => prop.type === 'barricade'));
    const allIds = [...data.obstacles, ...data.destructibles, ...data.lootSites].map(item => item.id);
    assert.equal(new Set(allIds).size, allIds.length);
    for (const item of [...data.obstacles, ...data.destructibles]) {
      assert.ok(item.w > 0 && item.d > 0);
      assert.ok([item.x, item.z, item.w, item.d].every(Number.isFinite));
    }
  });
}

test('maps use distinctly different silhouettes, lighting and enemy themes without shared mutable state', () => {
  const outside = createExpansionMap('outskirts'), inside = createExpansionMap('reactor');
  assert.notEqual(outside.scene.background.getHex(), inside.scene.background.getHex());
  assert.notEqual(outside.enemyTheme, inside.enemyTheme);
  assert.ok(outside.data.obstacles.some(o => o.id.includes('radiation')));
  assert.ok(inside.data.obstacles.some(o => o.id.includes('core-foundation')));
  assert.ok(inside.scene.userData.detailCount > outside.scene.userData.detailCount);
  outside.data.obstacles.length = 0;
  assert.ok(createExpansionMap('outskirts').data.obstacles.length > 10);
  assert.ok(inside.data.obstacles.length > 10);
});
