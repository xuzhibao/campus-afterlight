import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import source from './source-map.json';
import { addSouthDistrict } from './district-map.js';
import { mountDistrict } from './district-view.js';
import { mountSurroundings } from './surroundings.js';
import { createGrid, tileToWorld } from '../world/grid.js';

const SCALE = 1 / 9;
const HQ_W = 3;
const COURTYARD = [-81, 405];
const DIR4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
// Deployment caches and catchment basins are fictional gameplay sites, not
// assertions about present-day structures or water at these coordinates.
const SITES = [
  ['water', -63, 459, 3], ['water', -205, 395, 3], ['water', 294, 285, 4],
  ['forest', -220, 365, 8], ['forest', 12, 334, 7],
  ['forest', -232, 120, 9], ['forest', 300, -220, 10],
  ['ruins', -177, 488, 7], ['ruins', 6, 395, 6], ['ruins', 130, -42, 8],
  ['ore', -235, 434, 5], ['ore', 126, -91, 8], ['ore', 201, -251, 7],
  ['wildlife', 54, 260, 2], ['wildlife', -247, 270, 2],
];

async function readNavigation() {
  const nav = source.navigation;
  const compressed = Uint8Array.from(atob(nav.data), c => c.charCodeAt(0));
  const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream('deflate'));
  const raster = new Uint8Array(await new Response(stream).arrayBuffer());
  if (raster.length !== nav.width * nav.height) throw new Error('Campus navigation raster is incomplete');
  return raster;
}

export function makeCampusGrid(raster, district = false) {
  const grid = createGrid();
  grid.campus = true;
  const N = grid.size;
  const { origin, cell: step, width, height } = source.navigation;
  const lookup = (x, z) => {
    const ix = Math.floor((x - origin[0]) / step);
    const iz = Math.floor((z - origin[1]) / step);
    return ix >= 0 && iz >= 0 && ix < width && iz < height && raster[iz * width + ix] === 0;
  };
  const tile = (x, z) => grid.cells[z]?.[x];
  const authored = (x, z) => {
    const p = tileToWorld(x, z);
    return [p.x / SCALE, p.z / SCALE];
  };
  const dist2 = (x, z, x0, z0) => {
    const [a, b] = authored(x, z);
    return (a - x0) ** 2 + (b - z0) ** 2;
  };
  const all = [];
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
    const [wx, wz] = authored(x, z);
    const half = .5 * (tileToWorld(1, 0).x - tileToWorld(0, 0).x) / SCALE;
    const solid = source.buildings.some(({ bounds: [minX, minZ, maxX, maxZ] }) =>
      wx - half < maxX && wx + half > minX && wz - half < maxZ && wz + half > minZ);
    let clear = !solid;
    // All nine raster samples must be clear so the coarse grid does not
    // reconnect two separate sides of campus through a solid building.
    for (const dz of [-6, 0, 6]) for (const dx of [-6, 0, 6]) clear &&= lookup(wx + dx, wz + dz);
    if (!clear) Object.assign(tile(x, z), { type: 'campus-blocker', walkable: false, staticBlocker: true });
    else all.push({ x, z });
  }

  const footprintOpen = ({ x, z }) => {
    for (let j = z - 1; j < z + HQ_W + 1; j++) for (let i = x - 1; i < x + HQ_W + 1; i++) {
      if (!tile(i, j)?.walkable) return false;
    }
    return true;
  };
  const hq = all.filter(footprintOpen).sort((a, b) =>
    dist2(a.x + 1, a.z + 1, ...COURTYARD) - dist2(b.x + 1, b.z + 1, ...COURTYARD))[0];
  if (!hq) throw new Error('No open Refuge footprint and access ring on the campus map');
  grid.hqTile = hq;
  const core = (x, z) => x >= hq.x && z >= hq.z && x < hq.x + HQ_W && z < hq.z + HQ_W;
  const ring = (x, z) => x >= hq.x - 1 && z >= hq.z - 1 && x <= hq.x + HQ_W && z <= hq.z + HQ_W;

  function connected() {
    const reached = new Set();
    const open = [{ x: hq.x - 1, z: hq.z }];
    const id = (x, z) => z * N + x;
    reached.add(id(open[0].x, open[0].z));
    for (let i = 0; i < open.length; i++) {
      const p = open[i];
      for (const [dx, dz] of DIR4) {
        const x = p.x + dx;
        const z = p.z + dz;
        if (!tile(x, z)?.walkable || core(x, z) || reached.has(id(x, z))) continue;
        reached.add(id(x, z));
        open.push({ x, z });
      }
    }
    return { cells: open, has: ({ x, z }) => reached.has(id(x, z)) };
  }

  const initial = connected();
  for (const [type, sx, sz, count] of SITES) {
    const candidates = initial.cells.filter(({ x, z }) => !ring(x, z) && tile(x, z).type === 'grass')
      .sort((a, b) => dist2(a.x, a.z, sx, sz) - dist2(b.x, b.z, sx, sz));
    for (const { x, z } of candidates.slice(0, count)) {
      const c = tile(x, z);
      c.type = type;
      c.walkable = type !== 'water';
    }
  }

  const network = connected();
  // Select accessible spawn clusters toward four ends of the actual
  // walkable district. The raster doesn't extend to the canvas edge.
  const chosen = [];
  for (const [x0, z0] of [[-352, -496], [351, -479], [342, 493], [-351, 495], [-363, 15], [347, 6]]) {
    const pick = network.cells.filter(({ x, z }) => tile(x, z).type === 'grass' &&
        Math.abs(x - hq.x) + Math.abs(z - hq.z) >= 16 &&
        chosen.every(q => Math.abs(q.x - x) + Math.abs(q.z - z) >= 8))
      .sort((a, b) => dist2(a.x, a.z, x0, z0) - dist2(b.x, b.z, x0, z0))[0];
    if (pick) {
      tile(pick.x, pick.z).type = 'wasteland'; // build exclusion, not a navigation wall
      chosen.push(pick);
    }
  }
  if (chosen.length < 4) throw new Error('Not enough independent approach points to the Refuge');
  for (const kind of ['forest', 'ruins', 'ore', 'wildlife']) {
    if (!network.cells.some(p => tile(p.x, p.z).type === kind)) {
      throw new Error('No reachable campus resource type: ' + kind);
    }
  }
  for (const p of all) {
    const c = tile(p.x, p.z);
    if (c.walkable && !core(p.x, p.z) && !network.has(p)) {
      Object.assign(c, { type: 'campus-blocker', walkable: false, staticBlocker: true });
    }
  }
  grid.spawnPoints = chosen;

  // Possible rescue rendezvous pairs, selected from exterior connected
  // campus navigation. These are fictional pickup points, not real exits.
  // A player opts in before the selected pair reserves ground from building.
  const ready = p => !ring(p.x, p.z) && tile(p.x, p.z)?.type === 'grass' &&
    chosen.every(q => Math.abs(p.x - q.x) + Math.abs(p.z - q.z) >= 5);
  const north = network.cells.filter(p => ready(p) &&
      Math.abs(p.x - hq.x) + Math.abs(p.z - hq.z) >= 24)
    .sort((a, b) => dist2(a.x, a.z, -66, -441) - dist2(b.x, b.z, -66, -441));
  const alternatives = [];
  for (const cargo of north) {
    if (alternatives.some(({ cargo: p }) => Math.abs(p.x - cargo.x) + Math.abs(p.z - cargo.z) < 4)) continue;
    const escort = DIR4.map(([dx, dz]) => ({ x: cargo.x + dx, z: cargo.z + dz }))
      .find(p => ready(p) && network.has(p));
    if (escort) alternatives.push({ cargo, escort });
    if (alternatives.length === 8) break;
  }
  grid.evacuationCandidates = alternatives;
  return district ? addSouthDistrict(grid) : grid;
}

