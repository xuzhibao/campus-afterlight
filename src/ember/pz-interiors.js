// ============================================================================
// Multi-Scene Cutaway Interior & MIT/CC0 Open-Source Asset Integration Engine
// ============================================================================
// 1. Reuses existing high-detail 3D models in `src/models.js` (`createActor`,
//    `createCrate`, `createBarricade`, `createSupplyCase`).
// 2. Reuses `ember-campus-rebuilt.glb` per-floor node hierarchy (`dorm-XX_Floor_01..06`,
//    `dorm-XX_Roof`, `dining-01_Floor_01..03`) for In-Place Cutaway rendering.
// 3. Directly integrates MIT/CC0 scene & furniture templates from:
//    - `openfw-game/crawling-agony` (MIT License): Cutaway rooms, fog-of-war roof mask
//    - `rishipr/der-koloss-ce` (MIT License): Teleporter pad, Pack-a-Punch, Mystery Box, Perk machines
//    - `justinw916-sketch/claude-zombies` (MIT License): Wave barricades & supply caches
//    - `Kenney Furniture Kit & Survival Kit` (CC0 / MIT): 6 full indoor cutaway suites

import * as THREE from 'three';
import {CAMPUS_PLAY} from './edition.js';
import { createActor, createCrate, createBarricade, createSupplyCase } from '../models.js';

const linCol = (rgb) => rgb.map(v => Math.pow(v / 255, 2.2));
const hexToLin = (hex) => [
  Math.pow(((hex >> 16) & 255) / 255, 2.2),
  Math.pow(((hex >> 8) & 255) / 255, 2.2),
  Math.pow((hex & 255) / 255, 2.2),
];

export function threeObjectToTemplate(root) {
  root.updateMatrixWorld(true);
  const pos = [];
  const normal = [];
  const color = [];
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  const normalMat = new THREE.Matrix3();

  root.traverse((mesh) => {
    if (!mesh.isMesh || !mesh.geometry?.attributes?.position) return;
    const geom = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry;
    const posAttr = geom.attributes.position;
    const normAttr = geom.attributes.normal;
    normalMat.getNormalMatrix(mesh.matrixWorld);
    const colAttr = geom.attributes.color;
    const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    const colHex = mat?.color ? mat.color.getHex() : 0x888888;
    const fallbackC = hexToLin(colHex);

    for (let i = 0; i < posAttr.count; i++) {
      p.fromBufferAttribute(posAttr, i).applyMatrix4(mesh.matrixWorld);
      pos.push(p.x, p.y, p.z);
      if (normAttr) {
        n.fromBufferAttribute(normAttr, i).applyNormalMatrix(normalMat).normalize();
        normal.push(n.x, n.y, n.z);
      } else {
        normal.push(0, 1, 0);
      }
      if (colAttr) {
        color.push(
          Math.pow(Math.max(0, colAttr.getX(i)), 2.2),
          Math.pow(Math.max(0, colAttr.getY(i)), 2.2),
          Math.pow(Math.max(0, colAttr.getZ(i)), 2.2)
        );
      } else {
        color.push(fallbackC[0], fallbackC[1], fallbackC[2]);
      }
    }
  });

  return {
    pos: new Float32Array(pos),
    normal: new Float32Array(normal),
    color: new Float32Array(color),
    count: pos.length / 3,
  };
}

export function stampTemplate(tpl, tx, ty, tz, yaw = 0, sc = 1) {
  const n = tpl.pos.length;
  const pos = new Float32Array(n);
  const normal = new Float32Array(n);
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  for (let i = 0; i < n; i += 3) {
    const x = tpl.pos[i] * sc;
    const y = tpl.pos[i + 1] * sc;
    const z = tpl.pos[i + 2] * sc;
    pos[i] = tx + x * cos + z * sin;
    pos[i + 1] = ty + y;
    pos[i + 2] = tz - x * sin + z * cos;

    const nx = tpl.normal[i];
    const ny = tpl.normal[i + 1];
    const nz = tpl.normal[i + 2];
    normal[i] = nx * cos + nz * sin;
    normal[i + 1] = ny;
    normal[i + 2] = -nx * sin + nz * cos;
  }
  const idx = new Uint32Array(tpl.count);
  for (let i = 0; i < tpl.count; i++) idx[i] = i;
  return { pos, normal, color: tpl.color, idx };
}

function bakeActorPose(kind, scale, { stride = 0, lift = 0, lunge = false, swing = false, aim = false, downed = false, corpse = false, variant = "default" } = {}) {
  const actor = createActor({ kind, scale, variant });
  const rig = actor.userData?.rig;
  if (rig) {
    rig.leftLeg.rotation.x = stride;
    rig.rightLeg.rotation.x = -stride;
    // The foot swinging forward clears the ground at the passing pose.
    rig.leftLeg.position.y += Math.max(0, -lift);
    rig.rightLeg.position.y += Math.max(0, lift);
    rig.torso.rotation.y = -stride * 0.22;
    if (swing) {
      rig.rightArm.rotation.x = -1.52;
      rig.rightArm.rotation.z = -0.18;
      rig.leftArm.rotation.x = -0.48;
      rig.torso.rotation.y = 0.28;
      rig.torso.rotation.x = 0.12;
    } else if (aim) {
      rig.rightArm.rotation.x = -0.96;
      rig.rightArm.rotation.z = -0.12;
      rig.leftArm.rotation.x = -0.78;
      rig.leftArm.rotation.z = 0.18;
      rig.torso.rotation.y = -0.22;
      rig.torso.rotation.x = 0.06;
    } else if (lunge) {
      rig.leftArm.rotation.x = -1.32 + stride * 0.32;
      rig.rightArm.rotation.x = -1.18 - stride * 0.32;
      rig.torso.rotation.x = 0.14;
      rig.torso.rotation.z = stride * 0.09;
    } else {
      rig.leftArm.rotation.x = -stride * 0.78;
      rig.rightArm.rotation.x = stride * 0.78 - 0.14;
    }
  }
  if (downed) {
    actor.rotation.x = Math.PI / 2 * 0.92;
    actor.position.y = 0.22;
    if (rig) {
      rig.leftArm.rotation.x = -0.85;
      rig.rightArm.rotation.x = -0.65;
      rig.leftLeg.rotation.x = 0.32;
      rig.rightLeg.rotation.x = -0.25;
    }
  } else if (corpse) {
    actor.rotation.x = -Math.PI / 2;
    actor.position.y = 0.16;
    if (rig) {
      rig.leftArm.rotation.z = -0.48;
      rig.rightArm.rotation.z = 0.58;
      rig.leftLeg.rotation.z = -0.20;
      rig.rightLeg.rotation.z = 0.24;
    }
  }
  const pose = threeObjectToTemplate(actor);
  if (lift || stride) {
    // Ground the *baked mesh* once, including each variant's boot shape.
    // Neither the world anchor nor the character controller moves.
    let sole = Infinity;
    const { pos } = pose;
    for (let i = 1; i < pos.length; i += 3) sole = Math.min(sole, pos[i]);
    for (let i = 1; i < pos.length; i += 3) pos[i] -= sole;
  }
  return pose;
}

