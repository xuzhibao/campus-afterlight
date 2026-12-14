import { WorldState, immutable } from './world-state.js';
import { CommandQueue, resolveCommands } from './command-queue.js';
import { refreshPowerGraph, tickPower } from './power-graph.js';
import { tickBlueprints } from './blueprint-system.js';
import { tickOrders } from './unit-orders.js';
import { updateFog, factionView } from './fog-of-war.js';

export const FIXED_DT = 0.05;

export class SimEngine {
  #state;
  #nav;
  #queue;

  constructor(options) {
    this.#nav=structuredClone(options.map.nav);
    this.#state=new WorldState(options);
    this.#queue=new CommandQueue(this.#state);
    refreshPowerGraph(this.#state,this.#nav);
    updateFog(this.#state,this.#nav);
  }

  get queue() { return this.#queue; }
  enqueue(command) { return this.#queue.enqueue(command); }

  step(dt=FIXED_DT) {
    if(dt!==FIXED_DT) throw new RangeError('模拟每步固定为 50 毫秒');
    const state=this.#state;
    const results=resolveCommands(state,this.#nav);
    if(!state.meta.paused) {
      state.meta.tick++;
      if(state.beacon.cooldownTicks>0) state.beacon.cooldownTicks--;
      tickOrders(state,this.#nav,FIXED_DT);
      tickBlueprints(state,this.#nav);
      tickPower(state);
      updateFog(state,this.#nav);
    }
    return immutable({tick:state.meta.tick,results});
  }

  snapshot(factionId) {
    const state=this.#state;
    return immutable(factionId===undefined ? state : factionView(state,this.#nav,factionId));
  }
}
