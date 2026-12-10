import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {prepareTiledWorld,worldFromPixel,tiledDoorReachable} from '../src/ember/tiled-campus.js';
import {DORM_APPROACH_REACH,DORM_APPROACH_COPY,EAVE_ROUTE_MARK,dormApproachInSightline} from '../src/ember/tiled-dorm-wayfinding.js';

const read=name=>JSON.parse(readFileSync(new URL('../public/ember-campus/tiled-r277/'+name,import.meta.url),'utf8'));
const world=prepareTiledWorld(read('r277-world.json'),read('buildings.json'),read('game-bindings.json'));
const dorm=world.getBuilding('dorm-08'),food=world.getBuilding('dining-01');
const point=(px,py)=>{const [x,z]=worldFromPixel(px,py);return{x,z};};

test('south arcade clue uses the physical approach, separate from actual door reach',()=>{
  const atDoor=point(1384,3494),approach=point(1384,3520);
  assert.equal(DORM_APPROACH_REACH,16);
  assert.equal(dormApproachInSightline(world.nav,dorm,approach),true);
  assert.equal(tiledDoorReachable(world.nav,dorm,approach),false);
  assert.equal(dormApproachInSightline(world.nav,dorm,atDoor),true);
  assert.equal(tiledDoorReachable(world.nav,dorm,atDoor),true);
  assert.equal(dormApproachInSightline(world.nav,dorm,point(1455,3494)),true);
  assert.equal(dormApproachInSightline(world.nav,dorm,point(1465,3494)),false);
});

test('station, other door, closed wall and opposite courtyard give no 08 clue',()=>{
  assert.equal(dormApproachInSightline(world.nav,dorm,point(336,2896)),false);
  assert.equal(dormApproachInSightline(world.nav,dorm,point(1384,3471)),false);
  assert.equal(dormApproachInSightline(world.nav,dorm,point(1384,3560)),false);
  assert.equal(dormApproachInSightline(world.nav,food,point(528,3664)),false);
});

test('arcade engraving is a single-ink 16 px mark and the note never suggests a remote action',()=>{
  assert.match(EAVE_ROUTE_MARK,/viewBox="0 0 16 16"/);
  assert.match(EAVE_ROUTE_MARK,/aria-hidden="true"/);
  assert.equal(EAVE_ROUTE_MARK.match(/fill="currentColor"/g).length,1);
  assert.equal(DORM_APPROACH_COPY.look,'抬眼看门廊');
  assert.match(DORM_APPROACH_COPY.landmark,/雨棚下的双扇门/);
  assert.doesNotMatch(Object.values(DORM_APPROACH_COPY).join(''),/\[E\]|搜查|敌|战利品/);
});
