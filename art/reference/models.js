import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// High-detail sculpted 3D character & prop generator.
// Preserves smooth curved normals on spheres/capsules/cylinders/extrudes and bakes per-vertex colors
// so characters can use 30+ anatomical, clothing, hair, wound, and tactical gear colors within <= 10 draw calls.
const ACTOR_PALETTES = {
  survivor: {
    jacket: 0x3b444b,       // Dark tactical charcoal-slate field jacket (PZ survivor style)
    jacketLight: 0x4d5860,  // Jacket shoulder/lapel highlight
    shirt: 0x8c969e,        // Inner grey henley shirt
    vest: 0x262c30,         // Ballistic tactical harness / web gear
    pouch: 0x544636,        // Leather/canvas ammo & utility pouches
    medPouch: 0x9e2a25,     // First-aid trauma pouch
    pants: 0x2f3b42,        // Reinforced tactical cargo trousers
    kneePad: 0x1e2226,      // Hard-shell contoured knee & elbow guards
    boot: 0x221d1a,         // Laced combat boot leather
    sole: 0x141210,         // Boot lugged rubber sole
    skin: 0xe0b894,         // Warm survivor skin tone
    skinShadow: 0xc49670,   // Sculpted jawline/neck/ear contour tone
    hair: 0xd4d9de,         // Layered silver-ash survivor hair (matching PZ reference screenshot)
    hairDark: 0x8e969e,     // Hair under-layer / root shading
    eyeWhite: 0xf4f6f2,     // Eye sclera
    pupil: 0x1a2228,        // Deep dark iris/pupil
    lips: 0xb57c6a,         // Natural lip tone
    dark: 0x222524,         // Belts, gloves, straps
    pack: 0x4a5844,         // Olive-drab military survival rucksack
    packPocket: 0x3c4837,   // Rucksack outer compartments
    bedroll: 0x8c6d46,      // Rolled canvas sleeping mat on top of pack
    metal: 0xc8d2d6,        // Polished steel axe edge, buckles, zipper
    darkMetal: 0x525a5e,    // Gunmetal collar, radio body
    brass: 0xd4ad52,        // Belt buckle & brass fittings
    wood: 0x8f623d,         // Hickory axe haft & slung baseball bat
    axeRed: 0xb82921,       // Fireman axe head crimson enamel
    blood: 0x7d1919,        // Subtle survival wear
    bone: 0xe3dec8,
  },
  npc: {
    jacket: 0xc48844,       // Warm amber-tan expedition parka for camp NPCs & AI agents
    jacketLight: 0xd9a15b,
    shirt: 0x3b4842,
    vest: 0x2c3630,
    pouch: 0x4d3f30,
    medPouch: 0x9e2a25,
    pants: 0x3b4d4c,
    kneePad: 0x222826,
    boot: 0x29221d,
    sole: 0x141210,
    skin: 0xdcb28c,
    skinShadow: 0xbd916c,
    hair: 0x2f3632,         // Tactical dark cap/helmet & dark hair
    hairDark: 0x1e2421,
    eyeWhite: 0xf0f4f2,
    pupil: 0x1c2422,
    lips: 0xab7563,
    dark: 0x252926,
    pack: 0x56664d,
    packPocket: 0x43523b,
    bedroll: 0x7d6240,
    metal: 0xc2ccc8,
    darkMetal: 0x4a524e,
    brass: 0xd4ad52,
    wood: 0x855b38,
    axeRed: 0x426b5a,
    blood: 0x7d1919,
    bone: 0xe3dec8,
  },
  zombie: {
    jacket: 0x586852,       // Tattered olive-slate campus hoodie/jacket
    jacketLight: 0x475442,  // Soiled fabric patches
    shirt: 0x6b6659,        // Torn stained undershirt
    vest: 0x3a4237,         // Shredded fabric hem/straps
    pouch: 0x423a32,
    medPouch: 0x6e1b18,
    pants: 0x3c433b,        // Ripped dark jeans/trousers
    kneePad: 0x721c18,      // Torn bloody knee wound
    boot: 0x2b2823,         // Worn scuffed shoes
    sole: 0x171614,
    skin: 0x8fa37a,         // Necrotic pale greenish-grey undead flesh
    skinShadow: 0x6c7d5b,   // Sunken cheek & rib shadow
    hair: 0x2d302a,         // Disheveled dark hair
    hairDark: 0x1e201c,
    eyeWhite: 0xd6d298,     // Jaundiced undead sclera
    pupil: 0xc92a22,        // Bloodshot infected crimson iris
    lips: 0x3b1212,         // Gaping dark bloodied mouth cavity
    dark: 0x2c3229,
    pack: 0x485242,
    packPocket: 0x394134,
    bedroll: 0x5e4c36,
    metal: 0x8f9690,
    darkMetal: 0x454a46,
    brass: 0x8a7642,
    wood: 0x6e4e32,
    axeRed: 0x7d1919,
    blood: 0x7a1714,        // Fresh & coagulated crimson bite/claw bloodstains
    bone: 0xd8d2ba,         // Exposed ribs & teeth
  },
  runner: {
    jacket: 0x8c3b30,       // Feral sprinter torn crimson-rust athletic track jacket
    jacketLight: 0xb55342,  // Track jacket shoulder stripes
    shirt: 0x4a3835,        // Shredded inner singlet
    vest: 0x631915,         // Blood-soaked chest tear
    pouch: 0x3d2b28,
    medPouch: 0x821815,
    pants: 0x33363a,        // Torn athletic track pants
    kneePad: 0x7d1919,
    boot: 0x382825,         // Bloodied running sneakers
    sole: 0x1c1817,
    skin: 0x998e78,         // Gaunt sinewy infected skin
    skinShadow: 0x736856,
    hair: 0x26211e,
    hairDark: 0x171412,
    eyeWhite: 0xe6c88a,
    pupil: 0xe0281e,        // Glowing feral predator eyes
    lips: 0x380e0e,
    dark: 0x292423,
    pack: 0x523833,
    packPocket: 0x3d2925,
    bedroll: 0x594335,
    metal: 0x9ba19c,
    darkMetal: 0x4a4e4b,
    brass: 0x8c7844,
    wood: 0x6e4e32,
    axeRed: 0x821815,
    blood: 0x871612,
    bone: 0xded8c0,
  },
  brute: {
    jacket: 0x364038,       // Hulking Riot/Security Infected armored uniform
    jacketLight: 0x48544a,  // Heavy shoulder pauldron plates
    shirt: 0x282e29,
    vest: 0x222826,         // Cracked black riot body armor chest plate
    pouch: 0x2e3330,
    medPouch: 0x781714,
    pants: 0x2d3530,        // Heavy security cargo trousers
    kneePad: 0x1a1f1d,      // Riot shin & knee armor guards
    boot: 0x1c1e1c,         // Heavy steel-toe riot boots
    sole: 0x101210,
    skin: 0x7e916c,         // Bloated toxic-green necrotic flesh
    skinShadow: 0x5c6b4e,
    hair: 0x242926,         // Cracked riot helmet shell
    hairDark: 0x181c1a,
    eyeWhite: 0xc8d484,
    pupil: 0xd4281c,
    lips: 0x330c0c,
    dark: 0x1e2420,
    pack: 0x2c332e,
    packPocket: 0x222824,
    bedroll: 0x454d46,
    metal: 0x9aa39e,
    darkMetal: 0x3f4744,
    brass: 0x7d6b3d,
    wood: 0x5c432c,
    axeRed: 0x781714,
    blood: 0x751411,
    bone: 0xd4ceb6,
  },
};

