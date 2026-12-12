import {recoverRoleLedger} from './campus-recovery.js';
// Gameplay data only: the archive owns all DOM, input, windows and rendering.
import {MudGame} from '../mud-engine.js';
import {ITEMS,SKILLS,ACTIVITIES,ROOMS} from '../mud-data.js';
import {target as scheduleTarget} from '../rpg-schedule.js';
import {ZONES} from '../expansion-maps.js';
import {QUALITIES,formatAffix} from '../rpg-loot.js';
import {PACK,ensureStorage,itemWeight,packCapacity,unequipStoredItem,quoteTransfer,transferItems,quoteContainer,performContainer} from '../rpg-storage.js';
import {SAVE_KEY,readJSON} from '../mud-storage.js';
import {CAMPUS_SAVE_KEY,IS_TILED_CAMPUS} from './persistence.js';
import {SERVICE_POINTS,DEPOT_POSITION,STORAGE_POINTS,servicePoint} from './service-points.js';

const clone=v=>structuredClone(v);
const count=n=>Number.isInteger(n)&&n>0?Math.min(1000000,n):0;
const newRow=(type,qty=1)=>({id:'rpg-'+type+'-'+Math.random().toString(36).slice(2,9),type,qty,dur:100,equipped:false});
const fail=message=>({ok:false,message,reason:message});
const objectiveMethods={activity:'startActivity',train:'train',facility:'upgradeFacility',craft:'craft',claim:'claimObjective'};
function collect(rows){
 const items={},gear=[];
 for(const row of rows){
  if(!ITEMS[row.type])continue;
  if(row.coreGear){gear.push({...clone(row.coreGear),durability:row.dur});continue;}
  const n=count(row.qty);if(n)items[row.type]=(items[row.type]||0)+n;
 }
 return{items,gear};
}