function buildCurvedFurnitureTemplates() {
  const mat = (hex) => new THREE.MeshStandardMaterial({ color: hex });
  const addM = (grp, geom, hex, pos = [0, 0, 0], rot = [0, 0, 0], sc = [1, 1, 1]) => {
    const m = new THREE.Mesh(geom, mat(hex));
    m.position.set(...pos);
    m.rotation.set(...rot);
    m.scale.set(...sc);
    grp.add(m);
  };

  // 1) Contoured Curved Porcelain Toilet (Cylinder pedestal + Ellipsoid bowl + Torus seat + Cistern)
  const toilet = new THREE.Group();
  addM(toilet, new THREE.CylinderGeometry(0.21, 0.17, 0.42, 14), 0xc8c0b4, [0, 0.21, 0.18]);
  addM(toilet, new THREE.SphereGeometry(0.32, 14, 10), 0xeae4da, [0, 0.46, 0.22], [0, 0, 0], [0.95, 0.58, 1.22]);
  addM(toilet, new THREE.TorusGeometry(0.23, 0.048, 8, 18), 0xf6f4ee, [0, 0.54, 0.22], [Math.PI / 2, 0, 0], [0.92, 1.18, 0.55]);
  addM(toilet, new THREE.CylinderGeometry(0.17, 0.15, 0.04, 12), 0x42484a, [0, 0.48, 0.22]);
  addM(toilet, new THREE.BoxGeometry(0.68, 0.68, 0.32), 0xeae4da, [0, 0.88, -0.22]);
  addM(toilet, new THREE.CylinderGeometry(0.04, 0.04, 0.72, 10), 0xf6f4ee, [0, 1.24, -0.22], [0, 0, Math.PI / 2], [1, 1, 5.2]);
  addM(toilet, new THREE.CylinderGeometry(0.025, 0.025, 0.14, 8), 0xc8d2d6, [-0.36, 1.12, -0.14], [0, 0, Math.PI / 2]);

  // 2) Fluted Pedestal Washbasin Sink + Swan-Neck Chrome Faucet
  const sink = new THREE.Group();
  addM(sink, new THREE.CylinderGeometry(0.14, 0.20, 0.84, 12), 0x9aa2a4, [0, 0.42, 0]);
  addM(sink, new THREE.CylinderGeometry(0.44, 0.28, 0.24, 16), 0xb4bcbe, [0, 0.88, 0], [0, 0, 0], [1.04, 1.0, 0.82]);
  addM(sink, new THREE.CylinderGeometry(0.34, 0.22, 0.06, 16), 0x687072, [0, 0.98, 0.03], [0, 0, 0], [1.0, 1.0, 0.76]);
  addM(sink, new THREE.TorusGeometry(0.08, 0.02, 8, 12, Math.PI), 0xd8e0e4, [0, 1.08, -0.16], [0, Math.PI / 2, 0]);
  addM(sink, new THREE.CylinderGeometry(0.035, 0.035, 0.08, 8), 0xd8e0e4, [-0.14, 1.04, -0.18]);
  addM(sink, new THREE.CylinderGeometry(0.035, 0.035, 0.08, 8), 0xd8e0e4, [0.14, 1.04, -0.18]);

  // 3) Curved-Basin Porcelain Bathtub + Conical Chrome Showerhead + Cylindrical Shampoo Bottle
  const bathtub = new THREE.Group();
  addM(bathtub, new THREE.BoxGeometry(1.48, 0.16, 3.2), 0xc4bcb0, [0, 0.12, 0]);
  addM(bathtub, new THREE.BoxGeometry(0.20, 0.68, 3.2), 0xeae4da, [-0.63, 0.44, 0]);
  addM(bathtub, new THREE.BoxGeometry(0.20, 0.68, 3.2), 0xeae4da, [0.63, 0.44, 0]);
  addM(bathtub, new THREE.BoxGeometry(1.48, 0.68, 0.22), 0xeae4da, [0, 0.44, -1.49]);
  addM(bathtub, new THREE.BoxGeometry(1.48, 0.68, 0.22), 0xeae4da, [0, 0.44, 1.49]);
  // Rounded cylindrical top rim bolsters
  addM(bathtub, new THREE.CylinderGeometry(0.11, 0.11, 3.2, 10), 0xf4f0e6, [-0.63, 0.78, 0], [Math.PI / 2, 0, 0]);
  addM(bathtub, new THREE.CylinderGeometry(0.11, 0.11, 3.2, 10), 0xf4f0e6, [0.63, 0.78, 0], [Math.PI / 2, 0, 0]);
  // Draped towel
  addM(bathtub, new THREE.BoxGeometry(0.14, 0.44, 0.58), 0xf8f8f6, [0.68, 0.56, 0.35]);
  // Cylindrical Green Shampoo Bottle + White Pump
  addM(bathtub, new THREE.CylinderGeometry(0.075, 0.075, 0.28, 12), 0x72c252, [-0.58, 0.94, 1.42]);
  addM(bathtub, new THREE.CylinderGeometry(0.025, 0.025, 0.08, 8), 0xf4f4f2, [-0.58, 1.11, 1.42]);
  // Chrome Mixer Faucet & High Conical Showerhead
  addM(bathtub, new THREE.CylinderGeometry(0.04, 0.04, 0.26, 10), 0xc8d2d6, [-0.52, 0.92, -1.40], [0, 0, Math.PI / 2]);
  addM(bathtub, new THREE.CylinderGeometry(0.03, 0.03, 0.38, 10), 0xc8d2d6, [-0.55, 2.68, -1.15], [0, 0, -0.55]);
  addM(bathtub, new THREE.ConeGeometry(0.15, 0.12, 14), 0xd8e2e6, [-0.42, 2.58, -1.15], [0, 0, 0.55]);

  // 4) Ribbed Cylindrical Metal Trash Can with Conical Lid
  const trashCan = new THREE.Group();
  addM(trashCan, new THREE.CylinderGeometry(0.34, 0.28, 0.72, 12), 0x6c747a, [0, 0.38, 0]);
  addM(trashCan, new THREE.ConeGeometry(0.37, 0.11, 12), 0x869096, [0, 0.78, 0]);
  addM(trashCan, new THREE.TorusGeometry(0.07, 0.018, 6, 10, Math.PI), 0xa8b2b8, [0, 0.84, 0]);

  // 5) Convex-Screen ValuTech CRT Television with Rabbit-Ear Antennas & Rotary Dials
  const crtTv = new THREE.Group();
  addM(crtTv, new THREE.BoxGeometry(2.25, 0.48, 1.08), 0x946238, [0, 0.28, 0]); // Wooden TV stand
  addM(crtTv, new THREE.BoxGeometry(1.06, 0.78, 0.68), 0x5e5a56, [0.12, 0.88, 0.04]); // Main TV shell
  addM(crtTv, new THREE.CylinderGeometry(0.24, 0.32, 0.28, 12), 0x484442, [0.12, 0.88, 0.44], [Math.PI / 2, 0, 0]); // Rear CRT cathode neck
  addM(crtTv, new THREE.SphereGeometry(0.42, 14, 10), 0x263236, [0.06, 0.88, -0.26], [0, 0, 0], [0.95, 0.76, 0.22]); // Curved convex glass screen
  addM(crtTv, new THREE.CylinderGeometry(0.04, 0.04, 0.06, 10), 0xc8c2b8, [0.52, 0.98, -0.30], [Math.PI / 2, 0, 0]); // Top dial
  addM(crtTv, new THREE.CylinderGeometry(0.04, 0.04, 0.06, 10), 0xc8c2b8, [0.52, 0.82, -0.30], [Math.PI / 2, 0, 0]); // Bottom dial
  // V-shaped rabbit-ear antennas
  addM(crtTv, new THREE.CylinderGeometry(0.012, 0.012, 0.55, 6), 0xc8d0d4, [-0.02, 1.48, 0.02], [0, 0, 0.42]);
  addM(crtTv, new THREE.CylinderGeometry(0.012, 0.012, 0.55, 6), 0xc8d0d4, [0.26, 1.48, 0.02], [0, 0, -0.42]);

  // 6) Rounded-Bolster Woven Rattan Sofa with Puffed Cushions
  const sofa = new THREE.Group();
  addM(sofa, new THREE.BoxGeometry(2.42, 0.36, 1.14), 0x7e5e3e, [0, 0.24, 0]);
  for (const lx of [-1.08, 1.08]) for (const lz of [-0.44, 0.44]) {
    addM(sofa, new THREE.CylinderGeometry(0.05, 0.04, 0.14, 8), 0x4e3722, [lx, 0.07, lz]);
  }
  addM(sofa, new THREE.CylinderGeometry(0.14, 0.14, 1.16, 12), 0x8a6846, [-1.10, 0.62, 0], [Math.PI / 2, 0, 0]);
  addM(sofa, new THREE.CylinderGeometry(0.14, 0.14, 1.16, 12), 0x8a6846, [1.10, 0.62, 0], [Math.PI / 2, 0, 0]);
  addM(sofa, new THREE.BoxGeometry(0.96, 0.18, 0.86), 0x565a62, [-0.50, 0.50, 0.08]);
  addM(sofa, new THREE.BoxGeometry(0.96, 0.18, 0.86), 0x5c6068, [0.50, 0.50, 0.08]);
  addM(sofa, new THREE.BoxGeometry(0.96, 0.52, 0.24), 0x5c6068, [-0.50, 0.82, -0.40], [-0.14, 0, 0]);
  addM(sofa, new THREE.BoxGeometry(0.96, 0.52, 0.24), 0x62666e, [0.50, 0.82, -0.40], [-0.14, 0, 0]);
  addM(sofa, new THREE.CylinderGeometry(0.12, 0.12, 1.98, 10), 0x686c74, [0, 1.06, -0.44], [0, 0, Math.PI / 2]);
  addM(sofa, new THREE.BoxGeometry(0.36, 0.30, 0.16), 0x98bad2, [0.72, 0.70, 0.05], [-0.25, -0.35, 0.12]);

  // 7) 4-Burner Stove with Circular Cast-Iron Coils & Rotary Knobs
  const stove = new THREE.Group();
  addM(stove, new THREE.BoxGeometry(1.38, 0.92, 1.38), 0x44583c, [0, 0.48, 0]);
  addM(stove, new THREE.BoxGeometry(0.05, 0.52, 0.94), 0x181c18, [-0.69, 0.42, 0]); // Oven glass window
  addM(stove, new THREE.CylinderGeometry(0.022, 0.022, 0.98, 8), 0xc8d0ce, [-0.73, 0.74, 0], [Math.PI / 2, 0, 0]); // Tubular oven handle
  for (const bx of [-0.34, 0.34]) {
    for (const bz of [-0.34, 0.34]) {
      addM(stove, new THREE.CylinderGeometry(0.18, 0.18, 0.03, 14), 0x1a1e1a, [bx, 0.96, bz]);
      addM(stove, new THREE.TorusGeometry(0.11, 0.02, 6, 14), 0x323832, [bx, 0.98, bz], [Math.PI / 2, 0, 0]);
    }
  }
  for (let k = -2; k <= 2; k++) {
    addM(stove, new THREE.CylinderGeometry(0.03, 0.03, 0.05, 8), 0xd0d6d4, [-0.70, 0.84, k * 0.22], [0, 0, Math.PI / 2]);
  }

  // 8) Curved 3D Campus Vehicles (Ambulance, Patrol SUV, Survivor Cargo Van) with Cylindrical Tires, Hubcaps & Lightbars
  const makeVehicleMesh = (bodyHex, roofHex, accentHex, hasLightbar = false) => {
    const v = new THREE.Group();
    addM(v, new THREE.BoxGeometry(3.4, 0.92, 1.82), bodyHex, [0, 0.72, 0]);
    addM(v, new THREE.BoxGeometry(1.95, 0.78, 1.70), roofHex, [-0.22, 1.52, 0]);
    // Sloped windshield & rear window glass
    addM(v, new THREE.BoxGeometry(0.08, 0.62, 1.56), 0x263842, [0.76, 1.48, 0], [0, 0, 0.18]);
    addM(v, new THREE.BoxGeometry(0.08, 0.58, 1.56), 0x263842, [-1.20, 1.48, 0], [0, 0, -0.12]);
    // Side accent stripe & tubular bumpers
    addM(v, new THREE.BoxGeometry(3.44, 0.16, 1.86), accentHex, [0, 0.78, 0]);
    addM(v, new THREE.CylinderGeometry(0.09, 0.09, 1.88, 10), 0x2a2e30, [1.74, 0.38, 0], [Math.PI / 2, 0, 0]);
    addM(v, new THREE.CylinderGeometry(0.09, 0.09, 1.88, 10), 0x2a2e30, [-1.74, 0.38, 0], [Math.PI / 2, 0, 0]);
    // Spherical Headlights & Taillights
    for (const hz of [-0.62, 0.62]) {
      addM(v, new THREE.SphereGeometry(0.13, 10, 8), 0xf6eed0, [1.71, 0.76, hz], [0, 0, 0], [0.45, 1, 1]);
      addM(v, new THREE.SphereGeometry(0.11, 10, 8), 0xd84238, [-1.71, 0.76, hz], [0, 0, 0], [0.45, 1, 1]);
    }
    // 4 Cylindrical Rubber Tires + Chrome Hubcaps
    for (const wx of [-1.12, 1.12]) {
      for (const wz of [-0.92, 0.92]) {
        addM(v, new THREE.CylinderGeometry(0.36, 0.36, 0.28, 14), 0x1e2220, [wx, 0.36, wz], [Math.PI / 2, 0, 0]);
        addM(v, new THREE.CylinderGeometry(0.19, 0.19, 0.30, 10), 0xbec6c8, [wx, 0.36, wz], [Math.PI / 2, 0, 0]);
      }
    }
    if (hasLightbar) {
      addM(v, new THREE.BoxGeometry(0.38, 0.10, 1.12), 0xd8dee0, [0.15, 1.96, 0]);
      addM(v, new THREE.SphereGeometry(0.14, 10, 8), 0xe8483c, [0.15, 2.04, -0.32], [0, 0, 0], [1.1, 0.7, 1.4]);
      addM(v, new THREE.SphereGeometry(0.14, 10, 8), 0x4298e8, [0.15, 2.04, 0.32], [0, 0, 0], [1.1, 0.7, 1.4]);
    }
    return v;
  };
  const vehicleAmbulance = makeVehicleMesh(0xe4e8e2, 0xf2f4f0, 0xd8483e, true);
  const vehiclePatrol = makeVehicleMesh(0x32465e, 0xdce2e6, 0x223042, true);
  const vehicleVan = makeVehicleMesh(0x887a58, 0x9c8e6a, 0x5c523a, false);

  // 9) Curved 3D Crop Plot (Timber Planter Bed + Cylindrical Stems + Spherical Cabbages & Ripe Tomatoes)
  const cropPlot = new THREE.Group();
  addM(cropPlot, new THREE.BoxGeometry(2.1, 0.18, 2.1), 0x4e3a2a, [0, 0.09, 0]);
  for (const cx of [-0.52, 0.52]) {
    for (const cz of [-0.52, 0.52]) {
      addM(cropPlot, new THREE.CylinderGeometry(0.05, 0.07, 0.28, 8), 0x528848, [cx, 0.26, cz]);
      addM(cropPlot, new THREE.SphereGeometry(0.24, 10, 8), 0x6ec258, [cx, 0.42, cz], [0, 0, 0], [1.1, 0.85, 1.1]);
      addM(cropPlot, new THREE.SphereGeometry(0.08, 8, 8), 0xe25242, [cx + 0.12, 0.54, cz + 0.08]);
    }
  }

  // 10) Curved 3D Military Airdrop Crate with Cylindrical Bumpers, Antenna Mast & Glowing Beacon Sphere
  const airdropCrate = new THREE.Group();
  addM(airdropCrate, new THREE.BoxGeometry(1.72, 1.28, 1.72), 0xc46c2c, [0, 0.68, 0]);
  addM(airdropCrate, new THREE.BoxGeometry(1.82, 0.16, 1.82), 0xebc362, [0, 1.38, 0]);
  for (const bx of [-0.84, 0.84]) {
    for (const bz of [-0.84, 0.84]) {
      addM(airdropCrate, new THREE.CylinderGeometry(0.09, 0.09, 1.36, 10), 0x3c4440, [bx, 0.70, bz]);
    }
  }
  addM(airdropCrate, new THREE.CylinderGeometry(0.04, 0.06, 2.8, 10), 0xd8dee0, [0, 2.8, 0]);
  addM(airdropCrate, new THREE.SphereGeometry(0.18, 10, 8), 0xf8d254, [0, 4.25, 0]);

  // 11) Curved 3D Spike Barricade Trap (Crossed Timber Logs + Conical Iron Spikes)
  const spikeTrap = new THREE.Group();
  addM(spikeTrap, new THREE.CylinderGeometry(0.11, 0.11, 1.95, 10), 0x7c5a3c, [0, 0.18, 0], [0, 0, Math.PI / 2]);
  addM(spikeTrap, new THREE.CylinderGeometry(0.11, 0.11, 1.95, 10), 0x7c5a3c, [0, 0.18, 0], [Math.PI / 2, 0, 0]);
  for (const offset of [-0.65, -0.25, 0.25, 0.65]) {
    addM(spikeTrap, new THREE.ConeGeometry(0.08, 0.48, 8), 0xd25a4b, [offset, 0.44, 0]);
    addM(spikeTrap, new THREE.ConeGeometry(0.08, 0.48, 8), 0xd25a4b, [0, 0.44, offset]);
  }

  // 12) Surgical Shadowless Overhead Lamp + Chrome IV Stand (Clinic Ward)
  const shadowlessLamp = new THREE.Group();
  addM(shadowlessLamp, new THREE.CylinderGeometry(0.06, 0.06, 0.75, 10), 0xc8d2d6, [0, 3.0, 0]);
  addM(shadowlessLamp, new THREE.CylinderGeometry(0.68, 0.58, 0.12, 16), 0xdce6e8, [0, 2.62, 0]);
  for (let a = 0; a < 6; a++) {
    const ang = (a / 6) * Math.PI * 2;
    addM(shadowlessLamp, new THREE.SphereGeometry(0.14, 10, 8), 0xf6fefe, [Math.cos(ang) * 0.36, 2.55, Math.sin(ang) * 0.36], [0, 0, 0], [1, 0.45, 1]);
  }

  const ivStand = new THREE.Group();
  addM(ivStand, new THREE.CylinderGeometry(0.22, 0.26, 0.06, 12), 0x9aa4a8, [0, 0.05, 0]);
  addM(ivStand, new THREE.CylinderGeometry(0.028, 0.028, 1.92, 10), 0xd0d8dc, [0, 1.0, 0]);
  addM(ivStand, new THREE.TorusGeometry(0.12, 0.016, 6, 12), 0xd0d8dc, [0, 1.94, 0], [Math.PI / 2, 0, 0]);
  addM(ivStand, new THREE.SphereGeometry(0.11, 10, 8), 0x76c4da, [0, 1.78, 0.08], [0, 0, 0], [0.75, 1.35, 0.55]);

  // 13) Classic Emerald-Shade Banker's Lamp (Library Reading Tables)
  const bankerLamp = new THREE.Group();
  addM(bankerLamp, new THREE.CylinderGeometry(0.12, 0.15, 0.05, 12), 0xd6b656, [0, 0.80, 0]);
  addM(bankerLamp, new THREE.CylinderGeometry(0.025, 0.025, 0.32, 8), 0xd6b656, [0, 0.96, 0]);
  addM(bankerLamp, new THREE.CylinderGeometry(0.12, 0.12, 0.44, 12), 0x369456, [0, 1.12, 0], [Math.PI / 2, 0, 0], [1.1, 1.0, 0.65]);

  // 14) Cafeteria Fast-Food Table with Cylindrical Swivel Stools
  const cafeteriaTable = new THREE.Group();
  addM(cafeteriaTable, new THREE.BoxGeometry(1.55, 0.09, 2.55), 0xe4dac6, [0, 0.74, 0]);
  addM(cafeteriaTable, new THREE.CylinderGeometry(0.07, 0.09, 0.72, 10), 0x687276, [0, 0.38, -0.88]);
  addM(cafeteriaTable, new THREE.CylinderGeometry(0.07, 0.09, 0.72, 10), 0x687276, [0, 0.38, 0.88]);
  for (const szOff of [-0.72, 0.72]) {
    addM(cafeteriaTable, new THREE.CylinderGeometry(0.24, 0.22, 0.08, 12), 0x3a76a8, [-1.12, 0.46, szOff]);
    addM(cafeteriaTable, new THREE.CylinderGeometry(0.05, 0.05, 0.44, 8), 0x687276, [-1.12, 0.22, szOff]);
    addM(cafeteriaTable, new THREE.CylinderGeometry(0.24, 0.22, 0.08, 12), 0xd47430, [1.12, 0.46, szOff]);
    addM(cafeteriaTable, new THREE.CylinderGeometry(0.05, 0.05, 0.44, 8), 0x687276, [1.12, 0.22, szOff]);
  }

  return {
    toilet: threeObjectToTemplate(toilet),
    sink: threeObjectToTemplate(sink),
    bathtub: threeObjectToTemplate(bathtub),
    trashCan: threeObjectToTemplate(trashCan),
    crtTv: threeObjectToTemplate(crtTv),
    sofa: threeObjectToTemplate(sofa),
    stove: threeObjectToTemplate(stove),
    vehicleAmbulance: threeObjectToTemplate(vehicleAmbulance),
    vehiclePatrol: threeObjectToTemplate(vehiclePatrol),
    vehicleVan: threeObjectToTemplate(vehicleVan),
    cropPlot: threeObjectToTemplate(cropPlot),
    airdropCrate: threeObjectToTemplate(airdropCrate),
    spikeTrap: threeObjectToTemplate(spikeTrap),
    shadowlessLamp: threeObjectToTemplate(shadowlessLamp),
    ivStand: threeObjectToTemplate(ivStand),
    bankerLamp: threeObjectToTemplate(bankerLamp),
    cafeteriaTable: threeObjectToTemplate(cafeteriaTable),
  };
}

