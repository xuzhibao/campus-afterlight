import * as THREE from 'three';

// Original procedural environments: no external textures or licensed assets.
export const ZONES = [
  { id: 'campus', name: '余晖校园', description: '安全主城 · 整备、交易与远征出发', kind: 'town', level: 0 },
  { id: 'outskirts', name: '校外撤离废墟', description: '断裂公路与废弃商街 · 搜集装备制作材料', kind: 'field', level: 1 },
  { id: 'reactor', name: '地下回声设施', description: '失控反应核心与旧实验室 · 更多电子元件与更强感染体', kind: 'field', level: 3 },
];

function builder(id) {
  const scene = new THREE.Scene(); scene.name = id;
  const underground = id === 'reactor';
  scene.background = new THREE.Color(underground ? 0x111f31 : 0x766957);
  scene.fog = new THREE.Fog(underground ? 0x182a3c : 0x9a8970, 130, 270);
  scene.add(new THREE.HemisphereLight(underground ? 0xa8d8f1 : 0xf8e5bb, underground ? 0x1c3442 : 0x54473a, underground ? 2.1 : 2.3));
  const sun = new THREE.DirectionalLight(underground ? 0x9bcbe2 : 0xffdb9d, underground ? 2 : 2.7);
  sun.position.set(-40, 75, 32); sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -50, right: 50, top: 50, bottom: -50, near: 1, far: 180 });
  sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -.0005; scene.add(sun);
  const batches = new Map(), materials = new Map();
  const geometries = {
    box: new THREE.BoxGeometry(1, 1, 1),
    cylinder: new THREE.CylinderGeometry(.5, .5, 1, 8),
    cone: new THREE.ConeGeometry(.5, 1, 5),
    rock: new THREE.IcosahedronGeometry(.5, 0),
    ring: new THREE.TorusGeometry(.5, .055, 4, 24),
  };
  const data = { zoneId: id, obstacles: [], destructibles: [], lootSites: [], spawn: { x: 0, z: 10 }, combatAreas: [], mechanics: {} };
  function part(shape, color, x, y, z, w, h, d, rotation = {}, glow = false) {
    const key = `${shape}-${color}-${glow}`;
    if (!materials.has(`${color}-${glow}`)) materials.set(`${color}-${glow}`, new THREE.MeshStandardMaterial({ color, roughness: .88, flatShading: true, ...(glow ? { emissive: color, emissiveIntensity: 1.25 } : {}) }));
    if (!batches.has(key)) batches.set(key, { geometry: geometries[shape], material: materials.get(`${color}-${glow}`), matrices: [] });
    const matrix = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rotation.x || 0, rotation.y || 0, rotation.z || 0)), new THREE.Vector3(w, h, d));
    batches.get(key).matrices.push(matrix);
  }
  const box = (color, x, y, z, w, h, d, glow = false) => part('box', color, x, y, z, w, h, d, {}, glow);
  function block(name, x, z, w, d, h, color) {
    data.obstacles.push({ id: `${id}-${name}`, x, z, w, d });
    box(color, x, h / 2, z, w, h, d);
  }
  function loot(name, x, z, kind) { data.lootSites.push({ id: `${id}-loot-${data.lootSites.length}`, name, x, z, kind }); }
  function prop(type, x, z) { data.destructibles.push({ id: `${id}-prop-${data.destructibles.length}`, type, x, z, w: type === 'crate' ? 1.3 : 2.6, d: type === 'crate' ? 1.3 : .45, hp: type === 'crate' ? 40 : 65 }); }
  function finish() {
    let detailCount = 0;
    for (const [name, batch] of batches) {
      const mesh = new THREE.InstancedMesh(batch.geometry, batch.material, batch.matrices.length);
      mesh.name = `${id}-${name}`; mesh.castShadow = !name.endsWith('true'); mesh.receiveShadow = true;
      batch.matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix)); mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingBox(); mesh.computeBoundingSphere(); scene.add(mesh); detailCount += batch.matrices.length;
    }
    scene.userData.detailCount = detailCount;
    return { scene, sun, data, portal: { x: 0, z: 10 }, enemyTheme: underground ? 'synthetic' : 'infected' };
  }
  return { scene, data, part, box, block, loot, prop, finish };
}

function addBoundary(b, color, h) {
  // Continuous perimeter keeps both player and enemies in a real navigable arena.
  b.block('wall-west', -44, 0, 2, 90, h, color); b.block('wall-east', 44, 0, 2, 90, h, color);
  b.block('wall-north', 0, -44, 86, 2, h, color); b.block('wall-south', 0, 44, 86, 2, h, color);
}

