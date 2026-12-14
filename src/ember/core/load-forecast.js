import {blueprintStats} from './blueprint-system.js';
import {powerRate} from './power-graph.js';

// A commissioning forecast, not an extra power node. Only this ledger's
// actual sites count; a sighting from another seat has no cost or load.
export function forecastLoad(frame,factionId,proposed) {
  const side=frame.factions[factionId];
  if (!side) return null;
  const {powerUsed:present,powerProduced}=side.resources;
  let pending=0;
  for (const s of Object.values(frame.entities.structures)) {
    if (s.factionId===factionId && s.hp>0 && s.construction) pending+=blueprintStats(s.blueprint).power;
  }
  const added=proposed ? blueprintStats(proposed).power : 0;
  const powerUsed=present+pending+added;
  return {present,pending,added,powerUsed,powerProduced,powerRate:powerRate({powerUsed,powerProduced})};
}
