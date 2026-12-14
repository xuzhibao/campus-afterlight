import {SimEngine} from '../core/sim-engine.js';
import {sessionInfo} from '../core/persistence.js';

export const FIELD_ARCHIVE='ember-campus:r277:v3:field-session';
const failed=(code,message)=>({ok:false,code,message});
const unavailable=()=>failed('ARCHIVE_UNAVAILABLE','档案柜未接通，请把本局导出至文件。');
const conflict=()=>failed('ARCHIVE_CHANGED','档案已在别处更新，重新接入后再封存。');

// Host lifecycle only. The pair travels in one atomic storage write; the HUD
// receives summaries, never a rival's ledger or a mutable world reference.
export function sessionStore(storage,loadMap) {
  let active,revision;
  function load() {
    try {
      const raw=storage.getItem(FIELD_ARCHIVE);
      if (raw===null) return {ok:true,raw,current:null,backup:null};
      const {current,backup}=JSON.parse(raw);
      if(typeof current==='string' && (backup===null || typeof backup==='string')) {
        return {ok:true,raw,current,backup};
      }
    } catch { return unavailable(); }
    return failed('ARCHIVE_INVALID','档案目录已受损，请读入行动副本。');
  }
  function summary(key) {
    const pair=load();
    if(!pair.ok) return pair;
    return pair[key]===null?null:sessionInfo(pair[key]);
  }
  function write(pair,current,backup) {
    try {
      if (storage.getItem(FIELD_ARCHIVE)!==pair.raw) return conflict();
      const raw=JSON.stringify({current,backup});
      storage.setItem(FIELD_ARCHIVE,raw);
      revision=raw;
      return {ok:true};
    } catch { return unavailable(); }
  }
  function inspect(text) {
    const info=sessionInfo(text);
    if(!info.ok) return info;
    let map;
    try {map=loadMap(info.hostFactionId);}
    catch {return failed('UNKNOWN_SEAT','找不到档案中的阵营。');}
    const imported=SimEngine.importSession(text,{map,localRival:true});
    if(!imported.ok) return imported;
    return {ok:true,engine:imported.engine,map,info};
  }
  function resume() {
    const pair=load();
    if(!pair.ok) return pair;
    const result=inspect(pair.current);
    if(!result.ok) return result;
    result.engine.freezeSession();
    revision=pair.raw;
    active=result.engine;
    return result;
  }
  function restore(text,currentSim) {
    const result=inspect(text);
    if(!result.ok) return result;
    const pair=load();
    if(!pair.ok) return pair;
    const prior=pair.current??currentSim.exportSession();
    const frozen=result.engine.freezeSession();
    const receipt=write(pair,frozen,prior);
    if(!receipt.ok) return receipt;
    // Do not let the departing match's pagehide overwrite the new arrival.
    active=result.engine;
    return {...result,info:sessionInfo(frozen)};
  }
  function save(sim) {
    const pair=load();
    if(!pair.ok) return pair;
    const current=sim.freezeSession();
    const receipt=write(pair,current,pair.current===current?pair.backup:pair.current);
    if(!receipt.ok) return receipt;
    active=sim;
    return sessionInfo(current);
  }
  function freeze(sim) {
    if(active!==sim) return failed('UNBOUND','本局未封存。');
    const pair=load();
    if(!pair.ok) return pair;
    if(pair.raw!==revision) return conflict();
    const current=sim.freezeSession();
    if(current===pair.current) return {ok:true};
    return write(pair,current,pair.backup);
  }
  return {read:()=>summary('current'),previous:()=>summary('backup'),
    current:()=>load().current,backup:()=>load().backup,
    resume,restore,save,freeze};
}
