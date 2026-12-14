import { sightRadius } from './fog-of-war.js';

// One field order per second at most. The opening patrol competes for the
// radio, then falls back to its own line. The player can retake the link;
// this seat has no story-choice action.
export const RIVAL_START_TICK=201;
const THINK_TICKS=20, OPENING_TICKS=RIVAL_START_TICK-1, RELIEF_TICK=780;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export const rivalTurn=tick=>tick>=OPENING_TICKS && tick%THINK_TICKS===0;

// This function receives only the same frozen, single-faction projection
// consumed by a player. In particular it cannot inspect hidden coordinates.
export function rivalOrder(view) {
  const [[factionId,side]]=Object.entries(view.factions);
  const {tick}=view.meta;
  const units=Object.values(view.entities.units);
  const squad=units.find(u=>u.factionId===factionId && u.kind==='vanguard' && u.hp>0);
  const hero=view.entities.units[side.heroEntityId];
  const zones=Object.values(view.map.zones);
  const link=zones.find(zone=>zone.node);
  const bases=view.map.powerGraph.nodes.filter(n=>n.root && n.connected);

  // The decision slot owns its sequence even if earlier slots were idle.
  function order(unit,action,extra={}) {
    return {seq:1+(tick-OPENING_TICKS)/THINK_TICKS,tick:tick+1,factionId,actorId:unit.id,
      type:'UNIT_ORDER',payload:{unitIds:[unit.id],order:action,...extra}};
  }

  if (squad && link) {
    const job=squad.orders[0]?.order;
    const onDuty=job==='capture' || (!job && distance(squad,link)<=link.captureRadius);
    const wounded=squad.hp<squad.maxHp*.35;
    if (onDuty && (tick>=RELIEF_TICK || wounded)) {
      if (bases.length) return order(squad,'retreat');
      const refuge=zones.find(zone=>zone!==link);
      if (refuge) return order(squad,'move',{targetPos:{x:refuge.x,z:refuge.z}});
    }
    if (!job && !wounded && tick<RELIEF_TICK && link.ownerFactionId!==factionId) {
      return order(squad,'capture',{targetId:link.id});
    }
  }

  // Defend the feeder, never chase unobserved enemies across the campus.
  if (!hero?.hp || hero.orders.length || !bases.length) return null;
  const nearby=units.filter(u=>u.hp>0 && side.diplomacy[u.factionId]==='hostile' &&
    bases.some(base=>distance(base,u)<=sightRadius(hero)));
  const intruder=nearby.sort((a,b)=>distance(hero,a)-distance(hero,b))[0];
  if (intruder) return order(hero,'attack_move',{targetId:intruder.id});
  if (bases.every(base=>distance(hero,base)>2*sightRadius(hero))) return order(hero,'retreat');
  return null;
}
