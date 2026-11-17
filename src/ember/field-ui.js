import {ZONES} from '../expansion-maps.js';
import {EXPEDITION_MODES} from '../rpg-systems.js';
import {ITEMS} from '../mud-data.js';
import {mapEventReward} from '../rpg-map-events.js';

// Archive window/list controls; all live actions return through the field module.
export class CampusFieldUI {
 constructor(field,{element,esc,changed,move,dungeon,confirm,request,investigate,icon}){
  Object.assign(this,{field,element,esc,changed,move,dungeon,confirm,request,investigate,icon});this.config={...field.game.state.expedition};this.tab=field.isDungeon||field.game.state.pendingDungeon?'dungeon':field.active?'scene':'prepare';this.actions=[];this.elapsed=0;
  element.addEventListener('click',e=>{
   const tab=e.target.closest('[data-field-tab]');if(tab){const ended=tab.dataset.fieldTab!=='investigate'&&this.field.stories.endReading();this.tab=tab.dataset.fieldTab;if(ended)this.changed();else this.render();return;}
   const b=e.target.closest('[data-field-action]');if(!b||b.disabled)return;
   const run=this.actions[Number(b.dataset.fieldAction)];if(run)this.changed(run());
  });
  element.addEventListener('change',e=>{
   const key=e.target.dataset.fieldOption;if(!key)return;
   this.config[key]=e.target.type==='checkbox'?e.target.checked:['depth','retreatHp'].includes(key)?Number(e.target.value):e.target.value;this.render();
  });
 }
 button(name,run,reason=''){
  const id=this.actions.push(run)-1;return '<button data-field-action="'+id+'" '+(reason?'disabled title="'+this.esc(reason)+'"':'')+'>'+this.esc(name)+'</button>';
 }
 row(name,note,buttons=''){return '<div class="statrow"><div class="grow"><div>'+this.esc(name)+'</div><small>'+this.esc(note)+'</small></div>'+buttons+'</div>';}
 render(){
  const scroll=this.element.querySelector('.sheet')?.scrollTop||0,f=this.field,g=f.game,s=g.state,e=this.esc;this.actions=[];let html='';if(f.isDungeon)this.tab='dungeon';
  if(this.tab==='dungeon'){
   const view=this.dungeon.view(),report=g.getDungeonReport(),quote=g.getDungeonEntryQuote();
   html+='<div class="sectionlabel">回声副本 · 运动场集结</div><p class="muted">包内完整校园模型；新局从实际运动场出发，旧局保留原检查点。副本不会在后台或离线推进。</p>';
   if(view.pending){
    html+=this.row('当前待结算局',view.seconds===null?'尚无局内快照；可恢复已准备的局，不会再次扣票。':Math.floor(view.seconds)+' / 300 秒 · '+view.kills+' 击杀 · 状态 '+view.phase);
    if(view.reason)html+='<p class="warning">'+e(view.reason)+'</p>';
    if(f.isDungeon){
     const sim=f.simulation,c=sim.state,ended=!!view.result||['won','dead'].includes(c.phase);
     html+=this.row('本局生命 '+Math.ceil(c.hp)+' / '+c.maxHp,'战斗耐力 '+Math.round(c.stamina)+'% · 饱食 '+Math.round(c.hunger)+'% · 本局材料 '+c.resources+' · 局内Lv.'+c.level);
     html+='<div class="bar"><i style="width:'+Math.min(100,c.time/300*100)+'%"></i></div><div class="toolbar" style="flex-wrap:wrap">';
     if(c.phase==='ready')html+=this.button('开始挑战 [Enter]',()=>f.action('start'),this.dungeon.error);
     if(['playing','paused'].includes(c.phase))html+=this.button(c.phase==='paused'?'继续 [P]':'暂停 [P]',()=>f.action('pause'),this.dungeon.error|| (ended?'本局已结束。':''));
     if(['playing','upgrade'].includes(c.phase))html+=this.button(c.auto?'关闭挂机 [G]':'开启挂机 [G]',()=>f.action('auto'),this.dungeon.error||(ended?'本局已结束。':''));
     if(this.dungeon.error)html+=this.button('重试保存',()=>f.action('retry'));
     html+='</div>';
     if(this.dungeon.error)html+='<p class="warning">'+e(this.dungeon.error)+' 已停止物理推进，请先重试保存。</p>';
     if(c.phase==='upgrade'){
      html+='<div class="sectionlabel">本局潜能 · 选择后继续</div>';
      c.upgrades.forEach((u,i)=>{html+=this.row(u.name+' · '+u.rank+'阶',u.description,this.button('选择 ['+(i+1)+']',()=>f.action('upgrade',u.id),this.dungeon.error));});
      if(c.auto)html+='<p class="muted">原挂机规则：停留7秒后自动选择，升级期间挑战计时暂停。</p>';
     }
     if(c.phase==='playing')html+='<div class="toolbar" style="flex-wrap:wrap">'+[['dash','闪避 [空格]'],['trap','陷阱 [Z]'],['heal','5材料包扎 [H]'],['interact','搜刮 [R]'],['smash','拆除 [F]']].map(([id,name])=>this.button(name,()=>f.action(id))).join('')+'</div>';
     html+='<p class="muted">局内材料与潜能仅用于本次挑战，不搬入角色背包；通关收益、首通/周奖励及损耗在返校时一次结算。后台与刷新后保持暂停，不重开、不补时。</p>';
    }else html+=this.button('恢复检查点（不再扣票）',()=>f.openDungeon(),view.reason||(view.result?'已有结束凭证，请先结算。':f.active?'请先从野外返校。':''));
    html+='<p class="muted">旧角色、旧RUN与RESULT只读；新校园在独立凭证区保存。结束结果优先，撤离/重伤沿用原救援和耐久规则。</p>';
    html+=this.button(view.result?'结算并返校':'撤离并结算',()=>{this.confirm('处理待结算副本','这将结束当前局；没有通关记录时不发放通关奖励。原角色和原副本记录不变。是否继续？',()=>this.changed(this.dungeon.leave()));},view.reason||'');
   }else html+=this.row('新挑战 · 消耗门禁卡1张','先实际抵达运动场服务点，再检查并持久化扣票；保存失败不会开启免费局。',this.button('前往并准备',()=>{this.request('stadium',()=>f.prepareDungeon(),'回声副本入场');},f.active?'请先安全返校。':quote.ok?'':quote.reason));
   html+=this.row('原准入规则','门禁卡1张；至少40%生命且不在重伤恢复；充能120秒；本局上限300秒。'+(quote.ok?'':quote.reason||''));
   if(report)html+='<div class="sectionlabel">最近结算（已入账，无需再次领取）</div>'+this.row(({won:'通关',defeat:'重伤',retreat:'撤离'})[report.outcome],Math.floor(report.seconds)+' 秒 · '+report.kills+' 击杀 · 配给 +'+report.credits+' · 救援费 '+report.rescueFee+' · 装备损耗 '+report.wear)+this.row('通关记录',[report.first?'首通奖励已记录。':'',report.weekly?'本局周奖励已记录。':''].filter(Boolean).join(' ')||'普通结算；首通和周奖励由原角色记录去重。');
  }else if(this.tab==='investigate'){
   if(!f.active||f.isDungeon)html='<p class="muted">地图调查只在对应野外区域进行；请先进入废墟或地下设施。</p>';
   else{
    const view=f.stories.view(),c=f.simulation.state;
    if(view.reading&&view.event){
     const event=view.event,binding=view.state.ticket;
     html+='<div class="statrow">'+this.icon('book')+'<div class="grow"><b>'+e(event.name)+'</b><small>'+e(event.npc)+' · 通讯</small></div></div><p>'+e(event.text)+'</p>';
     html+=this.row('阅读期间战斗暂停',view.state.resume?'关闭、最小化或切走调查页后恢复战斗；调查已中断挂机，需G重新开启。':'你已手动暂停；结束调查后仍需P继续。',this.button('结束阅读',()=>{f.stories.endReading();return{ok:true,message:'已结束调查阅读。'};}));
     for(const option of event.options){
      const quote=f.stories.quote(event.id,option.id,binding),reward=mapEventReward(option,!event.discovered),cost=Object.entries(option.cost).map(([id,n])=>(id==='credits'?'配给':ITEMS[id]?.name||id)+' '+n).join(' · ')||'无费用';
      html+=this.row(option.name,option.description+' · 投入 '+cost+(reward.reputation?' · 首次调查声望 +'+reward.reputation:''),this.button('执行方案',()=>f.stories.choose(event.id,option.id,binding),quote.ok?'':quote.message||quote.reason));
     }
    }else if(view.state&&view.event){
     const moving=view.state.stage==='approach';
     html+=this.row((moving?'正在前往 · ':'调查已暂停 · ')+view.event.name,view.state.reason||'沿真实路线移动；抵达并取得视线后打开选项。',this.button('继续前往',()=>this.investigate(view.event.id),moving?'已经在前往。':c.phase==='paused'?'先按P恢复，再继续前往。':view.event.resolved?'此调查点仍在冷却。':''));
    }
    html+='<div class="sectionlabel">现场调查点（每点24小时冷却）</div>';
    for(const event of view.events){
     const d=Math.hypot(event.x-c.player.x,event.z-c.player.z),remaining=Math.max(0,Math.ceil((event.availableAt-g._time)/1000)),selected=event.options.find(o=>o.id===event.selected);
     html+=this.row(event.name,event.resolved?'冷却 '+remaining+' 秒 · 已选 '+(selected?.name||'已完成'):d.toFixed(1)+' m · '+event.npc,this.button(event.resolved?'已调查':'前往调查',()=>this.investigate(event.id),event.resolved?'24小时后可再次调查。':''));
    }
    html+='<p class="muted">方案提交时重验区域、会话、位置、视线、冷却及费用。刷新/后台会暂停路线并安全返回入场点，必须重新抵达；不会远程发奖。</p>';
   }
  }else if(this.tab==='prepare'){
   const p=g.getExpeditionPreview(this.config.zone,this.config.depth,this.config.mode),locked=f.bridge.inventoryReason(),reason=locked||p.requirements.join('；');
   const select=(id,options)=>'<select aria-label="'+({zone:'远征区域',mode:'远征模式',depth:'远征深度',retreatHp:'撤退生命线'})[id]+'" data-field-option="'+id+'" '+(id==='zone'&&f.active?'disabled':'')+'>'+options.map(([value,name])=>'<option value="'+value+'" '+(String(this.config[id])===String(value)?'selected':'')+'>'+e(name)+'</option>').join('')+'</select>';
   html+='<div class="sectionlabel">出发配置</div><div class="toolbar" style="flex-wrap:wrap">'+select('zone',ZONES.filter(z=>z.kind==='field').map(z=>[z.id,z.name]))+select('mode',EXPEDITION_MODES.map(m=>[m.id,m.name]))+select('depth',[1,2,3,4,5].map(n=>[n,'深度 '+n]))+select('retreatHp',[...new Set([.15,.2,.3,.4,.5,.6,.7,.8,this.config.retreatHp])].sort((a,b)=>a-b).map(n=>[n,'生命 '+Math.round(n*100)+'% 撤退']))+'</div>';
   html+=this.row('策略估算 · '+p.name,'离线单轮 '+Math.round(p.duration)+' 秒 · 伤害 '+p.damageRange.join('–')+' · 风险 '+p.risk+'；在线现场战斗不按此估算直接发奖。');
   html+=this.row('离线效率 '+Math.round(p.offlineEfficiency*100)+'%','最多8小时；低生命按原规则避险，恢复时回到入场点，不重放后台物理战斗。');
   html+='<label class="statrow"><span>自动急救</span><input type="checkbox" data-field-option="autoHeal" '+(this.config.autoHeal?'checked':'')+'></label><label class="statrow"><span>自动补给（实际扣配给，受限购与负重限制）</span><input type="checkbox" data-field-option="autoSupply" '+(this.config.autoSupply?'checked':'')+'></label>';
   html+='<div class="toolbar" style="flex-wrap:wrap">'+this.button('保存策略',()=>f.bridge.perform(null,game=>game.configureExpedition({...this.config,zone:f.active?f.zone:this.config.zone})),reason)+this.button('前往远征',()=>{
    if(f.active)return{ok:false,message:'请先撤回校园再切换区域。'};
    const configured=f.bridge.perform(null,game=>game.configureExpedition(this.config));if(!configured.ok)return configured;
    const answer=f.enter(this.config.zone);if(answer.ok)this.tab='scene';return answer;
   },reason||(f.active?'请先安全撤回校园。':''))+'</div>';
   if(reason)html+='<p class="warning">'+e(reason)+'</p>';
   html+='<div class="sectionlabel">区域机制</div>'+this.row('校外撤离废墟','噪声招来追击，辐射区域持续污染；修复净化终端和撤离信标后出现首领。')+this.row('地下回声设施','电网预警后通电，需关闭东西控制台；拆除维护封板可开路取材。');
   if(s.pendingDungeon)html+='<p class="warning">原副本仍待结算，门票消耗保留。请在本窗口“副本”页恢复检查点或按原进度撤离/结算；不会再次扣票。</p>';
  }else if(!f.active)html='<p class="muted">当前在安全校园，请在出发页配置并进入远征。</p>';
  else{
   const sim=f.simulation,c=sim.state,field=c.field,paused=c.phase==='paused';
   html+='<div class="sectionlabel">'+e(ZONES.find(z=>z.id===f.zone).name)+'</div>';
   const plan=g.state.schedule,planStep=plan.steps[plan.index];
   if(plan.status!=='idle'&&planStep&&planStep.kind==='patrol'&&planStep.arg===f.zone){
    const units=Math.min(planStep.count,plan.current?.units||0);
    html+=this.row('Y排程 · 野外击杀 '+units+' / '+planStep.count,plan.status==='running'?'现场实际击杀计数；手动移动、暂停或撤退会暂停排程。':plan.reason||'排程已暂停，进度保留。');
   }
   html+=this.row('生命 '+Math.ceil(s.hp)+' / '+s.maxHp,'战斗耐力 '+Math.round(c.stamina)+'% · 行动体力 '+Math.round(s.energy)+' / '+s.maxEnergy+' · 饱食 '+Math.round(c.hunger)+'%');
   html+=this.row('本段 '+c.kills+' 击杀 · '+Math.floor(c.time)+' 秒','噪声 '+Math.round(field.noise)+' · 污染 '+Math.round(field.contamination)+' · 废料 '+(s.inventory.scrap||0));
   html+='<div class="toolbar" style="flex-wrap:wrap">'+this.button(paused?'继续 [P]':'暂停 [P]',()=>f.action('pause'))+this.button(c.auto?'关闭挂机 [G]':'开启挂机 [G]',()=>f.action('auto'),paused?'请先继续。':'')+this.button('撤往入场点',()=>f.action('retreat'),paused?'请先继续。':'')+'</div>';
   const controls=[['dash','闪避 [空格]'],['trap','陷阱 [Z]'],['turret','炮台 [X]'],['heal','急救包 [H]'],['interact','交互 [R]'],['smash','拆除 [F]']];
   html+='<div class="toolbar" style="flex-wrap:wrap">'+controls.map(([id,name])=>this.button(name,()=>f.action(id),paused?'请先继续。':id==='turret'&&sim.stats.focus!=='engineering'?'需要战地工程专精。':'')).join('')+'</div>';
   html+=this.row('动作成本','闪避 '+Math.round(sim.stats.dashCost)+' 耐力；陷阱 '+sim.stats.trapCost+' 废料；拆除10耐力；炮台 '+(sim.stats.turretCost??7)+' 废料。提交时重验冷却、距离和资源。');
   if(field.retreating)html+='<p class="warning">正在撤往入场点。抵达撤离圈后才返校；手动移动可接管，低生命仍会再次触发撤退线。</p>';
   if(field.electricWarning||field.electricActive)html+='<p class="warning">'+(field.electricActive?'电网已通电，请离开亮起的导线！':'电网即将通电，请避开黄色预警区域。')+'</p>';
   html+='<div class="sectionlabel">现场设施</div>';
   for(const t of f.data.mechanics.terminals||[]){const d=Math.hypot(t.x-c.player.x,t.z-c.player.z),done=field.objectives[t.id];html+=this.row(t.name+(done?' · 已修复':''),d.toFixed(1)+' m · '+Math.max(0,t.cost-(sim.stats.focus==='engineering'?1:0))+' 废料',this.button('前往',()=>this.move(t),paused?'请先继续。':'')+this.button('交互',()=>f.action('interact',t.id),done?'已修复。':paused?'请先继续。':d>4.5?'请先抵达4.5米内。':''));}
   html+=this.row(field.boss.name,({locked:'完成全部现场设施后出现',ready:'首领即将出现',alive:'生命 '+Math.ceil(field.boss.hp)+' / '+field.boss.maxHp,defeated:'已击败；本区域目标与奖励不重复领取'})[field.boss.status]||field.boss.status);
   html+='<div class="sectionlabel">补给与开路</div>';
   for(const site of sim.lootSites){const available=site.availableAt<=c.time,blocked=site.requiresDestroyed&&!sim.destructibles.some(p=>p.id===site.requiresDestroyed&&p.destroyed),d=Math.hypot(site.x-c.player.x,site.z-c.player.z);html+=this.row(site.name,blocked?'先拆除对应封板。':available?d.toFixed(1)+' m':'刷新剩余 '+Math.ceil(site.availableAt-c.time)+' 秒',this.button('前往',()=>this.move(site),paused?'请先继续。':'')+this.button('搜刮',()=>f.action('interact',site.id),paused?'请先继续。':blocked?'通道尚未打通。':!available?'等待刷新。':d>5.5?'请先靠近。':''));}
   html+='<p class="muted">WASD接管移动，Q/E仍旋转镜头。攻击自动锁定。窗口打开不暂停战斗；P暂停。调查点见“调查”页或场景书本标记，R可打开附近调查。Y排程会在此现场按实际击杀推进；手动移动、暂停、撤退或后台会暂停排程。</p>';
  }
  this.element.innerHTML='<div class="tabs">'+[['prepare','出发'],['scene','现场'],['investigate','调查'],['dungeon','副本']].map(([id,name])=>'<button data-field-tab="'+id+'" class="'+(this.tab===id?'active':'')+'">'+name+'</button>').join('')+'</div><div class="sheet">'+html+'</div>';
  this.element.querySelector('.sheet').scrollTop=scroll;
 }
 tick(dt){this.elapsed+=dt;if(this.elapsed<.5)return;this.elapsed=0;if(this.element.contains(document.activeElement)&&document.activeElement.matches('input,select'))return;const win=this.element.closest('.win');if(!win.classList.contains('hidden')&&!win.classList.contains('minimized'))this.render();}
}
