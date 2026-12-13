import {buildingWalkTarget} from './tiled-south-approach.js';
import {tiledDoorReachable,tiledFootFree} from './tiled-campus.js';

// In R277 a building footprint can have an exterior inspection point without an interior.
export function tiledBuildingOrders(nav,b,player){
 const target=buildingWalkTarget(nav,b,player);
 const near=tiledDoorReachable(nav,b,player);
 const rows=[];
 if(near)rows.push(['enter',b.openFloors===1?'进入一楼':'推门进入']);
 else if(target&&tiledFootFree(nav,target[0],target[2]))rows.push(b.playableInterior?['door','前往门口']:['outside','前往楼外步道']);
 rows.push(['focus','查看楼体']);
 if(b.id==='dining-01'&&b.playableInterior){
  if(near)rows.push(['search','搜寻楼层物资'],['brace','加固门板（废料×2）']);
  rows.push(['mark','标记门口']);
 }
 return rows;
}
