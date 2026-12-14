import { resolveEvent } from './campaign-events.js';
import { readBlueprintPayload, executeBlueprint, cancelConstruction, demolitionRefund } from './blueprint-system.js';
import { controlHero, orderUnits, quickOrder, route } from './unit-orders.js';
import { removeStructure } from './combat.js';
import { settlePower } from './power-graph.js';
import { startClearance } from './obstacles.js';
import { readTeamChat, recordReceipt } from './team-log.js';
import { checkTransmission, guardAssignment, supersededRequests, cancelledOrder, teamRequest } from './team-orders.js';
import { defenseBudget } from './defense-preview.js';

const fail = (code, message, missing) => missing === undefined
  ? {ok:false,code,message} : {ok:false,code,message,missing};
const ok = () => ({ok:true});
const id = value => typeof value === 'string' && value.length > 0;
// Whitelist the serializable subset used by this stage. Transport metadata,
// callbacks, and cyclic payloads have no place on the replay tape.
function readPayload(type, input) {
  // Only these three existing game actions may answer a player transmission.
  // The original parsers still own every movement, cost and chat field.
  if(Object.hasOwn(input,'requestSeq')) {
    const {requestSeq,...body}=input;
    if(!Number.isSafeInteger(requestSeq) || requestSeq<1 ||
       !['UNIT_ORDER','BUILD_BLUEPRINT','SEND_TEAM_CHAT'].includes(type)) return null;
    const alert=body.alert;
    if(type==='SEND_TEAM_CHAT') {
      if(body.targetAgentId!=='player' || (alert!==undefined && typeof alert!=='boolean')) return null;
      delete body.alert;
    }
    const payload=readPayload(type,body);
    return payload && {...payload,requestSeq,...(alert?{alert:true}:{})};
  }
  const fields = (...keys) => Object.keys(input).every(k=>keys.includes(k));
  const point = p => Number.isFinite(p?.x) && Number.isFinite(p.z);
  const copy = p => ({x:p.x,z:p.z});
  if (type === 'SEND_TEAM_CHAT' && fields('text','targetAgentId')) return readTeamChat(input);
  if (type === 'HERO_CONTROL') {
    const {moveVec,aimPos,castSlot,audioMod}=input;
    if (!fields('moveVec','aimPos','castSlot','audioMod') || ('moveVec' in input && !point(moveVec)) ||
        ('aimPos' in input && !point(aimPos))) return null;
    const p={};
    if ('castSlot' in input) {
      if (!['Q','E','R','Shift'].includes(castSlot)) return null;
      p.castSlot=castSlot;
    }
    if ('audioMod' in input) {
      if (castSlot!=='R' || !Number.isFinite(audioMod?.rms) ||
          !['bass','high','sustain'].includes(audioMod.band) || typeof audioMod.beat!=='boolean') return null;
      p.audioMod={rms:Math.max(0,Math.min(1,audioMod.rms)),band:audioMod.band,beat:audioMod.beat};
    }
    if (moveVec) p.moveVec=copy(moveVec);
    if (aimPos) p.aimPos=copy(aimPos);
    return p;
  }
  if (type === 'SQUAD_QUICK_ORDER') {
    const {order,targetId}=input;
    if (order==='focus_target' && fields('order','targetId') && id(targetId)) return {order,targetId};
    if (['follow_hero','retreat_safe'].includes(order) && fields('order')) return {order};
    return null;
  }
  if (type === 'UNIT_ORDER') {
    const {unitIds, order, targetPos, targetId, queue=false} = input;
    if (!Array.isArray(unitIds) || !unitIds.length || !unitIds.every(id) ||
        new Set(unitIds).size !== unitIds.length || typeof queue !== 'boolean') return null;
    const p={unitIds:[...unitIds],order,queue};
    if (['move','attack_move'].includes(order) && fields('unitIds','order','targetPos','queue') &&
        point(targetPos)) return {...p,targetPos:copy(targetPos)};
    if (['attack_move','capture','follow','repair'].includes(order) &&
        fields('unitIds','order','targetId','queue') && id(targetId)) return {...p,targetId};
    if (order==='retreat' && fields('unitIds','order','queue')) return p;
    return null;
  }
  if (type === 'RESOLVE_EVENT') {
    const {eventId,choiceId}=input;
    return fields('eventId','choiceId') && id(eventId) && id(choiceId) ? {eventId,choiceId} : null;
  }
  if (type === 'ALLOCATE_BEACON') {
    const {lifeSupport,overdrive,beacon}=input;
    if (!fields('lifeSupport','overdrive','beacon') || ![lifeSupport,overdrive,beacon].every(Number.isSafeInteger)) return null;
    return {lifeSupport,overdrive,beacon};
  }
  if (type === 'BUILD_BLUEPRINT' || type === 'MODIFY_BLUEPRINT_SLOT') return readBlueprintPayload(type,input);
  if (type === 'DEMOLISH_STRUCTURE' && fields('structureId') && id(input.structureId)) return {structureId:input.structureId};
  if (type === 'SET_PAUSED' && typeof input.paused === 'boolean') return {paused:input.paused};
  return null;
}
const bySequence = (a,b) => a.seq - b.seq || (a.factionId < b.factionId ? -1 : 1);

