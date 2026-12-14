import {ZONES} from '../expansion-maps.js';
import {northPlace} from './north-watch.js';
import {dormApproachInSightline} from './tiled-dorm-wayfinding.js';
import {tiledFootPlace} from './tiled-place-name.js';

// The radio and the patrol strip share one physical fix. The camera and the
// order under the cursor can both be on the other side of campus.
export function patrolFix(world,player,northWatch,east){
 const porch=dormApproachInSightline(world.nav,world.getBuilding('dorm-08'),player);
 const north=northWatch&&northPlace(world.nav,player);
 const location=north||(east?.here==='lamp'?'东站检修步道':east?.here==='desk'?'周衡工坊':tiledFootPlace(world,player,porch));
 return {location,porch,north};
}

export function fieldSite(field){
 return field.isDungeon?'运动场 · 回声副本':ZONES.find(zone=>zone.id===field.zone).name;
}

// Autostart and a transferred tab already mounted their field during boot.
// Only a parked title has to claim the archive and mount it here. A claim
// that redirects to a newer archive leaves the report to the receiving tab.
export function enterArchive(run,field,{claim,holds,place,log}){
 if(claim){
  if(!claim())return null;
  let restored;
  try{restored=field.restore();}
  catch(error){return {ok:false,message:error.message};}
  if(!restored.ok)return restored;
 }
 if(!holds())return null;
 if(run.enter()&&!field.world.pz?.fallenSurvivor){
  const site=field.active?fieldSite(field):place();
  log('电台重连成功：当前位于'+site+'。');
 }
 return {ok:true};
}
