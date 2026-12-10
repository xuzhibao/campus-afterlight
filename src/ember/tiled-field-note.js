import {EAST_DISTRIBUTION} from './tiled-grid-service.js';

// Original R277 scene relay. The operating position is a separate adjacent
// walking point; the scene sprite and public tactical register stay unchanged.
export const WEST_RELAY_NOTE=Object.freeze({
 id:'west-relay-255',objectId:255,layerId:4,gid:14492,
 footPx:Object.freeze([374.5,2858]),approachPx:Object.freeze([386,2858]),
 reach:2.8,name:'西侧旧中继',
});
const RECORDED=Object.freeze({site:WEST_RELAY_NOTE.id,state:'recorded'});
export function fieldNoteRecorded(state){
 const note=state?.fieldNote;
 return state?.mapId===EAST_DISTRIBUTION.mapId&&note?.site===RECORDED.site&&note?.state===RECORDED.state;
}
export function fieldNoteVisit(state,site,{outdoor=false,walkable=false}={}){
 if(!outdoor||state?.mapId!==EAST_DISTRIBUTION.mapId)return null;
 const dist=Math.hypot(state.player?.x-site.x,state.player?.z-site.z);
 const near=walkable&&dist<=WEST_RELAY_NOTE.reach;
 return {dist,near,phase:fieldNoteRecorded(state)?'recorded':near?'near':'unread'};
}
export function recordFieldNote(state,site,context){
 const visit=fieldNoteVisit(state,site,context);
 if(!visit?.near)return {changed:false,result:'out-of-reach'};
 if(visit.phase==='recorded')return {changed:false,result:'already-recorded'};
 return {changed:true,result:'recorded',record:RECORDED};
}
