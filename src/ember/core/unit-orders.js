import { fieldReport } from './team-log.js';
import { tiledFootFree, tiledLineClear, tiledSubcellRoute } from '../tiled-campus.js';
import { refreshPowerGraph } from './power-graph.js';
import { castHero } from './hero-skills.js';
import { targets, clear as inReach, metres as distance } from './combat.js';
import { cancelRetrofit, affordable, cancelConstruction, engineerAssignment } from './blueprint-system.js';
import { canObserve } from './fog-of-war.js';
import { tickLogistics } from './logistics.js';
import { navigationFor, cancelClearance } from './obstacles.js';

const fail = (code,message) => ({ok:false,code,message});
const ok = () => ({ok:true});
const feet = ({x,z}) => [x,z];
const direct = (state,u) => state.factions[u.factionId].controlMode==='hero' &&
  state.factions[u.factionId].heroEntityId===u.id;

function cellOf(nav, [x,z]) {
  return Math.floor((x-nav.origin[0])/nav.cell) + nav.width*Math.floor((z-nav.origin[1])/nav.cell);
}
function centre(nav,i) {
  return [nav.origin[0]+(i%nav.width+.5)*nav.cell,
    nav.origin[1]+(Math.floor(i/nav.width)+.5)*nav.cell];
}