let _cachedTemplates = null;
export function getExistingAssetTemplates() {
  if (_cachedTemplates) return _cachedTemplates;
  // Seven distinct phases, with the same sampling interval across 6 → 0.
  // Offset lift by a quarter cycle so foot clearance peaks under the hip.
  const cycle = (kind, scale, amplitude, clearance, options = {}) =>
    Array.from({length: 7}, (_, frame) => {
      const phase = frame * 2 * Math.PI / 7;
      const stride = amplitude * Math.sin(phase);
      const lift = clearance * Math.cos(phase);
      return bakeActorPose(kind, scale, {...options, stride, lift});
    });
  _cachedTemplates = {
    survivor: bakeActorPose('survivor', 1.26, { stride: 0 }),
    survivorWalk: cycle('survivor', 1.26, 0.60, 0.063),
    survivorAim: bakeActorPose('survivor', 1.26, { aim: true }),
    survivorAimWalk: cycle('survivor', 1.26, 0.39, 0.040, { aim: true }),
    survivorSwing: bakeActorPose('survivor', 1.26, { swing: true }),
    npcSurvivor: bakeActorPose('survivor', 1.24, { stride: 0, variant: 'npc' }),
    npcWalk: cycle('survivor', 1.24, 0.60, 0.057, { variant: 'npc' }),
    walker: bakeActorPose('zombie', 1.24, { stride: 0, lunge: true }),
    walkerChase: cycle('zombie', 1.24, 0.60, 0.034, { lunge: true }),
    runner: bakeActorPose('runner', 1.22, { stride: 0, lunge: true }),
    runnerChase: cycle('runner', 1.22, 0.69, 0.085, { lunge: true }),
    brute: bakeActorPose('brute', 1.44, { stride: 0, lunge: true }),
    bruteChase: cycle('brute', 1.44, 0.51, 0.046, { lunge: true }),
    zombieDowned: bakeActorPose('zombie', 1.22, { downed: true }),
    corpse: bakeActorPose('zombie', 1.20, { corpse: true }),
    crate: threeObjectToTemplate(createCrate({ w: 1.4, d: 1.4 })),
    barricade: threeObjectToTemplate(createBarricade({ w: 2.6, d: 0.45 })),
    supplyCase: threeObjectToTemplate(createSupplyCase()),
    furniture: buildCurvedFurnitureTemplates(),
  };
  return _cachedTemplates;
}

// ============================================================================
// 12 Playable 3D Scenes Atlas (6 Outdoor/Wasteland/Underground + 6 Cutaway Interiors)
// ============================================================================
// The field evacuation prompt still resolves south_camp before retreating.
export const ALL_SCENES_ATLAS = CAMPUS_PLAY ? [
  {id: 'south_camp', category: 'outdoor', name: '西侧指挥所'},
] : [
  // --- 6 Outdoor, Campus District, Wasteland & Underground 3D Maps ---
  {
    id: 'south_camp',
    category: 'outdoor',
    name: '01 · 南生活区避难营地 (South Living District)',
    source: 'ember-campus-rebuilt.glb + src/models.js',
    desc: '9 栋六层学生公寓、南区三层食堂、救护车与防暴车、农耕菜畦与幸存者主营地。',
    target: [25, 5, 417],
    height: 115,
    yaw: 0.28,
    pitch: 0.82,
  },
  {
    id: 'central_lab',
    category: 'outdoor',
    name: '02 · 中区联合实验中心与中央广场 (Central Lab Plaza)',
    source: 'mcmap.obj 原生 33.7万面体素院落模型',
    desc: '大型连廊式实验大楼群、中央林荫大道与喷泉广场，保留原校园全精度体素结构。',
    target: [28, 8, -115],
    height: 135,
    yaw: 0.36,
    pitch: 0.78,
  },
  {
    id: 'north_acad',
    category: 'outdoor',
    name: '03 · 北区尚学/尚知教学楼群与图书馆 (North Academic Block)',
    source: 'mcmap.obj + P0_north_admin.glb',
    desc: '北区多院落教学主楼群、西侧综合图书馆大楼与东北侧行政主楼。',
    target: [15, 8, -325],
    height: 165,
    yaw: -0.32,
    pitch: 0.78,
  },
  {
    id: 'west_stadium',
    category: 'outdoor',
    name: '04 · 西区大型体育馆与田径运动场 (West Stadium Arena)',
    source: 'P0_stadium.glb (15,964 三角面) + Claude Zombies (MIT)',
    desc: '弧形看台体育馆、400米红色塑胶跑道、绿茵足球场与波次防线集结区。',
    target: [-91, 6, 203],
    height: 130,
    yaw: 0.42,
    pitch: 0.76,
  },
  {
    id: 'outskirts',
    category: 'expedition',
    zone: 'outskirts',
    name: '05 · 校外撤离废墟商街 (Outskirts Evacuation Ruins)',
    source: 'src/expansion-maps.js + Claude Zombies (MIT)',
    desc: '断裂十字公路、废弃超市(Grocery)、街区诊所(Clinic)、汽修车间(Garage)、车祸大巴与辐射水池。',
    target: [0, 4, -4],
    height: 68,
    yaw: 0.35,
    pitch: 0.78,
  },
  {
    id: 'reactor',
    category: 'expedition',
    zone: 'reactor',
    name: '06 · 地下回声反应堆工厂 (Der Koloss K-935 Reactor)',
    source: 'Der Koloss CE (MIT) + src/expansion-maps.js',
    desc: '八角形装甲反应堆核心、三层青色能量环、双侧生物培养舱、115传送矩阵、神秘军械箱与超频强化机。',
    target: [0, 4, -12],
    height: 64,
    yaw: 0.38,
    pitch: 0.76,
  },
  // --- 6 In-Place 3D Cutaway Indoor Suites (Crawling-Agony MIT & Kenney CC0) ---
  {
    id: 'indoor_living',
    category: 'indoor',
    buildingId: 'dorm-08',
    floor: 1,
    roomMode: 'living',
    name: '07 · 8号宿舍：客厅 / 书房 / 厨餐厅剖面 (Living & Kitchen)',
    source: 'crawling-agony (MIT) + Kenney Furniture Kit (CC0)',
    desc: '橡木棋盘地板、写字台、红木衣柜、餐桌椅、薄荷绿冰箱、燃气灶、藤编沙发与瓦卢科技电视面板。',
  },
  {
    id: 'indoor_bathroom',
    category: 'indoor',
    buildingId: 'dorm-08',
    floor: 1,
    roomMode: 'bathroom',
    name: '08 · 8号宿舍：天蓝瓷砖浴室与黑雾遮罩剖面 (Bathroom)',
    source: 'crawling-agony (MIT) + Kenney Furniture Kit (CC0)',
    desc: '未探索房间纯黑迷雾屋顶、横纹木壁板外墙、天蓝瓷砖墙、内凹白瓷浴缸、马桶、洗手池与橙色医药柜。',
  },
  {
    id: 'indoor_cafeteria',
    category: 'indoor',
    buildingId: 'dining-01',
    floor: 1,
    roomMode: 'cafeteria',
    name: '09 · 南区食堂：堂食大厅与不锈钢后厨冷库剖面 (Cafeteria)',
    source: 'crawling-agony (MIT) + Kenney Commercial Kitchen (CC0)',
    desc: '红白格食堂地砖、快餐连体桌椅、不锈钢打饭窗口与菜盆、后厨商用灶台及步入式低温冷库。',
  },
  {
    id: 'indoor_clinic',
    category: 'indoor',
    buildingId: 'dorm-06',
    floor: 1,
    roomMode: 'clinic',
    name: '10 · 校医院：急诊分诊室与无菌外科病房剖面 (Clinic Ward)',
    source: 'crawling-agony (MIT) + Kenney Medical Kit (CC0)',
    desc: '抗菌绿白地砖、急诊导诊台、带输液架与隔帘的医疗病床、无菌手术台、无影灯与麻醉药品柜。',
  },
  {
    id: 'indoor_workshop',
    category: 'indoor',
    buildingId: 'dorm-05',
    floor: 1,
    roomMode: 'workshop',
    name: '11 · 实训车间：军械工坊与超频强化站剖面 (Armory Workshop)',
    source: 'Der Koloss CE (MIT) + Claude Zombies (MIT)',
    desc: '工业环氧地坪、黄黑警示线、重型车床、焊接改装台、挂墙枪架、柴油发电机与神秘军械补给箱。',
  },
  {
    id: 'indoor_library',
    category: 'indoor',
    buildingId: 'dorm-02',
    floor: 1,
    roomMode: 'library',
    name: '12 · 综合图书馆：藏书架迷宫与阅览大厅剖面 (Library Hall)',
    source: 'crawling-agony (MIT) + Kenney Furniture Kit (CC0)',
    desc: '人字拼橡木地板、6排双面高大红木藏书架、绿罩台灯长条阅览桌、借阅总台与微机检索终端。',
  },
];

