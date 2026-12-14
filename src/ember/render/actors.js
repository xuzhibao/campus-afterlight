import * as THREE from 'three';

const STEEL = 0x354345, CHARCOAL = 0x19242b;
const ink = id => id==='ironhearth' ? 0xff9e2c : 0x2ee6ff;
const box = new THREE.BoxGeometry();
const coats = new Map();

function block(parent,paint,x,y,z,width,height,depth) {
  if (!coats.has(paint)) coats.set(paint,new THREE.MeshStandardMaterial({color:paint,roughness:.78}));
  const mesh = new THREE.Mesh(box,coats.get(paint));
  mesh.scale.set(width,height,depth);
  mesh.position.set(x,y,z);
  parent.add(mesh);
  return mesh;
}

function cutSquare(radius) {
  const inset = radius*.68;
  return [[-radius,-inset],[-inset,-radius],[inset,-radius],[radius,-inset],
    [radius,inset],[inset,radius],[-inset,radius],[-radius,inset]].map(p => new THREE.Vector2(...p));
}

// Each rig pivots on the exact footpoint used by navigation and visibility.
export function addUnit(scene, marks, unit) {
  const cyan = unit.factionId==='freeband';
  const trim = ink(unit.factionId), paint = cyan ? 0x30768b : 0xc76323;
  const foot = new THREE.Group(), suit = new THREE.Group();
  scene.add(foot);
  foot.add(suit);
  const legs = [];
  let parcel;
  for (const side of [-1,1]) {
    const leg = new THREE.Group();
    leg.position.set(side*.16,.83,0);
    block(leg,STEEL,0,-.29,0,.25,.58,.33);
    block(leg,CHARCOAL,0,-.69,.05,.26,.25,.45);
    suit.add(leg);
    legs.push(leg);
    block(suit,paint,side*.36,1.21,.005,.18,.39,.36);
    block(suit,CHARCOAL,side*.36,.95,.11,.17,.25,.27);
    block(suit,0xf7d374,side*.36,1.17,.005,.19,.07,.37);
  }
  block(suit,paint,0,1.13,0,.57,.63,.41);
  block(suit,0xffd891,0,1.2,0,.58,.075,.42);
  block(suit,STEEL,0,.86,0,.58,.14,.44);
  block(suit,STEEL,0,1.22,-.29,.43,.57,.19);
  block(suit,0xd3ad65,0,1.33,-.4,.37,.06,.04);
  block(suit,CHARCOAL,0,1.59,0,.43,.34,.4);
  block(suit,0x9bd7cc,0,1.62,.215,.35,.13,.04);
  block(suit,trim,0,1.81,0,.53,.23,.49);
  block(suit,0xffcb62,0,1.735,.07,.57,.08,.58);
  block(suit,0xffffcd,0,1.83,0,.11,.25,.51);
  if (unit.kind==='hero') {
    suit.scale.setScalar(1.19);
    for (const side of [-1,1]) block(suit,trim,.41*side,1.42,0,.24,.2,.57);
    block(suit,STEEL,0,1.47,-.32,.19,.91,.2);
    block(suit,trim,0,1.98,-.32,.12,.12,.13);
  } else if (unit.kind==='logistics') {
    block(suit,0x957653,0,1.18,-.45,.87,.72,.43);
    for (const side of [-1,1]) block(suit,0xf1e5bd,side*.23,1.18,-.45,.085,.74,.46);
    if (unit.transport) {
      parcel = new THREE.Group();
      parcel.name = 'sealed-cache';
      parcel.position.set(0,1.29,-.87);
      parcel.visible = Boolean(unit.transport.cargo);
      suit.add(parcel);
      block(parcel,0xd3ad65,0,0,0,1.02,.68,.44);
      for (const side of [-1,1]) block(parcel,CHARCOAL,side*.31,0,0,.09,.72,.48);
      block(parcel,trim,0,.02,-.23,.29,.19,.04);
    }
  } else if (unit.kind==='vanguard') {
    block(suit,STEEL,0,1.3,.16,.64,.45,.23);
    block(suit,CHARCOAL,-.4,1.07,.36,.6,.92,.12);
    block(suit,trim,-.4,1.3,.44,.47,.1,.04);
  }
  const select = new THREE.Group();
  marks.add(select);
  const rim = new THREE.MeshBasicMaterial({color:trim,side:THREE.DoubleSide,depthTest:false,depthWrite:false});
  for (const radius of unit.kind==='hero' ? [1.26,1.52] : [1.1]) {
    const ring = new THREE.Shape(cutSquare(radius));
    ring.holes.push(new THREE.Path(cutSquare(radius-.1).reverse()));
    const edge = new THREE.Mesh(new THREE.ShapeGeometry(ring),rim);
    edge.rotation.x = -Math.PI/2;
    select.add(edge);
  }
  select.rotation.y = cyan ? Math.PI/4 : 0;
  const route = new THREE.Line(new THREE.BufferGeometry(),
    new THREE.LineBasicMaterial({color:0xffdb88,depthTest:false,depthWrite:false}));
  route.frustumCulled = false;
  route.visible = false;
  marks.add(route);
  let lastPath;
  function project(a,b,t,tick,selected,direct) {
    const x = a.x+(b.x-a.x)*t, z = a.z+(b.z-a.z)*t;
    const show = selected || b.kind==='hero';
    const walking = x!==foot.position.x || z!==foot.position.z;
    const loaded = Boolean(b.transport?.cargo);
    const changed = walking || foot.position.y===0 || show!==select.visible || (parcel && parcel.visible!==loaded);
    if (parcel) parcel.visible = loaded;
    select.visible = show;
    foot.position.set(x,3.25,z);
    select.position.copy(foot.position);
    const path = selected && !direct ? b.path ?? [] : [];
    const target = direct && b.aimPos ? [b.aimPos.x,b.aimPos.z] : b.path?.[0];
    const angle = suit.rotation.y;
    if (target) suit.rotation.y = Math.atan2(target[0]-x,target[1]-z);
    const gait = walking ? Math.sin((tick+t)*.47)*.38 : 0;
    legs[0].rotation.x = gait;
    legs[1].rotation.x = -gait;

    const reroute = !lastPath || path.length!==lastPath.length ||
      path.some(([x,z],i) => x!==lastPath[i][0] || z!==lastPath[i][1]);
    if (reroute) {
      lastPath = path;
      route.visible = !!target;
      route.geometry.dispose();
      route.geometry = new THREE.BufferGeometry().setFromPoints(
        [[x,z],...path].map(([x,z]) => new THREE.Vector3(x,3.24,z)));
    } else if (target && changed) {
      const points = route.geometry.getAttribute('position');
      points.setXYZ(0,x,3.24,z);
      points.needsUpdate = true;
    }
    return changed || reroute || angle!==suit.rotation.y;
  }
  function remove() {
    scene.remove(foot);
    marks.remove(route,select);
    for (const edge of select.children) edge.geometry.dispose();
    rim.dispose();
    route.geometry.dispose();
    route.material.dispose();
  }
  return {project,remove};
}

