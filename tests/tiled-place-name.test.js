import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {prepareTiledWorld,worldFromPixel} from '../src/ember/tiled-campus.js';
import {dormApproachInSightline} from '../src/ember/tiled-dorm-wayfinding.js';
import {tiledFootPlace} from '../src/ember/tiled-place-name.js';
const read=k=>JSON.parse(readFileSync(new URL('../public/ember-campus/tiled-r277/'+k+'.json',import.meta.url)));
const world=prepareTiledWorld(read('r277-world'),read('buildings'),read('game-bindings'));
const foot=(u,v)=>{const [x,z]=worldFromPixel(u,v);return{x,z}};
const place=(u,v)=>{const p=foot(u,v);return tiledFootPlace(world,p,dormApproachInSightline(world.nav,world.getBuilding('dorm-08'),p))};
test('09 west, east, south, north plaque follow its real footprint; adjacent 07 wins along the shared street',()=>{
 for(const [u,v,side] of [[1215.85,3676,'西侧'],[1580,3676,'07西'],[1552,3676,'东侧'],[1392,3754,'南侧'],[1392,3600,'北侧']])
  assert.equal(place(u,v),side==='07西'?'07号宿舍 · 西侧':'09号宿舍 · '+side);
 assert.equal(place(1190,3676),'09号宿舍 · 西侧');
 assert.equal(place(2320,3792),'07号宿舍 · 南侧'); // R45 signed turn, not a new door.
 assert.equal(place(1214,3502),'08号宿舍 · 南侧');
});
test('R16 platform, R210 north working yard and #353 southern approach retain the station name only locally',()=>{
 for(const px of [[1378,2745],[1518,2944],[1424,3024],[1424,3071]])assert.equal(place(...px),'南区中继站');
 assert.equal(place(1424,3073),'南生活区');assert.equal(place(1424,3264),'南生活区');
 assert.equal(place(1280,2880),'校园道路');
 for(const p of world.tactical)assert.equal(place(...p.pixel),p.name);
 assert.equal(place(386,2858),'西侧指挥所'); // Original west relay #255 stays in its own command district.
});
test('physical porch and dining entrance keep their identities when camera and menu cues disappear',()=>{
 assert.equal(place(1384,3494),'08号宿舍 · 南廊');assert.equal(place(528,3664),'南区食堂');
 const p=foot(1215.85,3676),names=['north','follow','full','dimetric'].map(mode=>tiledFootPlace(world,{...p,mode,target:world.point(353)}));assert.deepEqual(new Set(names),new Set(['09号宿舍 · 西侧']));
});
