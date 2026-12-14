import {siteStatus} from './worksite.js';
import {teamRequest} from '../core/team-orders.js';

function takesPriority({type,payload},frame) {
  if (type==='UNIT_ORDER') return payload.unitIds.some(id=>{
    const unit=frame.entities.units[id];
    return unit?.kind==='vanguard' || unit?.kind==='engineer';
  });
  return type==='SQUAD_QUICK_ORDER' || type==='BUILD_BLUEPRINT' || type==='DEMOLISH_STRUCTURE' ||
    (type==='MODIFY_BLUEPRINT_SLOT' && !!payload.targetStructureId);
}

// This desk tracks input receipts only. A settled player transmission is the
// sole authority to launch a plan, even if its original callback was lost when
// a paused match closed. Opening the journal never invokes a tool.
export function defenseDesk({client,factionId,frame,submit}) {
  let pending, superseded;
  function issue(command) {
    const result=submit(command);
    if(!result.ok) return result;
    if(command.type==='SEND_TEAM_CHAT' && command.payload.targetAgentId==='adjutant') {
      pending=result.seq;
    } else if(takesPriority(command,frame())) {
      if(pending) superseded=pending;
      client.cancel();
    }
    return result;
  }
  function settle(results) {
    if(!results.length) return;
    const snapshot=frame(), log=snapshot.factions[factionId].eventLog;
    const own=results.filter(r=>r.factionId===factionId);
    if(own.some(r=>r.seq===pending)) pending=undefined;
    const fresh=log.findLast(e=>e.tick===snapshot.meta.tick && teamRequest(e) && !e.dispatch && !e.reply &&
      own.some(r=>r.ok && r.seq===e.seq));
    if(!fresh) return;
    if(fresh.seq===superseded) return Promise.resolve({ok:false,seq:fresh.seq,code:'CANCELLED'});
    return client.turn(fresh.seq);
  }
  return {submit:issue,settle,queued:()=>pending};
}

export function defenseTicket(frame,id) {
  const {eventLog,resources}=frame.factions[id];
  const original=eventLog.findLast(e=>teamRequest(e) && (e.dispatch || e.reply));
  if(!original) return null;
  const {dispatch,reply}=original;
  const receipt=dispatch??reply;
  const slip=(stage,text)=>({stage,text,seq:original.seq});
  if(receipt.status==='pending') return slip('queued',dispatch?'调令入队 · 等候班组签收':'回报入队 · 等候接收');
  if(receipt.status==='rejected') return slip('alert',receipt.message);
  if(!dispatch) {
    const note=eventLog.find(e=>e.seq===reply.seq);
    return note?.kind==='alert'?slip('alert','布防受阻 · 查看上方警报'):slip('report','副官已回报 · 查看本队电文');
  }
  if(!dispatch.structureId) return slip('order','护卫已接令 · 点击坐标定位');
  const site=frame.entities.structures[dispatch.structureId];
  if(!site || site.factionId!==id || site.hp<=0) return slip('closed','原工事已撤离阵地');
  if(site.construction) {
    const card=siteStatus(frame,id,[site.id]);
    if(site.construction.stalled) return slip('alert',card.duty+' · '+card.rate+' · 可撤工');
    return slip('building','施工 '+card.progress+' · '+card.eta+' · 建材 −'+dispatch.spent.scrap);
  }
  return slip(site.powered?'online':'alert',site.blueprint.name+(site.powered?'已接电':'已竣工 · 尚未通电')+
    ' · '+resources.powerUsed+'/'+resources.powerProduced);
}
