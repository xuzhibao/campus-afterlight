import * as THREE from 'three';
// Legacy entry fallback: GLTFLoader resolved dynamically if available
const GLTFLoader = null;
import { DEFAULT_YAW, DEFAULT_PITCH, clampPitch, cameraOffset, screenToWorld, panFromDrag, degreesYaw } from './camera-math.js';
import { createActor, createCrate, createBarricade, createSupplyCase } from './models.js';

const palette={ground:0x475b32,wood:0x9a7950,metal:0x677568,orange:0xf2b264,teal:0x9bcbbb};
export class CampusWorld {
  constructor(canvas){
    this.scene=new THREE.Scene();this.scene.background=new THREE.Color(0x35462e);
    this.scene.fog=new THREE.FogExp2(0x697653,.0023);
    this.renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.5));this.renderer.outputColorSpace=THREE.SRGBColorSpace;
    this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.22;
    this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=THREE.PCFSoftShadowMap;
    this.camera=new THREE.OrthographicCamera(-65,65,50,-50,.1,600);
    this.focus=new THREE.Vector3(0,0,-10);this.target=this.focus.clone();this.zoom=110;this.playZoom=38;
    this.yaw=DEFAULT_YAW;this.pitch=DEFAULT_PITCH;this.offset=new THREE.Vector3();this.refreshCameraOffset();
    this.detailEnabled=true;this.detailStatus='overview';this.detailPromise=null;
    this.scene.add(new THREE.HemisphereLight(0xf2eed4,0x39472e,2.1));
    const sun=new THREE.DirectionalLight(0xffddb0,2.6);this.sun=sun;sun.position.set(-65,100,45);sun.castShadow=true;
    Object.assign(sun.shadow.camera,{left:-100,right:100,top:100,bottom:-100,far:250});sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.0004;this.scene.add(sun);
    const floor=this.box(198,.3,198,palette.ground);floor.position.y=-.4;floor.receiveShadow=true;this.scene.add(floor);
    this.materials=new Map();this.enemies=new Map();this.props=new Map();this.lootMeshes=new Map();this.drops=new Map();this.trapMeshes=new Map();this.particles=[];this.labels=[];
    this.player=this.person(false);this.player.position.set(0,0,12);this.scene.add(this.player);
    // Selection marker is independent of the smaller actor so it stays easy to find.
    this.playerMarker=new THREE.Mesh(new THREE.RingGeometry(.47,.56,40),new THREE.MeshBasicMaterial({color:palette.orange,transparent:true,opacity:.8,side:THREE.DoubleSide}));this.playerMarker.rotation.x=-Math.PI/2;this.playerMarker.position.y=.08;this.scene.add(this.playerMarker);
    const beacon=new THREE.PointLight(palette.orange,4,5,2);beacon.position.set(0,2,0);this.player.add(beacon);
    this.resize();window.addEventListener('resize',()=>this.resize());
  }
  mat(color){return new THREE.MeshStandardMaterial({color,roughness:1,flatShading:true});}
  box(w,h,d,color){return new THREE.Mesh(new THREE.BoxGeometry(w,h,d),this.mat(color));}
  async load(onProgress){
    const meta=await(await fetch('/assets/campus-meta.json')).json();this.meta=meta;
    const loader=new GLTFLoader();let campus;
    if(typeof DecompressionStream!=='undefined'){
      const response=await fetch('/assets/campus.glb.gz');if(!response.ok)throw new Error('校园模型未找到');
      let buffer=await response.arrayBuffer();
      // Vite/static hosts may send Content-Encoding:gzip and the browser decodes it.
      // Only manually decode when the response still contains the gzip signature.
      const magic=new Uint8Array(buffer,0,Math.min(4,buffer.byteLength));
      if(magic[0]===0x1f&&magic[1]===0x8b)buffer=await new Response(new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
      campus=await loader.parseAsync(buffer,'/assets/');
    }else campus=await loader.loadAsync('/assets/campus.glb');
    const supplement=await loader.loadAsync('/assets/three-buildings.glb');
    this.overviewModel=campus.scene;this.supplementModel=supplement.scene;
    for(const loaded of [campus,supplement]){
      const model=loaded.scene;model.scale.setScalar(meta.recommendedTransform.scale);model.position.fromArray(meta.recommendedTransform.position);
      model.traverse(obj=>{if(obj.isMesh){obj.receiveShadow=true;obj.castShadow=loaded===supplement;if(obj.material){obj.material.roughness=1;obj.material.flatShading=true;}}});this.scene.add(model);
    }
    onProgress?.('校园地形已加载');this.decorate();this.addRegionLabels();
    return meta;
  }
  async loadDetail(){
    if(this.detailPromise)return this.detailPromise;
    this.detailStatus='loading';
    this.detailPromise=(async()=>{
      const response=await fetch('/assets/campus-detail.glb.gz');
      if(!response.ok)throw new Error(`精细模型加载失败 (${response.status})`);
      let buffer=await response.arrayBuffer();const magic=new Uint8Array(buffer,0,Math.min(2,buffer.byteLength));
      if(magic[0]===0x1f&&magic[1]===0x8b){
        if(typeof DecompressionStream==='undefined')buffer=await(await fetch('/assets/campus-detail.glb')).arrayBuffer();
        else buffer=await new Response(new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
      }
      const loaded=await new GLTFLoader().parseAsync(buffer,'/assets/');this.detailModel=loaded.scene;
      this.detailModel.scale.setScalar(this.meta.recommendedTransform.scale);this.detailModel.position.fromArray(this.meta.recommendedTransform.position);
      this.detailModel.traverse(o=>{if(o.isMesh){o.receiveShadow=true;o.material.roughness=1;o.material.flatShading=true;}});
      this.detailModel.visible=false;(this.campusScene||this.scene).add(this.detailModel);this.detailStatus='loaded';return this.detailModel;
    })().catch(error=>{this.detailStatus='unavailable';this.detailEnabled=false;console.warn(error.message);return null;});
    return this.detailPromise;
  }
  setDetailEnabled(enabled){this.detailEnabled=enabled;if(enabled&&this.zoom<60)this.loadDetail();}
  rotate(yawDelta,pitchDelta=0){this.yaw+=yawDelta;this.pitch=clampPitch(this.pitch+pitchDelta);this.refreshCameraOffset();}
  resetView(){this.yaw=DEFAULT_YAW;this.pitch=DEFAULT_PITCH;this.refreshCameraOffset();}
  refreshCameraOffset(){const{x,y,z}=cameraOffset(this.yaw,this.pitch);this.offset.set(x,y,z);}
  screenMovement(x,z){return screenToWorld(x,z,this.yaw);}
  dragPan(dx,dy){return panFromDrag(dx,dy,this.yaw,this.pitch,this.zoom/innerHeight);}
  decorate(){
    let seed=2247;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const treeGroup=new THREE.Group();
    // Satellite-inspired tree belts complement incomplete areas of the supplied model.
    const treePlaces=[];
    for(let i=0;i<310;i++){
      let x,z;
      if(i<170){x=(i%2?-1:1)*(47+rand()*12);z=-83+rand()*166;}
      else if(i<240){x=-43+rand()*80;z=-79+rand()*11;}
      else {x=-46+rand()*77;z=66+rand()*18;}
      treePlaces.push([x,z,1.4+rand()*1.9]);
    }
    const trunkGeo=new THREE.CylinderGeometry(.15,.23,1.5,5),leafGeo=new THREE.IcosahedronGeometry(1,0);
    const trunks=new THREE.InstancedMesh(trunkGeo,this.mat(0x6c6240),treePlaces.length);
    const leaves=new THREE.InstancedMesh(leafGeo,this.mat(0x617746),treePlaces.length);const matrix=new THREE.Matrix4(),q=new THREE.Quaternion();
    treePlaces.forEach(([x,z,s],i)=>{matrix.compose(new THREE.Vector3(x,.75,z),q,new THREE.Vector3(1,1,1));trunks.setMatrixAt(i,matrix);matrix.compose(new THREE.Vector3(x,1.8+s*.5,z),q,new THREE.Vector3(s,s*.85,s));leaves.setMatrixAt(i,matrix);leaves.setColorAt(i,new THREE.Color().setHSL(.23+rand()*.04,.26,.24+rand()*.13));});
    leaves.castShadow=true;leaves.receiveShadow=true;treeGroup.add(trunks,leaves);this.scene.add(treeGroup);
    // A few surviving lamps make routes readable at dusk.
    for(const [x,z]of [[0,12],[-6,-26],[15,-24],[-31,13],[7,46],[23,54]]){
      const pole=this.box(.12,2.8,.12,0x536152);pole.position.set(x,1.4,z);this.scene.add(pole);
      const bulb=this.box(.45,.2,.45,0xf2c979);bulb.material.emissive=new THREE.Color(0xeabd68);bulb.material.emissiveIntensity=.9;bulb.position.set(x,2.8,z);this.scene.add(bulb);
      const glow=new THREE.Mesh(new THREE.CircleGeometry(2.2,32),new THREE.MeshBasicMaterial({color:0xedd791,transparent:true,opacity:.11,depthWrite:false}));glow.rotation.x=-Math.PI/2;glow.position.set(x,.07,z);this.scene.add(glow);
    }
  }
  person(enemy){
    return createActor({kind:typeof enemy==='string'?enemy:enemy?'zombie':'survivor',scale:.55});
  }
  animateActor(actor,position,dt,time,playing){
    const rig=actor.userData.rig;if(!rig)return;
    const last=actor.userData.lastPosition;const speed=last&&dt>0?Math.hypot(position.x-last.x,position.z-last.z)/dt:0;
    actor.userData.lastPosition={x:position.x,z:position.z};
    const stride=playing&&speed>.25?Math.sin(time*(speed>6?12:8))*.48:0;
    const lerp=Math.min(1,dt*14);rig.leftLeg.rotation.x=THREE.MathUtils.lerp(rig.leftLeg.rotation.x,stride,lerp);rig.rightLeg.rotation.x=THREE.MathUtils.lerp(rig.rightLeg.rotation.x,-stride,lerp);
    rig.leftArm.rotation.x=THREE.MathUtils.lerp(rig.leftArm.rotation.x,-stride*.7,lerp);rig.rightArm.rotation.x=THREE.MathUtils.lerp(rig.rightArm.rotation.x,stride*.7,lerp);
    rig.torso.rotation.z=playing?Math.sin(time*2.5)*.015:0;
    if(actor.userData.attackTTL>0){actor.userData.attackTTL=Math.max(0,actor.userData.attackTTL-dt);rig.rightArm.rotation.x=-1.1*Math.sin(actor.userData.attackTTL/.3*Math.PI);}
  }
  setupProps(destructibles,lootSites){
    for(const d of destructibles){
      const g=d.type==='crate'?createCrate({w:d.w,d:d.d}):createBarricade({w:d.w,d:d.d});
      g.position.set(d.x,0,d.z);g.traverse(o=>{if(o.isMesh)o.castShadow=true;});this.scene.add(g);this.props.set(d.id,g);
    }
    for(const site of lootSites){
      const g=createSupplyCase();
      const ring=new THREE.Mesh(new THREE.RingGeometry(1.2,1.32,32),new THREE.MeshBasicMaterial({color:palette.teal,transparent:true,opacity:.55,side:THREE.DoubleSide}));ring.rotation.x=-Math.PI/2;ring.position.y=.08;g.add(ring);g.position.set(site.x,0,site.z);this.scene.add(g);this.lootMeshes.set(site.id,g);
    }
  }
  addRegionLabels(){
    const regions=[['教学区','ACADEMIC BLOCK',6,-46],['中央广场','SURVIVOR POINT',-9,-24],['运动场','SPORTS GROUND',-15,35],['活动中心','ACTIVITY CENTER',38,-8],['宿舍区','RESIDENCE BLOCK',18,70]];
    const container=document.querySelector('#world-labels');regions.forEach(([name,en,x,z])=>{const el=document.createElement('div');el.className='world-label';el.innerHTML=`${name}<small>${en}</small>`;container.appendChild(el);this.labels.push({el,pos:new THREE.Vector3(x,6,z)});});
  }
  spawnParticles(x,z,color,n=10){for(let i=0;i<n;i++){const m=this.box(.13+Math.random()*.23,.13+Math.random()*.2,.13+Math.random()*.2,color);m.position.set(x,.8,z);m.rotation.set(Math.random()*3,Math.random()*3,0);this.scene.add(m);this.particles.push({mesh:m,v:new THREE.Vector3((Math.random()-.5)*7,2+Math.random()*4,(Math.random()-.5)*7),life:.7+Math.random()*.7});}}
  event(event){
    if(event.type==='dash')this.spawnParticles(event.x,event.z,0xe7bb77,8);
    if(event.type==='trapTriggered'){
      this.spawnParticles(event.x,event.z,0x9bcbbb,16);
      const pulse=new THREE.Mesh(new THREE.RingGeometry(4.6,5,48),new THREE.MeshBasicMaterial({color:palette.teal,transparent:true,opacity:.8,side:THREE.DoubleSide,depthWrite:false}));pulse.rotation.x=-Math.PI/2;pulse.position.set(event.x,.13,event.z);this.scene.add(pulse);this.particles.push({mesh:pulse,v:new THREE.Vector3(),life:.45,arc:true});
    }
    if(event.type==='attack'||event.type==='smash')this.player.userData.attackTTL=.3;
    if(event.type==='destroy'){const g=this.props.get(event.id||event.targetId);if(g)g.visible=false;this.spawnParticles(event.x,event.z,palette.wood,16);}
    if(event.type==='kill')this.spawnParticles(event.x,event.z,0x819966,6);
    if(event.type==='attack'&&event.kind==='ranged'){
      const geometry=new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(event.x,.65,event.z),new THREE.Vector3(event.targetX,.65,event.targetZ)]);
      const trace=new THREE.Line(geometry,new THREE.LineBasicMaterial({color:0xe4cf96,transparent:true,opacity:.8}));this.scene.add(trace);this.particles.push({mesh:trace,v:new THREE.Vector3(),life:.13,arc:true});
    }else if(event.type==='smash'||event.type==='attack'){
      const arc=new THREE.Mesh(new THREE.RingGeometry(1.2,2.3,24,1,0,Math.PI*1.25),new THREE.MeshBasicMaterial({color:palette.orange,transparent:true,opacity:.65,side:THREE.DoubleSide,depthWrite:false}));arc.rotation.set(-Math.PI/2,0,Math.random()*Math.PI);arc.position.set(event.x,.35,event.z);this.scene.add(arc);this.particles.push({mesh:arc,v:new THREE.Vector3(),life:.22,arc:true});
    }
  }
  update(state,simulation,dt){
    const p=state.player;this.player.position.set(p.x,0,p.z);this.player.rotation.y=p.angle||0;
    this.playerMarker.position.set(p.x,.08,p.z);this.animateActor(this.player,p,dt,state.time,state.phase==='playing');
    this.playerMarker.material.color.setHex(state.dashTime>0?0xffffff:palette.orange);
    const ids=new Set();state.enemies.forEach(e=>{ids.add(e.id);let m=this.enemies.get(e.id);if(!m){m=this.person(e.type);this.scene.add(m);this.enemies.set(e.id,m);
      const hp=new THREE.Group();const bg=this.box(.86,.07,.015,0x263124),fill=this.box(.8,.04,.02,0xb4bc84);fill.position.z=.02;hp.add(bg,fill);hp.position.y=2.3;m.add(hp);m.userData.hp=hp;}
      m.position.set(e.x,0,e.z);m.rotation.y=Math.atan2(p.x-e.x,p.z-e.z);this.animateActor(m,e,dt,state.time+e.id,state.phase==='playing');
      m.userData.hp.quaternion.copy(m.quaternion.clone().invert().multiply(this.camera.quaternion));m.userData.hp.visible=e.hp<e.maxHp;m.userData.hp.children[1].scale.x=Math.max(0,e.hp/e.maxHp);m.userData.hp.children[1].material.color.setHex(e.slow>0?palette.teal:0xb4bc84);
    });
    for(const [id,m]of this.enemies)if(!ids.has(id)){this.disposeObject(m);this.enemies.delete(id);}
    for(const d of simulation.destructibles){const m=this.props.get(d.id);if(m)m.visible=!d.destroyed&&d.hp>0;}
    for(const l of simulation.lootSites){const m=this.lootMeshes.get(l.id);if(m){m.visible=!l.looted||(l.availableAt!==undefined&&state.time>=l.availableAt);}}
    const trapIds=new Set();for(const trap of state.traps){trapIds.add(trap.id);let m=this.trapMeshes.get(trap.id);if(!m){m=new THREE.Group();const plate=this.box(1.2,.12,1.2,0x596858);plate.position.y=.12;m.add(plate);for(let i=0;i<4;i++){const tooth=this.box(.1,.18,.9,0xbbc9a4);tooth.position.set(-.4+i*.27,.25,0);m.add(tooth);}const ring=new THREE.Mesh(new THREE.RingGeometry(2.25,2.4,32),new THREE.MeshBasicMaterial({color:palette.teal,transparent:true,opacity:.35,side:THREE.DoubleSide,depthWrite:false}));ring.rotation.x=-Math.PI/2;ring.position.y=.07;m.add(ring);this.scene.add(m);this.trapMeshes.set(trap.id,m);}m.position.set(trap.x,0,trap.z);m.children.at(-1).material.opacity=state.time<trap.armedAt?.15:.35+Math.sin(state.time*4)*.08;}
    for(const[id,m]of this.trapMeshes)if(!trapIds.has(id)){this.disposeObject(m);this.trapMeshes.delete(id);}
    const dropIds=new Set();for(const d of state.drops){dropIds.add(d.id);let m=this.drops.get(d.id);if(!m){m=new THREE.Mesh(new THREE.OctahedronGeometry(.24),new THREE.MeshBasicMaterial({color:d.type==='xp'?0xc0d89a:palette.orange}));this.drops.set(d.id,m);this.scene.add(m);}m.position.set(d.x,.5+Math.sin(state.time*3+d.x)*.1,d.z);m.rotation.y=state.time*2;}
    for(const[id,m]of this.drops)if(!dropIds.has(id)){this.scene.remove(m);m.geometry.dispose();m.material.dispose();this.drops.delete(id);}
    for(let i=this.particles.length-1;i>=0;i--){const f=this.particles[i];f.life-=dt;f.mesh.position.addScaledVector(f.v,dt);if(!f.arc){f.v.y-=dt*9;if(f.mesh.position.y<.1){f.mesh.position.y=.1;f.v.multiplyScalar(.25);}}else f.mesh.material.opacity=Math.max(0,f.life*3);if(f.life<=0){this.scene.remove(f.mesh);f.mesh.geometry.dispose();f.mesh.material.dispose();this.particles.splice(i,1);}}
    if(state.phase!=='ready'){this.target.set(p.x+(this.pan?.x||0),0,p.z+(this.pan?.z||0));this.zoom=THREE.MathUtils.lerp(this.zoom,this.playZoom,Math.min(1,dt*2));}
    this.focus.lerp(this.target,Math.min(1,dt*3));this.camera.position.copy(this.focus).add(this.offset);this.camera.lookAt(this.focus);this.updateProjection();this.camera.updateMatrixWorld();
    // Hysteresis prevents rapid detail switches while zooming near the threshold.
    if((!this.activeZone||this.activeZone==='campus')&&this.detailEnabled&&this.zoom<58&&!this.detailPromise)this.loadDetail();
    if(this.detailModel){if(!this.detailEnabled||this.zoom>68)this.detailModel.visible=false;else if(this.zoom<58)this.detailModel.visible=true;this.overviewModel.visible=!this.detailModel.visible;}
    for(const l of this.labels){const pos=l.pos.clone().project(this.camera);l.el.style.left=`${(pos.x*.5+.5)*innerWidth}px`;l.el.style.top=`${(-pos.y*.5+.5)*innerHeight}px`;l.el.style.display=(!this.activeZone||this.activeZone==='campus')&&Math.abs(pos.x)<.92&&Math.abs(pos.y)<.85?'block':'none';}
    this.sun.intensity=2.6-Math.min(300,state.time)/300*.7;this.renderer.render(this.scene,this.camera);
    const canvas=this.renderer.domElement;canvas.dataset.viewYaw=String(Math.round(degreesYaw(this.yaw)));canvas.dataset.viewPitch=String(Math.round(this.pitch*180/Math.PI));canvas.dataset.detail=this.detailModel?.visible?'detail':this.detailStatus==='loading'?'loading':'overview';canvas.dataset.actorScale='.55';canvas.dataset.runSeed=String(simulation.seed);canvas.dataset.playerX=p.x.toFixed(2);canvas.dataset.playerZ=p.z.toFixed(2);
  }
  updateProjection(){const aspect=innerWidth/innerHeight;this.camera.left=-this.zoom*aspect/2;this.camera.right=this.zoom*aspect/2;this.camera.top=this.zoom/2;this.camera.bottom=-this.zoom/2;this.camera.updateProjectionMatrix();}
  resize(){this.renderer.setSize(innerWidth,innerHeight);this.updateProjection();}
  disposeObject(obj){this.scene.remove(obj);obj.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material)o.material.dispose();});}
  reset(){this.resetView();this.playZoom=38;this.player.userData.lastPosition=null;this.player.userData.attackTTL=0;this.target.set(0,0,-20);this.zoom=110;for(const m of this.enemies.values())this.disposeObject(m);this.enemies.clear();for(const m of this.drops.values())this.disposeObject(m);this.drops.clear();for(const m of this.trapMeshes.values())this.disposeObject(m);this.trapMeshes.clear();for(const p of this.particles)this.disposeObject(p.mesh);this.particles=[];}
}
