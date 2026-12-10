import {EAST_DISTRIBUTION} from './tiled-grid-service.js';

// A newly installed campaign supply tin on the public side of the authored
// west stand. R277 #474 (behind the rail) and #355 stay purely unchanged.
export const WEST_STAND_AID=Object.freeze({
 id:'west-stand-aid',name:'西看台备用补给',item:'medkit',
 standSourceId:474,footPx:Object.freeze([456.1,2704]),approachPx:Object.freeze([438,2704]),
 reach:3.2,notice:62,
});
const issued=Object.freeze({site:WEST_STAND_AID.id,state:'issued'});

export function aidCacheIssued(state){
 const receipt=state?.aidCache;
 return state?.mapId===EAST_DISTRIBUTION.mapId&&receipt?.site===issued.site&&receipt?.state===issued.state;
}

export function aidCacheVisit(state,site,{outdoor=false,walkable=false,canCarry=false}={}){
 if(!site||!outdoor||state?.mapId!==EAST_DISTRIBUTION.mapId)return null;
 const dist=Math.hypot(state.player?.x-site.x,state.player?.z-site.z);
 const near=dist<=WEST_STAND_AID.reach&&walkable;
 return {dist,near,phase:aidCacheIssued(state)?'issued':!near?'ready':canCarry?'near':'full'};
}

// Apply one ordinary inventory row and its local receipt in the same
// synchronous save. On failure, leave both native models untouched.
export function takeAidCache(state,site,context,{makeItem,commit}){
 const visit=aidCacheVisit(state,site,context);
 if(!visit?.near)return 'out-of-reach';
 if(visit.phase==='issued')return 'already-issued';
 if(visit.phase==='full')return 'pack-unavailable';
 const previousBag=state.bag,previousReceipt=state.aidCache;
 const index=previousBag.findIndex(row=>row.type===WEST_STAND_AID.item&&!row.equipped&&!row.coreGear);
 const bag=previousBag.slice();
 if(index>=0)bag[index]={...bag[index],qty:bag[index].qty+1};
 else bag.push(makeItem(WEST_STAND_AID.item));
 state.bag=bag;state.aidCache=issued;
 try{
  if(commit())return 'issued';
 }catch{/* Preserve both previous values if local storage is unavailable. */}
 state.bag=previousBag;
 if(previousReceipt===undefined)delete state.aidCache;else state.aidCache=previousReceipt;
 return 'save-unavailable';
}
