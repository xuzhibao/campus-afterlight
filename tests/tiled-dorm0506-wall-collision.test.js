import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {prepareTiledWorld,tiledNavClass,tiledFootFree,tiledShellClear,tiledLineClear,worldFromPixel as pt} from '../src/ember/tiled-campus.js';

const read=f=>JSON.parse(readFileSync(new URL('../public/ember-campus/tiled-r277/'+f,import.meta.url)));
const map=prepareTiledWorld(read('r277-world.json'),read('buildings.json'),read('game-bindings.json'));
const nav=map.nav, twins=new Set(['dorm-05','dorm-06']);
const before={...nav,dormClips:nav.dormClips.filter(c=>!twins.has(c.id))};

test('the 05/06 physical shell trims only three WALK cell corners, not a single surveyed centre',()=>{
 const clipped=[];
 for(let j=0;j<nav.height;j++)for(let i=0;i<nav.width;i++){
  const center=pt(32*i+16,32*j+16);
  assert.equal(tiledFootFree(nav,...center),tiledFootFree(before,...center));
  if(tiledNavClass(nav,...center)===2)continue;
  for(const id of twins){
   const [l,n,r,s]=map.getBuilding(id).footprintPx;
   const [w,z,e,south]=[Math.max(i*32,l),Math.max(j*32,n),Math.min((i+1)*32,r),Math.min((j+1)*32,s)];
   if(w>=e||z>=south)continue;
   const mid=pt((w+e)/2,(z+south)/2);
   assert.equal(tiledFootFree(before,...mid),true);assert.equal(tiledFootFree(nav,...mid),false);clipped.push([id,i,j]);
  }
 }
 assert.deepEqual(clipped,[['dorm-05',50,111],['dorm-05',62,111],['dorm-06',78,111]]);
});

test('the original 05 and 06 doors stay closed to walking; saved feet on the old sliver can step back out',()=>{
 for(const [id,x] of [['dorm-05',1617],['dorm-05',1996],['dorm-06',2503]]){
  const b=map.getBuilding(id);assert.equal(b.footprintPx[3],3559);assert.equal(b.playableInterior,false);
  const edge=pt(x,3559),old=pt(x,3552.04),approach=pt(x,3568);
  assert.equal(tiledFootFree(nav,...approach),true);
  assert.equal(tiledLineClear(before,approach,old),true);
  assert.equal(tiledShellClear(nav,approach,edge),false);
  assert.equal(tiledShellClear(nav,approach,old),false);
  assert.equal(tiledShellClear(nav,old,approach),true);
  assert.equal(tiledLineClear(nav,old,approach),true);
 }
 const a=pt(2576,3472),b=pt(2576,3792),c=pt(2320,3792);
 assert.equal(tiledLineClear(nav,a,b),true);assert.equal(tiledLineClear(nav,b,c),true);
});
