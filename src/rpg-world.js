import {ENEMY_TRAITS} from './rpg-enemy-traits.js';
import * as THREE from 'three';
import {CampusWorld} from './world.js';
import {createExpansionMap} from './expansion-maps.js';
import {createActor} from './models.js';

export class RpgWorld extends CampusWorld{
  constructor(canvas){super(canvas);this.campusScene=this.scene;this.campusSun=this.sun;this.maps=new Map();this.activeZone='campus';this.storageActors=new Map();this.enemyLabels=new Map();this.npcs=[];this.npcLabels=[];this.hazardMeshes=new Map();this.warningMeshes=new Map();this.turretMeshes=new Map();this.terminalLabels=[];this.storyLabels=[];}
  clearDynamic(){for(const e of this.enemyLabels.values())e.remove();this.enemyLabels.clear();for(const collection of [this.enemies,this.props,this.lootMeshes,this.drops,this.trapMeshes,this.hazardMeshes,this.warningMeshes,this.turretMeshes]){for(const mesh of collection.values())this.disposeObject(mesh);collection.clear();}for(const p of this.particles)this.disposeObject(p.mesh);this.particles=[];for(const label of this.terminalLabels)label.el.remove();this.terminalLabels=[];this.terminalDestination=null;for(const label of this.storyLabels)label.el.remove();this.storyLabels=[];}
  activate(id,spawn){this.clearDynamic();this.scene.remove(this.player,this.playerMarker);if(id==='campus'){this.scene=this.campusScene;this.sun=this.campusSun;}else{if(!this.maps.has(id))this.maps.set(id,createExpansionMap(id));const map=this.maps.get(id);this.scene=map.scene;this.sun=map.sun;}this.scene.add(this.player,this.playerMarker);this.activeZone=id;this.resetView();this.playZoom=id==='campus'?38:45;this.zoom=this.playZoom;this.target.set(spawn.x,0,spawn.z);this.focus.copy(this.target);this.npcLabels.forEach(label=>label.el.style.display=id==='campus'?'':'none');return id==='campus'?null:this.maps.get(id);}
  addNPC(room,position){const actor=createActor({kind:'survivor',scale:.6});actor.position.set(position.x,0,position.z);actor.userData.roomId=room.id;this.campusScene.add(actor);const el=this.marker(room.npcs[0]?.name||room.name);el.dataset.npc=room.id;el.title=room.name;el.style.display=this.activeZone==='campus'?'':'none';const npc={room,position,actor,el};this.npcs.push(npc);this.npcLabels.push(npc);return npc;}
  marker(name){const el=document.createElement('button');el.className='npc-label';el.setAttribute('aria-label',name);const dot=document.createElement('span');dot.className='npc-dot';dot.setAttribute('aria-hidden','true');const text=document.createElement('span');text.className='npc-name';text.textContent=name;el.append(dot,text);document.getElementById('npc-labels').appendChild(el);return el;}
  addPortal(position){const group=new THREE.Group();group.position.set(position.x,0,position.z);const mat=new THREE.MeshStandardMaterial({color:0x6ccbd8,emissive:0x3d8b99,emissiveIntensity:1,roughness:.4});const hoop=new THREE.Mesh(new THREE.TorusGeometry(1.7,.14,8,36),mat);hoop.position.y=2;group.add(hoop);const base=new THREE.Mesh(new THREE.CylinderGeometry(2.4,2.6,.16,12),this.mat(0x354954));base.position.y=.1;group.add(base);for(const x of [-2.1,2.1]){const p=this.box(.35,3.8,.4,0x456572);p.position.set(x,1.9,0);group.add(p);}this.campusScene.add(group);const label=this.marker('传送终端');label.classList.add('portal-label');label.dataset.panel='journey';this.portal={group,position,label};}
  update(state,simulation,dt){
    this.lastSimulation=simulation;
    super.update(state,simulation,dt);
    this.updateField(state,simulation);
    this.updateStorageLabels(state);this.updateEnemyLabels(state);
    const nearest=this.npcs.slice().sort((a,b)=>Math.hypot(a.position.x-state.player.x,a.position.z-state.player.z)-Math.hypot(b.position.x-state.player.x,b.position.z-state.player.z))[0];
    if(this.activeZone==='campus')for(const npc of this.npcLabels){
      const projected=new THREE.Vector3(npc.position.x,2,npc.position.z).project(this.camera);
      npc.el.style.left=`${(projected.x*.5+.5)*innerWidth}px`;npc.el.style.top=`${(-projected.y*.5+.5)*innerHeight}px`;
      npc.el.style.display=Math.abs(projected.x)<.92&&Math.abs(projected.y)<.8?'flex':'none';
      npc.el.classList.toggle('nearby',npc===nearest&&Math.hypot(npc.position.x-state.player.x,npc.position.z-state.player.z)<12);
      npc.actor.rotation.y=Math.atan2(state.player.x-npc.position.x,state.player.z-npc.position.z);
    }
    if(this.portal){const p=new THREE.Vector3(this.portal.position.x,4.5,this.portal.position.z).project(this.camera),el=this.portal.label;el.style.left=((p.x*.5+.5)*innerWidth)+'px';el.style.top=((-p.y*.5+.5)*innerHeight)+'px';el.style.display=this.activeZone==='campus'&&Math.abs(p.x)<.92&&Math.abs(p.y)<.8?'flex':'none';}
    this.renderer.domElement.dataset.zone=this.activeZone;
  }
  syncStorageObjects(containers){
    for(const c of containers){if(c.zone!==this.activeZone)continue;if(c.type==='ground'&&!Object.keys(c.items).length&&!c.gear.length)continue;
      let entry=this.storageActors.get(c.id);
      if(!entry){const group=new THREE.Group(),locker=c.type==='locker',body=this.box(locker?1.1:.9,locker?1.5:.4,locker?.65:.8,locker?0x58615a:0x756b56);body.position.y=locker?.75:.2;group.add(body);if(locker){const handle=this.box(.06,.25,.04,0xa1a69e);handle.position.set(.3,.8,.35);group.add(handle);}group.userData.storageId=c.id;this.scene.add(group);const el=this.marker(c.name);el.classList.add('storage-label');el.dataset.worldContainer=c.id;entry={actor:group,el,c};this.storageActors.set(c.id,entry);}entry.c=c;
      entry.actor.position.set(c.x,0,c.z);entry.el.querySelector('.npc-name').textContent=c.name+(c.marked?' · 已标记':'');
    }
    for(const entry of this.storageActors.values()){const c=entry.c,empty=c.type==='ground'&&!Object.keys(c.items).length&&!c.gear.length;entry.actor.visible=c.zone===this.activeZone&&!empty;if(c.zone!==this.activeZone||empty)entry.el.style.display='none';}
  }
  updateStorageLabels(state){for(const entry of this.storageActors.values()){const c=entry.c;if(c.zone!==this.activeZone||!entry.actor.visible){entry.el.style.display='none';continue;}const p=new THREE.Vector3(c.x,c.type==='locker'?2:1,c.z).project(this.camera),near=Math.hypot(c.x-state.player.x,c.z-state.player.z)<9;entry.el.style.left=((p.x*.5+.5)*innerWidth)+'px';entry.el.style.top=((-p.y*.5+.5)*innerHeight)+'px';entry.el.style.display=near&&Math.abs(p.x)<.95&&Math.abs(p.y)<.9?'flex':'none';}}
  updateEnemyLabels(state){const live=state.enemies.filter(e=>e.hp>0&&(e.elite||e.boss)),nearest=live.filter(e=>Math.hypot(e.x-state.player.x,e.z-state.player.z)<18).sort((a,b)=>Math.hypot(a.x-state.player.x,a.z-state.player.z)-Math.hypot(b.x-state.player.x,b.z-state.player.z))[0];
    for(const [id,el]of this.enemyLabels){if(!live.some(e=>e.id===id)){el.remove();this.enemyLabels.delete(id);}else el.style.display='none';}
    if(!nearest||this.activeZone==='campus')return;let el=this.enemyLabels.get(nearest.id);if(!el){el=this.marker(nearest.name);el.classList.add('enemy-label');el.dataset.enemyTarget=String(nearest.id);el.title='点击检查；右键查看交互';this.enemyLabels.set(nearest.id,el);}const p=new THREE.Vector3(nearest.x,2.7,nearest.z).project(this.camera);el.style.left=((p.x*.5+.5)*innerWidth)+'px';el.style.top=((-p.y*.5+.5)*innerHeight)+'px';el.style.display=Math.abs(p.x)<.94&&Math.abs(p.y)<.88?'flex':'none';el.classList.toggle('exposed',(nearest.exposedUntil||0)>state.time);
  }
  interactionTarget(clientX,clientY){
    const rect=this.renderer.domElement.getBoundingClientRect(),ray=new THREE.Raycaster();ray.setFromCamera(new THREE.Vector2((clientX-rect.left)/rect.width*2-1,-((clientY-rect.top)/rect.height*2-1)),this.camera);
    const targets=[...this.storageActors.values()].filter(e=>e.c.zone===this.activeZone&&e.actor.visible).map(e=>({object:e.actor,type:'container',id:e.c.id,name:e.c.name}));
    if(this.activeZone==='campus')for(const n of this.npcs)targets.push({object:n.actor,type:'npc',id:n.room.id,name:n.room.npcs[0]?.name||n.room.name});
    for(const e of this.lastSimulation?.state.enemies||[]){const object=this.enemies.get(e.id);if(e.hp>0&&object)targets.push({object,type:'enemy',id:e.id,name:e.name||'敌对目标'});}
    for(const [id,object]of this.props)if(object.visible)targets.push({object,type:'destructible',id,name:'障碍物'});for(const [id,object]of this.lootMeshes)if(object.visible)targets.push({object,type:'loot',id,name:'补给点'});
    let nearest=null;for(const t of targets){const hit=ray.intersectObject(t.object,true)[0];if(hit&&(!nearest||hit.distance<nearest.distance))nearest={...t,distance:hit.distance};}
    if(nearest)return {type:nearest.type,id:nearest.id,name:nearest.name};return {type:'ground',name:'地面',point:this.groundPoint(clientX,clientY)};
  }
  setStoryEvents(events,onSelect){
    for(const label of this.storyLabels)label.el.remove();this.storyLabels=[];
    for(const event of events){const el=this.marker(event.name);el.dataset.storyEvent=event.id;el.title=event.name+' · 点击前往调查';el.addEventListener('click',()=>onSelect(event.id));this.storyLabels.push({event,el});}
  }
  updateStoryEvents(events,state){
    for(const marker of this.storyLabels){const event=events.find(e=>e.id===marker.event.id);if(!event)continue;
      const p=new THREE.Vector3(event.x,2.2,event.z).project(this.camera),distance=Math.hypot(event.x-state.player.x,event.z-state.player.z);
      marker.el.style.left=((p.x*.5+.5)*innerWidth)+'px';marker.el.style.top=((-p.y*.5+.5)*innerHeight)+'px';
      marker.el.style.display=!event.resolved&&Math.abs(p.x)<.92&&Math.abs(p.y)<.8?'flex':'none';marker.el.classList.toggle('nearby',distance<12);
    }
  }
  groundPoint(clientX,clientY){const rect=this.renderer.domElement.getBoundingClientRect(),ray=new THREE.Raycaster();ray.setFromCamera(new THREE.Vector2((clientX-rect.left)/rect.width*2-1,-((clientY-rect.top)/rect.height*2-1)),this.camera);const hit=new THREE.Vector3();return ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0),0),hit)?{x:hit.x,z:hit.z}:null;}

  event(event){
    super.event(event);
    if(event.type==='turretAttack'){
      const geometry=new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(event.x,1.1,event.z),new THREE.Vector3(event.targetX,.8,event.targetZ)]);
      const beam=new THREE.Line(geometry,new THREE.LineBasicMaterial({color:0x7ce9dc,transparent:true,opacity:.9}));this.scene.add(beam);this.particles.push({mesh:beam,v:new THREE.Vector3(),life:.18,arc:true});
    }
  }
  updateField(state,simulation){
    const f=state.field,canvas=this.renderer.domElement;
    if(!f){for(const key of ['noise','contamination','hazard','boss','objectives','depth','retreat','focus'])delete canvas.dataset[key];return;}
    const rules=this.maps.get(this.activeZone)?.data.mechanics||{};
    for(const h of rules.hazards||[]){
      let mesh=this.hazardMeshes.get(h.id);
      if(!mesh){mesh=new THREE.Mesh(new THREE.PlaneGeometry(h.w,h.d),new THREE.MeshBasicMaterial({color:0x68c9bc,transparent:true,opacity:.08,side:THREE.DoubleSide,depthWrite:false}));mesh.rotation.x=-Math.PI/2;mesh.position.set(h.x,.16,h.z);this.scene.add(mesh);this.hazardMeshes.set(h.id,mesh);}
      mesh.visible=!f.objectives[h.disabledBy]&&!(rules.kind==='wasteland'&&Object.entries(f.objectives).some(([id,done])=>done&&id.endsWith('purifier')));
      mesh.material.color.setHex(f.electricActive?0xff6655:f.electricWarning?0xffd264:rules.kind==='wasteland'?0xb4ca58:0x68c9bc);
      mesh.material.opacity=f.electricActive?.45:f.electricWarning?.2+Math.sin(state.time*9)*.1:.06;
    }
    if(!this.terminalLabels.length)for(const terminal of rules.terminals||[]){
      const el=this.marker(terminal.name);el.dataset.fieldTerminal=terminal.id;el.title=terminal.name+' · 点击前往，E修复';
      el.addEventListener('click',()=>{if(this.lastSimulation?.setDestination(terminal)){this.lastSimulation.state.auto=false;this.terminalDestination=terminal;}});
      this.terminalLabels.push({terminal,el});
    }
    for(const {terminal,el}of this.terminalLabels){const p=new THREE.Vector3(terminal.x,2.2,terminal.z).project(this.camera);el.style.left=((p.x*.5+.5)*innerWidth)+'px';el.style.top=((-p.y*.5+.5)*innerHeight)+'px';el.style.display=Math.abs(p.x)<.92&&Math.abs(p.y)<.8?'flex':'none';el.querySelector('.npc-name').textContent=terminal.name+(f.objectives[terminal.id]?' ✓':' · '+Math.max(0,terminal.cost-(simulation.stats.focus==='engineering'?1:0))+'废料');el.classList.toggle('nearby',Math.hypot(terminal.x-state.player.x,terminal.z-state.player.z)<4.5);}
    if(this.terminalDestination&&Math.hypot(this.terminalDestination.x-state.player.x,this.terminalDestination.z-state.player.z)<3){simulation.interact();this.terminalDestination=null;for(const label of this.storyLabels)label.el.remove();this.storyLabels=[];}
    const warningIds=new Set();
    for(const w of f.warnings){warningIds.add(w.enemyId);let mesh=this.warningMeshes.get(w.enemyId);if(!mesh){mesh=new THREE.Mesh(new THREE.RingGeometry(w.radius-.2,w.radius,48),new THREE.MeshBasicMaterial({color:0xff7555,transparent:true,opacity:.85,side:THREE.DoubleSide,depthWrite:false}));mesh.rotation.x=-Math.PI/2;this.scene.add(mesh);this.warningMeshes.set(w.enemyId,mesh);}mesh.position.set(w.x,.2,w.z);mesh.material.opacity=.55+Math.sin(state.time*15)*.25;}
    for(const[id,mesh]of this.warningMeshes)if(!warningIds.has(id)){this.disposeObject(mesh);this.warningMeshes.delete(id);}
    const turretIds=new Set();
    for(const t of f.turrets){turretIds.add(t.id);let mesh=this.turretMeshes.get(t.id);if(!mesh){mesh=new THREE.Group();const base=this.box(.9,.35,.9,0x426172),stem=this.box(.28,.6,.28,0x859bab),head=this.box(.9,.35,.4,0x75cbbb),barrel=this.box(.13,.13,.85,0x364958);base.position.y=.18;stem.position.y=.62;head.position.y=1;barrel.position.set(0,1,.42);mesh.add(base,stem,head,barrel);this.scene.add(mesh);this.turretMeshes.set(t.id,mesh);}mesh.position.set(t.x,0,t.z);}
    for(const[id,mesh]of this.turretMeshes)if(!turretIds.has(id)){this.disposeObject(mesh);this.turretMeshes.delete(id);}
    for(const enemy of state.enemies){const actor=this.enemies.get(enemy.id);if(!actor||!(enemy.elite||enemy.boss))continue;if(!actor.userData.specialRing){const ring=new THREE.Mesh(new THREE.RingGeometry(enemy.boss?1.1:.6,enemy.boss?1.25:.72,32),new THREE.MeshBasicMaterial({color:enemy.boss?0xf38969:0xe3ca7a,transparent:true,opacity:.9,side:THREE.DoubleSide,depthWrite:false}));ring.rotation.x=-Math.PI/2;ring.position.y=.08;actor.add(ring);actor.userData.specialRing=ring;actor.scale.multiplyScalar(enemy.boss?1.65:1.2);}const exposed=(enemy.exposedUntil||0)>state.time,color=exposed?0x84988b:ENEMY_TRAITS[enemy.trait]?.color||(enemy.boss?0xf38969:0xe3ca7a);actor.userData.specialRing.material.color.setHex(color);actor.userData.hp.visible=true;actor.userData.hp.children[1].material.color.setHex(color);}
    canvas.dataset.noise=String(Math.round(f.noise));canvas.dataset.contamination=String(Math.round(f.contamination));canvas.dataset.hazard=f.electricActive?'active':f.electricWarning?'warning':f.contamination>30?'polluted':'idle';canvas.dataset.boss=f.boss.status;canvas.dataset.objectives=String(Object.values(f.objectives).filter(Boolean).length);canvas.dataset.depth=String(f.depth);canvas.dataset.retreat=String(f.retreating);canvas.dataset.focus=simulation.stats.focus||'none';
  }
}
