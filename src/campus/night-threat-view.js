// Nighttime contrast only. Markers sit in actual world space and remain
// depth-tested: they do not disclose enemies through buildings.
import * as THREE from 'three';
import { TILE_SIZE } from '../world/grid.js';

const MAX_MARKERS = 128;

export function createNightThreatView(scene) {
  const moonBounce = new THREE.HemisphereLight(0xa7bce3, 0x687786, .34);
  moonBounce.name = 'Campus evening terrain bounce';
  moonBounce.visible = false;
  scene.add(moonBounce);

  const enemyRing = new THREE.RingGeometry(.40, .61, 12);
  enemyRing.rotateX(-Math.PI / 2);
  const enemies = new THREE.InstancedMesh(enemyRing, new THREE.MeshBasicMaterial({
    color: 0xff8973, transparent: true, opacity: .90, depthWrite: false,
  }), MAX_MARKERS);
  enemies.name = 'Campus visible hostiles';
  enemies.count = 0;
  enemies.frustumCulled = false;
  enemies.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(enemies);

  const footprintPoints = [
    [-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5],
  ].map(([x, z]) => new THREE.Vector3(x, 0, z));
  const footprintGeometry = new THREE.BufferGeometry().setFromPoints(footprintPoints);
  const attacked = [0, 1, 2].map(() => {
    const ring = new THREE.LineLoop(footprintGeometry, new THREE.LineBasicMaterial({
      color: 0xff8677, transparent: true, opacity: .95, depthWrite: false,
    }));
    ring.visible = false;
    scene.add(ring);
    return ring;
  });

  const matrix = new THREE.Matrix4();
  const world = new THREE.Vector3();
  function update({ night, nightAmount, zombies, incidents, camera }) {
    moonBounce.intensity = .34 * nightAmount;
    moonBounce.visible = nightAmount > 0;
    let count = 0;
    if (night) for (const z of zombies) {
      if (z.state === 'dying' || count >= MAX_MARKERS) continue;
      world.set(z.wx, .21, z.wz).project(camera);
      if (Math.abs(world.x) > 1.03 || Math.abs(world.y) > 1.03 || Math.abs(world.z) > 1) continue;
      matrix.makeTranslation(z.wx, .21, z.wz);
      enemies.setMatrixAt(count++, matrix);
    }
    enemies.count = count;
    enemies.visible = count > 0;
    if (count > 0) enemies.instanceMatrix.needsUpdate = true;

    const live = incidents.filter((entry) => entry.active && !entry.destroyed);
    for (const [index, outline] of attacked.entries()) {
      const entry = live[index];
      outline.visible = !!entry;
      if (!entry) continue;
      outline.position.set(entry.center.x, .24, entry.center.z);
      outline.scale.set(entry.w * TILE_SIZE + .27, 1, entry.h * TILE_SIZE + .27);
    }
  }

  return { update };
}
