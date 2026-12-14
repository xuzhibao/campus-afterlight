import * as THREE from 'three';

const AMBER = 0xff9e2c, STEEL = 0x354345, CHARCOAL = 0x19242b, JACKAL = 0xc76323;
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

// One work suit, hung from the footpoint used by the camera, navigation and fog.
export function addEngineer(scene) {
  const foot = new THREE.Group(), suit = new THREE.Group();
  scene.add(foot);
  foot.add(suit);
  const legs = [];
  for (const side of [-1,1]) {
    const leg = new THREE.Group();
    leg.position.set(side*.16,.83,0);
    block(leg,STEEL,0,-.29,0,.25,.58,.33);
    block(leg,CHARCOAL,0,-.69,.05,.26,.25,.45);
    suit.add(leg);
    legs.push(leg);
    block(suit,JACKAL,side*.36,1.21,.005,.18,.39,.36);
    block(suit,CHARCOAL,side*.36,.95,.11,.17,.25,.27);
    block(suit,0xf7d374,side*.36,1.17,.005,.19,.07,.37);
  }
  block(suit,JACKAL,0,1.13,0,.57,.63,.41);
  block(suit,0xffd891,0,1.2,0,.58,.075,.42);
  block(suit,STEEL,0,.86,0,.58,.14,.44);
  block(suit,STEEL,0,1.22,-.29,.43,.57,.19);
  block(suit,0xd3ad65,0,1.33,-.4,.37,.06,.04);
  block(suit,CHARCOAL,0,1.59,0,.43,.34,.4);
  block(suit,0x9bd7cc,0,1.62,.215,.35,.13,.04);
  block(suit,AMBER,0,1.81,0,.53,.23,.49);
  block(suit,0xffcb62,0,1.735,.07,.57,.08,.58);
  block(suit,0xffffcd,0,1.83,0,.11,.25,.51);
  const ring = new THREE.Shape(cutSquare(1.15));
  ring.holes.push(new THREE.Path(cutSquare(1.04).reverse()));
  const select = new THREE.Mesh(new THREE.ShapeGeometry(ring),
    new THREE.MeshBasicMaterial({color:AMBER,side:THREE.DoubleSide,depthTest:false,depthWrite:false}));
  select.rotation.x = -Math.PI/2;
  foot.add(select);

  // Backlit silhouette only on pixels where the campus actually hides the suit.
  const silhouette = new THREE.MeshBasicMaterial({color:AMBER,depthWrite:false,
    depthFunc:THREE.GreaterDepth,transparent:true,opacity:.82});
  const route = new THREE.Line(new THREE.BufferGeometry(),
    new THREE.LineBasicMaterial({color:0xffdb88,depthTest:false,depthWrite:false}));
  route.frustumCulled = false;
  route.visible = false;
  scene.add(route);
  let lastPath;
  function project(a,b,t,tick) {
    const x = a.x+(b.x-a.x)*t, z = a.z+(b.z-a.z)*t;
    const changed = x!==foot.position.x || z!==foot.position.z || foot.position.y===0;
    foot.position.set(x,3.25,z);
    const target = b.path[0];
    if (target) suit.rotation.y = Math.atan2(target[0]-x,target[1]-z);
    const gait = target ? Math.sin((tick+t)*.47)*.38 : 0;
    legs[0].rotation.x = gait;
    legs[1].rotation.x = -gait;

    const path = b.path;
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
    return changed || reroute;
  }
  return {project, silhouette, select, route};
}
