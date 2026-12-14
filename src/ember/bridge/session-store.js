import {SimEngine} from '../core/sim-engine.js';
import {sessionInfo} from '../core/persistence.js';

export const FIELD_ARCHIVE='ember-campus:r277:v3:field-session';
export const FIELD_WATCH='ember-campus:r277:v3:field-watch';
const failed=(code,message)=>({ok:false,code,message});
const unavailable=()=>failed('ARCHIVE_UNAVAILABLE','档案柜未接通，请把本局导出至文件。');
const conflict=()=>failed('ARCHIVE_CHANGED','档案已在别处更新，重新接入后再封存。');

// Host lifecycle only. The pair travels in one atomic storage write; the HUD
// receives summaries, never a rival's ledger or a mutable world reference.
export function sessionStore(storage,loadMap) {
  let active,revision,watchOwner,watchRevision;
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
  function watch() {
    try {
      const raw=storage.getItem(FIELD_WATCH);
      return raw===null ? null : sessionInfo(raw);
    } catch {return unavailable();}
  }
  function resumeWatch() {
    let raw;
    try {raw=storage.getItem(FIELD_WATCH);} catch {return unavailable();}
    const result=inspect(raw);
    if(!result.ok) return result;
    result.engine.freezeSession();
    watchOwner=result.engine;
    watchRevision=raw;
    return result;
  }
  function stage(sim) {
    const candidate=inspect(sim.exportSession());
    return candidate.ok ? {ok:true,text:candidate.engine.freezeSession()} : candidate;
  }
  // A return ticket is scoped to the actual engine we restored, never to a
  // seed or a map ID. Starting another game cannot commandeer a held site.
  function leave(sim) {
    if(active===sim) return freeze(sim);
    let before;
    try {before=storage.getItem(FIELD_WATCH);} catch {return unavailable();}
    if(watchOwner===sim) {
      if(before!==watchRevision) return conflict();
    } else if(before!==null) {
      return failed('WATCH_OCCUPIED','临时档已有战局，请手动封存本局。');
    }
    const candidate=stage(sim);
    if(!candidate.ok) return candidate;
    try {
      if(storage.getItem(FIELD_WATCH)!==before) return conflict();
      if(before!==candidate.text) storage.setItem(FIELD_WATCH,candidate.text);
    } catch {return unavailable();}
    watchOwner=sim;
    watchRevision=candidate.text;
    sim.freezeSession();
    return sessionInfo(candidate.text);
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
    if(active===currentSim && pair.raw!==revision) return conflict();
    const prior=active===currentSim || !pair.current ? currentSim.exportSession() : pair.current;
    const frozen=result.engine.freezeSession();
    const receipt=write(pair,frozen,prior);
    if(!receipt.ok) return receipt;
    // Do not let the departing match's pagehide overwrite the new arrival.
    active=result.engine;
    return {...result,info:sessionInfo(frozen)};
  }
  function seal(sim,automatic) {
    const pair=load();
    if(!pair.ok) return pair;
    if(active===sim && pair.raw!==revision) return conflict();
    // Stage the host pause on a validated import. A denied storage write
    // cannot consume a sequence number, settle an order or freeze gameplay.
    const candidate=stage(sim);
    if(!candidate.ok) return candidate;
    const current=candidate.text;
    if(!automatic || current!==pair.current) {
      const receipt=write(pair,current,automatic || current===pair.current ? pair.backup : pair.current);
      if(!receipt.ok) return receipt;
    } else revision=pair.raw;
    sim.freezeSession();
    active=sim;
    if(!automatic && watchOwner===sim) {
      // Clear only the exact interim copy just promoted to a signed slot.
      // Failure to retire it cannot undo the verified manual save.
      try {
        if(storage.getItem(FIELD_WATCH)===watchRevision) storage.removeItem?.(FIELD_WATCH);
      } catch {return {...sessionInfo(current),retainedWatch:true};}
      watchOwner=undefined;
      watchRevision=undefined;
    }
    return sessionInfo(current);
  }
  function freeze(sim) {
    if(active!==sim) return failed('UNBOUND','本局未封存。');
    return seal(sim,true);
  }
  return {read:()=>summary('current'),previous:()=>summary('backup'),
    current:()=>load().current,backup:()=>load().backup,
    resume,restore,save:sim=>seal(sim,false),freeze,watch,resumeWatch,leave};
}
