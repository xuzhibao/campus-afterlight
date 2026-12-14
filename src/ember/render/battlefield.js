import * as THREE from 'three';
import {CameraRig} from '../camera-rig.js';
import {configureThreeCamera} from './camera.js';
import {createGroundPicker,createCoverTest} from './ground-pick.js';
import {mapLayerVisible,attribute} from './scene-data.js';
import {makeMapMaterials} from './map-material.js';
import {addUnit,addStructure} from './actors.js';
import {createRoadblock,setRoadblockMemory,disposeRoadblock} from './field-assets.js';
import {createWorksite,updateWorksite,disposeWorksite} from './worksite-assets.js';
import {BLUEPRINTS} from '../core/blueprint-system.js';

async function loadScene(url) {
  const index = await (await fetch(url)).json();
  const loader = new THREE.TextureLoader();
  const root = new URL(index.assetRoot,url);
  const paths = new Set(index.groups.map(g => g.tiledAsset).filter(Boolean));
  for (const part of [...index.details,index.weather]) paths.add(part.image.file);
  const load = async path => {
    const texture = await loader.loadAsync(new URL(path,root).href);
    texture.flipY = false;
    texture.minFilter = texture.magFilter = THREE.NearestFilter;
    texture.generateMipmaps = false;
    return [path,texture];
  };
  const [buffer,textures] = await Promise.all([
    fetch(new URL(index.buffer,url)).then(r=>r.arrayBuffer()),
    Promise.all([...paths].map(load))
  ]);
  if (buffer.byteLength !== index.byteLength) throw new Error('场景几何长度不符');
  return {index,buffer,textures:new Map(textures)};
}

export function geometry(group,buffer) {
  const shape = new THREE.BufferGeometry();
  const bind = (name,prop,size) => {
    if (prop && !Array.isArray(prop)) {
      shape.setAttribute(name,new THREE.BufferAttribute(attribute(buffer,prop),size));
    }
  };
  bind('position',group.pos,3);
  bind('normal',group.normal,3);
  bind('uv',group.uv,2);
  bind('pigment',group.color,3);
  bind('footOffset',group.billboard,1);
  bind('wear',group.weather,4);
  shape.setIndex(new THREE.BufferAttribute(attribute(buffer,group.idx),1));
  shape.computeBoundingSphere();
  if (group.billboard) {
    let radius = 0;
    for (const offset of shape.attributes.footOffset.array) radius = Math.max(radius,Math.abs(offset));
    shape.boundingSphere.radius += radius;
  }
  return shape;
}

// Only fixed architecture casts into the world-space depth atlas. Rotating the
// camera never rotates the sun, repaints a floor texture or rebuilds the atlas.
function createTerrain(renderer,{index,buffer,textures},nav) {
  const ground = new THREE.Scene();
  const [l,t,r,b] = index.contact.bounds;
  const half = Math.hypot(r-l,b-t)/2+32;
  const sun = new THREE.OrthographicCamera(-half,half,half,-half,1,2400);
  const centre = new THREE.Vector3((l+r)/2,3,(t+b)/2);
  sun.position.fromArray(index.sun).multiplyScalar(1200).add(centre);
  sun.lookAt(centre);
  sun.updateMatrixWorld();
  const target = new THREE.WebGLRenderTarget(2048,2048);
  target.depthTexture = new THREE.DepthTexture(2048,2048);
  const sunProject = new THREE.Matrix4().multiplyMatrices(sun.projectionMatrix,sun.matrixWorldInverse);
  const materials = makeMapMaterials(index,buffer,textures,nav,target.depthTexture,sunProject);
  const layers = [];
  for (const group of index.groups) {
    if (group.tiledSignal) continue;
    const depth = new THREE.MeshDepthMaterial({side:THREE.DoubleSide,
      map:textures.get(group.tiledAsset) ?? null,alphaTest:.5,colorWrite:false});
    const mesh = new THREE.Mesh(geometry(group,buffer),depth);
    mesh.name = group.name;
    mesh.visible = group.tiledView==='angled' && group.tiledCastShadow!==false;
    ground.add(mesh);
    layers.push({mesh,group});
  }
  renderer.setRenderTarget(target);
  renderer.render(ground,sun);
  renderer.setRenderTarget(null);
  for (const {mesh,group} of layers) {
    mesh.material.dispose();
    mesh.material = materials.create(group);
  }
  function update(rig) {
    materials.rightXZ.set(rig.right[0],rig.right[2]);
    for (const {group,mesh} of layers) mesh.visible = mapLayerVisible(group,rig);
  }
  const pick = createGroundPicker(index.pickMasks,createCoverTest(layers,index.materials));
  return {ground,update,sync:materials.sync,pick};
}

