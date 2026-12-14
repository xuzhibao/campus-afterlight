import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Box3,Color,Group,Raycaster,Vector3} from 'three';
import {CameraRig} from '../src/ember/camera-rig.js';
import {worldFromPixel} from '../src/ember/tiled-campus.js';
import {MapLoader} from '../src/ember/core/map-loader.js';
import {SimEngine,FIXED_DT} from '../src/ember/core/sim-engine.js';
import {BLUEPRINTS} from '../src/ember/core/blueprint-system.js';
import {createWorksite,updateWorksite,disposeWorksite} from '../src/ember/render/worksite-assets.js';

const read=file=>JSON.parse(readFileSync(new URL('../public/'+file,import.meta.url)));
const dir='ember-campus/data/', config=read(dir+'maps/r277_south.json');
const manifest=read(config.source.manifest), buildings=read(config.source.buildings);
const factions=read(dir+'factions.json'), events=read(dir+'events.json');
const {sun}=read(dir+'maps/'+config.sceneGeometry);

function openSite(blueprintId,seat='ironhearth',observe=false) {
  const map=MapLoader.load(config,manifest,buildings,{factions,events,playerFactionId:seat});
  const sim=new SimEngine({map,seed:2042,localRival:!observe});
  const [x,z]=worldFromPixel(...(seat==='ironhearth'?[1488,1520]:[1184,912]));
  let seq=0;
  function order(type,payload) {
    assert.ok(sim.queue.enqueue({type,payload,factionId:seat,actorId:seat+'-engineer',
      tick:sim.snapshot(seat).meta.tick+1,seq:++seq}).ok);
    const {results}=sim.step(FIXED_DT);
    const result=results.find(r=>r.factionId===seat);
    assert.ok(result.ok,result.message);
    return result;
  }
  let sighting=0;
  function scout(u,v,steps) {
    const [x,z]=worldFromPixel(u,v), actorId='freeband-hero';
    assert.ok(sim.queue.enqueue({type:'UNIT_ORDER',factionId:'freeband',actorId,
      seq:++sighting,tick:sim.snapshot('freeband').meta.tick+1,
      payload:{order:'move',unitIds:[actorId],targetPos:{x,z}}}).ok);
    assert.ok(sim.step(FIXED_DT).results[0].ok);
    for(let n=0;n<steps;n++) sim.step(FIXED_DT);
  }
  if(observe) scout(1488,1428,710);
  const {structureId:id}=order('BUILD_BLUEPRINT',{blueprintId,pos:{x,z},rotation:0});
  const get=()=>sim.snapshot(seat).entities.structures[id];
  assert.ok(get().construction);
  const footprint=BLUEPRINTS.chassis[get().kind].footprint;
  const group=createWorksite(get(),footprint,sun);
  return {sim,group,get,id,order,footprint,scout};
}

test('All three live frames are grounded inside the surveyed footprint and release both draws upon cancellation',()=>{
  for(const kind of Object.keys(BLUEPRINTS.standards)) {
    const {sim,group,get,id,order,footprint}=openSite(kind);
    assert.equal(sim.snapshot('freeband').entities.structures[id],undefined);
    const scene=new Group();
    scene.add(group);
    scene.updateMatrixWorld();
    const [parts,shadow]=group.children;
    assert.ok(parts.isInstancedMesh && parts.count<=100);
    assert.ok(parts.material.depthTest && parts.material.depthWrite);
    assert.ok(shadow.material.depthTest && !shadow.material.depthWrite);
    const {x,z}=get(), bounds=new Box3().setFromObject(parts);
    assert.equal(bounds.min.y,3);
    for (const [axis,centre] of [['x',x],['z',z]]) {
      assert.ok(bounds.min[axis]>=centre-footprint/2 && bounds.max[axis]<=centre+footprint/2);
    }
    const shade=new Box3().setFromObject(shadow);
    assert.ok(shade.min.y>3.025 && shade.max.y<3.05);
    assert.ok((shade.getCenter(new Vector3()).x-x)*sun[0]<0);
    const ray=new Raycaster(new Vector3(x,9,z),new Vector3(0,-1,0));
    assert.equal(ray.intersectObject(shadow).length,0);
    assert.equal(updateWorksite(group,get()),false);
    const resources=[parts,parts.geometry,parts.material,shadow.geometry,shadow.material];
    const freed=[];
    for(const object of resources) object.addEventListener('dispose',()=>freed.push(object));
    order('DEMOLISH_STRUCTURE',{structureId:id});
    assert.equal(get(),undefined);
    disposeWorksite(group);
    assert.deepEqual(scene.children,[]);
    assert.equal(freed.length,resources.length);
    assert.equal(new Set(freed).size,resources.length);
  }
});

