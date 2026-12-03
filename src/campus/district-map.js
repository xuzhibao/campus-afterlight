// Geometry and navigation for the fictional south district. It adds cells
// only south of the original surveyed campus and never remaps old tile IDs.
import { GRID_SIZE, getCell } from '../world/grid.js';
import { fieldRoute } from './field.js';

export const DISTRICT_MODE = 'campus-district';
export const DISTRICT_SIZE = 82;
export const DISTRICT_LOCATIONS = Object.freeze({
  kiosk: { name: '路口补给亭', point: { x: 23, z: 70 }, footprint: [21, 71, 23, 72], accent: 0x80cdbb },
  timber: { name: '西街木料场', point: { x: 18, z: 75 }, footprint: [16, 76, 19, 78], accent: 0xdbad75 },
  depot: { name: '南街维修库', point: { x: 43, z: 77 }, footprint: [42, 78, 46, 80], accent: 0xffbd73, northVia:Object.freeze({x:45,z:68}) },
});
const road = [
  [26, 62, 28, 77],        // gate connector and first south intersection
  [22, 69, 28, 70],        // short route to the kiosk
  [29, 67, 45, 69],        // east along the border road
  [43, 70, 45, 77],        // depot frontage from the east
  [18, 75, 25, 76],        // west street and timber yard
  [29, 75, 42, 77],        // detour via the parallel street
];
const within = (x, z, [a,b,c,d]) => x >= a && x <= c && z >= b && z <= d;

export function addSouthDistrict(grid) {
  if (grid.size !== GRID_SIZE || !grid.campus) throw new Error('District requires the original campus grid');
  const gates = [26, 27, 28].map(x => ({x, z:61})).filter(p => getCell(grid,p.x,p.z)?.walkable);
  const start = { x: grid.hqTile.x - 1, z: grid.hqTile.z };
  if (!gates.some(p => fieldRoute(grid,start,p))) throw new Error('Campus-to-district gate is not connected');
  for (const {x,z} of gates) grid.cells[z][x].districtGate = true;

  const closed = () => ({type:'campus-blocker',occupiedBy:null,walkable:false,staticBlocker:true});
  grid.size = DISTRICT_SIZE;
  for (let z=0; z<grid.size; z++) {
    const row = grid.cells[z] ?? (grid.cells[z] = []);
    for (let x=row.length; x<grid.size; x++) row.push(closed());
  }
  const lanes = [];
  for (let z=62; z<grid.size; z++) for (let x=0; x<grid.size; x++) {
    if (!road.some(r => within(x,z,r))) continue;
    grid.cells[z][x] = {type:'district-street',occupiedBy:null,walkable:true,districtStreet:true};
    lanes.push({x,z});
  }
  grid.district = { lanes, gates, locations:DISTRICT_LOCATIONS };
  for (const site of Object.values(DISTRICT_LOCATIONS)) {
    if (!fieldRoute(grid,start,site.point)) throw new Error('A district salvage site is not reachable');
  }
  // One of the existing night-wave paths can approach via the depot
  // frontage; the total wave count and timings do not increase.
  grid.spawnPoints.push({x:45,z:77});
  return grid;
}

export function districtBlocksBuilding(grid, x,z,w,h) {
  return grid.district?.gates.some(p => p.x>=x && p.x<x+w && p.z>=z && p.z<z+h) ?? false;
}
