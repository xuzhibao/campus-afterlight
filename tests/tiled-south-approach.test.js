import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {prepareTiledWorld,tiledFootFree,worldFromPixel,pixelFromWorld,tiledLineClear,tiledNavClass} from '../src/ember/tiled-campus.js';
import {buildingWalkTarget} from '../src/ember/tiled-south-approach.js';
import {tiledBuildingOrders} from '../src/ember/tiled-building-orders.js';
import {teachingWallNotice,tiledFootPlace} from '../src/ember/tiled-place-name.js';

const read=id=>JSON.parse(readFileSync(new URL('../public/ember-campus/tiled-r277/'+id+'.json',import.meta.url)));
const world=prepareTiledWorld(read('r277-world'),read('buildings'),read('game-bindings'));
const nav=world.nav,buildings=world.buildings.filter(b=>b.clusterId==='teaching-south');
const foot=(u,v)=>{const [x,z]=worldFromPixel(u,v);return {x,z}};
const cell=([x,z])=>Math.floor((z-nav.origin[1])/nav.cell)*nav.width+Math.floor((x-nav.origin[0])/nav.cell);
const pick=(b,p)=>buildingWalkTarget(nav,b,p);
const px=([x,,z])=>pixelFromWorld(x,z).map(n=>+n.toFixed(2));
const reachable=new Set([cell([world.start.x,world.start.z])]);
for(const n of reachable){
 const x=n%88,y=Math.floor(n/88);
 for(const [i,j] of [[x,y-1],[x,y+1],[x+1,y],[x-1,y]])
  if(i>=0&&j>=0&&i<88&&j<120&&nav.grid[j*88+i]!==2)reachable.add(j*88+i);
}

test('all six closed south roofs route to the outdoor campus, never either sealed light well',()=>{
 assert.equal(buildings.length,6);assert.equal(reachable.size,6448);
 const p=foot(1520,1552);
 for(const b of buildings){
  const target=pick(b,p),[x,,z]=target;
  assert.ok(tiledFootFree(nav,x,z)&&reachable.has(cell([x,z])),b.id);
  assert.equal(b.playableInterior,false);
  assert.deepEqual(tiledBuildingOrders(nav,b,p).map(x=>x[0]),['outside','focus']);
  if(/-rear-|-atrium-/.test(b.id)){
   assert.ok(!reachable.has(cell([b.entrance[0],b.entrance[2]])));
   assert.deepEqual(px(target),[1520,1430.4]);
   assert.ok(tiledLineClear(nav,[p.x,p.z],[x,z]));
   for(const [from,to] of [[[1488,912],[1488,976]],[[1000,1168],[1072,1168]],[[2020,1264],[1968,1264]]]){
    assert.deepEqual(px(pick(b,foot(...from))),to);
   }
  }else assert.equal(target,b.entrance);
 }
 const reseated=['r277-visual-northeast-nursery-rear-1','r277-visual-teaching-north-rear-1'];
 for(const b of world.buildings.filter(b=>b.clusterId!=='teaching-south'&&!reseated.includes(b.id)))assert.equal(pick(b,p),b.entrance);
});

test('an isolated foot cannot issue an outside order through a sealed wall from any courtyard',()=>{
 const b=buildings[0];let isolated=0;
 for(let i=0;i<nav.grid.length;i++){
  if(nav.grid[i]===2||reachable.has(i))continue;
  const p=foot((i%88)*32+16,Math.floor(i/88)*32+16);
  assert.equal(pick(b,p),null);assert.deepEqual(tiledBuildingOrders(nav,b,p),[['focus','查看楼体']]);isolated++;
 }
 assert.equal(isolated,36);
});
test('public steps name the real teaching wall including its recessed slow strip; no courtyard or plaza relabel',()=>{
 const counts={},before=nav.grid.slice();
 for(let i=0;i<nav.grid.length;i++){
  const p=foot((i%88)*32+16,Math.floor(i/88)*32+16),name=tiledFootPlace(world,p);
  if(!name.startsWith('南教学楼'))continue;
  assert.ok(reachable.has(i)&&tiledFootFree(nav,p.x,p.z));
  assert.equal(teachingWallNotice(world,p),name+'｜楼门封闭，沿外墙巡察');
  const side=name.split(' · ')[1];counts[side]=(counts[side]??0)+1;
 }
 assert.deepEqual(counts,{'北侧':26,'南侧':28,'西侧':12,'东侧':12});
 const p=foot(1520,1430.4);assert.equal(tiledNavClass(nav,p.x,p.z),1);
 assert.equal(tiledFootPlace(world,p),'南教学楼 · 南侧');
 for(const p of [foot(1392,1232),foot(1616,1232),foot(1504,1520),foot(1520,1165),...world.tactical])assert.equal(teachingWallNotice(world,p),undefined);
 assert.deepEqual(nav.grid,before);
});

