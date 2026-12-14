import {MapLoader} from '../src/ember/core/map-loader.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {tiledNavClass,tiledFootFree,tiledShellClear,tiledLineClear,tiledSubcellRoute,worldFromPixel as pt} from '../src/ember/tiled-campus.js';
const read=name=>JSON.parse(readFileSync(new URL('../public/ember-campus/tiled-r277/'+name,import.meta.url)));
const book=read('r277-world.json'),w=MapLoader.load(read('../data/maps/r277_south.json'),book,read('buildings.json')),nav=w.nav;
test('only the southeastern tip of each surveyed WALK cell overlaps the physical footprint, never a changed nav cell',()=>{
 assert.deepEqual([...nav.grid],book.navigation.cells);
 assert.deepEqual(nav.dormClips.filter(c=>!c.fullFootprint).map(c=>c.id).sort(),['dorm-08','dorm-09']);
 for(const [id,j,n,s] of [['dorm-08',108,3456,3477],['dorm-09',116,3712,3721]]){
  const {box,turn}=nav.dormClips.find(c=>c.id===id),expected=[...pt(1536,n),...pt(1541.25,s)];
  assert.ok(box.every((v,i)=>Math.abs(v-expected[i])<.000001));
  const center=pt(1552,j*32+16),oldStop=pt(1538.5,n+.025),outside=pt(1538.5,s+6);
  assert.equal(tiledNavClass(nav,...oldStop),0);assert.equal(tiledFootFree(nav,...oldStop),false);
  assert.ok(tiledFootFree(nav,...outside));assert.ok(tiledFootFree(nav,...center));
  assert.equal(tiledShellClear(nav,outside,oldStop),false);assert.ok(tiledFootFree(nav,...turn));
  assert.ok(tiledShellClear(nav,oldStop,pt(1538.6,n+.025)));assert.ok(tiledLineClear(nav,oldStop,center));
 }
});
test('movement and A* smoothing detour around a clipped corner inside a single legal grid cell',()=>{
 for(const [id,n,s] of [['dorm-08',3456,3477],['dorm-09',3712,3721]]){
  const a=pt(1536.5,s+1),b=pt(1542,n+2),clip=nav.dormClips.find(c=>c.id===id);
  assert.ok(tiledFootFree(nav,...a)&&tiledFootFree(nav,...b));
  assert.equal(tiledLineClear(nav,a,b),false);const path=tiledSubcellRoute(nav,a,[b]);
  assert.deepEqual(path,[clip.turn,b]);assert.ok(tiledLineClear(nav,a,path[0])&&tiledLineClear(nav,path[0],b));
 }
 assert.ok(tiledLineClear(nav,pt(1384,3504),pt(1384,3494)));
});