// Sample the nearest real face at alternate pixel centres using the game's
// 720p camera. No lighting tricks: count contrasting pigment and shape changes.
function sample(parts,rig) {
  const ray=new Raycaster(), pigment=new Color(), pixels=[];
  const back=new Vector3(...rig.back), up=new Vector3(...rig.up), right=new Vector3(...rig.right);
  const origin=new Vector3(...rig.target).addScaledVector(back,12);
  const pitch=rig.height/rig.canvas.clientHeight;
  ray.ray.direction.copy(back).negate();
  let light=0,dark=0;
  for(let y=-26;y<26;y+=2) for(let x=-20;x<20;x+=2) {
    ray.ray.origin.copy(origin).addScaledVector(right,(x+.5)*pitch).addScaledVector(up,(y+.5)*pitch);
    const [hit]=ray.intersectObject(parts);
    if (!hit) { pixels.push(-1); continue; }
    parts.getColorAt(hit.instanceId,pigment);
    const luma=.2126*pigment.r+.7152*pigment.g+.0722*pigment.b;
    if(luma>.54) light++;
    if(luma<.07) dark++;
    pixels.push(pigment.getHex());
  }
  return {pixels,light,dark};
}

test('Even the narrowest foundation reads as four distinct phases from all 720p bearings, then clears at commissioning',()=>{
  const {sim,group,get}=openSite('relay','freeband');
  const {x,z,construction}=get();
  const rig=new CameraRig({clientWidth:1280,clientHeight:720});
  rig.target=[x,3.9,z];
  rig.height=42;
  group.updateMatrixWorld();
  const [parts]=group.children, views=[];
  for(let phase=0;phase<4;phase++) {
    for(let n=0;n<construction.totalTicks && get().construction.progress<phase/4;n++) sim.step(FIXED_DT);
    assert.equal(updateWorksite(group,get()),phase>0);
    assert.equal(updateWorksite(group,get()),false);
    assert.equal(group.children[0],parts);
    assert.ok(!get().powered && parts.count<=100);
    rig.setAnglePreset('dimetric');
    for(let i=0;i<5;i++) {
      if(i===4) rig.setAnglePreset('north');
      const {pixels,light,dark}=sample(parts,rig);
      const bearing=Math.round(rig.yaw*180/Math.PI)+'°, phase '+phase;
      assert.ok(light>=5 && dark>=18,bearing+': '+light+' lights, '+dark+' darks');
      if(phase) {
        const changes=pixels.filter((p,j)=>p!==views[i][j]).length;
        assert.ok(changes>=14,bearing+': only '+changes+' changed samples');
      }
      views[i]=pixels;
      rig.turnDimetric();
    }
  }
  for(let n=0;n<construction.totalTicks && get().construction;n++) sim.step(FIXED_DT);
  assert.equal(get().construction,undefined);
  assert.equal(get().powered,true);
  disposeWorksite(group);
  assert.equal(group.children.length,0);
});

test('A lost grid changes only the work lamps and cannot advance the actual frame',()=>{
  const {get,group,order,sim}=openSite('turret');
  const [parts]=group.children;
  const course=parts.count, original=parts.instanceColor.array.slice();
  order('DEMOLISH_STRUCTURE',{structureId:'ironhearth-supply'});
  assert.equal(get().construction.stalled,'NO_LINK');
  assert.equal(updateWorksite(group,get()),true);
  assert.notDeepEqual(parts.instanceColor.array,original);
  for(let i=0;i<80;i++) sim.step(FIXED_DT);
  assert.equal(updateWorksite(group,get()),false);
  assert.equal(parts.count,course);
  disposeWorksite(group);
});

test('A departing scout sees only the frozen course; a hidden cancellation appears on the next survey',()=>{
  const {get,sim,group,id,order,footprint,scout}=openSite('relay','ironhearth',true);
  const sight=()=>sim.snapshot('freeband').entities.structures[id];
  const {x,z}=sight();
  assert.deepEqual(sight().construction,{progress:0});
  const model=createWorksite(sight(),footprint,sun);
  model.updateMatrixWorld();
  const ray=new Raycaster(new Vector3(x+.4*footprint,9,z+.4*footprint),new Vector3(0,-1,0));
  assert.ok(ray.intersectObject(model).length>0);
  scout(1464,1408,20);
  const memory=sight();
  assert.ok(memory.lastSeenTick<sim.snapshot('freeband').meta.tick);
  assert.deepEqual(memory.construction,{progress:.25});
  assert.ok(memory.construction.progress<get().construction.progress);
  assert.ok(updateWorksite(model,memory,true));
  assert.equal(ray.intersectObject(model).length,0);
  order('DEMOLISH_STRUCTURE',{structureId:id});
  assert.equal(get(),undefined);
  disposeWorksite(group);
  assert.deepEqual(sight(),memory);
  assert.equal(updateWorksite(model,sight(),true),false);
  scout(1488,1428,22);
  assert.equal(sight(),undefined);
  disposeWorksite(model);
});
