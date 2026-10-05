import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Static details are merged by material inside each moving joint. +Z is forward.
function materials(colors) {
  return Object.fromEntries(Object.entries(colors).map(([name, color]) => [name,
    new THREE.MeshStandardMaterial({ color, roughness: name === 'metal' ? .48 : .92,
      metalness: name === 'metal' ? .52 : 0, flatShading: true })]));
}

class Parts {
  constructor(group, palette) { this.group = group; this.palette = palette; this.buckets = new Map(); }
  add(geometry, material, position = [0, 0, 0], rotation = [0, 0, 0]) {
    const matrix = new THREE.Matrix4().compose(new THREE.Vector3(...position),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation)), new THREE.Vector3(1, 1, 1));
    geometry.applyMatrix4(matrix);
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    if (flat !== geometry) geometry.dispose();
    // Geometry primitives have different auxiliary attributes; only lit geometry is needed.
    for (const name of Object.keys(flat.attributes)) if (!['position', 'normal'].includes(name)) flat.deleteAttribute(name);
    if (!flat.attributes.normal) flat.computeVertexNormals();
    if (!this.buckets.has(material)) this.buckets.set(material, []);
    this.buckets.get(material).push(flat);
  }
  box(w, h, d, material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    this.add(new THREE.BoxGeometry(w, h, d), material, [x, y, z], [rx, ry, rz]);
  }
  bevel(w, h, d, material, x = 0, y = 0, z = 0, bevel = .018) {
    const b = Math.min(bevel, w / 5, h / 5, d / 5);
    const shape = new THREE.Shape();
    shape.moveTo(-w / 2 + b, -h / 2 + b); shape.lineTo(w / 2 - b, -h / 2 + b);
    shape.lineTo(w / 2 - b, h / 2 - b); shape.lineTo(-w / 2 + b, h / 2 - b); shape.closePath();
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: d - 2 * b, steps: 1,
      bevelEnabled: true, bevelSegments: 1, bevelSize: b, bevelThickness: b, curveSegments: 1 });
    geometry.translate(0, 0, -d / 2 + b);
    this.add(geometry, material, [x, y, z]);
  }
  cylinder(top, bottom, h, material, position, rotation = [0, 0, 0], sides = 6) {
    this.add(new THREE.CylinderGeometry(top, bottom, h, sides), material, position, rotation);
  }
  finish() {
    const meshes = {};
    for (const [name, pieces] of this.buckets) {
      const geometry = mergeGeometries(pieces, false);
      for (const piece of pieces) piece.dispose();
      geometry.computeBoundingBox(); geometry.computeBoundingSphere();
      const mesh = new THREE.Mesh(geometry, this.palette[name]);
      mesh.name = name; mesh.castShadow = true; mesh.receiveShadow = true;
      this.group.add(mesh); meshes[name] = mesh;
    }
    return meshes;
  }
}

