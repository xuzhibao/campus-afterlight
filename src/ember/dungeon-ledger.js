// The original DungeonSession owns checkpoints/outcomes; only storage is scoped.
import {RUN_KEY,RESULT_KEY,SAVE_KEY} from '../mud-storage.js';
import {DungeonSession,abandonDungeonRun} from '../rpg-dungeon-session.js';
import {dungeonRunFor} from '../rpg-dungeon-loadout.js';
import {GameSimulation} from '../simulation.js';
import {CAMPUS_SAVE_KEY} from './persistence.js';

const fail=message=>({ok:false,message}),ok=message=>({ok:true,message});
const KEYS={[RUN_KEY]:CAMPUS_SAVE_KEY+'-dungeon-run-v1',[RESULT_KEY]:CAMPUS_SAVE_KEY+'-dungeon-result-v1'};
function read(storage,key){
 const raw=storage.getItem(key);if(raw===null)return null;
 const value=JSON.parse(raw);if(!value||typeof value!=='object'||Array.isArray(value))throw Error('副本凭证结构无效，未覆盖原数据。');return value;
}
export class CampusDungeonLedger {
 constructor(bridge,{storage,writeCampus,canWrite,arena,notify,onSettled,onPhase}){
  Object.assign(this,{bridge,storage,writeCampus,canWrite,arena,notify,onSettled,onPhase});this.simulation=null;this.session=null;this.error='';this.phase='';
  this.scoped={
   getItem:key=>key===SAVE_KEY?JSON.stringify(bridge.game.exportSave(Date.now())):storage.getItem(this.key(key)),
   setItem:(key,raw)=>{
    if(key===SAVE_KEY){bridge.commitDungeonSave(JSON.parse(raw),writeCampus);return;}
    storage.setItem(this.key(key),raw);
   },
   removeItem:key=>storage.removeItem(this.key(key)),
  };
 }
 key(key){if(!KEYS[key])throw Error('不能写入原角色或原副本存储区。');return KEYS[key];}
 view(){
  const token=this.bridge.game.state.pendingDungeon?.token;if(!token)return{pending:false};
  try{
   const campus=read(this.storage,CAMPUS_SAVE_KEY);
   if(campus?.rpg&&campus.rpg.pendingDungeon?.token!==token)throw Error('此局已在其他页面结算或切换，请重新载入；不会覆盖新记录。');
   const localRun=read(this.storage,KEYS[RUN_KEY]),localResult=read(this.storage,KEYS[RESULT_KEY]);
   if(localRun&&localRun.token!==token||localResult&&localResult.token!==token)throw Error('新校园副本凭证与当前角色不一致，已保留两份记录，请先导出存档。');
   const portable=this.bridge.world.dungeon?.token===token?this.bridge.world.dungeon:null;
   if(portable&&(portable.version!==1||portable.unreadable&&!localRun))throw Error('导出的副本记录不可恢复，未重置本局；请保留原始备份。');
   let run=localRun||portable?.run,result=localResult||(!localRun?portable?.result:null);
   if(run&&run.token!==token||result&&result.token!==token)throw Error('导出的副本记录与当前角色不一致。');
   if(!run&&!portable){const original=read(this.storage,RUN_KEY);if(original?.token===token)run=original;}
   if(!result&&!localRun&&!portable){const original=read(this.storage,RESULT_KEY);if(original?.token===token)result=original;}
   const state=this.simulation?.state||run?.checkpoint?.state;
   return{pending:true,token,run,result,seconds:Number.isFinite(state?.time)?state.time:null,kills:Number.isFinite(state?.kills)?state.kills:null,phase:state?.phase||null,reason:''};
  }catch(error){return{pending:true,token,reason:'无法读取待结算副本：'+error.message};}
 }
 _adopt(){
  const view=this.view();if(!view.pending)return fail('当前没有待结算副本。');if(view.reason)return fail(view.reason);
  try{
   // Copy the original outcome first; once a local run exists, its fork must
   // never adopt later results written by the independent legacy character.
   if(view.result&&!read(this.storage,KEYS[RESULT_KEY]))this.storage.setItem(KEYS[RESULT_KEY],JSON.stringify(view.result));
   if(!read(this.storage,KEYS[RUN_KEY])){
    const marker=this.bridge.world.dungeonRun;
    const run=view.run||{...dungeonRunFor(this.bridge.game,view.token),arenaVersion:marker?.token===view.token?marker.arenaVersion:0};
    this.storage.setItem(KEYS[RUN_KEY],JSON.stringify(run));
   }
   return{ok:true,run:read(this.storage,KEYS[RUN_KEY]),result:view.result};
  }catch{return fail('副本凭证复制/准备失败，原角色与原记录未清除，请检查存储空间。');}
 }
 prepare(){
  if(!this.canWrite())return fail('当前校园会话已停止写入。');
  if(this.bridge.game.state.pendingDungeon)return fail('请先继续或结算已准备的副本，不会重新扣票。');
  try{
   const records=[RUN_KEY,RESULT_KEY].map(key=>[key,read(this.storage,KEYS[key])]),settled=this.bridge.game.getDungeonReport()?.token;
   if(records.some(([,value])=>value&&value.token!==settled))return fail('校园副本区仍有另一局凭证，未覆盖；请先恢复对应角色或导出存档。');
   for(const[key,value]of records)if(value)this.scoped.removeItem(key);
  }catch{return fail('无法保全校园副本凭证，未准备或扣票。');}
  const result=this.bridge.prepareDungeonSave(this.writeCampus);if(!result.ok)return result;
  const adopted=this._adopt();return adopted.ok?result:fail('入场已扣票并保存，待结算凭证保留；请重试“恢复检查点”，不会再扣票。');
 }
 open({restoring=false}={}){
  if(!restoring&&!this.canWrite())return fail('当前校园会话已停止写入，未恢复或修改检查点。');
  const adopted=this._adopt();if(!adopted.ok)return adopted;
  if(adopted.result)return fail('本局已有结束凭证，请先结算返校，不能重新开始。');
  const run=adopted.run,version=run.arenaVersion??0;
  if(![0,1].includes(version))return fail('副本地图版本不受支持，原检查点已保留。');
  const data=version===1?this.arena.data:this.arena.legacy;
  const simulation=new GameSimulation({...data,mode:'survival',zoneId:run.checkpoint?.zoneId||(version===1?'dungeon':'outskirts'),seed:Date.now()>>>0});
  const session=new DungeonSession({storage:this.scoped,run,onError:message=>{this.error=message;this.notify(message,true);}});
  this.error='';if(!session.prepare(simulation))return fail(this.error||'副本检查点不能恢复，未重置本局。');
  // Resuming never replays background time or silently starts a new run.
  if(simulation.state.phase==='playing')simulation.togglePause();
  this.simulation=simulation;this.session=session;this.data=data;this.phase='';
  if(!this.checkpoint(true))return fail(this.error||'恢复后的进度尚未保存，请重试。');
  this._phase();return ok('副本检查点已恢复；未再次扣票。准备完成后开始，已进行的局保持暂停。');
 }
 _phase(){const phase=this.simulation?.state.phase;if(phase&&phase!==this.phase){this.phase=phase;this.onPhase(phase);}}
 tick(dt,input){
  if(!this.simulation||this.error||this.session.result)return;
  this.simulation.update(dt,input);
  for(const event of this.simulation.consumeEvents()){
   if(event.type==='waveWarning')this.notify('下一波感染潮将在5秒后抵达。');
   if(event.type==='loot')this.notify(event.name+'：本局材料 +'+event.amount+'。');
  }
  if((!this.session.update(this.simulation)||this.session.result)&&this.simulation.state.phase==='playing')this.simulation.togglePause();
  this._phase();
 }
 checkpoint(force=false){
  if(!this.simulation)return true;
  const saved=['won','dead'].includes(this.simulation.state.phase)?this.session.update(this.simulation):this.session.checkpoint(this.simulation,force);
  if(!saved&&this.simulation.state.phase==='playing')this.simulation.togglePause();return saved;
 }
 action(kind,id=null,direction={}){
  if(!this.canWrite())return fail('当前校园会话已停止写入，未执行副本动作。');
  const sim=this.simulation;if(!sim)return fail('请先恢复副本检查点。');
  if(kind==='retreat')return this.leave();
  if(kind==='retry'){
   if(!this.checkpoint(true))return fail(this.error||'副本保存尚未恢复。');
   this.error='';return ok(this.session.result?'结束凭证已保存，请重试结算返校。':'副本保存已恢复；按P继续，或结算返校。');
  }
  if(this.error)return fail(this.error+' 请先重试保存。');
  if(this.session.result)return fail('本局已结束，请结算返校。');
  let success=false;
  if(kind==='start')success=sim.start();
  else if(kind==='pause'&&['playing','paused'].includes(sim.state.phase)){sim.togglePause();success=true;}
  else if(kind==='upgrade')success=sim.chooseUpgrade(id);
  else if(kind==='auto'&&['playing','upgrade'].includes(sim.state.phase)){sim.toggleAuto();success=true;}
  else if(sim.state.phase==='playing'){
   const actions={dash:()=>Math.hypot(direction.x||0,direction.z||0)>.01?sim.dash(direction.x,direction.z):sim.dash(),trap:()=>sim.placeTrap(),heal:()=>sim.heal(),interact:()=>sim.interact(id),smash:()=>sim.smash(id)};
   success=actions[kind]?.()||false;
  }
  if(!success)return fail('未执行，请检查阶段、距离、材料、耐力与冷却。');
  if(!this.checkpoint(true))return fail(this.error||'动作已执行但保存失败，副本已暂停，请重试保存。');
  this._phase();return ok(kind==='heal'?'消耗5份本局材料完成包扎。':kind==='pause'?'副本'+(sim.state.phase==='paused'?'已暂停。':'已继续。'):'副本动作已执行。');
 }
 leave(){
  if(!this.canWrite())return fail('当前校园会话已停止写入，未复制或结算原副本。');
  if(this.simulation&&!this.session.settle(this.simulation.state)){if(this.simulation.state.phase==='playing')this.simulation.togglePause();return fail(this.error||'结束凭证未保存，请重试。');}
  const adopted=this._adopt();if(!adopted.ok)return adopted;
  const result=abandonDungeonRun(this.bridge.game,this.scoped,Date.now());
  if(result.ok){this.release();this.onSettled();}
  return result;
 }
 snapshotForExport(){
  const token=this.bridge.game.state.pendingDungeon?.token;if(!token)return null;
  const payload={version:1,token,run:null,result:null};
  if(this.simulation){payload.run={...this.session.run,checkpoint:this.simulation.exportSnapshot()};payload.result=this.session.result;return payload;}
  try{const view=this.view();if(view.reason)throw Error(view.reason);payload.run=view.run;payload.result=view.result;}
  catch{payload.unreadable={run:this.storage.getItem(KEYS[RUN_KEY]),result:this.storage.getItem(KEYS[RESULT_KEY])};}
  return payload;
 }
 release(){this.simulation=null;this.session=null;this.error='';this.phase='';}
 suspend(){
  if(this.simulation?.state.phase==='playing')this.simulation.togglePause();
  return this.checkpoint(true);
 }
}
