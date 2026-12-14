import {FIXED_DT,SimEngine} from '../core/sim-engine.js';
import {fieldHost} from './field-host.js';
import {installMCP,connectMCP} from './mcp-channel.js';
import {createDutyController} from './duty-controller.js';
import {openRoom,joinRoom} from './room-client.js';
import {ROOM_SEAT,inviteWindow} from './seat-window.js';

// The local host owns a fixed clock. Only its own seat leaves this module.
export function soloSession(map,shelf,restored) {
  const sim=restored??new SimEngine({map,seed:1,localRival:true});
  const {factionId}=map.spawns.find(p=>map.factions[p.factionId].type==='human');
  const snapshot=()=>sim.snapshot(factionId);
  const host=fieldHost(shelf,sim);
  const initial=snapshot();
  function connect() {
    const {port1,port2}=new MessageChannel();
    return connectMCP(port2,installMCP(sim,port1,factionId));
  }
  const client=createDutyController({connect,factionId,matchId:initial.meta.matchId});
  function step() {
    const {results}=sim.step(FIXED_DT);
    return {frame:snapshot(),results:results.filter(r=>r.factionId===factionId)};
  }
  function leave(cached) {
    if(cached) client.cancel();
    else client.close();
    const receipt=host.leave();
    if(cached && !receipt?.ok) sim.freezeSession();
    return receipt;
  }
  return {factionId,initial,nav:map.nav,step,snapshot,leave,client,host,
    submit:({type,payload,actorId})=>sim.submit(factionId,type,payload,actorId)};
}

// The two-seat path has no game loop or access to the solo file cabinet.
// The worker authenticates its port once and supplies filtered frames and
// sequence numbers. Neither the seat handle nor its key goes to the HUD.
export async function linkedSession(mode,factionId) {
  const stored=sessionStorage.getItem(ROOM_SEAT);
  const line=mode==='create' && !stored ? openRoom({factionId}) : joinRoom(stored);
  let grant;
  try {grant=await line.ready;}
  catch(error) {
    if(error.code==='BAD_TICKET') sessionStorage.removeItem(ROOM_SEAT);
    throw error;
  }
  try {sessionStorage.setItem(ROOM_SEAT,grant.ticket);}
  catch {
    await line.close();
    throw new Error('请允许本窗口保留席位，再接入战场。');
  }
  history.replaceState(null,'',location.pathname+'?room=seat');
  let invitation=grant.invite;
  async function invite() {
    if(!invitation) return line.invite();
    const result={ok:true,invite:invitation};
    invitation=undefined;
    return result;
  }
  return {factionId:grant.factionId,initial:grant.frame,nav:grant.nav,
    invite:()=>inviteWindow(invite),subscribe:line.subscribe,leave:line.close,disconnected:line.disconnected,
    submit:({type,payload,actorId})=>line.send({type,payload,actorId})};
}