export function createActor({ kind = 'survivor', scale = .55 } = {}) {
  if (!['survivor', 'zombie', 'runner', 'brute'].includes(kind)) throw new RangeError(`Unknown actor kind: ${kind}`);
  if (!(scale > 0 && Number.isFinite(scale))) throw new RangeError('Actor scale must be positive');
  const alive = kind === 'survivor', wide = kind === 'brute' ? 1.32 : kind === 'runner' ? .90 : 1;
  const palette = materials({ jacket: alive ? 0xc98c48 : kind === 'runner' ? 0x9b5342 : kind === 'brute' ? 0x5c6750 : 0x748464,
    pants: alive ? 0x425757 : 0x444c41, skin: alive ? 0xd7b58d : 0x9aaa7c,
    dark: alive ? 0x353731 : 0x354131, pack: 0x617257, metal: 0xb9c1ba, wood: 0x8a6041 });
  const root = new THREE.Group(); root.name = kind; root.scale.setScalar(scale);
  const torso = new THREE.Group(); torso.name = 'torso'; torso.position.y = 1.17; root.add(torso);
  const body = new Parts(torso, palette);
  body.bevel(.46 * wide, .50, .27, 'jacket', 0, .09, 0, .036);
  body.bevel(.39 * wide, .17, .25, 'pants', 0, -.235, 0, .018);
  body.box(.40 * wide, .045, .275, 'dark', 0, -.164, 0); // belt
  body.box(.046, .038, .018, 'metal', 0, -.162, .149);
  body.cylinder(.066, .078, .12, 'skin', [0, .387, 0], [0, 0, 0], 6);
  body.bevel(.205, .275, .205, 'skin', 0, .555, .012, .028);
  // Small faceted hair cap and asymmetric fringe preserve adult proportions.
  body.bevel(.217, .064, .215, 'dark', 0, .698, .006, .015);
  body.box(.12, .045, .025, 'dark', -.042, .660, .113, 0, 0, -.12);
  body.box(.021, .115, .10, 'dark', -.102, .637, -.035);
  body.box(.021, .092, .09, 'dark', .102, .648, -.037);
  body.box(.041, .012, .012, 'dark', -.047, .581, .121, 0, 0, alive ? -.07 : -.18);
  body.box(.041, .012, .012, 'dark', .047, .581, .121, 0, 0, alive ? .07 : .18);
  body.box(.013, .014, .012, 'dark', -.046, .558, .124);
  body.box(.013, .014, .012, 'dark', .046, .558, .124);
  body.bevel(.033, .052, .038, 'skin', 0, .538, .128, .007);
  body.box(.032, .008, .009, 'dark', 0, .488, .120);
  body.bevel(.031, .064, .065, 'skin', -.112, .547, .012, .008);
  body.bevel(.031, .064, .065, 'skin', .112, .547, .012, .008);
  body.box(.018, .34, .015, 'metal', 0, .085, .144); // zip
  for (const x of [-.112, .112]) {
    body.bevel(.112, .10, .020, 'jacket', x * wide, -.030, .148, .006);
    body.box(.091, .012, .009, 'dark', x * wide, -.014, .162);
    body.box(.05, .13, .025, 'jacket', x * wide, .250, .146, 0, 0, x > 0 ? -.25 : .25);
  }
  if (alive) {
    body.bevel(.31, .40, .18, 'pack', 0, .075, -.227, .035);
    body.bevel(.255, .17, .055, 'pack', 0, -.002, -.341, .015);
    body.box(.225, .016, .014, 'dark', 0, .067, -.374);
    for (const x of [-.158, .158]) {
      body.box(.045, .39, .025, 'dark', x, .102, .155, 0, 0, x > 0 ? -.11 : .11);
      body.box(.059, .041, .013, 'metal', x, -.025, .171);
    }
    body.box(.22, .025, .015, 'dark', 0, .107, .17);
  } else {
    // Missing fabric cuffs and a loose hem make the silhouettes distinct without gore.
    body.box(.066, .11, .016, 'skin', -.15 * wide, -.099, .145, 0, 0, .25);
    body.box(.06, .08, .016, 'dark', .15 * wide, -.11, .145, 0, 0, -.22);
  }
  const chest = body.finish().jacket;
  const rig = { torso };
  for (const [side, direction] of [['left', -1], ['right', 1]]) {
    const leg = new THREE.Group(); leg.name = `${side}Leg`; leg.position.set(direction * .115 * wide, .89, 0); root.add(leg);
    const legs = new Parts(leg, palette);
    legs.bevel(.176 * wide, .395, .205, 'pants', 0, -.208, -.005, .020);
    legs.bevel(.146 * wide, .355, .175, 'pants', 0, -.596, .012, .020);
    legs.box(.15 * wide, .11, .016, 'pants', 0, -.40, .111);
    legs.bevel(.166 * wide, .125, .29, 'dark', 0, -.810, .050, .016);
    legs.box(.168 * wide, .020, .296, 'dark', 0, -.880, .050);
    legs.box(.11 * wide, .018, .07, 'pants', 0, -.747, .09);
    legs.finish(); rig[`${side}Leg`] = leg;
    const arm = new THREE.Group(); arm.name = `${side}Arm`; arm.position.set(direction * .287 * wide, 1.448, .005); root.add(arm);
    const arms = new Parts(arm, palette);
    arms.cylinder(.082 * wide, .068 * wide, .305, 'jacket', [0, -.124, 0], [0, 0, direction * -.05], 6);
    arms.cylinder(.070 * wide, .054 * wide, .225, alive ? 'jacket' : 'skin', [direction * .012, -.390, .024], [.08, 0, 0], 6);
    arms.box(.118 * wide, .041, .126, 'dark', direction * .012, -.506, .035);
    arms.bevel(.102 * wide, .114, .118, 'skin', direction * .013, -.567, .044, .018);
    if (alive && side === 'right') {
      // A shaped fire axe: ash haft, wrapped grip, collar, red head and silver edge.
      arms.cylinder(.019, .023, .85, 'wood', [.025, -.28, .178], [0, 0, -.12], 6);
      arms.cylinder(.026, .026, .23, 'dark', [.00, -.565, .178], [0, 0, -.12], 6);
      arms.box(.076, .065, .058, 'dark', .077, .107, .178);
      const shape = new THREE.Shape();
      shape.moveTo(-.050, -.050); shape.lineTo(.08, -.095); shape.lineTo(.255, -.12);
      shape.lineTo(.285, .102); shape.lineTo(.10, .076); shape.lineTo(-.050, .04); shape.closePath();
      const head = new THREE.ExtrudeGeometry(shape, { depth: .045, bevelEnabled: true,
        bevelSize: .009, bevelThickness: .007, bevelSegments: 1, steps: 1, curveSegments: 1 });
      head.translate(0, 0, -.0225); arms.add(head, 'jacket', [.086, .100, .178]);
      arms.box(.052, .218, .060, 'metal', .351, .095, .178, 0, 0, -.135);
      arms.box(.070, .045, .052, 'metal', .015, .106, .178);
    }
    arms.finish(); rig[`${side}Arm`] = arm;
  }
  root.userData.rig = rig; root.userData.chest = chest;
  root.userData.height = 1.9 * scale; root.userData.kind = kind;
  return root;
}

