import { tiledFootFree, tiledLineClear, tiledSubcellRoute } from '../tiled-campus.js';
import { refreshPowerGraph } from './power-graph.js';

const fail = (code, message, missing) => missing === undefined
  ? {ok:false,code,message} : {ok:false,code,message,missing};
const ok = () => ({ok:true});
const id = value => typeof value === 'string' && value.length > 0;
// Whitelist the serializable subset used by this stage. Transport metadata,
// callbacks, and cyclic payloads have no place on the replay tape.
function readPayload(type, input) {
  if (type === 'UNIT_ORDER') {
    const {unitIds, order, targetPos, queue=false} = input;
    if (!Object.keys(input).every(k => ['unitIds','order','targetPos','queue'].includes(k)) ||
        !Array.isArray(unitIds) || !unitIds.length || !unitIds.every(id) ||
        new Set(unitIds).size !== unitIds.length || typeof queue !== 'boolean' ||
        order !== 'move' || !Number.isFinite(targetPos?.x) || !Number.isFinite(targetPos?.z)) return null;
    return {unitIds:[...unitIds], order, targetPos:{x:targetPos.x,z:targetPos.z}, queue};
  }
  if (type === 'DEMOLISH_STRUCTURE' && id(input.structureId)) return {structureId:input.structureId};
  if (type === 'SET_PAUSED' && typeof input.paused === 'boolean') return {paused:input.paused};
  return null;
}
const bySequence = (a,b) => a.seq - b.seq || (a.factionId < b.factionId ? -1 : 1);

