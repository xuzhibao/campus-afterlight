import {MAX_SESSION_CHARS,sessionInfo} from '../core/persistence.js';

// The renderer and HUD never receive raw host archives. The file and browser
// storage paths use the very same validated transfer and paused handoff.
export function fieldHost(shelf,sim) {
  let leaving=false;
  const read=()=>({current:shelf.read(),backup:shelf.previous(),retained:shelf.retained(),
    watch:shelf.watch(),binding:shelf.binding(sim)});
  function reconnect() {
    leaving=true;
    location.reload();
  }
  function transfer(text,fromReserve=false) {
    const result=fromReserve ? shelf.restoreRetained(sim) : shelf.restore(text,sim);
    if(!result.ok) return result;
    reconnect();
    return result.info;
  }
  function save() {return shelf.save(sim);}
  function exportFile() {
    const bytes=sim.exportSession(), info=sessionInfo(bytes);
    if (!info.ok) return info;
    const file=new Blob([bytes],{type:'application/json'});
    const link=document.createElement('a');
    link.href=URL.createObjectURL(file);
    link.download='EmberCampus-'+info.hostFactionId+'-'+info.tick+'.json';
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),1000);
    return info;
  }
  async function importFile(file) {
    const error={ok:false,message:'无法读取这份行动档案，请核对文件。'};
    if(file.size>MAX_SESSION_CHARS*4) return error;
    let text;
    try {text=await file.text();} catch {return error;}
    const info=sessionInfo(text);
    if(!info.ok) return info;
    return {ok:true,info,apply:()=>transfer(text)};
  }
  function load() {
    const result=shelf.resume();
    if(!result.ok) return result;
    reconnect();
    return result.info;
  }
  return {read,save,exportFile,importFile,load,restoreBackup:()=>transfer(shelf.backup()),
    restoreRetained:()=>transfer(null,true),
    leave:()=>{if(!leaving) return shelf.leave(sim);}};
}