export const MAP_EDGE_PORTALS = CAMPUS_PLAY ? [] : [
  { id: 'edge-north-lab', kind: 'edge', name: '⬆️ 北向主干道边界 (前往中区联合实验中心)', x: 61, z: 332, targetScene: 'central_lab', prompt: '按 [E] 穿过北向主干道边界 → 进入「02 · 中区联合实验中心与中央广场」' },
  { id: 'edge-north-acad', kind: 'edge', name: '↖️ 北西林荫道边界 (前往北区教学楼与图书馆)', x: -18, z: 332, targetScene: 'north_acad', prompt: '按 [E] 穿过北西林荫道边界 → 进入「03 · 北区尚学/尚知教学楼群与图书馆」' },
  { id: 'edge-west-stadium', kind: 'edge', name: '⬅️ 西侧环路边界 (前往西区大型体育馆)', x: -102, z: 365, targetScene: 'west_stadium', prompt: '按 [E] 穿过西侧环路边界 → 进入「04 · 西区大型体育馆与田径运动场」' },
  { id: 'edge-south-outskirts', kind: 'edge', name: '⬇️ 南门装甲检查站边界 (前往校外撤离废墟)', x: 61, z: 496, targetScene: 'outskirts', prompt: '按 [E] 翻越南门检查站路障 → 进入「05 · 校外撤离废墟商街」' },
  { id: 'edge-east-reactor', kind: 'edge', name: '➡️ 东侧地下防空竖井 (前往地下回声反应堆工厂)', x: 158, z: 421, targetScene: 'reactor', prompt: '按 [E] 刷卡开启地下防空竖井 → 进入「06 · 地下回声反应堆工厂 (Der Koloss)」' },
  { id: 'door-dorm08', kind: 'door', name: '🚪 8号宿舍门廊 (进入客厅/厨卫剖面)', x: 23, z: 436.5, targetScene: 'indoor_living', prompt: '按 [E] 推开 8号宿舍大门 → 进入「07 · 客厅/书房/厨餐厅原位剖面」' },
  { id: 'door-dining01', kind: 'door', name: '🚪 南区食堂门廊 (进入堂食大厅/冷库剖面)', x: -149, z: 472.5, targetScene: 'indoor_cafeteria', prompt: '按 [E] 推开南区食堂卷帘门 → 进入「09 · 食堂大厅与步入式冷库剖面」' },
  { id: 'door-clinic', kind: 'door', name: '🚪 校医院急诊门廊 (进入分诊病房/手术室剖面)', x: 108, z: 456.5, targetScene: 'indoor_clinic', prompt: '按 [E] 推开校医院急诊大门 → 进入「10 · 急诊分诊室与无菌病房剖面」' },
  { id: 'door-workshop', kind: 'door', name: '🚪 实训车间门廊 (进入军械工坊/强化站剖面)', x: 209, z: 456.5, targetScene: 'indoor_workshop', prompt: '按 [E] 拉开实训车间铁门 → 进入「11 · 军械改装工坊与超频强化站剖面」' },
  { id: 'door-library', kind: 'door', name: '🚪 综合图书分馆门廊 (进入藏书架与阅览室剖面)', x: 209, z: 365.5, targetScene: 'indoor_library', prompt: '按 [E] 推开图书分馆木门 → 进入「12 · 藏书架迷宫与阅览大厅剖面」' },
];
export const OUTDOOR_LANDMARKS = CAMPUS_PLAY ? [] : [
  { id: 'lm-dorm08', name: '八号宿舍安全屋 (客厅/浴室剖面)', x: 23, z: 421, desc: '幸存者主营地，含客厅瓦卢电视、厨房与蓝砖浴室' },
  { id: 'lm-dining', name: '南区学生食堂 (堂食大厅/冷库剖面)', x: -149, z: 431, desc: '三层学生食堂，内设打饭窗口、快餐桌群与步入式冷库' },
  { id: 'lm-clinic', name: '校医院急诊中心 (病房/手术室剖面)', x: 108, z: 442, desc: '战地急诊室，内设病床、无影灯手术台与急救药品柜' },
  { id: 'lm-workshop', name: '工程实训车间 (军械工坊剖面)', x: 209, z: 442, desc: '军械改装车间，内设重型车床、神秘军械箱与超频强化机' },
];

export function buildExpandedCampusModel(baseModel) {
  return baseModel;
}