// Deterministic cardinal traversal; exact subcell shell corners and the final
// click are kept. A shortcut must pass the same supercover test as every edge.
export function route(nav, start, goal) {
  if (!tiledFootFree(nav,...goal)) return null;
  if (tiledLineClear(nav,start,goal)) return [goal];
  const first=cellOf(nav,start), end=cellOf(nav,goal);
  if (first===end) {
    const local=tiledSubcellRoute(nav,start,[goal]);
    return local?.every((p,i)=>tiledLineClear(nav,i?local[i-1]:start,p)) ? local : null;
  }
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

// A move vector takes the helm. An empty HERO_CONTROL explicitly
// hands it back. During direct movement the hero's macro queue is suspended;
// other units keep stepping. Rejoin from current feet, never from a stale pose.
export function controlHero(state,nav,{factionId,actorId,payload}) {
  const hero=state.entities.units[actorId], faction=state.factions[factionId];
  if (hero.kind!=='hero' || actorId!==faction.heroEntityId) {
    return fail('NOT_HERO','直控呼号不符，请接通本队英雄。');
  }
  const {moveVec,aimPos}=payload;
  if (!Object.keys(payload).length) {
    if (hero.orders[0]?.points>0) {
      const path=route(nav,feet(hero),hero.path[0]);
      if (!path) return fail('UNREACHABLE','原路线受阻，请退回通道后交接。');
      hero.path.splice(0,1,...path);
      hero.orders[0].points+=path.length-1;
    }
    faction.controlMode='macro';
    hero.moveVec={x:0,z:0};
    delete hero.focusId;
    return ok();
  }
  if (!direct(state,hero) && !moveVec) return fail('NOT_DIRECT','直控频道关闭，请先接入英雄。');
  if (payload.castSlot) {
    if (!direct(state,hero)) return fail('NOT_DIRECT','战技频道关闭，请先接入直控。');
    const result=castHero(state,nav,hero,payload);
    if (!result.ok) return result;
  }
  if (aimPos) {
    hero.aimPos=aimPos;
    // Returning the reticle to the hero releases a direct target lock.
    if (aimPos.x===hero.x && aimPos.z===hero.z) delete hero.focusId;
  } else if (!direct(state,hero)) hero.aimPos={x:hero.x,z:hero.z};
  if (moveVec) {
    const length=Math.max(1,Math.hypot(moveVec.x,moveVec.z));
    hero.moveVec={x:moveVec.x/length,z:moveVec.z/length};
  }
  faction.controlMode='hero';
  return ok();
}

function targetOf(state,nav,factionId,{order,targetId}) {
  const {structures,units}=state.entities;
  const unit=units[targetId], structure=structures[targetId];
  if(order==='capture') {
    // Strategic coordinates are public terrain. Ownership and progress aren't.
    const zone=state.map.zones[targetId];
    return zone?.captureTicks>0 && zone.captureRadius>0 ? zone : null;
  }
  if(order==='follow') return unit?.factionId===factionId && unit.hp>0 ? unit : null;
  if(order==='repair') return structure?.factionId===factionId && structure.hp>0 ? structure : null;
  if(order==='attack_move') {
    const enemy=unit??structure;
    if (enemy?.hp>0 && state.factions[factionId].diplomacy[enemy.factionId]==='hostile' &&
        canObserve(state,nav,factionId,enemy)) return enemy;
  }
  return null;
}

// The lead unit lands on the selected point. A half-cell wing contracts
// beside walls; no follower receives a slot on the other side of a shell.
const formation=[[0,0],[-1,0],[1,0],[0,1],[0,-1]];
function station(nav,target,slot) {
  // Catch a moving leader first; spread out when the leader halts.
  if (!slot || target.moveVec?.x || target.moveVec?.z) return target;
  const [dx,dz]=formation[slot%formation.length];
  for (const spacing of [3.2,1.6]) {
    const point={x:target.x+dx*spacing,z:target.z+dz*spacing};
    if (tiledFootFree(nav,point.x,point.z) && tiledLineClear(nav,feet(target),feet(point))) return point;
  }
  return target;
}
function approach(nav,start,target,slot) {
  const point=station(nav,target,slot);
  const path=route(nav,start,feet(point));
  return !path && point!==target ? route(nav,start,feet(target)) : path;
}

function retreatRoute(state,nav,factionId,start,slot) {
  const roots=state.map.powerGraph.nodes.filter(n=>n.factionId===factionId && n.connected && n.root);
  const origin={x:start[0],z:start[1]};
  for (const n of roots.sort((a,b)=>distance(origin,a)-distance(origin,b))) {
    const path=approach(nav,start,n,slot);
    if(path) return path;
  }
  return null;
}

// Validate all routes before committing even the first unit's new queue.
// A job's points count marks its boundary in the flat path projected to HUD.
export function orderUnits(state,nav,{factionId,payload}) {
  const {unitIds,order,targetId,targetPos,queue}=payload;
  nav=navigationFor(nav,state.factions[factionId].barrierMemory);
  const target=targetId ? targetOf(state,nav,factionId,payload) : targetPos;
  if (targetId && !target) return fail('NO_TARGET','目标不在视野或无法接收指令，请重新侦察。');
  const plans=[];
  for (const id of unitIds) {
    const u=state.entities.units[id];
    if (!Object.hasOwn(state.entities.units,id) || u.factionId!==factionId || !(u.hp>0)) {
      return fail('NOT_OWNER','该班组不受调度，请选择己方在场班组。');
    }
    if (direct(state,u)) {
      if (unitIds.length!==1 || order!=='attack_move' || !targetId || queue) {
        return fail('DIRECT_ONLY','英雄已接入直控，请先交还指挥权。');
      }
      if (!inReach(nav,u,target,u.range)) return fail('RANGE','目标超出射程，请靠近后锁定。');
      u.focusId=targetId;
      return ok();
    }
    if (order==='follow' && id===targetId) return fail('SELF','无法跟随自身，请改选友队。');
    if (order==='repair' && (target.construction || u.kind!=='engineer' || !(u.repairRate>0) || !(target.hp<target.maxHp))) {
      return fail('NO_REPAIR','请调工程班组抢修受损的己方工事。');
    }
    const append=queue&&u.orders.length>0;
    const start=append&&u.path.length?u.path.at(-1):feet(u);
    const slot=order==='repair'||(order==='attack_move' && targetId)?0:plans.length;
    const path=order==='retreat' ? retreatRoute(state,nav,factionId,start,slot) : approach(nav,start,target,slot);
    if(!path) return fail('UNREACHABLE','落点被封锁，请改选可通行区域。');
    plans.push({u,path,append,slot});
  }
  const cancelledSites=[];
  let refund=0;
  for(const {u,path,append,slot} of plans) {
    if (u.kind==='engineer') {
      const site=engineerAssignment(state,u.id);
      if (site?.construction && !queue) {
        cancelledSites.push(site.id);
        refund+=cancelConstruction(state,site);
      }
      cancelRetrofit(state,u.id);
      cancelClearance(u);
    }
    // A posted truck stays posted. An explicit district order reopens its run.
    if (u.transport) u.transport.auto = order==='capture';
    if (!append) { u.orders=[]; u.path=[]; }
    u.path.push(...path);
    u.orders.push({order,points:path.length,slot,...(targetId?{targetId}:{})});
  }
  return cancelledSites.length ? {ok:true,refund,cancelledSites} : ok();
}

export function quickOrder(state,nav,{factionId,actorId,payload}) {
  if (!direct(state,state.entities.units[actorId])) {
    return fail('NOT_DIRECT','协同频道关闭，请切入英雄直控。');
  }
  const unitIds=Object.values(state.entities.units)
    .filter(u=>u.factionId===factionId&&u.kind!=='hero'&&u.hp>0).map(u=>u.id);
  if(!unitIds.length) return fail('NO_SQUAD','没有在场班组，请改用英雄行动。');
  const action=payload.order==='follow_hero' ? {order:'follow',targetId:actorId}
    : payload.order==='retreat_safe' ? {order:'retreat'} : {order:'attack_move',targetId:payload.targetId};
  return orderUnits(state,nav,{factionId,payload:{unitIds,...action}});
}

function directMove(nav,u,budget) {
  const dx=u.moveVec.x*budget, dz=u.moveVec.z*budget;
  if(!dx&&!dz) return;
  // Slide against solid geometry using the very same supercover as macro paths.
  for(const [x,z] of [[u.x+dx,u.z+dz],[u.x+dx,u.z],[u.x,u.z+dz]]) {
    if((x!==u.x || z!==u.z) && tiledFootFree(nav,x,z) && tiledLineClear(nav,feet(u),[x,z])) {
      u.x=x; u.z=z;
      return;
    }
  }
}

function complete(u) {
  const job=u.orders.shift();
  u.path.splice(0,job.points);
}

function walk(u,budget) {
  while (u.path.length && budget>0) {
    const [x,z]=u.path[0], d=Math.hypot(x-u.x,z-u.z);
    if (d>budget) {
      u.x+=(x-u.x)*budget/d;
      u.z+=(z-u.z)*budget/d;
      return;
    }
    u.x=x; u.z=z;
    budget-=d;
    u.path.shift();
    const job=u.orders[0];
    if (job && --job.points===0) {
      if (job.targetId) return;
      complete(u);
    }
  }
}

// A moving target can disappear behind a wall. Never follow live positions from
// shroud, and never cut straight to the next queued leg on early completion.
function resume(nav,u) {
  complete(u);
  if (!u.path.length || tiledLineClear(nav,feet(u),u.path[0])) return;
  const path=route(nav,feet(u),u.path[0]);
  if(!path) {u.path=[];u.orders=[];return;}
  u.path.splice(0,1,...path);
  u.orders[0].points+=path.length-1;
}

function stepJob(state,nav,u,dt) {
  const job=u.orders[0];
  if (job?.order==='attack_move' && !job.targetId) {
    return targets(state,nav,u.factionId,u,u.range).length>0;
  }
  if(!job?.targetId) return false;
  const target=targetOf(state,nav,u.factionId,job);
  if(!target) { resume(nav,u); return true; }
  if(job.order==='capture') {
    if (target.ownerFactionId===u.factionId) {
      if (u.transport && job.points) return false;
      resume(nav,u);
      return true;
    }
    return !job.points || (!job.slot && inReach(nav,u,target,target.captureRadius));
  }
  if(job.order==='repair') {
    if (!inReach(nav,u,target,u.repairRange)) return false;
    const resources=state.factions[u.factionId].resources;
    const hp=Math.min(target.maxHp-target.hp,u.repairRate*dt);
    const cost=u.repairScrap*hp/u.repairRate;
    const shortage=affordable(state,u.factionId,{scrap:cost});
    if (!shortage) {
      resources.scrap=Math.round((resources.scrap-cost)*1e6)/1e6;
      target.hp+=hp;
    }
    if(target.hp>=target.maxHp || shortage) resume(nav,u);
    return true;
  }
  const follow=job.order==='follow';
  const destination=follow ? station(nav,target,job.slot) : target;
  if (inReach(nav,u,destination,follow?(job.slot?1:2):u.range)) {
    if(follow && u.orders.length>1) resume(nav,u);
    return true;
  }
  const endpoint=u.path[job.points-1];
  if (!endpoint || Math.hypot(destination.x-endpoint[0],destination.z-endpoint[1])>1) {
    const path=approach(nav,feet(u),target,job.slot);
    if (!path) {resume(nav,u);return true;}
    u.path.splice(0,job.points,...path);
    job.points=path.length;
  }
  return false;
}

function claim(state,nav,zone,factionId) {
  zone.ownerFactionId=factionId;
  fieldReport(state,factionId,'ZONE_CAPTURED',zone.name+'已接管',zone);
  zone.captureProgress=1;
  zone.capturingFactionId=null;
  zone.captureElapsed=0;
  if (zone.production>0) {
    const graph=state.map.powerGraph;
    graph.nodes=graph.nodes.filter(n=>n.zoneId!==zone.id);
    graph.nodes.push({id:'zone:'+zone.id,zoneId:zone.id,factionId,x:zone.x,z:zone.z,
      production:zone.production,load:0,root:true});
    refreshPowerGraph(state,nav);
  }
}

function capture(state,nav,zone,units) {
  const here=units.filter(u=>u.hp>0 && inReach(nav,u,zone,zone.captureRadius));
  const taking=here.find(u=>!direct(state,u)&&u.orders[0]?.order==='capture'&&u.orders[0].targetId===zone.id &&
    !engineerAssignment(state,u.id)?.construction);
  if (!taking || taking.factionId===zone.ownerFactionId || here.some(u=>u.factionId!==taking.factionId)) {
    zone.captureElapsed=0;
    zone.capturingFactionId=null;
    zone.captureProgress=zone.ownerFactionId?1:0;
    return;
  }
  if (taking.factionId!==zone.capturingFactionId) {
    zone.capturingFactionId=taking.factionId;
    zone.captureElapsed=0;
  }
  zone.captureProgress=++zone.captureElapsed/zone.captureTicks;
  if(zone.captureElapsed>=zone.captureTicks) claim(state,nav,zone,taking.factionId);
}

export function tickOrders(state,nav,dt) {
  const units=Object.values(state.entities.units);
  tickLogistics(state,nav,route);
  const speed=u=>u.speed*(u.slowTicks>0 ? .5 : 1);
  for(const u of units) {
    if(!(u.hp>0) || (u.kind==='engineer' && engineerAssignment(state,u.id)?.construction)) continue;
    const partner=state.entities.units[u.escortWith];
    const budget=dt*(partner ? Math.min(speed(u),speed(partner)) : speed(u));
    if (direct(state,u)) directMove(nav,u,budget);
    else if (!stepJob(state,nav,u,dt)) walk(u,budget);
  }
  for(const zone of Object.values(state.map.zones)) if(zone.captureTicks>0) capture(state,nav,zone,units);
}
