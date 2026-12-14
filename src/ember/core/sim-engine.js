import { WorldState, immutable } from './world-state.js';
import { CommandQueue, resolveCommands } from './command-queue.js';
import { refreshPowerGraph, tickPower } from './power-graph.js';
import { beginCombatTick, tickCombat } from './combat.js';
import { findBlueprint, tickBlueprints, tickConstruction } from './blueprint-system.js';
import { updateEvents } from './campaign-events.js';
import { tickBursts } from './hero-skills.js';
import { tickOrders } from './unit-orders.js';
import { rivalTurn, rivalOrder } from './local-rival.js';
import { updateFog, factionView } from './fog-of-war.js';
import { navigationFor, tickClearances } from './obstacles.js';
import { tickBeaconCare } from './beacon-care.js';

export const FIXED_DT = 0.05;

export class SimEngine {
  #state;
  #baseNav;
  #nav;
  #events;
  #queue;
  #rival;

  constructor(options) {
    this.#baseNav=structuredClone(options.map.nav);
    this.#events=immutable(options.map.events??[]);
    this.#state=new WorldState(options);
    this.#nav=navigationFor(this.#baseNav,this.#state.map.barriers);
    if (options.localRival) {
      const id=Object.keys(this.#state.factions).find(id=>this.#state.factions[id].type==='local_ai');
      if (id) this.#rival=Object.freeze({id});
    }
    this.#queue=new CommandQueue(this.#state,this.#rival);
    for (const b of Object.values(this.#state.entities.structures)) {
      if (b.blueprintId && !b.blueprint) b.blueprint=structuredClone(findBlueprint(this.#state.factions[b.factionId],b.blueprintId));
    }
    refreshPowerGraph(this.#state,this.#nav);
    tickBeaconCare(this.#state,this.#nav);
    updateFog(this.#state,this.#nav);
  }

  get queue() { return this.#queue; }
  enqueue(command) { return this.#queue.enqueue(command); }

  // Local input and allied tools share this seat. A raw queue remains
  // available for replay and the independently authenticated rival.
  submit(factionId,type,payload,actorId) {
    const {meta,factions,entities:{units}}=this.#state;
    if (factionId!==meta.hostFactionId || !Object.hasOwn(factions,factionId)) {
      return {ok:false,code:'NO_AUTHORITY',message:'请切回房主阵营频道。'};
    }
    actorId??=factions[factionId].heroEntityId??Object.values(units).find(u=>u.factionId===factionId)?.id;
    if (!Object.hasOwn(units,actorId) || units[actorId].factionId!==factionId) {
      return {ok:false,code:'NOT_OWNER',message:'呼号不属于本阵营，请选择己方班组。'};
    }
    return this.#queue.enqueue({seq:this.#queue.nextSequence(factionId),tick:meta.tick+1,
      factionId,actorId,type,payload});
  }

  step(dt=FIXED_DT) {
    if(dt!==FIXED_DT) throw new RangeError('模拟每步固定为 50 毫秒');
    const state=this.#state;
    if (this.#rival && !state.meta.paused && rivalTurn(state.meta.tick)) {
      const order=rivalOrder(this.snapshot(this.#rival.id));
      if (order) this.#queue.enqueue(order,this.#rival);
    }
    const results=resolveCommands(state,this.#nav,()=>{
      if(state.beacon.cooldownTicks>0) state.beacon.cooldownTicks--;
      beginCombatTick(state,this.#nav,dt);
      tickBursts(state,this.#nav);
    });
    if(!state.meta.paused) {
      state.meta.tick++;
      tickOrders(state,this.#nav,FIXED_DT);
      tickBlueprints(state,this.#nav);
      tickPower(state);
      tickCombat(state,this.#nav);
      if (tickClearances(state,this.#nav)) {
        this.#nav=navigationFor(this.#baseNav,state.map.barriers);
        refreshPowerGraph(state,this.#nav);
      }
      tickConstruction(state,this.#nav);
      tickBeaconCare(state,this.#nav);
      updateEvents(state,this.#events);
      updateFog(state,this.#nav);
    }
    return immutable({tick:state.meta.tick,results});
  }

  snapshot(factionId) {
    const state=this.#state;
    return immutable(factionId===undefined ? state : factionView(state,this.#nav,factionId));
  }
}
