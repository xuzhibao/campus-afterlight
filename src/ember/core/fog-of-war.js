import {onlineSeats,frozenRoom} from './seat-presence.js';
import { teamProjection } from './team-orders.js';
import { tiledLineClear } from '../tiled-campus.js';
import { seesFace, cancelClearance, observedBarriers } from './obstacles.js';

export const UNEXPLORED = 0, SHROUD = 1, VISIBLE = 2;
export const sightRadius = (source, structure = false) => structure
  ? (source.powered && ['turret','relay'].includes(source.kind) ? 18 : 0)
  : (source.kind === 'hero' ? 22 : 15);

function sources(state, factionId) {
  const result = [];
  function include(entity, structure) {
    if (entity.factionId !== factionId || entity.hp <= 0) return;
    const radius = sightRadius(entity, structure);
    if (radius) result.push({at:[entity.x,entity.z],radius});
  }
  for (const unit of Object.values(state.entities.units)) {
    include(unit,false);
    // Broadcast reveals just the transmitter, not its squad or nearby routes.
    if(unit.exposeTicks>0 && unit.hp>0 && state.factions[factionId].diplomacy[unit.factionId]==='hostile') {
      result.push({at:[unit.x,unit.z],radius:0});
    }
  }
  for (const building of Object.values(state.entities.structures)) include(building,true);
  return result;
}

function canSee(nav, grid, observers, {x,z}) {
  const i = Math.floor((x-nav.origin[0])/nav.cell);
  const j = Math.floor((z-nav.origin[1])/nav.cell);
  if (i<0 || i>=nav.width || j<0 || j>=nav.height || grid[j*nav.width+i] !== VISIBLE) return false;
  return observers.some(({at,radius}) =>
    Math.hypot(at[0]-x,at[1]-z) <= radius+1e-10 && tiledLineClear(nav,at,[x,z]));
}

export function canObserve(state,nav,id,entity) {
  return canSee(nav,state.factions[id].fogGrid,sources(state,id),entity);
}

function illuminate(grid, nav, {at,radius}) {
  const {width,height,origin:[x,z],cell} = nav;
  if (radius===0) {
    const i=Math.floor((at[0]-x)/cell),j=Math.floor((at[1]-z)/cell);
    if (tiledLineClear(nav,at,at)) grid[j*width+i]=VISIBLE;
    return;
  }
  const left = Math.max(0, Math.floor((at[0]-radius-x)/cell));
  const right = Math.min(width-1, Math.floor((at[0]+radius-x)/cell));
  const top = Math.max(0, Math.floor((at[1]-radius-z)/cell));
  const bottom = Math.min(height-1, Math.floor((at[1]+radius-z)/cell));
  for (let j=top; j<=bottom; j++) {
    for(let i=left; i<=right; i++) {
      const point = [x+(i+.5)*cell,z+(j+.5)*cell];
      if (Math.hypot(at[0]-point[0],at[1]-point[1]) <= radius+1e-10 && tiledLineClear(nav,at,point)) {
        grid[j*width+i] = VISIBLE;
      }
    }
  }
}

export function updateFog(state, nav) {
  for (const [id, faction] of Object.entries(state.factions)) {
    const {fogGrid, lastSeenStructures:memory} = faction;
    const observers = sources(state,id);
    for (let i=0; i<fogGrid.length; i++) if (fogGrid[i] === VISIBLE) fogGrid[i] = SHROUD;
    for (const observer of observers) illuminate(fogGrid, nav, observer);
    for (const block of Object.values(faction.barrierMemory)) {
      if (!observers.some(({at,radius})=>seesFace(nav,at,block,radius))) continue;
      if (state.map.barriers[block.id]) {
        block.lastSeenTick=state.meta.tick;
        fogGrid[block.cell[1]*nav.width+block.cell[0]]=VISIBLE;
      } else delete faction.barrierMemory[block.id];
    }
    for (const worker of Object.values(state.entities.units)) {
      if (worker.factionId===id && worker.clearance && !faction.barrierMemory[worker.clearance.barrierId]) {
        cancelClearance(worker);
      }
    }
    for (const old of Object.values(memory)) {
      if (canSee(nav,fogGrid,observers,old)) delete memory[old.id];
    }
    for (const building of Object.values(state.entities.structures)) {
      if (building.factionId !== id && canSee(nav,fogGrid,observers,building)) {
        const {id:buildingId, kind, x,z,hp,maxHp,shield,factionId,powered} = building;
        const seen={id:buildingId,kind,x,z,hp,maxHp,shield,factionId,powered,lastSeenTick:state.meta.tick};
        // Opponents can recognise the construction phase, never a private
        // builder, exact production rate, blueprint or live outage in shroud.
        if (building.construction) seen.construction={progress:Math.floor(building.construction.progress*4)/4};
        memory[buildingId]=seen;
      }
    }
  }
}

