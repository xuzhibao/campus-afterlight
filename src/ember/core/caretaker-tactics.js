import {BLUEPRINTS,blueprintStats,materialGaps,engineerAssignment} from './blueprint-system.js';
import {proposeFieldBuild} from './defense-planner.js';
import {clear,metres} from './combat.js';
import {home} from './logistics.js';
import {navigationFor} from './obstacles.js';
import {route} from './unit-orders.js';

// The simulation owns the lease and the clock. There is no wall-clock poll,
// second order book or remote source of targets. Only one intent per turn.
export const caretakerTurn=elapsed=>elapsed>=0 && elapsed%40===0;
const feet=at=>[at.x,at.z];
const position=({x,z})=>({x,z});
const order=(u,order,goal)=>({actorId:u.id,type:'UNIT_ORDER',payload:{unitIds:[u.id],order,...goal}});
const idle=u=>!u.orders.length && !u.path.length && !u.escortWith && !u.clearance;

function reinforce(frame,id,survey,nav,base,threat,stats) {
  const {matchId}=frame.meta;
  const tactical={...frame,matchId,factionId:id,map:{...frame.map,survey}};
  const plans={matchId,factionId:id,customBlueprints:frame.factions[id].customBlueprints};
  const tower={...BLUEPRINTS.standards.turret,stats};
  const proposal=proposeFieldBuild(tactical,plans,base,'主站',tower);
  if(!proposal.ok) return null;
  const payload=proposal.tool.arguments;
  if(!clear(nav,payload.pos,threat,stats.range)) return null;
  return {type:'BUILD_BLUEPRINT',actorId:payload.engineerId,payload};
}

// The caller supplies exactly one immutable faction projection and its public
// survey, never WorldState. Last-seen buildings are not evidence of an attack.
export function caretakerPlan(frame,id,survey) {
  const side=frame.factions[id],duty=side?.presence;
  if(!frame.meta.started || frame.meta.frozen || frame.meta.paused || Object.keys(frame.factions).length!==1 ||
     duty?.online!==false || !Number.isSafeInteger(duty.offlineTick)) return null;
  const elapsed=frame.meta.tick-duty.offlineTick;
  if(elapsed<0) return null;
  const hero=frame.entities.units[side.heroEntityId];
  // Release held movement without discarding the suspended macro route.
  if(side.controlMode==='hero' && hero?.hp>0) return {type:'HERO_CONTROL',actorId:hero.id,payload:{}};
  if(!caretakerTurn(elapsed)) return null;

  const units=Object.values(frame.entities.units).filter(u=>u.hp>0);
  const team=units.filter(u=>u.factionId===id);
  if(!team.length) return null;
  const base=home(frame,team[0]);
  if(!base) return null;
  const nav=navigationFor(survey,frame.map.barriers);
  const available=team.filter(idle);
  const guard=available.find(u=>u.kind==='vanguard');
  const engineer=available.find(u=>u.kind==='engineer' && !engineerAssignment(frame,u.id));
  const own=Object.values(frame.entities.structures).filter(s=>s.factionId===id && s.hp>0);
  const stats=blueprintStats(BLUEPRINTS.standards.turret);
  const hostiles=units.filter(u=>side.diplomacy[u.factionId]==='hostile');
  const threat=hostiles.filter(u=>clear(nav,base,u,stats.range))
    .sort((a,b)=>metres(base,a)-metres(base,b))[0];

  // Leave enough uncommitted stock for the returning player to place a
  // standard defence. Never fund a second tower during this absence.
  if(engineer && !materialGaps(frame,id,{scrap:2*stats.scrapCost}).scrap) {
    if(threat && duty.caretakerBuilds===0 && !own.some(b=>b.kind==='turret' && metres(b,base)<=stats.range)) {
      const work=reinforce(frame,id,survey,nav,base,threat,stats);
      if(work) return work;
    }
    if(!threat) {
      const damaged=own.filter(b=>!b.construction && !b.retrofit && b.hp<b.maxHp && metres(b,base)<=stats.range)
        .sort((a,b)=>a.hp/a.maxHp-b.hp/b.maxHp);
      const repair=damaged.find(b=>!hostiles.some(enemy=>clear(nav,b,enemy,stats.range)) &&
        route(nav,feet(engineer),feet(b)));
      if(repair) return order(engineer,'repair',{targetId:repair.id});
    }
  }

  // Hold the last *observed point*, never chase a mobile id into shroud.
  // Posted guards already in reach engage using the normal combat tick.
  const goal=threat??base;
  const patrol=[guard,threat && available.find(u=>u.kind==='hero')].find(u=>u &&
    !clear(nav,u,goal,u.range) && route(nav,feet(u),feet(goal)));
  return patrol ? order(patrol,'attack_move',{targetPos:position(goal)}) : null;
}