function outskirts() {
  const b = builder('outskirts');
  const { box, part, block, loot, prop } = b;
  box(0x877357, 0, -.25, 0, 92, .5, 92);
  addBoundary(b, 0x625e52, 2.2);
  // Two crossroads visually connect the arrival point, evacuation square and stores.
  box(0x343a3d, 0, .015, 0, 12, .05, 86); box(0x414448, 0, .018, -8, 84, .05, 10);
  box(0x6b6860, -8, .025, 0, 3, .06, 84); box(0x6b6860, 8, .025, 0, 3, .06, 84);
  for (let z = -38; z < 40; z += 6) box(0xc5b585, 0, .06, z, .18, .025, 2.7);
  for (let x = -37; x < 39; x += 6) box(0xc5b585, x, .065, -8, 2.7, .025, .18);
  for (let z of [-28, 23, 34]) {
    for (let x = -4; x <= 4; x += 2) part('box', 0x1c2628, x, .065, z + x * .18, 1.4, .04, .12, { y: .28 });
  }
  function shop(name, x, z, w, d, color) {
    block(name, x, z, w, d, 4, color);
    box(0x45474a, x, 4.15, z, w + .4, .3, d + .4);
    box(0x453e34, x, 1.45, z + d / 2 + .035, 2, 2.8, .06);
    box(0xb5894d, x, 3.2, z + d / 2 + .12, w * .7, .8, .22);
    for (let dx = -w / 2 + 1.2; dx < w / 2; dx += 2.2) {
      box(0x283f46, x + dx, 2, z + d / 2 + .05, 1.4, 1.1, .08);
      box(0x9b744d, x + dx, 2, z + d / 2 + .13, .16, 1.4, .1);
    }
    box(0x73736a, x + 1, 4.6, z - 1, 2.3, .8, 2);
  }
  shop('grocery', -22, -26, 13, 9, 0x907554); shop('clinic', 24, -27, 14, 10, 0x929082);
  shop('garage', -26, 23, 15, 12, 0x6b6760);
  box(0xbbb29a, 24, 3.25, -21.9, .3, .8, .08); box(0xbbb29a, 24, 3.25, -21.88, .8, .3, .08);
  function car(name, x, z, color) {
    block(name, x, z, 2.8, 5.5, 1.35, color);
    box(0x28383e, x, 1.65, z, 2.5, .65, 2.8);
    box(color, x, 2.02, z, 2.6, .15, 2.9);
    for (const dx of [-1.4, 1.4]) for (const dz of [-1.6, 1.6]) part('cylinder', 0x242a2c, x + dx, .5, z + dz, .9, .22, .9, { z: Math.PI / 2 });
    box(0xc4b087, x, .83, z + 2.77, 1.8, .23, .06);
  }
  car('bus-wreck', -15, -10, 0x84704f); car('car-red', 4, -29, 0x895644);
  car('car-grey', 15, 2, 0x687073); car('car-south', -3, 31, 0x686645);
  // Radiation basin is a visible non-walkable obstacle, edged by physical concrete.
  block('radiation-basin', 27, 22, 15, 12, .12, 0x476853);
  for (const z of [15.6, 28.4]) box(0x696d60, 27, .4, z, 16, .8, .8);
  for (const x of [19.1, 34.9]) box(0x696d60, x, .4, 22, .8, .8, 12);
  for (let i = 0; i < 6; i++) part('ring', 0x8bac50, 22 + i * 1.8, .18, 20 + i % 2 * 3, 1.8, 1.8, 1.8, { x: Math.PI / 2 }, true);
  // Small clusters match their collision footprint; sparse branch silhouettes avoid hiding actors.
  for (let i = 0; i < 14; i++) {
    const x = (i % 2 ? -1 : 1) * (35 + i % 3 * 2), z = -36 + Math.floor(i / 2) * 11;
    block(`tree-${i}`, x, z, .8, .8, 3.8, 0x514d40);
    for (const side of [-1, 1]) part('box', 0x514d40, x + side * .45, 3.2, z, .15, 1.5, .18, { z: side * -.6 });
  }
  for (let i = 0; i < 12; i++) {
    const x = -38 + i * 6.8, z = i % 2 ? 39 : -39;
    block(`rock-base-${i}`, x, z, 3.4, 3.4, .45, 0x6b6558);
    part('rock', 0x6b6558, x, 1.2, z, 3.4, 3.1, 3.4);
  }
  for (let i = 0; i < 32; i++) {
    const x = (i % 2 ? -1 : 1) * (10 + i % 4 * 1.2), z = -36 + Math.floor(i / 2) * 4.5;
    box(0x817462, x, .16, z, .6, .3, .5);
  }
  // Evacuation plaza, readable teal signal strips and supply points.
  box(0x787464, 0, .028, 13, 13, .05, 12);
  for (let x of [-5, 5]) box(0x94d1b1, x, .07, 10, .2, .05, 5, true);
  loot('废店医疗柜', 22, -18, 'medical'); loot('维修车间工具箱', -26, 14, 'tools');
  loot('撤离站食品箱', 3, 15, 'food'); loot('旧公路军用补给', -14, -19, 'supply');
  prop('crate', -13, 20); prop('crate', 14, -16); prop('barricade', -4, -17); prop('barricade', 11, 29);
  // A real partition creates a long detour until its removable center is cleared.
  block('shortcut-north', -12, 16, .8, 10, 1.7, 0x665e50);
  block('shortcut-south', -12, 31, .8, 10, 1.7, 0x665e50);
  b.data.destructibles.push({ id: 'outskirts-shortcut', name: '车间回收通道', type: 'barricade', x: -12, z: 23.5, w: .8, d: 5, hp: 75, resources: 3, unlockLootId: 'outskirts-loot-4' });
  loot('封存工程料箱', -16, 24, 'tools'); b.data.lootSites.at(-1).requiresDestroyed = 'outskirts-shortcut';
  for (const x of [14.5, 39.5]) box(0xacc167, x, .075, 22, .16, .05, 22);
  for (const z of [11, 33]) box(0xacc167, 27, .075, z, 25, .05, .16);
  for (const [x,z] of [[16,20],[-26,14]]) { box(0x536f63,x,.65,z,.9,1.3,.8); box(0x92d6bb,x,1.08,z+.41,.65,.35,.03,true); }
  b.data.mechanics = { kind: 'wasteland', eliteName: '追声疾行体', hazards: [{ id: 'radiation-edge', x: 27, z: 22, w: 25, d: 22 }],
    terminals: [{ id: 'outskirts-purifier', name: '辐射净化终端', x: 16, z: 20, cost: 3 }, { id: 'outskirts-relay', name: '撤离信标修复', x: -26, z: 14, cost: 2 }],
    boss: { name: '撤离区装甲变异体', spawn: { x: 0, z: -35 } } };
  b.data.combatAreas = [{ x: -20, z: 3 }, { x: 23, z: -10 }, { x: 0, z: -35 }];
  return b.finish();
}

