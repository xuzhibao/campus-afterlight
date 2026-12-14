import {planDefense} from '../core/defense-planner.js';
import {MCP_TIMEOUT_MS} from './mcp-channel.js';

const silent=new Set(['NO_REQUEST','WRONG_SEAT','SCOPE_MISMATCH','ALREADY_HANDLED','PAUSED','CANCELLED']);
const lost=code=>code==='TIMEOUT' || code==='CLOSED';
const fault=code=>Object.assign(new Error(code),{code});

// connect(mode) opens a fresh private MCP endpoint for the SAME match and seat.
// Only transport lifetimes live here. The journal owns dispatch and settlement.
export function createDutyController({connect,factionId,matchId,onChange}) {
  let line,job,closed=false;
  function state() {
    const {mode,reason,online}=line;
    const status=closed ? 'offline' : !online ?
      (reason==='TIMEOUT'?'late':reason?'offline':'waiting') :
      job ? 'waiting' : mode==='local' ? 'local' : 'live';
    return {mode,status,reason,busy:!!job,seq:job?.seq,issued:!!job?.issued};
  }
  const announce=()=>onChange?.(state());

  function dropped(origin,code) {
    if (closed || origin!==line) return;
    if (origin.mode==='primary') open('local',code);
    else {
      origin.online=false;
      origin.reason=code;
      announce();
    }
  }
  function open(mode,reason=null) {
    const old=line, client=connect(mode);
    const current=line={mode,reason,client,online:false};
    old?.client.close();
    client.disconnected.then(code=>dropped(current,code));
    client.ready.then(()=>{
      if (current===line && !closed) {
        current.online=true;
        announce();
      }
    },error=>dropped(current,error.code));
    if (old) announce();
    return client.ready;
  }
  function disconnect() {
    if (closed) return Promise.reject(fault('CLOSED'));
    return line.mode==='local' ? line.client.ready : open('local','CLOSED');
  }
  function reconnect() {
    if (closed) return Promise.reject(fault('CLOSED'));
    job=undefined;
    return open('primary');
  }
  function cancel() {
    if (!job || job.issued) return false;
    job=undefined;
    open(line.mode,line.reason);
    return true;
  }
  function close() {
    if (closed) return;
    closed=true;
    job=undefined;
    line.client.close();
    announce();
  }
  async function read(origin,name) {
    const uri='ember://'+name+'/'+factionId;
    const response=await origin.client.request('resources/read',{uri});
    const body=JSON.parse(response.contents[0].text);
    if (body.factionId!==factionId || body.matchId!==matchId) throw fault('SCOPE_MISMATCH');
    return body;
  }

  // One budget covers discovery and the whole survey, not one per resource.
  // A delayed read has no write continuation outside this race.
  async function decide(origin,seq) {
    const expires=Date.now()+MCP_TIMEOUT_MS;
    let timer;
    try {
      const [tactical,blueprints,log]=await Promise.race([
        Promise.all(['tactical-state','blueprints','event-log'].map(name=>read(origin,name))),
        new Promise((_,reject)=>{timer=setTimeout(()=>reject(fault('TIMEOUT')),MCP_TIMEOUT_MS);})
      ]);
      const plan=planDefense({seq,factionId,tactical,blueprints,log});
      if (Date.now()>=expires) throw fault('TIMEOUT');
      return plan;
    } finally { clearTimeout(timer); }
  }
  function check(ticket,origin) {
    if (job!==ticket || closed) throw fault('CANCELLED');
    if (line!==origin) throw fault('CLOSED');
  }
  async function issue(ticket,origin) {
    const {seq}=ticket, {mode}=origin;
    const plan=await decide(origin,seq);
    check(ticket,origin);
    const {code,text}=plan;
    if (silent.has(code)) return {ok:false,seq,mode,code};
    const alert=!['QUESTION','NEGATED','AMBIGUOUS','UNSUPPORTED','MULTIPLE','NO_LOCATION'].includes(code);
    const tool=plan.ok ? plan.tool : {name:'send_team_chat',arguments:{text,alert}};
    ticket.issued=true;
    announce();
    const result=await origin.client.request('tools/call',{
      name:tool.name,arguments:{...tool.arguments,requestSeq:seq}
    });
    check(ticket,origin);
    const receipt=result.structuredContent;
    if (!receipt.ok) return {ok:false,seq,mode,code:receipt.code,text:receipt.message};
    return plan.ok ? {ok:true,seq,mode,code:'QUEUED',receipt,text} :
      {ok:false,seq,mode,code,reply:receipt,text,missing:plan.missing};
  }
  async function reconcile(ticket,origin) {
    const {seq}=ticket, {mode}=origin;
    const log=await read(origin,'event-log');
    check(ticket,origin);
    const entry=log.entries.find(e=>e.seq===seq && e.kind==='player');
    if (!entry?.dispatch && !entry?.reply) return {ok:false,seq,mode,code:'UNCONFIRMED'};
    return {ok:!!entry.dispatch && entry.dispatch.status!=='rejected',seq,mode,
      code:'RECOVERED',dispatch:entry.dispatch,reply:entry.reply};
  }

  // Only a fresh, settled player message initiates a turn. Opening a file,
  // connecting, and changing duty stations never scan for unfinished orders.
  async function turn(seq) {
    if (closed || job) return {ok:false,seq,mode:line.mode,code:closed?'CLOSED':'BUSY'};
    const ticket=job={seq,issued:false}, origin=line;
    announce();
    try {
      try { return await issue(ticket,origin); }
      catch(error) {
        if (job!==ticket || !lost(error.code) || origin.mode!=='primary') throw error;
        dropped(origin,error.code);
        // A lost write acknowledgement is not permission to repeat the order.
        return await (ticket.issued ? reconcile(ticket,line) : issue(ticket,line));
      }
    } catch(error) {
      if (job!==ticket) return {ok:false,seq,mode:line.mode,code:'CANCELLED'};
      if (!error.code) throw error;
      return {ok:false,seq,mode:line.mode,code:error.code};
    } finally {
      if (job===ticket) {
        job=undefined;
        announce();
      }
    }
  }
  open('primary');
  return Object.freeze({state,turn,disconnect,reconnect,cancel,close,
    get ready(){return line.client.ready;},
    request:(method,params)=>line.client.request(method,params)});
}
