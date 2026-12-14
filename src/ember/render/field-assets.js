import * as THREE from 'three';

const steel=0x243238, enamel=0x486965, brass=0xbd9456, timber=0x875c45;
const ink=0x151f24, stripe=0xffda69, paper=0xe1d5b0, primer=0x984630;
const ignoreRay=()=>{};

// The survey plane is 25 cm below the input plane. Flat contact strips stay
// above the 2.5 cm floor print, but keep depth testing against the raised map.
function contactShadow(cell,sun) {
  const points=[], scale=cell/6.4;
  const [sx,sy,sz]=sun;
  function strip(x,z,w,d,h=0) {
    const u=scale*x-sx*h/sy, v=scale*z-sz*h/sy;
    const left=u-w*scale/2, right=u+w*scale/2;
    const top=v-d*scale/2, bottom=v+d*scale/2;
    points.push(left,0,top, left,0,bottom, right,0,top,
      right,0,top, left,0,bottom, right,0,bottom);
  }
  strip(0,0,4.26,1.92);
  strip(0,0,4.18,1.75,.86);
  for (const side of [-1,1]) {
    strip(0,side*1.35,4.96,.27,1.18);
    for (const end of [-1,1]) {
      strip(end*2,side*1.35,.56,1.22);
      strip(end*2,side*1.35,.32,.36,1.43);
    }
  }
  const floor=new THREE.BufferGeometry();
  floor.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  const shade=new THREE.Mesh(floor,new THREE.MeshBasicMaterial({
    color:0x0b1519,transparent:true,opacity:.38,depthWrite:false
  }));
  shade.position.y=-.215;
  shade.raycast=ignoreRay;
  return shade;
}

// Two salvaged school desks brace a pair of striped trestles. The top braces
// cross in plan so a closure is legible even without hue or a frontal view.
export function createRoadblock(block,cellSize,sun=[0,1,0]) {
  const group=new THREE.Group();
  group.position.set(block.x,3.25,block.z);
  const pieces=[];
  const part=(color,x,y,z,w,h,d,roll=0,yaw=0)=>pieces.push({color,x,y,z,w,h,d,roll,yaw});
  for (const s of [-1,1]) {
    const x=s*1.04, z=s*1.35;
    part(steel,x,.44,0,1.94,.88,1.66);
    part(timber,x,.9,0,2.04,.12,1.82);
    part(enamel,s*2.035,.49,0,.07,.65,1.5);
    part(paper,s*2.08,.64,-.36,.04,.14,.47);
    part(brass,s*2.10,.39,.27,.08,.10,.42);
    part(ink,0,1.05,z,4.96,.62,.21);
    part(timber,0,.58,z,4.48,.16,.16);
    for (const e of [-1,1]) {
      const u=e*2;
      part(steel,u,.09,z,.47,.18,1.14);
      part(enamel,u,.79,z,.27,1.38,.36);
      part(primer,u,1.5,z,.31,.12,.39);
      part(paper,u,1.6,z,.22,.1,.28);
      part(brass,u,1.05,z+s*.2,.14,.14,.07);
    }
    for (let i=-3;i<=3;i++) part(stripe,i*.59,1.05,z+s*.125,.29,.54,.05,s*.46);
    const yaw=s*.59, top=s<0 ? 1.4 : 1.54;
    part(ink,0,top,0,4.92,.13,.42,0,yaw);
    part(stripe,0,top+.077,0,4.72,.035,.32,0,yaw);
    for(const t of [-1.77,-1.25,1.25,1.77]) {
      part(ink,t*Math.cos(yaw),top+.103,-t*Math.sin(yaw),.2,.035,.33,0,yaw);
    }
  }
  part(steel,0,1.676,0,.51,.09,.51);
  part(brass,0,1.75,0,.23,.08,.23);
  const frame=new THREE.InstancedMesh(new THREE.BoxGeometry(),
    new THREE.MeshStandardMaterial({roughness:.87,flatShading:true}),pieces.length);
  const local=new THREE.Object3D(), paint=new THREE.Color();
  for (const [i,p] of pieces.entries()) {
    local.position.set(p.x,p.y,p.z);
    local.rotation.set(0,p.yaw,p.roll);
    local.scale.set(p.w,p.h,p.d);
    local.updateMatrix();
    frame.setMatrixAt(i,local.matrix);
    frame.setColorAt(i,paint.setHex(p.color));
  }
  frame.scale.set(cellSize/6.4,1,cellSize/6.4);
  frame.position.y=-.25;
  frame.userData.ink=frame.instanceColor.array.slice();
  group.add(frame,contactShadow(cellSize,sun));
  return group;
}

// Only the caller's faction snapshot controls memory. A remembered shape has
// neither a pick ray nor a live silhouette. Never darken an already faded copy.
export function setRoadblockMemory(group,dim) {
  const [frame,shade]=group.children;
  const ink=frame.userData.ink;
  frame.instanceColor.array.set(ink);
  if (dim) {
    const color=new THREE.Color();
    for (let i=0;i<frame.count;i++) {
      color.fromArray(ink,i*3);
      const luma=.2126*color.r+.7152*color.g+.0722*color.b;
      color.multiplyScalar(.07).addScalar(luma*.18);
      frame.setColorAt(i,color);
    }
  }
  frame.instanceColor.needsUpdate=true;
  frame.raycast=dim ? ignoreRay : THREE.InstancedMesh.prototype.raycast;
  shade.material.opacity=dim ? .16 : .38;
}

export function disposeRoadblock(group) {
  group.removeFromParent();
  for(const mesh of group.children) {
    if(mesh.isInstancedMesh) mesh.dispose();
    mesh.geometry.dispose();
    mesh.material.dispose();
  }
  group.clear();
}
