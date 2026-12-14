// A rescue moves the survivor, never the campus fixtures or independent field orders.
export const LEGACY_RECOVERY_CAMP=Object.freeze({x:61,z:375,name:'南生活区避难营地'});

// The title reflects a saved run or one already begun in this page.
export function campusRunTitle(storedRaw){
 let active=storedRaw!==null,fromDisk=active;
 function begin(){active=true;fromDisk=false;}
 // Opening the title again in this page only unpauses the same survivor.
 return {get active(){return active;},begin,enter(){const resumed=fromDisk;begin();return resumed;}};
}

// Earlier campus saves carried their wounded ceiling as rpg.maxHp. Only an
// actual field trauma authorizes carrying a reduction into the role ledger.
export function recoverRoleLedger(save,pz){
 if(!save||save.campusCasualty||!pz?.permanentTrauma||!Number.isFinite(save.maxHp))return save;
 const loss=Math.max(0,100+((save.level||1)-1)*6-save.maxHp);
 return {...save,campusCasualty:{loss,fallen:!!pz.fallenSurvivor}};
}

export function clearCasualtyOrders(ui){
 ui.queue.current=null;ui.queue.jobs.length=0;ui.queue.paused=false;
 ui.path=[];ui.scheduleTravel=null;ui.mark=null;ui.keys.clear();
 ui.rmbDown=false;ui.rmbAimUsed=false;ui.aiming=false;ui.mouseWorld=null;
}

export function resolveCampusKnockout(state,core,{camp,permaDeath,now}){
 const pz=state.pz,info=pz?.knockoutPending;
 if(!info||pz.fallenSurvivor)return null;
 pz.knockoutPending=null;
 pz.permanentTrauma=(pz.permanentTrauma||0)+1;
 pz.drivingVehicleId=null; // rescue never pulls an abandoned vehicle into camp
 if(permaDeath||pz.permanentTrauma>=3){
  pz.fallenSurvivor={attacker:info.attacker};
  core.campusCasualty={loss:core.campusCasualty?.loss||0,fallen:true};
  return {terminal:true,attacker:info.attacker};
 }
 const previous=core.maxHp;
 core.maxHp=Math.max(60,Math.round(previous*.9));
 core.campusCasualty={loss:(core.campusCasualty?.loss||0)+previous-core.maxHp,fallen:false};
 core.hp=Math.max(30,Math.round(core.maxHp*.35));
 state.player.health=Math.round(core.hp/core.maxHp*100);
 state.player.x=camp.x;state.player.z=camp.z;
 pz.invulnUntil=now+3;
 // Aid follows the original save's part order. Report the site we actually
 // treated; the health chart orders the remaining sites anatomically.
 const [treatedPart=null,wound]=Object.entries(pz.parts||{}).find(([,part])=>part.wound!=='none'&&!part.bandaged)??[];
 if(wound){wound.bandaged=true;wound.hp=Math.max(45,wound.hp);}
 const lost=[];
 for(let i=state.bag.length-1;i>=0;i--){
  const item=state.bag[i];
  if(!item.equipped&&item.qty>1){
   const qty=Math.max(1,Math.floor(item.qty*.35));item.qty-=qty;lost.push({type:item.type,qty});
  }
 }
 return {terminal:false,attacker:info.attacker,lost,treatedPart};
}
