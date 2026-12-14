import { tiledLineClear } from '../tiled-campus.js';

export const LINK_RANGE = 16;
export const DISCONNECT_TICKS = 100;
export const powerRate = ({powerUsed, powerProduced}) => powerUsed > powerProduced ? 0.6 : 1;

// The panel may pass an uncommitted split for a forecast. Neither a preview
// nor an observer without dispatch rights can alter or inspect the live split.
export function beaconOutput(state,id,alloc=state.beacon.alloc) {
  const policy=state.beacon.ownerFactionId===id && state.beacon.policy;
  const lowLife=!!policy && alloc.lifeSupport<policy.lifeSupport.lowBelow;
  const highDrive=!!policy && alloc.overdrive>policy.overdrive.highAbove;
  const highSignal=!!policy && alloc.beacon>policy.beacon.highAbove;
  const online=!!policy && state.map.powerGraph.nodes.some(n=>{
    if (n.factionId!==id || !n.root || !n.connected || !n.production) return false;
    if (n.zoneId) {
      const zone=state.map.zones[n.zoneId];
      return zone.ownerFactionId===id && zone.powered;
    }
    const plant=state.entities.structures[n.structureId];
    return plant?.factionId===id && plant.hp>0 && plant.powered;
  });
  const drive=online && highDrive && policy.overdrive;
  return {online,lowLife,highDrive,highSignal,
    buildRate:drive ? drive.buildRate : 1,
    bonusPower:drive ? drive.bonusPower : 0, turretRate:drive ? drive.turretRate : 1,
    turretShield:drive ? drive.turretShield : 0, careRate:lowLife ? policy.lifeSupport.lowRate : 1};
}

// Recalculation never refills spent protection. A cut line parks the remaining
// charge; lowering the channel releases it without touching base or hero shields.
function tuneTurret(tower,connected,output) {
  if (connected && output.turretShield) {
    if (tower.industrialRate===undefined) {
      tower.industrialShield=tower.parkedShield??output.turretShield;
      tower.shield=(tower.shield??0)+tower.industrialShield;
      tower.industrialRate=output.turretRate;
      delete tower.parkedShield;
    }
  } else {
    if (tower.industrialRate!==undefined) {
      tower.shield=Math.max(0,tower.shield-tower.industrialShield);
      tower.parkedShield=tower.industrialShield;
      delete tower.industrialShield;
      delete tower.industrialRate;
    }
    if (!output.highDrive) delete tower.parkedShield;
  }
}

// Settle one bonus per owner, not one per generator. An allocation changes
// capacity and tower output, not the survey, power paths or disconnect timers.
export function settlePower(state) {
  const outputs=new Map();
  for (const [id,{resources}] of Object.entries(state.factions)) {
    const output=beaconOutput(state,id);
    outputs.set(id,output);
    resources.powerProduced=output.bonusPower;
    resources.powerUsed=0;
  }
  for (const node of state.map.powerGraph.nodes) {
    const tower=state.entities.structures[node.structureId];
    if (tower?.kind==='turret') tuneTurret(tower,node.connected,outputs.get(node.factionId));
    if (!node.connected) continue;
    const {resources}=state.factions[node.factionId];
    resources.powerProduced+=node.production;
    resources.powerUsed+=node.load;
  }
  for (const side of Object.values(state.factions)) side.powerRate=powerRate(side.resources);
}

// R277 world conversion can turn exactly 80px into 16.00000000000003m.
export function linkable(nav, a, b) {
  return a.factionId === b.factionId && Math.hypot(a.x - b.x, a.z - b.z) <= LINK_RANGE + 1e-10 &&
    tiledLineClear(nav, [a.x, a.z], [b.x, b.z]);
}

// Rebuild only on topology changes. Each undirected wire appears once in the
// snapshot; the adjacency below is scratch space, never a parallel graph.
export function refreshPowerGraph(state, nav) {
  const graph = state.map.powerGraph;
  const {nodes} = graph;
  const drained = n => state.entities.structures[n.structureId]?.drainTicks>0;
  graph.edges = [];
  const adjacent = new Map(nodes.map(n => [n, []]));
  for (const [i,a] of nodes.entries()) {
    for (let j = i + 1; j < nodes.length; j++) {
      const b = nodes[j];
      if (drained(a) || drained(b) || !linkable(nav, a, b)) continue;
      graph.edges.push({from:a.id, to:b.id});
      adjacent.get(a).push(b);
      adjacent.get(b).push(a);
    }
  }
  const frontier = nodes.filter(n => n.root);
  const reached = new Set(frontier);
  for (const current of frontier) {
    for (const next of adjacent.get(current)) {
      if (reached.has(next)) continue;
      reached.add(next);
      frontier.push(next);
    }
  }

  for (const zone of Object.values(state.map.zones)) zone.powered = false;
  for (const n of nodes) {
    n.connected = reached.has(n);
    const structure = state.entities.structures[n.structureId];
    if (structure) {
      const {gridRate=1,autoShield=0}=state.factions[n.factionId].traits;
      structure.gridRate=n.connected ? gridRate : 1;
      if (drained(n)) {
        structure.powered=false;
        structure.holdTicks=0;
      } else if (n.connected) {
        if (autoShield && structure.shield===undefined) structure.shield=autoShield;
        structure.powered = true;
        structure.holdTicks = 0;
      } else if (structure.powered && !structure.holdTicks) {
        structure.holdTicks = DISCONNECT_TICKS;
      } else if (!structure.holdTicks) structure.powered = false;
    }
    if (n.connected && n.zoneId) state.map.zones[n.zoneId].powered = true;
  }
  settlePower(state);
}

export function tickPower(state) {
  for (const structure of Object.values(state.entities.structures)) {
    if (structure.holdTicks > 0 && --structure.holdTicks === 0) structure.powered = false;
  }
}
