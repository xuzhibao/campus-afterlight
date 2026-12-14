import {MapLoader} from '../src/ember/core/map-loader.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {tiledNavClass,tiledFootFree,tiledShellClear,tiledLineClear,tiledSubcellRoute,worldFromPixel as pt} from '../src/ember/tiled-campus.js';

const read=f=>JSON.parse(readFileSync(new URL('../public/ember-campus/tiled-r277/'+f,import.meta.url)));
const book=read('r277-world.json'), w=MapLoader.load(read('../data/maps/r277_south.json'),book,read('buildings.json')), nav=w.nav;
const dorm=w.buildings.find(b=>b.id==='dorm-07'), [west,north,east,south]=dorm.footprintPx;
const old={...nav,dormClips:nav.dormClips.filter(c=>c.id!=='dorm-07')};

test('the 07 shell clips exactly 29 surveyed partial cells; all 10560 native centres remain the same',()=>{
 assert.equal(dorm.tmxObjectId,363);assert.deepEqual([west,north,east,south],[1596.25,3665,2516.25,3749]);
 assert.deepEqual(nav.dormClips.find(c=>c.id==='dorm-07').box,dorm.bounds);
 let partial=0;
 for(let j=0;j<nav.height;j++)for(let i=0;i<nav.width;i++){
  const center=pt(i*32+16,j*32+16);
  assert.equal(tiledNavClass(nav,...center),book.navigation.cells[j*nav.width+i]);
  assert.equal(tiledFootFree(nav,...center),tiledFootFree(old,...center));
  const x0=Math.max(i*32,west),z0=Math.max(j*32,north),x1=Math.min(i*32+32,east),z1=Math.min(j*32+32,south);
  if(x0>=x1||z0>=z1||book.navigation.cells[j*nav.width+i]===2)continue;
  const mid=pt((x0+x1)/2,(z0+z1)/2);assert.ok(tiledFootFree(old,...mid));assert.ok(!tiledFootFree(nav,...mid));partial++;
 }
 assert.equal(partial,29);assert.equal(dorm.playableInterior,undefined);
});

test('W and D stop before the southern and western faces, and old feet may slide or leave but never enter deeper',()=>{
 for(const [exterior,bad,slide,deep,far] of [
  [[2064,3760],[2064,3745.63],[2076,3745.63],[2064,3744.25],[2064,north-5]],
  [[1583,3696],[1598.4,3696],[1598.4,3689],[1599.5,3696],[east+5,3696]]
 ]){
  const [out,oldStop,along,inside,through]=[exterior,bad,slide,deep,far].map(x=>pt(...x));
  assert.ok(tiledFootFree(nav,...out));assert.equal(tiledNavClass(nav,...oldStop),0);
  assert.ok(tiledLineClear(old,out,oldStop));assert.ok(!tiledShellClear(nav,out,oldStop));
  assert.ok(tiledLineClear(nav,oldStop,out));assert.ok(tiledLineClear(nav,oldStop,along));
  assert.ok(!tiledShellClear(nav,oldStop,inside));assert.ok(!tiledShellClear(nav,oldStop,through));
 }
});

test('A* turns around 07 southwest inside a legal cell; the signed southern hairpin stays open',()=>{
 const a=pt(west-1,south-2),b=pt(west+2,south+1);
 assert.ok(tiledFootFree(nav,...a)&&tiledFootFree(nav,...b));assert.ok(!tiledLineClear(nav,a,b));
 const route=tiledSubcellRoute(nav,a,[b]);assert.equal(route.length,2);assert.ok(tiledLineClear(nav,a,route[0]));assert.ok(tiledLineClear(nav,route[0],b));
 const [sign,bend,target]=[[2576,3472],[2576,3792],[2320,3792]].map(p=>pt(...p));
 assert.ok(tiledLineClear(nav,sign,bend));assert.ok(tiledLineClear(nav,bend,target));
 assert.deepEqual(tiledSubcellRoute(nav,sign,[bend,target]),[bend,target]);assert.equal(tiledNavClass(nav,...pt(2320,3760)),2);
});
