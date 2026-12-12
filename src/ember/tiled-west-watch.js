import {WEST_RELAY_NOTE,fieldNoteRecorded,fieldNoteVisit} from './tiled-field-note.js';
import {aidCacheIssued} from './tiled-aid-cache.js';
import {dispatchRelay,relayObservation} from './tiled-relay-dispatch.js';

// The original register and cabinet issue are the two halves of the call.
// Existing saves may have collected either half first. There is no extra kit.
export const WEST_CALL = Object.freeze([1,3,2]);
export function westWatchLinked(state) {
 const r=state?.westWatch;
 return fieldNoteRecorded(state)&&aidCacheIssued(state)&&
  r?.site===WEST_RELAY_NOTE.id&&r.state==='linked'&&
  Number.isSafeInteger(r.day)&&r.day>0&&Number.isInteger(r.minute)&&r.minute>=0&&r.minute<1440;
}
export function westPhase(state) {
 if(!fieldNoteRecorded(state))return 'slip';
 if(!aidCacheIssued(state))return 'tin';
 return westWatchLinked(state)?'filed':'tune';
}
export function westBrief(stage,relay,aid) {
 switch(stage){
  case 'slip':return ['01 / 03','抄下西侧旧中继的巡检条',relay?.near?'靠近值守台，按 [E] 抄录。':'先找值班员留在机壳上的纸条。'];
  case 'tin':return ['02 / 03','到西看台取补给',aid?.phase==='full'?'背包已满，按 [I] 腾出一点地方。':aid?.near?'按 [E] 取药，记下盒盖内的刻度。':'据巡检条，校音片藏在急救铁盒里。'];
  case 'tune':return ['03 / 03','接通西侧值守台',relay?.near?'按 [E] 校音。铁盒刻度：低、高、中。':'带校音片回旧中继。受伤可按 [5] 用药。'];
 }
}
export function tuneWestCall(prefix,tone) {
 if(prefix.length===WEST_CALL.length||!Number.isInteger(tone)||tone<1||tone>3)return prefix;
 return WEST_CALL[prefix.length]===tone?[...prefix,tone]:[];
}
// One write for the signed chapter and the actual west patrol. An order
// previously sent on M continues where it was; no second technician appears.
export function linkWestWatch(state,site,context,tones,route,commit) {
 if(westPhase(state)!=='tune'||state.pz?.fallenSurvivor||state.pz?.knockoutPending||
    !site||!fieldNoteVisit(state,site,context)?.near||
    tones.length!==WEST_CALL.length||!WEST_CALL.every((n,i)=>n===tones[i]))return false;
 const tech=relayObservation(state.relayDispatch,route);
 if(!tech)return false;
 const issued=tech.stage==='waiting';
 if(issued&&!dispatchRelay(state,route))return false;
 const pending=state.relayDispatch;
 state.westWatch={site:WEST_RELAY_NOTE.id,state:'linked',day:state.pz.dayNumber,
  minute:Math.floor(state.pz.clockMinutes)%1440};
 let ok=false;
 try{
  ok=westWatchLinked(state)&&commit({issueRelay:issued});
  return ok;
 }finally{
  if(!ok){
   delete state.westWatch;
   if(issued&&state.relayDispatch===pending)delete state.relayDispatch;
  }
 }
}
