// The simulation owns the journal. Never copy a raw command, unauthorised
// target or pending work into a team transmission.
export const MAX_TEAM_TEXT=240, TEAM_LOG_LIMIT=40;

export function readTeamChat(input) {
  const {text,targetAgentId}=input;
  if(typeof text!=='string' || !text.trim() || Array.from(text).length>MAX_TEAM_TEXT ||
     /[\u0000-\u001f\u007f]/u.test(text) ||
     (targetAgentId!==undefined && !['adjutant','player'].includes(targetAgentId))) return null;
  return {text:text.trim(),...(targetAgentId ? {targetAgentId} : {})};
}

function append(side,entry) {
  const log=side.eventLog;
  log.push(entry);
  if(log.length>TEAM_LOG_LIMIT) log.shift();
}

export function fieldReport(state,factionId,type,text,{x,z,id}) {
  append(state.factions[factionId],{tick:state.meta.tick,seq:0,type,kind:'report',text,pos:{x,z},
    ...(type==='COMMISSIONED'?{structureId:id}:{})});
}

const orders={move:'前往标定位置',attack_move:'向目标推进',follow:'跟随友军',
  capture:'接管据点',repair:'抢修工事',retreat:'撤回供电线'};
const quick={focus_target:'集中火力',follow_hero:'跟随英雄',retreat_safe:'撤回供电线'};

export function recordReceipt(state,cmd,result,caretaker=false) {
  const {factionId,tick,seq,type,payload:p}=cmd;
  if (type==='SET_PAUSED' || !Object.hasOwn(state.factions,factionId)) return;
  const side=state.factions[factionId],receipt={tick,seq,type};
  if(caretaker) receipt.caretaker=true;
  if(p.requestSeq) receipt.requestSeq=p.requestSeq;
  if(!result.ok) {
    const {code,message,missing}=result;
    append(side,{...receipt,kind:'alert',code,text:message,...(missing?{missing}: {})});
    return;
  }
  if(type==='SEND_TEAM_CHAT') {
    append(side,{...receipt,kind:p.alert?'alert':p.targetAgentId==='player'?'report':'player',...p});
    return;
  }
  const order=(text,at)=>append(side,{...receipt,kind:'order',text,...(at?{pos:{x:at.x,z:at.z}}:{})});
  switch(type) {
    case 'BUILD_BLUEPRINT': {
      const site=state.entities.structures[result.structureId];
      if(p.requestSeq) {
        receipt.structureId=site.id;
        receipt.spent={...result.spent};
      }
      order(site.blueprint.name+'开工 · 建材 −'+result.spent.scrap,site);
      break;
    }
    case 'MODIFY_BLUEPRINT_SLOT':
      if(p.targetStructureId) order('改装班组已派出',state.entities.structures[p.targetStructureId]);
      else order('蓝图已入册 · '+result.custom.name);
      break;
    case 'UNIT_ORDER':
      order(orders[p.order],p.order==='capture'?state.map.zones[p.targetId]:p.targetPos);
      break;
    case 'SQUAD_QUICK_ORDER': order(quick[p.order]); break;
    case 'HERO_CONTROL':
      // Aiming and continuous movement are not new tactical decisions.
      if(p.castSlot) order(state.entities.units[cmd.actorId].skills[p.castSlot].name+'已发动');
      else if(!Object.keys(p).length) order('已交还宏观指挥');
      else if(p.moveVec && !p.moveVec.x && !p.moveVec.z) order('英雄已接管，原地待命');
      break;
    case 'ALLOCATE_BEACON':
      order('灯塔已调频 · 维生 '+p.lifeSupport+' / 工业 '+p.overdrive+' / 广域 '+p.beacon);
      break;
    case 'DEMOLISH_STRUCTURE':
      order(result.barrierId?'清障班组已派出':'工事已撤 · 建材 +'+result.refund);
      break;
    case 'RESOLVE_EVENT': order('广播记录已封存 · '+result.tags.join(' / ')); break;
  }
}
