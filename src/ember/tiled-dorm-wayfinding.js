// A local note from the south arcade. The canopy and paired leaves are native
// R277 layer 2 / #513 O1236; no room state or distant unit is queried here.
import {tiledDoorReachable} from './tiled-campus.js';

export const DORM_APPROACH_COPY = Object.freeze({
  landmark: '南廊 · 雨棚下的双扇门',
  look: '抬眼看门廊',
});
export const DORM_APPROACH_REACH = 16;

// Section mark for the projecting eave: a thin drip lip above a recessed
// pair of leaves. One ink, no white tile, halo or arrow. Chrome owns the name.
export const EAVE_ROUTE_MARK = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" focusable="false" shape-rendering="crispEdges"><path fill="currentColor" d="M3 3h10v1H3zM2 4h12v1H2zM1 5h14v2h-2V6H3v1H1zM4 7h8v1H4zM4 8h1v5H4zM7 8h1v5H7zM11 8h1v5h-1zM3 13h10v1H3z"/></svg>';

export function dormApproachInSightline(nav,building,player){
  return building?.id==='dorm-08' && player.z>=building.bounds[3] &&
    tiledDoorReachable(nav,building,player,DORM_APPROACH_REACH);
}