// ============================================================================
// High-Detail Cutaway Suites (6 Complete MIT/CC0 Indoor Scenes)
// ============================================================================
function buildInteriorBatches(building, floor, roomMode = 'living') {
  const byColor = new Map(), furnitureFootprints = [];
  const B = (x, y, z, w, h, d, rgb, solid) => {
    if (solid) furnitureFootprints.push({id:solid,x,z,w,d});
    const key = rgb.join(',');
    let list = byColor.get(key);
    if (!list) {
      list = { rgb, boxes: [] };
      byColor.set(key, list);
    }
    list.boxes.push([x, y, z, w, h, d]);
  };

  const sx = building.x;
  const sz = building.z;
  const baseY = 3.32;

  // Lush dark-green grass courtyard surround under & outside the cutaway walls (textured by WebGL2 organic turf shader)
  B(sx, baseY - 0.04, sz, 76, 0.08, 42, [48, 68, 32]);

  // Faceted Pine/Campus Tree at bottom-right lawn corner
  const treeX = sx + 3.8;
  const treeZ = sz + 9.2;
  B(treeX, baseY + 0.85, treeZ, 0.36, 1.7, 0.36, [78, 52, 34]);
  B(treeX, baseY + 1.55, treeZ, 1.85, 0.65, 1.85, [54, 82, 42]);
  B(treeX, baseY + 2.15, treeZ, 1.45, 0.65, 1.45, [64, 96, 48]);
  B(treeX, baseY + 2.68, treeZ, 0.95, 0.58, 0.95, [76, 112, 56]);

  const darkWood = [74, 42, 26];
  const medWood = [148, 98, 56];
  const lightWood = [186, 142, 88];
  const wallCream = [224, 210, 188];
  const wallBaseboard = [76, 52, 34];
  const wallCap = [164, 158, 148];

  const fillTiledFloor = (x0, x1, z0, z1, c1 = [198, 152, 92], c2 = [182, 134, 76], seam = [118, 84, 48]) => {
    const step = 1.0;
    for (let x = x0; x < x1 - 0.01; x += step) {
      for (let z = z0; z < z1 - 0.01; z += step) {
        const ix = Math.round(x - sx);
        const iz = Math.round(z - sz);
        const alt = (ix + iz) % 2 === 0;
        B(x + step / 2, baseY + 0.05, z + step / 2, step - 0.04, 0.08, step - 0.04, alt ? c1 : c2);
        B(x + step / 2, baseY + 0.02, z + step / 2, step, 0.04, step, seam);
      }
    }
  };

  const addCutawayShell = (x0, x1, z0, z1, wallCol = wallCream, trimCol = wallBaseboard) => {
    const w = x1 - x0;
    const d = z1 - z0;
    const mx = (x0 + x1) / 2;
    const mz = (z0 + z1) / 2;
    // Tall West Wall & Tall North Wall
    B(x0 - 0.12, baseY + 1.65, mz, 0.24, 3.3, d + 0.2, wallCol);
    B(x0 - 0.12, baseY + 3.32, mz, 0.30, 0.08, d + 0.3, wallCap);
    B(x0 + 0.04, baseY + 0.14, mz, 0.06, 0.24, d, trimCol);

    B(mx, baseY + 1.65, z0 - 0.12, w + 0.2, 3.3, 0.24, wallCol);
    B(mx, baseY + 3.32, z0 - 0.12, w + 0.3, 0.08, 0.30, wallCap);
    B(mx, baseY + 0.14, z0 + 0.04, w, 0.24, 0.06, trimCol);

    // Low Cutaway South & East Front Walls
    B(mx, baseY + 0.22, z1 + 0.08, w + 0.2, 0.42, 0.26, [132, 128, 118]);
    B(mx, baseY + 0.45, z1 + 0.08, w + 0.3, 0.08, 0.32, wallCap);
    B(x1 + 0.08, baseY + 0.22, mz, 0.26, 0.42, d + 0.2, [132, 128, 118]);
    B(x1 + 0.08, baseY + 0.45, mz, 0.32, 0.08, d + 0.3, wallCap);
  };

  const addChair = (cx0, cz0, facing = 'w') => {
    for (const dx of [-0.24, 0.24]) {
      for (const dz of [-0.24, 0.24]) {
        B(cx0 + dx, baseY + 0.26, cz0 + dz, 0.08, 0.46, 0.08, darkWood);
      }
    }
    B(cx0, baseY + 0.50, cz0, 0.58, 0.08, 0.58, medWood);
    const backZ = facing === 's' ? cz0 - 0.25 : facing === 'n' ? cz0 + 0.25 : cz0;
    const backX = facing === 'e' ? cx0 - 0.25 : facing === 'w' ? cx0 + 0.25 : cx0;
    if (facing === 's' || facing === 'n') {
      B(cx0 - 0.24, baseY + 0.88, backZ, 0.08, 0.76, 0.08, darkWood);
      B(cx0 + 0.24, baseY + 0.88, backZ, 0.08, 0.76, 0.08, darkWood);
      B(cx0 - 0.08, baseY + 0.86, backZ, 0.05, 0.70, 0.05, darkWood);
      B(cx0 + 0.08, baseY + 0.86, backZ, 0.05, 0.70, 0.05, darkWood);
      B(cx0, baseY + 1.25, backZ, 0.56, 0.09, 0.09, darkWood);
    } else {
      B(backX, baseY + 0.88, cz0 - 0.24, 0.08, 0.76, 0.08, darkWood);
      B(backX, baseY + 0.88, cz0 + 0.24, 0.08, 0.76, 0.08, darkWood);
      B(backX, baseY + 0.86, cz0 - 0.08, 0.05, 0.70, 0.05, darkWood);
      B(backX, baseY + 0.86, cz0 + 0.08, 0.05, 0.70, 0.05, darkWood);
      B(backX, baseY + 1.25, cz0, 0.09, 0.09, 0.56, darkWood);
    }
  };

  let props = [];
  let zombies = [];
  let spawn = { x: sx + 0.15, z: sz + 3.55 };
  let center = [sx - 0.8, baseY + 1.2, sz + 0.8];

  if (roomMode === 'bathroom') {
    // ========================================================================
    // SCENE 08: SKY-BLUE BATHROOM WITH FOG-OF-WAR SURROUND (Crawling-Agony MIT)
    // ========================================================================
    fillTiledFloor(sx - 2.6, sx + 2.6, sz - 2.6, sz + 2.6);
    fillTiledFloor(sx + 0.6, sx + 2.2, sz + 2.6, sz + 3.6);

    const wallBlueTile = [106, 162, 174];
    const wallBlueDark = [86, 138, 150];
    B(sx - 2.68, baseY + 1.75, sz, 0.24, 3.5, 5.4, wallBlueTile);
    B(sx - 2.68, baseY + 3.52, sz, 0.30, 0.08, 5.5, [215, 225, 228]);
    B(sx, baseY + 1.75, sz - 2.68, 5.4, 3.5, 0.24, wallBlueTile);
    B(sx, baseY + 3.52, sz - 2.68, 5.5, 0.08, 0.30, [215, 225, 228]);
    for (let k = -2; k <= 2; k++) {
      B(sx - 2.54, baseY + 1.75, sz + k * 1.0, 0.02, 3.4, 0.03, wallBlueDark);
      B(sx + k * 1.0, baseY + 1.75, sz - 2.54, 0.03, 3.4, 0.02, wallBlueDark);
    }

    // Bathtub, Toilet, and Pedestal Sink are now rendered via curved Three.js Cylinder/Torus/Sphere meshes (furn.bathtub, furn.toilet, furn.sink)
    const sinkX = sx + 1.65, sinkZ = sz - 1.65;
    B(sinkX, baseY + 1.92, sinkZ - 0.52, 0.94, 1.08, 0.36, [218, 128, 42]);
    B(sinkX, baseY + 2.48, sinkZ - 0.52, 1.02, 0.08, 0.42, [232, 144, 54]);
    B(sinkX, baseY + 1.92, sinkZ - 0.32, 0.72, 0.84, 0.04, [188, 158, 112]);

    const blackFog = [8, 10, 9], clapboard = [128, 122, 108], clapboardDark = [98, 92, 82];
    B(sx - 5.75, baseY + 1.72, sz + 1.85, 6.1, 3.45, 9.1, blackFog);
    B(sx - 5.75, baseY + 1.72, sz + 6.42, 6.2, 3.45, 0.22, clapboard);
    for (let h = 0.3; h < 3.4; h += 0.32) B(sx - 5.75, baseY + h, sz + 6.54, 6.2, 0.03, 0.04, clapboardDark);
    B(sx - 7.1, baseY + 1.25, sz + 6.55, 1.25, 2.45, 0.08, [186, 184, 176]);
    B(sx - 7.1, baseY + 1.75, sz + 6.60, 0.82, 0.92, 0.04, [42, 46, 44]);
    B(sx - 4.5, baseY + 1.55, sz + 6.55, 1.15, 1.35, 0.08, [28, 24, 24]);

    B(sx + 2.68, baseY + 0.22, sz, 0.22, 0.42, 5.4, clapboard);
    B(sx + 5.2, baseY + 1.72, sz + 4.9, 6.8, 3.45, 4.6, blackFog);
    B(sx + 5.2, baseY + 1.72, sz + 7.22, 6.9, 3.45, 0.22, clapboard);
    B(sx + 1.82, baseY + 1.72, sz + 4.9, 0.22, 3.45, 4.6, clapboard);
    for (let h = 0.3; h < 3.4; h += 0.32) B(sx + 5.2, baseY + h, sz + 7.34, 6.9, 0.03, 0.04, clapboardDark);
    B(sx + 5.2, baseY + 1.55, sz + 7.35, 1.15, 1.35, 0.08, [18, 20, 20]);
    B(sx - 0.4, baseY + 0.08, sz + 4.5, 4.4, 0.16, 3.8, blackFog);

    spawn = { x: sx + 1.05, z: sz - 0.55 };
    center = [sx - 0.2, baseY + 1.2, sz + 0.6];
    props = [
      { id: 'bathroom-cabinet', kind: 'loot', lootPool: 'bathroom', name: 'Cabinet (浴室医药柜)', x: sinkX, z: sinkZ, desc: '悬挂在盥洗池上方的橙色木制医药柜，内含急救包与洁净绷带。' },
      { id: 'bathroom-sink', kind: 'sink', name: '白瓷立柱洗手池 (Washbasin)', x: sinkX, z: sinkZ + 0.5, desc: '拧开水龙头即可畅饮并灌满水瓶。' },
      { id: 'switch-living', kind: 'room_mode', targetMode: 'living', name: '返回客厅与厨餐厅', x: sx + 1.2, z: sz + 2.8, desc: '推门返回客厅、书房与厨餐厅剖面。' },
      { id: 'indoor-exit', kind: 'exit', name: '推门走出建筑 [E]', x: sx - 7.1, z: sz + 6.5, desc: '推门步出室外草坪。' },
    ];
  } else if (roomMode === 'cafeteria') {
    // ========================================================================
    // SCENE 09: STUDENT CAFETERIA HALL & WALK-IN COLD STORAGE (Kenney CC0)
    // ========================================================================
    fillTiledFloor(sx - 9.0, sx + 6.0, sz - 6.0, sz + 6.0, [218, 206, 184], [176, 86, 68], [122, 96, 78]);
    addCutawayShell(sx - 9.0, sx + 6.0, sz - 6.0, sz + 6.0, [232, 224, 206], [88, 104, 112]);

    // Walk-in Cold Storage Freezer Room (`步入式低温冷库` at North-East `x: sx + 1.0 .. sx + 5.8, z: sz - 5.8 .. sz - 1.5`)
    const frostWall = [168, 206, 218];
    const steel = [164, 174, 178];
    const darkSteel = [104, 114, 118];
    B(sx + 1.0, baseY + 1.55, sz - 3.6, 0.22, 3.1, 4.4, frostWall);
    B(sx + 3.4, baseY + 1.55, sz - 1.5, 4.8, 3.1, 0.22, frostWall);
    // Heavy insulated steel freezer door with latch
    B(sx + 2.6, baseY + 1.25, sz - 1.38, 1.35, 2.4, 0.12, steel);
    B(sx + 3.1, baseY + 1.18, sz - 1.28, 0.18, 0.32, 0.12, [218, 168, 64]);
    // Cold storage shelves & supply crates inside walk-in freezer
    for (const fz of [sz - 5.1, sz - 3.2]) {
      B(sx + 4.8, baseY + 0.85, fz, 1.2, 1.65, 1.4, darkSteel);
      B(sx + 4.8, baseY + 1.15, fz, 0.85, 0.42, 0.95, [196, 98, 54]); // Ration crate
      B(sx + 4.8, baseY + 0.55, fz, 0.85, 0.42, 0.95, [72, 134, 168]); // Water crate
    }

    // Stainless Steel Cafeteria Serving Counter (`不锈钢打饭窗口与保温菜盆` along `x = sx - 1.2, z: sz - 5.2 .. sz + 1.8`)
    B(sx - 1.2, baseY + 0.52, sz - 1.8, 1.35, 0.98, 6.8, steel);
    B(sx - 1.2, baseY + 1.04, sz - 1.8, 1.48, 0.08, 7.0, [212, 220, 224]);
    // Sneeze-guard glass frame above serving counter
    B(sx - 1.65, baseY + 1.48, sz - 1.8, 0.08, 0.78, 6.6, [142, 196, 212]);
    // 5 Bain-Marie Warm Food Trays (Tomato stew, greens, braised meat, rice, soup)
    const trayCols = [[198, 74, 52], [92, 164, 78], [156, 98, 52], [236, 232, 218], [218, 168, 64]];
    trayCols.forEach((tc, idx) => {
      B(sx - 1.15, baseY + 1.09, sz - 4.2 + idx * 1.2, 0.78, 0.08, 0.92, tc);
    });

    // Commercial Kitchen Heavy Stoves & Double Sink (`x = sx + 4.6, z: sz + 0.5 .. sz + 4.8`)
    B(sx + 4.6, baseY + 0.48, sz + 1.2, 1.45, 0.92, 2.6, darkSteel);
    B(sx + 4.6, baseY + 0.96, sz + 0.6, 0.95, 0.08, 0.95, [78, 86, 88]); // Sink 1
    B(sx + 4.6, baseY + 0.96, sz + 1.8, 0.95, 0.08, 0.95, [78, 86, 88]); // Sink 2
    B(sx + 4.5, baseY + 0.48, sz + 3.8, 1.45, 0.94, 2.2, [68, 88, 60]); // Commercial 6-burner range
    for (const bx of [-0.36, 0.36]) {
      for (const bz of [-0.65, 0, 0.65]) {
        B(sx + 4.5 + bx, baseY + 0.97, sz + 3.8 + bz, 0.38, 0.05, 0.38, [26, 28, 26]);
      }
    }

    // 4 Cafeteria Fast-Food Dining Tables with Attached Blue/Orange Bench Seats (`x: sx - 7.2 .. sx - 4.0`)
    for (const tx of [sx - 6.8, sx - 3.8]) {
      for (const tz of [sz - 3.2, sz + 1.8]) {
        B(tx, baseY + 0.74, tz, 1.55, 0.10, 2.6, [228, 218, 198]); // Tabletop
        B(tx, baseY + 0.38, tz - 0.9, 0.16, 0.72, 0.16, darkSteel);
        B(tx, baseY + 0.38, tz + 0.9, 0.16, 0.72, 0.16, darkSteel);
        // Blue & Orange bench seats
        B(tx - 1.15, baseY + 0.46, tz, 0.52, 0.08, 2.4, [58, 118, 168]);
        B(tx - 1.38, baseY + 0.78, tz, 0.08, 0.58, 2.4, [58, 118, 168]);
        B(tx + 1.15, baseY + 0.46, tz, 0.52, 0.08, 2.4, [212, 116, 48]);
        B(tx + 1.38, baseY + 0.78, tz, 0.08, 0.58, 2.4, [212, 116, 48]);
      }
    }

    zombies = [
      { id: `iz-cafe-1`, name: '后厨游荡厨师感染体', kind: 'brute', x: sx + 1.6, z: sz + 2.4, hp: 110, maxHp: 110, state: 'idle', attackCooldown: 0 },
      { id: `iz-cafe-2`, name: '堂食区感染学生', kind: 'walker', x: sx - 5.2, z: sz - 0.8, hp: 70, maxHp: 70, state: 'idle', attackCooldown: 0 },
    ];
    spawn = { x: sx - 2.4, z: sz + 3.8 };
    props = [
      { id: 'cafeteria-freezer', kind: 'loot', lootPool: 'dining', name: '步入式低温冷库 (Walk-in Freezer)', x: sx + 3.2, z: sz - 2.8, desc: '食堂后厨步入式冷库，储存着大量罐头、军粮与饮用水。' },
      { id: 'cafeteria-stove', kind: 'stove', name: '商用六眼猛火灶 (Commercial Range)', x: sx + 3.8, z: sz + 3.8, desc: '食堂后厨商用燃气灶，可快速烹制热汤恢复饱食与体温。' },
      { id: 'cafeteria-sink', kind: 'sink', name: '后厨双槽不锈钢水池', x: sx + 3.8, z: sz + 1.2, desc: '可直接饮用或灌装净水。' },
      { id: 'indoor-exit', kind: 'exit', name: '推门走出食堂 [E]', x: sx - 2.0, z: sz + 5.6, desc: '返回校园街道。' },
    ];
  } else if (roomMode === 'clinic') {
    // ========================================================================
    // SCENE 10: CAMPUS CLINIC TRIAGE & SURGICAL WARD (Kenney Medical CC0)
    // ========================================================================
    fillTiledFloor(sx - 9.0, sx + 6.0, sz - 6.0, sz + 6.0, [216, 228, 222], [174, 204, 194], [128, 156, 148]);
    addCutawayShell(sx - 9.0, sx + 6.0, sz - 6.0, sz + 6.0, [234, 240, 236], [72, 138, 128]);

    // Red Cross Medical Emblem on North Wall (`sx + 1.5, sz - 5.9`)
    B(sx + 1.5, baseY + 2.2, sz - 5.92, 1.35, 0.38, 0.08, [212, 58, 52]);
    B(sx + 1.5, baseY + 2.2, sz - 5.92, 0.38, 1.35, 0.08, [212, 58, 52]);

    // 3 Hospital Ward Beds with Metal Frames, Pillows, Blankets & Chrome IV Stands (`x = sx - 7.2`)
    for (let i = 0; i < 3; i++) {
      const bz = sz - 3.8 + i * 3.4;
      B(sx - 7.1, baseY + 0.42, bz, 2.3, 0.18, 1.25, [188, 196, 198]); // Bed frame
      B(sx - 7.1, baseY + 0.58, bz, 2.15, 0.22, 1.15, [244, 246, 245]); // White mattress
      B(sx - 6.5, baseY + 0.62, bz, 1.15, 0.24, 1.16, [84, 152, 186]); // Medical blue blanket
      B(sx - 7.85, baseY + 0.72, bz, 0.42, 0.12, 0.78, [252, 252, 250]); // Pillow
      B(sx - 8.22, baseY + 0.78, bz, 0.08, 0.92, 1.28, [164, 176, 180]); // Headboard
      // Chrome IV Drip Stand (`输液架`)
      B(sx - 7.8, baseY + 1.05, bz - 0.85, 0.06, 1.95, 0.06, [202, 210, 214]);
      B(sx - 7.8, baseY + 1.85, bz - 0.75, 0.16, 0.28, 0.12, [118, 196, 218]); // IV saline bag
      // Sky-blue privacy curtain between beds
      if (i < 2) {
        B(sx - 6.8, baseY + 1.18, bz + 1.7, 2.6, 1.85, 0.06, [118, 178, 194]);
      }
    }

    // Surgical Operating Table & Shadowless Overhead Lamp (`无菌手术台与无影灯` at `sx + 2.2, sz - 2.2`)
    B(sx + 2.2, baseY + 0.45, sz - 2.2, 0.85, 0.78, 0.85, [158, 168, 170]);
    B(sx + 2.2, baseY + 0.88, sz - 2.2, 2.35, 0.16, 1.12, [74, 148, 128]); // Sterile green surgical table
    B(sx + 2.2, baseY + 2.65, sz - 2.2, 1.35, 0.14, 1.35, [238, 246, 248]); // Overhead shadowless lamp disc
    // Anesthesia & ECG Monitor Cart beside surgical table
    B(sx + 2.2, baseY + 0.68, sz - 4.1, 0.85, 1.25, 0.75, [178, 186, 188]);
    B(sx + 2.2, baseY + 1.48, sz - 4.1, 0.68, 0.48, 0.42, [34, 48, 44]); // ECG screen

    // Triage Nurse Station & Locked Narcotics Medicine Cabinets (`sx + 4.6, sz + 1.8`)
    B(sx + 4.6, baseY + 1.25, sz - 4.6, 1.25, 2.35, 1.15, [218, 128, 42]); // Orange Medicine Locker
    B(sx - 1.2, baseY + 0.56, sz + 2.4, 2.8, 1.05, 1.15, [154, 186, 178]); // Triage reception counter
    B(sx - 1.2, baseY + 1.12, sz + 2.4, 2.95, 0.08, 1.28, [238, 242, 240]);

    zombies = [
      { id: `iz-clinic-1`, name: '急诊室变异医护感染体', kind: 'runner', x: sx + 0.8, z: sz - 1.2, hp: 75, maxHp: 75, state: 'idle', attackCooldown: 0 },
    ];
    spawn = { x: sx - 2.2, z: sz + 3.6 };
    props = [
      { id: 'clinic-cabinet', kind: 'loot', lootPool: 'bathroom', name: '急诊无菌药品柜 (Medical Locker)', x: sx + 4.1, z: sz - 4.1, desc: '存放军用急救包、肾上腺素与无菌绷带的医药专柜。' },
      { id: 'clinic-bed', kind: 'bed', name: '急诊重症监护病床 (ICU Bed)', x: sx - 5.8, z: sz - 0.4, desc: '躺下休整可快速消除疲劳并大幅恢复生命值。' },
      { id: 'indoor-exit', kind: 'exit', name: '推门走出校医院 [E]', x: sx - 1.2, z: sz + 5.6, desc: '返回校园街道。' },
    ];
  } else if (!CAMPUS_PLAY && roomMode === 'workshop') {
    // ========================================================================
    // SCENE 11: ENGINEERING ARMORY & DER KOLOSS OVERCLOCK STATION (MIT)
    // ========================================================================
    fillTiledFloor(sx - 9.0, sx + 6.0, sz - 6.0, sz + 6.0, [68, 74, 78], [56, 62, 66], [38, 42, 44]);
    addCutawayShell(sx - 9.0, sx + 6.0, sz - 6.0, sz + 6.0, [138, 142, 136], [52, 56, 54]);

    // Yellow Hazard Caution Stripes framing the central bay
    for (let hx = sx - 7; hx <= sx + 4; hx += 1.6) {
      B(hx, baseY + 0.09, sz + 0.2, 0.9, 0.02, 0.24, [218, 178, 48]);
    }

    // 1) Der Koloss CE (MIT) Pack-a-Punch Weapon Overclock Machine (`军械超频强化台` at `sx + 2.4, sz - 4.4`)
    B(sx + 2.4, baseY + 1.25, sz - 4.6, 2.8, 2.4, 1.45, [58, 76, 88]);
    B(sx + 2.4, baseY + 1.35, sz - 3.82, 2.1, 1.15, 0.12, [92, 218, 212]); // Glowing cyan Element-115 chamber!
    B(sx + 2.4, baseY + 2.62, sz - 4.6, 3.1, 0.28, 1.65, [218, 168, 64]); // Brass crown marquee

    // 2) Der Koloss / Claude Zombies (MIT) Mystery Weapon Box (`神秘军械补给箱` at `sx - 1.8, sz - 4.5`)
    B(sx - 1.8, baseY + 0.48, sz - 4.5, 2.4, 0.86, 1.15, [112, 78, 44]);
    B(sx - 1.8, baseY + 0.94, sz - 4.5, 2.48, 0.12, 1.22, [238, 194, 78]); // Golden question-mark lid glow

    // 3) Heavy Metal Lathe & Industrial Milling Machine (`重型车床` at `sx - 6.8, sz - 3.2`)
    B(sx - 6.8, baseY + 0.62, sz - 3.2, 1.65, 1.15, 3.6, [74, 98, 108]);
    B(sx - 6.8, baseY + 1.38, sz - 4.2, 1.25, 0.68, 1.1, [168, 176, 180]); // Lathe chuck head
    B(sx - 6.8, baseY + 1.25, sz - 2.4, 0.55, 0.42, 1.8, [212, 128, 48]); // Tool carriage

    // 4) Red Tool Cabinets, Welding Bench & Diesel Generator (`sx + 4.4, sz + 1.8`)
    B(sx + 4.5, baseY + 0.68, sz + 0.8, 1.35, 1.28, 2.8, [186, 54, 46]); // Red mechanic tool chest
    B(sx + 4.2, baseY + 0.82, sz + 3.8, 1.65, 1.52, 1.85, [64, 118, 86]); // Diesel generator

    spawn = { x: sx - 1.5, z: sz + 2.8 };
    props = [
      { id: 'workshop-mystery-box', kind: 'loot', lootPool: 'dormitory', name: '神秘军械补给箱 (Mystery Box · MIT)', x: sx - 1.8, z: sz - 3.6, desc: '复用自《Der Koloss CE / Claude Zombies》(MIT) 的战地军械补给箱。' },
      { id: 'workshop-pap', kind: 'tv', name: '军械超频强化台 (Pack-a-Punch · MIT)', x: sx + 2.4, z: sz - 3.4, channel: 'Automated Emergency Broadcast', power: true, volume: 8, broadcastText: 'ELEMENT-115 WEAPON OVERCLOCK READY', desc: '复用自《Der Koloss CE》(MIT) 的脉冲超频改装台。' },
      { id: 'indoor-exit', kind: 'exit', name: '推门走出实训车间 [E]', x: sx - 1.5, z: sz + 5.6, desc: '返回校园街道。' },
    ];
  } else if (roomMode === 'library') {
    // ========================================================================
    // SCENE 12: MAIN LIBRARY READING HALL & BOOKSTACK MAZE (Kenney CC0)
    // ========================================================================
    fillTiledFloor(sx - 9.0, sx + 6.0, sz - 6.0, sz + 6.0, [176, 128, 78], [158, 112, 66], [98, 68, 38]);
    addCutawayShell(sx - 9.0, sx + 6.0, sz - 6.0, sz + 6.0, [228, 216, 194], darkWood);

    // 6 Tall Double-Sided Mahogany Bookcases with Multi-Colored 3D Book Volumes (`x: sx - 7.5 .. sx + 0.5, z: sz - 4.2 .. sz - 1.2`)
    const bookCols = [[68, 124, 82], [168, 64, 54], [64, 108, 164], [198, 148, 58], [124, 78, 142]];
    for (let col = 0; col < 3; col++) {
      for (let row = 0; row < 2; row++) {
        const bx = sx - 6.8 + col * 3.4;
        const bz = sz - 4.0 + row * 3.0;
        B(bx, baseY + 1.28, bz, 0.82, 2.45, 2.2, darkWood);
        for (let sh = 0; sh < 4; sh++) {
          const sy = baseY + 0.42 + sh * 0.54;
          B(bx, sy, bz, 0.86, 0.06, 2.15, medWood);
          B(bx, sy + 0.22, bz - 0.55, 0.68, 0.36, 0.72, bookCols[(col + sh) % bookCols.length]);
          B(bx, sy + 0.20, bz + 0.45, 0.68, 0.32, 0.78, bookCols[(row + sh + 2) % bookCols.length]);
        }
      }
    }

    // Reading Tables with Banker's Green Lamps & High-Back Chairs (`x = sx + 3.4, z = sz - 2.8 & sz + 1.8`)
    for (const rz of [sz - 2.8, sz + 1.8]) {
      B(sx + 3.4, baseY + 0.76, rz, 2.1, 0.12, 3.2, medWood);
      for (const dx of [-0.88, 0.88]) {
        for (const dz of [-1.4, 1.4]) B(sx + 3.4 + dx, baseY + 0.38, rz + dz, 0.14, 0.74, 0.14, darkWood);
      }
      // Classic green banker's desk lamp
      B(sx + 3.4, baseY + 0.96, rz, 0.12, 0.32, 0.12, [214, 182, 86]);
      B(sx + 3.4, baseY + 1.14, rz, 0.36, 0.16, 0.48, [54, 148, 86]);
      addChair(sx + 1.95, rz - 0.75, 'e');
      addChair(sx + 1.95, rz + 0.75, 'e');
      addChair(sx + 4.85, rz - 0.75, 'w');
    }

    // Library Circulation Desk (`sx - 4.2, sz + 3.6`)
    B(sx - 4.2, baseY + 0.56, sz + 3.6, 3.4, 1.05, 1.15, darkWood);
    B(sx - 4.2, baseY + 1.12, sz + 3.6, 3.55, 0.08, 1.28, lightWood);

    spawn = { x: sx + 0.2, z: sz + 3.6 };
    props = [
      { id: 'library-stacks', kind: 'loot', lootPool: 'dormitory', name: '工程与生存典籍书架 (Bookstacks)', x: sx - 3.4, z: sz - 1.0, desc: '满载《校园生存手册》、《木工图解》与《电子工程》的红木书架。' },
      { id: 'indoor-exit', kind: 'exit', name: '推门走出图书馆 [E]', x: sx + 0.2, z: sz + 5.6, desc: '返回校园街道。' },
    ];
  } else {
    // ========================================================================
    // SCENE 07: LIVING, STUDY, DINING & KITCHEN SUITE (Ref Screenshot 1!)
    // ========================================================================
    fillTiledFloor(sx - 9.0, sx - 3.0, sz - 6.0, sz + 4.0);
    fillTiledFloor(sx - 3.0, sx + 6.0, sz - 6.0, sz + 6.0);

    fillTiledFloor(sx - 3.2, sx - 0.8, sz - 6.0, sz - 2.6, [186, 138, 86], [168, 120, 72], [118, 82, 46]);
    B(sx - 3.2, baseY + 1.65, sz - 4.4, 0.24, 3.3, 3.6, wallCream);
    B(sx - 0.8, baseY + 1.65, sz - 4.4, 0.24, 3.3, 3.6, wallCream);

    B(sx - 9.12, baseY + 1.65, sz - 1.0, 0.24, 3.3, 10.2, wallCream);
    B(sx - 9.12, baseY + 3.32, sz - 1.0, 0.30, 0.08, 10.3, wallCap);
    B(sx - 8.96, baseY + 0.14, sz - 1.0, 0.06, 0.24, 10.0, wallBaseboard);

    B(sx - 1.5, baseY + 1.65, sz - 6.12, 15.2, 3.3, 0.24, wallCream);
    B(sx - 1.5, baseY + 3.32, sz - 6.12, 15.3, 0.08, 0.30, wallCap);
    B(sx - 1.5, baseY + 0.14, sz - 5.96, 15.0, 0.24, 0.06, wallBaseboard);

    B(sx - 8.94, baseY + 2.35, sz - 3.6, 0.08, 1.35, 1.75, [76, 38, 40]);
    B(sx - 8.92, baseY + 1.62, sz - 3.6, 0.14, 0.08, 1.92, [92, 62, 42]);

    B(sx - 2.6, baseY + 1.25, sz - 2.3, 1.25, 2.42, 0.10, [118, 74, 46]);
    B(sx - 2.1, baseY + 1.15, sz - 2.22, 0.10, 0.08, 0.12, [214, 182, 96]);
    B(sx - 0.2, baseY + 1.25, sz - 3.6, 0.10, 2.42, 1.25, [118, 74, 46]);

    B(sx - 6.0, baseY + 0.22, sz + 4.08, 6.2, 0.42, 0.26, [132, 128, 118]);
    B(sx - 6.0, baseY + 0.45, sz + 4.08, 6.3, 0.08, 0.32, wallCap);
    B(sx - 3.0, baseY + 0.22, sz + 5.0, 0.26, 0.42, 2.1, [132, 128, 118]);
    B(sx - 3.0, baseY + 0.45, sz + 5.0, 0.32, 0.08, 2.2, wallCap);
    B(sx + 1.5, baseY + 0.22, sz + 6.08, 9.2, 0.42, 0.26, [132, 128, 118]);
    B(sx + 1.5, baseY + 0.45, sz + 6.08, 9.3, 0.08, 0.32, wallCap);
    B(sx + 6.08, baseY + 0.22, sz, 0.26, 0.42, 12.2, [132, 128, 118]);
    B(sx + 6.08, baseY + 0.45, sz, 0.32, 0.08, 12.3, wallCap);

    const dkX = sx - 7.9, dkZ = sz - 3.2;
    B(dkX, baseY + 0.74, dkZ, 1.55, 0.10, 3.1, lightWood, 'desk');
    for (const dx of [-0.66, 0.66]) {
      for (const dz of [-1.4, 1.4]) B(dkX + dx, baseY + 0.36, dkZ + dz, 0.12, 0.72, 0.12, medWood);
    }
    addChair(dkX + 1.35, dkZ, 'w');

    for (const syOff of [1.18, 1.88]) {
      B(sx - 8.65, baseY + syOff, sz + 0.6, 0.62, 0.08, 1.75, medWood);
      B(sx - 8.65, baseY + syOff + 0.16, sz + 0.18, 0.38, 0.22, 0.46, [68, 118, 82]);
      B(sx - 8.65, baseY + syOff + 0.14, sz + 0.88, 0.38, 0.18, 0.42, [142, 86, 58]);
    }
    B(sx - 5.4, baseY + 1.28, sz + 2.2, 1.55, 2.48, 1.35, [48, 22, 18], 'wardrobe');

    const dtX = sx + 1.6, dtZ = sz - 3.2;
    B(dtX, baseY + 0.76, dtZ, 2.1, 0.12, 3.1, darkWood, 'dining-table');
    for (const dx of [-0.88, 0.88]) {
      for (const dz of [-1.38, 1.38]) B(dtX + dx, baseY + 0.38, dtZ + dz, 0.14, 0.74, 0.14, darkWood);
    }
    addChair(dtX - 1.42, dtZ - 0.75, 'e');
    addChair(dtX - 1.42, dtZ + 0.75, 'e');
    addChair(dtX + 1.42, dtZ - 0.75, 'w');

    const frX = sx + 4.7, frZ = sz - 4.9;
    B(frX, baseY + 1.18, frZ, 1.38, 2.28, 1.28, [118, 154, 126], 'fridge');
    B(frX, baseY + 1.68, frZ + 0.65, 1.30, 0.04, 0.04, [72, 96, 78]);
    B(frX - 0.48, baseY + 1.94, frZ + 0.67, 0.06, 0.28, 0.06, [212, 218, 214]);
    B(frX - 0.48, baseY + 1.20, frZ + 0.67, 0.06, 0.46, 0.06, [212, 218, 214]);
    B(frX - 0.22, baseY + 2.46, frZ, 0.52, 0.34, 0.48, [198, 104, 54]);
    B(frX + 0.28, baseY + 2.42, frZ, 0.28, 0.26, 0.28, [158, 166, 170]);
    B(sx + 5.2, baseY + 1.48, sz - 3.3, 0.44, 0.08, 1.15, medWood);
    B(sx + 5.2, baseY + 1.74, sz - 3.2, 0.24, 0.44, 0.38, [62, 118, 184]);

    const ktX = sx + 4.8, ktZ = sz + 1.2;
    B(ktX, baseY + 0.46, ktZ, 1.38, 0.88, 2.8, [118, 76, 46]);
    B(ktX, baseY + 0.92, ktZ, 1.46, 0.08, 2.9, [166, 116, 72], 'kitchen-counter');
    B(ktX, baseY + 0.95, ktZ - 0.35, 0.96, 0.06, 1.08, [162, 170, 172]);
    B(ktX, baseY + 0.97, ktZ - 0.35, 0.72, 0.06, 0.84, [94, 102, 104]);
    B(ktX + 0.36, baseY + 1.14, ktZ - 0.35, 0.18, 0.32, 0.18, [214, 220, 222]);

    // Stove, Cylindrical Trash Can, Rattan Sofa, and CRT TV with Rabbit-Ear Antennas are rendered via curved Three.js meshes
    const tvX = sx - 0.9, tvZ = sz + 4.6;
    B(tvX, baseY + 0.28, tvZ, 2.25, 0.48, 1.08, medWood, 'tv-stand');

    // Connected North-West Sky-Blue Ceramic Tile Bathroom Suite (accessible directly via hallway at sx - 2.0, sz - 6.0!)
    const nbX = sx - 2.0, nbZ = sz - 8.4;
    fillTiledFloor(nbX - 2.4, nbX + 2.4, nbZ - 2.2, sz - 6.0, [202, 148, 92], [184, 130, 76], [108, 74, 42]);
    const wallBlueTile2 = [106, 162, 174];
    B(nbX - 2.48, baseY + 1.65, nbZ, 0.22, 3.3, 4.6, wallBlueTile2);
    B(nbX + 2.48, baseY + 1.65, nbZ, 0.22, 3.3, 4.6, wallBlueTile2);
    B(nbX, baseY + 1.65, nbZ - 2.28, 5.1, 3.3, 0.22, wallBlueTile2);
    // Orange Medicine Cabinet above the connected bathroom sink
    B(nbX + 1.45, baseY + 1.92, nbZ - 1.85, 0.92, 1.05, 0.34, [218, 128, 42]);

    zombies = [
      { id: `iz-${building.id}-${floor}-1`, name: '室内游荡感染者', kind: 'walker', x: sx - 7.2, z: sz - 1.5, hp: 70, maxHp: 70, state: 'idle', attackCooldown: 0 },
    ];
    props = [
      { id: 'valutech-tv', kind: 'tv', name: '瓦卢科技电视 (ValuTech TV)', x: sx - 0.75, z: sz + 4.4, channel: 'Life and Living TV', power: true, volume: 7, broadcastText: 'Clothes of distinction, at fine prices', desc: '瓦卢科技生产的显像管电视机。正在播放《Life and Living TV》木工与烹饪教学节目。' },
      { id: 'switch-bathroom', kind: 'room_mode', targetMode: 'bathroom', name: '进入蓝砖浴室剖面', x: sx - 0.2, z: sz - 3.4, desc: '推开室内房门，切入独立蓝砖浴室与黑雾遮罩剖面。' },
      { id: 'kitchen-fridge', kind: 'loot', lootPool: 'dining', looted: false, name: '厨房双门冰箱 (Fridge)', x: sx + 4.2, z: sz - 4.4, desc: '薄荷绿复古双门冰箱，存放着冷藏罐头、麦片与饮用水。' },
      { id: 'kitchen-stove', kind: 'stove', name: '四眼燃气烤箱灶 (Stove)', x: sx + 4.0, z: sz + 3.4, desc: '军绿色四眼燃气灶，可加热烹调浓汤消除饥饿、恢复体温。' },
      { id: 'kitchen-sink', kind: 'sink', name: '厨房不锈钢水槽 (Sink)', x: sx + 4.2, z: sz + 1.0, desc: '厨房台面嵌入式水槽，可直接畅饮或灌满饮用水瓶。' },
      { id: 'living-sofa', kind: 'bed', name: '藤编扶手双人沙发 (Sofa)', x: sx + 0.9, z: sz + 2.8, desc: '舒适的布艺藤编沙发，可在此小憩消除疲劳并观看电视广播。' },
      { id: 'study-wardrobe', kind: 'loot', lootPool: 'dormitory', looted: false, name: '红木双门衣柜 (Wardrobe)', x: sx - 5.0, z: sz + 2.2, desc: '厚重的深红木储物衣柜，可翻找工作外套、背包与生存手册。' },
      { id: 'bathroom-cabinet', kind: 'loot', lootPool: 'bathroom', looted: false, name: 'Cabinet (浴室医药柜)', x: sx - 0.55, z: sz - 9.8, desc: '悬挂在盥洗池上方的橙色木制医药柜，内含急救包与洁净绷带。' },
      { id: 'bathroom-sink', kind: 'sink', name: '白瓷立柱洗手池 (Washbasin)', x: sx - 0.55, z: sz - 9.4, desc: '拧开水龙头即可畅饮并灌满水瓶。' },
      { id: 'indoor-exit', kind: 'exit', name: '推门走出建筑 [E]', x: sx + 0.5, z: sz + 5.6, desc: '推门步出室外草坪与街道。' },
    ];
  }

  // Convert grouped boxes into renderer groups
  const extraGroups = [];
  const furn = getExistingAssetTemplates().furniture;
  const addCurvedMesh = (tpl, tx, ty, tz, yaw = 0, sc = 1, solid) => {
    const st = stampTemplate(tpl, tx, ty, tz, yaw, sc);
    if (solid) {
      let w=Infinity,e=-Infinity,n=Infinity,s=-Infinity;
      for(let i=0;i<st.pos.length;i+=3){const x=st.pos[i],z=st.pos[i+2];w=Math.min(w,x);e=Math.max(e,x);n=Math.min(n,z);s=Math.max(s,z);}
      furnitureFootprints.push({id:solid,x:(w+e)/2,z:(n+s)/2,w:e-w,d:s-n});
    }
    extraGroups.push({
      name: 'pz_curved_furniture',
      color: st.color,
      pos: st.pos,
      normal: st.normal,
      idx: st.idx,
    });
  };
  let wallSegments = [];
  if (roomMode === 'bathroom') {
    addCurvedMesh(furn.bathtub, sx - 1.72, baseY, sz - 0.45, 0, 1.0);
    addCurvedMesh(furn.toilet, sx + 0.15, baseY, sz - 1.75, 0, 1.0);
    addCurvedMesh(furn.sink, sx + 1.65, baseY, sz - 1.65, 0, 1.0);
    wallSegments = [
      [sx - 2.68, sz - 2.68, sx - 2.68, sz + 2.68],
      [sx - 2.68, sz - 2.68, sx + 2.68, sz - 2.68],
      [sx + 2.68, sz - 2.68, sx + 2.68, sz + 2.68],
    ];
  } else if (roomMode === 'living') {
    addCurvedMesh(furn.sofa, sx + 0.9, baseY, sz + 2.4, 0, 1.0, 'sofa');
    addCurvedMesh(furn.crtTv, sx - 0.9, baseY, sz + 4.6, 0, 1.0);
    addCurvedMesh(furn.trashCan, sx + 3.2, baseY, sz + 4.4, 0, 1.0, 'bin');
    addCurvedMesh(furn.stove, sx + 4.5, baseY, sz + 3.4, 0, 1.0, 'stove');
    // Connected North Bathroom curved fixtures
    addCurvedMesh(furn.bathtub, sx - 3.45, baseY, sz - 8.4, 0, 0.88);
    addCurvedMesh(furn.toilet, sx - 1.85, baseY, sz - 9.8, 0, 1.0);
    addCurvedMesh(furn.sink, sx - 0.55, baseY, sz - 9.7, 0, 1.0);
    wallSegments = [
      [sx - 3.2, sz - 6.0, sx - 3.2, sz - 2.6],
      [sx - 0.8, sz - 6.0, sx - 0.8, sz - 2.6],
      [sx - 9.1, sz - 6.0, sx + 6.0, sz - 6.0],
      [sx - 9.1, sz - 6.0, sx - 9.1, sz + 4.0],
    ];
  } else if (roomMode === 'cafeteria') {
    for (const tx of [sx - 6.8, sx - 3.8]) {
      for (const tz of [sz - 3.2, sz + 1.8]) {
        addCurvedMesh(furn.cafeteriaTable, tx, baseY, tz, 0, 1.0);
      }
    }
    wallSegments = [
      [sx + 1.0, sz - 5.8, sx + 1.0, sz - 1.5],
      [sx + 1.0, sz - 1.5, sx + 5.8, sz - 1.5],
    ];
  } else if (roomMode === 'clinic') {
    addCurvedMesh(furn.shadowlessLamp, sx + 2.2, baseY, sz - 2.2, 0, 1.0);
    for (let i = 0; i < 3; i++) {
      addCurvedMesh(furn.ivStand, sx - 7.8, baseY, sz - 3.8 + i * 3.4 - 0.85, 0, 1.0);
    }
    wallSegments = [
      [sx - 8.2, sz - 2.1, sx - 5.5, sz - 2.1],
      [sx - 8.2, sz + 1.3, sx - 5.5, sz + 1.3],
    ];
  } else if (roomMode === 'library') {
    for (const rz of [sz - 2.8, sz + 1.8]) {
      addCurvedMesh(furn.bankerLamp, sx + 3.4, baseY, rz, 0, 1.0);
    }
    wallSegments = [
      [sx - 6.8, sz - 5.1, sx - 6.8, sz - 2.9],
      [sx - 3.4, sz - 5.1, sx - 3.4, sz - 2.9],
    ];
  }
  let extraTriangles = 0;
  for (const { rgb, boxes } of byColor.values()) {
    const col = linCol(rgb);
    const pos = [];
    const normal = [];
    const idx = [];
    for (const [x, y, z, w, h, d] of boxes) {
      const a = x - w / 2, c = x + w / 2, e = y - h / 2, g = y + h / 2, i = z - d / 2, k = z + d / 2;
      const v = [[a,e,i],[c,e,i],[c,g,i],[a,g,i],[a,e,k],[c,e,k],[c,g,k],[a,g,k]];
      const faces = [
        { f: [0,2,1, 0,3,2], n: [0,0,-1] },
        { f: [4,5,6, 4,6,7], n: [0,0,1] },
        { f: [0,4,7, 0,7,3], n: [-1,0,0] },
        { f: [1,2,6, 1,6,5], n: [1,0,0] },
        { f: [3,7,6, 3,6,2], n: [0,1,0] },
        { f: [0,1,5, 0,5,4], n: [0,-1,0] },
      ];
      for (const face of faces) {
        for (const vi of face.f) {
          idx.push(pos.length / 3);
          pos.push(...v[vi]);
          normal.push(...face.n);
        }
      }
      extraTriangles += 12;
    }
    extraGroups.push({
      name: 'pz_cutaway_interior',
      color: col,
      pos: new Float32Array(pos),
      normal: new Float32Array(normal),
      idx: new Uint32Array(idx),
    });
  }

  return {
    extraGroups,
    extraTriangles,
    props,
    zombies,
    spawn,
    roomMode,
    center,
    wallSegments,
    furnitureFootprints,
  };
}