function dimensions(w, d) {
  if (!(Number.isFinite(w) && w > 0 && Number.isFinite(d) && d > 0)) throw new RangeError('Prop dimensions must be positive');
}

export function createCrate({ w = 1.3, d = 1.3 } = {}) {
  dimensions(w, d);
  const root = new THREE.Group(); root.name = 'wooden-crate';
  const p = new Parts(root, materials({ wood: 0x997348, light: 0xba9564, metal: 0x586458, dark: 0x514636 }));
  const h = 1.2, t = Math.min(.065, w * .10, d * .10), rail = Math.min(.115, w * .15, d * .15);
  const rows = 5, gap = .016, rowH = (h - 2 * rail - (rows - 1) * gap) / rows;
  p.box(w, rail, d, 'wood', 0, rail / 2, 0);
  for (let i = 0; i < rows; i++) {
    const y = rail + rowH / 2 + i * (rowH + gap);
    for (const z of [-1, 1]) p.box(w - 2 * rail, rowH, t, i % 2 ? 'light' : 'wood', 0, y, z * (d - t) / 2);
    for (const x of [-1, 1]) p.box(t, rowH, d - 2 * rail, i % 2 ? 'wood' : 'light', x * (w - t) / 2, y, 0);
  }
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    p.box(rail, h, rail, 'light', x * (w - rail) / 2, h / 2, z * (d - rail) / 2);
    for (const y of [.10, h - .10]) {
      p.box(rail + .006, .055, t / 2, 'metal', x * (w - rail - .006) / 2, y, z * (d - t / 2) / 2);
      p.box(t / 2, .055, rail + .006, 'metal', x * (w - t / 2) / 2, y, z * (d - rail - .006) / 2);
    }
    for (const y of [.21, .6, 1.02]) p.cylinder(.012, .012, .007, 'dark',
      [x * (w - rail) / 2, y, z * (d - .007) / 2], [Math.PI / 2, 0, 0], 6);
  }
  const columns = 6, lidW = (w - 2 * rail) / columns;
  for (let i = 0; i < columns; i++) p.box(lidW * .94, t, d - 2 * rail, i % 2 ? 'light' : 'wood',
    -w / 2 + rail + lidW * (i + .5), h - t / 2, 0);
  for (const z of [-1, 1]) p.box(w - 2 * rail, rail, rail, 'light', 0, h - rail / 2, z * (d - rail) / 2);
  // Thin bands sit inside the footprint, so rendered dimensions match collision dimensions.
  for (const x of [-w * .25, w * .25]) p.box(t, .022, d - rail * 2, 'metal', x, h - .011, 0);
  p.finish(); root.userData.dimensions = { w, h, d }; return root;
}

