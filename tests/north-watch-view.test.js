import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CameraRig} from '../src/ember/camera-rig.js';
import {returnFromAtlas} from '../src/ember/campus-atlas.js';
import {inspectNorthGlass,northPatrolLens} from '../src/ember/north-watch-view.js';
import {NORTH_ROAD} from '../src/ember/north-watch.js';
import {prepareTiledWorld,worldFromPixel} from '../src/ember/tiled-campus.js';
import {makeNorthTeaching} from '../src/ember/tiled-look-north-teaching.js';
import {makeNorthWatch} from '../src/ember/tiled-look-north-watch.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/ember-campus/tiled-r277/'+n+'.json',import.meta.url)));
const world=prepareTiledWorld(read('r277-world'),read('buildings'),read('game-bindings'));
const art=world.manifest.art.northReference;
const {watchBays}=makeNorthTeaching(worldFromPixel,art,world.buildings);
const [,glass]=makeNorthWatch(worldFromPixel,art,watchBays);

test('all six panes clear the real 854 camera dock shadow and the field slip, including wider presets',()=>{
 for(const [w,h,left,bottom] of [[854,480,596,146],[960,540,702,146],[1160,690,878,152],[1366,768,1080,158]]){
  const rig=new CameraRig({clientWidth:w,clientHeight:h});
  inspectNorthGlass(rig,glass,{bottom},{left});
  for(let i=0;i<glass.pos.length;i+=3){
   const {x,y}=rig.project(glass.pos.subarray(i,i+3));
   assert.ok(x>0&&x<=left-23.99,[w,h,x]);
   assert.ok(y>=bottom+31.99&&y<h,[w,h,y]);
  }
 }
});
test('looking twice then following reclaims the patrol view at the actual A feet, not the low roof cut',()=>{
 const rig=new CameraRig({clientWidth:854,clientHeight:480});
 rig.follow=true;rig.height=86;rig.setAnglePreset('dimetric');
 const inspect=lens=>inspectNorthGlass(rig,glass,{bottom:146},{left:596},lens);
 const origin=inspect();assert.equal(rig.follow,false);
 const twice=inspect(origin);assert.equal(twice,origin);
 returnFromAtlas(rig,northPatrolLens(rig,twice),'follow',NORTH_ROAD[0]);
 assert.equal(rig.follow,true);assert.equal(rig.dimetricIndex,0);assert.equal(rig.height,86);
 assert.deepEqual(rig.target,[NORTH_ROAD[0].x,4,NORTH_ROAD[0].z]);
 const more=inspect();rig.setAnglePreset('north');
 assert.equal(northPatrolLens(rig,more),null);
});