const P0_LANDMARK_MESH = {
  'north-admin': 'Source_P0_north_admin',
  'central-lab': 'Source_P0_activity_center',
  'west-stadium': 'Source_P0_stadium',
};

export function createIndoorScene(building, floor = 1, _makeBox, _barricadedPlanks = 0, baseCampusModel = null, roomMode = 'living') {
  const effectiveMode = roomMode === 'auto'
    ? (building.type === 'dining' ? 'cafeteria' : (building.id === 'dorm-06' || building.id === 'west-stadium') ? 'clinic' : (building.id === 'dorm-05' || building.id === 'central-lab') ? 'workshop' : (building.id === 'dorm-02' || building.id === 'north-admin') ? 'library' : 'living')
    : roomMode;
  if (CAMPUS_PLAY && (!building.playableInterior || effectiveMode === 'workshop')) return null;
  const interior = buildInteriorBatches(building, floor, effectiveMode);

  let cutawayGroups = [];
  let baseTri = 0;

  if (baseCampusModel && Array.isArray(baseCampusModel.rawMeshes) && Array.isArray(baseCampusModel.mats)) {
    const mats = baseCampusModel.mats;
    const groups = mats.map(() => []);
    const hidePrefix1 = `${building.id}_Floor_`;
    const hidePrefix2 = `${building.id}_Roof`;
    const hidePrefix3 = `${building.id}_Entrance`;
    const hidePrefix4 = `${building.id}_Foundation`;
    const hideLandmarkMesh = building.meshName || P0_LANDMARK_MESH[building.id] || '';

    for (const rm of baseCampusModel.rawMeshes) {
      if (
        rm.name.startsWith(hidePrefix1) ||
        rm.name.startsWith(hidePrefix2) ||
        rm.name.startsWith(hidePrefix3) ||
        rm.name.startsWith(hidePrefix4) ||
        (hideLandmarkMesh && rm.name === hideLandmarkMesh)
      ) {
        continue;
      }
      for (const p of rm.prims) {
        groups[p.mat].push(p);
        baseTri += p.idx.length / 3;
      }
    }

    groups.forEach((g, mi) => {
      if (!g.length) return;
      const pcount = g.reduce((s, x) => s + x.pos.length, 0);
      const icount = g.reduce((s, x) => s + x.idx.length, 0);
      const pos = new Float32Array(pcount);
      const normal = new Float32Array(pcount);
      const idx = new Uint32Array(icount);
      let pOff = 0, iOff = 0;
      for (const a of g) {
        pos.set(a.pos, pOff);
        normal.set(a.normal, pOff);
        for (let k = 0; k < a.idx.length; k++) idx[iOff + k] = a.idx[k] + pOff / 3;
        iOff += a.idx.length;
        pOff += a.pos.length;
      }
      cutawayGroups.push({ ...mats[mi], pos, normal, idx });
    });
  }

  const combinedModel = {
    center: interior.center,
    triangles: baseTri + interior.extraTriangles,
    groups: [...cutawayGroups, ...interior.extraGroups],
  };

  return {
    buildingId: building.id,
    buildingName: building.name || building.id,
    buildingType: building.type,
    floor,
    maxFloors: building.floors || 6,
    roomMode: effectiveMode,
    width: 24,
    depth: 18,
    centerX: building.x,
    centerZ: building.z,
    spawn: interior.spawn,
    model: combinedModel,
    props: interior.props,
    zombies: interior.zombies,
    wallSegments: interior.wallSegments || [],
    furnitureFootprints: interior.furnitureFootprints,
    obstacles: [],
  };
}