// The layer receives only the owning seat's filtered survey. Once the
// observer confirms a clearance, release the prop and its shadow in one pass.
export function createFieldProps(parent,cell,sun) {
  const models=new Map();
  function sync(frame) {
    let changed=false;
    const {barriers}=frame.map;
    for (const [id,entry] of models) if (!barriers[id]) {
      disposeRoadblock(entry.group);
      models.delete(id);
      changed=true;
    }
    for (const block of Object.values(barriers)) {
      let entry=models.get(block.id);
      if (!entry) {
        entry={group:createRoadblock(block,cell,sun),dim:false};
        models.set(block.id,entry);
        parent.add(entry.group);
        changed=true;
      }
      const dim=block.lastSeenTick<frame.meta.tick;
      if (dim!==entry.dim) {
        setRoadblockMemory(entry.group,dim);
        entry.dim=dim;
        changed=true;
      }
    }
    return changed;
  }
  return {sync};
}

// Work orders keep their ID through handover. Retire the scaffold in the
// same projection that installs the final mesh, never from a render timer.
export function createStructures(sideOf,memory,sun) {
  const models=new Map();
  function sync(frame) {
    const {structures}=frame.entities, {tick}=frame.meta;
    let changed=false;
    for (const [id,model] of models) {
      const next=structures[id];
      if (next && Boolean(next.construction)===model.scaffold) continue;
      model.remove();
      models.delete(id);
      changed=true;
    }
    for (const site of Object.values(structures)) {
      // The western post's original fixtures already have R277 meshes.
      if (site.sourceObjectId || !['relay','cover','turret','substation'].includes(site.kind)) continue;
      const old=site.lastSeenTick<tick, layer=old ? memory : sideOf(site);
      let model=models.get(site.id);
      if (!model) {
        if (site.construction) {
          const base=createWorksite(site,BLUEPRINTS.chassis[site.kind].footprint,sun,old);
          layer.add(base);
          model={base,scaffold:true,remove:()=>disposeWorksite(base)};
        } else {
          model={...addStructure(layer,site),scaffold:false};
        }
        model.base.name=site.id;
        models.set(site.id,model);
        changed=true;
      }
      if (model.base.parent!==layer) {
        layer.add(model.base);
        changed=true;
      }
      if (model.scaffold ? updateWorksite(model.base,site,old) : model.project(site,tick)) changed=true;
    }
    return changed;
  }
  return {sync};
}