export function addStructure(scene, node) {
  const base = new THREE.Group();
  const tint = ink(node.factionId);
  const trim = new THREE.MeshBasicMaterial({color:tint});
  const light = new THREE.Mesh(box,trim);
  base.add(light);
  base.position.set(node.x,3.16,node.z);
  base.rotation.y = node.rotation ?? 0;
  scene.add(base);
  if (node.kind==='substation') {
    block(base,CHARCOAL,0,.18,0,1.9,.36,1.84);
    block(base,STEEL,0,.96,0,1.62,1.36,1.48);
    for (const side of [-1,1]) {
      block(base,0x968a6a,side*.41,.99,.76,.72,1.04,.08);
      block(base,CHARCOAL,side*.41,1.19,.82,.52,.28,.06);
      block(base,0xcda656,side*.41,1.19,.86,.31,.07,.04);
      for (let i=-2;i<=2;i++) block(base,CHARCOAL,side*.85,1,i*.24,.12,.92,.11);
    }
    block(base,CHARCOAL,0,1.73,0,1.79,.18,1.72);
    for (let i=-2;i<=2;i++) block(base,0x897e60,i*.3,1.86,-.16,.21,.11,1.1);
    light.scale.set(1.30,.12,.12);
    light.position.set(0,1.84,.67);
  } else if (node.kind==='cover') {
    for (const side of [-1,1]) {
      block(base,CHARCOAL,side*.91,.25,0,.33,.48,1.22);
      block(base,STEEL,side*.54,.77,0,1.09,1.25,.34);
    }
    light.position.y = 1.4;
    light.scale.set(2.1,.08,.32);
  } else if (node.kind==='turret') {
    block(base,CHARCOAL,0,.28,0,1.65,.56,1.65);
    block(base,STEEL,0,1.04,0,1.27,1.08,1.27);
    block(base,0x9e9172,0,1.78,0,1.33,.53,1.18);
    for (const side of [-1,1]) {
      block(base,CHARCOAL,side*.49,2.03,0,.21,.18,.97);
      block(base,0xbaa988,side*.49,2.15,-.3,.14,.13,.21);
    }
    light.scale.set(.32,.14,.88);
    light.position.y = 2.06;
  } else {
    block(base,STEEL,0,.15,0,1.1,.3,1.1);
    block(base,CHARCOAL,0,1.12,0,.27,2,.27);
    for (const side of [-1,1]) block(base,STEEL,side*.36,1.98,0,.14,.62,.11);
    light.scale.set(.88,.14,.19);
    light.position.y = 2.09;
  }
  const ghost = new THREE.MeshBasicMaterial({color:0x394849});
  const live = new Map(base.children.map(part=>[part,part.material]));
  let faded = false;
  function project(entity,tick) {
    const memory = entity.lastSeenTick<tick;
    if (faded!==memory) {
      for (const [part,material] of live) part.material=memory ? ghost : material;
      faded=memory;
      trim.color.setHex(entity.powered ? tint : 0x4c302e);
      return true;
    }
    const next = entity.powered ? tint : 0x4c302e;
    if (trim.color.getHex()===next) return false;
    trim.color.setHex(next);
    return true;
  }
  function remove() {
    base.removeFromParent();
    trim.dispose();
    ghost.dispose();
  }
  return {base,project,remove};
}