test('nursery rear approaches stay on the exterior circuit; both existing wing targets are intact',()=>{
 const nursery=world.buildings.filter(b=>b.clusterId==='northeast-nursery');
 const rear=nursery.find(b=>b.id.endsWith('-rear-1'));
 assert.equal(nursery.length,3);assert.deepEqual(px(rear.entrance),[2320,400]);
 for(const u of [2256,2288,2320,2352])for(const v of [400,432]){
  const p=foot(u,v);
  assert.ok(tiledFootFree(nav,p.x,p.z)&&!reachable.has(cell([p.x,p.z])));
  for(const b of nursery)assert.deepEqual(tiledBuildingOrders(nav,b,p),[['focus','查看楼体']]);
  assert.equal(teachingWallNotice(world,p),undefined);
 }
 for(const [from,to] of [[[2320,848],[2320,592]],[[2416,112],[2352,112]],[[2032,368],[2064,368]],[[2672,368],[2608,368]]]){
  const p=foot(...from);
  for(const b of nursery){
   const target=pick(b,p),[x,,z]=target;
   assert.ok(!b.playableInterior&&tiledFootFree(nav,x,z)&&reachable.has(cell([x,z])));
   assert.deepEqual(tiledBuildingOrders(nav,b,p).map(x=>x[0]),['outside','focus']);
   if(b===rear){assert.deepEqual(px(target),to);assert.ok(tiledLineClear(nav,[p.x,p.z],[x,z]));}
   else assert.equal(target,b.entrance);
   assert.match(teachingWallNotice(world,{x,z}),/^东北育苗楼 · [东西南北]侧｜楼门封闭，沿外墙巡察$/);
  }
 }
});
test('nursery wall labels require a shared external face; preserve the trial rows, sorting apron and road stub',()=>{
 const sides=new Set(),before=nav.grid.slice();
 for(let i=0;i<nav.grid.length;i++){
  const p=foot((i%88)*32+16,Math.floor(i/88)*32+16),name=tiledFootPlace(world,p);
  if(!name.startsWith('东北育苗楼'))continue;
  assert.ok(reachable.has(i)&&tiledFootFree(nav,p.x,p.z));
  assert.ok([i-1,i+1,i-88,i+88].some(j=>nav.grid[j]===2&&j>=4*88+65&&j<=17*88+80));
  sides.add(name.split(' · ')[1]);
 }
 assert.equal(sides.size,4);
 for(const [u,v] of [[2320,848],[2448,656],[2672,400],[2336,624],[2032,944]])assert.equal(teachingWallNotice(world,foot(u,v)),undefined);
 assert.deepEqual(nav.grid,before);
});

test('north rear roof never walks into either sealed light well and preserves the original wing approaches',()=>{
 const north=world.getBuilding('r277-visual-teaching-north-rear-1');
 const before=nav.grid.slice();
 assert.deepEqual(px(north.entrance),[1392,336]);
 for(const u of [1392,1616]){
  const well=foot(u,336);
  assert.ok(tiledFootFree(nav,well.x,well.z)&&!reachable.has(cell([well.x,well.z])));
  assert.deepEqual(tiledBuildingOrders(nav,north,well),[['focus','查看楼体']]);
 }
 for(const [from,to,side] of [
  [[1504,720],[1504,566.4],'南侧'],[[1560,112],[1504,112],'北侧'],
  [[1008,368],[1072,368],'西侧'],[[2000,368],[1968,368],'东侧'],
 ]){
  const p=foot(...from),target=pick(north,p),[x,,z]=target;
  assert.deepEqual(px(target),to);
  assert.ok(reachable.has(cell([x,z]))&&tiledFootFree(nav,x,z)&&tiledLineClear(nav,[p.x,p.z],[x,z]));
  assert.deepEqual(tiledBuildingOrders(nav,north,p).map(x=>x[0]),['outside','focus']);
  assert.equal(teachingWallNotice(world,{x,z}),north.name+' · '+side+'｜楼门封闭，沿外墙巡察');
 }
 assert.deepEqual(nav.grid,before);
});

test('the blocked north exhibition joint remains look-only; every offered exterior order is on the 6448-cell campus',()=>{
 const hall=world.getBuilding('r277-visual-east-exhibition-north-hall-1');
 assert.equal(tiledNavClass(nav,hall.entrance[0],hall.entrance[2]),2);
 assert.deepEqual(tiledBuildingOrders(nav,hall,foot(2400,880)),[['focus','查看楼体']]);
 assert.equal(world.buildings.length,33);
 for(const from of world.tactical)for(const b of world.buildings){
  const actions=tiledBuildingOrders(nav,b,from);
  if(!actions.some(([key])=>key==='outside'||key==='door'))continue;
  const [x,,z]=pick(b,from);
  assert.ok(reachable.has(cell([x,z]))&&tiledFootFree(nav,x,z),b.id);
 }
});
