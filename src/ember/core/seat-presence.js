// Connection handles are capabilities, not save data. All gameplay-relevant
// presence, epochs and deployment limits live on WorldState.
export const staleSeat=()=>({ok:false,code:'STALE_SEAT',message:'席位已交接，请重新联络指挥所。'});
export const onlineSeats=state=>Object.keys(state.factions).filter(id=>state.factions[id].presence.online);
export const frozenRoom=state=>!!state.meta.humanSeats && (!state.meta.started || !onlineSeats(state).length);

export function openRoom(state) {
  if(Object.keys(state.factions).length!==2 || !state.meta.hostFactionId) throw new RangeError('请选定双席对阵与房主。');
  state.meta.humanSeats=true;
  state.meta.started=false;
  for(const side of Object.values(state.factions)) {
    side.type='human';
    side.presence={online:false,generation:0,offlineTick:null,caretakerBuilds:0};
  }
}

function disconnect(state,side) {
  const seat=side.presence;
  if(!seat.online) return;
  seat.online=false;
  seat.offlineTick=state.meta.tick;
  seat.caretakerBuilds=0;
}

export class SeatAuthority {
  #state;
  #issued=new WeakSet();
  constructor(state) { this.#state=state; }

  claim(id,queue) {
    const {factions,meta}=this.#state;
    if(typeof id!=='string' || !Object.hasOwn(factions,id)) return staleSeat();
    const seat=factions[id].presence;
    if(seat.online) return {ok:false,code:'SEAT_OCCUPIED',message:'该席位已接入，请先交还原席位。'};
    seat.online=true;
    seat.offlineTick=null;
    seat.generation++;
    const lease=Object.freeze({factionId:id,generation:seat.generation});
    this.#issued.add(lease);
    if(Object.values(factions).every(side=>side.presence.online)) meta.started=true;
    if(seat.generation>1) {
      // A dropped key-up must not strand a pilot in motion. Account for an
      // input already admitted before the break, including a queued release.
      const hero=this.#state.entities.units[factions[id].heroEntityId];
      let held=factions[id].controlMode==='hero' ? hero?.moveVec : null;
      for(const c of meta.commands.pending) {
        if(c.factionId!==id || c.actorId!==hero?.id || c.type!=='HERO_CONTROL') continue;
        if(!Object.keys(c.payload).length) held=null;
        else if(c.payload.moveVec) held=c.payload.moveVec;
      }
      if(hero?.hp>0 && (held?.x || held?.z)) {
        queue.enqueue({seq:queue.nextSequence(id),tick:meta.tick+1,factionId:id,actorId:hero.id,
          type:'HERO_CONTROL',payload:{moveVec:{x:0,z:0}}},this);
      }
    }
    return {ok:true,lease};
  }

  current(lease) {
    if(!this.#issued.has(lease)) return false;
    const seat=this.#state.factions[lease.factionId].presence;
    return seat.online && lease.generation===seat.generation;
  }

  release(lease) {
    if(!this.current(lease)) return staleSeat();
    this.#issued.delete(lease);
    disconnect(this.#state,this.#state.factions[lease.factionId]);
    return {ok:true,frozen:frozenRoom(this.#state)};
  }

  close() {
    this.#issued=new WeakSet();
    for(const side of Object.values(this.#state.factions)) disconnect(this.#state,side);
  }
}
