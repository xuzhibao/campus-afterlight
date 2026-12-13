import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {prepareTiledWorld,tiledNavClass,tiledDoorReachable,tiledLineClear,worldFromPixel,WALK,BLOCKED,SLOW} from '../src/ember/tiled-campus.js';
import {tiledFootPlace,teachingWallNotice} from '../src/ember/tiled-place-name.js';

const read=k=>JSON.parse(readFileSync(new URL('../public/ember-campus/tiled-r277/'+k+'.json',import.meta.url)));
const world=prepareTiledWorld(read('r277-world'),read('buildings'),read('game-bindings'));
const foot=(u,v)=>{const [x,z]=worldFromPixel(u,v);return {x,z}};
function check(p,side){
 const label='西观测楼 · '+side+'侧';
 assert.equal(tiledNavClass(world.nav,p.x,p.z),WALK);
 assert.equal(tiledFootPlace(world,p),label);
 assert.equal(teachingWallNotice(world,p),label+'｜楼门封闭，沿外墙巡察');
}

test('west observatory shoulder and three exterior walks report their own side, never an entrance',()=>{
 const start=worldFromPixel(176,848),end=worldFromPixel(176,687.84058);
 assert.ok(tiledLineClear(world.nav,start,end,true));
 for(let v=848;v>687;v--)check(foot(176,v),'西');
 check(foot(191.8676,687.84058),'西');
 assert.equal(tiledNavClass(world.nav,...worldFromPixel(192.1,687.84058)),BLOCKED);
 check(foot(368,464),'北');
 check(foot(656,688),'东');
 check(foot(560,848),'东');
 check(foot(368,1040),'南');
 const volumes=world.buildings.filter(b=>b.clusterId==='west-observatory');
 assert.equal(volumes.length,3);
 for(const b of volumes){
  const [x,,z]=b.entrance,p={x,z,target:world.point(356),mode:'north'};
  check(p,b.id.includes('east-deck')?'东':'南');
  assert.equal(tiledDoorReachable(world.nav,b,p),false);
  assert.equal(b.entranceSource,'view-only');
 }
});

test('the walk follows the stepped R277 wall and leaves the garden, plaza, public pins and roof alone',()=>{
 const witness=foot(176,848),before=world.nav.grid.slice();
 const other=[foot(138.5,915),foot(368,431),foot(693,720),foot(368,1057),foot(307,688),foot(580,742),foot(560,624),foot(624,816),...world.tactical];
 for(const p of other){
  assert.doesNotMatch(tiledFootPlace(world,{...p,target:witness}),/西观测楼/);
  assert.equal(teachingWallNotice(world,p),undefined);
 }
 for(const p of world.tactical)assert.equal(tiledFootPlace(world,p),p.name);
 for(const terrain of [BLOCKED,SLOW]){
  const nav={...world.nav,grid:before.slice()};
  nav.grid[26*nav.width+5]=terrain;
  assert.equal(teachingWallNotice({...world,nav},witness),undefined);
 }
 check(foot(208,496),'西');
 check(foot(176,624),'西');
 check(foot(176,1040),'南');
 check(foot(656,1040),'南');
 assert.deepEqual(world.nav.grid,before);
});

test('all four sides occupy only the native public fringe, not the east recess obstacles',()=>{
 const counts={};
 for(let j=13;j<=33;j++)for(let i=4;i<=21;i++){
  const p=foot(i*32+16,j*32+16),label=tiledFootPlace(world,p);
  if(!label.startsWith('西观测楼'))continue;
  const side=label.slice(-2,-1);
  check(p,side);
  counts[side]=(counts[side]??0)+1;
 }
 assert.deepEqual(counts,{北:11,西:18,东:28,南:16});
});