// Never expose an opponent's route, command buffer, resource ledger or live grid.
export function factionView(state, nav, id) {
  if (!Object.hasOwn(state.factions,id)) throw new RangeError('未知阵营');
  const faction = state.factions[id];
  const observers = sources(state,id);
  const units = {};
  for (const unit of Object.values(state.entities.units)) {
    if (unit.factionId === id) units[unit.id] = unit;
    else if (canSee(nav,faction.fogGrid,observers,unit)) {
      const {id:unitId,kind,x,z,hp,maxHp,shield,maxShield,name,factionId} = unit;
      units[unitId] = {id:unitId,kind,x,z,hp,maxHp,shield,maxShield,name,factionId};
    }
  }
  const structures = {...faction.lastSeenStructures};
  for (const building of Object.values(state.entities.structures)) {
    if (building.factionId === id) structures[building.id] = building;
  }
  const graph = state.map.powerGraph;
  const nodes = graph.nodes.filter(n => n.factionId === id);
  const ids = new Set(nodes.map(n=>n.id));
  const edges = graph.edges.filter(e => ids.has(e.from) && ids.has(e.to));
  const zones={};
  for (const zone of Object.values(state.map.zones)) {
    // Even observers on the site have no access to an opponent's manifest.
    const {supplyCache,...publicZone}=zone;
    const {ownerFactionId,captureProgress,powered,envState,capturingFactionId,captureElapsed,...known}=publicZone;
    zones[zone.id] = ownerFactionId===id ? zone : canSee(nav,faction.fogGrid,observers,zone)
      ? publicZone : {...known,ownerFactionId:null,captureProgress:0,powered:false,envState:'unknown'};
  }
  const {choiceOwners,choicesMade,activeEvents,...record}=state.campaign;
  const campaign={...record,activeEvents:activeEvents.filter(event=>event.factionId===id),
    choicesMade:Object.fromEntries(Object.entries(choicesMade).filter(([key])=>choiceOwners[key]===id))};
  const effects=state.entities.effects.filter(e=>e.factionId===id ||
    (canSee(nav,faction.fogGrid,observers,e) && canSee(nav,faction.fogGrid,observers,e.from)));
  const {commands,...meta} = state.meta;
  if(meta.humanSeats) {
    meta.onlineSeats=onlineSeats(state);
    meta.frozen=frozenRoom(state);
  }
  const {barrierMemory,...side}=faction;
  side.eventLog=teamProjection(side.eventLog,commands.pending,id);
  for(const c of commands.pending) {
    if(c.factionId===id && c.type==='SEND_TEAM_CHAT' && c.payload.targetAgentId==='adjutant') {
      side.pendingAdjutantSeq=Math.max(side.pendingAdjutantSeq??0,c.seq);
    }
  }
  const barriers=observedBarriers(barrierMemory);
  const {ownerFactionId}=state.beacon;
  const beacon=ownerFactionId===id ? state.beacon : {ownerFactionId};
  return {...state, meta, campaign, beacon, factions:{[id]:side}, map:{...state.map,zones,barriers,powerGraph:{nodes,edges}},
    entities:{...state.entities,units,structures,effects}};
}
