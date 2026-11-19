// Convert existing procedural scenery to the archive renderer's geometry interface.
// Reuses high-detail 3D models from `src/models.js` via `getExistingAssetTemplates`.
import * as THREE from 'three';
import {makeBox} from './renderer.js';
import {ENEMY_TRAITS} from '../rpg-enemy-traits.js';
import {getExistingAssetTemplates,stampTemplate} from './pz-interiors.js';

const ground=3.25;
const color=hex=>new THREE.Color(hex).toArray();
export function fieldModel(scene){
 scene.updateMatrixWorld(true);const batches=new Map(),instance=new THREE.Matrix4(),matrix=new THREE.Matrix4(),normalMatrix=new THREE.Matrix3(),p=new THREE.Vector3(),n=new THREE.Vector3();let triangles=0;
 scene.traverse(mesh=>{
  if(!mesh.isMesh||!mesh.geometry?.attributes.position)return;
  const geometry=mesh.geometry,positions=geometry.attributes.position,normals=geometry.attributes.normal,indices=geometry.index,materials=Array.isArray(mesh.material)?mesh.material:[mesh.material];
  const groups=Array.isArray(mesh.material)?geometry.groups:[{start:0,count:indices?.count||positions.count,materialIndex:0}];
  for(let i=0;i<(mesh.isInstancedMesh?mesh.count:1);i++){
   if(mesh.isInstancedMesh){mesh.getMatrixAt(i,instance);matrix.multiplyMatrices(mesh.matrixWorld,instance);}else matrix.copy(mesh.matrixWorld);
   normalMatrix.getNormalMatrix(matrix);
   for(const group of groups){
    const material=materials[group.materialIndex||0];if(!material||material.visible===false)continue;
    let batch=batches.get(material.uuid);if(!batch){batch={color:material.color?.toArray()||[.4,.4,.4],pos:[],normal:[]};batches.set(material.uuid,batch);}
    for(let k=group.start;k<group.start+group.count;k++){
     const index=indices?indices.getX(k):k;p.fromBufferAttribute(positions,index).applyMatrix4(matrix);batch.pos.push(p.x,p.y+ground,p.z);
     if(normals)n.fromBufferAttribute(normals,index).applyNormalMatrix(normalMatrix);else n.set(0,1,0);batch.normal.push(n.x,n.y,n.z);
    }
    triangles+=group.count/3;
   }
  }
 });
 return{center:[0,ground,0],triangles,groups:[...batches.values()].map(b=>({color:b.color,pos:new Float32Array(b.pos),normal:new Float32Array(b.normal),idx:Uint32Array.from({length:b.pos.length/3},(_,i)=>i)}))};
}
function ring(x,z,radius,hex,width=.14){
 const pos=[],normal=[],steps=32;
 for(let i=0;i<steps;i++){
  const a=i/steps*Math.PI*2,b=(i+1)/steps*Math.PI*2;
  const v=[[a,radius-width],[b,radius-width],[b,radius],[a,radius]].map(([t,r])=>[x+Math.sin(t)*r,ground+.12,z+Math.cos(t)*r]);
  for(const k of [0,2,1,0,3,2]){pos.push(...v[k]);normal.push(0,1,0);}
 }
 return{pos:new Float32Array(pos),normal:new Float32Array(normal),idx:Uint32Array.from({length:pos.length/3},(_,i)=>i),color:color(hex)};
}
export function fieldParts(simulation,data,events=[]){
 const s=simulation.state,f=s.field||{objectives:{},warnings:[],turrets:[]},parts=[],box=(x,y,z,w,h,d,hex)=>parts.push(makeBox(x,ground+y,z,w,h,d,color(hex))),tpl=getExistingAssetTemplates();
 parts.push(ring(simulation._initial.spawn.x,simulation._initial.spawn.z,2.5,0x92c4aa));
 for(const h of data.mechanics.hazards||[]){
  if(f.objectives[h.disabledBy]||data.mechanics.kind==='wasteland'&&Object.entries(f.objectives).some(([id,done])=>done&&id.endsWith('purifier')))continue;
  box(h.x,.035,h.z,h.w,.035,h.d,f.electricActive?0x9c5245:f.electricWarning?0xa09052:data.mechanics.kind==='wasteland'?0x62764b:0x345d62);
 }
 for(const prop of simulation.destructibles)if(!prop.destroyed){
  parts.push(stampTemplate(prop.type==='crate'?tpl.crate:tpl.barricade,prop.x,ground,prop.z,0,1));
 }
 for(const site of simulation.lootSites){
  if(site.availableAt>s.time||site.requiresDestroyed&&!simulation.destructibles.some(p=>p.id===site.requiresDestroyed&&p.destroyed))continue;
  parts.push(stampTemplate(tpl.supplyCase,site.x,ground,site.z,0,1.1));
 }
 for(const terminal of data.mechanics.terminals||[])box(terminal.x,1.45,terminal.z,.6,.3,.65,f.objectives[terminal.id]?0x668374:0xb9c8a6);
 for(const event of events)if(!event.resolved){parts.push(ring(event.x,event.z,.8,0xb1a06c));box(event.x,.65,event.z,.5,1.3,.4,0x7d8780);box(event.x,1.4,event.z,.7,.18,.5,0xb1a06c);}
 const frameIdx=Math.floor((s.time||0)*8);
 for(let ei=0;ei<s.enemies.length;ei++){
  const e=s.enemies[ei];
  const scale=e.boss?1.45:e.elite?1.18:1;
  if(e.hp<=0){
   parts.push(stampTemplate(tpl.corpse,e.x,ground,e.z,ei*1.7,scale));
   continue;
  }
  const animArr=e.type==='brute'||e.boss?tpl.bruteChase:e.type==='runner'?tpl.runnerChase:tpl.walkerChase;
  const zTpl=animArr[(frameIdx+ei)%animArr.length];
  const yaw=Math.atan2((s.player?.x||0)-e.x,(s.player?.z||0)-e.z);
  parts.push(stampTemplate(zTpl,e.x,ground,e.z,yaw,scale));
  const hex=e.hitFlash>0?0xd6a991:e.boss||e.elite?ENEMY_TRAITS[e.trait]?.color||0xb59878:e.type==='brute'?0x7c7665:0x7c8970;
  box(e.x,2.5*scale,e.z,1.7*scale,.08,.12,0x49352e);const width=1.7*scale*Math.max(0,e.hp/e.maxHp);if(width>0)box(e.x-(1.7*scale-width)/2,2.5*scale,e.z,width,.09,.14,hex);
 }
 for(const w of f.warnings)parts.push(ring(w.x,w.z,w.radius,Math.sin(s.time*12)>0?0xeb9c69:0xb56a62,.22));
 for(const t of s.traps)parts.push(ring(t.x,t.z,2.4,0xa5b68a));
 for(const t of f.turrets){box(t.x,.45,t.z,.8,.9,.8,0x6b8c87);box(t.x,1.1,t.z,1,.3,.4,0x98beb0);}
 for(const drop of s.drops)box(drop.x,.25,drop.z,.24,.4,.24,drop.type==='xp'?0x9abeb4:0xc0ad7c);
 for(const effect of s.effects)if(effect.radius)parts.push(ring(effect.x,effect.z,effect.radius,effect.type==='enemyAttack'?0xb56a62:0xbccba4,.08));
 return parts;
}
