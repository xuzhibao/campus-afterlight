// Host-only wire format. A scenario fingerprint binds the archive to the
// loaded survey and rules, never a path or a client-provided map.
import {BLUEPRINTS} from './blueprint-system.js';
import {validateSessionState} from './session-state.js';

const FORMAT='ember-campus/session', VERSION=1;
export const MAX_SESSION_CHARS=2**21;
const error=(code,message)=>({ok:false,code,message});
const invalid=()=>error('INVALID_SESSION','会话档案受损，请改读备份。');
const mismatch=()=>error('SESSION_MISMATCH','地图或席位不符，请核对行动档案。');
const record=v=>v!==null && typeof v==='object' && !Array.isArray(v);
const exact=(o,keys)=>record(o) && Object.keys(o).length===keys.length && keys.every(k=>Object.hasOwn(o,k));
const id=s=>typeof s==='string' && s.length>0 && s.length<=256;

// Distinguish a missing property, an explicit undefined on a surveyed
// fixture, and a true null. Steering can also carry negative zero.
function encode(_key,value) {
  if(value instanceof Uint8Array) return Array.from(value);
  if(value===undefined) return {$:'void'};
  if(Object.is(value,-0)) return {$:'-0'};
  if(typeof value==='number' && !Number.isFinite(value)) throw new TypeError('无效数值');
  return value;
}
function unpack(value,depth=0) {
  if(depth>32) throw new RangeError('档案层级超限');
  if(!value || typeof value!=='object') return value;
  if(Object.hasOwn(value,'$')) {
    if(!exact(value,['$']) || !['void','-0'].includes(value.$)) throw new TypeError('未知字段标识');
    return value.$==='void'?undefined:-0;
  }
  for(const key of Object.keys(value)) {
    if(Object.hasOwn(Object.prototype,key) || key==='prototype') throw new TypeError('无效字段');
    value[key]=unpack(value[key],depth+1);
  }
  return value;
}

// FNV-1a over both bytes of each code unit detects truncation and changed
// payloads. Structural and gameplay validation below are independent of it.
function checksum(value) {
  const text=JSON.stringify(value,encode);
  let h=2166136261;
  for(let i=0;i<text.length;i++) {
    const n=text.charCodeAt(i);
    h=Math.imul(h^(n&255),16777619);
    h=Math.imul(h^(n>>>8),16777619);
  }
  return (h>>>0).toString(16).padStart(8,'0');
}

export function scenarioKey(map) {
  const {mapId,nav,zones,barriers,factions,beacon,events,units,structures,powerGraph,surfaces}=map;
  return checksum({mapId,nav,zones,barriers,factions,beacon,events,units,structures,powerGraph,surfaces,BLUEPRINTS});
}

export function encodeSession(world,scenario,localRival) {
  const data={format:FORMAT,version:VERSION,scenario,localRival,world};
  const text=JSON.stringify({...data,checksum:checksum(data)},encode);
  if(text.length>MAX_SESSION_CHARS) throw new RangeError('会话档案超出容量，请精简队列。');
  return text;
}

function envelope(text) {
  if(typeof text!=='string' || text.length>MAX_SESSION_CHARS) return invalid();
  const parsed=JSON.parse(text);
  if(!exact(parsed,['format','version','scenario','localRival','world','checksum'])) return invalid();
  const {format,version,scenario,localRival,world,checksum:stamp}=parsed;
  if(format!==FORMAT || version!==VERSION || world?.schemaVersion!==3) {
    return error('SESSION_VERSION','档案版本不符，请选择本期行动档案。');
  }
  if(typeof localRival!=='boolean' || typeof scenario!=='string' || !/^[0-9a-f]{8}$/.test(scenario) ||
      checksum({format,version,scenario,localRival,world})!==stamp) return invalid();
  unpack(world);
  const {meta}=world;
  const room=meta?.humanSeats===true;
  if((room && (localRival || typeof meta.started!=='boolean')) || !exact(world,['schemaVersion','meta','beacon','factions','map','entities','campaign']) ||
     !exact(meta,['mode','seed','mapId','tick','matchId','hostFactionId','paused','commands',...(room?['humanSeats','started']:[])]) ||
     !id(meta.matchId) || !id(meta.mapId) || !id(meta.hostFactionId) ||
     !Object.hasOwn(world.factions,meta.hostFactionId) || world.factions[meta.hostFactionId].type!=='human' ||
     !Number.isSafeInteger(meta.tick) || meta.tick<0 || !Number.isSafeInteger(meta.seed) ||
     !['mvp','campaign','skirmish'].includes(meta.mode) || typeof meta.paused!=='boolean') return invalid();
  const {commands,...summary}=meta;
  return {ok:true,world,scenario,info:{ok:true,...summary,localRival}};
}

// Only this allowlisted header is needed to select a scenario on the title
// screen. A preview never promotes the archive into a playable session.
export function sessionInfo(text) {
  try {
    const data=envelope(text);
    return data.ok?Object.freeze(data.info):data;
  } catch { return invalid(); }
}

export function decodeSession(text,options) {
  try {
    const data=envelope(text);
    if(!data.ok) return data;
    const {map,localRival,matchId}=options;
    if(data.info.mapId!==map.mapId || data.scenario!==scenarioKey(map) ||
       !!options.humanSeats!==!!data.info.humanSeats ||
       (localRival!==undefined && data.info.localRival!==localRival) ||
       (matchId!==undefined && data.info.matchId!==matchId)) return mismatch();
    validateSessionState(data.world,map,data.info.localRival);
    return data;
  } catch { return invalid(); }
}
