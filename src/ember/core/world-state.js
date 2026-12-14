import {openRoom} from './seat-presence.js';

// The live tree stays private to the simulation. Navigation is immutable map input,
// not another copy of unit positions, grid ownership, or power state.
export class WorldState {
  constructor({map, seed = 1, matchId = map.mapId + ':' + seed, mode = 'mvp', humanSeats = false}) {
    const {width, height} = map.nav;
    this.schemaVersion = 3;
    this.meta = {
      matchId, mode, mapId: map.mapId, seed, tick: 0, paused: false,
      commands: {pending: [], lastSeq: Object.create(null)}
    };
    this.factions = {};
    for (const [id, raw] of Object.entries(map.factions)) {
      const source = structuredClone(raw);
      this.factions[id] = {
        type: source.type, name: source.name, heroEntityId: source.heroEntityId ?? null,
        controlMode: 'macro', traits: source.traits ?? {}, talents: source.talents ?? [],
        resources: {powerProduced:0, powerUsed:0, scrap:0, rationsUsed:0,
          rationsCap:0, emberCore:0, ...source.resources},
        techUnlocked: source.techUnlocked ?? [], customBlueprints: source.customBlueprints ?? {},
        diplomacy: source.diplomacy ?? {}, affinity: source.affinity ?? {},
        fogGrid: new Uint8Array(width * height), lastSeenStructures: {}, eventLog: [],
        barrierMemory: Object.fromEntries(Object.entries(map.barriers??{}).map(([key,b])=>
          [key,{...structuredClone(b),lastSeenTick:-1}]))
      };
    }
    this.meta.hostFactionId = Object.keys(this.factions).find(id => this.factions[id].type === 'human');
    if(humanSeats) openRoom(this);
    this.beacon = structuredClone(map.beacon ?? {
      ownerFactionId: null, totalCompute: 100,
      alloc: {lifeSupport:40, overdrive:30, beacon:30}, cooldownTicks:0, decayProgress:0
    });
    this.map = structuredClone({
      zones: map.zones ?? {}, barriers: map.barriers ?? {}, powerGraph: map.powerGraph, surfaces: map.surfaces ?? []
    });
    this.entities = structuredClone({
      units: map.units, structures: map.structures, projectiles: [], effects: []
    });
    for (const unit of Object.values(this.entities.units)) {
      unit.path = [];
      unit.orders = [];
      if (unit.transport) {
        const service=unit.transport;
        Object.assign(service,{phase:'idle',auto:true,charge:service.capacity,cooldownTicks:0});
      }
      if (unit.kind === 'hero') {
        unit.moveVec = {x:0,z:0};
        unit.aimPos = {x:unit.x,z:unit.z};
        unit.cooldowns = {Q:0,E:0,R:0,Shift:0};
      }
    }
    this.campaign = {act:1, activeEvents:[], choicesMade:{}, choiceOwners:{}, endingState:null};
  }
}

// Non-empty typed arrays cannot be frozen. Expose the same cell indices in a
// frozen numeric array and keep the compact Uint8Array inside WorldState.
export function immutable(value) {
  if (value === null || typeof value !== 'object') return value;
  if (value instanceof Uint8Array) return Object.freeze(Array.from(value));
  if (Array.isArray(value)) return Object.freeze(value.map(immutable));
  return Object.freeze(Object.fromEntries(
    Object.entries(value).map(([key, item]) => [key, immutable(item)])
  ));
}
