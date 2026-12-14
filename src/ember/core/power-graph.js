import { tiledLineClear } from '../tiled-campus.js';

export const LINK_RANGE = 16;
export const DISCONNECT_TICKS = 100;
export const powerRate = ({powerUsed, powerProduced}) => powerUsed > powerProduced ? 0.6 : 1;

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

  for (const {resources} of Object.values(state.factions)) {
    resources.powerProduced = resources.powerUsed = 0;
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
    if (!n.connected) continue;
    if (n.zoneId) state.map.zones[n.zoneId].powered = true;
    const {resources} = state.factions[n.factionId];
    resources.powerProduced += n.production;
    resources.powerUsed += n.load;
  }
  for (const faction of Object.values(state.factions)) faction.powerRate = powerRate(faction.resources);
}

export function tickPower(state) {
  for (const structure of Object.values(state.entities.structures)) {
    if (structure.holdTicks > 0 && --structure.holdTicks === 0) structure.powered = false;
  }
}