export class CampusRpgBridge {
 constructor(world,defs){this.defs=defs;this.installDefinitions();this.attach(world);}
 installDefinitions(){
  const icons={scrap:'scrap',circuit:'battery',ration:'food',medkit:'medkit',repairkit:'wrench',access:'book',prybar:'wrench',core:'battery',coreShard:'scrap'};
  for(const[id,item]of Object.entries(ITEMS)){
   const old=this.defs[id]||{};
   this.defs[id]={...old,name:item.name,desc:item.description,weight:itemWeight(id),icon:icons[id]||old.icon||(item.slot==='armor'?'coat':item.slot==='weapon'?'knife':'scrap'),cat:item.type==='material'||item.type==='key'?'material':item.slot==='armor'?'clothing':item.slot==='weapon'?'tools':item.type==='tool'?'tools':item.type==='consumable'?(item.heal||item.repair?'medicine':id==='book'?'knowledge':'food'):old.cat||'clothing',slot:item.slot==='armor'?'body':item.slot||old.slot,use:old.use||(item.type==='consumable'?'core':undefined)};
  }
 }
 attach(world,{fresh=false}={}){
  this.world=world;const save=fresh?null:world.rpg;let legacy=null;
  if(save&&![1,2].includes(save.version))throw Error('角色档案版本不受支持，请先导出校园存档。');
  if(!IS_TILED_CAMPUS&&!fresh&&!save){
   try{legacy=readJSON(localStorage,SAVE_KEY);}catch{legacy=null;}
   if(legacy&&![1,2].includes(legacy.version))throw Error('迁移前角色版本不受支持，原档案未修改。');
   if(legacy){
    const key=CAMPUS_SAVE_KEY+'-before-rpg';
    if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(world));
   }
  }
  this.game=new MudGame({save:recoverRoleLedger(save,world.pz)||legacy,now:Date.now(),scheduleGuard:(t,context)=>this.scheduleTargetReason(t,context)});
  this.storageMounted=new Set();this.elapsed=0;this.revision=0;this.stamp='';this.suspendedSave=null;this.note='';
  if(!save&&!legacy){
   this.capture(world);this.game.state.hp=Math.max(1,world.player.health);this.game.state.energy=world.player.stamina;this.game.state.xp=Math.floor(world.player.xp||0);
  }
  if(this.game.state.schedule.status==='running'&&(!save||world.scheduleAdapterVersion!==1))this.game.pauseSchedule('原排程已保留；请在Y行动排程中确认后继续。');
  const fieldSave=world.activeField?.version===1&&['outskirts','reactor'].includes(world.activeField.zone);
  if(legacy||this.game.state.activity?.id==='patrol'&&!fieldSave){
   this.game.state.activity=null;this.note='已接入角色档案；原区域活动已暂停，物资与成长保留。';
  }
  if(fresh||legacy)delete world.pausedRpgActivity;
  if(!fieldSave){this.game.state.zoneId='campus';this.game.state.fieldAuto=false;}
  this._mountStorage();if(this.locationsReady)this._restoreSchedulePosition();this.refresh(world);world.scheduleAdapterVersion=1;
 }
 reset(world){
  if(this.game.state.pendingDungeon)return fail('请先结算或撤离已准备的副本，再备份并重置校园存档。');
  if(this.field?.active)return fail('请先安全撤回校园，再备份并重置校园存档。');
  try{this.saveInto();localStorage.setItem(CAMPUS_SAVE_KEY+'-reset-backup',JSON.stringify(this.world));}
  catch{return fail('无法备份当前校园存档，已取消重置。');}
  this.attach(world,{fresh:true});return{ok:true};
 }
 inventoryReason(){return this.game.state.pendingDungeon?'副本仍待结算，角色物品保持锁定；V→副本可恢复检查点或撤离/结算，不会再次扣票。':'';}
 get zone(){return this.field?.zone||'campus';}
 visibleContainers(){return this.world.containers.filter(c=>(c.zone||'campus')===this.zone);}
 serviceReason(){return this.zone!=='campus'?'请先从V远征窗口安全撤回校园，再使用校园服务。':'';}
 // Read-only gate shared by service request, queue and submit: callers check it before any
 // capture, roomId write or action. It never repairs coordinates or invents a fallback point.
 serviceTargetReason(roomId,{allowApproach=false}={}){
  if(this.zone!=='campus')return this.serviceReason();
  const point=servicePoint(roomId);
  if(!point)return '服务点「'+String(roomId)+'」尚未映射到新校园，暂不可用。';
  if(![point.x,point.z].every(Number.isFinite))return '服务点坐标无效，暂不可用。';
  const p=this.world.player;
  if(![p.x,p.z].every(Number.isFinite))return '角色坐标无效，无法提交校园服务。';
  if(!allowApproach&&Math.hypot(p.x-point.x,p.z-point.z)>4.5)return '尚未抵达服务点，未执行或扣费。';
  return '';
 }
 capacity(){return packCapacity(this.game);}
 scheduleTargetReason(target,context={}){
  if(!target)return '';
  // Adapter policy only: the shared schedule keeps original offline rules for other callers.
  if(context.offline&&(target.zone!=='campus'||(context.zoneId&&context.zoneId!=='campus')))return '离线不重放野外战斗或撤离；步骤与进度保留，返回现场后继续。';
  if(target.zone!=='campus'){
   if(!['outskirts','reactor'].includes(target.zone))return '排程目标不在可进入的野外区域。';
   if(this.field?.isDungeon)return '副本进行中，不能执行野外排程。';
   const game=this.game;
   if(game&&!game.getUnlocks().zones.includes(target.zone))return '完成第二章供能目标以解锁地下设施。';
   return '';
  }
  if(target.container)return STORAGE_POINTS[target.container]?'':'排程容器尚未映射到新校园。';
  return SERVICE_POINTS[target.room]?'':(ROOMS.find(r=>r.id===target.room)?.name||'目标地点')+'尚未映射到新校园，步骤已保留。';
 }
 schedulePoint(target){
  if(!target||this.scheduleTargetReason(target)||target.zone!=='campus')return null;
  return target.container?this.world.containers.find(c=>c.coreId===target.container)||STORAGE_POINTS[target.container]:SERVICE_POINTS[target.room];
 }
 fieldScheduleStep(){
  const plan=this.game.state.schedule,step=plan.steps[plan.index];
  if(plan.status!=='running'||!plan.current||!step)return null;
  const target=scheduleTarget(this.game,step);
  return target.zone==='campus'?null:{step,target};
 }
 pauseFieldSchedule(reason){
  const active=!!this.field?.active&&!this.field.isDungeon,owned=active&&this.field.scheduleEntry===true;
  if(!owned&&(active||!this.fieldScheduleStep()))return false;
  const result=this.game.pauseSchedule(reason);
  this.refresh();this.revision++;
  return result.ok?result:false;
 }
 scheduleContext(){return{...this._storageContext(),roomPositions:SERVICE_POINTS};}
 scheduleView(){
  const inField=!!this.field?.active,view=this.game.getScheduleView(),point=inField?null:this.schedulePoint(view.target),field=view.target&&view.target.zone!=='campus'?{zone:view.target.zone,name:ZONES.find(z=>z.id===view.target.zone)?.name||view.target.zone}:null;
  return{...view,point:point?{x:point.x,z:point.z,name:point.name||'后勤寄存仓'}:null,distance:point?Math.hypot(point.x-this.world.player.x,point.z-this.world.player.z):null,targetReason:this.scheduleTargetReason(view.target),field,returning:inField&&view.target?.zone==='campus'};
 }
 scheduleStepReason(step){return this.scheduleTargetReason(scheduleTarget(this.game,step));}
 scheduleRouteQuote(id){
  const view=this.game.getScheduleView(),route=this.game.getTaskRoutes().find(r=>r.id===id);
  const reason=!route?'委托路线不存在。':route.reason||route.steps.map(step=>this.scheduleStepReason(step)).find(Boolean)||(view.status==='done'?'请先停止清空后配置新排程。':view.steps.length+route.steps.length>16?'排程空间不足，最多16步。':'')||this.inventoryReason();
  return{route,reason};
 }
 arriveSchedule(ticket){
  const preview=this.game.getScheduleView(),target=preview.target;
  if(target&&target.zone!=='campus'&&(!this.field?.active||this.field.isDungeon||this.field.zone!==target.zone||![this.world.player.x,this.world.player.z].every(Number.isFinite)))return fail('尚未进入对应的野外现场，未提交到达。');
  this.capture();
  // Flush travel time before activating work; do not credit pre-arrival frame time.
  if(this.elapsed>0){this.game.advance(this.elapsed,{externalCombat:true,scheduleContext:this.scheduleContext()});this.elapsed=0;this.refresh();}
  const view=this.game.getScheduleView(),result=this.game.arriveSchedule(ticket,{...this.scheduleContext(),room:view.target?.room});
  this.refresh();this.revision++;return result;
 }
 setLocationsReady(){this.locationsReady=true;this._restoreSchedulePosition();this.refresh();}
 _restoreSchedulePosition(){
  const s=this.game.state,plan=s.schedule;if(!plan.offlineMoved)return;
  let target=plan.current?.phase==='work'?scheduleTarget(this.game,plan.steps[plan.index]):null;
  if(!target)for(let i=plan.index-1;i>=0;i--)if(!plan.skipped.includes(i)){target=scheduleTarget(this.game,plan.steps[i]);break;}
  if((s.zoneId&&s.zoneId!=='campus')||(target&&target.zone!=='campus')){plan.offlineMoved=false;return;}
  const point=this.schedulePoint(target)||SERVICE_POINTS[s.roomId];
  if(point){this.world.player.x=point.x;this.world.player.z=point.z;s.worldPlayer={x:point.x,z:point.z};}
  plan.offlineMoved=false;
 }
 capture(world=this.world){
  const s=this.game.state,bag=collect(world.bag);s.inventory=bag.items;s.gearBag=bag.gear;
  for(const slot of ['weapon','armor']){
   const row=world.bag.find(r=>r.equipped&&this.defs[r.type]?.slot===(slot==='armor'?'body':'weapon'));
   s.equipment[slot]=row?.type||null;s.equippedGear[slot]=row?.coreGear?.uid||null;
  }
  const storage=ensureStorage(this.game);
  for(const view of world.containers){
   if(!this.storageMounted?.has(view.coreId))continue;
   const native=storage.containers.find(c=>c.id===view.coreId);if(!native)continue;
   const stock=collect(view.items);native.items=stock.items;native.gear=stock.gear;
  }
  s.worldPlayer={x:world.player.x,z:world.player.z};
 }
 _mountStorage(){
  const containers=ensureStorage(this.game).containers,seenGear=new Set([...this.game.state.gearBag,...containers.flatMap(c=>c.gear)].map(g=>g.uid));
  this.storageMounted.clear();
  for(const view of this.world.containers){
   const id=view.coreId||(view.id==='rpg-depot'?'campus-depot':'ember-'+view.id);
   if(this.storageMounted.has(id))throw Error('校园容器映射重复，未覆盖原存档。');
   let native=containers.find(c=>c.id===id);
   if(!native){
    if(!id.startsWith('ember-')||id.length>90||containers.length>=512||!Number.isFinite(view.capacity))throw Error('无法迁入校园容器，原存档保留。');
    const stock=collect(view.items);
    for(const gear of stock.gear){if(seenGear.has(gear.uid))throw Error('容器中出现重复装备实例，原存档保留。');seenGear.add(gear.uid);}
    // Reference/new-campus coordinates live in the view; the native ledger stays valid.
    const zone=view.zone||'campus';if(!['campus','outskirts','reactor'].includes(zone)||zone!=='campus'&&![view.x,view.z].every(v=>Number.isFinite(v)&&Math.abs(v)<=200))throw Error('容器区域或坐标无效。');
    native={id,name:view.name,zone,x:zone==='campus'?0:view.x,z:zone==='campus'?0:view.z,type:view.ground?'ground':'locker',capacity:Math.max(1,Math.min(10000,view.capacity)),locked:false,searched:view.searched!==false,marked:false,items:stock.items,gear:stock.gear,loot:{}};
    containers.push(native);
   }
   if(view.zone&&view.zone!==native.zone)throw Error('容器区域与原账本不一致，未覆盖存档。');
   view.zone=native.zone;view.coreId=id;this.storageMounted.add(id);
  }
  let relocated=0;
  for(const native of containers){
   if(this.storageMounted.has(native.id))continue;
   const position=native.zone==='campus'?STORAGE_POINTS[native.id]||{x:DEPOT_POSITION.x+(relocated%4)*2.4,z:DEPOT_POSITION.z+5+Math.floor(relocated/4)*2.4}:{x:native.x,z:native.z};
   const view={id:native.id==='campus-depot'?'rpg-depot':'rpg-'+native.id,coreId:native.id,zone:native.zone,name:native.name,...position,capacity:native.capacity,items:[],ground:native.type==='ground',relocated:native.zone==='campus'&&!STORAGE_POINTS[native.id]};
   if(this.world.containers.some(c=>c.id===view.id))throw Error('校园容器标识冲突，未覆盖原存档。');
   if(view.relocated)relocated++;
   this.world.containers.push(view);this.storageMounted.add(native.id);
  }
 }
 _storageContext(){
  return{zone:this.zone,position:{x:this.world.player.x,z:this.world.player.z},inCombat:!!this.field?.inCombat(),containerPositions:Object.fromEntries(this.world.containers.filter(c=>this.storageMounted.has(c.coreId)).map(c=>[c.coreId,{x:c.x,z:c.z}]))};
 }
 _owner(id){return id==='bag'?{id,coreId:PACK,name:'角色背包',items:this.world.bag}:this.world.containers.find(c=>c.id===id);}
 quoteTransfer(job){
  if(this.inventoryReason())return fail(this.inventoryReason());
  this.capture();const from=this._owner(job.from),to=this._owner(job.to),row=from?.items.find(r=>r.id===job.id);
  if(!from||!to||!row||!Number.isInteger(job.qty)||job.qty<1||job.qty>row.qty)return fail('物品或数量已改变。');
  if(row.equipped)return fail('请先卸下已装备物品。');
  if(from.id!=='bag'&&!this.storageMounted.has(from.coreId)||to.id!=='bag'&&!this.storageMounted.has(to.coreId))return fail('容器尚未挂载。');
  const request={from:from.coreId,to:to.coreId,entries:[{key:row.coreGear?'gear:'+row.coreGear.uid:'stack:'+row.type,qty:job.qty}]};
  const quote=quoteTransfer(this.game,request,this._storageContext());return quote.ok?{...quote,request}:quote;
 }
 transfer(job){
  const quote=this.quoteTransfer(job);if(!quote.ok)return quote;
  const from=this._owner(job.from),to=this._owner(job.to),row=from.items.find(r=>r.id===job.id),name=this.itemName(row);
  const result=transferItems(this.game,quote.request,this._storageContext());if(!result.ok)return result;
  // Mirror the exact selected row so split stacks retain their reference metadata.
  const match=!row.coreGear&&to.items.find(r=>!r.coreGear&&r.type===row.type&&r.dur===row.dur&&!r.equipped);
  if(match)match.qty+=job.qty;else to.items.push({...clone(row),id:row.coreGear?row.id:newRow(row.type).id,qty:job.qty,equipped:false});
  row.qty-=job.qty;if(!row.qty)from.items.splice(from.items.indexOf(row),1);
  this.refresh();this.revision++;return{...result,message:'已转移 '+name+' ×'+job.qty+' → '+to.name+'。'};
 }
 containerQuote(id,action,{allowApproach=false}={}){
  if(this.inventoryReason())return fail(this.inventoryReason());
  this.capture();const view=this._owner(id);if(!view||!this.storageMounted.has(view.coreId))return fail('容器不存在。');
  return quoteContainer(this.game,view.coreId,action,this._storageContext(),{allowApproach});
 }
 operateContainer(id,action){
  this.capture();const view=this._owner(id);if(!view||!this.storageMounted.has(view.coreId))return fail('容器不存在。');
  const result=performContainer(this.game,view.coreId,action,this._storageContext());
  if(result.ok)this.game.log(view.name+'：'+result.message,'info');this.refresh();this.revision++;return result;
 }
 markContainer(id){
  const view=this._owner(id),native=ensureStorage(this.game).containers.find(c=>c.id===view?.coreId);if(!native)return fail('容器不存在。');
  native.marked=true;this.refresh();this.revision++;return{ok:true,message:'已标记 '+view.name+'。'};
 }
 createGround(){
  if(this.inventoryReason())return fail(this.inventoryReason());
  if(this.field?.inCombat())return fail('附近有敌人，无法安全丢弃或转移物品。');
  const p=this.world.player;if(![p.x,p.z].every(Number.isFinite))return fail('世界位置无效。');
  let container=this.world.containers.find(c=>c.ground&&(c.zone||'campus')===this.zone&&Math.hypot(c.x-p.x,c.z-p.z)<1.2);
  if(!container){
   if(ensureStorage(this.game).containers.length>=256)return fail('地面容器数量已达上限，请前往已有地面物品点存放。');
   container={id:'ground-'+Math.random().toString(36).slice(2,10),name:'地面物品',zone:this.zone,x:p.x,z:p.z,ground:true,capacity:500,items:[]};
   this.world.containers.push(container);this._mountStorage();this.refresh();
  }
  return{ok:true,container};
 }
 syncRows(rows,inventory,gear,worn=false){
  for(const id of Object.keys(ITEMS)){
   const matching=rows.filter(r=>r.type===id&&!r.coreGear);let delta=(inventory[id]||0)-matching.reduce((n,r)=>n+r.qty,0);
   if(delta>0){if(matching.length)matching[0].qty+=delta;else rows.push(newRow(id,delta));}
   if(delta<0)for(const row of [...matching].reverse().sort((a,b)=>Number(!!a.equipped)-Number(!!b.equipped))){const n=Math.min(row.qty,-delta);row.qty-=n;delta+=n;if(delta>=0)break;}
  }
  for(let i=rows.length-1;i>=0;i--)if(rows[i].qty<=0||rows[i].coreGear&&!gear.some(g=>g.uid===rows[i].coreGear.uid))rows.splice(i,1);
  for(const data of gear){
   let row=rows.find(r=>r.coreGear?.uid===data.uid);if(!row){row=newRow(data.baseId);row.id=data.uid;rows.push(row);}
   Object.assign(row,{type:data.baseId,qty:1,dur:data.durability,coreGear:clone(data),equipped:worn&&Object.values(this.game.state.equippedGear).includes(data.uid)});
  }
  for(const slot of ['weapon','armor']){
   const sourceSlot=slot==='armor'?'body':'weapon',s=this.game.state;let selected=false;
   for(const row of rows){if(row.coreGear||this.defs[row.type]?.slot!==sourceSlot)continue;row.equipped=!!(worn&&!selected&&!s.equippedGear[slot]&&s.equipment[slot]===row.type);if(row.equipped)selected=true;}
  }
 }
 refresh(world=this.world){
  const s=this.game.state;this.syncRows(world.bag,s.inventory,s.gearBag,true);
  const containers=ensureStorage(this.game).containers;
  for(const view of world.containers){
   if(!this.storageMounted.has(view.coreId))continue;
   const native=containers.find(c=>c.id===view.coreId);if(!native)continue;
   Object.assign(view,{name:(view.relocated?'迁入寄存 · ':'')+native.name,capacity:native.capacity,locked:native.locked,searched:native.searched,marked:native.marked});
   this.syncRows(view.items,native.items,native.gear||[]);
  }
  world.player.health=Math.round(s.hp/s.maxHp*10000)/100;world.player.stamina=s.energy/s.maxEnergy*100;
  world.player.xp=s.xp;world.player.infection=Math.round(s.risk.exposure);
  if(s.pendingDungeon&&this.field?.isDungeon){const run=this.field.simulation.state;world.player.health=run.hp/run.maxHp*100;world.player.stamina=run.stamina;world.player.food=run.hunger;}
 }
 prepareDungeonSave(write){
  if(this.field?.active||this.serviceReason())return fail('请先返回校园运动场集结点。');
  const p=SERVICE_POINTS.stadium;if(Math.hypot(this.world.player.x-p.x,this.world.player.z-p.z)>4.5)return fail('尚未抵达副本服务点，未准备或扣票。');
  this.capture();const now=this.game._time,candidate=new MudGame({save:this.game.exportSave(now),now,scheduleGuard:(t,context)=>this.scheduleTargetReason(t,context)});
  if(candidate.state.schedule.status==='running')candidate.pauseSchedule('进入副本，排程进度保留。');
  candidate.state.roomId='stadium';const result=candidate.prepareDungeon();if(!result.ok)return result;
  try{this._commitDungeonRole(candidate,write,true);}catch(error){return fail(error.message);}
  return result;
 }
 commitDungeonSave(save,write){
  const token=this.game.state.pendingDungeon?.token;
  if(this.field?.active&&!this.field.isDungeon||!token||![1,2].includes(save?.version)||save.pendingDungeon||save.journal?.lastDungeon?.token!==token)throw Error('副本结算与当前校园角色不一致，未保存。');
  const candidate=new MudGame({save,now:save.savedAt,scheduleGuard:(t,context)=>this.scheduleTargetReason(t,context)});
  if(candidate.state.pendingDungeon||candidate.getDungeonReport()?.token!==token)throw Error('副本结算无法恢复，原凭证保留。');
  this._commitDungeonRole(candidate,write);
 }
 _commitDungeonRole(candidate,write,preparing=false){
  const next=clone(this.world),previous=this.game;
  try{this.game=candidate;this.refresh(next);}finally{this.game=previous;}
  const point=SERVICE_POINTS[candidate.state.roomId];if(!point)throw Error('副本返校地点无效，未保存。');
  Object.assign(next.player,{x:point.x,z:point.z});candidate.state.zoneId='campus';candidate.state.fieldAuto=false;candidate.state.worldPlayer={x:point.x,z:point.z};
  delete next.activeDungeon;delete next.dungeon;
  if(preparing)next.dungeonRun={version:1,token:candidate.state.pendingDungeon.token,arenaVersion:1};else delete next.dungeonRun;
  next.rpg=candidate.exportSave(Date.now());
  if(!write(next))throw Error(preparing?'副本入场保存失败，未扣票或开启新局。':'校园结算保存失败，原角色与副本凭证未清除。');
  Object.assign(this.world,next);if(!preparing)delete this.world.dungeonRun;delete this.world.activeDungeon;delete this.world.dungeon;this.game=candidate;this.elapsed=0;this.stamp='';this.revision++;
 }
 snapshotForExport(){
  this.capture();const next=clone(this.world);next.rpg=this.suspendedSave?clone(this.suspendedSave):this.game.exportSave(Date.now());this.field?.snapshotForExport(next);return next;
 }
 saveInto(world=this.world){
  if(this.suspendedSave){world.rpg=clone(this.suspendedSave);return;}
  this.field?.checkpoint();this.capture(world);world.rpg=this.game.exportSave(Date.now());
 }
 stopSchedule(){
  const droveField=!!this.field?.active&&!this.field.isDungeon&&this.field.scheduleEntry===true;
  const result=this.game.stopSchedule();
  if(droveField)this.field.stopScheduleDrive();
  this.refresh();this.revision++;return result;
 }
 suspend(){
  this.pauseFieldSchedule('后台挂起，野外排程已暂停；返回后需重新抵达现场。');
  this.field?.suspend();this.capture();this.suspendedSave=this.game.exportSave(Date.now());this.world.rpg=clone(this.suspendedSave);this.elapsed=0;
 }
 resume(){
  if(!this.suspendedSave)return false;
  this.game=new MudGame({save:this.suspendedSave,now:Date.now(),scheduleGuard:(t,context)=>this.scheduleTargetReason(t,context)});this.suspendedSave=null;
  if(this.locationsReady)this._restoreSchedulePosition();this.refresh();const restored=this.field?.resume();if(restored&&!restored.ok)throw Error(restored.message);this.refresh();this.revision++;return true;
 }
 interrupt(reason='已改为手动行动，排程暂停。'){
  const running=this.game.state.schedule.status==='running';
  if(!running&&!this.game.state.activity&&!this.world.pausedRpgActivity)return false;
  delete this.world.pausedRpgActivity;if(running)this.game.pauseSchedule(reason);else this.game.stop();this.refresh();this.revision++;return true;
 }
 toggleActivityPause(){
  if(this.field?.active)return this.field.action('pause');
  const s=this.game.state;if(this.inventoryReason())return fail(this.inventoryReason());
  if(s.schedule.status==='running'){const result=this.game.pauseSchedule();this.refresh();this.revision++;return result;}
  if(s.activity){
   this.world.pausedRpgActivity={activity:clone(s.activity),room:s.roomId,skill:s.trainingSkill};s.activity=null;
   this.game.log('持续活动已暂停。','info');this.revision++;return{ok:true,message:'持续活动已暂停，进度保留。'};
  }
  const paused=this.world.pausedRpgActivity;if(!paused)return fail('没有可继续的活动。');
  return this.perform(paused.room,game=>{
   const result=paused.activity?.id==='train'?game.train(paused.skill):game.startActivity(paused.activity?.id);
   if(result.ok){const a=game.state.activity;a.progress=Math.max(0,Math.min(a.duration-1e-6,Number.isFinite(paused.activity.progress)?paused.activity.progress:0));delete this.world.pausedRpgActivity;}
   return result;
  });
 }
 perform(roomId,action){
  // Only null/undefined rooms stay non-service; every other target must pass the shared gate.
  if(roomId!=null){const reason=this.serviceTargetReason(roomId);if(reason)return fail(reason);}
  const point=servicePoint(roomId);
  this.capture();if(point)this.game.state.roomId=roomId;
  const result=action(this.game);this.refresh();this.revision++;return result;
 }
 equip(row){
  if(this.inventoryReason())return fail(this.inventoryReason());
  if(!this.world.bag.includes(row))return fail('物品已改变。');
  const slot=this.defs[row.type]?.slot;
  if(slot==='pack'){
   if(row.equipped)row.equipped=false;else{
    this.world.bag.filter(r=>this.defs[r.type]?.slot==='pack').forEach(r=>r.equipped=false);
    if(row.qty>1){row.qty--;row={...clone(row),id:newRow(row.type).id,qty:1};this.world.bag.push(row);}row.equipped=true;
   }
   this.capture();this.revision++;return{ok:true,message:row.equipped?'已背上帆布背包。':'已卸下帆布背包。'};
  }
  this.capture();
  const result=row.equipped?unequipStoredItem(this.game,row.coreGear?'gear:'+row.coreGear.uid:'stack:'+row.type):row.coreGear?this.game.equipGear(row.coreGear.uid):this.game.equip(row.type);
  this.refresh();this.revision++;return result;
 }
 consume(row){
  if(this.inventoryReason())return fail(this.inventoryReason());
  if(!this.world.bag.includes(row)||row.qty<1)return fail('物品已改变。');
  this.capture();const s=this.game.state,p=this.world.player,id=row.type;let result;
  if(id==='water'){
   if(p.water>=100)return fail('当前不需要补水。');if(!this.game._remove(id,1))return fail('物品已改变。');p.water=Math.min(100,p.water+25);result={ok:true,message:'水分最多恢复25。'};
  }else if(id==='food'){
   if(p.food>=100&&s.energy>=s.maxEnergy)return fail('当前无需进食。');if(!this.game._remove(id,1))return fail('物品已改变。');p.food=Math.min(100,p.food+24);s.energy=Math.min(s.maxEnergy,s.energy+24);result={ok:true,message:'饱食度与体力各最多恢复24。'};
  }else if(id==='bandage'){
   if(s.hp>=s.maxHp)return fail('当前无需治疗。');if(s.cooldowns.heal>0)return fail('治疗冷却中（'+Math.ceil(s.cooldowns.heal)+'秒）。');
   if(!this.game._remove(id,1))return fail('物品已改变。');s.hp=Math.min(s.maxHp,s.hp+8);s.cooldowns.heal=5;result={ok:true,message:'绷带治疗：生命最多恢复8。'};
  }else if(id==='book'){
   if(!this.game._remove(id,1))return fail('物品已改变。');this.game._xp(16);result={ok:true,message:'阅读手册，经验 +16。'};
  }else result=this.game.use(id);
  if(result.ok){row.qty--;if(!row.qty)this.world.bag.splice(this.world.bag.indexOf(row),1);if(id==='food'&&this.field?.active)this.field.simulation.state.hunger=p.food;}
  this.refresh();this.revision++;return result;
 }
 itemName(row){const q=row.coreGear;return q?(QUALITIES.find(v=>v.id===q.quality)?.name||'')+' · '+this.defs[row.type].name+(q.enhance?' +'+q.enhance:''):this.defs[row.type]?.name||row.type;}
 itemDescription(row){const g=row.coreGear;return this.defs[row.type]?.desc+(g?'；耐久 '+Math.ceil(g.durability)+'/'+g.maxDurability+'；'+g.affixes.map(formatAffix).join(' · '):'');}
 activityText(idle='[I] 行囊搜刮 · [C] 身体体征 · [T] 营地电台 · [Y] 巡逻计划 · [V] 废墟出征 · 右键现场交互'){if(this.field?.active)return this.field.status();if(this.game.state.schedule.status==='running'){const v=this.game.getScheduleView();return v.phase+' · '+v.label+' · [Y] 巡逻计划';}const paused=this.world.pausedRpgActivity,a=this.game.state.activity||paused?.activity;return a?(paused?'[已暂缓] ':'')+(ACTIVITIES.find(v=>v.id===a.id)?.name||a.id)+' '+Math.floor(a.progress)+'/'+Math.ceil(a.duration)+' 秒 · [T] 营地电台':idle;}
 tick(world,dt){
  if(this.suspendedSave)return false;
  this.elapsed+=dt;if(this.elapsed<.25)return false;const step=this.elapsed;this.elapsed=0;
  const s0=this.game.state,point=SERVICE_POINTS[s0.roomId];
  if(!this.field?.active&&s0.activity&&point&&Math.hypot(world.player.x-point.x,world.player.z-point.z)>4.5)this.toggleActivityPause();
  this.capture(world);this.game.advance(step,{externalCombat:!this.field?.active||this.field.simulation.state.phase==='playing',scheduleContext:this.scheduleContext()});this.refresh(world);
  const s=this.game.state,stamp=JSON.stringify([s.inventory,s.gearBag,s.equippedGear,Math.floor(s.hp),Math.floor(s.energy),s.level,s.xp,s.skills,s.total,s.activity?.id,Math.floor(s.activity?.progress||0),s.credits,s.facilities,s.logs.at(-1)?.id,[s.schedule.status,s.schedule.index,s.schedule.current?.phase,s.schedule.current?.ticket,s.schedule.current?.units,Math.floor(s.schedule.current?.work||0),s.schedule.reason],this.revision]);
  const changed=stamp!==this.stamp;this.stamp=stamp;return changed;
 }
 objectivePlan(id){
  // Read-only context: the native planner owns every objective rule, cost and step order.
  const game=this.game,field=this.field,context={zone:'campus',snapshots:game.state.fieldSnapshots};
  if(field?.active&&!field.isDungeon&&['outskirts','reactor'].includes(field.zone)){context.zone=field.zone;context.field=field.simulation.state.field;}
  return game.getObjectivePlan(id,context);
 }
 quoteObjectiveAction(id,key){
  // A quote is read-only. Its callbacks retain the shown stage and cost ceiling, not a new
  // ceiling at click time; only the original service queue may submit it through perform().
  const unavailable=(reason,room=null)=>({...fail(reason),supported:true,room,prepare:()=>fail(reason)});
  if(typeof id!=='string'||!id||typeof key!=='string'||!key)return unavailable('目标或步骤标识无效，请重新选择。');
  const read=()=>{
   const plan=this.objectivePlan(id),steps=Array.isArray(plan?.steps)?plan.steps.filter(s=>s?.key===key):[];
   if(plan?.ok!==true||steps.length!==1)return unavailable('目标或步骤已失效，请重新选择。');
   const step=steps[0];
   if(!Object.hasOwn(objectiveMethods,step.kind))return {...fail('此步骤仍需从原校园页或 V 远征现场操作。'),supported:false};
   if(step.kind==='activity'&&!['scavenge','recover'].includes(step.target))return {...fail('此活动尚未接入校园目标行动；清剿请使用 V 真实现场。'),supported:false};
   // This slice deliberately excludes the experiment centre even if its map entry changes.
   if(step.roomId==='lab')return unavailable('实验中心尚未接入本轮校园目标行动，请选择其他原操作。','lab');
   const usesRoom=['activity','train'].includes(step.kind),room=usesRoom?step.roomId:step.kind==='claim'?'shelter':'workshop';
   if(typeof step.target!=='string'||!step.target||!usesRoom&&Object.hasOwn(step,'roomId')&&step.roomId!==room||step.kind==='claim'&&step.target!==id)return unavailable('原计划的动作目标或服务点无效，请重新选择。');
   const reason=this.inventoryReason()||this.serviceTargetReason(room,{allowApproach:true});
   if(reason)return {...unavailable(reason),room};
   if(step.kind==='train'&&!ROOMS.find(r=>r.id===room)?.trainingSkills?.includes(step.target))return {...unavailable('原计划的地点无法训练这项技能。'),room};
   for(const field of ['current','required'])if(Object.hasOwn(step,field)&&!Number.isFinite(step[field]))return {...unavailable('步骤阶段未记录，暂不能执行。'),room};
   if(step.cost!==undefined&&(!step.cost||typeof step.cost!=='object'||Array.isArray(step.cost)))return {...unavailable('步骤费用无效，暂不能执行。'),room};
   const cost=Object.fromEntries(Object.entries(step.cost||{}));
   if(Object.values(cost).some(n=>!Number.isFinite(n)||n<0))return {...unavailable('步骤费用无效，暂不能执行。'),room};
   if(step.reason)return {...unavailable(String(step.reason)),room};
   if(Object.values(step.missing||{}).some(n=>!Number.isFinite(n)||n>0))return {...unavailable('原计划所需资源尚未补齐。'),room};
   return {ok:true,room,step,cost};
  };
  const quoted=read();if(!quoted.ok)return quoted;
  const game=this.game,{room}=quoted,method=objectiveMethods[quoted.step.kind],target=quoted.step.target,stage=['kind','target','roomId','current','required'].map(k=>[k,Object.hasOwn(quoted.step,k),quoted.step[k]]);
  let attempted=false;
  const validate=allowApproach=>{
   if(attempted)return fail('该目标行动已经尝试提交，请重新选择。');
   if(this.game!==game)return fail('角色档案已更换，请重新选择目标行动。');
   const reason=this.inventoryReason()||this.serviceTargetReason(room,{allowApproach});if(reason)return fail(reason);
   const fresh=read();if(!fresh.ok)return fail(fresh.reason);
   if(fresh.room!==room||stage.some(([k,own,value])=>Object.hasOwn(fresh.step,k)!==own||fresh.step[k]!==value))return fail('目标步骤或阶段已变化，请重新选择；未执行或扣费。');
   if(Object.entries(fresh.cost).some(([k,n])=>!Object.hasOwn(quoted.cost,k)||n>quoted.cost[k]))return fail('步骤费用已增加，请重新选择；未执行或扣费。');
   return {ok:true};
  };
  const run=current=>{
   const checked=validate(false);attempted=true;
   if(!checked.ok)return checked;
   if(current!==game)return fail('角色档案不一致，未执行或扣费。');
   return game[method](target);
  };
  return {ok:true,supported:true,reason:'',room,prepare:()=>{const checked=validate(true);return checked.ok?{ok:true,room,run}:checked;},run};
 }
 characterSheet(tab,esc){
  const s=this.game.state,stats=this.game.getCombatStats(),row=(name,value)=>'<div class="statrow"><span>'+esc(name)+'</span><b>'+esc(value)+'</b></div>';
  if(tab==='attributes')return '<div class="sectionlabel">'+esc(s.name)+' · Lv.'+s.level+'</div>'+[['成长经验',s.xp+' / '+s.xpNext],['配给',s.credits],['声望',s.reputation],['攻击伤害',Math.round(stats.damage)],['防护',Math.round(stats.defense*100)/100],['背包重量',this.game.getCarryStatus().weight.toFixed(2)+' / '+this.capacity()+' kg'],['步行距离',this.world.player.meters.toFixed(1)+' m']].map(([a,b])=>row(a,b)).join('');
  if(tab==='skills')return '<div class="sectionlabel">角色技能</div>'+SKILLS.map(k=>{const v=s.skills[k.id];return '<div class="statrow"><div class="grow">'+esc(k.name)+' <small>Lv.'+v.level+'</small><div class="bar"><i style="width:'+v.xp/v.xpNext*100+'%"></i></div><small>'+v.xp+' / '+v.xpNext+'</small></div></div>';}).join('')+'<p class="muted">在校园事务中选择训练，角色抵达服务点后开始。</p>';
  return null;
 }
}
