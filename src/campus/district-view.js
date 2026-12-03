import * as THREE from 'three';
import { makeMarkerBadge } from './marker-badge.js';
import { tileToWorld } from '../world/grid.js';

export function mountDistrict(scene,district) {
  const group = new THREE.Group();
  group.name = '南街可探索区域';
  scene.add(group);
  const pavement = new THREE.PlaneGeometry(2,2);
  pavement.rotateX(-Math.PI / 2);
  const lanes = new THREE.InstancedMesh(pavement,new THREE.MeshStandardMaterial({color:0x7b766a,roughness:.94}),district.lanes.length);
  const matrix = new THREE.Matrix4();
  district.lanes.forEach((p,i) => {
    const {x,z} = tileToWorld(p.x,p.z);
    lanes.setMatrixAt(i,matrix.makeTranslation(x,.026,z));
  });
  lanes.receiveShadow = true;
  group.add(lanes);
  function box(x,y,z,w,h,d,color) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshStandardMaterial({color,roughness:.8}));
    m.position.set(x,y,z);m.receiveShadow=true;group.add(m);return m;
  }
  for(const [id,site] of Object.entries(district.locations)) {
    if(site.northVia){
      const c=tileToWorld(site.northVia.x,site.northVia.z);
      box(c.x+.72,.7,c.z+.70,.13,1.4,.13,0x39474c);
      const way=makeMarkerBadge('北街路口','#9bddcf',5.8,1.45);
      way.position.set(c.x+.72,2.1,c.z+.70);
      group.add(way);
    }
    const [ax,az,bx,bz]=site.footprint;
    const c=tileToWorld((ax+bx)/2,(az+bz)/2), w=2*(bx-ax+1), d=2*(bz-az+1);
    const h=id==='kiosk'?1.35:id==='timber'?1.55:2.95;
    box(c.x,.055,c.z,w,.11,d,0x6f716a);
    if(id!=='timber') box(c.x,h/2+.12,c.z,w-.6,h,d-.65,id==='kiosk'?0x777260:0x645e53);
    if(id==='timber'){
      for(let rank=0;rank<3;rank++)for(let j=0;j<5-rank;j++){
        const log=new THREE.Mesh(new THREE.CylinderGeometry(.29,.27,d*.67,10),new THREE.MeshStandardMaterial({color:j%2?0x7d563b:0x9d714c,roughness:.93}));group.add(log);
        log.rotation.x=Math.PI/2;log.receiveShadow=true;log.position.set(c.x+(j-(4-rank)/2)*.68,.4+rank*.48,c.z);
      }
    }else box(c.x,h+.17,c.z,w+.25,.18,d+.20,id==='kiosk'?0x416568:0x41464c);
    if(id!=='timber') box(c.x,h*.43,c.z-d/2+.28,id==='kiosk'?w*.73:w*.60,h*.67,.14,0x2b393c);
    if(id!=='timber') box(c.x,h*.86,c.z-d/2+.10,id==='kiosk'?w*.68:w*.39,.23,.19,site.accent);
    for (let i=0;i<(id==='kiosk'?2:4);i++) {
      const x=c.x-w*.33+i*w*.18;
      box(x,.18,c.z-d/2+.44,.37,.36,.65,0x786950);
    }
    const pt=tileToWorld(site.point.x,site.point.z);
    // Explicit silhouettes, not an ambient wash. Tiles and obstacles are unchanged.
    const signs=new THREE.Group();signs.position.set(pt.x,0,pt.z);group.add(signs);
    const ink=new THREE.MeshBasicMaterial({color:0x141d22,side:THREE.DoubleSide,toneMapped:false});
    const lit=new THREE.MeshBasicMaterial({color:site.accent,side:THREE.DoubleSide,toneMapped:false});
    const paint=(geo,mat,x,y,z,plane=false)=>{
      const m=new THREE.Mesh(geo,mat);
      m.position.set(x,y,z);
      if(plane)m.rotation.x=-Math.PI/2;
      signs.add(m);
    };
    paint(new THREE.RingGeometry(.56,1.13,32),ink,0,.082,0,true);
    paint(new THREE.RingGeometry(.65,1.01,32),lit,0,.09,0,true);
    paint(new THREE.OctahedronGeometry(.49),ink,0,1.63,0);
    paint(new THREE.OctahedronGeometry(.37),lit,0,1.70,.045);
    const label=makeMarkerBadge(site.name,'#'+site.accent.toString(16).padStart(6,'0'),8.7,2.18);
    label.position.set(0,h+3.0,0);
    signs.add(label);
    // Two guide strips around each doorway. No emitted light or gameplay visibility.
    const faceX=c.x-pt.x, faceZ=c.z-d/2-.055-pt.z;
    const width=id==='kiosk'?w*.36:w*.30;
    for (const dir of [-1,1]) {
      const x=faceX+dir*(width+.12);
      paint(new THREE.BoxGeometry(.23,h*.58,.20),ink,x,h*.47,faceZ);
      paint(new THREE.BoxGeometry(.10,h*.46,.12),lit,x,h*.48,faceZ-.10);
    }
  }
}
