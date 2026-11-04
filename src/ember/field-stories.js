// Field investigation state is serializable; rewards/cooldowns stay in MudGame.
import {mapEventEffects,nearbyMapEvent} from '../rpg-map-events.js';
import {approachInteraction} from '../rpg-approach.js';

const fail=message=>({ok:false,message}),ok=message=>({ok:true,message});
const ticket=()=>Math.random().toString(36).slice(2)+Date.now().toString(36);
export class CampusFieldStories {
 constructor(field,{opened=()=>{},canAct=()=>true}={}){this.field=field;this.opened=opened;this.canAct=canAct;}
 get state(){return this.field.world.fieldStory;}
 get available(){return this.field.active&&!this.field.isDungeon&&!this.field.suspended&&!this.field.bridge.suspendedSave;}
 get reading(){return this.available&&this._sameScene(this.state)&&this.state.stage==='reading';}
 _sameScene(state){return state?.version===1&&state.zone===this.field.zone&&state.sessionId===this.field.simulation?.sessionId;}
 _event(id){return this.events().find(event=>event.id===id);}
 _clear(){if(this.state?.version===1)delete this.field.world.fieldStory;}
 events(){return this.available?this.field.game.getMapEvents(this.field.zone):[];}
 _near(event){const sim=this.field.simulation;return event&&Math.hypot(event.x-sim.state.player.x,event.z-sim.state.player.z)<=4.5&&sim._lineFree(sim.state.player,event,.05);}
 nearby(){return this.available?nearbyMapEvent(this.events().filter(event=>this._near(event)),this.field.simulation.state.player):null;}
 context(){return{zone:this.field.zone,sessionId:this.field.simulation?.sessionId,player:this.field.simulation?.state.player};}
 view(){
  const state=this.state,event=state&&this._sameScene(state)?this._event(state.eventId):null;
  return{state:state?structuredClone(state):null,event,reading:this.reading,events:this.events()};
 }
 request(id){
  if(!this.canAct())return fail('当前校园会话已停止写入，未开始调查或扣费。');
  if(!this.available)return fail('请先进入对应野外场景。');
  if(this.state&&this.state.version!==1)return fail('调查上下文版本不受支持，原记录未清除，请先导出存档。');
  const event=this._event(id);if(!event)return fail('当前区域没有此调查点。');
  if(event.resolved)return fail('此处已调查，24小时冷却结束后可再次进行。');
  if(this.field.simulation.state.phase==='paused'&&!this._near(event)&&!(this.reading&&this.state.resume))return fail('远征已暂停；先按P恢复，再继续前往调查点。');
  this.field.bridge.interrupt('已改为现场调查，排程进度保留。');this.field.interrupt();
  const sim=this.field.simulation;
  this.field.world.fieldStory={version:1,zone:this.field.zone,sessionId:sim.sessionId,eventId:id,ticket:ticket(),stage:'approach',period:event.availableAt,resume:false,reason:''};
  if(this._near(event))return this._open(event);
  if(!approachInteraction(sim,event,3.9,{lineOfSight:true})){this.state.stage='paused';this.state.reason='调查通道不可达，请先清理障碍或手动靠近。';return fail(this.state.reason);}
  this.field.checkpoint();return ok('正在沿可行路线前往 '+event.name+'；抵达后打开调查选项。');
 }
 _open(event){
  const state=this.state,sim=this.field.simulation;
  if(!this._sameScene(state)||!this._near(event)||event.resolved)return fail('尚未抵达可交互的调查点。');
  sim.cancelDestination();sim.state.auto=false;state.stage='reading';state.ticket=ticket();state.resume=sim.state.phase==='playing';state.reason='';
  if(state.resume)sim.togglePause();this.field._activity();this.field.checkpoint();this.opened();return ok('已抵达 '+event.name+'；阅读期间战斗暂停。');
 }
 tick(){
  const state=this.state;if(!this.available||!this._sameScene(state)||state.stage!=='approach')return;
  const event=this._event(state.eventId),sim=this.field.simulation;
  if(!event||event.resolved){sim.cancelDestination();state.stage='paused';state.reason='调查点状态已变化，请重新选择。';return;}
  if(this._near(event)){this._open(event);return;}
  if(!sim._destination){state.stage='paused';state.reason='路线已中断或尚未取得视线，未执行或扣费。';}
 }
 quote(eventId,optionId,binding){
  if(!this.canAct())return fail('当前校园会话已停止写入，未执行方案或扣费。');
  const state=this.state,event=this._event(eventId);
  if(!this.reading||state.eventId!==eventId||state.ticket!==binding||event?.availableAt!==state.period)return fail('调查窗口已失效，请重新抵达并打开选项。');
  if(!this._near(event))return fail('已离开调查点或视线受阻，未执行或扣费。');
  this.field.bridge.capture();return this.field.game.getMapEventQuote(eventId,optionId,this.context());
 }
 choose(eventId,optionId,binding){
  const quote=this.quote(eventId,optionId,binding);if(!quote.ok)return quote;
  const field=this.field,result=field.game.resolveMapEvent(eventId,optionId,this.context());if(!result.ok)return result;
  field.simulation.applyMapEventEffects(result.effects,result.effectId);
  // Copy the paid/rewarded resource ledger into physics before its resource sync.
  // Otherwise an old simulation scrap count could undo the choice's payment.
  field._syncIn();field._commit();field.bridge.refresh();this.endReading();field.checkpoint();field.bridge.revision++;return result;
 }
 endReading(){
  if(!this.reading)return false;
  const sim=this.field.simulation,resume=this.state.resume;this._clear();
  if(resume&&sim.state.phase==='paused')sim.togglePause();this.field._activity();this.field.checkpoint();return true;
 }
 keepPaused(){
  if(!this.reading)return fail('当前没有正在阅读的调查。');
  this.state.resume=false;this.field.checkpoint();return ok('阅读期间保持暂停；关闭调查后仍需按P继续。');
 }
 interrupt(){this.endReading();this._clear();}
 suspend(){
  const state=this.state;if(!this.available||!this._sameScene(state))return;
  if(['approach','reading'].includes(state.stage)){state.stage='paused';state.resume=false;state.reason='后台已暂停调查路线；恢复后重新抵达，不能远程提交。';this.field.simulation.cancelDestination();}
 }
 restore(){
  if(!this.available)return;
  // Restore only permanent routes from known paid records, never their rewards,
  // noise or contamination. Destroyed props in existing snapshots remain intact.
  for(const event of this.events()){
   const selected=event.options.find(option=>option.id===event.selected);
   if(selected?.openRoute)this.field.simulation.applyMapEventEffects({unlockTargetIds:mapEventEffects(selected).unlockTargetIds},'persisted-route:'+event.id);
  }
  const state=this.state;if(!state||state.version!==1||state.zone!==this.field.zone)return;
  state.sessionId=this.field.simulation.sessionId;state.ticket=ticket();state.stage='paused';state.resume=false;state.reason='已安全恢复至入场点，请重新前往调查位置。';this.field.simulation.cancelDestination();this.field.simulation.state.auto=false;
 }
}
