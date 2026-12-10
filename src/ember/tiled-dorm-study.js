import {EAST_DISTRIBUTION} from './tiled-grid-service.js';

export const DORM_STUDY=Object.freeze({
 buildingId:'dorm-08',room:'living',floor:1,prop:'study-wardrobe',reach:2.65,exitReach:1.8,
 oldBoardPx:Object.freeze([1355,3484]),
 reward:Object.freeze([Object.freeze(['book',1]),Object.freeze(['bandage',2])]),
});
const searched=Object.freeze({site:'dorm-08-study',state:'searched'});
export function dormStudySearched(state){
 return state?.mapId===EAST_DISTRIBUTION.mapId&&state.dormStudy?.site===searched.site&&state.dormStudy?.state===searched.state;
}
export function isDormStudy(scene){
 return scene?.buildingId===DORM_STUDY.buildingId&&scene.floor===DORM_STUDY.floor&&scene.roomMode===DORM_STUDY.room;
}
export function searchDormStudy(state,scene,prop,{canCarry,makeItem,commit}){
 if(state?.mapId!==EAST_DISTRIBUTION.mapId||!isDormStudy(scene)||prop?.id!==DORM_STUDY.prop||
  Math.hypot(state.player.x-prop.x,state.player.z-prop.z)>DORM_STUDY.reach)return 'out-of-reach';
 if(dormStudySearched(state))return 'already-searched';
 if(!canCarry)return 'pack-unavailable';
 const old=state.bag,previous=state.dormStudy,bag=old.slice();
 for(const [type,qty] of DORM_STUDY.reward){
  const i=bag.findIndex(row=>row.type===type&&!row.equipped&&!row.coreGear);
  if(i>=0)bag[i]={...bag[i],qty:bag[i].qty+qty};
  else bag.push(makeItem(type,qty));
 }
 state.bag=bag;state.dormStudy=searched;
 try{if(commit())return 'searched';}catch{/* restore unsaved stock */}
 state.bag=old;if(previous===undefined)delete state.dormStudy;else state.dormStudy=previous;
 return 'save-unavailable';
}
