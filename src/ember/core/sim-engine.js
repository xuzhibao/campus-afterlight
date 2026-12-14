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
import { caretakerTurn, caretakerPlan } from './caretaker-tactics.js';
import { SeatAuthority, frozenRoom, staleSeat } from './seat-presence.js';
import { decodeSession, encodeSession, scenarioKey } from './persistence.js';

export const FIXED_DT = 0.05;

export class SimEngine {
  #state;
  #baseNav;
  #nav;
  #events;
  #queue;
  #rival;
  #scenario;
  #seats;

  constructor(options) {
    this.#scenario=scenarioKey(options.map);
    this.#baseNav=structuredClone(options.map.nav);
    this.#events=immutable(options.map.events??[]);
    this.#state=new WorldState(options);
    this.#nav=navigationFor(this.#baseNav,this.#state.map.barriers);
    if(options.humanSeats) {
      if(options.localRival) throw new RangeError('双席对阵请停用单人对手。');
      this.#seats=new SeatAuthority(this.#state);
    }
    if (options.localRival) {
      const id=Object.keys(this.#state.factions).find(id=>this.#state.factions[id].type==='local_ai');
      if (id) this.#rival=Object.freeze({id});
    }
    this.#queue=new CommandQueue(this.#state,this.#rival,this.#seats);
    for (const b of Object.values(this.#state.entities.structures)) {
      if (b.blueprintId && !b.blueprint) b.blueprint=structuredClone(findBlueprint(this.#state.factions[b.factionId],b.blueprintId));
    }
    refreshPowerGraph(this.#state,this.#nav);
    tickBeaconCare(this.#state,this.#nav);
    updateFog(this.#state,this.#nav);
  }

  // Only the original, public Tiled survey may cross a faction boundary.
  // Live passability comes from that faction's own barrier observations.
  survey() {
    const {width,height,origin,cell,grid,dormClips=[]}=this.#baseNav;
    return immutable({width,height,origin,cell,grid,dormClips});
  }

  get queue() { return this.#queue; }
  enqueue(command) { return this.#queue.enqueue(command); }

  get frozen() { return frozenRoom(this.#state); }
  claimSeat(id) {
    const access=this.#seats?.claim(id)??staleSeat();
    if(access.ok && access.lease.generation>1) {
      // A dropped key-up must not strand a pilot in motion. Account for an
      // input already admitted before the break, including a queued release.
      const {factions,entities,meta}=this.#state;
      const side=factions[id],hero=entities.units[side.heroEntityId];
      let held=side.controlMode==='hero' ? hero?.moveVec : null;
      for(const c of meta.commands.pending) {
        if(c.factionId!==id || c.actorId!==hero?.id || c.type!=='HERO_CONTROL') continue;
        if(!Object.keys(c.payload).length) held=null;
        else if(c.payload.moveVec) held=c.payload.moveVec;
      }
      if(hero?.hp>0 && (held?.x || held?.z)) {
        this.#issue(id,'HERO_CONTROL',{moveVec:{x:0,z:0}},hero.id);
      }
    }
    return access;
  }
  releaseSeat(lease) { return this.#seats?.release(lease)??staleSeat(); }
  seatSnapshot(lease) {
    if(!this.#seats?.current(lease)) return staleSeat();
    return {ok:true,frame:this.snapshot(lease.factionId)};
  }

  submitSeat(lease,type,payload,actorId) {
    if(!this.#seats?.current(lease)) return staleSeat();
    if(type==='SET_PAUSED' && lease.factionId!==this.#state.meta.hostFactionId)
      return {ok:false,code:'NO_AUTHORITY',message:'仅房主能控制会话，请联系房主。'};
    return this.#issue(lease.factionId,type,payload,actorId);
  }

  // Solo input and its allied tools share the host ledger. A room is
  // entered only through the current private seat capability.
  submit(factionId,type,payload,actorId) {
    if(this.#seats || factionId!==this.#state.meta.hostFactionId || !Object.hasOwn(this.#state.factions,factionId)) {
      return {ok:false,code:'NO_AUTHORITY',message:'请切回房主阵营频道。'};
    }
    return this.#issue(factionId,type,payload,actorId);
  }

  #issue(factionId,type,payload,actorId) {
    const {meta,factions,entities:{units}}=this.#state;
    actorId??=factions[factionId].heroEntityId??Object.values(units).find(u=>u.factionId===factionId)?.id;
    if (!Object.hasOwn(units,actorId) || units[actorId].factionId!==factionId) {
      return {ok:false,code:'NOT_OWNER',message:'呼号不属于本阵营，请选择己方班组。'};
    }
    return this.#queue.enqueue({seq:this.#queue.nextSequence(factionId),tick:meta.tick+1,
      factionId,actorId,type,payload},this.#seats);
  }

  // Called synchronously between host pause settlement and the gameplay
  // batch. No local intent can linger in a paused room or outlive its turn.
  #watch() {
    if(!this.#seats) return;
    const {factions,meta}=this.#state;
    const id=Object.keys(factions).find(key=>!factions[key].presence.online);
    if(!id || meta.commands.pending.some(c=>c.factionId===id && c.type!=='SET_PAUSED')) return;
    const side=factions[id];
    if(side.controlMode!=='hero' && !caretakerTurn(meta.tick-side.presence.offlineTick)) return;
    const intent=caretakerPlan(this.snapshot(id),id,this.survey());
    if(!intent) return;
    const ticket=this.#issue(id,intent.type,intent.payload,intent.actorId);
    if(ticket.ok) return {factionId:id,seq:ticket.seq};
  }

  step(dt=FIXED_DT) {
    if(dt!==FIXED_DT) throw new RangeError('模拟每步固定为 50 毫秒');
    const state=this.#state;
    if(this.frozen) return immutable({tick:state.meta.tick,results:[]});
    if (this.#rival && !state.meta.paused && rivalTurn(state.meta.tick)) {
      const order=rivalOrder(this.snapshot(this.#rival.id));
      if (order) this.#queue.enqueue(order,this.#rival);
    }
    const results=resolveCommands(state,this.#nav,()=>{
      if(state.beacon.cooldownTicks>0) state.beacon.cooldownTicks--;
      beginCombatTick(state,this.#nav,dt);
      tickBursts(state,this.#nav);
    },()=>this.#watch());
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

  exportSession() {
    return encodeSession(this.#state,this.#scenario,!!this.#rival);
  }

  // Pause at the current boundary through the existing host signal. At a
  // rival decision boundary its ordinary order remains pending for resumption.
  freezeSession() {
    if(this.#seats) {
      this.#seats.close();
      return this.exportSession();
    }
    const {meta}=this.#state;
    if (!meta.paused || meta.commands.pending.some(c=>c.type==='SET_PAUSED' && c.tick===meta.tick+1)) {
      const receipt=this.submit(meta.hostFactionId,'SET_PAUSED',{paused:true});
      if(!receipt.ok) throw new Error(receipt.message);
      this.step();
    }
    return this.exportSession();
  }

  static importSession(text,options) {
    const data=decodeSession(text,options);
    if(!data.ok) return data;
    const engine=new SimEngine({map:options.map,localRival:data.info.localRival,humanSeats:data.info.humanSeats});
    // Keep the clocks, orders, damage and sole mutable WorldState intact.
    // Rebind derived indexes only; never settle an order or advance time.
    Object.assign(engine.#state,data.world);
    engine.#nav=navigationFor(engine.#baseNav,engine.#state.map.barriers);
    engine.#seats?.close();
    engine.#queue=new CommandQueue(engine.#state,engine.#rival,engine.#seats);
    return {ok:true,engine};
  }

  snapshot(factionId) {
    const state=this.#state;
    return immutable(factionId===undefined ? state : factionView(state,this.#nav,factionId));
  }
}
