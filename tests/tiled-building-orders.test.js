import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {prepareTiledWorld,tiledDoorReachable,worldFromPixel} from '../src/ember/tiled-campus.js';
import {tiledBuildingOrders} from '../src/ember/tiled-building-orders.js';
const read=id=>JSON.parse(readFileSync(new URL('../public/ember-campus/tiled-r277/'+id+'.json',import.meta.url)));
const map=prepareTiledWorld(read('r277-world'),read('buildings'),read('game-bindings'));
const at=(px,pz)=>{const[x,z]=worldFromPixel(px,pz);return {x,z};};
const orders=(b,p)=>tiledBuildingOrders(map.nav,b,p).map(row=>row[0]);
test('closed R277 buildings keep exterior inspection but no door, indoor loot or barricade order from either face',()=>{
 for(const b of map.buildings.filter(b=>!b.playableInterior)){
  const [x,,z]=b.entrance;
  for(const p of [{x,z},{x:b.x,z:b.bounds[1]-.3},{x:b.bounds[2]+.2,z:b.z},map.start]){
   const keys=orders(b,p);
   assert.ok(keys.includes('focus'));assert.ok(keys.every(k=>['focus','outside'].includes(k)),b.id);
  }
 }
 assert.deepEqual(orders(map.getBuilding('dorm-03'),at(2032,3344)),['outside','focus']);
});
test('08 and dining use the same reachable doorway as E; looking at the wall does not make it reachable',()=>{
 assert.deepEqual(map.buildings.filter(b=>b.playableInterior).map(b=>b.id).sort(),['dining-01','dorm-08']);
 for(const id of ['dorm-08','dining-01']){
  const b=map.getBuilding(id),[x,,z]=b.entrance;
  assert.ok(orders(b,map.start).includes('door'));
  assert.ok(!orders(b,map.start).includes('enter'));
  for(const p of [{x,z},{x,z:z-3},{x,z:z+3.3},{x:b.bounds[0]-.7,z:b.z}]){
   assert.equal(orders(b,p).includes('enter'),tiledDoorReachable(map.nav,b,p));
  }
  assert.equal(orders(b,{x,z}).includes('search'),id==='dining-01');
  assert.equal(orders(b,{x,z}).includes('brace'),id==='dining-01');
 }
});