function materials(colors) {
  return Object.fromEntries(Object.entries(colors).map(([name, color]) => [name,
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: name === 'metal' ? .42 : .78,
      metalness: name === 'metal' ? .45 : .04,
      flatShading: false,
    })]));
}

function propsMaterials(colors) {
  return Object.fromEntries(Object.entries(colors).map(([name, color]) => [name,
    new THREE.MeshStandardMaterial({ color, roughness: name === 'metal' ? .48 : .92,
      metalness: name === 'metal' ? .52 : 0, flatShading: true })]));
}

class Parts {
  constructor(group, palette, colorTable = null) {
    this.group = group;
    this.palette = palette;
    this.colorTable = colorTable;
    this.buckets = new Map();
  }
  add(geometry, material, position = [0, 0, 0], rotation = [0, 0, 0], scale = [1, 1, 1], bucketOverride = null) {
    // Compute smooth vertex normals on indexed curved primitives BEFORE converting to non-indexed
    if (!geometry.attributes.normal) geometry.computeVertexNormals();
    const matrix = new THREE.Matrix4().compose(
      new THREE.Vector3(...position),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation)),
      new THREE.Vector3(...scale)
    );
    geometry.applyMatrix4(matrix);
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    if (flat !== geometry) geometry.dispose();
    for (const name of Object.keys(flat.attributes)) {
      if (!['position', 'normal'].includes(name)) flat.deleteAttribute(name);
    }
    if (!flat.attributes.normal) flat.computeVertexNormals();

    if (this.colorTable) {
      const hex = this.colorTable[material] ?? this.colorTable.jacket ?? 0x888888;
      const r = ((hex >> 16) & 255) / 255;
      const g = ((hex >> 8) & 255) / 255;
      const b = (hex & 255) / 255;
      const count = flat.attributes.position.count;
      const colors = new Float32Array(count * 3);
      const normAttr = flat.attributes.normal;
      // Bake subtle anatomical vertical gradient & curvature shading into vertex colors
      for (let i = 0; i < count; i++) {
        const ny = normAttr ? normAttr.getY(i) : 0;
        const shade = 0.96 + 0.06 * Math.max(-0.5, Math.min(1, ny));
        colors[i * 3] = Math.min(1, r * shade);
        colors[i * 3 + 1] = Math.min(1, g * shade);
        colors[i * 3 + 2] = Math.min(1, b * shade);
      }
      flat.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    }

    const bucketKey = bucketOverride || (this.colorTable ? (this.palette[material] ? material : 'jacket') : material);
    if (!this.buckets.has(bucketKey)) this.buckets.set(bucketKey, []);
    this.buckets.get(bucketKey).push(flat);
  }
  box(w, h, d, material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    this.add(new THREE.BoxGeometry(w, h, d), material, [x, y, z], [rx, ry, rz]);
  }
  bevel(w, h, d, material, x = 0, y = 0, z = 0, bevel = .018, rx = 0, ry = 0, rz = 0) {
    const b = Math.min(bevel, w / 4.2, h / 4.2, d / 4.2);
    const shape = new THREE.Shape();
    shape.moveTo(-w / 2 + b, -h / 2 + b); shape.lineTo(w / 2 - b, -h / 2 + b);
    shape.lineTo(w / 2 - b, h / 2 - b); shape.lineTo(-w / 2 + b, h / 2 - b); shape.closePath();
    const segs = this.colorTable ? 3 : 1;
    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth: Math.max(0.002, d - 2 * b),
      steps: 1,
      bevelEnabled: true,
      bevelSegments: segs,
      bevelSize: b,
      bevelThickness: b,
      curveSegments: segs * 2,
    });
    geometry.translate(0, 0, -d / 2 + b);
    geometry.computeVertexNormals();
    this.add(geometry, material, [x, y, z], [rx, ry, rz]);
  }
  cylinder(top, bottom, h, material, position, rotation = [0, 0, 0], sides = 14) {
    const segs = this.colorTable ? Math.max(12, sides) : sides;
    this.add(new THREE.CylinderGeometry(top, bottom, h, segs), material, position, rotation);
  }
  sphere(r, material, position = [0, 0, 0], scale = [1, 1, 1], rotation = [0, 0, 0], wSeg = 14, hSeg = 10) {
    this.add(new THREE.SphereGeometry(r, wSeg, hSeg), material, position, rotation, scale);
  }
  capsule(r, len, material, position = [0, 0, 0], rotation = [0, 0, 0], scale = [1, 1, 1], capSeg = 6, radSeg = 14) {
    const sy = (r + len * 0.5) / Math.max(0.001, r);
    this.add(new THREE.SphereGeometry(r, radSeg, capSeg * 2), material, position, rotation, [scale[0], scale[1] * sy, scale[2]]);
  }
  torus(r, tube, material, position = [0, 0, 0], rotation = [0, 0, 0], scale = [1, 1, 1], arc = Math.PI * 2) {
    this.add(new THREE.TorusGeometry(r, tube, 8, 16, arc), material, position, rotation, scale);
  }
  finish() {
    const meshes = {};
    for (const [name, pieces] of this.buckets) {
      const geometry = mergeGeometries(pieces, false);
      for (const piece of pieces) piece.dispose();
      geometry.computeBoundingBox(); geometry.computeBoundingSphere();
      const mat = this.palette[name] || Object.values(this.palette)[0];
      const mesh = new THREE.Mesh(geometry, mat);
      mesh.name = name; mesh.castShadow = true; mesh.receiveShadow = true;
      this.group.add(mesh); meshes[name] = mesh;
    }
    return meshes;
  }
}