export async function loadCampus({district = false} = {}) {
  const [gltf, raster] = await Promise.all([
    new GLTFLoader().loadAsync(import.meta.env.BASE_URL + 'campus/campus.glb'),
    readNavigation(),
  ]);
  const root = gltf.scene;
  root.name = 'Author campus map';
  root.scale.setScalar(SCALE);
  root.position.y = -source.groundY * SCALE;
  root.traverse(o => {
    if (!o.isMesh) return;
    o.receiveShadow = true;
    // Campus is a static environment. Keep its material and shape unchanged.
  });
  return { root, createGrid: () => makeCampusGrid(raster,district) };
}

const NODE_COLORS = {
  water: 0x55c8ff, forest: 0x66d173, ruins: 0xd0ac72, ore: 0xa3bcdb,
  wildlife: 0xe1aa75, trail: 0x9b795b,
};

export function mountCampus(scene, campus, grid) {
  scene.add(campus.root);
  mountSurroundings(scene, campus.root, grid.district);
  if (grid.district) mountDistrict(scene, grid.district);
  const markers = new THREE.Group();
  markers.name = 'Campus supply markers';
  scene.add(markers);
  const geometry = new THREE.RingGeometry(.48, .68, 12);
  geometry.rotateX(-Math.PI / 2);
  const materials = Object.fromEntries(Object.entries(NODE_COLORS).map(([type, color]) =>
    [type, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .72, depthWrite: false })]));
  const byCell = new Map();
  function setGroundTile(x, z, type) {
    const key = z * grid.size + x;
    const old = byCell.get(key);
    if (old) {
      markers.remove(old);
      byCell.delete(key);
    }
    if (!materials[type]) return;
    const p = tileToWorld(x, z);
    const m = new THREE.Mesh(geometry, materials[type]);
    m.position.set(p.x, .18, p.z);
    markers.add(m);
    byCell.set(key, m);
  }
  for (let z = 0; z < grid.size; z++) for (let x = 0; x < grid.size; x++) {
    setGroundTile(x, z, grid.cells[z][x].type);
  }
  // Logic and terrain changes are still upstream; don't scatter the
  // procedural map's background props on the owner's mesh.
  return { setGroundTile, clearDecorationsAt() {}, addDecorationAt() {} };
}
