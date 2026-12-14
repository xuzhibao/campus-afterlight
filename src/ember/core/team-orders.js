// A player transmission reserves at most one action and one answer. Pending
// claims live in the command queue; settled claims live in the 40-line log.
// The projection below never keeps a second queue, timer or success flag.
export const teamRequest=e=>e.type==='SEND_TEAM_CHAT' && e.kind==='player' && e.targetAgentId==='adjutant';
const slot=type=>type==='SEND_TEAM_CHAT'?'reply':'dispatch';
const fail=(code,message)=>({ok:false,code,message});

function links(log,pending,id,requestSeq) {
  const result={};
  for(const e of log) {
    if(e.requestSeq!==requestSeq) continue;
    const {seq,tick,type,code,text,missing,structureId,spent,pos}=e;
    result[slot(type)]={seq,tick,type,status:code?'rejected':'accepted',
      ...(code?{code,message:text}:{}),...(missing?{missing}:{}),
      ...(structureId?{structureId,spent}:{}),...(pos?{pos}:{})};
  }
  for(const c of pending) {
    if(c.factionId!==id || c.payload.requestSeq!==requestSeq) continue;
    const {seq,tick,type}=c;
    result[slot(type)]={seq,tick,type,status:'pending'};
  }
  return result;
}

export function teamProjection(log,pending,id) {
  return log.map(e=>teamRequest(e)?{...e,...links(log,pending,id,e.seq)}:e);
}

export function checkTransmission(meta,log,cmd) {
  const {seq,tick,type,factionId,payload:{requestSeq}}=cmd;
  const entry=log.find(e=>e.seq===requestSeq && teamRequest(e));
  if((!meta.humanSeats && factionId!==meta.hostFactionId) || !entry || entry.tick>meta.tick || requestSeq>=seq || tick!==meta.tick+1) {
    return fail('STALE_REQUEST','调令已过期或尚未接通，请重新发报。');
  }
  const claims=links(log,meta.commands.pending,factionId,requestSeq);
  const key=slot(type),prior=claims[key];
  // A retransmission reports the existing ticket; it never mints another.
  if(prior?.type===type) return {ok:true,seq:prior.seq,tick:prior.tick};
  if(entry.superseded) return cancelledOrder();
  if(prior || claims.reply) return fail('REQUEST_USED','该调令已有回执，请另发新令。');
  if(key==='reply' && claims.dispatch?.status==='pending') {
    return fail('AWAIT_SETTLEMENT','行动正在排队，请等候现场回执。');
  }
}

export function guardAssignment(state,id,{unitIds,order,queue}) {
  const guard=state.entities.units[unitIds[0]];
  if(unitIds.length!==1 || guard?.factionId!==id || guard.kind!=='vanguard' || guard.hp<=0 ||
     !['capture','move'].includes(order) || queue) {
    return fail('NO_SQUAD','请指定己方在场护卫前往防区。');
  }
  if(guard.path.length || guard.orders.length || guard.escortWith) {
    return fail('SQUAD_BUSY','护卫正在执行任务，请等待班组归队。');
  }
}

// UI can stop a computation immediately; the command batch below remains
// authoritative when there is no UI at all (pause, archive and late tools).
export function takesPriority({type,payload,factionId},frame) {
  if(payload.requestSeq) return false;
  if(type==='UNIT_ORDER') return payload.unitIds.some(id=>{
    const unit=frame.entities.units[id];
    return unit?.factionId===(factionId??frame.meta.hostFactionId) && ['vanguard','engineer'].includes(unit.kind);
  });
  return type==='SQUAD_QUICK_ORDER' || type==='BUILD_BLUEPRINT' || type==='DEMOLISH_STRUCTURE' ||
    (type==='MODIFY_BLUEPRINT_SLOT' && !!payload.targetStructureId);
}

export const cancelledOrder=()=>fail('CANCELLED','指挥员已接管本次布防。');

// Due commands are sorted by sequence. Only open requests preceding the
// last manual order are displaced; already signed receipts remain historical.
export function supersededRequests(state,due,id=state.meta.hostFactionId) {
  const last=due.findLast(c=>c.factionId===id && takesPriority(c,state));
  if(!last) return;
  const log=state.factions[id].eventLog;
  const done=new Set(log.map(e=>e.requestSeq));
  const cancelled=new Set();
  for(const e of log) {
    if(teamRequest(e) && e.seq<last.seq && !done.has(e.seq)) cancelled.add(e.seq);
  }
  for(const c of due) {
    if(c.factionId===id && c.seq<last.seq && c.type==='SEND_TEAM_CHAT' &&
       c.payload.targetAgentId==='adjutant') cancelled.add(c.seq);
  }
  return cancelled;
}