export function createActor({ kind = 'survivor', scale = .55, variant = 'default' } = {}) {
  if (!['survivor', 'zombie', 'runner', 'brute'].includes(kind)) throw new RangeError(`Unknown actor kind: ${kind}`);
  if (!(scale > 0 && Number.isFinite(scale))) throw new RangeError('Actor scale must be positive');
  const alive = kind === 'survivor';
  const isBrute = kind === 'brute';
  const isRunner = kind === 'runner';
  const wide = isBrute ? 1.32 : isRunner ? .90 : 1;
  const colorTable = (kind === 'survivor' && variant === 'npc') ? ACTOR_PALETTES.npc : (ACTOR_PALETTES[kind] || ACTOR_PALETTES.survivor);
  // Bucket into at most 2 material groups on torso ('jacket', 'metal') and 1 on limbs so total draw calls <= 6 (well below 22)
  const palette = materials({
    jacket: colorTable.jacket,
    metal: colorTable.metal,
  });

  const root = new THREE.Group();
  root.name = kind;
  root.scale.setScalar(scale);

  // ==========================================================================
  // 1. TORSO, HEAD, HAIR, FACE, TACTICAL RIG & BACKPACK (torso.position.y = 1.17)
  // Top of crown must reach exactly torso.y + 0.730 = 1.900 in root space.
  // ==========================================================================
  const torso = new THREE.Group();
  torso.name = 'torso';
  torso.position.y = 1.17;
  root.add(torso);
  const body = new Parts(torso, palette, colorTable);

  // Anatomical V-tapered upper torso, chest pectorals, and tapered waist
  body.capsule(.165 * wide, .22, 'jacket', [0, .14, 0], [0, 0, 0], [1.38, 1.0, .86]);
  body.capsule(.152 * wide, .18, 'jacket', [0, -.04, -.005], [0, 0, 0], [1.26, 1.0, .82]);
  // Sculpted pectoral / chest plates & open jacket lapels
  for (const s of [-1, 1]) {
    body.sphere(.105 * wide, 'jacketLight', [s * .095 * wide, .17, .065], [1.15, 1.1, .65], [0, 0, s * -.12]);
    body.bevel(.065 * wide, .26, .028, 'jacketLight', s * .072 * wide, .16, .128, .010, 0, s * .15, s * -.14);
  }
  // Inner shirt collar V-neck
  body.cylinder(.085 * wide, .11 * wide, .26, 'shirt', [0, .17, .025], [0, 0, 0], 14);
  // Storm collar around neck
  body.torus(.092 * wide, .026, 'jacketLight', [0, .335, -.005], [Math.PI / 2 + .12, 0, .45], [1.1, 1.0, 1.0], Math.PI * 1.45);

  // Rounded anatomical pelvis & belt
  body.capsule(.148 * wide, .12, 'pants', [0, -.235, 0], [0, 0, Math.PI / 2], [1.0, 1.05, .86]);
  body.cylinder(.198 * wide, .192 * wide, .052, 'dark', [0, -.164, 0], [0, 0, 0], 16);
  body.bevel(.054, .046, .022, 'brass', 0, -.164, .148, .006, 0, 0, 0); // Brass belt buckle
  // Hip utility & trauma pouches on belt
  for (const s of [-1, 1]) {
    body.bevel(.072, .085, .052, s > 0 && alive ? 'medPouch' : 'pouch', s * .178 * wide, -.165, .065, .012, 0, s * .42, 0);
  }

  // Anatomical neck & trapezius muscles
  body.cylinder(.064, .082, .145, 'skinShadow', [0, .385, .004], [.06, 0, 0], 14);
  body.sphere(.088 * wide, 'skinShadow', [0, .34, -.01], [1.5, .55, .9]);

  // Sculpted Cranium, Face, Jawline, Cheeks, Nose, Eyes, Brows & Ears
  const headTiltZ = alive ? 0 : (kind === 'runner' ? -.11 : .08);
  const headForward = alive ? .012 : .032;
  // Smooth rounded cranium sphere + sculpted jawline capsule
  body.sphere(.118, 'skin', [0, .575, headForward], [.94, 1.08, .98], [0, 0, headTiltZ], 18, 14);
  body.capsule(.074, .075, 'skin', [0, .505, headForward + .022], [.18, 0, headTiltZ], [1.08, 1.0, .95]);
  // Chin & jawline contour
  body.sphere(.048, 'skinShadow', [0, .468, headForward + .055], [1.15, .75, .95]);
  // Sculpted 3D Ears
  for (const s of [-1, 1]) {
    body.sphere(.028, 'skinShadow', [s * .112, .552, headForward - .005], [.55, 1.25, .85], [0, s * -.25, s * .12], 10, 8);
  }
  // Nose bridge & tip
  body.capsule(.016, .038, 'skin', [0, .548, headForward + .108], [-.28, 0, 0], [.9, 1.0, 1.1]);
  body.sphere(.018, 'skinShadow', [0, .528, headForward + .118], [1.05, .85, 1.0]);

  // Eyes (Sclera + Iris/Pupil) & Sculpted Brow Ridge
  for (const s of [-1, 1]) {
    body.sphere(.021, 'eyeWhite', [s * .044, .566, headForward + .096], [1.15, .78, .65], [0, s * .18, 0], 10, 8);
    body.sphere(.012, 'pupil', [s * .044, .566, headForward + .108], [1.0, 1.0, .55], [0, 0, 0], 8, 8);
    body.capsule(.009, .034, 'hairDark', [s * .045, .590, headForward + .102], [0, s * .15, Math.PI / 2 + s * (alive ? -.08 : -.24)]);
  }

  // Mouth / Jaw expression
  if (alive) {
    body.capsule(.010, .028, 'lips', [0, .492, headForward + .098], [0, 0, Math.PI / 2], [1.0, .75, .8]);
  } else {
    // Undead gaping bloodied mouth with upper/lower teeth & chin blood
    body.bevel(.052, .034, .024, 'lips', 0, .488, headForward + .096, .006);
    body.box(.038, .008, .012, 'bone', 0, .499, headForward + .104);
    body.box(.034, .007, .012, 'bone', 0, .477, headForward + .102);
    body.sphere(.026, 'blood', [.012, .458, headForward + .088], [1.1, 1.2, .5]);
  }

  // Layered Sculpted Hair / Riot Helmet (Top reaches exactly y = 0.730 -> 1.17 + 0.730 = 1.900)
  if (alive) {
    // Smooth silver-ash survivor hair dome + swept fringe + layered side & back locks
    // Sphere center at 0.602 with radius*scaleY = 0.128 -> top at exactly 0.730!
    body.sphere(.122, 'hair', [0, .602, headForward - .008], [.98, 1.049, 1.02], [0, 0, 0], 18, 14);
    // Front swept bangs / fringe locks
    body.capsule(.028, .075, 'hair', [-.032, .645, headForward + .086], [.35, .22, 1.25], [1.0, .72, .85]);
    body.capsule(.024, .062, 'hairDark', [.045, .648, headForward + .082], [.32, -.25, -.95], [1.0, .72, .85]);
    // Side hair locks framing the temples & nape of neck
    for (const s of [-1, 1]) {
      body.capsule(.026, .11, 'hair', [s * .102, .565, headForward - .015], [.12, 0, s * -.14], [.72, 1.0, .95]);
      body.capsule(.028, .12, 'hairDark', [s * .065, .515, headForward - .088], [-.18, 0, s * .08], [.85, 1.0, .78]);
    }
    body.capsule(.042, .11, 'hair', [0, .525, headForward - .096], [-.22, 0, 0], [1.35, 1.0, .65]);
  } else if (isBrute) {
    // Cracked Riot Helmet dome reaching y = 0.730 + tactical visor strip
    body.sphere(.125, 'hair', [0, .602, headForward - .004], [1.02, 1.024, 1.04], [0, 0, 0], 16, 12);
    body.bevel(.185, .042, .055, 'darkMetal', 0, .615, headForward + .095, .008);
  } else {
    // Disheveled undead hair crown reaching y = 0.730 + messy strands
    body.sphere(.120, 'hair', [0, .605, headForward - .008], [.97, 1.041, 1.0], [0, 0, 0], 14, 12);
    body.capsule(.022, .055, 'hairDark', [-.04, .642, headForward + .082], [.3, .15, 1.1]);
  }

  // Center zipper & chest pockets
  body.box(.016, .34, .015, 'metal', 0, .085, .148, 0, 0, 0);
  for (const x of [-.108, .108]) {
    body.bevel(.098, .095, .024, 'jacketLight', x * wide, .015, .142, .006);
    body.box(.084, .014, .012, 'dark', x * wide, .048, .154);
  }

  if (alive) {
    // Sculpted Multi-Compartment Military Survival Backpack
    body.bevel(.32, .41, .185, 'pack', 0, .085, -.215, .042);
    body.bevel(.26, .18, .068, 'packPocket', 0, .005, -.328, .018);
    body.bevel(.22, .11, .048, 'packPocket', 0, .185, -.318, .015);
    // Rolled canvas sleeping mat / bedroll strapped horizontally atop the backpack
    body.cylinder(.058, .058, .35, 'bedroll', [0, .315, -.215], [0, 0, Math.PI / 2], 14);
    for (const sx of [-.11, .11]) {
      body.cylinder(.062, .062, .022, 'dark', [sx, .315, -.215], [0, 0, Math.PI / 2], 14);
    }
    // Slung secondary weapon (wooden baseball bat) strapped diagonally across backpack
    body.cylinder(.016, .028, .66, 'wood', [-.08, .14, -.335], [.12, 0, -.52], 12);
    body.cylinder(.018, .018, .16, 'dark', [.06, -.08, -.355], [.12, 0, -.52], 12);
    // Tactical shoulder harness straps, chest buckle & shoulder walkie-talkie radio
    for (const x of [-.148, .148]) {
      body.bevel(.048, .39, .028, 'vest', x, .105, .145, .007, 0, 0, x > 0 ? -.11 : .11);
      body.bevel(.056, .038, .016, 'metal', x, -.025, .162, .004);
    }
    body.bevel(.21, .028, .018, 'vest', 0, .112, .158, .005);
    // Walkie-talkie radio on left chest strap
    body.bevel(.044, .082, .028, 'darkMetal', -.138, .215, .158, .006);
    body.cylinder(.004, .003, .085, 'dark', [-.150, .285, .158], [0, 0, .08], 8);
  } else {
    // Undead trauma: torn chest fabric, crimson bloodstain patches, and 3 exposed rib bones!
    body.sphere(.095 * wide, 'blood', [.075 * wide, .135, .115], [1.1, 1.25, .38]);
    body.sphere(.072 * wide, 'blood', [-.085 * wide, -.02, .112], [1.2, .9, .35]);
    for (let r = 0; r < 3; r++) {
      body.capsule(.011, .068 * wide, 'bone', [-.075 * wide, .045 - r * .034, .136], [0, -.25, Math.PI / 2 - .15]);
    }
    // Shredded hanging jacket strips
    body.bevel(.062, .115, .018, 'skinShadow', -.145 * wide, -.105, .138, .005, 0, 0, .22);
    body.bevel(.058, .095, .018, 'vest', .145 * wide, -.112, .138, .005, 0, 0, -.20);
    if (isBrute) {
      // Heavy corrugated Riot Pauldrons on brute shoulders
      for (const s of [-1, 1]) {
        body.sphere(.135, 'vest', [s * .26 * wide, .25, 0], [1.15, .78, 1.08], [0, 0, s * -.22], 14, 10);
      }
    }
  }

  const chest = body.finish().jacket;
  const rig = { torso };

  // ==========================================================================
  // 2. ARTICULATED LEGS, KNEE PADS & COMBAT BOOTS (leg.position.y = 0.89)
  // Boot sole bottom sits at exactly y = -0.890 in leg space -> 0.89 - 0.89 = 0.000
  // ==========================================================================
  for (const [side, direction] of [['left', -1], ['right', 1]]) {
    const leg = new THREE.Group();
    leg.name = `${side}Leg`;
    leg.position.set(direction * .115 * wide, .89, 0);
    root.add(leg);
    const legs = new Parts(leg, palette, colorTable);

    // Rounded hip ball joint & muscular tapered thigh cylinder
    legs.sphere(.092 * wide, 'pants', [0, -.045, 0], [1.0, 1.0, 1.04], [0, 0, 0], 14, 10);
    legs.cylinder(.096 * wide, .078 * wide, .355, 'pants', [0, -.215, -.004], [0, 0, 0], 16);
    // Cargo thigh pocket on outer leg
    legs.bevel(.032, .135, .105, 'jacketLight', direction * .086 * wide, -.21, .005, .008);

    // Sculpted knee joint & contoured tactical knee pad (or bloody torn knee on right zombie leg)
    const tornKnee = !alive && side === 'right';
    legs.sphere(.076 * wide, tornKnee ? 'skin' : 'pants', [0, -.402, .008], [1.0, .95, 1.05], [0, 0, 0], 14, 10);
    legs.bevel(.118 * wide, .108, .042, tornKnee ? 'blood' : 'kneePad', 0, -.402, .078, .014);

    // Tapered anatomical calf/shin cylinder (zombie left shin exposed/bandaged)
    const calfMat = (!alive && side === 'left') ? 'skinShadow' : 'pants';
    legs.cylinder(.078 * wide, .060 * wide, .335, calfMat, [0, -.582, .008], [0, 0, 0], 16);
    // Boot ankle cuff & blousing band
    legs.cylinder(.068 * wide, .072 * wide, .085, 'boot', [0, -.755, .012], [0, 0, 0], 14);

    // Contoured Laced Combat Boot (foot arch + rounded toe box + flat lugged sole at exactly y = -0.890)
    legs.bevel(.152 * wide, .105, .265, 'boot', 0, -.822, .046, .024);
    legs.sphere(.074 * wide, 'boot', [0, -.832, .132], [1.02, .68, 1.22], [0, 0, 0], 14, 10);
    // Flat sole bottom from y = -0.866 to -0.890 (min.y == -0.890 -> root min.y == 0.000)
    legs.box(.158 * wide, .024, .282, 'sole', 0, -.878, .048);

    legs.finish();
    rig[`${side}Leg`] = leg;

    // ========================================================================
    // 3. ARTICULATED ARMS, HANDS, FINGERS & FIREMAN AXE (arm.position.y = 1.448)
    // ========================================================================
    const arm = new THREE.Group();
    arm.name = `${side}Arm`;
    arm.position.set(direction * .287 * wide, 1.448, .005);
    root.add(arm);
    const arms = new Parts(arm, palette, colorTable);

    // Sculpted deltoid shoulder cap & upper bicep cylinder
    arms.sphere(.086 * wide, 'jacket', [0, -.015, 0], [1.05, 1.08, 1.0], [0, 0, 0], 14, 10);
    arms.cylinder(.080 * wide, .066 * wide, .285, 'jacket', [0, -.145, 0], [0, 0, direction * -.05], 16);
    // Elbow joint & elbow pad
    arms.sphere(.064 * wide, alive ? 'kneePad' : 'jacketLight', [direction * .008, -.288, -.005], [1.0, 1.0, 1.05], [0, 0, 0], 12, 10);

    // Forearm (tapered 16-segment cylinder) + wrist cuff
    const forearmMat = alive ? 'jacket' : (side === 'left' ? 'skin' : 'skinShadow');
    arms.cylinder(.066 * wide, .050 * wide, .235, forearmMat, [direction * .012, -.398, .024], [.10, 0, 0], 16);
    if (!alive && side === 'left') {
      // Crimson bite wound & tattered bandage on zombie forearm
      arms.cylinder(.058 * wide, .054 * wide, .065, 'blood', [direction * .012, -.385, .022], [.10, 0, 0], 14);
    }
    arms.cylinder(.056 * wide, .054 * wide, .042, alive ? 'dark' : 'blood', [direction * .012, -.508, .036], [.10, 0, 0], 14);

    // Sculpted Hand Palm, Thumb & 4 Articulated Fingers
    arms.sphere(.052 * wide, alive ? 'dark' : 'skin', [direction * .013, -.552, .045], [.92, 1.12, .78], [0, 0, 0], 12, 10);
    // Thumb
    arms.capsule(.013 * wide, .032, 'skin', [direction * -.028, -.555, .068], [.45, 0, direction * .35]);
    // 4 Fingers (curled around weapon grip for survivor, outstretched clawing fingers for zombies)
    for (let f = -1.5; f <= 1.5; f += 1) {
      const fx = direction * .013 + f * .018 * wide;
      if (alive) {
        arms.capsule(.011 * wide, .034, 'skin', [fx, -.592, .056], [.55, 0, 0]);
      } else {
        arms.capsule(.010 * wide, .044, 'skinShadow', [fx, -.598, .062], [-.35, 0, f * .08]);
        arms.sphere(.009 * wide, 'blood', [fx, -.622, .074]);
      }
    }

    // High-Detail Fireman's Breaching Axe in Survivor's Right Hand
    if (alive && side === 'right') {
      // Contoured Hickory Axe Handle + Ribbed Leather Grip Tape + Steel Socket Collar
      arms.cylinder(.018, .023, .86, 'wood', [.025, -.28, .178], [0, 0, -.12], 14);
      arms.cylinder(.025, .025, .24, 'dark', [.00, -.565, .178], [0, 0, -.12], 14);
      arms.bevel(.078, .068, .058, 'darkMetal', .077, .107, .178, .010);

      // Sculpted Crimson Bearded Fire Axe Blade
      const shape = new THREE.Shape();
      shape.moveTo(-.050, -.050);
      shape.lineTo(.08, -.095);
      shape.lineTo(.255, -.125);
      shape.lineTo(.288, .105);
      shape.lineTo(.10, .078);
      shape.lineTo(-.050, .042);
      shape.closePath();
      const head = new THREE.ExtrudeGeometry(shape, {
        depth: .044,
        bevelEnabled: true,
        bevelSize: .010,
        bevelThickness: .008,
        bevelSegments: 3,
        steps: 1,
        curveSegments: 8,
      });
      head.translate(0, 0, -.022);
      head.computeVertexNormals();
      arms.add(head, 'axeRed', [.086, .100, .178]);

      // Gleaming Silver Honed Cutting Edge & Rear Breaching Pick Spike
      arms.bevel(.054, .225, .024, 'metal', .352, .095, .178, .006, 0, 0, -.135);
      arms.cylinder(.006, .024, .11, 'metal', [-.035, .102, .178], [0, 0, Math.PI / 2 + .12], 12);
    }

    arms.finish();
    rig[`${side}Arm`] = arm;
  }

  root.userData.rig = rig;
  root.userData.chest = chest;
  root.userData.height = 1.9 * scale;
  root.userData.kind = kind;
  return root;
}