// Commands are owned by the world, not by the input device. Sequence numbers
// are monotone per faction; arrivals within one tick can be out of order.
export class CommandQueue {
  #meta;
  #factions;
  #rival;
  #seats;
  constructor(world,rival,seats) {
    this.#meta=world.meta;
    this.#factions=world.factions;
    this.#rival=rival;
    this.#seats=seats;
  }

  enqueue(command,seat) {
    const meta = this.#meta;
    if (!command || !Number.isSafeInteger(command.seq) || command.seq < 1 ||
        !Number.isSafeInteger(command.tick) || !id(command.actorId) ||
        !id(command.factionId) || !id(command.type) || !command.payload ||
        typeof command.payload !== 'object' || Array.isArray(command.payload)) {
      return fail('BAD_COMMAND','指令不完整，请重新选择班组和目标。');
    }
    if (command.tick <= meta.tick) return fail('STALE_TICK','行动时刻已过，请重发。');
    const {seq,tick,actorId,factionId,type} = command;
    if ((meta.humanSeats && (!this.#seats || seat!==this.#seats)) ||
        !Object.hasOwn(this.#factions,factionId) || (this.#rival?.id===factionId && seat!==this.#rival)) {
      return fail('NO_AUTHORITY','此呼号属于对方阵营，请切回己方频道。');
    }
    const {pending,lastSeq} = meta.commands;
    if ((lastSeq[factionId] ?? 0) >= seq ||
        pending.some(c => c.seq === seq && c.factionId === factionId)) {
      return fail('DUPLICATE','电台已登记此编号，请勿重复发送。');
    }
    const payload = readPayload(type,command.payload);
    if (!payload) return fail('BAD_COMMAND','无法辨认指令，请重选行动与落点。');
    const clean={seq,tick,factionId,actorId,type,payload};
    if(payload.requestSeq) {
      const prior=checkTransmission(meta,this.#factions[factionId].eventLog,clean);
      if(prior) return prior;
    }
    pending.push(clean);
    return {ok:true,seq,tick};
  }

  // A seat may have future work registered before a later pause or resume.
  // Human input and the adjutant both allocate from this one ledger.
  nextSequence(factionId) {
    const {pending,lastSeq}=this.#meta.commands;
    let high=lastSeq[factionId]??0;
    for (const cmd of pending) if (cmd.factionId===factionId) high=Math.max(high,cmd.seq);
    return high+1;
  }

  get size() { return this.#meta.commands.pending.length; }
}

function demolish(state,nav,cmd) {
  const {factionId,payload:{structureId}}=cmd;
  const structures = state.entities.structures;
  if (!Object.hasOwn(structures,structureId) || structures[structureId].factionId !== factionId) {
    return startClearance(state,nav,cmd,route);
  }
  const structure = structures[structureId];
  if(structure.kind === 'beacon') return fail('CORE','校核灯塔正在维持主网，请改选外围设施。');
  if (structure.construction) return {ok:true,refund:cancelConstruction(state,structure)};
  removeStructure(state,nav,structure);
  const refund = demolitionRefund(structure);
  state.factions[factionId].resources.scrap += refund;
  return {ok:true,refund};
}

function allocate(state,{factionId,payload}) {
  const {beacon}=state;
  if(beacon.ownerFactionId!==factionId) return fail('NOT_OWNER','校核灯塔尚未授权，请先取得调度权。');
  const channels=Object.values(payload);
  if(channels.some(n=>n<0||n%10!==0) || channels.reduce((a,b)=>a+b,0)!==beacon.totalCompute) {
    return fail('INVALID_SPLIT','分配总额不符，请按每档 10 点调平三条回路。');
  }
  if(beacon.cooldownTicks>0) return fail('COOLDOWN','回路尚在冷却，请等候重新合闸。',{ticks:beacon.cooldownTicks});
  beacon.alloc=payload;
  beacon.cooldownTicks=600;
  settlePower(state);
  return ok();
}

function execute(state,nav,cmd) {
  const {factionId,actorId,type,payload}=cmd;
  const actor=state.entities.units[actorId];
  if (!Object.hasOwn(state.factions,factionId) || !Object.hasOwn(state.entities.units,actorId) ||
      actor.factionId!==factionId || (type!=='SET_PAUSED' && !(actor.hp>0))) {
    return fail('NOT_OWNER','呼号不属于本阵营，请选择己方在场单位。');
  }
  if(type==='SET_PAUSED'){
    if(factionId!==state.meta.hostFactionId || typeof payload.paused!=='boolean') {
      return fail('NO_AUTHORITY','仅房主能控制会话，请联系房主。');
    }
    state.meta.paused=payload.paused;
    return ok();
  }
  if(state.meta.paused) return fail('PAUSED','会话已暂停，请恢复后再下令。');
  if(payload.requestSeq && type==='BUILD_BLUEPRINT') {
    const {ok,code,message,missing}=defenseBudget(state,factionId,payload.blueprintId);
    if(!ok) return fail(code,message,missing);
  }
  if(payload.requestSeq && type==='UNIT_ORDER') {
    const busy=guardAssignment(state,factionId,payload);
    if(busy) return busy;
  }
  switch(type) {
    case 'SEND_TEAM_CHAT': return ok();
    case 'UNIT_ORDER': return orderUnits(state,nav,cmd);
    case 'RESOLVE_EVENT': return resolveEvent(state,nav,cmd);
    case 'ALLOCATE_BEACON': return allocate(state,cmd);
    case 'HERO_CONTROL': return controlHero(state,nav,cmd);
    case 'SQUAD_QUICK_ORDER': return quickOrder(state,nav,cmd);
    case 'BUILD_BLUEPRINT':
    case 'MODIFY_BLUEPRINT_SLOT': return executeBlueprint(state,nav,cmd,route);
    case 'DEMOLISH_STRUCTURE': return demolish(state,nav,cmd);
    default: return fail('UNKNOWN_COMMAND','无法辨认指令，请重选行动。');
  }
}

export function resolveCommands(state,nav,beginTick,prepareWatch) {
  const queue=state.meta.commands, next=state.meta.tick+1;
  // SET_PAUSED is a host lifecycle signal, not a gameplay action. Freeze
  // normal orders in place while the clock is stopped, including those due
  // this very tick. A later control sequence never cancels a reserved order.
  const results=[];
  let watch;
  function settle(cmd,cancelled) {
    const {seq,factionId}=cmd;
    queue.lastSeq[factionId]=Math.max(queue.lastSeq[factionId] ?? 0,seq);
    const result=cancelled?.has(cmd.payload.requestSeq) ? cancelledOrder() : execute(state,nav,cmd);
    const caretaker=watch?.factionId===factionId && watch.seq===seq;
    if(caretaker && result.ok && cmd.type==='BUILD_BLUEPRINT') {
      state.factions[factionId].presence.caretakerBuilds++;
    }
    recordReceipt(state,cmd,result,caretaker);
    results.push({seq,factionId,...result,...(caretaker?{caretaker:true}:{})});
  }
  const controls=queue.pending.filter(c=>c.tick===next && c.type==='SET_PAUSED').sort(bySequence);
  for(const cmd of controls) settle(cmd);
  if(!state.meta.paused) {
    watch=prepareWatch?.();
    const due=queue.pending.filter(c=>c.tick===next && c.type!=='SET_PAUSED').sort(bySequence);
    beginTick();
    const displaced=new Map();
    for(const cmd of due) {
      const id=cmd.factionId;
      if(!displaced.has(id)) displaced.set(id,supersededRequests(state,due,id));
      settle(cmd,displaced.get(id));
    }
    for(const [id,cancelled] of displaced) {
      if(!cancelled?.size) continue;
      for(const e of state.factions[id].eventLog) {
        if(teamRequest(e) && cancelled.has(e.seq)) e.superseded=true;
      }
    }
  }
  queue.pending=queue.pending.filter(c=>c.tick>next || (state.meta.paused&&c.type!=='SET_PAUSED'));
  return results;
}
