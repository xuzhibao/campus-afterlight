import {BLOCKED,tiledLineClear} from '../tiled-campus.js';

// The survey is never edited. Overlay only closed cells; once the blockade
// is out of the world the original ground and every adjacent wall win.
export function navigationFor(baseNav,barriers) {
  let grid=baseNav.grid;
  for (const {cell:[i,j]} of Object.values(barriers??{})) {
    const index=j*baseNav.width+i;
    if (grid[index]===BLOCKED) continue;
    if (grid===baseNav.grid) grid=grid.slice();
    grid[index]=BLOCKED;
  }
  return grid===baseNav.grid ? baseNav : {...baseNav,grid,survey:baseNav.survey??baseNav};
}

// Both the field projection and the authoritative quote see exactly these
// surveyed contacts. A hidden change cannot be queried through a build quote.
export function observedBarriers(memory) {
  return Object.fromEntries(Object.entries(memory).filter(([,b])=>b.lastSeenTick>=0));
}

// A closed cell cannot be sighted through its centre. Look at the exposed
// face instead, ending the ray just outside it without skipping other walls.
export function seesFace(nav,[x,z],block,range) {
  const half=nav.cell/2;
  const dx=Math.sign(x-block.x)*Math.max(0,Math.abs(x-block.x)-half);
  const dz=Math.sign(z-block.z)*Math.max(0,Math.abs(z-block.z)-half);
  const distance=Math.hypot(dx,dz);
  if (!range || distance>range+1e-10) return false;
  const t=distance>1e-7 ? 1-1e-7/distance : 0;
  return tiledLineClear(nav,[x,z],[x-t*dx,z-t*dz]);
}

const fail=(code,message)=>({ok:false,code,message});
const feet=u=>[u.x,u.z];
const inReach=(nav,worker,block)=>seesFace(nav,feet(worker),block,block.workRange);

function clearanceBlocker(frame,id,workerId,blockId) {
  const seen=frame.factions[id]?.barrierMemory ?? frame.map.barriers;
  if (seen?.[blockId]?.lastSeenTick!==frame.meta.tick) {
    return fail('NO_TARGET','未找到己方工事或可见路障，请重新侦察现场。');
  }
  const u=frame.entities.units[workerId];
  if (u?.kind!=='engineer' || u.factionId!==id || !(u.hp>0)) {
    return fail('NOT_ENGINEER','清障需要工程班组，请选中己方在场工程师。');
  }
  if (u.clearance) return fail('IN_PROGRESS','工程班组正在清障，请等候交接。');
  if (u.orders.length || u.path.length || u.escortWith ||
      Object.values(frame.entities.structures).some(b=>b.retrofit?.engineerId===workerId)) {
    return fail('ENGINEER_BUSY','工程班组正在执行任务，请等候班组停步。');
  }
}

export function clearanceReason(frame,factionId,engineerId,barrierId) {
  return clearanceBlocker(frame,factionId,engineerId,barrierId)?.message ?? '';
}

function workPath(nav,worker,block,route) {
  if (inReach(nav,worker,block)) return [];
  const radius=nav.cell/2+Math.min(nav.cell,block.workRange)/2;
  const points=[[radius,0],[-radius,0],[0,radius],[0,-radius]]
    .map(([dx,dz])=>[block.x+dx,block.z+dz]);
  const distance=([x,z])=>Math.hypot(worker.x-x,worker.z-z);
  for (const end of points.sort((a,b)=>distance(a)-distance(b))) {
    if (!seesFace(nav,end,block,block.workRange)) continue;
    const path=route(nav,feet(worker),end);
    if (path) return path;
  }
  return null;
}

export function startClearance(state,nav,{factionId,actorId,seq,tick,payload:{structureId}},route) {
  const reason=clearanceBlocker(state,factionId,actorId,structureId);
  if (reason) return reason;
  const block=state.map.barriers[structureId],worker=state.entities.units[actorId];
  const path=workPath(navigationFor(nav,state.factions[factionId].barrierMemory),worker,block,route);
  if (!path) return fail('UNREACHABLE','作业面被封锁，请先打通外围通道。');
  worker.path=path;
  worker.clearance={barrierId:block.id,approaching:!!path.length,totalTicks:block.clearTicks,
    remainingTicks:block.clearTicks,seq,tick};
  return {ok:true,engineerId:actorId,barrierId:block.id,remainingTicks:block.clearTicks};
}

export function cancelClearance(worker) {
  if (worker.clearance?.approaching) worker.path=[];
  delete worker.clearance;
}

// When two crews finish in the same tick, the earlier assignment wins,
// then the same sequence/faction ordering as the command queue.
function priority(a,b) {
  return a.clearance.tick-b.clearance.tick || a.clearance.seq-b.clearance.seq ||
    (a.factionId<b.factionId ? -1 : 1);
}

export function tickClearances(state,nav) {
  const workers=Object.values(state.entities.units).filter(u=>u.clearance).sort(priority);
  let changed=false;
  for (const worker of workers) {
    const job=worker.clearance, block=state.map.barriers[job.barrierId];
    if (worker.hp<=0) {cancelClearance(worker);continue;}
    // A distant crew cannot learn about an off-screen removal until the
    // faction sees the site again. Its last surveyed route remains valid.
    if (!block) continue;
    const close=inReach(nav,worker,block);
    if (job.approaching && worker.path.length && !close) continue;
    if (!close) {cancelClearance(worker);continue;}
    if (job.approaching) {
      worker.path=[];
      job.approaching=false;
      continue;
    }
    if (--job.remainingTicks>0) continue;
    const scrap=block.salvageScrap;
    state.factions[worker.factionId].resources.scrap+=scrap;
    worker.lastClearance={barrierId:block.id,tick:state.meta.tick,scrap};
    delete state.map.barriers[block.id];
    cancelClearance(worker);
    changed=true;
  }
  return changed;
}
