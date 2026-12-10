import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveGroundPick} from '../src/ember/world-ground-pick.js';
import {TILED_BOUNDS,worldFromPixel} from '../src/ember/tiled-campus.js';
import {CameraRig} from '../src/ember/camera-rig.js';

const point = (x,y) => { const [wx,wz] = worldFromPixel(x,y); return [wx,3.25,wz]; };
const pick = pos => resolveGroundPick(null,pos,TILED_BOUNDS);

test('empty ground hits obey the half-open authored campus, independently of the drawing extent',()=>{
 for(const px of [[0,0],[2815.999,0],[0,2751.999],[2576,3792],[2320,3792]])
  assert.deepEqual(pick(point(...px)),{kind:'ground',pos:point(...px)});
 for(const px of [[-.01,0],[0,-.01],[2816,1],[1,3840],[2576,3864],[1200,3856]])
  assert.equal(pick(point(...px)),null);
});

test('the three painted verge masks are inert; surveyed obstacles one pixel inside retain their usual picks',()=>{
 for(const px of [[2576,3828],[2576,3834],[32,2752],[32,3500],[63.999,3827],[2752,2752],[2800,3550],[2815,3828]])
  assert.equal(pick(point(...px)),null,'matte '+px);
 for(const px of [[2576,3827.999],[64,2752],[2751.99,2752],[43,2751],[2576,3816]])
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
