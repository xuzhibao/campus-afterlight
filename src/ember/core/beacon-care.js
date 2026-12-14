import {clear} from './combat.js';
import {home} from './logistics.js';
import {beaconOutput} from './power-graph.js';

// One station, one admitted patient. Keep the current patient until discharge;
// an idle bed goes to the most seriously wounded member of the field crew.
function admit(state,nav,owner,range,patientId) {
  let next;
  for (const unit of Object.values(state.entities.units)) {
    if (unit.factionId!==owner || !['vanguard','engineer'].includes(unit.kind) ||
        !(unit.hp>0 && unit.hp<unit.maxHp) || unit.orders.length || unit.path.length ||
        unit.escortWith || unit.clearance) continue;
    if (unit.kind==='engineer' && Object.values(state.entities.structures)
      .some(b=>b.retrofit?.engineerId===unit.id)) continue;
    const depot=home(state,unit);
    if (!depot || !clear(nav,unit,depot,range)) continue;
    if (unit.id===patientId) return {unit,depot};
    if (!next || unit.hp/unit.maxHp<next.unit.hp/next.unit.maxHp) next={unit,depot};
  }
  return next;
}

export function tickBeaconCare(state,nav) {
  const {ownerFactionId:id,policy}=state.beacon;
  if (!id || !policy?.lifeSupport) return;
  const {careRange,careTicks,hpPerCare}=policy.lifeSupport;
  const {careRate,online}=beaconOutput(state,id);
  const care=state.factions[id].care ??= {unitId:null,depotId:null,used:0,progress:0};
  care.rate=careRate;
  const bed=online && admit(state,nav,id,careRange,care.unitId);
  if (!bed || bed.unit.id!==care.unitId || bed.depot.id!==care.depotId) {
    // Arrival establishes the contact; elapsed treatment starts next step.
    care.unitId=bed ? bed.unit.id : null;
    care.depotId=bed ? bed.depot.id : null;
    care.progress=0;
    return;
  }

  // Integer tenths carry the excess into the next portion. At 60% output
  // three portions take exactly five normal cycles, not 167 × 3 ticks.
  const quota=careTicks*10;
  const work=Math.round(care.progress*quota)+Math.round(careRate*10);
  care.progress=(work%quota)/quota;
  if (work<quota) return;

  // One field ration is prepared on demand and issued immediately. A sealed
  // transport cache and the squad population allowance never enter this ledger.
  const {unit,depot}=bed;
  const beforeHp=unit.hp;
  unit.hp=Math.min(unit.maxHp,beforeHp+hpPerCare);
  care.used++;
  care.lastCare={tick:state.meta.tick,unitId:unit.id,depotId:depot.id,
    beforeHp,afterHp:unit.hp,hpGained:unit.hp-beforeHp};
  if (unit.hp===unit.maxHp) {
    care.unitId=null;
    care.depotId=null;
    care.progress=0;
  }
}
