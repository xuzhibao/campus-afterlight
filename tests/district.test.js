import {describe,it,expect} from 'vitest';
import {inflateSync} from 'node:zlib';
import source from '../src/campus/source-map.json';
import {makeCampusGrid} from '../src/campus/map.js';
import {DISTRICT_MODE,districtBlocksBuilding} from '../src/campus/district-map.js';
import {beginDistrictHaul,abandonDistrictHaul,districtEstimate,tickDistrict} from '../src/campus/district.js';
import {districtCargo,loadManifest,validateManifest} from '../src/campus/district-stock.js';
import {createGameState,addBuilding,addSurvivor} from '../src/sim/state.js';
import {getDef} from '../src/buildings/definitions.js';
import {getCell,occupy} from '../src/world/grid.js';
import {issueFieldOrder,tickFieldMovement,fieldRoute} from '../src/campus/field.js';
import {saveGame,readSave,restoreSave,SAVE_KEY} from '../src/persistence.js';

const raster=inflateSync(Buffer.from(source.navigation.data,'base64'));
function fresh(district=true){
 const grid=makeCampusGrid(raster,district),s=createGameState();
 const {x,z}=grid.hqTile;
 const b=addBuilding(s,'hq',getDef('hq'),x,z);
 occupy(grid,x,z,b.w,b.h,b.id);
 addSurvivor(s);
 return {grid,s};
}
const advance=(s,grid,seconds)=>{
 const n=Math.ceil(seconds*10);
 for(let i=0;i<n;i++){tickFieldMovement(s,grid,.1);tickDistrict(s,grid,.1);}
};
function localStorageWitness(){
 const keys=new Map();
 const orig=globalThis.localStorage;
 globalThis.localStorage={
  setItem(k,v){keys.set(k,v);},getItem(k){return keys.get(k)??null;},removeItem(k){keys.delete(k);},
 };
 return {keys,done(){if(orig===undefined)delete globalThis.localStorage;else globalThis.localStorage=orig;}};
}
describe('South District trial',()=>{
 it('retains the authored grid and adds real navigable walkable cells outside it',()=>{
  const {grid}=fresh();
  const {grid:old}=fresh(false);
  expect(old.size).toBe(64);
  expect(grid.size).toBe(82);
  expect(grid.hqTile).toEqual(old.hqTile);
  expect(grid.evacuationCandidates).toEqual(old.evacuationCandidates);
  expect(grid.spawnPoints.slice(0,-1)).toEqual(old.spawnPoints);
  expect(getCell(old,23,70)).toBeNull();
  expect(getCell(grid,23,70).walkable).toBe(true);
  expect(getCell(grid,43,78).staticBlocker).toBe(true);
  expect(fieldRoute(grid,{x:grid.hqTile.x-1,z:grid.hqTile.z},{x:43,z:77})).not.toBeNull();
  for(const gate of grid.district.gates) expect(districtBlocksBuilding(grid,gate.x,gate.z,1,1)).toBe(true);
 });
 it('packs balanced finite supplies without reading getters, extra keys or inherited data',()=>{
  const stock=Object.assign(Object.create({wood:99}),{food:2, water:36, fuel:-1, metal:1.2});
  Object.defineProperty(stock,'metal',{get(){throw new Error('must not read');}});
  expect(loadManifest(stock)).toEqual({food:2,water:7});
  expect(loadManifest({food:20,water:20,__proto__:{fuel:20}},1000)).toEqual({food:5,water:4});
  expect(validateManifest(JSON.parse('{"__proto__":{},"constructor":5,"food":4.1,"water":2}'))).toEqual({water:2});
 });
 it('offers a finite timber detour, or a focused load leaving the other goods behind',()=>{
  const {s,grid}=fresh();
  expect(districtCargo({food:2,wood:27},'wood')).toEqual({wood:9});
  expect(districtCargo({wood:0},'wood')).toEqual({});
  expect(beginDistrictHaul(s,grid,1,'kiosk',{target:'fuel'}).ok).toBe(false);
  const before=s.resources.wood;
  expect(beginDistrictHaul(s,grid,1,'timber').ok).toBe(true);
  advance(s,grid,48);
  expect(s.resources.wood).toBe(before+9);
  expect(s.district.stock.timber).toEqual({wood:18});
  expect(s.district.last).toContain('木材 9 入库');
 });
 it('persists a fuel-only load mid-route; a second run takes only the remaining fuel',()=>{
  const {s,grid}=fresh();
  expect(beginDistrictHaul(s,grid,1,'depot',{target:'fuel'}).ok).toBe(true);
  advance(s,grid,2);
  const storage=localStorageWitness();
  try {
   saveGame(s,1,[],DISTRICT_MODE);
   const {state:v,grid:g}=restoreSave(readSave(DISTRICT_MODE),()=>makeCampusGrid(raster,true));
   expect(v.district.haul.target).toBe('fuel');
   advance(v,g,75);
   expect(v.district.stock.depot).toEqual({metal:20,fuel:7});
   expect(beginDistrictHaul(v,g,1,'depot',{target:'fuel'}).ok).toBe(true);
   advance(v,g,75);
   expect(v.district.stock.depot).toEqual({metal:20,fuel:0});
   expect(beginDistrictHaul(v,g,1,'depot',{target:'fuel'}).ok).toBe(false);
   expect(v.district.last).toContain('燃料 7 入库');
  } finally{storage.done();}
 });
 it('opens existing district saves without altering their depleted inventories',()=>{
  const {s,grid}=fresh();
  expect(beginDistrictHaul(s,grid,1,'kiosk').ok).toBe(true);
  advance(s,grid,50);
  delete s.district.stock.timber;
  const storage=localStorageWitness();
  try {
   saveGame(s,1,[],DISTRICT_MODE);
   const {state:v}=restoreSave(readSave(DISTRICT_MODE),()=>makeCampusGrid(raster,true));
   expect(v.district.stock.kiosk).toEqual({food:9,water:12});
   expect(v.district.stock.timber).toEqual({wood:27});
  } finally{storage.done();}
 });
 it('physically searches, takes finite stock, and deposits only once back home',()=>{
  const {s,grid}=fresh();
  const {food,water}=s.resources;
  expect(beginDistrictHaul(s,grid,1,'kiosk').ok).toBe(true);
  expect(issueFieldOrder(s,grid,1,'return').ok).toBe(false);
  expect(beginDistrictHaul(s,grid,1,'depot').ok).toBe(false);
  advance(s,grid,15);
  expect(s.resources.food).toBe(food);
  advance(s,grid,15);
  expect(s.district.last).toContain('食物 5、水 4 入库');
  expect(s.resources.food).toBe(food+5);
  expect(s.resources.water).toBe(water+4);
  expect(s.district.stock.kiosk).toEqual({food:9,water:12});
  advance(s,grid,20);
  expect(s.resources.food).toBe(food+5);
  expect(s.district.deliveries).toBe(1);
 });
 it('allows a daylight turnaround and retains site inventory',()=>{
  const {s,grid}=fresh();
  expect(beginDistrictHaul(s,grid,1,'kiosk').ok).toBe(true);
  advance(s,grid,2);
  expect(abandonDistrictHaul(s,grid).ok).toBe(true);
  advance(s,grid,15);
  expect(s.survivors[0].field).toBeUndefined();
  expect(s.district.stock.kiosk).toEqual({food:14,water:16});
  expect(s.district.deliveries).toBe(0);
 });
 it('recalls an unfinished search at dusk without collecting the depot stock',()=>{
  const {s,grid}=fresh();
  const before={...s.resources};
  expect(beginDistrictHaul(s,grid,1,'depot',{duskRecall:true}).ok).toBe(true);
  advance(s,grid,12);
  expect(s.district.haul.phase).toBe('out');
  s.phase='night';
  advance(s,grid,.1);
  expect(s.district.haul).toBeNull();
  expect(s.survivors[0].field.order).toBe('return');
  expect(s.district.last).toContain('入夜撤回');
  expect(s.district.stock.depot).toEqual({metal:20,fuel:16});
  expect(s.resources).toEqual(before);
  expect(beginDistrictHaul(s,grid,1,'depot',{duskRecall:true}).ok).toBe(false);
 });
 it('permits a night haul and deposits the depot cargo only after returning',()=>{
  const {s,grid}=fresh();
  s.phase='night';
  const {metal,fuel}=s.resources;
  expect(beginDistrictHaul(s,grid,1,'depot').ok).toBe(true);
  advance(s,grid,28);
  expect(s.district.haul.phase).toBe('back');
  expect(s.resources.metal).toBe(metal);
  expect(s.resources.fuel).toBe(fuel);
  advance(s,grid,35);
  expect(s.district.stock.depot).toEqual({metal:15,fuel:12});
  expect(s.resources.metal).toBe(metal+5);
  expect(s.resources.fuel).toBe(fuel+4);
 });
 it('takes a physically different north-street approach and a shortest return',()=>{
  const {s,grid}=fresh();
  const {northVia,point}=grid.district.locations.depot;
  const fast=districtEstimate(s,grid,1,'depot','fast'),north=districtEstimate(s,grid,1,'depot','north');
  expect(north.outward).toBeGreaterThan(fast.outward);
  expect(north.back).toBe(fast.back);
  expect(beginDistrictHaul(s,grid,1,'kiosk',{routeId:'north'}).ok).toBe(false);
  expect(beginDistrictHaul(s,grid,1,'depot',{routeId:'north'}).ok).toBe(true);
  const pawn=s.survivors[0];
  expect(pawn.field.via).toEqual(northVia);
  expect(pawn.field.path).toContainEqual(northVia);
  expect(pawn.field.path.at(-1)).toEqual(point);
  expect(pawn.field.path).toContainEqual({x:43,z:73});
  let crossed=false;
  for(let i=0;i<380&&s.district.haul?.phase==='out';i++){
   advance(s,grid,.1);
   if(pawn.field.x===northVia.x&&pawn.field.z===northVia.z) crossed=true;
  }
  expect(crossed).toBe(true);
  expect(s.district.haul.phase).toBe('back');
  expect(pawn.field.via).toBeUndefined();
  expect(pawn.field.path).not.toContainEqual(northVia);
  advance(s,grid,40);
  expect(s.district.stock.depot).toEqual({metal:15,fuel:12});
 });
 it('keeps north-street intent through a mid-step save and a blocked replan',()=>{
  const {s,grid}=fresh();
  const {northVia}=grid.district.locations.depot;
  expect(beginDistrictHaul(s,grid,1,'depot',{routeId:'north'}).ok).toBe(true);
  advance(s,grid,1.1);
  expect(s.survivors[0].field.next).toBeTruthy();
  const storage=localStorageWitness();
  try{
   saveGame(s,1,[],DISTRICT_MODE);
   const saved=readSave(DISTRICT_MODE);
   const {state:v,grid:g}=restoreSave(saved,()=>makeCampusGrid(raster,true));
   const f=v.survivors[0].field;
   expect(v.district.haul.routeId).toBe('north');
   expect(f.via).toEqual(northVia);
   const cell=getCell(g,northVia.x,northVia.z);
   cell.walkable=false;
   advance(v,g,2);
   expect(f.blocked).toBe(true);
   expect(f.via).toEqual(northVia);
   expect(v.district.haul.progress).toBe(0);
   cell.walkable=true;
   advance(v,g,2);
   expect(f.path).toContainEqual(northVia);
   expect(abandonDistrictHaul(v,g).ok).toBe(true);
   expect(f.via).toBeUndefined();
   advance(v,g,30);
   expect(v.survivors[0].field).toBeUndefined();
   expect(v.district.stock.depot).toEqual({metal:20,fuel:16});
  }finally{storage.done();}
 });
 it('uses the district save slot and restores a real, loaded return without duplication',()=>{
  const {s,grid}=fresh();
  expect(beginDistrictHaul(s,grid,1,'kiosk').ok).toBe(true);
  for(let i=0;i<250&&s.district.haul?.phase!=='back';i++)advance(s,grid,.1);
  expect(s.district.haul.phase).toBe('back');
  const storage=localStorageWitness();
  try{
   saveGame(s,1,[],DISTRICT_MODE);
   expect(readSave('campus')).toBeNull();
   expect(storage.keys.has(SAVE_KEY)).toBe(false);
   const saved=readSave(DISTRICT_MODE);
   const {state:reloaded,grid:regrid}=restoreSave(saved,()=>makeCampusGrid(raster,true));
   expect(reloaded.district.haul.cargo).toEqual({food:5,water:4});
   const before=reloaded.resources.food;
   advance(reloaded,regrid,50);
   expect(reloaded.district.deliveries).toBe(1);
   expect(reloaded.resources.food).toBe(before+5);
  }finally{storage.done();}
 });
});