function dimensions(w, d) {
  if (!(Number.isFinite(w) && w > 0 && Number.isFinite(d) && d > 0)) throw new RangeError('Prop dimensions must be positive');
}

export function createCrate({ w = 1.3, d = 1.3 } = {}) {
  dimensions(w, d);
  const root = new THREE.Group(); root.name = 'wooden-crate';
  const p = new Parts(root, propsMaterials({ wood: 0x997348, light: 0xba9564, metal: 0x586458, dark: 0x514636 }));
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
  for (const x of [-w * .25, w * .25]) p.box(t, .022, d - rail * 2, 'metal', x, h - .011, 0);
  p.finish(); root.userData.dimensions = { w, h, d }; return root;
}

export function createBarricade({ w = 2.6, d = .45 } = {}) {
  dimensions(w, d);
  const root = new THREE.Group(); root.name = 'road-barricade';
  const p = new Parts(root, propsMaterials({ wood: 0x95754d, light: 0xd1a862, dark: 0x343b35, metal: 0x697369 }));
  const footW = Math.min(.40, w * .17), postW = Math.min(.115, w * .07);
  for (const direction of [-1, 1]) {
    const x = direction * (w / 2 - footW / 2);
    p.box(footW, .10, d, 'wood', x, .05, 0);
    p.box(postW, 1.12, Math.min(.10, d * .3), 'wood', x, .61, 0);
    const rise = .77, run = Math.max(.01, d / 2 - .045), braceH = Math.hypot(rise, run);
    for (const z of [-1, 1]) p.box(postW * .65, braceH, .055, 'light', x, .10 + rise / 2,
      z * run / 2, z * -Math.atan2(run, rise));
  }
  for (const y of [.55, 1.01]) {
    const thickness = Math.min(.115, d * .22);
    p.bevel(w, .31, thickness, 'light', 0, y, 0, .016);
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
  const p = new Parts(root, propsMaterials({ shell: 0x4e8175, dark: 0x344b43, metal: 0xa9b8ad, white: 0xe4ead4 }));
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
  for (const x of [-.16, .16]) p.box(.045, .085, .052, 'metal', x, .827, -.08);
  p.bevel(.365, .045, .062, 'dark', 0, .884, -.08, .01);
  p.box(.37, .014, .105, 'white', 0, .800, .115);
  p.box(.105, .014, .33, 'white', 0, .800, .115);
  p.box(.12, .24, .014, 'white', 0, .385, .382);
  p.box(.30, .09, .014, 'white', 0, .385, .382);
  p.finish(); root.userData.dimensions = { w: 1.06, h: .9065, d: .836 }; return root;
}