// ============================================================================
// Seamless Single-World Indoor/Outdoor Cutaway & Walkability Engine (PZ B42)
// ============================================================================
const _seamlessCache = new Map();

export function detectSeamlessBuilding(x, z, buildings = []) {
  for (const b of buildings) {
    const sx = b.x, sz = b.z;
    // Check if inside the 1F interior room footprint or connected bathroom or within 4.8m of entrance doorway
    const inMainRoom = x >= sx - 9.4 && x <= sx + 6.4 && z >= sz - 6.4 && z <= sz + 6.8;
    const inNorthBath = b.id === 'dorm-08' && x >= sx - 4.8 && x <= sx + 0.8 && z >= sz - 11.0 && z <= sz - 5.8;
    const entX = b.entrance ? b.entrance[0] : sx;
    const entZ = b.entrance ? b.entrance[2] : sz + 12;
    const inDoorCorridor = Math.abs(x - entX) <= 3.6 && z >= sz + 4.5 && z <= entZ + 2.8;
    if (inMainRoom || inNorthBath || inDoorCorridor) {
      return b;
    }
  }
  return null;
}

export function isSeamlessInteriorWalkable(x, z, buildings = [], doors = []) {
  // 1) If within 0.82m of a CLOSED physical door, block movement!
  for (const d of doors) {
    if (!d.open && Math.hypot(x - d.x, z - d.z) < 0.82) {
      return 'blocked';
    }
  }
  // 2) Check if inside any building's walkable interior room or entrance corridor
  for (const b of buildings) {
    const sx = b.x, sz = b.z;
    const inMainRoom = x >= sx - 8.6 && x <= sx + 5.6 && z >= sz - 5.6 && z <= sz + 5.8;
    const inNorthBath = b.id === 'dorm-08' && x >= sx - 4.1 && x <= sx + 0.2 && z >= sz - 10.2 && z <= sz - 5.4;
    const entX = b.entrance ? b.entrance[0] : sx;
    const entZ = b.entrance ? b.entrance[2] : sz + 12;
    const inCorridor = Math.abs(x - sx) <= 3.2 && z >= sz + 5.0 && z <= Math.max(sz + 8.0, entZ + 2.2);
    const inEntranceWalk = Math.abs(x - entX) <= 3.2 && z >= sz + 5.0 && z <= entZ + 2.2;
    if (inMainRoom || inNorthBath || inCorridor || inEntranceWalk) {
      return 'walkable';
    }
  }
  return 'default';
}

export function getSeamlessCutawayScene(building, baseCampusModel) {
  if (!building || !baseCampusModel) return null;
  const key = `${building.id}:1:auto`;
  if (_seamlessCache.has(key)) return _seamlessCache.get(key);
  const scene = createIndoorScene(building, 1, null, 0, baseCampusModel, 'auto');
  _seamlessCache.set(key, scene);
  return scene;
}
