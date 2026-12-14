import { tiledLineClear } from '../tiled-campus.js';
import { BLUEPRINTS, blueprintStats, cancelRetrofit, engineerAssignment } from './blueprint-system.js';
import { resolveDamage } from './combat-math.js';
import { canObserve } from './fog-of-war.js';
import { refreshPowerGraph } from './power-graph.js';

export const metres = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
export const clear = (nav,a,b,range) => metres(a,b)<=range+1e-10 &&
  tiledLineClear(nav,[a.x,a.z],[b.x,b.z]);
export const bodies = state => [...Object.values(state.entities.units),...Object.values(state.entities.structures)];

export function trace(state,kind,factionId,source,end,radius=0,totalTicks=6) {
  state.entities.effects.push({
    kind,factionId,from:{x:source.x,z:source.z},x:end.x,z:end.z,radius,totalTicks,remainingTicks:totalTicks
  });
}

// Only live, directly observed enemies can be locked. A stale building in
// shroud is useful for planning, never for tracking or combat.
export function targets(state,nav,factionId,origin,range) {
  const diplomacy=state.factions[factionId].diplomacy;
  return bodies(state).filter(b=>b.hp>0 && diplomacy[b.factionId]==='hostile' &&
    clear(nav,origin,b,range) && canObserve(state,nav,factionId,b))
    .sort((a,b)=>metres(origin,a)-metres(origin,b));
}

// A cover has to stand in the incoming segment immediately ahead of infantry.
// The actual reduction and all bypass rules belong to resolveDamage.
function protectedFront(state,from,target) {
  if (!['hero','vanguard','engineer','logistics'].includes(target.kind)) return false;
  const dx=from.x-target.x, dz=from.z-target.z, length=Math.hypot(dx,dz);
  if (!length) return false;
  return Object.values(state.entities.structures).some(cover=>{
    if (cover.kind!=='cover' || cover.construction || !(cover.hp>0) || metres(cover,target)>3) return false;
    const x=cover.x-target.x, z=cover.z-target.z;
    const along=(x*dx+z*dz)/length;
    return along>0 && along<length && Math.abs(x*dz-z*dx)/length<=BLUEPRINTS.chassis.cover.footprint/2;
  });
}

export function removeStructure(state,nav,structure) {
  if (structure.retrofit) cancelRetrofit(state,structure.retrofit.engineerId);
  const graph=state.map.powerGraph;
  graph.nodes=graph.nodes.filter(n=>n.structureId!==structure.id);
  delete state.entities.structures[structure.id];
  refreshPowerGraph(state,nav);
}

export function damage(state,nav,source,target,spec) {
  const hit=resolveDamage(source,target,{...spec,frontCover:protectedFront(state,source,target)});
  target.hp=hit.hp;
  target.shield=hit.shield;
  // The short hero pulse is spent first, then the grid layer, then passive
  // protection. A later expiry may withdraw only its own unspent remainder.
  const pulse=target.temporaryShield??0;
  if (pulse) target.temporaryShield=Math.max(0,pulse-hit.shieldDamage);
  if (target.industrialShield) {
    target.industrialShield=Math.max(0,target.industrialShield-Math.max(0,hit.shieldDamage-pulse));
  }
  if (target.hp>0) return;
  if (Object.hasOwn(state.entities.structures,target.id)) {
    removeStructure(state,nav,target);
    return;
  }
  target.orders=[];
  target.path=[];
  if (target.transport?.cargo) target.transport.phase='stranded';
  delete target.focusId;
  delete target.pendingPulse;
  cancelRetrofit(state,target.id);
  if (target.kind==='hero') {
    state.factions[target.factionId].controlMode='macro';
    target.moveVec={x:0,z:0};
    target.respawnTicks=500;
  }
}

function redeploy(state,u) {
  const stations=state.map.powerGraph.nodes.filter(n=>n.factionId===u.factionId && n.root && n.connected);
  const station=stations.sort((a,b)=>metres(u,a)-metres(u,b))[0];
  if (!station) return;
  u.x=station.x;
  u.z=station.z;
  u.aimPos={x:u.x,z:u.z};
  u.hp=u.maxHp;
  u.energy=u.maxEnergy;
  u.respawnTicks=0;
}

