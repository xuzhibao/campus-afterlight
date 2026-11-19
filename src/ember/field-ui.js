import {ZONES} from '../expansion-maps.js';
import {EXPEDITION_MODES} from '../rpg-systems.js';
import {ITEMS} from '../mud-data.js';
import {mapEventReward} from '../rpg-map-events.js';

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
   html+='<div class="sectionlabel">运动场隔离禁区 · 尸潮突围战</div><p class="muted">刷开运动场地下隔离门，在不断涌来的感染潮中坚守 300 秒等待救援信号，或随时强行突围撤回地面。</p>';
   if(view.pending){
    html+=this.row('进行中的禁区突围',view.seconds===null?'闸门已解锁就绪，随时可切入战场（无需重复消耗门禁卡）。':'已坚守 '+Math.floor(view.seconds)+' / 300 秒 · 击毙 '+view.kills+' · 态势 '+view.phase);
    if(view.reason)html+='<p class="warning">'+e(view.reason)+'</p>';
    if(f.isDungeon){
     const sim=f.simulation,c=sim.state,ended=!!view.result||['won','dead'].includes(c.phase);
     html+=this.row('体征生命 '+Math.ceil(c.hp)+' / '+c.maxHp,'近战耐力 '+Math.round(c.stamina)+'% · 饱食度 '+Math.round(c.hunger)+'% · 现场应急废料 '+c.resources+' · 战地潜能 Lv.'+c.level);
     html+='<div class="bar"><i style="width:'+Math.min(100,c.time/300*100)+'%"></i></div><div class="toolbar" style="flex-wrap:wrap">';
     if(c.phase==='ready')html+=this.button('迎战尸潮 [Enter]',()=>f.action('start'),this.dungeon.error);
     if(['playing','paused'].includes(c.phase))html+=this.button(c.phase==='paused'?'继续交战 [P]':'战术喘息 [P]',()=>f.action('pause'),this.dungeon.error||(ended?'突围已结束。':''));
     if(['playing','upgrade'].includes(c.phase))html+=this.button(c.auto?'改用手动操控 [G]':'开启自主迎敌 [G]',()=>f.action('auto'),this.dungeon.error||(ended?'突围已结束。':''));
     if(this.dungeon.error)html+=this.button('重试记录战况',()=>f.action('retry'));
     html+='</div>';
     if(this.dungeon.error)html+='<p class="warning">'+e(this.dungeon.error)+' 战场已自动冻结，请先重试记录战况。</p>';
     if(c.phase==='upgrade'){
      html+='<div class="sectionlabel">肾上腺素潜能觉醒 · 三选一</div>';
      c.upgrades.forEach((u,i)=>{html+=this.row(u.name+' · '+u.rank+'阶',u.description,this.button('激发潜能 ['+(i+1)+']',()=>f.action('upgrade',u.id),this.dungeon.error));});
      if(c.auto)html+='<p class="muted">自主迎敌模式下，停留 7 秒后将自动激发一项潜能。</p>';
     }
     if(c.phase==='playing')html+='<div class="toolbar" style="flex-wrap:wrap">'+[['dash','战术翻滚 [空格]'],['trap','架设诱捕夹 [Z]'],['heal','撕布包扎 (5废料) [H]'],['interact','撬箱搜刮 [R]'],['smash','破拆路障 [F]']].map(([id,name])=>this.button(name,()=>f.action(id))).join('')+'</div>';
     html+='<p class="muted">禁区内临时拆出的废料与激发潜能仅限本场突围使用；成功坚守 300 秒后将在返回地面时统一清点战利品。</p>';
    }else html+=this.button('重返突围现场',()=>f.openDungeon(),view.reason||(view.result?'战斗已落幕，请先清点撤离。':f.active?'请先从校外废墟撤回校园。':''));
    html+=this.button(view.result?'清点战果并返校':'强行突围撤离',()=>{this.confirm('撤离运动场隔离禁区','现在撤离将立即结束本场突围；若未坚守满 300 秒则无法拿到全额通关悬赏。是否确认撤回地面？',()=>this.changed(this.dungeon.leave()));},view.reason||'');
   }else html+=this.row('发起新突围 · 需消耗「回声门禁卡」1张','动身前往运动场地下入口，刷卡开启隔离闸门。',this.button('前往运动场集结',()=>{this.request('stadium',()=>f.prepareDungeon(),'开启隔离禁区');},f.active?'请先撤回校园安全区。':quote.ok?'':quote.reason));
   html+=this.row('禁区准入守则','需携带门禁卡 1 张、保持至少 40% 生命值且未处于重伤静养状态；闸门冷却 120 秒，单场坚守 300 秒。'+(quote.ok?'':quote.reason||''));
   if(report)html+='<div class="sectionlabel">上一次禁区突围战报</div>'+this.row(({won:'坚守成功',defeat:'力战重伤',retreat:'中途撤离'})[report.outcome],'坚守 '+Math.floor(report.seconds)+' 秒 · 击毙 '+report.kills+' · 配给券 +'+report.credits+' · 医疗抢救费 '+report.rescueFee+' · 装备磨损 '+report.wear)+this.row('战果评定',[report.first?'达成首次突围壮举！':'',report.weekly?'已领取本周禁区悬赏！':''].filter(Boolean).join(' ')||'常规突围行动。');
  }else if(this.tab==='investigate'){
   if(!f.active||f.isDungeon)html='<p class="muted">只有深入「校外撤离废墟」或「地下回声设施」时，才能在现场勘查异常线索。</p>';
   else{
    const view=f.stories.view(),c=f.simulation.state;
    if(view.reading&&view.event){
     const event=view.event,binding=view.state.ticket;
     html+='<div class="statrow">'+this.icon('book')+'<div class="grow"><b>'+e(event.name)+'</b><small>无线电连线：'+e(event.npc)+'</small></div></div><p>'+e(event.text)+'</p>';
     html+=this.row('现场勘查中（周围时间已冻结）',view.state.resume?'合上记录本后将立即恢复交战；如需重新开启自主巡逻请按 [G]。':'你此前已手动暂停战场；合上记录本后仍需按 [P] 恢复行动。',this.button('合上记录本',()=>{f.stories.endReading();return{ok:true,message:'已收起现场记录本。'};}));
     for(const option of event.options){
      const quote=f.stories.quote(event.id,option.id,binding),reward=mapEventReward(option,!event.discovered),cost=Object.entries(option.cost).map(([id,n])=>(id==='credits'?'配给券':ITEMS[id]?.name||id)+' '+n).join(' · ')||'徒手处置';
      html+=this.row(option.name,option.description+' · 耗材：'+cost+(reward.reputation?' · 首次勘查声望 +'+reward.reputation:''),this.button('采取行动',()=>f.stories.choose(event.id,option.id,binding),quote.ok?'':quote.message||quote.reason));
     }
    }else if(view.state&&view.event){
     const moving=view.state.stage==='approach';
     html+=this.row((moving?'正在摸索靠近 · ':'勘查受阻 · ')+view.event.name,view.state.reason||'正在穿过废墟靠近目标，抵达目视范围后即可展开勘查。',this.button('继续摸索前进',()=>this.investigate(view.event.id),moving?'正在行进中。':c.phase==='paused'?'请先按 [P] 恢复行动。':view.event.resolved?'该线索刚被处置过，尚在冷却中。':''));
    }
    html+='<div class="sectionlabel">战区异常线索（每24小时刷新）</div>';
    for(const event of view.events){
     const d=Math.hypot(event.x-c.player.x,event.z-c.player.z),remaining=Math.max(0,Math.ceil((event.availableAt-g._time)/1000)),selected=event.options.find(o=>o.id===event.selected);
     html+=this.row(event.name,event.resolved?'线索冷却剩余 '+remaining+' 秒 · 上次处置：'+(selected?.name||'已处理'):'距离 '+d.toFixed(1)+' 米 · 联络人：'+event.npc,this.button(event.resolved?'已勘查':'动身勘查',()=>this.investigate(event.id),event.resolved?'24小时后可再次勘查。':''));
    }
    html+='<p class="muted">靠近场景中带书本图标的异常点并按 [R]，或在此处点击「动身勘查」，即可与营地同伴无线电连线决定处置方案。</p>';
   }
  }else if(this.tab==='prepare'){
   const p=g.getExpeditionPreview(this.config.zone,this.config.depth,this.config.mode),locked=f.bridge.inventoryReason(),reason=locked||p.requirements.join('；');
   const select=(id,options)=>'<select aria-label="'+({zone:'出征战区',mode:'战术姿态',depth:'推进深度',retreatHp:'紧急撤退线'})[id]+'" data-field-option="'+id+'" '+(id==='zone'&&f.active?'disabled':'')+'>'+options.map(([value,name])=>'<option value="'+value+'" '+(String(this.config[id])===String(value)?'selected':'')+'>'+e(name)+'</option>').join('')+'</select>';
   html+='<div class="sectionlabel">出征战区与战术整备</div><div class="toolbar" style="flex-wrap:wrap">'+select('zone',ZONES.filter(z=>z.kind==='field').map(z=>[z.id,z.name]))+select('mode',EXPEDITION_MODES.map(m=>[m.id,m.name]))+select('depth',[1,2,3,4,5].map(n=>[n,'危险深度 '+n]))+select('retreatHp',[...new Set([.15,.2,.3,.4,.5,.6,.7,.8,this.config.retreatHp])].sort((a,b)=>a-b).map(n=>[n,'生命低于 '+Math.round(n*100)+'% 撤退']))+'</div>';
   html+=this.row('战术评估 · '+p.name,'遭遇周期约 '+Math.round(p.duration)+' 秒 · 预计承受伤害 '+p.damageRange.join('–')+' · 威胁评级：'+p.risk);
   html+=this.row('夜间自主巡逻折算率 '+Math.round(p.offlineEfficiency*100)+'%','离开页面期间最多持续巡逻 8 小时；一旦负伤触及撤退线会自动退守避难所休整。');
   html+='<label class="statrow"><span>危急时自动注射急救包</span><input type="checkbox" data-field-option="autoHeal" '+(this.config.autoHeal?'checked':'')+'></label><label class="statrow"><span>弹尽粮绝时呼叫食堂无人机补给（消耗配给券）</span><input type="checkbox" data-field-option="autoSupply" '+(this.config.autoSupply?'checked':'')+'></label>';
   html+='<div class="toolbar" style="flex-wrap:wrap">'+this.button('锁定战术配置',()=>f.bridge.perform(null,game=>game.configureExpedition({...this.config,zone:f.active?f.zone:this.config.zone})),reason)+this.button('开拔出征',()=>{
    if(f.active)return{ok:false,message:'请先撤回校园安全区，再改道前往其他战区。'};
    const configured=f.bridge.perform(null,game=>game.configureExpedition(this.config));if(!configured.ok)return configured;
    const answer=f.enter(this.config.zone);if(answer.ok)this.tab='scene';return answer;
   },reason||(f.active?'当前已在校外战区。':''))+'</div>';
   if(reason)html+='<p class="warning">'+e(reason)+'</p>';
   html+='<div class="sectionlabel">战区环境情报</div>'+this.row('校外撤离废墟','枪声与破拆噪音会引来尸群围剿，低洼积水区存在辐射污染；抢修净化终端与撤离信标可逼出盘踞首领。')+this.row('地下回声设施','高压电缆会周期性漏电起弧，需拉下东西两侧电闸；破拆塌方封板可打通近道。');
   if(s.pendingDungeon)html+='<p class="warning">运动场隔离禁区突围仍未结束！请切换到「隔离禁区」标签继续作战或撤回地面。</p>';
  }else if(!f.active)html='<p class="muted">当前身处校园安全区。请切到「出征整备」选择战区并开拔。</p>';
  else{
   const sim=f.simulation,c=sim.state,field=c.field,paused=c.phase==='paused';
   html+='<div class="sectionlabel">'+e(ZONES.find(z=>z.id===f.zone).name)+' · 实时战场遥测</div>';
   const plan=g.state.schedule,planStep=plan.steps[plan.index];
   if(plan.status!=='idle'&&planStep&&planStep.kind==='patrol'&&planStep.arg===f.zone){
    const units=Math.min(planStep.count,plan.current?.units||0);
    html+=this.row('巡逻计划 · 猎杀进度 '+units+' / '+planStep.count,plan.status==='running'?'正在按计划猎杀感染者；手动移动或撤退将暂缓计划。':plan.reason||'巡逻计划已暂缓，当前进度已保留。');
   }
   html+=this.row('生命体征 '+Math.ceil(s.hp)+' / '+s.maxHp,'近战耐力 '+Math.round(c.stamina)+'% · 行动精力 '+Math.round(s.energy)+' / '+s.maxEnergy+' · 饱食度 '+Math.round(c.hunger)+'%');
   html+=this.row('本次出征击毙 '+c.kills+' · 交战 '+Math.floor(c.time)+' 秒','环境噪音 '+Math.round(field.noise)+' · 辐射污染 '+Math.round(field.contamination)+' · 随身废料 '+(s.inventory.scrap||0));
   html+='<div class="toolbar" style="flex-wrap:wrap">'+this.button(paused?'恢复交战 [P]':'战术暂停 [P]',()=>f.action('pause'))+this.button(c.auto?'改用手动操控 [G]':'开启自主巡猎 [G]',()=>f.action('auto'),paused?'请先恢复交战。':'')+this.button('撤往入场点',()=>f.action('retreat'),paused?'请先恢复交战。':'')+'</div>';
   const controls=[['dash','翻滚闪避 [空格]'],['trap','布置捕兽夹 [Z]'],['turret','架设机枪塔 [X]'],['heal','注射急救包 [H]'],['interact','现场交互 [R]'],['smash','破拆障碍 [F]']];
   html+='<div class="toolbar" style="flex-wrap:wrap">'+controls.map(([id,name])=>this.button(name,()=>f.action(id),paused?'请先恢复交战。':id==='turret'&&sim.stats.focus!=='engineering'?'需研习「战地工程」专精才能架设机枪塔。':'')).join('')+'</div>';
   html+=this.row('战地技战术消耗','翻滚消耗 '+Math.round(sim.stats.dashCost)+' 耐力；捕兽夹消耗 '+sim.stats.trapCost+' 废料；破拆消耗 10 耐力；机枪塔消耗 '+(sim.stats.turretCost??7)+' 废料。');
   if(field.retreating)html+='<p class="warning">正在向撤离点突围！跑入青色撤离光圈即可安全返校；方向键可随时接管路线。</p>';
   if(field.electricWarning||field.electricActive)html+='<p class="warning">'+(field.electricActive?'警告：高压电缆正在放电！快离开高亮导电区！':'预警：地面电缆即将通电，请迅速避开黄色警戒带！')+'</p>';
   html+='<div class="sectionlabel">战区关键设施抢修</div>';
   for(const t of f.data.mechanics.terminals||[]){const d=Math.hypot(t.x-c.player.x,t.z-c.player.z),done=field.objectives[t.id];html+=this.row(t.name+(done?' · 已修复运转':''),'距离 '+d.toFixed(1)+' 米 · 抢修需 '+Math.max(0,t.cost-(sim.stats.focus==='engineering'?1:0))+' 份废料',this.button('摸索靠近',()=>this.move(t),paused?'请先恢复交战。':'')+this.button('动手抢修',()=>f.action('interact',t.id),done?'设施已恢复运转。':paused?'请先恢复交战。':d>4.5?'请先靠近至 4.5 米内。':''));}
   html+=this.row(field.boss.name,({locked:'抢修完全部战区设施后现身',ready:'高危首领即将逼近！',alive:'首领血量 '+Math.ceil(field.boss.hp)+' / '+field.boss.maxHp,defeated:'首领已伏诛，区域威胁解除'})[field.boss.status]||field.boss.status);
   html+='<div class="sectionlabel">散落物资箱与捷径</div>';
   for(const site of sim.lootSites){const available=site.availableAt<=c.time,blocked=site.requiresDestroyed&&!sim.destructibles.some(p=>p.id===site.requiresDestroyed&&p.destroyed),d=Math.hypot(site.x-c.player.x,site.z-c.player.z);html+=this.row(site.name,blocked?'被路障封死，需先按 [F] 破拆对应封板。':available?'距离 '+d.toFixed(1)+' 米':'物资搜刮一空，约 '+Math.ceil(site.availableAt-c.time)+' 秒后重新刷新',this.button('靠近',()=>this.move(site),paused?'请先恢复交战。':'')+this.button('开箱搜刮',()=>f.action('interact',site.id),paused?'请先恢复交战。':blocked?'通道被封死。':!available?'箱子是空的。':d>5.5?'请先走近箱子。':''));}
   html+='<p class="muted">WASD 手动走位，Q/E 旋转视角；射程内自动挥砍与射击。按 [P] 可随时冻结战场思考对策。</p>';
  }
  this.element.innerHTML='<div class="tabs">'+[['prepare','出征整备'],['scene','战地指挥'],['investigate','异常勘查'],['dungeon','隔离禁区']].map(([id,name])=>'<button data-field-tab="'+id+'" class="'+(this.tab===id?'active':'')+'">'+name+'</button>').join('')+'</div><div class="sheet">'+html+'</div>';
  this.element.querySelector('.sheet').scrollTop=scroll;
 }
 tick(dt){this.elapsed+=dt;if(this.elapsed<.5)return;this.elapsed=0;if(this.element.contains(document.activeElement)&&document.activeElement.matches('input,select'))return;const win=this.element.closest('.win');if(!win.classList.contains('hidden')&&!win.classList.contains('minimized'))this.render();}
}