// Commands are owned by the world, not by the input device. Sequence numbers
// are monotone per faction; arrivals within one tick can be out of order.
export class CommandQueue {
  #meta;
  constructor(world) { this.#meta = world.meta; }

  enqueue(command) {
    const meta = this.#meta;
    if (!command || !Number.isSafeInteger(command.seq) || command.seq < 1 ||
        !Number.isSafeInteger(command.tick) || !id(command.actorId) ||
        !id(command.factionId) || !id(command.type) || !command.payload ||
        typeof command.payload !== 'object' || Array.isArray(command.payload)) {
      return fail('BAD_COMMAND','指令不完整，请重新选择班组和目标。');
    }
    if (command.tick <= meta.tick) return fail('STALE_TICK','行动时刻已过，请重发。');
    const {seq,tick,actorId,factionId,type} = command;
    const {pending,lastSeq} = meta.commands;
    if ((lastSeq[factionId] ?? 0) >= seq ||
        pending.some(c => c.seq === seq && c.factionId === factionId)) {
      return fail('DUPLICATE','电台已登记此编号，请勿重复发送。');
    }
    const payload = readPayload(type,command.payload);
    if (!payload) return fail('BAD_COMMAND','无法辨认指令，请重选行动与落点。');
    pending.push({seq,tick,factionId,actorId,type,payload});
    return {ok:true,seq,tick};
  }

  get size() { return this.#meta.commands.pending.length; }
}

function cellOf(nav, [x,z]) {
  return Math.floor((x-nav.origin[0])/nav.cell) + nav.width*Math.floor((z-nav.origin[1])/nav.cell);
}
function centre(nav,i) {
  return [nav.origin[0]+(i%nav.width+.5)*nav.cell,
    nav.origin[1]+(Math.floor(i/nav.width)+.5)*nav.cell];
}

// Deterministic cardinal traversal; exact subcell shell corners and the final
// click are kept. A shortcut must pass the same supercover test as every edge.
function route(nav, start, goal) {
  if (!tiledFootFree(nav,...goal)) return null;
  if (tiledLineClear(nav,start,goal)) return [goal];
  const first=cellOf(nav,start), end=cellOf(nav,goal);
  const parent = new Int32Array(nav.width*nav.height).fill(-1);
  const frontier = [first];
  parent[first]=first;
  for (const i of frontier) {
    if(i===end) break;
    const p = i === first ? start : centre(nav,i);
    for(const j of [i-nav.width,i-1,i+1,i+nav.width]) {
      if (j<0 || j>=parent.length || parent[j]!==-1 ||
          Math.abs(i%nav.width-j%nav.width)>1) continue;
      const next = j === end ? goal : centre(nav,j);
      if(!tiledLineClear(nav,p,next)) continue;
      parent[j]=i;
      frontier.push(j);
    }
  }
  if(parent[end] === -1) return null;
  const points=[goal];
  for(let i=parent[end]; i!==first; i=parent[i]) points.push(centre(nav,i));
  points.reverse();
  const path = [];
  let from = start;
  for(let j=1; j<points.length; j++){
    if(tiledLineClear(nav,from,points[j])) continue;
    from=points[j-1];
    path.push(from);
  }
  path.push(goal);
  const result=tiledSubcellRoute(nav,start,path);
  return result?.every((p,i)=>tiledLineClear(nav,i?result[i-1]:start,p)) ? result : null;
}

function orderUnits(state, nav, {factionId,payload}) {
  const {unitIds,targetPos,queue} = payload;
  const destinations = [];
  for (const unitId of unitIds) {
    const unit = state.entities.units[unitId];
    if (!Object.hasOwn(state.entities.units,unitId) || unit.factionId !== factionId || !(unit.hp>0)) {
      return fail('NOT_OWNER','该班组不受调度，请选择己方在场班组。');
    }
    const start = (queue && unit.path.length) ? unit.path.at(-1) : [unit.x,unit.z];
    const path = route(nav,start,[targetPos.x,targetPos.z]);
    if(!path) return fail('UNREACHABLE','落点被封锁，请改选可通行区域。');
    destinations.push([unit,queue ? unit.path.concat(path) : path]);
  }
  for(const [unit,path] of destinations) unit.path=path;
  return ok();
}

function demolish(state, nav, {factionId,payload:{structureId}}) {
  const structures = state.entities.structures;
  if (!id(structureId) || !Object.hasOwn(structures,structureId) ||
      structures[structureId].factionId !== factionId) {
    return fail('NOT_OWNER','无法拆除此工事，请选己方设施。');
  }
  const structure = structures[structureId];
  if(structure.kind === 'beacon') return fail('CORE','校核灯塔正在维持主网，请改选外围设施。');
  const graph = state.map.powerGraph;
  graph.nodes = graph.nodes.filter(n => n.structureId !== structureId);
  delete structures[structureId];
  const refund = (structure.scrapCost ?? 0) * .75;
  state.factions[factionId].resources.scrap += refund;
  refreshPowerGraph(state,nav);
  return {ok:true,refund};
}

function execute(state,nav,cmd) {
  const {factionId,actorId,type,payload}=cmd;
  const actor=state.entities.units[actorId];
  if (!Object.hasOwn(state.factions,factionId) || !Object.hasOwn(state.entities.units,actorId) ||
      actor.factionId!==factionId || !(actor.hp>0)) {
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
  switch(type) {
    case 'UNIT_ORDER': return orderUnits(state,nav,cmd);
    case 'DEMOLISH_STRUCTURE': return demolish(state,nav,cmd);
    default: return fail('UNKNOWN_COMMAND','无法辨认指令，请重选行动。');
  }
}

export function resolveCommands(state,nav) {
  const queue=state.meta.commands, next=state.meta.tick+1;
  // SET_PAUSED is a host lifecycle signal, not a gameplay action. Freeze
  // normal orders in place while the clock is stopped, including those due
  // this very tick. A later control sequence never cancels a reserved order.
  const due=queue.pending.filter(c=>c.tick===next).sort(bySequence);
  const results=[];
  function settle(cmd) {
    const {seq,factionId}=cmd;
    queue.lastSeq[factionId]=Math.max(queue.lastSeq[factionId] ?? 0,seq);
    results.push({seq,factionId,...execute(state,nav,cmd)});
  }
  for(const cmd of due) if(cmd.type==='SET_PAUSED') settle(cmd);
  if(!state.meta.paused) {
    for(const cmd of due) if(cmd.type!=='SET_PAUSED') settle(cmd);
  }
  queue.pending=queue.pending.filter(c=>c.tick>next || (state.meta.paused&&c.type!=='SET_PAUSED'));
  return results;
}
