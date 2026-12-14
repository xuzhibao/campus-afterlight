import {clear, metres, trace} from './combat.js';

const feet=({x,z})=>[x,z];
const health=u=>u.hp/u.maxHp;
const closest=origin=>(a,b)=>metres(origin,a)-metres(origin,b);

// Manifest delivery and medical care require a live home substation. A
// captured district is a power root too, but never a receiving depot.
export function home(state,unit) {
  return state.map.powerGraph.nodes.filter(node=>{
    const b=state.entities.structures[node.structureId];
    return node.home && node.root && node.connected && node.factionId===unit.factionId &&
      b?.kind==='substation' && b.factionId===unit.factionId && b.hp>0 && b.powered;
  }).sort(closest(unit))[0];
}

function support(state,nav,truck,team) {
  const t=truck.transport, job=truck.orders[0];
  if (t.cooldownTicks>0) t.cooldownTicks--;
  if (!t.charge || t.cooldownTicks || (job && job.order!=='follow')) return;
  const target=team.filter(u=>(!job || job.targetId===u.id) &&
    u.shield<Math.min(u.issuedShield,u.maxShield) && clear(nav,truck,u,t.radius))
    .sort((a,b)=>health(a)-health(b) || closest(truck)(a,b))[0];
  if (!target) return;
  const amount=Math.min(t.charge,t.shieldPerPulse,Math.min(target.issuedShield,target.maxShield)-target.shield);
  t.charge-=amount;
  target.shield+=amount;
  t.cooldownTicks=t.intervalTicks;
  t.lastShield={tick:state.meta.tick,unitId:target.id,amount};
  trace(state,'guard',truck.factionId,truck,target);
}

// The public command queue owns explicit routes. Like an engineer's on-site
// work, a service run borrows the normal movement path only while it is idle.
function stop(truck,patient,working) {
  const t=truck.transport;
  if (!truck.orders.length) truck.path=[];
  if (patient?.escortWith===truck.id) {
    if (!patient.orders.length && !working.has(patient.id)) patient.path=[];
    delete patient.escortWith;
  }
  delete truck.escortWith;
  delete t.patientId;
  delete t.sourceId;
  t.phase='idle';
}

function escort(state,nav,truck,patient,depot,route,working) {
  const t=truck.transport;
  if (t.phase==='escort') {
    if (clear(nav,truck,depot,t.depotRadius)) {
      t.lastEscort={tick:state.meta.tick,unitId:patient.id,depotId:depot.id};
      stop(truck,patient,working);
    }
    return;
  }
  if (t.patientId!==patient.id) {
    // Both parties remain at their real feet until the rendezvous.
    const path=route(nav,feet(truck),feet(patient));
    if (!path) return;
    truck.path=path;
    t.patientId=patient.id;
    delete t.sourceId;
    t.phase='rendezvous';
  }
  if (truck.path.length) return;
  const path=route(nav,feet(truck),feet(depot));
  if (!path) {stop(truck,patient,working);return;}
  // Identical waypoints, each consuming one normal step at the slower speed.
  t.phase='escort';
  truck.escortWith=patient.id;
  patient.escortWith=truck.id;
  truck.path=path;
  patient.path=path.slice();
}

function freight(state,nav,truck,depot,route) {
  const t=truck.transport, {resources}=state.factions[truck.factionId];
  const fits=box=>box && box.rations+resources.rationsCap<=t.maxRations;
  if (t.cargo) {
    if (clear(nav,truck,depot,t.depotRadius) && fits(t.cargo)) {
      resources.scrap+=t.cargo.scrap;
      resources.rationsCap+=t.cargo.rations;
      t.lastDelivery={tick:state.meta.tick,depotId:depot.id,...t.cargo};
      delete t.cargo;
      truck.path=[];
      t.phase='idle';
    } else if (t.auto && !truck.path.length && t.phase!=='stranded') {
      const path=route(nav,feet(truck),feet(depot));
      if (path) truck.path=path;
      t.phase=path?'return':'stranded';
    }
    return;
  }
  if (!t.auto) return;
  const eligible=z=>z?.ownerFactionId===truck.factionId && z.captureProgress===1 && fits(z.supplyCache);
  const zones=state.map.zones;
  let source=zones[t.sourceId];
  if (!eligible(source)) {
    truck.path=[];
    delete t.sourceId;
    t.phase='idle';
    for(const zone of Object.values(zones).filter(eligible).sort(closest(truck))) {
      const path=route(nav,feet(truck),feet(zone));
      if (!path) continue;
      t.sourceId=zone.id;
      t.phase='pickup';
      truck.path=path;
      source=zone;
      break;
    }
  }
  if (t.phase!=='pickup' || truck.path.length || metres(truck,source)>1e-10) return;
  const back=route(nav,feet(truck),feet(depot));
  if (!back) return;
  // Move one existing sealed cache, never mint a replacement on recapture.
  const {scrap,rations}=source.supplyCache;
  t.cargo={zoneId:source.id,scrap,rations};
  delete source.supplyCache;
  delete t.sourceId;
  t.phase='return';
  truck.path=back;
}

export function tickLogistics(state,nav,route) {
  const units=Object.values(state.entities.units);
  const working=new Set(Object.values(state.entities.structures).map(b=>(b.construction??b.retrofit)?.engineerId));
  for (const u of units) if (u.clearance) working.add(u.id);
  for (const truck of units) {
    const t=truck.transport;
    if (!t) continue;
    const passenger=state.entities.units[t.patientId];
    const depot=home(state,truck);
    const team=units.filter(u=>u!==truck && u.factionId===truck.factionId && u.hp>0);
    if (truck.hp>0) support(state,nav,truck,team);
    const recalled=passenger && (passenger.orders.length || working.has(passenger.id));
    if (truck.hp<=0 || truck.orders.length || !depot || recalled || passenger?.hp<=0) {
      if (recalled && !truck.orders.length) t.auto=false;
      stop(truck,passenger,working);
      if (t.cargo && (!depot || truck.hp<=0)) t.phase='stranded';
      continue;
    }
    const patient=passenger ?? (t.auto && !t.cargo && team.filter(u=>
      ['engineer','vanguard'].includes(u.kind) && !u.orders.length && !u.path.length &&
      !working.has(u.id) && health(u)<t.rescueRatio && clear(nav,truck,u,t.radius) &&
      !clear(nav,u,depot,t.depotRadius)).sort((a,b)=>health(a)-health(b))[0]);
    if (patient) escort(state,nav,truck,patient,depot,route,working);
    else freight(state,nav,truck,depot,route);
  }
}
