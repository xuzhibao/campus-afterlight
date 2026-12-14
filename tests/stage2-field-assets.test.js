import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Box3,Color,Raycaster,Scene,Vector3} from 'three';
import {MapLoader} from '../src/ember/core/map-loader.js';
import {createRoadblock,disposeRoadblock,setRoadblockMemory} from '../src/ember/render/field-assets.js';

const read=file=>JSON.parse(readFileSync(new URL('../public/'+file,import.meta.url)));
const data='ember-campus/data/', config=read(data+'maps/r277_south.json');
const map=MapLoader.load(config,read(config.source.manifest),read(config.source.buildings),
  {factions:read(data+'factions.json'),events:read(data+'events.json')});
const {sun}=read(data+'maps/'+config.sceneGeometry);
const [barrier]=Object.values(map.barriers);
const make=()=>createRoadblock(barrier,map.nav.cell,sun);

test('R277 closure occupies one surveyed cell; the contact print cannot intercept an order or erase roof depth',()=>{
  const group=make();
  group.updateMatrixWorld();
  const [body,shadow]=group.children;
  assert.equal(group.children.length,2);
  assert.ok(body.isInstancedMesh && body.count<=80);
  assert.ok(body.material.depthTest && body.material.depthWrite);
  assert.ok(shadow.material.depthTest && !shadow.material.depthWrite);
  const bounds=new Box3().setFromObject(body), size=bounds.getSize(new Vector3());
  assert.equal(bounds.min.y,3);
  assert.ok(size.y>1.5 && size.y<2);
  assert.ok(size.x>size.z && size.x<map.nav.cell && size.z>map.nav.cell/2);
  const centre=bounds.getCenter(new Vector3());
  assert.ok(Math.hypot(centre.x-barrier.x,centre.z-barrier.z)<1e-5);
  const shade=new Box3().setFromObject(shadow);
  assert.ok(shade.min.y>3.025 && shade.max.y<3.05);
  assert.ok((shade.getCenter(new Vector3()).x-centre.x)*sun[0]<0);
  const ray=new Raycaster(new Vector3(centre.x,12,centre.z),new Vector3(0,-1,0));
  assert.equal(ray.intersectObject(shadow).length,0);
  assert.ok(ray.intersectObject(body).length);
  disposeRoadblock(group);
});

test('The crossed top and opposing bars retain light and dark faces at all five orthographic bearings',()=>{
  const group=make();
  group.updateMatrixWorld();
  const f=group.children[0], ray=new Raycaster(), c=new Color();
  for(const angle of [0,45,135,225,315]) {
    const yaw=angle*Math.PI/180, pitch=angle ? Math.PI/6 : Math.PI/2;
    const back=new Vector3(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));
    const right=new Vector3(Math.cos(yaw),0,-Math.sin(yaw)), up=back.clone().cross(right);
    const origin=new Vector3(barrier.x,3.9,barrier.z).addScaledVector(back,16);
    ray.ray.direction.copy(back).negate();
    let light=0, dark=0;
    for(let i=-17;i<=17;i++)for(let j=-12;j<=12;j++){
      ray.ray.origin.copy(origin).addScaledVector(right,i/5).addScaledVector(up,j/5);
      const [hit]=ray.intersectObject(f);
      if(!hit) continue;
      f.getColorAt(hit.instanceId,c);
      const y=.2126*c.r+.7152*c.g+.0722*c.b;
      if(y>.55)light++;
      if(y<.05)dark++;
    }
    assert.ok(light>=12 && dark>=38,angle+'°: '+light+' highlights, '+dark+' darks');
  }
  disposeRoadblock(group);
});

test('Memory has no hit target; reacquisition restores the same ink and removal releases both draws',()=>{
  const scene=new Scene(), group=make();
  scene.add(group); scene.updateMatrixWorld();
  const [body,shade]=group.children, live=body.instanceColor.array.slice();
  const ray=new Raycaster(new Vector3(barrier.x,10,barrier.z),new Vector3(0,-1,0));
  setRoadblockMemory(group,true);
  assert.equal(ray.intersectObject(scene).length,0);
  assert.ok(Math.max(...body.instanceColor.array)<.3);
  const dim=body.instanceColor.array.slice();
  setRoadblockMemory(group,true);
  assert.deepEqual(body.instanceColor.array,dim);
  setRoadblockMemory(group,false);
  assert.deepEqual(body.instanceColor.array,live);
  assert.ok(ray.intersectObject(scene).length);
  const resources=[body,body.geometry,body.material,shade.geometry,shade.material];
  const released=new Set();
  for(const item of resources)item.addEventListener('dispose',()=>released.add(item));
  disposeRoadblock(group);
  assert.equal(scene.children.length,0);
  assert.equal(ray.intersectObject(scene).length,0);
  assert.equal(released.size,resources.length);
});
