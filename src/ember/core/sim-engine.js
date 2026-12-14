import { WorldState, immutable } from './world-state.js';
import { CommandQueue, resolveCommands } from './command-queue.js';
import { refreshPowerGraph, tickPower } from './power-graph.js';
import { updateFog, factionView } from './fog-of-war.js';

export const FIXED_DT = 0.05;

function walk(unit) {
  if (!(unit.hp > 0)) return;
  let budget = unit.speed * FIXED_DT;
  while (unit.path.length && budget > 0) {
    const [x,z]=unit.path[0];
    const distance=Math.hypot(x-unit.x,z-unit.z);
    if (distance > budget) {
      unit.x += (x-unit.x)*budget/distance;
      unit.z += (z-unit.z)*budget/distance;
      break;
    }
    unit.x=x; unit.z=z;
    budget-=distance;
    unit.path.shift();
  }
}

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
      for(const unit of Object.values(state.entities.units)) walk(unit);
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