function reactor() {
  const b = builder('reactor'); const { box, part, block, loot, prop } = b;
  box(0x1c3042, 0, -.3, 0, 92, .6, 92); addBoundary(b, 0x263d52, 3.4);
  // Floor plates and grid seams are instanced: hundreds of details at a few calls.
  for (let x = -39; x < 42; x += 6) for (let z = -39; z < 42; z += 6) {
    box((x + z) % 12 === 0 ? 0x30495c : 0x2a4153, x, .005, z, 5.85, .05, 5.85);
    box(0x496879, x - 2.75, .04, z - 2.75, .2, .05, .2);
  }
  for (const x of [-10, 10]) {
    box(0x102738, x, .055, 0, 1.2, .08, 82);
    box(0x55cdba, x, .11, 0, .16, .035, 82, true);
  }
  for (const z of [-8, 25]) {
    box(0x102738, 0, .06, z, 82, .08, 1.2);
    box(0x55cdba, 0, .12, z, 82, .035, .16, true);
  }
  // Central landmark: armored eight-sided reactor with concentric cyan energy rings.
  block('core-foundation', 0, -22, 9, 9, .65, 0x243949);
  part('cylinder', 0x455b69, 0, 1.8, -22, 6.4, 3, 6.4);
  part('cylinder', 0x75e6d1, 0, 4, -22, 3.8, 3.5, 3.8, {}, true);
  part('cylinder', 0x243949, 0, 6, -22, 6, .5, 6);
  for (const y of [1.5, 3.2, 5.2]) part('ring', 0x71d9d2, 0, y, -22, 8, 8, 8, { x: Math.PI / 2 }, true);
  for (const x of [-6.5, 6.5]) for (const z of [-28.5, -15.5]) {
    block(`core-pylon-${x}-${z}`, x, z, 1.3, 1.3, 3.8, 0x465d70);
    box(0x7cdfc8, x, 3, z + .67, .35, 1.2, .05, true);
  }
  // Laboratory bays use only partial walls, leaving ample passages to both sides.
  for (const sign of [-1, 1]) {
    const x = sign * 27;
    block(`lab-back-${sign}`, x, -6, 19, 1.2, 2.6, 0x334d63);
    block(`lab-side-${sign}`, sign * 36, 3, 1.2, 18, 2.6, 0x334d63);
    box(0x60d2cc, x, 2.55, -5.35, 16, .12, .1, true);
    for (let j = 0; j < 3; j++) {
      const px = sign * (20 + j * 5.5);
      block(`lab-column-${sign}-${j}`, px, -1, 2.2, 2.2, .4, 0x52687b);
      part('cylinder', 0x427876, px, 1.7, -1, 1.8, 2.8, 1.8);
      part('cylinder', 0x92e2c4, px, 2.9, -1, 1.85, .15, 1.85, {}, true);
      part('cylinder', 0x52687b, px, 3.25, -1, 2.2, .4, 2.2);
      box(0x77d2b8, px, 1.7, .13, .25, 1.7, .05, true);
    }
  }
  function console(name, x, z) {
    block(name, x, z, 4, 1.6, 1.2, 0x425b6c);
    box(0x112c36, x, 1.65, z, 3.6, .9, .25);
    box(0x74cccb, x, 1.65, z + .14, 3.2, .6, .035, true);
    for (let dx = -1.3; dx <= 1.3; dx += .5) box(0xbcce99, x + dx, 1.24, z + .5, .17, .06, .17);
  }
  console('control-west', -20, -30); console('control-east', 20, -30);
  console('arrival-terminal', 5, 16);
  for (const x of [-29, 29]) for (const z of [21, 31]) {
    block(`generator-${x}-${z}`, x, z, 6, 4, 2.2, 0x3c5565);
    for (let dx = -2; dx <= 2; dx += 1) box(0x1c3042, x + dx, 2.35, z, .4, .3, 3.4);
    box(0x64c9ca, x, 1.1, z + 2.03, 4.5, .25, .06, true);
  }
  // Yellow caution stripes frame the reactor and entrance without blocking paths.
  for (const z of [-33, -11, 5]) for (let x = -8; x <= 8; x += 1.2) part('box', 0xc1ab55, x, .08, z, .45, .035, 1, { y: -.5 });
  for (let z = -36; z < 40; z += 8) for (const x of [-41, 41]) {
    box(0x628699, x, 1.3, z, .45, 2.6, .6);
    box(0x84dcde, x, 1.4, z, .47, 1.3, .22, true);
  }
  box(0x2e5568, 0, .045, 10, 8, .08, 7);
  part('ring', 0x7adecf, 0, .12, 10, 6, 6, 6, { x: Math.PI / 2 }, true);
  loot('生物实验医疗柜', -23, 6, 'medical'); loot('能源维护工具箱', 23, 6, 'tools');
  loot('核心控制补给柜', 18, -36, 'supply'); loot('地下储备口粮', -17, 30, 'food');
  prop('crate', -13, -14); prop('crate', 14, 22); prop('barricade', 0, 28); prop('barricade', -18, -17);
  block('maintenance-north', 15, -31, .8, 9, 1.8, 0x3c5565); block('maintenance-south', 15, -16, .8, 9, 1.8, 0x3c5565);
  b.data.destructibles.push({ id: 'reactor-maintenance', name: '核心维护封板', type: 'barricade', x: 15, z: -23.5, w: .8, d: 6, hp: 90, resources: 3, unlockLootId: 'reactor-loot-4' });
  loot('核心备用电容', 19, -23, 'tools'); b.data.lootSites.at(-1).requiresDestroyed = 'reactor-maintenance';
  for(const x of [-23,23]) { box(0x476879,x,.6,6,1,1.2,.9); box(0x8ce2dc,x,1,6.47,.75,.3,.04,true); }
  b.data.mechanics = { kind: 'facility', pulsePeriod: 14, eliteName: '回声干扰机',
    hazards: [{ id: 'west-conduit', x: -10, z: 0, w: 2.2, d: 82, disabledBy: 'reactor-west-grid' }, { id: 'east-conduit', x: 10, z: 0, w: 2.2, d: 82, disabledBy: 'reactor-east-grid' },
      { id: 'cross-conduit', x: 0, z: -8, w: 82, d: 2.2, disabledBy: 'reactor-east-grid' }],
    terminals: [{ id: 'reactor-west-grid', name: '西侧电网控制台', x: -23, z: 6, cost: 3 }, { id: 'reactor-east-grid', name: '东侧电网控制台', x: 23, z: 6, cost: 3 }],
    boss: { name: '回声核心守卫', spawn: { x: 0, z: -36 } } };
  b.data.combatAreas = [{ x: -24, z: 11 }, { x: 24, z: 11 }, { x: 0, z: -36 }];
  // Story choice opens a real maintenance shortcut; smashing is an alternative.
  block('story-partition-top',-18,1,.8,9,2.5,0x40515c);
  block('story-partition-bottom',-18,15,.8,13,2.5,0x40515c);
  b.data.destructibles.push({id:'reactor-story-seal',name:'塌方维护封板',type:'barricade',x:-18,z:7,w:.8,d:3,hp:90,resources:2});
  return b.finish();
}

export function createExpansionMap(id) {
  if (id === 'outskirts') return outskirts();
  if (id === 'reactor') return reactor();
  throw new RangeError(`Unknown expansion map: ${id}`);
}
