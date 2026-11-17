// Archive windows and controls only; all execution belongs to the RPG schedule.
import {SCHEDULE_KINDS,label} from '../rpg-schedule.js';
import {isTaskKind,isContractKind} from '../rpg-task-routes.js';
import {CONTRACTS} from '../rpg-contracts.js';
import {ROOMS,SKILLS,RECIPES,ITEMS,QUESTS} from '../mud-data.js';

export class CampusScheduleUI {
 constructor(bridge,{element,esc,start,pause,changed}){
  Object.assign(this,{bridge,element,esc,start,pause,changed});this.elapsed=0;this.stamp='';
  element.innerHTML='<div class="sheet"><div class="weightline"><span data-plan-status></span><b data-plan-count></b></div><p data-plan-now role="status"></p><div class="bar"><i data-plan-progress></i></div><div class="toolbar" style="flex-wrap:wrap"><button data-plan="start">开始/继续</button><button data-plan="pause">暂停</button><button data-plan="skip">跳过当前</button><button data-plan="stop">停止清空</button></div><p class="warning" data-plan-reason></p><div class="sectionlabel">委托路线</div><div class="toolbar"><select aria-label="委托路线"></select><button data-plan="route">加入路线</button></div><p class="muted" data-route-note></p><details><summary>自定义步骤</summary><div class="toolbar" style="flex-wrap:wrap"><select aria-label="排程行动">'+SCHEDULE_KINDS.map(([id,name])=>'<option value="'+id+'">'+esc(name)+'</option>').join('')+'</select><select aria-label="排程目标"></select><input aria-label="排程数量" type="number" min="1" max="100" value="1" style="width:64px;max-width:64px"><button data-plan="add">加入</button></div><p class="muted" data-step-note></p></details><div class="sectionlabel">步骤（最多16项）</div><div data-plan-list></div><p class="muted">关闭窗口继续执行，Y重新打开。手动移动或改换服务会暂停。离线采用原8小时与8/20秒准备成本，野外步骤不重放现场战斗。野外步骤按实际击杀计数；手动接管、暂停、撤离或后台会暂停并保留进度。悬赏按UTC日/周一刷新。</p></div>';
  this.kind=element.querySelector('[aria-label="排程行动"]');this.arg=element.querySelector('[aria-label="排程目标"]');this.count=element.querySelector('[aria-label="排程数量"]');this.route=element.querySelector('[aria-label="委托路线"]');
  this.route.innerHTML=bridge.game.getTaskRoutes().map(r=>'<option value="'+r.id+'">'+esc(r.name)+'</option>').join('');
  this.kind.onchange=()=>this.options();this.arg.onchange=()=>this.render(true);this.count.oninput=()=>this.render();this.route.onchange=()=>this.render(true);
  element.addEventListener('click',event=>{
   const button=event.target.closest('[data-plan],[data-step]');if(!button||button.disabled)return;
   if(button.dataset.step!==undefined){this.commit(game=>game.editScheduleStep(Number(button.dataset.step),Number(button.dataset.shift)));return;}
   const action=button.dataset.plan;
   if(action==='start'){this.changed(this.start());this.render(true);return;}
   if(action==='pause'){this.changed(this.pause());this.render(true);return;}
   if(action==='stop'){this.changed(this.bridge.stopSchedule());this.render(true);return;}
   if(action==='skip'){this.commit(game=>game.skipScheduleStep());return;}
   if(action==='add'){
    const step=this.step(),reason=this.bridge.scheduleStepReason(step);if(reason){this.changed({ok:false,message:reason});return;}
    this.commit(game=>game.addScheduleStep(step));return;
   }
   if(action==='route'){
    const {route,reason}=this.routeQuote();if(reason){this.changed({ok:false,message:reason});return;}
    this.commit(game=>game.addTaskRoute(route.id));
   }
  });
  this.options();
 }
 commit(action){this.changed(this.bridge.perform(null,action));this.render(true);}
 step(){return{kind:this.kind.value,arg:this.arg.value,count:this.count.hidden?1:Number(this.count.value)};}
 options(){
  const kind=this.kind.value,choices={scavenge:ROOMS.filter(r=>r.activities.includes('scavenge')).map(r=>[r.id,r.name]),train:SKILLS.map(r=>[r.id,r.name]),craft:RECIPES.map(r=>[r.id,r.name]),buy:['medkit','ration'].map(id=>[id,ITEMS[id].name]),withdraw:Object.entries(ITEMS).map(([id,item])=>[id,item.name]),patrol:[['outskirts','校外废墟'],['reactor','地下设施']]};
  if(isTaskKind(kind))choices[kind]=(isContractKind(kind)?CONTRACTS:QUESTS).map(q=>[q.id,q.name]);
  this.arg.innerHTML=(choices[kind]||[['','服务点自动选择']]).map(([id,name])=>'<option value="'+this.esc(id)+'">'+this.esc(name)+'</option>').join('');this.arg.disabled=!choices[kind];
  this.count.hidden=['deposit','return'].includes(kind)||isTaskKind(kind);this.count.max=kind==='craft'?20:kind==='buy'?10:kind==='withdraw'?500:100;this.count.value=1;this.render(true);
 }
 routeQuote(){return this.bridge.scheduleRouteQuote(this.route.value);}
 render(force=false){
  const v=this.bridge.scheduleView(),e=this.esc,names={idle:'待配置',running:'运行',paused:'暂停',done:'完成'},b=this.element;
  b.querySelector('[data-plan-status]').textContent='行动排程 · '+names[v.status];b.querySelector('[data-plan-count]').textContent=Math.min(v.index+1,v.steps.length)+' / '+v.steps.length;
  b.querySelector('[data-plan-now]').textContent=(v.status==='running'?v.phase:v.status==='paused'?'已暂停':'等待')+' · '+v.label+(v.current?.phase==='travel'&&Number.isFinite(v.distance)?' · '+v.distance.toFixed(1)+' m':v.current?.phase==='travel'&&v.returning?' · 撤往入场点':v.current?.phase==='travel'&&v.field?' · '+v.field.name:v.current?.phase==='work'&&['scavenge','train','recover','patrol'].includes(v.step?.kind)?' · '+v.units+'/'+v.step.count:'');
  const cycles=['scavenge','train','recover'].includes(v.step?.kind),progress=v.current?.phase==='work'?(cycles?(v.units+v.progress)/v.step.count:v.step?.kind==='patrol'?v.units/v.step.count:v.progress):0;
  b.querySelector('[data-plan-progress]').style.width=Math.min(100,progress*100)+'%';b.querySelector('[data-plan-reason]').textContent=v.status==='paused'?v.reason:v.targetReason;
  b.querySelector('[data-plan="start"]').disabled=v.status==='running'||v.index>=v.steps.length||!!this.bridge.inventoryReason();b.querySelector('[data-plan="pause"]').disabled=v.status!=='running';b.querySelector('[data-plan="skip"]').disabled=v.status!=='paused'||!v.current;b.querySelector('[data-plan="stop"]').disabled=!v.steps.length;
  const stepReason=this.bridge.scheduleStepReason(this.step())||(v.status==='done'?'请先停止清空。':v.steps.length>=16?'最多16步。':'')||this.bridge.inventoryReason();
  b.querySelector('[data-plan="add"]').disabled=!!stepReason;b.querySelector('[data-plan="add"]').title=stepReason;b.querySelector('[data-step-note]').textContent=stepReason||'数量为实际成功轮次或制作/采购件数，不保证提升等级。';
  const {route,reason}=this.routeQuote();b.querySelector('[data-plan="route"]').disabled=!!reason;b.querySelector('[data-plan="route"]').title=reason||route?.description||'';b.querySelector('[data-route-note]').textContent=reason||route?.description||'';
  const stamp=JSON.stringify([v.steps,v.index,v.status,v.skipped,!!v.current]);if(!force&&stamp===this.stamp)return;this.stamp=stamp;
  const list=b.querySelector('[data-plan-list]');list.innerHTML=v.steps.map((step,index)=>{
   const floor=v.status==='done'?v.steps.length:v.index+(v.current?1:0),editable=index>=floor,reason=this.bridge.scheduleStepReason(step);
   const note=v.skipped.includes(index)?'已跳过':index<v.index?'已完成':index===v.index?'当前':'后续';
   return '<div class="statrow"><div class="grow"><div>'+e(index+1+'. '+label(step))+'</div><small>'+e(note+(reason?' · '+reason:''))+'</small></div>'+[[-1,'↑','上移'],[1,'↓','下移'],[0,'×','移除']].map(([delta,text,title])=>'<button aria-label="'+title+'第'+(index+1)+'步" data-step="'+index+'" data-shift="'+delta+'" '+(!editable||delta===-1&&index<=floor||delta===1&&index===v.steps.length-1?'disabled':'')+'>'+text+'</button>').join('')+'</div>';
  }).join('')||'<p class="muted">尚无排程。加入路线或自定义步骤后开始。</p>';
 }
 tick(dt){this.elapsed+=dt;if(this.elapsed<.2)return;this.elapsed=0;const window=this.element.closest('.win');if(!window.classList.contains('hidden')&&!window.classList.contains('minimized'))this.render();}
}
