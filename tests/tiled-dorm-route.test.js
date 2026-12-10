import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createIndoorScene} from '../src/ember/pz-interiors.js';
import {dormFloorRoute,roomSegmentBlocked,canStandOnDormFloor,fitDormFloor,approachDormProp,pitchToSeeDormTread,DORM_BODY_RADIUS as R} from '../src/ember/tiled-dorm-route.js';
import {prepareTiledWorld,worldFromPixel} from '../src/ember/tiled-campus.js';
const read=k=>JSON.parse(readFileSync(new URL('../public/ember-campus/tiled-r277/'+k+'.json',import.meta.url)));
const w=prepareTiledWorld(read('r277-world'),read('buildings'),read('game-bindings')),b=w.getBuilding('dorm-08'),n=w.getBuilding('dorm-09');
const scene=fitDormFloor(createIndoorScene(b)),wardrobe=scene.props.find(x=>x.id==='study-wardrobe'),door=scene.props.find(x=>x.kind==='exit');
const limits=o=>[o.x-o.w/2-R,o.z-o.d/2-R,o.x+o.w/2+R,o.z+o.d/2+R];
const point=(x,z)=>({x,z}),t=[door.x,door.z];
test('study has original furniture footprints; cafeteria retains its previous scene and walkability',()=>{
 assert.equal(scene.furnitureFootprints.length,9);
 for(const id of ['wardrobe','tv-stand','sofa','desk','dining-table','stove']){
  const o=scene.obstacles.find(o=>o.id===id);assert.ok(o);assert.equal(canStandOnDormFloor(scene,o.x,o.z),false);
 }
 assert.ok(canStandOnDormFloor(scene,scene.spawn.x,scene.spawn.z));
 assert.ok(canStandOnDormFloor(scene,...t));
 const cafe=createIndoorScene(w.getBuilding('dining-01'),1,undefined,0,null,'auto');
 assert.equal(cafe.roomMode,'cafeteria');assert.deepEqual(cafe.obstacles,[]);assert.equal(cafe.walkBounds,undefined);
});
test('wardrobe to southern exit passes the original TV stand on foot without crossing a solid or leaving the house',()=>{
 const from=[19.79,426.55],tv=scene.obstacles.find(o=>o.id==='tv-stand');
 assert.equal(roomSegmentBlocked(from,t,limits(tv)),true);
 const route=approachDormProp(scene,point(...from),door,1.8);
 assert.ok(route.length>1);assert.deepEqual(route.at(-1),t);
 let a=from;for(const b of route){
  for(const o of scene.obstacles)assert.equal(roomSegmentBlocked(a,b,limits(o)),false,o.id);
  const steps=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.025));
  for(let i=1;i<=steps;i++)assert.ok(canStandOnDormFloor(scene,a[0]+(b[0]-a[0])*i/steps,a[1]+(b[1]-a[1])*i/steps));
  a=b;
 }
 assert.deepEqual(approachDormProp(scene,point(...t),door,1.8),[]);
 assert.equal(dormFloorRoute(scene,from,[tv.x,tv.z]),null);
});
test('wardrobe approach stops beside solid wood and local hand controls can reach both sites',()=>{
 const path=approachDormProp(scene,scene.spawn,wardrobe,2.65);assert.ok(path?.length);
 const [x,z]=path.at(-1);assert.ok(canStandOnDormFloor(scene,x,z));assert.ok(Math.hypot(x-wardrobe.x,z-wardrobe.z)<2.65);
 assert.deepEqual(approachDormProp(scene,point(x,z),wardrobe,2.65),[]);
 assert.equal(dormFloorRoute(scene,[x,z],[10,900]),null);
});
test('real 09 gable intersects only appropriate angles; requested lift clears the physical skyline without changing bearing',()=>{
 const [x,z]=worldFromPixel(...b.entryVisualPx),tread=[x,3.23,z],deg=a=>a*Math.PI/180;
 for(const a of [45,315]){const y=deg(a),lift=pitchToSeeDormTread(tread,n,y,deg(20));assert.ok(lift>deg(24)&&lift<deg(32));assert.equal(pitchToSeeDormTread(tread,n,y,lift),null);assert.equal(pitchToSeeDormTread(tread,n,y,deg(30)),null);}
 for(const a of [90,135,180,225,270])assert.equal(pitchToSeeDormTread(tread,n,deg(a),deg(20)),null);
 assert.equal(pitchToSeeDormTread(tread,n,0,deg(90)),null);
 assert.ok(pitchToSeeDormTread(tread,n,0,deg(20))>deg(30));
});
