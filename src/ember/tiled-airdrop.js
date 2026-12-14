import {tiledLineClear} from './tiled-campus.js';

// Match the 45 m outdoor actor labels and the original crate latch.
// Landing dispatches belong to the radio log; neither they nor the survey
// camera can turn a landing point into a current supply contact.
export const AIRDROP_REACH=5.5;
export function tiledAirdrops({player,pz},nav,outdoor){
 if(!outdoor||!pz||pz.fallenSurvivor||pz.knockoutPending)return [];
 const here=[player.x,player.z],live=[];
 for(const drop of pz.airdrops??[]){
  const d=Math.hypot(drop.x-player.x,drop.z-player.z);
  if(d>45||!tiledLineClear(nav,here,[drop.x,drop.z])||drop.looted)continue;
  // The contents stay sealed until the actual inventory transaction.
  const {id,name,x,z}=drop;
  live.push({id,name,x,z,near:d<=AIRDROP_REACH&&!pz.drivingVehicleId});
 }
 const range=o=>Math.hypot(o.x-player.x,o.z-player.z);
 return live.sort((a,b)=>range(a)-range(b)||a.id.localeCompare(b.id));
}

export function dropTarget(live,id){
 const target=id===undefined?live[0]:live.find(o=>o.id===id);
 return target?.near?target:null;
}