export function createBarricade({ w = 2.6, d = .45 } = {}) {
  dimensions(w, d);
  const root = new THREE.Group(); root.name = 'road-barricade';
  const p = new Parts(root, materials({ wood: 0x95754d, light: 0xd1a862, dark: 0x343b35, metal: 0x697369 }));
  const footW = Math.min(.40, w * .17), postW = Math.min(.115, w * .07);
  for (const direction of [-1, 1]) {
    const x = direction * (w / 2 - footW / 2);
    p.box(footW, .10, d, 'wood', x, .05, 0);
    p.box(postW, 1.12, Math.min(.10, d * .3), 'wood', x, .61, 0);
    // A-frame braces use endpoints, keeping every vertex inside the supplied depth.
    const rise = .77, run = Math.max(.01, d / 2 - .045), braceH = Math.hypot(rise, run);
    for (const z of [-1, 1]) p.box(postW * .65, braceH, .055, 'light', x, .10 + rise / 2,
      z * run / 2, z * -Math.atan2(run, rise));
  }
  for (const y of [.55, 1.01]) {
    const thickness = Math.min(.115, d * .22);
    p.bevel(w, .31, thickness, 'light', 0, y, 0, .016);
    // Parallelogram paint strips are planar geometry instead of raised boxes.
    const stripeW = Math.min(.25, w / 7), slope = .07;
    for (let x = -w / 2 + stripeW; x < w / 2 - stripeW; x += stripeW * 2.3) {
      const shape = new THREE.Shape(); shape.moveTo(-stripeW / 2 - slope, -.145);
      shape.lineTo(stripeW / 2 - slope, -.145); shape.lineTo(stripeW / 2 + slope, .145);
      shape.lineTo(-stripeW / 2 + slope, .145); shape.closePath();
      p.add(new THREE.ShapeGeometry(shape), 'dark', [x, y, thickness / 2 + .001]);
      p.add(new THREE.ShapeGeometry(shape), 'dark', [-x, y, -thickness / 2 - .001], [0, Math.PI, 0]);
    }
    for (const direction of [-1, 1]) p.cylinder(.023, .023, .008, 'metal',
      [direction * (w / 2 - footW / 2), y, thickness / 2 + .005], [Math.PI / 2, 0, 0], 6);
  }
  p.finish(); root.userData.dimensions = { w, h: 1.17, d }; return root;
}

export function createSupplyCase() {
  const root = new THREE.Group(); root.name = 'medical-supply-case';
  const p = new Parts(root, materials({ shell: 0x4e8175, dark: 0x344b43, metal: 0xa9b8ad, white: 0xe4ead4 }));
  p.bevel(1.05, .62, .75, 'shell', 0, .36, 0, .040);
  p.bevel(1.06, .13, .76, 'shell', 0, .725, 0, .025);
  p.box(1.015, .027, .713, 'dark', 0, .655, 0);
  for (const x of [-.45, .45]) for (const z of [-.31, .31]) {
    p.box(.095, .074, .095, 'dark', x, .037, z);
    p.bevel(.080, .13, .080, 'metal', x, .145, z, .01);
    p.bevel(.080, .09, .080, 'metal', x, .746, z, .01);
  }
  for (const x of [-.30, .30]) {
    p.box(.083, .17, .025, 'metal', x, .654, .390);
    p.box(.04, .06, .018, 'dark', x, .638, .410);
    p.box(.14, .032, .041, 'metal', x, .663, -.392);
  }
  // Raised carry handle, front badge, and a broad medical cross readable from overhead.
  for (const x of [-.16, .16]) p.box(.045, .085, .052, 'metal', x, .827, -.08);
  p.bevel(.365, .045, .062, 'dark', 0, .884, -.08, .01);
  p.box(.37, .014, .105, 'white', 0, .800, .115);
  p.box(.105, .014, .33, 'white', 0, .800, .115);
  p.box(.12, .24, .014, 'white', 0, .385, .382);
  p.box(.30, .09, .014, 'white', 0, .385, .382);
  p.finish(); root.userData.dimensions = { w: 1.06, h: .9065, d: .836 }; return root;
}
