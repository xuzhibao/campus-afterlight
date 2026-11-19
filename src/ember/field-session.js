// The simulation owns movement/combat; MudGame owns inventory, rewards and risk.
import {GameSimulation} from '../simulation.js';
import {createExpansionMap,ZONES} from '../expansion-maps.js';
import {syncWorldResources} from '../rpg-carry.js';
import {approachInteraction} from '../rpg-approach.js';
import {SERVICE_POINTS} from './service-points.js';
import {fieldModel,fieldParts} from './field-view.js';
import {CampusFieldStories} from './field-stories.js';
import {fieldProgress} from '../rpg-schedule.js';

const fail=message=>({ok:false,message}),ok=message=>({ok:true,message});
const zones=['outskirts','reactor'];
export class CampusFieldSession {
 constructor(bridge,{sceneChanged,notify,dungeon,onStoryOpen,canAct}){
  const snapshots=bridge.game.state.fieldSnapshots;if(snapshots!==undefined&&(!snapshots||typeof snapshots!=='object'||Array.isArray(snapshots)))throw Error('远征快照索引无效，未清除原数据。');
  Object.assign(this,{bridge,sceneChanged,notify,dungeon});this.maps=new Map();this.zone='campus';this.simulation=null;this.suspended=false;bridge.field=this;this.stories=new CampusFieldStories(this,{opened:onStoryOpen,canAct});
 }
 get game(){return this.bridge.game;}
 get world(){return this.bridge.world;}
 get active(){return !!this.simulation;}
 get isDungeon(){return this.zone==='dungeon'&&this.active;}
 get data(){return this.isDungeon?this.dungeon.data:this.maps.get(this.zone)?.data;}
 get model(){return this.isDungeon?this.dungeon.arena.model:this.maps.get(this.zone)?.model;}
 inCombat(){return this.active&&this.simulation.state.enemies.some(e=>e.hp>0&&Math.hypot(e.x-this.world.player.x,e.z-this.world.player.z)<7);}
 _map(zone){
  if(!this.maps.has(zone)){const map=createExpansionMap(zone);this.maps.set(zone,{data:map.data,model:fieldModel(map.scene)});}
  return this.maps.get(zone);
 }
 restore(){
  const active=this.world.activeDungeon;
  if(active){
   if(active.version!==1||active.token!==this.game.state.pendingDungeon?.token)return fail('副本场景与角色凭证不一致，未覆盖原记录。');
   const view=this.dungeon.view();if(view.reason)return fail(view.reason);
   if(view.result){this.finishDungeon();return ok('副本已有结束凭证，请在V→副本结算返校。');}
   return this.openDungeon({restoring:true});
  }
  const saved=this.world.activeField;if(!saved)return ok('');
  if(saved.version!==1||!zones.includes(saved.zone))return fail('远征场景版本无效，原场景数据未清除，请先导出存档。');
  if(this.game.state.zoneId==='campus'&&this.game.state.roomId==='clinic')return this._return('clinic','离线远征触发救援，已回到校医院；损耗按原角色账本记录。');
  return this.enter(saved.zone,{restore:true});
 }
 prepareDungeon(){
  if(this.active)return fail('请先安全返校，再准备副本。');
  const result=this.dungeon.prepare();return result.ok?this.openDungeon():result;
 }
 openDungeon({restoring=false}={}){
  if(this.active&&!this.isDungeon)return fail('请先从野外安全返校。');
  const resuming=this.isDungeon,result=this.dungeon.open({restoring});if(!result.ok)return result;
  this.zone='dungeon';this.simulation=this.dungeon.simulation;this.suspended=false;this.scheduleEntry=false;
  this.game.state.activity=null;this.game.state.fieldAuto=false;this.game.state.roomId='stadium';
  this.world.activeDungeon={version:1,token:this.game.state.pendingDungeon.token};
  this._position();this.bridge.refresh();this.sceneChanged({resuming});this.checkpoint();return result;
 }
 finishDungeon(){
  this.dungeon.release();this.zone='campus';this.simulation=null;this.scheduleEntry=false;delete this.world.activeDungeon;
  const point=SERVICE_POINTS[this.game.state.roomId]||SERVICE_POINTS.stadium;
  Object.assign(this.world.player,{x:point.x,z:point.z});this.game.state.zoneId='campus';this.game.state.fieldAuto=false;this.game.state.worldPlayer={x:point.x,z:point.z};
  this.bridge.refresh();this.sceneChanged();
 }
 enter(zone,{restore=false,schedule=false}={}){
  if(!zones.includes(zone))return fail('远征区域不存在。');
  if(this.active&&!restore)return fail('请先安全撤回校园，再切换远征区域。');
  if(this.bridge.inventoryReason())return fail(this.bridge.inventoryReason());
  const quote=this.game.getExpeditionPreview(zone);if(quote.requirements.length)return fail(quote.requirements.join('；'));
  const map=this._map(zone),next=new GameSimulation({...map.data,zoneId:zone,mode:'field',bounds:42,seed:Date.now()>>>0});
  next.state.wave=zone==='reactor'?5:1;next.start();next._waveAt=Infinity;next._spawn=3;
  const snapshot=this.game.state.fieldSnapshots?.[zone];
  if(snapshot){
   try{if(!next.restoreSnapshot(snapshot,{safeResume:true}))return fail('此区域的原进度无法恢复，未重置地图或覆盖快照。请先导出存档。');}
   catch{return fail('此区域的原进度无法恢复，未重置地图或覆盖快照。请先导出存档。');}
  }else next.consumeEvents();
  for(const c of this.world.containers.filter(c=>c.zone===zone&&!c.ground))if(!next.obstacles.some(o=>o.id==='storage-'+c.coreId)&&next._free(c.x,c.z,1))next.obstacles.push({id:'storage-'+c.coreId,x:c.x,z:c.z,w:1.6,d:.9});
  next._buildGrid();next._flowTimer=0;
  const marker=restore?this.world.activeField:null,resuming=restore&&this.active&&this.zone===zone;
  this.scheduleEntry=restore?marker?.forSchedule===true:schedule===true;
  if(!restore){
   this.bridge.capture();const configured=this.game.configureExpedition({zone});if(!configured.ok)return configured;
   this.checkpoint();
   if(!schedule)this.bridge.interrupt('已手动进入远征，原排程暂停。');
   if(!this.active)this.world.campusReturn={x:this.world.player.x,z:this.world.player.z};
  }
  this.zone=zone;this.simulation=next;this.suspended=false;
  const s=this.game.state;s.zoneId=zone;s.roomId=zone==='reactor'?'tower':'gate';
  this.world.activeField={version:1,zone,auto:schedule?true:marker?marker.auto===true:true,paused:marker?.paused===true,returning:marker?.returning===true,forSchedule:this.scheduleEntry===true};
  next.state.phase=this.world.activeField.paused?'paused':'playing';next.state.field.retreating=this.world.activeField.returning;
  next.state.auto=this.world.activeField.auto;this._syncIn();this.stories.restore();this._activity();this._position();this.bridge.refresh();this.sceneChanged({resuming});this.checkpoint();
  return ok('已进入 '+ZONES.find(z=>z.id===zone).name+'；V远征 / R交互 / G挂机。');
 }
 _syncIn(){
  const s=this.game.state,sim=this.simulation;sim.state.maxHp=s.maxHp;sim.state.hp=s.hp;sim.state.resources=s.inventory.scrap||0;
  sim.applyCombatStats(this.game.getCombatStats());sim.setFieldPolicy(s.expedition);
 }
 _activity(){
  const s=this.game.state,sim=this.simulation,automatic=sim.state.auto&&sim.state.phase==='playing'&&!sim.state.field.retreating;
  s.fieldAuto=automatic;
  if(automatic){if(s.activity?.id!=='patrol')this.game.startActivity('patrol');}
  else if(s.activity?.id==='patrol')s.activity=null;
 }
 _position(){const p=this.simulation.state.player;Object.assign(this.world.player,{x:p.x,z:p.z,food:this.simulation.state.hunger});this.game.state.worldPlayer={x:p.x,z:p.z};}
 _commit(){
  const sim=this.simulation,s=sim.state;
  s.resources=syncWorldResources(this.game,s.resources);const health=this.game.applyWorldHealth(s.hp);let returned=false,reason='';
  for(const event of sim.consumeEvents()){
   const eventId=event.sessionId?event.sessionId+':'+event.sequence:null;
   if(event.type==='kill')this.game.rewardWorldKill({type:event.enemyType,zone:this.zone,eventId,elite:event.elite,boss:event.boss});
   if(event.type==='objective')this.game.recordObjective({...event,zone:this.zone,eventId});
   if(event.type==='retreat'&&event.reason==='arrived')returned=true;
   if(event.type==='loot')this.game.log('搜刮 '+event.name+'，材料已按实际负重入账。','loot');
   if(event.kind==='terminal'&&event.phase==='insufficient')reason=event.name+'需要 '+event.cost+' 废料，未修复或扣费。';
   if(event.kind==='blast'&&event.phase==='warning')this.notify('爆裂预警：请离开警戒圈。');
   if(event.type==='retreat'&&!event.safe)this.notify('达到撤退线，正在寻路返回撤离点。');
  }
  if(!health.revived&&s.phase==='playing'&&s.auto&&this.game.state.expedition.autoHeal&&this.game.state.hp<this.game.state.maxHp*.45&&(this.game.state.inventory.medkit||0)>0)this.game.use('medkit');
  this._position();this.game.state.risk.exposure=Math.max(this.game.state.risk.exposure,s.field.contamination);this._activity();
  const plan=fieldProgress(this.game);if(s.field.retreating&&plan&&plan.units<plan.count)this.bridge.pauseFieldSchedule('撤退中，野外排程已暂停；已取得 '+plan.units+'/'+plan.count+' 击杀保留。');
  this.bridge.refresh();
  if(health.revived){this.checkpoint();this._return('clinic','远征重伤，已送回校医院；救援费用与装备损耗已记账。');return;}
  if(returned){this.checkpoint();this._return('shelter','已抵达撤离点，安全返回校园。');}
  return reason;
 }
 tick(dt,input){
  if(!this.active||this.suspended)return false;
  if(this.isDungeon){const p=this.simulation.state.player,x=p.x,z=p.z;this.dungeon.tick(dt,input);this.world.player.meters+=Math.hypot(p.x-x,p.z-z);this._position();this.bridge.refresh();return true;}
  this._syncIn();const p=this.simulation.state.player,x=p.x,z=p.z;this.simulation.update(dt,input);
  this.world.player.meters+=Math.hypot(p.x-x,p.z-z);const reason=this._commit();if(reason)this.notify(reason);this.stories.tick();return true;
 }
 interrupt(){
  if(!this.active)return;
  const sim=this.simulation;sim.cancelDestination();sim.state.auto=false;this.stories.interrupt();
  // An explicit movement command cancels an auto-return, not its paid risk history.
  if(!this.isDungeon){const returning=sim.state.field.retreating,owned=this.scheduleEntry===true;sim.state.field.retreating=false;sim.state.field.retreatComplete=false;this.scheduleEntry=false;this._activity();if(returning||owned)this.checkpoint();}
 }
 moveTo(x,z){
  if(!this.active||this.simulation.state.phase!=='playing')return fail('请先恢复远征。');
  this.interrupt();const sim=this.simulation,target={x,z},moved=sim._free(x,z,.9)?sim.setDestination(target):approachInteraction(sim,target,2.9);
  return moved?ok('已开始沿可行路线移动。'):fail('找不到可通行路线，请先清理障碍。');
 }
 setScheduleDrive(){
  if(!this.active||this.isDungeon)return fail('请先进入对应野外区域。');
  const sim=this.simulation;
  if(sim.state.phase!=='playing')return fail('现场未在运行，未接管自动战斗。');
  sim.state.auto=true;this.scheduleEntry=true;sim.cancelDestination();this._activity();this.checkpoint();this.bridge.revision++;
  return ok('排程已接管现场自动战斗。');
 }
 returnForSchedule(){
  if(!this.active||this.isDungeon)return fail('请先进入对应野外区域。');
  const sim=this.simulation,s=sim.state;
  if(s.phase!=='playing')return fail('现场未在运行，未开始撤离。');
  const claimed=this.scheduleEntry!==true;this.scheduleEntry=true;
  if(s.field.retreatComplete){if(claimed){s.auto=true;this.checkpoint();this.bridge.revision++;}return ok('已抵达撤离点，等待返校。');}
  if(s.field.retreating){if(claimed){s.auto=true;this.checkpoint();this.bridge.revision++;}return ok('正在撤往入场点。');}
  s.field.retreating=true;s.field.retreatComplete=false;s.auto=true;sim.cancelDestination();this._activity();this.checkpoint();this.bridge.revision++;
  return ok('排程目标已完成，正在撤往入场点；抵达后返校。');
 }
 stopScheduleDrive(){
  if(!this.active||this.isDungeon)return false;
  const sim=this.simulation;sim.state.auto=false;sim.cancelDestination();sim.state.field.retreating=false;sim.state.field.retreatComplete=false;
  this.scheduleEntry=false;this._activity();this.checkpoint();this.bridge.revision++;return true;
 }
 path(){return this.active?this.simulation._destinationPath.map(p=>[p.x,p.z]):[];}
 action(kind,id=null,direction={}){
  if(this.isDungeon)return this.dungeon.action(kind,id,direction);
  if(!this.active)return fail('请先进入远征场景。');
  const sim=this.simulation,s=sim.state;let result;
  if(kind==='pause'){
   if(this.stories.reading)return this.stories.keepPaused();
   if(!['playing','paused'].includes(s.phase))return fail('当前不能切换暂停状态。');
   sim.togglePause();this._activity();this.checkpoint();
   if(s.phase==='paused')this.bridge.pauseFieldSchedule('现场已暂停，野外排程已暂停；按P继续后可从Y恢复。');
   return ok(s.phase==='paused'?'远征已暂停，暂停期间不结算巡逻收益。':'远征已继续。');
  }
  if(s.phase!=='playing')return fail('远征已暂停，请先继续。');
  if(kind==='interact'&&!id){const event=this.stories.nearby();if(event)return this.stories.request(event.id);}
  this._syncIn();
  if(kind==='auto'){sim.cancelDestination();sim.toggleAuto();this._activity();this.bridge.pauseFieldSchedule(!s.auto?'已关闭自动战斗，野外排程已暂停。':'已手动接管挂机，野外排程已暂停；进度保留。');this.scheduleEntry=false;result=ok(s.auto?'自动战斗已开启。':'已关闭自动寻路，近身与远程攻击仍自动锁定。');}
  else if(kind==='retreat'){s.field.retreating=true;s.field.retreatComplete=false;s.auto=true;sim.cancelDestination();this._activity();this.bridge.pauseFieldSchedule('手动撤退，野外排程已暂停；已取得击杀保留。');this.scheduleEntry=false;result=ok('正在撤往入场点；抵达后返校，不会原地免费传送。');}
  else if(kind==='heal')result=this.game.use('medkit');
  else{
   const terminal=kind==='interact'&&this.data.mechanics.terminals.find(t=>t.id===id);
   if(terminal){const nearest=this.data.mechanics.terminals.filter(t=>!s.field.objectives[t.id]&&Math.hypot(t.x-s.player.x,t.z-s.player.z)<=4.5&&sim._lineFree(s.player,t,.05)).sort((a,b)=>Math.hypot(a.x-s.player.x,a.z-s.player.z)-Math.hypot(b.x-s.player.x,b.z-s.player.z))[0];if(nearest?.id!==id)return fail('请靠近所选的未完成终端并取得视线。');}
   const methods={dash:()=>Math.hypot(direction.x||0,direction.z||0)>.01?sim.dash(direction.x,direction.z):sim.dash(),trap:()=>sim.placeTrap(),turret:()=>sim.placeTurret(),smash:()=>sim.smash(id),interact:()=>sim.interact(terminal?null:id)};
   if(!methods[kind])return fail('不支持此远征动作。');
   const success=methods[kind]();result=success?ok('已执行远征动作。'):fail('未执行：请检查实际距离、视线、资源、耐力与冷却。');
  }
  if(kind==='heal')s.hp=this.game.state.hp;
  const reason=this._commit();this.checkpoint();this.bridge.revision++;return reason?fail(reason):result;
 }
 snapshotForExport(next){
  if(this.game.state.pendingDungeon)next.dungeon=this.dungeon.snapshotForExport();
  if(this.active&&!this.isDungeon){next.rpg.fieldSnapshots??={};next.rpg.fieldSnapshots[this.zone]=this.simulation.exportSnapshot();const s=this.simulation.state;next.activeField={version:1,zone:this.zone,auto:s.auto,paused:s.phase==='paused',returning:s.field.retreating,forSchedule:this.scheduleEntry===true};}
 }
 checkpoint(){
  if(!this.active||this.suspended)return;
  if(this.isDungeon){if(!this.dungeon.checkpoint(true))throw Error(this.dungeon.error||'副本检查点尚未保存。');this.world.activeDungeon={version:1,token:this.game.state.pendingDungeon.token};return;}
  this.game.state.fieldSnapshots??={};this.game.state.fieldSnapshots[this.zone]=this.simulation.exportSnapshot();
  const s=this.simulation.state;this.world.activeField={version:1,zone:this.zone,auto:s.auto,paused:s.phase==='paused',returning:s.field.retreating,forSchedule:this.scheduleEntry===true};
 }
 _return(room,message){
  this.stories.interrupt();
  const saved=this.world.campusReturn,point=room==='clinic'?SERVICE_POINTS.clinic:saved&&[saved.x,saved.z].every(Number.isFinite)?saved:SERVICE_POINTS.shelter;
  this.zone='campus';this.simulation=null;this.scheduleEntry=false;delete this.world.activeField;
  const s=this.game.state;s.zoneId='campus';s.roomId=room;s.activity=null;s.fieldAuto=false;
  Object.assign(this.world.player,{x:point.x,z:point.z});s.worldPlayer={x:point.x,z:point.z};this.bridge.refresh();this.sceneChanged();
  const plan=fieldProgress(this.game);if(plan&&plan.units<plan.count)this.bridge.pauseFieldSchedule((message?message+' ':'')+'野外排程已暂停，进度保留。');
  if(message)this.notify(message);return ok(message);
 }
 suspend(){if(this.isDungeon)this.dungeon.suspend();else{this.stories.suspend();this.checkpoint();}this.suspended=true;}
 resume(){this.suspended=false;return this.restore();}
 parts(){return this.active?fieldParts(this.simulation,this.data,this.stories.events()):[];}
 status(){
  if(!this.active)return '';
  const s=this.simulation.state;if(this.isDungeon)return '回声副本 · '+(this.dungeon.session?.result?'待结算':({ready:'准备',playing:'挑战中',paused:'暂停',upgrade:'选择潜能',won:'通关待结算',dead:'重伤待结算'})[s.phase])+' · '+Math.floor(s.time)+'/300 秒 · 局内Lv.'+s.level+' · V副本';
  const f=s.field,story=this.stories.view();if(story.event)return '['+(story.reading?'调查暂停':story.state.stage==='approach'?(s.phase==='paused'?'调查前往已暂停':'前往调查'):'调查路线暂停')+'] '+story.event.name+' · V调查'+(story.reading?' / P保持暂停':'');
  return(s.phase==='paused'?'[战场已冻结] ':f.retreating?'[紧急撤退中] ':'')+ZONES.find(z=>z.id===this.zone).name+' · '+(s.auto?'自主迎敌':'手动操控')+' · 辐射 '+Math.round(f.contamination)+' / 噪音 '+Math.round(f.noise)+' · [V] 战地指挥';
 }
}
