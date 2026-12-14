import {SimEngine,FIXED_DT} from '../core/sim-engine.js';

const hex=bytes=>Array.from(bytes,n=>n.toString(16).padStart(2,'0')).join('');
const random=()=>hex(crypto.getRandomValues(new Uint8Array(24)));
const digest=async secret=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(secret))));
const denied=(code,message)=>({ok:false,code,message});
const missing=()=>denied('BAD_TICKET','席位凭据已失效，请重新接入。');
const closed=()=>denied('CLOSED','席位已交还。');
const unavailable=()=>denied('ROOM_STORE','行动档案无法封存，请检查本机存储。');
const commands=new Set(['UNIT_ORDER','HERO_CONTROL','SQUAD_QUICK_ORDER','BUILD_BLUEPRINT',
  'MODIFY_BLUEPRINT_SLOT','DEMOLISH_STRUCTURE','ALLOCATE_BEACON','RESOLVE_EVENT','SET_PAUSED','SEND_TEAM_CHAT']);

// The shared authority never sends a lease, room archive or unfiltered frame.
// Registration and rotation are serialized across ports; the simulation clock
// is independent of requests and cannot be advanced by either client.
export function createRoomHost({loadMap,store}) {
  const rooms=new Map(), peers=new Set();
  let tail=Promise.resolve(), stopped=false;
  const ordered=fn=>tail=tail.then(fn,fn);

  function publish(room,results=[]) {
    for(const peer of room.seats.values()) {
      const {lease,port}=peer;
      const {frame}=room.engine.seatSnapshot(lease);
      port.postMessage({frame,results:results.filter(r=>r.factionId===lease.factionId)});
    }
  }
  async function save(room,{archive=room.engine.exportSession(),frozen=room.engine.frozen,
    auth=room.auth,online=room.seats.size}={}) {
    const {checksum,world:{meta:{tick,paused}}}=JSON.parse(archive);
    try {
      await store.write(room.id,{archive,auth,tick,paused,checksum,online,frozen});
      return true;
    } catch {return false;}
  }
  // Hold the exact frozen world in memory if the last journal write failed.
  // A later checkpoint can finish sealing it without advancing a single tick.
  async function checkpointRoom(room) {
    if(!await save(room)) return false;
    if(!room.seats.size) rooms.delete(room.id);
    return true;
  }

  async function create(id,host) {
    const map=await loadMap(host);
    if (!map || !Object.hasOwn(map.factions,host)) return;
    const guest=Object.keys(map.factions).find(f=>f!==host);
    const engine=new SimEngine({map,matchId:id,seed:1,humanSeats:true});
    return {id,engine,auth:{host,guest,keys:{}},seats:new Map()};
  }
  async function admit(peer,auth) {
    if(peer.room || !auth || Object.keys(auth).length!==1) return missing();
    let room,seat,invite;
    if (typeof auth.factionId==='string') {
      seat=auth.factionId;
      room=await create(random(),seat);
      if (!room) return denied('NO_SEAT','请从本局两方中选择席位。');
      invite=room.id+'.'+random();
    } else {
      if (typeof auth.ticket!=='string' || !/^[0-9a-f]{48}\.[0-9a-f]{48}$/u.test(auth.ticket)) return missing();
      const id=auth.ticket.split('.')[0], key=await digest(auth.ticket);
      room=rooms.get(id);
      const record=room??await store.read(id);
      if(!record) return missing();
      const rights=record.auth;
      seat=rights.invite===key ? rights.guest : Object.keys(rights.keys).find(f=>rights.keys[f]===key);
      if(!seat) return missing();
      if(!room) {
        const map=await loadMap(rights.host);
        const restored=SimEngine.importSession(record.archive,{map,matchId:id,humanSeats:true});
        if(!restored.ok) return denied('ROOM_SESSION','该场行动无法恢复，请核对校园档案版本。');
        room={id,auth:rights,engine:restored.engine,seats:new Map()};
      }
    }
    const ticket=room.id+'.'+random(), prior=room.auth;
    const keys={...prior.keys,[seat]:await digest(ticket)};
    const invitation=invite ? await digest(invite) : seat===prior.guest ? null : prior.invite;
    // Only a committed pass may start play, rotate a key or release held input.
    // The live clock and peer operations stay at the preview boundary until then.
    const draft=room.engine.previewSeat(seat);
    if(!draft.ok) return draft;
    const grants={...prior,keys,invite:invitation};
    room.changing=true;
    try {
      if(!await save(room,{...draft,auth:grants,online:room.seats.size+1})) return unavailable();
      peer.lease=room.engine.claimSeat(seat).lease;
      peer.room=room;
      room.auth=grants;
      room.seats.set(seat,peer);
    } finally {room.changing=false;}
    rooms.set(room.id,room);
    const {frame}=room.engine.seatSnapshot(peer.lease);
    return {ok:true,roomId:room.id,factionId:seat,ticket,...(invite?{invite}:{}),
      frame,nav:room.engine.survey()};
  }
  async function invite(room,lease) {
    if (lease.factionId!==room.auth.host) return denied('NO_AUTHORITY','请由房主联络对席。');
    if (room.seats.has(room.auth.guest)) return denied('SEAT_OCCUPIED','对席已接入。');
    const invite=room.id+'.'+random();
    const auth={...room.auth,invite:await digest(invite)};
    if(!await save(room,{auth})) return unavailable();
    room.auth=auth;
    return {ok:true,invite};
  }
  async function leave(peer) {
    if (!peers.delete(peer)) return closed();
    const {room,lease}=peer;
    if (!room) return closed();
    room.seats.delete(lease.factionId);
    const result=room.engine.releaseSeat(lease);
    publish(room);
    return await checkpointRoom(room) ? result : unavailable();
  }
  function process(peer,{op,auth,command}) {
    if (stopped || !peers.has(peer)) return closed();
    if (op==='enter') return admit(peer,auth);
    if (op==='leave') return leave(peer);
    const {room,lease}=peer;
    if (!room || room.seats.get(lease.factionId)!==peer) return closed();
    if (op==='invite') return invite(room,lease);
    if (op!=='send' || !commands.has(command?.type) ||
      Object.keys(command).some(k=>!['type','payload','actorId'].includes(k)) ||
      command.payload?.requestSeq!==undefined || command.payload?.targetAgentId!==undefined) {
      return denied('BAD_COMMAND','请使用本席的战场调令。');
    }
    return room.engine.submitSeat(lease,command.type,command.payload,command.actorId);
  }
  async function disconnect(peer) {
    await leave(peer);
    peer.port.postMessage({disconnect:true});
    peer.port.close();
  }
  function attach(port) {
    const peer={port,last:0,seen:Date.now()};
    peers.add(peer);
    port.onmessage=({data})=>{
      peer.seen=Date.now();
      if (data?.op==='pong') return;
      if (!Number.isSafeInteger(data?.id) || data.id<=peer.last) return;
      peer.last=data.id;
      ordered(async()=>{
        let body;
        try {body=await process(peer,data);}
        catch {body=unavailable();}
        port.postMessage({id:data.id,body});
        if(data.op==='enter' && body.ok) publish(peer.room);
        if(data.op==='leave' || (data.op==='enter' && !body.ok)) {
          if(!peer.room) peers.delete(peer);
          port.close();
        }
      });
    };
    port.addEventListener('close',()=>{if(peers.has(peer)) ordered(()=>disconnect(peer));},{once:true});
    port.start();
  }
  function heartbeat() {
    const now=Date.now();
    for(const peer of peers) {
      if (now-peer.seen>12000) ordered(()=>disconnect(peer));
      else peer.port.postMessage({ping:true});
    }
  }
  function step() {
    for(const room of rooms.values()) {
      if(room.changing || room.engine.frozen) continue;
      const {results}=room.engine.step(FIXED_DT);
      publish(room,results);
    }
  }
  function checkpoint() {
    return ordered(()=>Promise.all([...rooms.values()].map(checkpointRoom)));
  }
  function close() {
    stopped=true;
    return ordered(async()=>{
      for(const peer of peers) await disconnect(peer);
    });
  }
  return {attach,step,heartbeat,checkpoint,close};
}
