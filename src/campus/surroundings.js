import * as THREE from 'three';
import { tileToWorld } from '../world/grid.js';

// Art-only perimeter: preserves the original model and grid coordinates.
// Never include these meshes in movement, placement or campaign tests.
export function mountSurroundings(scene, root, district) {
  const ground = root.getObjectByName('Ground_Underlay');
  if (!ground?.isMesh || Array.isArray(ground.material)) return;
  root.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(ground);
  // Replace the visible edge of the flat foundation, using its own top height
  // and grass material. The authored paving and every landmark remain intact.
  const farGround = new THREE.Mesh(new THREE.PlaneGeometry(1100, 1100), ground.material);
  farGround.name = '外围连续地形';
  farGround.rotation.x = -Math.PI / 2;
  farGround.position.y = bounds.max.y;
  farGround.receiveShadow = true;
  ground.visible = false;
  scene.add(farGround);

  const levels = new THREE.Group();
  levels.name = '校园外围道路和树带';
  scene.add(levels);
  const y = bounds.max.y + .009;
  const asphalt = new THREE.MeshLambertMaterial({ color: 0x555b55 });
  const verge = new THREE.MeshLambertMaterial({ color: 0x796f59 });
  const marking = new THREE.MeshLambertMaterial({ color: 0xaca47d });
  function slab(width, length, x, z, height, material) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, length), material);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, height, z);
    mesh.receiveShadow = true;
    levels.add(mesh);
  }

  // The roads belong to the fictional exterior, not to the surveyed campus.
  const streetZ = bounds.max.z + 7.5;
  const avenueX = bounds.max.x + 10.5;
  slab(480, 7.4, 0, streetZ, y, verge);
  slab(480, 5.6, 0, streetZ, y + .004, asphalt);
  slab(8.8, 480, avenueX, 0, y - .002, verge);
  slab(7.0, 480, avenueX, 0, y + .006, asphalt);
  const dashes = new THREE.InstancedMesh(new THREE.PlaneGeometry(2.25, .105), marking, 144);
  const pose = new THREE.Object3D();
  let d = 0;
  for (let t = -216; t < 216; t += 6) {
    if (Math.abs(t - avenueX) > 5) {
      pose.position.set(t, y + .018, streetZ);
      pose.rotation.set(-Math.PI / 2, 0, 0);
      pose.updateMatrix();
      dashes.setMatrixAt(d++, pose.matrix);
    }
    if (Math.abs(t - streetZ) > 5) {
      pose.position.set(avenueX, y + .018, t);
      pose.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
      pose.updateMatrix();
      dashes.setMatrixAt(d++, pose.matrix);
    }
  }
  dashes.count = d;
  levels.add(dashes);

  const cap = 650;
  const tree = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1),
    new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }), cap);
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(.075, .12, 1, 5),
    new THREE.MeshLambertMaterial({ color: 0x5f5944 }), cap);
  const color = new THREE.Color();
  const shades = [0x47583c, 0x536347, 0x5d6943, 0x59604a, 0x404e39];
  let seed = 960271;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const timber = district?.locations.timber;
  const yard = timber ? [tileToWorld(timber.footprint[0],timber.point.z),tileToWorld(timber.footprint[2],timber.footprint[3])] : null;
  const trunkMatrix = new THREE.Matrix4();
  let n = 0;
  for (let gz = -175; gz <= 175 && n < cap; gz += 8) {
    for (let gx = -175; gx <= 175 && n < cap; gx += 8) {
      const x = gx + random() * 7, z = gz + random() * 7;
      if (x > bounds.min.x - 2 && x < bounds.max.x + 2 &&
          z > bounds.min.z - 2 && z < bounds.max.z + 2) continue;
      if (district && x >= -26 && x <= 34 && z >= 59 && z <= 103) continue;
      if (Math.abs(x - avenueX) < 6 || Math.abs(z - streetZ) < 5.5 || random() < .54) continue;
      const size = .65 + random() * 1.25;
      pose.position.set(x, y + size * .45, z);
      pose.rotation.set(0, 0, 0);
      pose.scale.set(size, size, size);
      pose.updateMatrix();
      trunkMatrix.copy(pose.matrix);
      pose.position.y = y + size * 1.2;
      pose.rotation.y = random() * Math.PI * 2;
      pose.scale.set(size * .74, size * (.5 + random() * .47), size * .71);
      pose.updateMatrix();
      const tint = shades[Math.floor(random() * shades.length)];
      if (yard && x >= yard[0].x - 3 && x <= yard[1].x + 3 &&
          z >= yard[0].z - 2 && z <= yard[1].z + 3) continue;
      trunks.setMatrixAt(n, trunkMatrix);
      tree.setMatrixAt(n, pose.matrix);
      tree.setColorAt(n++, color.setHex(tint));
    }
  }
  tree.count = trunks.count = n;
  levels.add(trunks, tree);
}
