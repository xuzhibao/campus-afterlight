import * as THREE from 'three';

const iron=0x1b272c, steel=0x41565b, enamel=0x46756c, timber=0xa56943;
const brass=0xd4b475, chalk=0xffe8a6, ink=0x10191d;
const skipRay=()=>{};

// Reusable campus trestles. The square survey is axis-aligned even if the
// final assembly rotates. Horizontal dimensions are fractions of its actual
// footprint; the height of each course is in metres.
function scaffold(footprint) {
  const pieces=[], courses=[], caps=[];
  const plank=(color,x,y,z,w,h,d)=>pieces.push({color,x,y,z,w,h,d});
  const cap=(x,y,z)=>{
    caps.push(pieces.length);
    plank(chalk,x,y,z,.14,.105,.14);
  };
  // Anchor shoes and a pair of chalk-striped, reclaimed floor joists.
  for(const s of [-1,1]) {
    plank(iron,s*.396,.085,0,.12,.17,.87);
    plank(timber,0,.215,s*.292,.88,.12,.14);
    for(const end of [-1,1]) {
      const x=end*.397,z=s*.397;
      plank(ink,x,.07,z,.18,.14,.18);
      plank(steel,x,.225,z,.12,.17,.12);
      cap(x,.36,z);
      plank(iron,end*.19,.293,s*.292,.28,.04,.14);
      plank(chalk,end*.19,.331,s*.292,.145,.04,.14);
    }
  }
  courses.push(pieces.length);

  // Retained gaps between the planks show the shadow underneath.
  for(let i=-1;i<=1;i++) plank(i===0?enamel:timber,i*.19,.407,0,.174,.11,.736);
  for(const s of [-1,1]) {
    plank(iron,0,.49,s*.222,.57,.062,.065);
    for(const end of [-1,1]) {
      const x=end*.397,z=s*.397;
      plank(iron,x,.61,z,.088,.395,.088);
      cap(x,.86,z);
      plank(brass,end*.228,.53,s*.222,.058,.031,.05);
    }
  }
  courses.push(pieces.length);

  // A slatted tool case and opposing handrails read from all four obliques.
  plank(steel,0,.636,0,.43,.348,.34);
  plank(enamel,0,.847,0,.45,.086,.372);
  for(const s of [-1,1]) {
    plank(brass,s*.13,.92,0,.045,.065,.37);
    plank(steel,s*.397,.71,0,.09,.12,.77);
    plank(iron,s*.397,1.285,0,.116,.145,.8);
    plank(chalk,s*.397,1.371,0,.104,.036,.5);
    for(const end of [-1,1]) {
      const x=end*.397,z=s*.397;
      plank(steel,x,1.137,z,.088,.45,.088);
      cap(x,1.413,z);
    }
  }
  courses.push(pieces.length);

  // Open portal with a hoist collar, never the active unit's powered head.
  for(const s of [-1,1]) {
    plank(iron,0,1.322,s*.397,.714,.127,.094);
    plank(timber,0,1.545,s*.397,.935,.16,.123);
    for(const end of [-1,1]) {
      plank(ink,end*.265,1.644,s*.397,.234,.046,.123);
      cap(end*.265,1.713,s*.397);
    }
  }
  plank(iron,0,1.699,0,.14,.15,.929);
  plank(brass,0,1.795,0,.09,.05,.886);
  plank(steel,0,1.825,0,.218,.155,.21);
  plank(chalk,0,1.923,0,.158,.046,.146);
  courses.push(pieces.length);

  const mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(),
    new THREE.MeshStandardMaterial({roughness:.84,flatShading:true}),pieces.length);
  const transform=new THREE.Object3D(), paint=new THREE.Color();
  for(const [i,p] of pieces.entries()) {
    transform.position.set(p.x,p.y,p.z);
    transform.scale.set(p.w,p.h,p.d);
    transform.updateMatrix();
    mesh.setMatrixAt(i,transform.matrix);
    mesh.setColorAt(i,paint.setHex(p.color));
  }
  mesh.position.y=-.25;
  mesh.scale.set(footprint,1,footprint);
  mesh.userData={courses,caps};
  // Cache the *whole* rig for culling before narrowing to a partial draw.
  mesh.computeBoundingSphere();
  return mesh;
}

export function createWorksite(site,footprint,sun,remembered=false) {
  const group=new THREE.Group();
  group.position.set(site.x,3.25,site.z);
  const [sx,sy,sz]=sun;
  const shade=new THREE.Mesh(new THREE.PlaneGeometry(.81*footprint,.81*footprint),
    new THREE.MeshBasicMaterial({color:0x0b1519,transparent:true,opacity:.36,depthWrite:false}));
  shade.rotation.x=-Math.PI/2;
  shade.position.set(-.08*footprint*sx/sy,-.215,-.08*footprint*sz/sy);
  shade.raycast=skipRay;
  group.add(scaffold(footprint),shade);
  updateWorksite(group,site,remembered);
  return group;
}

// Same mesh for pauses, stalled supply, fog and re-acquisition. The caller
// supplies only the seat's observation and retires the rig when the ID closes.
export function updateWorksite(group,site,remembered=false) {
  const [frame,shade]=group.children;
  const {courses,caps}=frame.userData;
  const {progress,stalled}=site.construction;
  const count=courses[Math.min(courses.length-1,Math.floor(progress*courses.length))];
  const tint=remembered ? 0x697471 : 0xffffff;
  const signal=remembered || !stalled ? chalk : stalled==='NO_LINK' ? 0xd4483b : brass;
  if(frame.count===count && frame.userData.signal===signal && frame.material.color.getHex()===tint) return false;
  frame.count=count;
  frame.boundingBox=null;
  if(frame.userData.signal!==signal) {
    const paint=new THREE.Color(signal);
    for(const i of caps) frame.setColorAt(i,paint);
    frame.instanceColor.needsUpdate=true;
    frame.userData.signal=signal;
  }
  frame.material.color.setHex(tint);
  frame.raycast=remembered ? skipRay : THREE.InstancedMesh.prototype.raycast;
  shade.material.opacity=remembered ? .12 : .36;
  return true;
}

export function disposeWorksite(group) {
  group.removeFromParent();
  for(const mesh of group.children) {
    if(mesh.isInstancedMesh) mesh.dispose();
    mesh.geometry.dispose();
    mesh.material.dispose();
  }
  group.clear();
}
