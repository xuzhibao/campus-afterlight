import {ITEMS,ROOMS,SKILLS,ACTIVITIES,RECIPES,QUESTS} from '../mud-data.js';
import {FACILITIES,SPECIALIZATIONS,DISPATCHES} from '../rpg-systems.js';
import {QUALITIES} from '../rpg-loot.js';
import {COMMUNITY_GROUPS} from '../rpg-community.js';
import {PROTOTYPE_SETS} from '../rpg-prototypes.js';
import {SERVICE_POINTS,servicePoint,serviceName,serviceTab,serviceNpc} from './service-points.js';
import {getNpcScheduleStatus,getFactionTradeModifiers} from './pz-survival.js';

const tabs=[['goals','主线情势'],['activities','营地驻勤'],['workshop','机械工坊'],['trade','军需集市'],['community','幸存营地'],['records','生存档案']];
const labels={credits:'配给券',xp:'实战历练',reputation:'营地声望'};
const unavailable=room=>'据点'+(room?'「'+room+'」':'')+'通道尚未打通，暂时无法派遣。';
export class CampusServicesUI {
 constructor(bridge,{element,esc,icon,request,changed,getWorldState=null,onDeliverNpcQuest=null}){
  Object.assign(this,{bridge,element,esc,icon,request,changed,getWorldState,onDeliverNpcQuest});this.tab='goals';this.actions=[];this.elapsed=0;this.unavailable='';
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
 cost(value){return Object.entries(value||{}).map(([id,n])=>(labels[id]||ITEMS[id]?.name||id)+' '+n).join(' · ')||'无需耗材';}
 affordable(cost){return Object.entries(cost||{}).every(([id,n])=>(id==='credits'?this.bridge.game.state.credits:this.bridge.game.state.inventory[id]||0)>=n);}
 reward(value){return this.cost({...value?.items,...Object.fromEntries(['credits','xp','reputation'].filter(id=>value?.[id]).map(id=>[id,value[id]]))});}
 row(title,note,buttons='',item=null){return '<div class="statrow">'+(item?this.icon(item):'')+'<div class="grow"><div>'+this.esc(title)+'</div>'+(note?'<small>'+this.esc(note)+'</small>':'')+'</div>'+buttons+'</div>';}
 selectService(room){const tab=serviceTab(room);if(!tab){this.tab=null;this.unavailable=unavailable(room);return;}this.tab=tab;this.unavailable='';}
 render(){
  const previous=this.element.querySelector('.sheet')?.scrollTop||0;
  this.actions=[];const g=this.bridge.game,s=g.state,e=this.esc;let html='';
  if(!this.tab){
   this.element.innerHTML='<div class="tabs">'+tabs.map(([id,name])=>'<button data-rpg-tab="'+id+'">'+e(name)+'</button>').join('')+'</div><div class="sheet"><p class="warning">'+e(this.unavailable||'附近没有可联络的据点。')+'</p></div>';
   return;
  }
  if(this.tab==='goals'){
   const objectives=g.getObjectives();
   html+='<div class="sectionlabel">防线生存要务</div>';
   for(const o of objectives){
    if(!o.unlocked&&!o.claimed)continue;
    html+=this.row(o.name+' · '+o.progress+'/'+o.target,o.description+' · 军需奖励 '+this.reward(o.reward),this.button(o.claimed?'已签收':'签收物资','shelter',game=>game.claimObjective(o.id),o.canClaim?'':o.claimed?'这批配给物资已经签收。':'防线指标尚未达成。'));
   }
   const stepKind={activity:'营地勤务',train:'特训演练',zone:'禁区清剿',facility:'工事扩建',craft:'军工制造',terminal:'抢修终端',boss:'首领斩首',dungeon:'禁区突围',panel:'战术整备',reputation:'声望积累',claim:'物资签收'};
   const shown=v=>typeof v==='string'&&v.trim()?v:null;
   const counted=v=>Number.isFinite(v)?v:'未知';
   const stepNote=step=>{
    const parts=[],rawKind=shown(step.kind)?step.kind:null,knownKind=!!rawKind&&Object.hasOwn(stepKind,rawKind),kind=rawKind?(knownKind?stepKind[rawKind]:rawKind):null;
    parts.push('行动性质 '+(kind||'未知'));
    if((!rawKind||!knownKind)&&shown(step.key))parts.push('代号 '+step.key);
    if(shown(step.target))parts.push('目标 '+step.target);
    if(shown(step.zone))parts.push('战区 '+step.zone);
    if(step.current!==undefined||step.required!==undefined)parts.push('完成度 '+counted(step.current)+'/'+counted(step.required));
    if(step.cost&&typeof step.cost==='object')parts.push('预计耗材 '+this.cost(step.cost));
    if(step.missing&&typeof step.missing==='object'&&Object.keys(step.missing).length)parts.push('紧缺物资 '+this.cost(step.missing));
    if(shown(step.reason))parts.push('现场态势 '+step.reason);
    if(shown(step.roomId)){
     const point=servicePoint(step.roomId);
     parts.push('联络据点 '+(point?point.name:step.roomId));
     if(!point)parts.push('该楼宇尚处于封锁状态，请先在其他据点搜集替代物资');
    }
    if(['zone','terminal','boss'].includes(step.kind))parts.push('需按 [V] 深入校外危险区实地作战');
    if(step.kind==='dungeon')parts.push('需前往运动场集结点刷卡进入隔离禁区');
    return parts.join(' · ');
   };
   const advice=[],campusActions=[];
   for(const o of objectives){
    if(!o.unlocked||o.claimed)continue;
    const plan=this.bridge.objectivePlan(o.id);
    if(!plan||typeof plan!=='object')continue;
    const purpose=shown(plan.purpose)?plan.purpose:'';
    if(plan.ok===false){advice.push(this.row(o.name+' · 侦察简报',purpose||'前线侦察哨暂未传回可行路线'));continue;}
    const steps=Array.isArray(plan.steps)?plan.steps:[];
    advice.push(this.row(o.name+' · 侦察简报',[purpose,steps.length?'建议步骤 '+steps.length+' 项':'当前无需额外筹备'].filter(Boolean).join(' · ')));
    for(const step of steps){
     advice.push(this.row('· '+(shown(step.label)?step.label:'待定行动'),stepNote(step)));
     const quote=this.bridge.quoteObjectiveAction(o.id,step.key);
     if(quote.supported)campusActions.push(this.row(o.name+' · '+(shown(step.label)?step.label:'待定行动'),quote.ok?'动身前往据点执行；抵达后现场核对耗材。':quote.reason,this.button('动身执行',quote.room,quote.run,quote.reason,'抵达据点后现场交接物资并开工。',quote.prepare)));
    }
   }
   if(advice.length){
    html+='<div class="sectionlabel">无线电侦察简报</div>';
    html+='<p class="muted">电台值班员根据当前营地储备整理了以下侦察情报，仅供制定生存路线参考；如需立即在安全区内开展勤务，可在下方「营地即刻行动」直接动身前往对应据点。</p>';
    html+=advice.join('');
   }
   if(campusActions.length){
    html+='<div class="sectionlabel">营地即刻行动</div><p class="muted">指派角色步行前往已打通的校园据点执行搜刮、休整、特训或工事扩建。若途中局势或物价变动，请重新确认指令。</p>'+campusActions.join('');
   }
   const locked=objectives.filter(o=>!o.unlocked&&!o.claimed);
   if(locked.length){
    const nameOf=id=>(objectives.find(v=>v.id===id)||{}).name||id;
    html+='<div class="sectionlabel">后续阶段要务（未解锁）</div>';
    html+='<p class="muted">需要先稳固当前防线，才能向更深处的感染区推进。</p>';
    for(const o of locked)html+=this.row(o.name+' · 第'+o.chapter+'阶段 · 待解锁',(o.description||'')+' · 需先完成：'+((o.requires||[]).map(nameOf).join('、')||'无'));
   }
   const repair=g.getUnlocks().worldRepair;
   html+='<div class="sectionlabel">校园防线重建总进度</div>';
   if(repair&&Array.isArray(repair.requirements)){
    const flag=v=>v===true?'已达成':v===false?'筹备中':'未知';
    html+=this.row('防线重建状态','重建工程验收：'+flag(repair.completed)+' · 各项指标就绪：'+flag(repair.ready)+'；全部指标就绪后可在上方签收最终重建奖励。');
    for(const r of repair.requirements)html+=this.row((shown(r.name)?r.name:r.id)+' · '+counted(r.current)+'/'+counted(r.target),'防线工程关键指标');
   }else html+=this.row('防线重建指标','暂无侦测数据');
   const wState=this.getWorldState?this.getWorldState():null;
   if(wState?.pz){
    const sched=getNpcScheduleStatus(wState,'supply');
    const nq=wState.pz.npcQuest||{npcName:'林澈',step:1,scavengeCount:0,scavengeTarget:3,completed:false};
    const stepText=nq.completed?'已完成两步委托链（报酬已领）':nq.step===1?`步骤 1/2：搜刮物资箱 (${nq.scavengeCount}/${nq.scavengeTarget})`:'步骤 2/2：白天向林澈交付 1 份水/食物补给';
    const deliverReason=nq.completed?'委托已完成。':!sched.onDuty?'林澈夜间休息中（20:00–06:00）。':nq.step<2?'需先完成 3 次物资箱搜刮。':'';
    html+='<div class="sectionlabel">值班联络人日程与委托链</div>';
    const repMod=getFactionTradeModifiers(wState,'camp');
    const finalDeliverReason=deliverReason||(!repMod.serviceAvailable?repMod.reason:'');
    html+=this.row(`校园营地阵营声望：${repMod.rep}（${repMod.tier}）`,`交易价格倍率 ×${repMod.priceMult.toFixed(2)} · 服务状态：${repMod.serviceAvailable?'可用':'已拒绝（需修复声望）'}`);
    html+=this.row(`${nq.npcName} · ${sched.status}`,`${sched.scheduleText} · ${stepText}`,this.onDeliverNpcQuest?this.button(nq.completed?'已结清':'交付补给',null,()=>this.onDeliverNpcQuest(),finalDeliverReason):'');
   }
   html+='<div class="sectionlabel">幸存者联络人委托</div>';
   for(const q of QUESTS){
    const p=s.quests[q.id],room=ROOMS.find(r=>r.tasks.includes(q.id)).id,claim=p.accepted;
    const reason=p.claimed?'赏金已结清。':claim&&p.progress<q.target?'委托指标尚未完成。':'';
    const route=this.bridge.scheduleRouteQuote(q.id);
    html+=this.row(q.name+' · '+p.progress+'/'+q.target,q.description+' · 报酬 '+this.reward(q.reward),this.button(p.claimed?'已结清':claim?'交付领赏':'接下委托',room,game=>claim?game.claimQuest(q.id):game.acceptQuest(q.id),reason)+this.button('编入巡逻计划',null,game=>game.addTaskRoute(q.id),route.reason));
   }
   html+='<div class="sectionlabel">公告栏日/周悬赏（每日刷新）</div>';
   for(const q of g.getContracts()){
    const claim=q.accepted,reason=q.claimed?'赏金已结清。':claim&&!q.canClaim?'悬赏指标尚未达成。':'';
    html+=this.row(q.name+' · '+q.progress+'/'+q.target,'悬赏报酬 '+this.reward(q.reward)+' · 截止 '+new Date(q.expiresAt).toLocaleString('zh-CN'),this.button(q.claimed?'已结清':claim?'交付领赏':'揭下悬赏','shelter',game=>game._time>=q.expiresAt?{ok:false,message:'该期悬赏已过期，请重新揭榜。'}:claim?game.claimContract(q.id):game.acceptContract(q.id),reason));
   }
   for(const chapter of g.getStoryChoices()){
    if(!chapter.unlocked)continue;
    html+='<div class="sectionlabel">营地生存方针 · '+e(chapter.name)+'</div><p class="muted">'+e(chapter.summary)+'</p>';
    for(const b of chapter.branches)html+=this.row(b.name,b.description+' · 投入 '+this.cost(b.cost),this.button(chapter.selected===b.id?'执行中':'颁布方针','shelter',game=>game.resolveStoryChoice(b.id),chapter.selected===b.id?'当前正在执行该生存方针。':this.affordable(b.cost)?'':'所需军需物资不足。'));
   }
  }
  if(this.tab==='activities'){
   const a=s.activity||this.bridge.world.pausedRpgActivity?.activity;
   html+='<div class="sectionlabel">当前驻地勤务</div>'+this.row(a?this.bridge.activityText():'正在营地待命','手动移动或整理背包会中断当前勤务，关闭窗口不影响作业进度。',this.button(this.bridge.world.pausedRpgActivity?'恢复作业':'暂缓作业',null,()=>this.bridge.toggleActivityPause(),a?'':'当前没有执行中的勤务。')+this.button('结束勤务',null,()=>{this.bridge.interrupt();return{ok:true,message:'已停下手中勤务，原地待命。'};},a?'':'当前没有执行中的勤务。'));
   const timerIds=['scavenge','recover'];
   for(const room of ROOMS){
    for(const id of room.activities||[]){
     if(!timerIds.includes(id))continue;
     const def=ACTIVITIES.find(v=>v.id===id);if(!def||!servicePoint(room.id))continue;
     html+=this.row(def.name+' · '+serviceName(room.id,'据点暂未连通'),def.description,this.button('动身前往',room.id,game=>game.startActivity(id),s.activity?.id===id&&s.roomId===room.id?'正在此处作业。':''));
    }
   }
   html+='<div class="sectionlabel">生存与战术特训</div>';
   for(const k of SKILLS){
    const v=s.skills[k.id];
    for(const room of ROOMS){
     if(!room.activities?.includes('train')||!room.trainingSkills?.includes(k.id)||!servicePoint(room.id))continue;
     const training=s.activity?.id==='train'&&s.roomId===room.id&&s.trainingSkill===k.id;
     html+=this.row(k.name+' · Lv.'+v.level,'熟练度 '+v.xp+'/'+v.xpNext+' · 教官据点：'+serviceName(room.id,'据点未连通'),this.button('参加特训',room.id,game=>game.train(k.id),v.level>=30?'已练至炉火纯青。':training?'正在特训中。':''));
    }
   }
   html+='<p class="muted">安全区内可开展物资搜集、包扎休整与技能特训；如需实战猎杀感染者，请按 [V] 前往校外废墟或地下设施。</p>';
   html+='<div class="sectionlabel">作战流派专精</div>';
   for(const b of SPECIALIZATIONS){const q=g.getSpecializationQuote(b.id);html+=this.row(b.name,b.description+' · 转职耗材 '+this.cost(q.cost),this.button(s.specialization===b.id?'当前专精':'研习专精','clinic',game=>game.chooseSpecialization(b.id),q.ok?'':q.reason));}
   html+='<div class="sectionlabel">校园据点联络人</div>';
   for(const p of Object.values(SERVICE_POINTS)){
    const npc=serviceNpc(p.id,g),distance=Math.hypot(this.bridge.world.player.x-p.x,this.bridge.world.player.z-p.z);
    html+=this.row(p.name,'距离 '+Math.round(distance)+' 米 · '+(npc?'「'+npc.dialogue+'」':'联络人外出巡查，暂不在岗。'),this.button('上前交谈',p.id,game=>{const current=serviceNpc(p.id,game);return current?game.talk(current.name):{ok:false,message:'联络人暂不在岗。'};},npc?'':'联络人暂不在岗。'));
   }
   html+='<div class="sectionlabel">无人机与外勤小队派遣</div>';
   for(const d of DISPATCHES){const p=g.getDispatchStatus(d.id);html+=this.row(d.name,p.current?'预计返航还有 '+Math.ceil(p.current.remaining)+' 秒':d.description+' · 整备耗材 '+this.cost(d.cost),this.button('派出小队','workshop',game=>game.dispatch(d.id),p.current?'小队已在校外执行任务。':!p.unlocked?'需先修复一级应急电网并积累10点声望。':this.affordable(d.cost)?'':'整备物资不足。'));}
   if(s.schedule.steps.length)html+='<p class="muted">巡逻计划进度 '+s.schedule.index+'/'+s.schedule.steps.length+'；'+e(s.schedule.reason||s.schedule.status)+'。按 [Y] 随时调整路线。</p>';
  }
  if(this.tab==='workshop'){
   html+='<div class="sectionlabel">工作台制作配方</div>';
   for(const r of RECIPES){const q=g.getCraftQuote(r.id);html+=this.row(r.name,'所需材料：'+this.cost(q.cost),this.button('动手制作','workshop',game=>game.craft(r.id),q.ok?'':q.reason),r.yield.id);}
   html+='<div class="sectionlabel">校园防御与基础设施</div>';
   for(const f of FACILITIES){const q=g.getFacilityStatus(f.id);html+=this.row(f.name+' · Lv.'+q.level+'/'+f.maxLevel,f.description+' · 扩建耗材 '+this.cost(q.cost),this.button('加固扩建','workshop',game=>game.upgradeFacility(f.id),!q.unlocked?q.reason:this.affordable(q.cost)?'':'扩建材料不足。'));}
   html+='<div class="sectionlabel">随身武器与护甲整备</div>';
   for(const row of this.bridge.world.bag.filter(r=>r.coreGear)){
    const uid=row.coreGear.uid;let buttons='';
    for(const [action,name,method]of [['repair','敲打修复','repairGear'],['enhance','淬火强化','enhanceGear'],['reforge','重铸词条','reforgeGear'],['salvage','拆解零件','salvageGear']]){
     const q=g.getGearActionQuote(action,uid);buttons+=this.button(name,'workshop',game=>{const current=game.getGearActionQuote(action,uid);if(!current.ok)return{ok:false,message:current.reason};if(Object.entries(current.cost).some(([id,n])=>n>(q.cost[id]||0)))return{ok:false,message:'工坊耗材需求发生变化，请重新确认。'};return game[method](uid);},q.ok?'':q.reason,'耗材 '+this.cost(q.cost)+(q.returns&&Object.keys(q.returns).length?' · 拆出 '+this.cost(q.returns):''));
    }
    html+=this.row(this.bridge.itemName(row),this.bridge.itemDescription(row),buttons,row.type);
   }
   if(!s.gearBag.length)html+='<p class="muted">背包里还没有带词条的精良装备。按 [V] 前往校外废墟猎杀感染体或挑战体育场禁区即可缴获战利品。</p>';
   const research=g.getResearchStatus();
   if(research.unlocked){
    html+='<div class="sectionlabel">旧校所原型武装逆向工程</div>';
    for(const p of research.projects){const select=g.getResearchQuote('select',p.id),claim=g.getResearchQuote('claim',p.id);html+=this.row(p.name+'套装 · 研发进度 '+p.progress+'/'+p.required,'样品合成耗材：'+this.cost(claim.cost),this.button(research.target===p.id?'正在攻关':'立项攻关','workshop',game=>game.selectResearch(p.id),select.ok?'':select.reason)+this.button('打造原型件','workshop',game=>game.claimResearch(p.id),claim.ok?'':claim.reason));}
   }
  }
  if(this.tab==='trade'){
   const market=g.getMarketView();
   const canteen=servicePoint('canteen');html+='<div class="sectionlabel">'+(canteen?e(canteen.npc)+' · ':'')+e(market.rank.name)+'</div>'+this.row('互助信誉 '+market.trust+' · 摊位收货备用金 '+market.cash,'距离下一批物资到货还有 '+market.remaining+' 秒；行囊装不下时可先清理背包。');
   html+='<div class="sectionlabel">军需物资采购</div>';
   for(const o of market.offers){let buttons='';for(const qty of [1,5]){const q=g.getMarketQuote({direction:'buy',entries:[{key:'stack:'+o.id,qty}]});buttons+=this.button('购入×'+qty+(q.ok?' ('+q.total+'券)':''),'canteen',game=>game.buy(o.id,qty,{maxCost:q.total}),q.ok?'':q.reason);}html+=this.row(o.name,'摊位现存 '+o.stock+' 件 · 本批限购 '+o.remaining+' 件',buttons,o.id);}
   html+='<div class="sectionlabel">变卖多余战利品</div>';
   for(const row of market.sales){const qty=1,q=g.getMarketQuote({direction:'sell',entries:[{key:row.key,qty}]}),id=row.gear?.uid||row.itemId;html+=this.row(row.name+' ×'+row.qty,row.gear?'战利品装备 · '+row.state:row.equipped?'正穿戴在身，至少留一件防身':'随身余粮与杂物',this.button('出手×1'+(q.ok?' (+'+q.total+'券)':''),'canteen',game=>game.sellItem(id,qty,{minReturn:q.total}),q.ok?'':q.reason),row.itemId);}
   html+='<div class="sectionlabel">营地紧缺物资征集</div>';
   for(const o of market.orders)html+=this.row(o.name,'上交 '+this.cost(o.cost)+' → 换取配给券 '+o.credits+' / 信誉 +'+o.trust,this.button(o.done?'本轮已交齐':'上交物资','canteen',game=>game.deliverMarketOrder(o.id),o.quote.ok?'':o.quote.reason));
   const unlocked=g.getUnlocks().services.autoSupply;
   const supplyQuote=g.getMarketQuote({direction:'buy',entries:[{key:'stack:medkit',qty:2},{key:'stack:ration',qty:2}]});
   html+='<div class="sectionlabel">出征整备快捷包</div>'+this.row('打包急行军补给（2急救包 + 2口粮）','一键备齐野外科考与猎杀所需的救命口粮。',this.button('整备打包'+(supplyQuote.ok?' · '+supplyQuote.total+'券':''),'canteen',game=>{const quote=game.getMarketQuote({direction:'buy',entries:[{key:'stack:medkit',qty:2},{key:'stack:ration',qty:2}]});if(!quote.ok)return{ok:false,message:quote.reason};if(quote.total>supplyQuote.total)return{ok:false,message:'集市报价已变动，请重新确认。'};return game.buySupplies();},supplyQuote.ok?'':supplyQuote.reason));
   html+=this.row('战地无人机自动补给',s.expedition.autoSupply?'已开启：前线弹尽粮绝时自动从食堂调拨补给。':'已关闭。',this.button(s.expedition.autoSupply?'关闭支援':'开启支援','canteen',game=>game.configureExpedition({autoSupply:!s.expedition.autoSupply}),unlocked?'':'需修复一级应急电网并达到15点声望。'));
   html+='<div class="sectionlabel">战利品拾取偏好</div>';
   for(const q of QUALITIES)html+=this.row(q.name+'及以下品质',s.loot.filter.minQuality===q.id?'当前策略：'+({keep:'收入行囊',salvage:'就地拆成废铁',sell:'回城直接变卖'})[s.loot.filter.action]:'仅对新缴获的战利品生效，不会误删背包旧物。',['keep','salvage','sell'].map(action=>this.button(({keep:'收入行囊',salvage:'就地拆解',sell:'直接变卖'})[action],null,game=>game.setLootFilter({minQuality:q.id,action}),s.loot.filter.minQuality===q.id&&s.loot.filter.action===action?'当前策略':'' )).join(''));
  }
  if(this.tab==='community'){
   const community=g.getCommunityStatus();
   html+='<div class="sectionlabel">走散师生与幸存者搜救</div>'+this.row('已接回营地 '+community.people+' 名幸存者',community.unlocked?'搜救小队将按预定路线护送幸存者返校，离线期间也会持续行进。':'全面修复校园防线后即可向周边街区派出搜救队。');
   if(community.active){
    const group=community.groups.find(v=>v.id===community.active.id),route=community.routes.find(v=>v.id===community.active.route);
    html+=this.row('正在护送 · '+group.name,route.name+' · 预计还有 '+community.active.remaining+' 秒抵达南门。');
   }
   for(const group of community.groups){
    html+='<div class="sectionlabel">'+e(group.name)+' · '+group.people+' 人 · '+(group.settled?'已安顿':'流落校外')+'</div>';
    html+=this.row(group.description,group.service,group.settled?this.button('寒暄叙旧',group.room,game=>game.talk(group.npc)):'');
    if(!group.settled)for(const route of community.routes){const quote=g.getRescueQuote(group.id,route.id);html+=this.row(route.name+'（耗时 '+Math.round(route.duration/60)+' 分钟）','随队护航物资：'+this.cost(quote.cost),this.button('派出搜救队','shelter',game=>game.startRescue(group.id,route.id),quote.ok?'':quote.reason));}
   }
   const medics=community.groups.find(v=>v.id==='medics'),machinists=community.groups.find(v=>v.id==='machinists');
   html+='<div class="sectionlabel">营地伙伴后勤支援</div>';
   html+=this.row('战地应急制药 · '+(community.autoMedicine?'值班中':'未启用'),'重伤且急救包耗尽时，医护组会用3份废料和1份口粮现场调配急救药（自动为你留出最后一份保命口粮）。',this.button(community.autoMedicine?'停用支援':'请求支援',medics.room,game=>game.setAutoMedicine(!community.autoMedicine),medics.settled?'':'需先迎回医疗互助组。'));
   html+=this.row('战地装备抢修 · '+(community.autoMaintenance?'值班中':'未启用'),'随身备用维修包：'+(s.inventory.repairkit||0)+' 个；武器护甲濒临损坏（耐久≤20）时自动消耗维修包抢修。',this.button(community.autoMaintenance?'停用支援':'请求支援',machinists.room,game=>game.setAutoMaintenance(!community.autoMaintenance),machinists.settled?'':'需先迎回工程抢修组。'));
   if(s.supply.blockedReason)html+='<p class="warning">'+e(s.supply.blockedReason)+'</p>';
  }
  if(this.tab==='records'){
   const report=g.getOfflineReport();html+='<div class="sectionlabel">驻地值班与巡逻简报</div>';
   if(report){
    const gains=report.gains&&typeof report.gains==='object'?report.gains:{};
    const value=v=>typeof v==='number'&&Number.isFinite(v)?v:null;
    const shown=(v,unit='')=>{const n=value(v);return n==null?'无记录':n+unit;};
    const change=v=>{const n=value(v);return n==null?'无记录':(n>0?'+':'')+n;};
    const named=(list,id)=>(list.find(v=>v.id===id)||{}).name||id;
    const itemName=id=>Object.hasOwn(ITEMS,id)?ITEMS[id].name:id;
    const itemRows=(source,prefix)=>{const entries=source&&typeof source==='object'&&!Array.isArray(source)?Object.entries(source):null;if(!entries)return this.row(prefix,'无记录');if(!entries.length)return this.row(prefix,'本轮无变动');return entries.map(([id,n])=>this.row(prefix+' · '+itemName(id),change(n))).join('');};
    const reason=(label,text)=>typeof text==='string'&&text.trim()?this.row(label,text):'';
    const counters=[['scheduleSteps','完成计划步骤'],['scavenges','搜刮物资轮次'],['kills','击退感染者'],['trained','特训演练次数'],['crafted','工坊制造件数'],['dungeons','禁区突围次数'],['elites','猎杀变异精英'],['bosses','斩首区域首领'],['rareGear','缴获稀有武装'],['facilityUpgrades','加固防御工事'],['objectives','达成防线要务'],['dispatches','外勤小队凯旋'],['deaths','遇险紧急撤离'],['salvaged','拆解废旧装备'],['prototypeDrops','回收原型图纸']];
    html+='<p class="muted">记录你离开视线期间，角色在校园与废墟按计划自主求生的收支明细。</p>';
    const seconds=value(report.seconds);
    html+=this.row('自主求生时长 '+(seconds==null?'无记录':Math.round(seconds)+' 秒')+'（单次最长 8 小时）',typeof report.summary==='string'?report.summary:'');
    html+=this.row('经历巡逻周期 '+shown(report.cycles)+' 轮 · 交火 '+shown(report.actions?.combat)+' 次 · 避险撤回 '+shown(report.actions?.recovery)+' 次 · 喘息进食 '+shown(report.actions?.rest)+' 次','');
    const efficiency=value(report.efficiency);
    html+=this.row('夜间行动效率 '+(efficiency==null?'无记录':Math.round(efficiency*100)+'%')+' · 沿途消耗补给 '+shown(report.supplySpent,' 配给券'),'');
    html+=this.row('归队时身体状况：'+(report.safeRecovery===true?'伤重正在校医院静养':report.safeRecovery===false?'体征平稳，随时可出击':'无记录'),'');
    html+=reason('避险撤离原因',report.fallbackReason);
    html+=reason('补给中断警告',report.supplyBlockedReason);
    html+=reason('现场情况备注',report.reason);
    html+='<div class="sectionlabel">实力与声望收获</div>';
    html+=this.row('配给券净结余 '+change(gains.credits),'已扣除沿途自动采购急救包与口粮的开销。');
    html+=this.row('生存等级提升 '+change(gains.levels));
    html+=this.row('新增战利品武装 '+change(gains.gear));
    html+=this.row('营地声望增长 '+change(gains.reputation));
    html+='<div class="sectionlabel">行动战果统计</div>';
    const missing=[];
    for(const [id,label]of counters){const n=value(gains[id]);if(n==null)missing.push(label);else html+=this.row(label,change(n));}
    html+='<div class="sectionlabel">物资入库明细</div>';
    html+=itemRows(gains.items,'战利品总计');
    html+=itemRows(gains.carriedItems,'装入随身背包');
    html+=itemRows(gains.depotItems,'转运后勤仓库');
    html+='<p class="muted">随身背包装满后，多出的物资已由后勤组代为收进「后勤寄存仓」，可随时在食堂或储物箱旁取用。</p>';
    if(gains.uncollectedItems&&Object.keys(gains.uncollectedItems).length){
     html+='<div class="sectionlabel">遗落物资</div>';
     html+=itemRows(gains.uncollectedItems,'因仓库爆满遗落');
    }
    html+='<div class="sectionlabel">伙伴安顿与科研进展</div>';
    if(Array.isArray(gains.residents)&&gains.residents.length){for(const id of gains.residents)html+=this.row('平安接回 · '+named(COMMUNITY_GROUPS,id),'已入驻对应校园据点');}
    const research=gains.research&&typeof gains.research==='object'&&!Array.isArray(gains.research)?Object.entries(gains.research):null;
    if(research&&research.length){for(const [id,n]of research)html+=this.row('逆向工程进展 · '+named(PROTOTYPE_SETS,id),change(n));}
   }else html+='<p class="muted">暂无离线求生简报。当你安排好驻地勤务或巡逻路线后离开页面，角色会继续在末日校园中自主求生。</p>';
   const dungeon=g.getDungeonReport();
   if(dungeon)html+='<div class="sectionlabel">最近一次运动场突围记录</div>'+this.row(({won:'成功突围',defeat:'力战重伤',retreat:'战术撤离'})[dungeon.outcome],Math.round(dungeon.seconds)+' 秒 · 击毙 '+dungeon.kills+' · 配给券 +'+dungeon.credits+' · 医疗抢救费 '+dungeon.rescueFee+' · 装备磨损 '+dungeon.wear);
   if(s.pendingDungeon)html+='<p class="warning">运动场隔离区突围仍在进行中！可按 [V] 切换到「隔离禁区」继续战斗或安排撤离。</p>';
   const collection=g.getCollection();html+='<div class="sectionlabel">幸存者里程碑</div>';
   for(const a of collection.achievements)html+=this.row(a.name+' · '+a.progress+'/'+a.target,'营地声望 +'+a.reward,this.button(a.claimed?'已铭记':'领取嘉奖',null,game=>game.claimAchievement(a.id),a.canClaim?'':a.claimed?'嘉奖已领取。':'里程碑尚未达成。'));
   const enemyKills=v=>typeof v==='number'&&Number.isFinite(v)?String(v):'未遭遇';
   const enemies=Array.isArray(collection.enemies)?collection.enemies:[];
   html+='<div class="sectionlabel">变异感染体生态图鉴</div>';
   if(!enemies.length)html+='<p class="muted">尚未在野外与感染体正面交锋。</p>';
   else for(const enemy of enemies)html+=this.row(enemy.name,'战区代号 '+enemy.id+' · 累计击毙 '+enemyKills(enemy.kills));
   const gearCollection=Array.isArray(collection.gear)?collection.gear:[];
   html+='<div class="sectionlabel">废土武装图鉴</div>';
   if(!gearCollection.length)html+='<p class="muted">尚未收录任何武装图鉴。</p>';
   else for(const entry of gearCollection)html+=this.row(entry.name,'型号 '+entry.id+' · '+(entry.discovered===true?'已收录图鉴':'尚未寻获'));
   html+='<div class="sectionlabel">近期电台与行动手记</div>';
   for(const entry of [...s.logs].reverse().slice(0,25))html+='<div class="logentry"><time>'+e(new Date(entry.time).toLocaleTimeString('zh-CN',{hour12:false}))+'</time>'+e(entry.text)+'</div>';
  }
  this.element.innerHTML='<div class="tabs">'+tabs.map(([id,name])=>'<button data-rpg-tab="'+id+'" class="'+(id===this.tab?'active':'')+'">'+e(name)+'</button>').join('')+'</div><div class="sheet"><div class="weightline"><span>'+e(s.name)+' · 生存等级 Lv.'+s.level+'</span><b>配给券 '+s.credits+' / 营地声望 '+s.reputation+'</b></div>'+(this.bridge.inventoryReason()?'<p class="warning">'+e(this.bridge.inventoryReason())+'</p>':'')+html+'</div>';
  this.element.querySelector('.sheet').scrollTop=previous;
 }
 tick(dt){this.elapsed+=dt;if(this.elapsed<1)return;this.elapsed=0;const window=this.element.closest('.win');if(!window.classList.contains('hidden')&&!window.classList.contains('minimized'))this.render();}
}