export async function createBattlefield(canvas,url,nav,actor) {
  const data = await loadScene(url);
  const bounds = data.index.contact.bounds;
  const renderer = new THREE.WebGLRenderer({canvas,alpha:false,antialias:false});
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  renderer.setClearColor(0x0b1419);
  const terrain = createTerrain(renderer,data,nav);
  const actors = new THREE.Scene();
  const marks = new THREE.Scene();
  const models = new Map();
  const own = new THREE.Group(), hostile = new THREE.Group(), memory = new THREE.Group();
  actors.add(own,hostile,memory);
  const fieldProps = createFieldProps(memory,nav.cell,data.index.sun);
  const sideOf = entity=>entity.factionId===actor.factionId ? own : hostile;
  const structures = createStructures(sideOf,memory,data.index.sun);
  const style = getComputedStyle(document.documentElement);
  const tint = name=>new THREE.MeshBasicMaterial({color:style.getPropertyValue('--'+name).trim(),
    depthWrite:false,depthFunc:THREE.GreaterDepth,transparent:true,opacity:.82});
  const silhouettes = [
    [own,tint(actor.factionId==='ironhearth' ? 'ember' : 'cyber')],
    [hostile,tint('danger')]
  ];
  const light = new THREE.DirectionalLight(0xffe5c1,2.1);
  light.position.fromArray(data.index.sun);
  actors.add(new THREE.HemisphereLight(0xfff6e6,0x95a7bd,1.7),light);
  const rig = new CameraRig(canvas), camera = new THREE.OrthographicCamera();
  const basis = new THREE.Matrix4();
  let dirty = true;
  function invalidate() {
    const [l,t,r,b] = bounds;
    rig.target[0] = THREE.MathUtils.clamp(rig.target[0],l,r);
    rig.target[2] = THREE.MathUtils.clamp(rig.target[2],t,b);
    rig.update();
    configureThreeCamera(camera,basis,rig,canvas.clientWidth/canvas.clientHeight);
    terrain.update(rig);
    dirty = true;
  }
  function follow(unit,dt) {
    const x = unit.x-rig.target[0], z = unit.z-rig.target[2];
    if (Math.hypot(x,z)<.005) return;
    const step = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : Math.min(1,dt*15);
    rig.target[0] += x*step;
    rig.target[2] += z*step;
    invalidate();
  }
  function focus(unit) {
    rig.target = [unit.x,3.25,unit.z];
    invalidate();
  }
  function resize() {
    renderer.setSize(canvas.clientWidth,canvas.clientHeight,false);
    invalidate();
  }
  rig.height = 42;
  rig.setAnglePreset('dimetric');
  focus(actor);
  resize();
  window.addEventListener('resize',resize);
  function zoom(delta,x,y) {
    const point = rig.ground(x,y);
    rig.height = THREE.MathUtils.clamp(rig.height*Math.exp(delta*.0015),18,840);
    const next = rig.ground(x,y);
    rig.target[0] += point[0]-next[0];
    rig.target[2] += point[2]-next[2];
    invalidate();
  }
  function pan(dx,dy) {
    const pace = canvas.clientHeight*.7;
    rig.pan(dx*pace,dy*pace);
    invalidate();
  }
  function ground(x,y) {
    return terrain.pick(null,rig.ground(x,y),bounds,rig);
  }
  let lastFrame;
  function draw(prev,next,alpha,selection) {
    const {units} = next.entities;
    const side = next.factions[actor.factionId];
    let moved = next!==lastFrame && fieldProps.sync(next);
    for (const [id,model] of models) if (!(units[id]?.hp>0)) {
      model.remove();
      models.delete(id);
      moved = true;
    }
    for (const unit of Object.values(units)) {
      if (!(unit.hp>0)) continue;
      const {id} = unit;
      if (!models.has(id)) models.set(id,addUnit(sideOf(unit),marks,unit));
      const direct = id===side.heroEntityId && side.controlMode==='hero';
      const selected = side.controlMode==='hero' ? direct : selection.includes(id);
      const changed = models.get(id).project(prev.entities.units[id] ?? unit,unit,alpha,next.meta.tick,selected,direct);
      if (changed) moved = true;
    }
    if (next!==lastFrame && structures.sync(next)) moved=true;
    const fogChanged = next!==lastFrame && terrain.sync(side.fogGrid);
    lastFrame = next;
    if (!dirty && !moved && !fogChanged) return;
    dirty = false;
    renderer.autoClear = true;
    renderer.render(terrain.ground,camera);
    renderer.autoClear = false;
    // Roofs retain their depth. Historical structures never get a live silhouette.
    own.visible = hostile.visible = memory.visible = false;
    for (const [layer,tint] of silhouettes) {
      if (!layer.children.length) continue;
      layer.visible = true;
      actors.overrideMaterial = tint;
      renderer.render(actors,camera);
      layer.visible = false;
    }
    actors.overrideMaterial = null;
    own.visible = hostile.visible = memory.visible = true;
    renderer.render(actors,camera);
    renderer.render(marks,camera);
  }
  return {canvas,rig,focus,follow,draw,zoom,ground,pan,invalidate};
}
