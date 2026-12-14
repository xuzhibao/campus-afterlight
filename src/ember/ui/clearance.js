import {FIXED_DT} from '../core/sim-engine.js';
import {clearanceReason} from '../core/obstacles.js';

const inSight = frame=>Object.values(frame.map.barriers)
  .filter(b=>b.lastSeenTick===frame.meta.tick);

// Only after terrain picking has ruled out a roof. Snap the Float32 camera
// round-trip noise at a cell edge, retaining the half-open survey bounds.
export function barrierAt(frame,nav,pos) {
  const index=(value,origin)=>Math.floor((value-origin+1e-5)/nav.cell);
  const i=index(pos.x,nav.origin[0]), j=index(pos.z,nav.origin[1]);
  return inSight(frame).find(b=>b.cell[0]===i && b.cell[1]===j);
}

export function clearanceStatus(frame,factionId,selected,clickedId) {
  const {units}=frame.entities;
  const engineer=selected.map(id=>units[id]).find(u=>u?.kind==='engineer' && u.factionId===factionId);
  const sites=inSight(frame);
  const site=clickedId ? sites.find(b=>b.id===clickedId) :
    sites.find(b=>b.id===engineer?.clearance?.barrierId) ?? sites[0];
  if (!site) return null;
  const task=Object.values(units).find(u=>u.factionId===factionId && u.clearance?.barrierId===site.id)?.clearance;
  const reason=clearanceReason(frame,factionId,engineer?.id,site.id);
  const label=task ? (task.approaching ? '赶赴现场' : '清障 '+(task.remainingTicks*FIXED_DT).toFixed(1)+'s') : site.name;
  const help=site.name+' · 现场作业 '+site.clearTicks*FIXED_DT+' 秒，清除后回收建材 '+site.salvageScrap+'。';
  return {site,engineerId:engineer?.id,task,reason,label,help};
}

export function dispatchClearance(card,append,request,radio) {
  if (!card) return;
  if (card.reason) return radio(card.reason);
  if (append) return radio('清障需单独派工，请松开 Shift 再下令。');
  request('DEMOLISH_STRUCTURE',{structureId:card.site.id},result=>{
    if (result.ok) radio('工程班组已接令 · '+card.site.name+'。调离班组将中止作业。');
  },card.engineerId);
}
