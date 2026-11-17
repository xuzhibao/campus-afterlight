import {ITEMS,ROOMS,SKILLS,ACTIVITIES,RECIPES,QUESTS} from '../mud-data.js';
import {FACILITIES,SPECIALIZATIONS,DISPATCHES} from '../rpg-systems.js';
import {QUALITIES} from '../rpg-loot.js';
import {COMMUNITY_GROUPS} from '../rpg-community.js';
import {PROTOTYPE_SETS} from '../rpg-prototypes.js';
import {SERVICE_POINTS,servicePoint,serviceName,serviceTab,serviceNpc} from './service-points.js';

const tabs=[['goals','目标'],['activities','活动'],['workshop','工坊'],['trade','交易'],['community','社区'],['records','记录']];
const labels={credits:'配给',xp:'经验',reputation:'声望'};
const unavailable=room=>'服务点'+(room?'「'+room+'」':'')+'尚未映射到新校园，暂不可用。';
export class CampusServicesUI {
 constructor(bridge,{element,esc,icon,request,changed}){
  Object.assign(this,{bridge,element,esc,icon,request,changed});this.tab='goals';this.actions=[];this.elapsed=0;this.unavailable='';
  element.addEventListener('click',e=>{
   const tab=e.target.closest('[data-rpg-tab]');if(tab){this.tab=tab.dataset.rpgTab;this.unavailable='';this.render();return;}
   const b=e.target.closest('[data-rpg-action]');if(!b||b.disabled)return;
   let action=this.actions[Number(b.dataset.rpgAction)];if(!action)return;
   if(action.prepare){const checked=action.prepare();if(!checked.ok){this.changed(checked);return;}action={...action,...checked};}
   if(action.room==null)this.changed(this.bridge.perform(null,action.run));
   else this.request(action.room,action.run,action.name);
  });
 }
 button(name,room,run,reason='',hint='',prepare=null){
  const index=this.actions.push({name,room,run,prepare})-1;reason=reason||(room==null?'':this.bridge.serviceTargetReason(room,{allowApproach:true}))||this.bridge.inventoryReason();
  return '<button data-rpg-action="'+index+'" '+(reason?'disabled ':'')+((reason||hint)?'title="'+this.esc(reason||hint)+'"':'')+'>'+this.esc(name)+'</button>';
 }
 cost(value){return Object.entries(value||{}).map(([id,n])=>(labels[id]||ITEMS[id]?.name||id)+' '+n).join(' · ')||'无费用';}
 affordable(cost){return Object.entries(cost||{}).every(([id,n])=>(id==='credits'?this.bridge.game.state.credits:this.bridge.game.state.inventory[id]||0)>=n);}
 reward(value){return this.cost({...value?.items,...Object.fromEntries(['credits','xp','reputation'].filter(id=>value?.[id]).map(id=>[id,value[id]]))});}
 row(title,note,buttons='',item=null){return '<div class="statrow">'+(item?this.icon(item):'')+'<div class="grow"><div>'+this.esc(title)+'</div>'+(note?'<small>'+this.esc(note)+'</small>':'')+'</div>'+buttons+'</div>';}
 selectService(room){const tab=serviceTab(room);if(!tab){this.tab=null;this.unavailable=unavailable(room);return;}this.tab=tab;this.unavailable='';}
 render(){
  const previous=this.element.querySelector('.sheet')?.scrollTop||0;
  this.actions=[];const g=this.bridge.game,s=g.state,e=this.esc;let html='';
  if(!this.tab){
   this.element.innerHTML='<div class="tabs">'+tabs.map(([id,name])=>'<button data-rpg-tab="'+id+'">'+e(name)+'</button>').join('')+'</div><div class="sheet"><p class="warning">'+e(this.unavailable||'没有可用的校园服务点。')+'</p></div>';
   return;
  }
  if(this.tab==='goals'){
   // One read-only snapshot of the original objectives result, reused by every block below.
   const objectives=g.getObjectives();
   html+='<div class="sectionlabel">校园目标</div>';
   for(const o of objectives){
    if(!o.unlocked&&!o.claimed)continue;
    html+=this.row(o.name+' · '+o.progress+'/'+o.target,o.description+' · 奖励 '+this.reward(o.reward),this.button(o.claimed?'已领取':'领取','shelter',game=>game.claimObjective(o.id),o.canClaim?'':o.claimed?'奖励已领取。':'目标尚未完成。'));
   }
   // Keep native advice read-only; eligible campus actions have their own section and use
   // the bridge's staged quote instead of copying planner rules into the UI.
   const stepKind={activity:'持续活动',train:'技能训练',zone:'野外清剿',facility:'设施升级',craft:'制作',terminal:'野外终端修复',boss:'首领战',dungeon:'副本流程',panel:'界面选择',reputation:'声望补充',claim:'领取奖励'};
   const shown=v=>typeof v==='string'&&v.trim()?v:null;
   const counted=v=>Number.isFinite(v)?v:'未记录';
   const stepNote=step=>{
    const parts=[],rawKind=shown(step.kind)?step.kind:null,knownKind=!!rawKind&&Object.hasOwn(stepKind,rawKind),kind=rawKind?(knownKind?stepKind[rawKind]:rawKind):null;
    parts.push('类型 '+(kind||'未记录'));
    if((!rawKind||!knownKind)&&shown(step.key))parts.push('原key '+step.key);
    if(shown(step.target))parts.push('目标 '+step.target);
    if(shown(step.zone))parts.push('区域 '+step.zone);
    if(step.current!==undefined||step.required!==undefined)parts.push('进度 '+counted(step.current)+'/'+counted(step.required));
    if(step.cost&&typeof step.cost==='object')parts.push('费用 '+this.cost(step.cost));
    if(step.missing&&typeof step.missing==='object'&&Object.keys(step.missing).length)parts.push('缺口 '+this.cost(step.missing));
    if(shown(step.reason))parts.push('原因 '+step.reason);
    if(shown(step.roomId)){
     const point=servicePoint(step.roomId);
     parts.push('服务点 '+(point?point.name:step.roomId));
     if(!point)parts.push('服务点尚未映射，当前仅建议');
    }
    if(['zone','terminal','boss'].includes(step.kind))parts.push('仍需在 V 远征现场真实执行');
    if(step.kind==='dungeon')parts.push('仍需按原副本流程准备与挑战');
    return parts.join(' · ');
   };
   const advice=[],campusActions=[];
   for(const o of objectives){
    if(!o.unlocked||o.claimed)continue;
    const plan=this.bridge.objectivePlan(o.id);
    if(!plan||typeof plan!=='object')continue;
    const purpose=shown(plan.purpose)?plan.purpose:'';
    // ok:false is not a successful plan and never implies the goal is complete: show the native
    // purpose when present, otherwise a neutral line, and never fabricate steps for it.
    if(plan.ok===false){advice.push(this.row(o.name+' · 推进建议',purpose||'原规划器当前未提供可用建议'));continue;}
    const steps=Array.isArray(plan.steps)?plan.steps:[];
    advice.push(this.row(o.name+' · 推进建议',[purpose,steps.length?'原计划步骤 '+steps.length:'原计划当前没有步骤'].filter(Boolean).join(' · ')));
    for(const step of steps){
     advice.push(this.row('· '+(shown(step.label)?step.label:'未记录步骤'),stepNote(step)));
     const quote=this.bridge.quoteObjectiveAction(o.id,step.key);
     if(quote.supported)campusActions.push(this.row(o.name+' · '+(shown(step.label)?step.label:'未记录步骤'),quote.ok?'按原步骤前往服务点；抵达后重验，持续活动仍按原周期消耗。':quote.reason,this.button('前往执行',quote.room,quote.run,quote.reason,'点击及抵达后均重验本次步骤与费用。',quote.prepare)));
    }
   }
   if(advice.length){
    html+='<div class="sectionlabel">目标推进建议（只读）</div>';
    html+='<p class="muted">以下为原生规划器按当前角色与现场给出的只读建议，会随角色与现场变化；它不是已经执行、已经排程或最终成交的报价。本建议区不提供执行、移动、购买、升级、训练或进入场景按钮；下方校园目标行动只处理已映射的校园步骤，其他步骤仍需对应校园页或 V 真实现场。同页既有的领取、委托与悬赏按钮仍按原路径真实执行。</p>';
    html+=advice.join('');
   }
   if(campusActions.length){
    html+='<div class="sectionlabel">校园目标行动</div><p class="muted">只支持已映射的搜刮、休整、训练、设施、制作与领取。点击前确认原建议仍有效，再真实前往并等待服务；阶段变化或费用增加须重新选择，不自动完成整条目标链。</p>'+campusActions.join('');
   }
   const locked=objectives.filter(o=>!o.unlocked&&!o.claimed);
   if(locked.length){
    const nameOf=id=>(objectives.find(v=>v.id===id)||{}).name||id;
    html+='<div class="sectionlabel">后续目标（仍锁定）</div>';
    html+='<p class="muted">以下条目仍处于原生锁定状态，只显示原状态与前置条件名；它不代表完整的后续章节，也不表示条件已经达成。</p>';
    for(const o of locked)html+=this.row(o.name+' · 第'+o.chapter+'章 · 仍锁定','原id '+o.id+' · '+(o.description||'')+' · 前置 '+((o.requires||[]).map(nameOf).join('、')||'无'));
   }
   const repair=g.getUnlocks().worldRepair;
   html+='<div class="sectionlabel">校园修复条件（只读）</div>';
   if(repair&&Array.isArray(repair.requirements)){
    const flag=v=>v===true?'是':v===false?'否':'未记录';
    html+=this.row('修复状态','原领取记录 completed：'+flag(repair.completed)+' · 条件达成 ready：'+flag(repair.ready)+'；条件已达成不等于已完成领取记录。');
    for(const r of repair.requirements)html+=this.row((shown(r.name)?r.name:r.id)+' · '+counted(r.current)+'/'+counted(r.target),'原业务当前值与目标值；本页不另算总分或条件。');
   }else html+=this.row('修复条件','未记录');
   html+='<div class="sectionlabel">校园委托</div>';
   for(const q of QUESTS){
    const p=s.quests[q.id],room=ROOMS.find(r=>r.tasks.includes(q.id)).id,claim=p.accepted;
    const reason=p.claimed?'已领奖。':claim&&p.progress<q.target?'目标尚未完成。':'';
    const route=this.bridge.scheduleRouteQuote(q.id);
    html+=this.row(q.name+' · '+p.progress+'/'+q.target,q.description+' · '+this.reward(q.reward),this.button(p.claimed?'已领奖':claim?'交还':'接取',room,game=>claim?game.claimQuest(q.id):game.acceptQuest(q.id),reason)+this.button('排程路线',null,game=>game.addTaskRoute(q.id),route.reason));
   }
   html+='<div class="sectionlabel">日常与每周悬赏（UTC刷新）</div>';
   for(const q of g.getContracts()){
    const claim=q.accepted,reason=q.claimed?'已领奖。':claim&&!q.canClaim?'目标尚未完成。':'';
    html+=this.row(q.name+' · '+q.progress+'/'+q.target,'奖励 '+this.reward(q.reward)+' · 到期 '+new Date(q.expiresAt).toLocaleString('zh-CN'),this.button(q.claimed?'已领奖':claim?'交还':'接取','shelter',game=>game._time>=q.expiresAt?{ok:false,message:'悬赏已经跨期，请重新选择。'}:claim?game.claimContract(q.id):game.acceptContract(q.id),reason));
   }
   for(const chapter of g.getStoryChoices()){
    if(!chapter.unlocked)continue;
    html+='<div class="sectionlabel">'+e(chapter.name)+'</div><p class="muted">'+e(chapter.summary)+'</p>';
    for(const b of chapter.branches)html+=this.row(b.name,b.description+' · '+this.cost(b.cost),this.button(chapter.selected===b.id?'执行中':'采用','shelter',game=>game.resolveStoryChoice(b.id),chapter.selected===b.id?'当前已经执行此方案。':this.affordable(b.cost)?'':'方案所需资源不足。'));
   }
  }
  if(this.tab==='activities'){
   const a=s.activity||this.bridge.world.pausedRpgActivity?.activity;
   html+='<div class="sectionlabel">当前活动</div>'+this.row(a?this.bridge.activityText():'未执行持续活动','移动或进行物品操作会中断活动，关闭窗口不影响进度。',this.button(this.bridge.world.pausedRpgActivity?'继续':'暂停',null,()=>this.bridge.toggleActivityPause(),a?'':'没有运行中的活动。')+this.button('停止',null,()=>{this.bridge.interrupt();return{ok:true,message:'已停止持续活动。'};},a?'':'没有运行中的活动。'));
   const timerIds=['scavenge','recover'];
   for(const room of ROOMS){
    for(const id of room.activities||[]){
     if(!timerIds.includes(id))continue;
     const def=ACTIVITIES.find(v=>v.id===id);if(!def||!servicePoint(room.id))continue;
     html+=this.row(def.name+' · '+serviceName(room.id,'服务点未映射，暂不可用。'),def.description+'（原生基础规则，未含设施与技能加成。）',this.button('前往开始',room.id,game=>game.startActivity(id),s.activity?.id===id&&s.roomId===room.id?'正在执行。':''));
    }
   }
   html+='<div class="sectionlabel">技能训练</div>';
   for(const k of SKILLS){
    const v=s.skills[k.id];
    for(const room of ROOMS){
     if(!room.activities?.includes('train')||!room.trainingSkills?.includes(k.id)||!servicePoint(room.id))continue;
     const training=s.activity?.id==='train'&&s.roomId===room.id&&s.trainingSkill===k.id;
     html+=this.row(k.name+' · Lv.'+v.level,v.xp+'/'+v.xpNext+' · '+serviceName(room.id,'服务点未映射，暂不可用。'),this.button('训练',room.id,game=>game.train(k.id),v.level>=30?'已达技能上限。':training?'正在训练。':''));
    }
   }
   html+='<p class="muted">此处只列出已映射校园点的搜刮、休整与训练；清剿仍在 V 野外现场进行，未映射地点保持后续迁移。</p>';
   html+='<div class="sectionlabel">专精</div>';
   for(const b of SPECIALIZATIONS){const q=g.getSpecializationQuote(b.id);html+=this.row(b.name,b.description+' · '+this.cost(q.cost),this.button(s.specialization===b.id?'已选择':'选择','clinic',game=>game.chooseSpecialization(b.id),q.ok?'':q.reason));}
   html+='<div class="sectionlabel">校园服务点</div>';
   for(const p of Object.values(SERVICE_POINTS)){
    const npc=serviceNpc(p.id,g),distance=Math.hypot(this.bridge.world.player.x-p.x,this.bridge.world.player.z-p.z);
    html+=this.row(p.name,Math.round(distance)+' m · '+(npc?npc.dialogue:'NPC状态不可用，暂不能交谈。'),this.button('交谈',p.id,game=>{const current=serviceNpc(p.id,game);return current?game.talk(current.name):{ok:false,message:'服务点NPC状态不可用，未发起交谈。'};},npc?'':'服务点NPC状态不可用，暂不能交谈。'));
   }
   html+='<div class="sectionlabel">队伍派遣</div>';
   for(const d of DISPATCHES){const p=g.getDispatchStatus(d.id);html+=this.row(d.name,p.current?'返校剩余 '+Math.ceil(p.current.remaining)+' 秒':d.description+' · '+this.cost(d.cost),this.button('派遣','workshop',game=>game.dispatch(d.id),p.current?'队伍已经出发。':!p.unlocked?'需要一级电网与10声望。':this.affordable(d.cost)?'':'派遣资源不足。'));}
   if(s.schedule.steps.length)html+='<p class="muted">行动排程 '+s.schedule.index+'/'+s.schedule.steps.length+'；'+e(s.schedule.reason||s.schedule.status)+'。Y查看进度、暂停与后续步骤。</p>';
  }
  if(this.tab==='workshop'){
   html+='<div class="sectionlabel">制作</div>';
   for(const r of RECIPES){const q=g.getCraftQuote(r.id);html+=this.row(r.name,this.cost(q.cost),this.button('制作','workshop',game=>game.craft(r.id),q.ok?'':q.reason),r.yield.id);}
   html+='<div class="sectionlabel">设施</div>';
   for(const f of FACILITIES){const q=g.getFacilityStatus(f.id);html+=this.row(f.name+' · Lv.'+q.level+'/'+f.maxLevel,f.description+' · '+this.cost(q.cost),this.button('升级','workshop',game=>game.upgradeFacility(f.id),!q.unlocked?q.reason:this.affordable(q.cost)?'':'设施升级资源不足。'));}
   html+='<div class="sectionlabel">实例装备维护</div>';
   for(const row of this.bridge.world.bag.filter(r=>r.coreGear)){
    const uid=row.coreGear.uid;let buttons='';
    for(const [action,name,method]of [['repair','维修','repairGear'],['enhance','强化','enhanceGear'],['reforge','改造','reforgeGear'],['salvage','分解','salvageGear']]){
     const q=g.getGearActionQuote(action,uid);buttons+=this.button(name,'workshop',game=>{const current=game.getGearActionQuote(action,uid);if(!current.ok)return{ok:false,message:current.reason};if(Object.entries(current.cost).some(([id,n])=>n>(q.cost[id]||0)))return{ok:false,message:'维护费用已变化，请重新确认。'};return game[method](uid);},q.ok?'':q.reason,'费用 '+this.cost(q.cost)+(q.returns&&Object.keys(q.returns).length?' · 回收 '+this.cost(q.returns):''));
    }
    html+=this.row(this.bridge.itemName(row),this.bridge.itemDescription(row),buttons,row.type);
   }
   if(!s.gearBag.length)html+='<p class="muted">尚无实例装备。可从V进入野外远征或准备回声副本取得新掉落；已持有的装备独立保留。</p>';
   const research=g.getResearchStatus();
   if(research.unlocked){
    html+='<div class="sectionlabel">原型研究</div>';
    for(const p of research.projects){const select=g.getResearchQuote('select',p.id),claim=g.getResearchQuote('claim',p.id);html+=this.row(p.name+' · '+p.progress+'/'+p.required,'样品交付 '+this.cost(claim.cost),this.button(research.target===p.id?'研究中':'选择','workshop',game=>game.selectResearch(p.id),select.ok?'':select.reason)+this.button('交付样品','workshop',game=>game.claimResearch(p.id),claim.ok?'':claim.reason));}
   }
  }
  if(this.tab==='trade'){
   const market=g.getMarketView();
   const canteen=servicePoint('canteen');html+='<div class="sectionlabel">'+(canteen?e(canteen.npc)+' · ':'')+e(market.rank.name)+'</div>'+this.row('信任 '+market.trust+' · 收购预算 '+market.cash,'距离补货 '+market.remaining+' 秒；价格、限购与负重在成交时重新检查。');
   html+='<div class="sectionlabel">购买</div>';
   for(const o of market.offers){let buttons='';for(const qty of [1,5]){const q=g.getMarketQuote({direction:'buy',entries:[{key:'stack:'+o.id,qty}]});buttons+=this.button('买'+qty+(q.ok?' · '+q.total:''),'canteen',game=>game.buy(o.id,qty,{maxCost:q.total}),q.ok?'':q.reason);}html+=this.row(o.name,'库存 '+o.stock+' · 本轮可购 '+o.remaining,buttons,o.id);}
   html+='<div class="sectionlabel">出售随身物品</div>';
   for(const row of market.sales){const qty=1,q=g.getMarketQuote({direction:'sell',entries:[{key:row.key,qty}]}),id=row.gear?.uid||row.itemId;html+=this.row(row.name+' ×'+row.qty,row.gear?'独立装备 · '+row.state:row.equipped?'已装备，至少保留一件':'随身库存',this.button('卖1'+(q.ok?' · '+q.total:''),'canteen',game=>game.sellItem(id,qty,{minReturn:q.total}),q.ok?'':q.reason),row.itemId);}
   html+='<div class="sectionlabel">后勤交付</div>';
   for(const o of market.orders)html+=this.row(o.name,this.cost(o.cost)+' → 配给 '+o.credits+' / 信任 '+o.trust,this.button(o.done?'已交付':'交付','canteen',game=>game.deliverMarketOrder(o.id),o.quote.ok?'':o.quote.reason));
   const unlocked=g.getUnlocks().services.autoSupply;
   const supplyQuote=g.getMarketQuote({direction:'buy',entries:[{key:'stack:medkit',qty:2},{key:'stack:ration',qty:2}]});
   html+='<div class="sectionlabel">补给</div>'+this.row('购买应急物资','2急救包与2口粮；实际消耗配给，受库存、限购、负重限制。',this.button('补充'+(supplyQuote.ok?' · '+supplyQuote.total:''),'canteen',game=>{const quote=game.getMarketQuote({direction:'buy',entries:[{key:'stack:medkit',qty:2},{key:'stack:ration',qty:2}]});if(!quote.ok)return{ok:false,message:quote.reason};if(quote.total>supplyQuote.total)return{ok:false,message:'补给报价已上涨，请重新确认。'};return game.buySupplies();},supplyQuote.ok?'':supplyQuote.reason));
   html+=this.row('自动补给',s.expedition.autoSupply?'已启用；按现有补给规则扣费。':'已关闭。',this.button(s.expedition.autoSupply?'关闭':'启用','canteen',game=>game.configureExpedition({autoSupply:!s.expedition.autoSupply}),unlocked?'':'需要一级电网与15声望。'));
   html+='<div class="sectionlabel">新掉落过滤</div>';
   for(const q of QUALITIES)html+=this.row(q.name+'以下',s.loot.filter.minQuality===q.id?'当前阈值 · '+({keep:'保留',salvage:'分解',sell:'出售'})[s.loot.filter.action]:'仅影响后续掉落，不批量清理当前背包。',['keep','salvage','sell'].map(action=>this.button(({keep:'保留',salvage:'分解',sell:'出售'})[action],null,game=>game.setLootFilter({minQuality:q.id,action}),s.loot.filter.minQuality===q.id&&s.loot.filter.action===action?'当前设置。':'')).join(''));
  }
  if(this.tab==='community'){
   const community=g.getCommunityStatus();
   html+='<div class="sectionlabel">幸存者接引与安置</div>'+this.row('已安置 '+community.people+' 人',community.unlocked?'接引队独立出发，在线与离线按原时钟处理返校。':'完成校园修复后解锁接引；已有居民与服务保留。');
   if(community.active){
    const group=community.groups.find(v=>v.id===community.active.id),route=community.routes.find(v=>v.id===community.active.route);
    html+=this.row('接引中 · '+group.name,route.name+' · 距离返校 '+community.active.remaining+' 秒；补给已在出发时扣除，返校后自动安置。');
   }
   for(const group of community.groups){
    html+='<div class="sectionlabel">'+e(group.name)+' · '+group.people+' 人 · '+(group.settled?'已安置':'未安置')+'</div>';
    html+=this.row(group.description,group.service,group.settled?this.button('前往交谈',group.room,game=>game.talk(group.npc)):'');
    if(!group.settled)for(const route of community.routes){const quote=g.getRescueQuote(group.id,route.id);html+=this.row(route.name+' · '+route.duration+' 秒',this.cost(quote.cost),this.button('派出接引队','shelter',game=>game.startRescue(group.id,route.id),quote.ok?'':quote.reason));}
   }
   const medics=community.groups.find(v=>v.id==='medics'),machinists=community.groups.find(v=>v.id==='machinists');
   html+='<div class="sectionlabel">居民协助</div>';
   html+=this.row('自动制药 · '+(community.autoMedicine?'已开启':'已关闭'),'低生命且无急救包时消耗3废料和1口粮制药，并保留最后一份口粮；需同时启用远征自动补给。',this.button(community.autoMedicine?'关闭':'开启',medics.room,game=>game.setAutoMedicine(!community.autoMedicine),medics.settled?'':'请先接纳医疗协助组。'));
   html+=this.row('自动维护 · '+(community.autoMaintenance?'已开启':'已关闭'),'背包维修包 '+(s.inventory.repairkit||0)+'；实例装备耐久不高于20时消耗维修包，需同时启用远征自动补给。',this.button(community.autoMaintenance?'关闭':'开启',machinists.room,game=>game.setAutoMaintenance(!community.autoMaintenance),machinists.settled?'':'请先接纳工程协助组。'));
   if(s.supply.blockedReason)html+='<p class="warning">'+e(s.supply.blockedReason)+'</p>';
  }
  if(this.tab==='records'){
   const report=g.getOfflineReport();html+='<div class="sectionlabel">最近一次离线结算记录</div>';
   if(report){
    const gains=report.gains&&typeof report.gains==='object'?report.gains:{};
    const value=v=>typeof v==='number'&&Number.isFinite(v)?v:null;
    const shown=(v,unit='')=>{const n=value(v);return n==null?'未记录':n+unit;};
    const change=v=>{const n=value(v);return n==null?'未记录':(n>0?'+':'')+n;};
    const named=(list,id)=>(list.find(v=>v.id===id)||{}).name||id;
    const itemName=id=>Object.hasOwn(ITEMS,id)?ITEMS[id].name:id;
    const itemRows=(source,prefix)=>{const entries=source&&typeof source==='object'&&!Array.isArray(source)?Object.entries(source):null;if(!entries)return this.row(prefix,'未记录');if(!entries.length)return this.row(prefix,'报告中无条目');return entries.map(([id,n])=>this.row(prefix+' · '+itemName(id),change(n))).join('');};
    const reason=(label,text)=>typeof text==='string'&&text.trim()?this.row(label,text):'';
    const counters=[['scheduleSteps','排程完成步数'],['scavenges','搜刮次数'],['kills','击杀数'],['trained','训练次数'],['crafted','制作次数'],['dungeons','副本完成次数'],['elites','精英击杀数'],['bosses','首领击杀数'],['rareGear','稀有装备计数'],['facilityUpgrades','设施升级次数'],['objectives','目标完成次数'],['dispatches','派遣完成次数'],['deaths','重伤救援次数'],['salvaged','分解次数'],['prototypeDrops','原型样品掉落次数']];
    html+='<p class="muted">最近一次已完成结算的历史记录，不代表本次导入准备或当前实时状态；从存档恢复时沿用原有恢复规则，无法区分旧报告缺省前后的数据。</p>';
    const seconds=value(report.seconds);
    html+=this.row('离线时长 '+(seconds==null?'未记录':Math.round(seconds)+' 秒')+'（原结算上限 8 小时）',typeof report.summary==='string'?report.summary:'');
    html+=this.row('结算周期 '+shown(report.cycles)+' · 战斗轮 '+shown(report.actions?.combat)+' · 安全回收轮 '+shown(report.actions?.recovery)+' · 体力休息轮 '+shown(report.actions?.rest),'按账本保存/恢复后的报告值显示；旧报告可能已有原业务缺省值，本页不补算。');
    const efficiency=value(report.efficiency);
    html+=this.row('报告折算率 '+(efficiency==null?'未记录':Math.round(efficiency*100)+'%')+' · 补给支出 '+shown(report.supplySpent,' 配给'),'折算率与补给支出按报告返回值显示，不按当前状态重算。');
    html+=this.row('结算结束时保护状态 '+(report.safeRecovery===true?'仍在安全回收':report.safeRecovery===false?'未处于安全回收':'未记录'),'取自报告结算结束时的状态；只表示是否处于安全回收，不推断当时活动，也不读取当前风险。');
    html+=reason('安全回收说明',report.fallbackReason);
    html+=reason('补给受阻原因',report.supplyBlockedReason);
    html+=reason('记录原因',report.reason);
    html+='<div class="sectionlabel">角色净变化</div>';
    html+=this.row('配给净变化 '+change(gains.credits),'已包含离线期间的开支，不再另扣补给支出。');
    html+=this.row('等级净变化 '+change(gains.levels));
    html+=this.row('实例装备数净变化 '+change(gains.gear));
    html+=this.row('声望净变化 '+change(gains.reputation));
    html+='<div class="sectionlabel">结算计数变化</div>';
    const missing=[];
    for(const [id,label]of counters){const n=value(gains[id]);if(n==null)missing.push(label);else html+=this.row(label,change(n));}
    if(missing.length)html+='<p class="muted">报告未记录：'+e(missing.join('、'))+'。</p>';
    html+='<div class="sectionlabel">物品净变化</div>';
    html+=itemRows(gains.items,'随身与后勤合计');
    html+=itemRows(gains.carriedItems,'其中随身');
    html+=itemRows(gains.depotItems,'其中后勤寄存');
    html+='<p class="muted">合计为随身与后勤寄存的原生聚合，已含随身与后勤分项，不要把分项与合计重复相加；已收取部分已经记入角色与仓库，不需要再次领取。</p>';
    html+='<div class="sectionlabel">未收取物品</div>';
    html+=itemRows(gains.uncollectedItems,'未收取');
    html+='<p class="muted">未收取数量既不在随身也不在仓库，只是未收取统计，不提供补发。</p>';
    html+='<div class="sectionlabel">协助组与研究变化</div>';
    if(Array.isArray(gains.residents)){if(!gains.residents.length)html+=this.row('协助组安置','报告中无条目');else for(const id of gains.residents)html+=this.row('协助组安置 · '+named(COMMUNITY_GROUPS,id),'本次结算记录的新安置');}
    else html+=this.row('协助组安置','未记录');
    const research=gains.research&&typeof gains.research==='object'&&!Array.isArray(gains.research)?Object.entries(gains.research):null;
    if(!research)html+=this.row('研究进度变化','未记录');
    else if(!research.length)html+=this.row('研究进度变化','报告中无条目');
    else for(const [id,n]of research)html+=this.row('研究进度 · '+named(PROTOTYPE_SETS,id),change(n));
   }else html+='<p class="muted">尚无离线结算记录；仅表示没有可显示的报告，不代表没有发生过离线间隔。校园活动沿用真实消耗与最多8小时结算。</p>';
   const dungeon=g.getDungeonReport();
   if(dungeon)html+='<div class="sectionlabel">上次副本</div>'+this.row(({won:'通关',defeat:'重伤',retreat:'撤离'})[dungeon.outcome],Math.round(dungeon.seconds)+' 秒 · '+dungeon.kills+' 击杀 · 配给 +'+dungeon.credits+' · 救援费 '+dungeon.rescueFee+' · 耐久损耗 '+dungeon.wear);
   if(s.pendingDungeon)html+='<p class="warning">副本仍待结算，凭证保留。可在V→副本恢复检查点或撤离/结算；不会自动结算或再次扣票。</p>';
   const collection=g.getCollection();html+='<div class="sectionlabel">成就</div>';
   for(const a of collection.achievements)html+=this.row(a.name+' · '+a.progress+'/'+a.target,'声望 +'+a.reward,this.button(a.claimed?'已领取':'领取',null,game=>game.claimAchievement(a.id),a.canClaim?'':a.claimed?'奖励已领取。':'条件尚未完成。'));
   const enemyKills=v=>typeof v==='number'&&Number.isFinite(v)?String(v):'未记录';
   const enemies=Array.isArray(collection.enemies)?collection.enemies:[];
   html+='<div class="sectionlabel">敌人图鉴</div>';
   html+='<p class="muted">只读展示原角色账本已有的敌人记录；不同区域可能同名，因此同时显示原id。列表稀疏，不代表全部敌人或总击杀。</p>';
   if(!enemies.length)html+='<p class="muted">暂无已记录的敌人条目。</p>';
   else for(const enemy of enemies)html+=this.row(enemy.name,'原id '+enemy.id+' · 已记录击杀 '+enemyKills(enemy.kills));
   const gearCollection=Array.isArray(collection.gear)?collection.gear:[];
   html+='<div class="sectionlabel">装备收藏</div>';
   html+='<p class="muted">按原接口的装备类型发现状态展示；「已发现」只表示该类型曾出现过，不等于现在持有，本页不补录、不领取、不兑换。</p>';
   if(!gearCollection.length)html+='<p class="muted">暂无装备类型条目。</p>';
   else for(const entry of gearCollection)html+=this.row(entry.name,'原id '+entry.id+' · '+(entry.discovered===true?'已发现':entry.discovered===false?'未发现':'未记录'));
   html+='<div class="sectionlabel">最近角色日志</div>';
   for(const entry of [...s.logs].reverse().slice(0,25))html+='<div class="logentry"><time>'+e(new Date(entry.time).toLocaleTimeString('zh-CN',{hour12:false}))+'</time>'+e(entry.text)+'</div>';
  }
  this.element.innerHTML='<div class="tabs">'+tabs.map(([id,name])=>'<button data-rpg-tab="'+id+'" class="'+(id===this.tab?'active':'')+'">'+e(name)+'</button>').join('')+'</div><div class="sheet"><div class="weightline"><span>'+e(s.name)+' · Lv.'+s.level+'</span><b>配给 '+s.credits+' / 声望 '+s.reputation+'</b></div>'+(this.bridge.inventoryReason()?'<p class="warning">'+e(this.bridge.inventoryReason())+'</p>':'')+html+'</div>';
  this.element.querySelector('.sheet').scrollTop=previous;
 }
 tick(dt){this.elapsed+=dt;if(this.elapsed<1)return;this.elapsed=0;const window=this.element.closest('.win');if(!window.classList.contains('hidden')&&!window.classList.contains('minimized'))this.render();}
}