// Advance previous work once, only after all lifecycle signals for this tick.
// A duration of N includes the application tick and expires before tick N+1.
export function beginCombatTick(state,nav,dt) {
  state.entities.effects=state.entities.effects.filter(effect=>--effect.remainingTicks>0);
  let restore=false;
  for(const b of bodies(state)) {
    if (b.drainTicks>0 && --b.drainTicks===0) restore=true;
    if (b.slowTicks>0) b.slowTicks--;
    if (b.exposeTicks>0) b.exposeTicks--;
    if (b.overdriveTicks>0 && --b.overdriveTicks===0) {
      b.shield=Math.max(0,b.shield-b.temporaryShield);
      b.temporaryShield=0;
      b.overdriveRate=1;
    }
    if (b.kind==='hero') {
      for(const key of Object.keys(b.cooldowns)) if (b.cooldowns[key]>0) b.cooldowns[key]--;
      if (b.respawnTicks>1) b.respawnTicks--;
      else if (b.respawnTicks===1) redeploy(state,b);
      if (b.hp>0 && b.energy<b.maxEnergy) {
        b.energy=Math.min(b.maxEnergy,Math.round((b.energy+b.energyRegen*dt)*1e6)/1e6);
      }
    }
    const faction=state.factions[b.factionId];
    if (b.attackCooldown>0) b.attackCooldown=Math.max(0,b.attackCooldown-(b.overdriveRate??1));
    if (b.cooldownTicks>0 && b.powered) {
      const rate=faction.powerRate*(b.overdriveRate??1)*(b.gridRate??1)*(b.industrialRate??1);
      b.cooldownTicks=Math.max(0,b.cooldownTicks-rate);
    }
  }
  if (restore) refreshPowerGraph(state,nav);
}

function fireUnit(state,nav,u) {
  if (!(u.hp>0 && u.damage>0 && u.range>0) || u.attackCooldown>0 || u.clearance) return;
  if (u.kind==='engineer' && engineerAssignment(state,u.id)?.construction) return;
  const faction=state.factions[u.factionId];
  const direct=faction.heroEntityId===u.id && faction.controlMode==='hero';
  const job=u.orders[0];
  if (!direct && (['move','retreat','repair'].includes(job?.order) || (!job && u.path.length))) return;
  const locked=direct ? u.focusId : job?.order==='attack_move' ? job.targetId : null;
  if (direct && !locked) return;
  const choices=targets(state,nav,u.factionId,u,u.range);
  const enemy=locked ? choices.find(b=>b.id===locked) : choices[0];
  if(!enemy) {
    if(direct) delete u.focusId;
    return;
  }
  trace(state,'strike',u.factionId,u,enemy);
  damage(state,nav,u,enemy,{kind:'kinetic',damage:u.damage,delivery:'direct'});
  u.attackCooldown=u.attackTicks;
}

function fireStructure(state,nav,tower) {
  if (!(tower.hp>0 && tower.powered && tower.blueprint) || tower.cooldownTicks>0) return;
  const stat=blueprintStats(tower.blueprint);
  const {factionId}=tower;
  if (stat.trigger==='sonic' && !state.entities.effects.some(e=>
    e.kind==='sonic_wave' && e.factionId===factionId && e.remainingTicks===e.totalTicks &&
    (clear(nav,tower,e,stat.range)||clear(nav,tower,e.from,stat.range)))) return;
  const guard=stat.effect==='harden', sonic=stat.effect==='sonic';
  const hit=new Set();
  let origin=tower;
  while(hit.size<stat.maxTargets) {
    const choices=guard
      ? Object.values(state.entities.units).filter(u=>u.factionId===factionId && u.hp>0 &&
          u.shield<u.maxShield && clear(nav,origin,u,stat.range)).sort((a,b)=>metres(origin,a)-metres(origin,b))
      : targets(state,nav,factionId,origin,stat.range);
    const target=choices.find(b=>!hit.has(b.id));
    if(!target) break;
    hit.add(target.id);
    trace(state,guard?'guard':sonic?'sonic_wave':'arc_chain',factionId,origin,target);
    if(guard) target.shield=Math.min(target.maxShield,target.shield+stat.damage);
    else damage(state,nav,tower,target,{kind:stat.effect,damage:stat.damage,delivery:stat.delivery});
    origin=target;
  }
  if (hit.size) tower.cooldownTicks=stat.cooldownTicks;
}

export function tickCombat(state,nav) {
  for(const u of Object.values(state.entities.units)) fireUnit(state,nav,u);
  for(const tower of Object.values(state.entities.structures)) fireStructure(state,nav,tower);
}
