import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveGroundPick} from '../src/ember/world-ground-pick.js';
import {TILED_BOUNDS,worldFromPixel} from '../src/ember/tiled-campus.js';
import {CameraRig} from '../src/ember/camera-rig.js';

const point = (x,y) => { const [wx,wz] = worldFromPixel(x,y); return [wx,3.25,wz]; };
const pick = pos => resolveGroundPick(null,pos,TILED_BOUNDS);

test('empty ground hits obey the half-open authored campus, independently of the drawing extent',()=>{
 for(const px of [[64,96],[2815.999,96],[64,2751.999],[2576,3792],[2320,3792]])
  assert.deepEqual(pick(point(...px)),{kind:'ground',pos:point(...px)});
 for(const px of [[-.01,96],[0,-.01],[0,0],[2815.999,0],[2816,96],[0,96],[0,2751.999],[63.999,96],[43,2751],[1,3840],[2576,3864],[1200,3856]])
  assert.equal(pick(point(...px)),null);
});

test('the three southern verge masks are inert; surveyed obstacles one pixel inside retain their usual picks',()=>{
 for(const px of [[2576,3828],[2576,3834],[32,2752],[32,3500],[63.999,3827],[2752,2752],[2800,3550],[2815,3828]])
  assert.equal(pick(point(...px)),null,'matte '+px);
 for(const px of [[2576,3827.999],[64,2752],[2751.99,2752],[64,2751],[2576,3816]])
  assert.deepEqual(pick(point(...px)),{kind:'ground',pos:point(...px)},'campus '+px);
 const hit={kind:'building',obj:{id:'dorm-07'}};
 assert.equal(resolveGroundPick(hit,point(2576,3834),TILED_BOUNDS),hit);
});

test('an oblique ray at either southern approach keeps its true ground hit for the order test',()=>{
 const rig=new CameraRig({clientWidth:1160,clientHeight:690});
 for(const [at,turn,valid,far] of [[[2576,3792],0,[2420,3792],[2576,3864]],[[1215.85,3676],3,[1104,3744],[1200,3856]]]){
  rig.target=point(...at);rig.height=135;rig.lastDimetric=turn;rig.setAnglePreset('dimetric');
  for(const [px,inside] of [[valid,true],[far,false]]){
   const screen=rig.project(point(...px));
   const actual=rig.ground(Math.round(screen.x),Math.round(screen.y));
   assert.equal(Boolean(pick(actual)),inside);
  }
 }
});

test('limits apply only to the fallback ground, not to real objects or worlds without R277 bounds',()=>{
 const outside=point(2576,3864), building={kind:'building',obj:{id:'east'}};
 assert.equal(resolveGroundPick(building,outside,TILED_BOUNDS),building);
 assert.deepEqual(resolveGroundPick(null,outside,null),{kind:'ground',pos:outside});
});

test('two occupied crosscourt paving bands preserve orders without swallowing either walkable east mouth, turf, or a real entity',()=>{
 for(const px of [[2480,3248],[2480,3436]]) {
  const pos=point(...px);
  assert.equal(pick(pos),null,'closed paving '+px);
  const entity={kind:'building',obj:{id:'dorm-04'}};
  assert.equal(resolveGroundPick(entity,pos,TILED_BOUNDS),entity);
  assert.deepEqual(resolveGroundPick(null,pos,null),{kind:'ground',pos},'unchanged legacy order');
 }
 for(const px of [[2544,3248],[2544,3436],[2480,3216],[2566,3435],[2566,3251]]) {
  const pos=point(...px); assert.deepEqual(pick(pos),{kind:'ground',pos},'mouth, original turf, or street '+px);
 }
});

test('mouse rays over both crosscourt approaches preserve the same walkable and occupied ground from all four bearings',()=>{
 const rig=new CameraRig({clientWidth:1160,clientHeight:690});
 for(let turn=0;turn<4;turn++)for(const y of [3248,3436]){
  rig.target=point(2505,y);rig.height=68;rig.lastDimetric=turn;rig.setAnglePreset('dimetric');
  for(const [x,inside] of [[2480,false],[2544,true]]){
   const screen=rig.project(point(x,y)),hit=rig.ground(Math.round(screen.x),Math.round(screen.y));
   assert.equal(Boolean(pick(hit)),inside,'turn '+turn+' x='+x+' y='+y);
  }
 }
});
