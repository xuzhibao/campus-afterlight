import {ScheduleUI} from './rpg-schedule-ui.js';
import {approachInteraction} from './rpg-approach.js';
import {syncWorldResources} from './rpg-carry.js';
import {MarketUI} from './rpg-market-ui.js';
import {ENEMY_TRAITS,describeEnemy} from './rpg-enemy-traits.js';
import {SurvivalUI} from './rpg-inventory-ui.js';
import {ensureStorage} from './rpg-storage.js';
import {ensureDungeonRun,settleDungeonReturn,abandonDungeonRun} from './rpg-dungeon-session.js';
import {nearbyMapEvent} from './rpg-map-events.js';
import './style.css';
import './rpg-compact.css';
import './rpg-classic.css';
import './rpg-systems-ui.css';
import './rpg-desktop.css';
import {createSystemMenus} from './rpg-system-menus.js';
import {encodePortableSave,decodePortableSave} from './rpg-save.js';
import {itemArt} from './rpg-art.js';
import {interfaceHTML,PANEL_TITLES,PANEL_KEYS} from './rpg-interface.js';
import {RpgWorld} from './rpg-world.js';
import {GameSimulation} from './simulation.js';
import {createWorldData} from './world-data.js';
import {ZONES,createExpansionMap} from './expansion-maps.js';
import {MudGame} from './mud-engine.js';
import {ROOMS,SKILLS,ITEMS,RECIPES,QUESTS,ACTIVITIES} from './mud-data.js';
import {SAVE_KEY,RUN_KEY,RESULT_KEY,readJSON,writeJSON} from './mud-storage.js';

document.title='余烬校园 · 主城与远征';
document.body.innerHTML=interfaceHTML();

document.body.classList.add('playing','rpg-mode','desktop-game');
const $=id=>document.getElementById(id),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const room=id=>ROOMS.find(r=>r.id===id),item=id=>ITEMS[id]?.name||'未装备';
const loaded=readJSON(localStorage,SAVE_KEY);let progress=new MudGame({save:loaded,now:Date.now()});
let world,simulation,meta,zone='campus',activePanel='npc',selectedRoom=progress.state.roomId,queued=null,toastTimer,menuStamp='',last=performance.now(),clockLast=Date.now(),hudTime=0,saveTime=0,drag=null;
const keys=new Set(),pad=new Set(),anchors=new Map();
let inspectedItem='medkit',selectedGear=null,suspendedAt=null,importingSave=false,importFile=null,pendingStory=null,activeStory=null,comparisonResult=null;
const makeMenus=()=>createSystemMenus({game:progress,getZone:()=>zone,esc,button,itemArt,getSelectedGear:()=>selectedGear,getComparison:()=>comparisonResult,getFieldContext:()=>({zone,field:simulation?.state.field,snapshots:fieldSnapshots})});
let systemMenus=makeMenus();
const fieldSnapshots={...(loaded?.fieldSnapshots||{})};
const hint=text=>{$('npc-hint').textContent=text;};
function notify(text){$('toast').textContent=text;$('toast').classList.remove('hidden');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.add('hidden'),3000);}

const survivalUI=new SurvivalUI({
 getGame:()=>progress,getContext:()=>({ready:!!simulation,zone,time:simulation?.state.time||0,position:simulation?{x:simulation.state.player.x,z:simulation.state.player.z}:{x:0,z:0},moving:!!simulation?._destination,inCombat:zone!=='campus'&&!!simulation?.state.enemies.some(e=>e.hp>0&&Math.hypot(e.x-simulation.state.player.x,e.z-simulation.state.player.z)<7)}),
 notify,changed:value=>{syncStats();result(value);},cancelApproach:()=>{simulation?.cancelDestination();queued=null;pendingStory=null;},
 manualAction:()=>interruptSchedule('已手动操作物品，排程暂停。'),
 approach:point=>{if(!point||!simulation)return false;interruptSchedule('已改为手动行动，排程暂停。');queued=null;pendingStory=null;progress.stop();simulation.state.auto=false;if(point.interactionRange)return approachInteraction(simulation,point,point.interactionRange);const candidates=simulation._free(point.x,point.z,.85)?[point]:Array.from({length:16},(_,i)=>({x:point.x+Math.sin(i*Math.PI/8)*1.7,z:point.z+Math.cos(i*Math.PI/8)*1.7})).filter(p=>simulation._free(p.x,p.z,.85)).sort((a,b)=>Math.hypot(a.x-simulation.state.player.x,a.z-simulation.state.player.z)-Math.hypot(b.x-simulation.state.player.x,b.z-simulation.state.player.z));return candidates.some(p=>simulation.setDestination(p));},
 getEnemy:id=>{const e=simulation?.state.enemies.find(e=>e.id===id);return e?{...describeEnemy(e,simulation.state.time),distance:Math.hypot(e.x-simulation.state.player.x,e.z-simulation.state.player.z)}:null;},
 startAutoCombat:()=>{if(zone==='campus'||progress.state.pendingDungeon){notify('请先进入可战斗的野外区域。');return;}if(!simulation.state.auto)toggleAuto();else notify('自动战斗已开启。');},
 inspectGear:uid=>{selectedGear=uid;openPanel('gears');},repairGear:uid=>visit('workshop',()=>progress.repairGear(uid)),
 npcActions:id=>{const r=room(id),locked=progress.state.pendingDungeon?'副本进行中，先返回结算。':'';return [{label:'交谈 · '+(r.npcs[0]?.name||r.name),reason:locked,action:()=>visit(id)},...(id==='canteen'?[{label:'物资交易',reason:locked,action:()=>visit(id,()=>openPanel('trade'))}]:[]),...(id==='workshop'?[{label:'制造与修理',reason:locked,action:()=>visit(id,()=>openPanel('craft'))}]:[]),...(r.activities.includes('recover')?[{label:'前往休整',reason:locked,action:()=>visit(id,()=>progress.startActivity('recover'))}]:[]),{label:'任务与校园目标',reason:locked,action:()=>visit(id,()=>openPanel('quests'))}];},
 attackProp:id=>environmentAction('prop',id),inspectProp:id=>inspectEnvironment('prop',id),scavengeSite:id=>environmentAction('loot',id),inspectSite:id=>inspectEnvironment('loot',id),
});
survivalUI.registerLegacy($('rpg-popup'),$('rpg-popup').querySelector('.popup-heading'),()=>closePanel());
const marketUI=new MarketUI({getGame:()=>progress,notify,describe:r=>survivalUI.description(r,'设置数量后点击行末按钮交易；抵达后勤员后结算。'),context:()=>{const t=anchors.get('canteen'),p=simulation?.state.player;return {zone,moving:!!simulation?._destination,distance:t&&p?Math.hypot(t.x-p.x,t.z-p.z):Infinity};},
 isPending:token=>queued?.marketToken===token,cancel:token=>{if(queued?.marketToken===token){queued=null;simulation?.cancelDestination();}},
 schedule:(job,token,done)=>{if(zone!=='campus')return false;let ran=false;const action=()=>{ran=true;let answer;if(job.type==='orders')answer=progress.deliverMarketOrder(job.key);else{const e=job.request.entries[0];answer=job.type==='buy'?progress.buy(e.key.replace(/^stack:/,''),e.qty,{maxCost:job.request.maxCost}):progress.sellItem(e.key.replace(/^(stack:|gear:)/,''),e.qty,{minReturn:job.request.minReturn});}done(answer);return answer;};visit('canteen',action);if(queued?.action===action){queued.marketToken=token;return true;}return ran;}
},survivalUI.windows,survivalUI.tip);

let scheduleTravel=null,scheduleDriving=false,scheduleWasRunning=false,scheduleStamp='';
const scheduleUI=new ScheduleUI({game:()=>progress,changed:r=>{driveSchedule();result(r);},context:()=>({distance:scheduleTravel&&simulation?Math.hypot(scheduleTravel.point.x-simulation.state.player.x,scheduleTravel.point.z-simulation.state.player.z):null}),start:()=>{marketUI.cancel();survivalUI.interrupt('已改为行动排程。');queued=null;simulation?.cancelDestination();keys.clear();pad.clear();return progress.startSchedule();}},survivalUI.windows);
function interruptSchedule(reason){if(!scheduleDriving&&progress.state.schedule.status==='running')progress.pauseSchedule(reason);}
function driveSchedule(){if(!simulation||!world)return;const v=progress.getScheduleView(),stamp=[v.status,v.index,v.current?.phase,v.current?.ticket].join(':');if(v.status!=='running'){if(scheduleWasRunning){simulation.state.auto=false;if(scheduleTravel)simulation.cancelDestination();scheduleTravel=null;}scheduleWasRunning=false;if(stamp!==scheduleStamp){scheduleStamp=stamp;save();renderHUD();}return;}scheduleWasRunning=true;if(progress.state.pendingDungeon){progress.pauseSchedule('副本进行中，排程已暂停。');return;}
 if(v.current?.phase==='travel'){if(scheduleTravel?.ticket!==v.current.ticket){queued=null;simulation.cancelDestination();survivalUI.interrupt('排程正在前往服务点。');scheduleDriving=true;try{if(zone!==v.target.zone)switchZone(v.target.zone,null,true);}finally{scheduleDriving=false;}if(zone!==v.target.zone){progress.pauseSchedule('目标区域尚未解锁，无法抵达。');return;}progress.state.activity=null;simulation.state.auto=false;const point=v.target.container?ensureStorage(progress).containers.find(c=>c.id===v.target.container):zone==='campus'?anchors.get(v.target.room):simulation.state.player;if(!point){progress.pauseSchedule('排程服务目标已不存在。');return;}scheduleTravel={ticket:v.current.ticket,...v.target,point:{x:point.x,z:point.z}};if(!approachInteraction(simulation,point,2.9)){progress.pauseSchedule('找不到前往服务点的可行路线。');return;}}
 const distance=Math.hypot(scheduleTravel.point.x-simulation.state.player.x,scheduleTravel.point.z-simulation.state.player.z);if(distance<=2.9){simulation.cancelDestination();const r=progress.arriveSchedule(scheduleTravel.ticket,scheduleTravel);scheduleTravel=null;if(!r.ok)notify(r.message);}else if(!simulation._destination){progress.pauseSchedule('服务点寻路已中断，请处理后继续。');scheduleTravel=null;}
 }else{scheduleTravel=null;if(zone!==v.target.zone||progress.state.roomId!==v.target.room){progress.pauseSchedule('服务位置已改变，排程暂停。');return;}if(zone==='campus'){const p=v.target.container?ensureStorage(progress).containers.find(c=>c.id===v.target.container):anchors.get(v.target.room);if(!p||Math.hypot(p.x-simulation.state.player.x,p.z-simulation.state.player.z)>3){progress.pauseSchedule('已离开服务点，排程暂停。');return;}}simulation.state.auto=v.step.kind==='patrol';}
 const next=progress.getScheduleView(),nextStamp=[next.status,next.index,next.current?.phase,next.current?.ticket].join(':');if(nextStamp!==scheduleStamp){scheduleStamp=nextStamp;save();renderHUD();}}

function inspectEnvironment(kind,id){const t=(kind==='prop'?simulation.destructibles:simulation.lootSites).find(t=>t.id===id);if(!t){notify('目标不存在。');return;}const w=survivalUI.windows.create({id:'environment-info',title:'环境检查',x:100,y:120,width:330,height:230});const el=document.createElement('pre');el.className='item-description';el.textContent=(t.name||'场景物体')+String.fromCharCode(10)+'距离 '+Math.hypot(t.x-simulation.state.player.x,t.z-simulation.state.player.z).toFixed(1)+' 米'+String.fromCharCode(10)+(kind==='prop'?'结构 '+Math.ceil(t.hp)+(t.destroyed?' · 已破坏':''):'补给类型 '+(t.kind||'supply')+' · 冷却 '+Math.ceil(Math.max(0,t.availableAt-simulation.state.time))+'秒');w.body.replaceChildren(el);}
function environmentAction(kind,id){const getTarget=()=> (kind==='prop'?simulation.destructibles:simulation.lootSites).find(t=>t.id===id&&(kind==='prop'?!t.destroyed:true));const t=getTarget();if(!t){notify('目标不存在。');return;}
 survivalUI.worldAction({label:(kind==='prop'?'攻击 ':'搜刮 ')+(t.name||'场景物体'),getTarget,range:kind==='prop'?4.5:4.5,duration:kind==='prop'?.55:1.5,
 check:()=>{const t=getTarget();if(!t)return {ok:false,reason:'目标已消失或被破坏。'};if(kind==='prop'&&simulation.state.stamina<10)return {ok:false,reason:'战斗耐力不足10。'};if(kind==='loot'&&t.availableAt>simulation.state.time)return {ok:false,reason:'该补给点尚未刷新。'};return {ok:true};},
 execute:()=>{const ok=kind==='prop'?simulation.smash(id):simulation.interact(id);simulation.state.resources=syncWorldResources(progress,simulation.state.resources);progress.applyWorldHealth(simulation.state.hp);return {ok,message:ok?(kind==='prop'?'已攻击障碍物。':'补给搜刮完成。'):'操作失败，请检查距离或冷却。'};}});}
function syncStorageWorld(){if(!simulation||!world)return;const state=ensureStorage(progress);for(const c of state.containers.filter(c=>c.zone===zone&&c.type!=='ground')){const id='storage-'+c.id;if(simulation.obstacles.some(o=>o.id===id))continue;if(!simulation._free(c.x,c.z,1)){const cell=simulation._nearestCell(c.x,c.z),point=simulation._cellPosition(cell);if(point){c.x=point.x;c.z=point.z;}}simulation.obstacles.push({id,x:c.x,z:c.z,w:1.1,d:.75});simulation._buildGrid();}world.syncStorageObjects(state.containers);}
let popupOpener=null;
function openPanel(id,{toggle=false}={}){
  if(id==='schedule'){keys.clear();pad.clear();if(toggle&&scheduleUI.entry&&!scheduleUI.entry.node.hidden)survivalUI.windows.close('schedule');else{closePanel();scheduleUI.open();}return;}
  if(id==='trade'){keys.clear();pad.clear();closePanel();marketUI.open();return;}
  if(id==='inventory'){keys.clear();pad.clear();if(toggle)survivalUI.toggleInventory();else survivalUI.openInventory();return;}
  if(!PANEL_TITLES[id])return;
  if(toggle&&!$('rpg-popup').hidden&&activePanel===id){closePanel(true);return;}
  if($('rpg-popup').hidden)popupOpener=document.activeElement;
  if(activePanel!==id)$('rpg-popup').scrollTop=0;
  activePanel=id;menuStamp='';keys.clear();pad.clear();
  $('mobile-pad').hidden=true;$('touch-btn').setAttribute('aria-expanded','false');$('touch-btn').setAttribute('aria-label','展开方向按钮');
  survivalUI.windows.show('legacy');
  $('rpg-popup').hidden=false;$('app').classList.remove('menu-collapsed');
  $('menu-btn').setAttribute('aria-expanded','true');$('character-btn').setAttribute('aria-expanded',String(id==='character'));
  renderMenu();$('close-menu').focus({preventScroll:true});
}
function closePanel(restoreFocus=false){
  survivalUI.windows.hide('legacy');
  $('rpg-popup').hidden=true;$('app').classList.add('menu-collapsed');
  $('menu-btn').setAttribute('aria-expanded','false');$('character-btn').setAttribute('aria-expanded','false');
  if(restoreFocus){const target=popupOpener?.isConnected?popupOpener:$('world');target.focus({preventScroll:true});}
}
function updateCameraReadout(){
  if($('view-bearing'))$('view-bearing').textContent=($('world').dataset.viewYaw||'35')+'°';
  if($('detail-status'))$('detail-status').textContent=zone==='campus'?(world.detailEnabled?'精细校园':'流畅校园'):'扩展地图';
}
function cameraAction(id){
  if(id==='left')world.rotate(-Math.PI/4);if(id==='right')world.rotate(Math.PI/4);if(id==='reset')world.resetView();
  if(id==='in')world.playZoom=Math.max(15,world.playZoom-8);if(id==='out')world.playZoom=Math.min(120,world.playZoom+8);
  if(id==='detail'){world.setDetailEnabled(!world.detailEnabled);const b=document.querySelector('[data-camera="detail"]');b?.setAttribute('aria-pressed',String(world.detailEnabled));}
  updateCameraReadout();
}
function interactNearby(){
  if(zone!=='campus'){const event=nearbyMapEvent(progress.getMapEvents(zone),simulation.state.player);if(event)openStoryEvent(event.id);else simulation.interact();return;}
  const p=simulation.state.player;
  const near=world.npcs.slice().sort((a,b)=>Math.hypot(a.position.x-p.x,a.position.z-p.z)-Math.hypot(b.position.x-p.x,b.position.z-p.z))[0];
  if(near)visit(near.room.id);
}

function save(){
  if(importingSave)return true;
  if(!simulation)return false;
  if(zone!=='campus')fieldSnapshots[zone]=simulation.exportSnapshot();
  return writeJSON(localStorage,SAVE_KEY,{...progress.exportSave(Date.now()),zoneId:zone,fieldAuto:simulation.state.auto,worldPlayer:{x:simulation.state.player.x,z:simulation.state.player.z},fieldSnapshots});
}
function result(value){if(value?.message)notify(value.message);menuStamp='';save();renderHUD();}
function moveRoom(id){if(id===progress.state.roomId)return;const queue=[[progress.state.roomId]],seen=new Set();while(queue.length){const path=queue.shift(),tail=path.at(-1);if(tail===id){for(const next of path.slice(1))progress.move(next);return;}if(seen.has(tail))continue;seen.add(tail);room(tail)?.exits.forEach(next=>{if(!seen.has(next))queue.push([...path,next]);});}}
function visit(id,action=null){
  interruptSchedule('已手动选择服务，排程暂停。');
  if(zone!=='campus')switchZone('campus');
  if(progress.state.pendingDungeon){notify('请先结算或继续已准备的副本');return;}
  selectedRoom=id;activePanel='npc';const target=anchors.get(id);if(!target)return;
  closePanel();queued={id,action};simulation.state.auto=false;progress.stop();
  if(Math.hypot(simulation.state.player.x-target.x,simulation.state.player.z-target.z)<3)arrive();
  else if(!simulation.setDestination(target)){queued=null;notify('当前通道暂不可达，请选择附近地面');}
  else hint('自动前往 '+room(id).name);
  menuStamp='';
}
function arrive(){
  const pending=queued;if(!pending)return;queued=null;simulation.cancelDestination();moveRoom(pending.id);
  hint(room(pending.id).name+' · 可交互');
  if(pending.action)result(pending.action());else openPanel('npc');
  menuStamp='';save();
}
function syncStats(){const p=progress.state;simulation.state.maxHp=p.maxHp;simulation.state.hp=p.hp;simulation.state.resources=p.inventory.scrap||0;simulation.applyCombatStats(progress.getCombatStats());simulation.setFieldPolicy(progress.state.expedition);}
function switchZone(id,restore=null,restoreActivity=false){
  interruptSchedule('已切换区域，排程暂停。');
  if(!world)return;
  if(progress.state.pendingDungeon){notify('有一场副本等待结算，请在远征菜单处理');return;}
  const target=ZONES.find(z=>z.id===id);if(!target)return;
  if(!progress.getUnlocks().zones.includes(id)){notify('区域尚未解锁，请推进当前章节目标。');return;}
  if(id!=='campus'){
    const answer=progress.configureExpedition({zone:id});if(!answer.ok){notify(answer.message);return;}
  }
  if(simulation&&zone!=='campus')fieldSnapshots[zone]=simulation.exportSnapshot();
  if(!restoreActivity)progress.stop();queued=null;pendingStory=null;activeStory=null;let data;
  if(id==='campus'){
    if(!restoreActivity&&progress.state.roomId!=='clinic')moveRoom('shelter');
    selectedRoom=progress.state.roomId;data=createWorldData(meta);data.destructibles=[];data.lootSites=[];data.spawn=anchors.get(progress.state.roomId)||{x:0,z:-38.73};
  }else{const map=world.maps.get(id)||createExpansionMap(id);world.maps.set(id,map);data=map.data;moveRoom(id==='reactor'?'tower':'gate');}
  simulation=new GameSimulation({...data,zoneId:id,mode:id==='campus'?'town':'field',bounds:id==='campus'?95:42,seed:Date.now()>>>0});
  simulation.state.wave=id==='reactor'?5:1;simulation.start();simulation._waveAt=Infinity;simulation._spawn=id==='campus'?Infinity:3;
  const snapshot=id!=='campus'?fieldSnapshots[id]:null;
  if(snapshot)simulation.restoreSnapshot(snapshot,{safeResume:true});else simulation.consumeEvents();
  if(id==='campus'&&restore&&Number.isFinite(restore.x)&&Number.isFinite(restore.z)&&simulation._free(restore.x,restore.z,.85))Object.assign(simulation.state.player,restore);
  closePanel();zone=id;world.activate(id,simulation.state.player);world.setupProps(simulation.destructibles,simulation.lootSites);world.setStoryEvents(progress.getMapEvents(id),visitStoryEvent);syncStats();
  hint(id==='campus'?'校园安全主城 · 点击 NPC 自动前往':'污染区 · E 交互设施，G 开关自动战斗');
  if(id!=='campus'){simulation.state.auto=restoreActivity?progress.state.fieldAuto!==false:true;if(simulation.state.auto)progress.startActivity('patrol');else if(progress.state.schedule.status!=='running')progress.stop();}
  menuStamp='';renderHUD();save();notify('已进入 '+target.name);
}
function button(action,id,text,disabled=false){return `<button class="rpg-button" data-action="${action}" data-id="${esc(id)}" ${disabled?'disabled':''}>${esc(text)}</button>`;}
function npcMenu(){
  const selected=room(selectedRoom)||room('shelter'),services=[];
  if(selected.activities.includes('scavenge'))services.push(button('activity','scavenge','持续搜刮'));
  if(selected.activities.includes('recover'))services.push(button('activity','recover','休整恢复'));
  for(const id of selected.trainingSkills||[])services.push(button('train',id,'训练 '+SKILLS.find(s=>s.id===id).name));
  if(selected.id==='workshop')services.push('<button class="rpg-button" data-panel="gears">装备维护与改造</button>','<button class="rpg-button" data-panel="craft">打开制造配方</button><button class="rpg-button" data-panel="research">原型研究与套装</button>');
  if(selected.id==='canteen')services.push('<button class="rpg-button" data-panel="trade">背包与后勤配给</button>');
  for(const id of selected.tasks){const q=QUESTS.find(q=>q.id===id),s=progress.state.quests[id];if(!s.claimed)services.push(button(s.accepted?'claim':'accept',id,s.accepted?(s.progress>=q.target?'领取 '+q.name:'任务 '+s.progress+'/'+q.target):'接取 '+q.name,s.accepted&&s.progress<q.target));}
  if(['shelter','clinic','canteen','workshop'].includes(selected.id))services.push('<button class="rpg-button" data-panel="community">幸存者与校园服务</button>');
  const residentServices=progress.getCommunityStatus().groups.filter(g=>g.settled&&g.room===selected.id);
  return `${residentServices.map(g=>'<p class="rpg-note">'+esc(g.name)+'：'+esc(g.service)+'</p>').join('')}<h3>${esc(selected.npcs[0]?.name||selected.name)}</h3><p class="rpg-note">${esc(selected.npcs[0]?.dialogue||selected.description)}</p>${services.join('')}<details><summary>其他校园服务 / 自动前往</summary>${ROOMS.filter(r=>r.npcs.length).map(r=>button('visit',r.id,r.npcs[0].name+' · '+r.name)).join('')}</details>`;
}
function legacyinventoryMenu(){
  const s=progress.state,owned=Object.entries(s.inventory).filter(([id,n])=>ITEMS[id]&&n>0);
  if(!s.inventory[inspectedItem])inspectedItem=owned[0]?.[0]||null;
  const selected=ITEMS[inspectedItem],equipped=Object.values(s.equipment).includes(inspectedItem);
  const equipment=`<div class="loadout">${[['weapon','武器'],['armor','护甲']].map(([slot,label])=>`<div class="loadout-slot">${s.equipment[slot]?itemArt(s.equipment[slot]):'<span class="empty-equipment">—</span>'}<div><small>${label}</small><strong>${esc(item(s.equipment[slot]))}</strong></div></div>`).join('')}</div>`;
  const grid=`<div class="inventory-caption"><span>随身物资 · 点击查看</span><b>${s.credits} 配给</b></div><div class="inventory-grid">${owned.map(([id,count])=>`<button class="item-slot ${id===inspectedItem?'selected':''}" data-inspect="${id}" aria-label="查看${esc(item(id))}" aria-pressed="${id===inspectedItem}" title="${esc(item(id))}">${itemArt(id)}<span class="item-count">${count}</span>${Object.values(s.equipment).includes(id)?'<span class="equipped-mark" title="已装备">◆</span>':''}<span class="item-name">${esc(item(id))}</span></button>`).join('')}${Array.from({length:Math.max(0,8-owned.length)},()=>'<span class="item-slot empty" aria-hidden="true"></span>').join('')}</div>`;
  const detail=selected?`<div class="item-description"><div class="item-detail-heading"><strong>${esc(selected.name)}</strong><small>${selected.attack?'攻击 +'+selected.attack:selected.defense?'防护 +'+selected.defense:({material:'制造材料',consumable:'消耗品',key:'任务物品'}[selected.type]||'装备')}</small></div><p>${esc(selected.description)}</p>${selected.slot?button('equip',inspectedItem,equipped?'已装备':'装备',equipped):selected.heal||selected.energy?button('use',inspectedItem,'使用'):''}</div>`:'<p class="rpg-note">背包中暂无物资。</p>';
  return equipment+grid+detail+`<details><summary>后勤配给 / 购物</summary><p class="rpg-note">配给点 ${s.credits} · 购买会自动前往食堂。</p>${Object.entries(ITEMS).filter(([,i])=>i.price>0).map(([id,i])=>button('buy',id,i.name+' · '+progress.getShopPrice(id)+' 配给')).join('')}</details>`;
}
function legacyskillsMenu(){return SKILLS.map(s=>{const value=progress.state.skills[s.id];return `<article class="skill-card"><div class="rpg-row"><strong>${esc(s.name)}</strong><b>Lv. ${value.level}</b></div><p class="rpg-note">${esc(s.description)}</p><div class="rpg-meter"><span style="width:${value.xp/value.xpNext*100}%"></span></div><p class="rpg-note">${value.xp} / ${value.xpNext} 熟练度</p>${button('train',s.id,'自动前往并训练')}</article>`;}).join('');}
function craftMenu(){return RECIPES.map(r=>{const q=progress.getCraftQuote(r.id),batch=r.id==='repairkit'?progress.getCraftQuote(r.id,5):null;return `<article class="item-card"><h3>${esc(r.name)}</h3><p class="rpg-note">${Object.entries(r.cost).map(([id,n])=>item(id)+' ×'+n).join(' · ')}</p>${q.ok?'':'<p class="rpg-note">'+esc(q.reason)+'</p>'}${button('craft',r.id,'前往工坊并制造',!q.ok)}${batch?'<p class="rpg-note">五份：'+esc(systemMenus.costText(batch.cost))+'</p>'+button('craftBatch',r.id,'制作五份维修包',!batch.ok):''}</article>`;}).join('');}
function legacyquestsMenu(){return QUESTS.map(q=>{const state=progress.state.quests[q.id]||{},complete=state.progress>=q.target;return `<article class="quest-card"><h3>${esc(q.name)}</h3><p class="rpg-note">${esc(q.description)}</p><p>${state.progress||0} / ${q.target} · ${state.claimed?'已完成':state.accepted?'进行中':'未接取'}</p><p class="rpg-note">奖励 ${q.reward.credits} 配给 · ${q.reward.xp} 经验</p>${state.claimed?'':button(state.accepted?'claim':'accept',q.id,state.accepted?(complete?'领取奖励':'进行中'):'前往 NPC 接取',state.accepted&&!complete)}</article>`;}).join('');}
function legacymenuMenu(){return `<div class="menu-list">${[['character','角色状态','P'],['inventory','背包与配给','B'],['skills','技能训练','K'],['craft','制造','I'],['quests','任务','T'],['npc','校园服务','E'],['journey','地图与远征','M'],['controls','操作与视角',''],['logs','行动记录','N'],['help','操作指南','?']].map(([id,label,key])=>`<button class="rpg-button" data-panel="${id}"><span>${label}</span><kbd>${key}</kbd></button>`).join('')}</div>`;}
function inventoryMenu(){return legacyinventoryMenu()+systemMenus.gears();}
function skillsMenu(){return systemMenus.specializations()+legacyskillsMenu();}
function questsMenu(){return '<p class="rpg-note"><button class="rpg-button" data-panel="schedule">委托路线 · Y</button> 接取、执行、返回领奖可排入行动队列。</p>'+systemMenus.goals()+systemMenus.contracts()+'<details><summary>校园支线委托</summary>'+legacyquestsMenu()+'</details>';}
function journeyMenu(){const u=progress.getUnlocks();return systemMenus.plan()+ZONES.map(z=>`<article class="quest-card"><h3>${esc(z.name)}</h3><p class="rpg-note">${esc(z.description)}</p>${z.id==='campus'?'':systemMenus.preview(z.id)}${button('zone',z.id,zone===z.id?'当前区域':u.zones.includes(z.id)?'进入区域':'推进章节后解锁',zone===z.id||!u.zones.includes(z.id))}</article>`).join('')+systemMenus.dungeon();}
function menuMenu(){return legacymenuMenu()+`<div class="menu-list"><button class="rpg-button" data-action="depot">后勤寄存仓 · ${progress.getCarryStatus().waiting} 件待领</button>${[['schedule','行动排程 · Y'],['facilities','校园修复'],['dispatch','派遣与补给'],['collection','图鉴与成就'],['community','幸存者与校园'],['research','原型研究'],['offline','离线报告'],['saves','保存与转移']].map(([id,name])=>`<button class="rpg-button" data-panel="${id}">${name}</button>`).join('')}</div>`;}
function characterMenu(){const s=progress.state;return `<h3>${esc(s.name)} · Lv. ${s.level}</h3><dl class="character-stats">${[['生命',Math.ceil(s.hp)+' / '+s.maxHp],['行动体力',Math.floor(s.energy)+' / '+s.maxEnergy],['成长经验',s.xp+' / '+s.xpNext],['配给点',s.credits],['金属废料',s.inventory.scrap||0],['武器',item(s.equipment.weapon)],['护甲',item(s.equipment.armor)],['伤害类型',progress.getCombatStats().damageType==='energy'?'能量':'物理'],['防护穿透',Math.round(progress.getCombatStats().armorPenetration*100)+'%'],['能量抗性',Math.round(progress.getCombatStats().energyResistance*100)+'%'],['累计击杀',s.total.kills]].map(([k,v])=>`<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl><p class="rpg-note">每五秒自动保存。选定的持续活动支持最多八小时离线结算。</p>${button('save','','保存进度')}`;}
function controlsMenu(){return `<h3>视角</h3><div class="camera-row"><button data-camera="left" aria-label="向左旋转">↶</button><button data-camera="right" aria-label="向右旋转">↷</button><button data-camera="reset">复位</button><button data-camera="in" aria-label="放大场景">＋</button><button data-camera="out" aria-label="缩小场景">−</button><button data-camera="detail" aria-pressed="${world.detailEnabled}">精细</button></div><div class="view-info"><span id="view-bearing">${$('world').dataset.viewYaw||35}°</span><span id="detail-status">${world.detailEnabled?'精细校园':'流畅校园'}</span></div><h3>行动</h3>${zone==='campus'?button('interact','','附近 NPC · E'):button('smash','','拆除附近物件 · F')+button('loot','','搜刮附近物资 · E')+button('trap','','布置陷阱 · C / 4 废料')+button('town','','返回主城')}<p class="rpg-note">WASD 移动 · 右键拖动旋转 · 滚轮缩放 · J / L / R 调整镜头</p><button class="rpg-button" data-panel="help">完整操作指南</button>`;}
function logsMenu(){return `<ol class="log-list">${progress.state.logs.slice(-30).reverse().map(l=>`<li><time>${new Date(l.time).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'})}</time>${esc(l.text)}</li>`).join('')}</ol>`;}
function helpMenu(){return `<ol class="help-list"><li><kbd>WASD</kbd> 或点击地面移动；右键拖动旋转，滚轮缩放。右键单击打开环境菜单。</li><li>背包支持双击、拖拽、Ctrl / Shift 多选；右键拆分或丢弃，数量转移会实际保存。</li><li>靠近 NPC 按 <kbd>E</kbd>，或点击小标记。选定服务后自动前往。</li><li><kbd>G</kbd> 开关挂机；<kbd>Q</kbd> 急救，<kbd>空格</kbd> 闪避，<kbd>C</kbd> 陷阱，<kbd>F</kbd> 拆除。</li><li><kbd>B</kbd> 背包 · <kbd>K</kbd> 技能 · <kbd>I</kbd> 制造 · <kbd>T</kbd> 任务 · <kbd>M</kbd> 地图。</li><li><kbd>P</kbd> 角色 · <kbd>N</kbd> 记录 · <kbd>Tab</kbd> 菜单 · <kbd>Esc</kbd> 关闭窗口。</li><li>手机可直接点击地面，左下按钮可展开方向键；视角按钮在操作菜单。</li></ol>`;}
function renderMenu(){
  if(!world||$('rpg-popup').hidden)return;
  const s=progress.state,stamp=['menu','saves','help','controls'].includes(activePanel)?JSON.stringify([activePanel,zone,activePanel==='menu'?progress.getCarryStatus().waiting:null]):JSON.stringify([activePanel,selectedRoom,zone,s.inventory,s.skills,s.quests,s.equipment,s.pendingDungeon,s.level,inspectedItem,selectedGear,s.gearBag,s.equippedGear,s.facilities,s.story,s.contracts,s.dispatches,s.collection,s.specialization,s.expedition,s.loot,s.research,s.community,activePanel==='community'?Math.floor(progress._time/60000):null,s.reputation,s.story.mapEvents,activeStory,activePanel==='journey'?[Math.round(s.hp),Math.floor(s.energy),s.credits,Math.round(s.risk.exposure),s.risk.safeRecovery,s.risk.injuryUntil,progress._time<s.risk.injuryUntil]:null,activePanel==='inventory'?s.credits:null,activePanel==='character'?[Math.ceil(s.hp),Math.floor(s.energy),s.xp,s.credits,s.total.kills]:null,activePanel==='logs'?s.logs.at(-1)?.id:null]);
  if(stamp===menuStamp)return;menuStamp=stamp;
  const renderers={trade:inventoryMenu,gears:systemMenus.gears,comparison:systemMenus.comparison,community:systemMenus.community,mapEvent:mapEventMenu,facilities:systemMenus.facilities,dispatch:systemMenus.dispatch,collection:systemMenus.collection,research:systemMenus.research,offline:systemMenus.offline,saves:systemMenus.saves,menu:menuMenu,character:characterMenu,npc:npcMenu,inventory:inventoryMenu,skills:skillsMenu,craft:craftMenu,quests:questsMenu,journey:journeyMenu,controls:controlsMenu,logs:logsMenu,help:helpMenu};
  $('panel-title').textContent=PANEL_TITLES[activePanel];$('panel-tabs').hidden=!['npc','inventory','skills','craft','quests','journey'].includes(activePanel);
  const focused=document.activeElement,focusKey=focused?.closest('#rpg-content')?[focused.dataset.action,focused.dataset.id,focused.dataset.panel,focused.dataset.inspect,focused.id]:null;
  const focusedSummary=focused?.tagName==='SUMMARY'?focused.textContent:null;
  const expanded=[...$('rpg-content').querySelectorAll('details[open]')].map(d=>d.querySelector('summary')?.textContent);
  $('rpg-content').innerHTML=renderers[activePanel]();
  $('rpg-content').querySelectorAll('details').forEach(d=>{if(expanded.includes(d.querySelector('summary')?.textContent))d.open=true;});
  if(focusedSummary){[...$('rpg-content').querySelectorAll('summary')].find(s=>s.textContent===focusedSummary)?.focus({preventScroll:true});}
  else if(focusKey){const next=[...$('rpg-content').querySelectorAll('button,input,select')].find(b=>b.dataset.action===focusKey[0]&&b.dataset.id===focusKey[1]&&b.dataset.panel===focusKey[2]&&b.dataset.inspect===focusKey[3]&&b.id===focusKey[4]);next?.focus({preventScroll:true});}
  $('panel-tabs').querySelectorAll('[data-panel]').forEach(b=>b.classList.toggle('active',b.dataset.panel===activePanel));
}
const residentActors=new Set(),residentPositions=new Map();
function syncResidents(){
  if(!world||!meta)return;
  for(const g of progress.getCommunityStatus().groups.filter(g=>g.settled&&!residentActors.has(g.id))){
    const anchor=anchors.get(g.room);if(!anchor)continue;
    const point=residentPositions.get(g.room)||anchor;
    world.addNPC({...room(g.room),npcs:[{name:g.name,role:'安置服务'}]},point);residentActors.add(g.id);
  }
}
function renderHUD(){syncResidents();syncStorageWorld();
  if(!simulation)return;const s=progress.state;const objective=progress.getObjectives().find(o=>o.unlocked&&!o.claimed);const research=progress.getResearchStatus(),project=research.projects.find(p=>p.id===research.target);$('objective-text').textContent=objective?objective.name+' '+objective.progress+'/'+objective.target:project?'研究 '+project.name+' '+Math.min(project.progress,project.required)+'/'+project.required:'选择原型研究路线';
  $('app').dataset.zone=zone;$('zone-title').textContent=ZONES.find(z=>z.id===zone).name;$('level-top').textContent='LV. '+s.level;
  $('hp-text').textContent=Math.ceil(s.hp)+'/'+s.maxHp;$('hp-fill').style.width=s.hp/s.maxHp*100+'%';$('app').classList.toggle('low-health',s.hp<s.maxHp*.4);
  const energy=zone==='campus'?s.energy:simulation.state.stamina,maxEnergy=zone==='campus'?s.maxEnergy:100;
  $('energy-text').textContent=Math.floor(energy)+'/'+maxEnergy;$('energy-fill').style.width=energy/maxEnergy*100+'%';$('energy-caption').textContent=zone==='campus'?'体力':'耐力';
  $('energy-caption').closest('button').setAttribute('aria-label',zone==='campus'?'行动体力':'战斗耐力');$('energy-caption').closest('button').title=zone==='campus'?'训练与挂机消耗的行动体力':'冲刺、闪避和拆除消耗的战斗耐力';
  $('xp-fill').style.width=Math.min(100,s.xp/s.xpNext*100)+'%';
  const minutes=Math.floor((s.clock||0)/60)+8*60,day=1+Math.floor(minutes/1440);$('game-clock').textContent='第'+day+'日 '+String(Math.floor(minutes/60)%24).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0');$('environment-state').textContent=zone==='campus'?'安全区':zone==='reactor'?'地下设施':'室外';
  const alerts=[];if(progress.state.schedule.status==='running')alerts.push('行动排程 '+(progress.state.schedule.index+1)+'/'+progress.state.schedule.steps.length+' · Y');else if(progress.state.schedule.status==='paused')alerts.push('排程已暂停 · Y');const carry=progress.getCarryStatus();if(carry.overloaded)alerts.push('随身超重 '+carry.weight.toFixed(1)+' / '+carry.capacity.toFixed(1)+'kg');if(carry.waiting)alerts.push('后勤寄存待领 '+carry.waiting+' 件 · Tab');if(s.hp/s.maxHp<.35)alerts.push('生命告急');if(s.risk.exposure>35)alerts.push('污染暴露 '+Math.round(s.risk.exposure));if(zone!=='campus'&&simulation.state.hunger<30)alerts.push('饥饿 '+Math.round(simulation.state.hunger));if(s.energy<20)alerts.push('行动体力不足');$('status-alerts').innerHTML=alerts.map(a=>'<span>'+esc(a)+'</span>').join('');for(const slot of ['weapon','armor']){$('quick-'+slot).title=(slot==='weapon'?'武器':'护甲')+'：'+item(s.equipment[slot])+' · 点击管理';$('quick-'+slot).setAttribute('aria-label',$('quick-'+slot).title);}
  const activity=s.activity&&ACTIVITIES.find(a=>a.id===s.activity.id);
  $('activity-status').textContent=queued?'前往 '+room(queued.id).name:zone==='campus'?(activity?activity.name+' · '+Math.floor(s.activity.progress)+' / '+s.activity.duration+'s':'校园安全主城'):(simulation.state.auto?'自动战斗':'手动战斗')+' · 击杀 '+s.total.kills;
  const scheduled=s.schedule.status==='running',auto=scheduled||(zone==='campus'?!!s.activity:simulation.state.auto);$('auto-btn').setAttribute('aria-pressed',String(auto));$('auto-btn').querySelector('b').textContent=scheduled?'排程中':auto?'挂机中':'挂机';
  $('auto-btn').setAttribute('aria-label',scheduled?'暂停排程 · G':auto?'停止挂机 · G':'开始挂机 · G');$('auto-btn').title=scheduled?'暂停排程 / G':auto?'停止挂机 / G':'开始挂机 / G';$('heal-btn').title='急救 / Q · 剩余 '+(s.inventory.medkit||0)+' 个';renderMenu();
}
function toggleAuto(){if(progress.state.schedule.status==='running'){const r=progress.pauseSchedule('已通过挂机快捷键暂停排程。');driveSchedule();result(r);return;}if(zone==='campus'){if(progress.state.activity)result(progress.stop());else visit(selectedRoom,()=>progress.startActivity(room(selectedRoom).activities.includes('scavenge')?'scavenge':'recover'));}else{simulation.cancelDestination();simulation.toggleAuto();if(simulation.state.auto)progress.startActivity('patrol');else progress.stop();result({ok:true,message:simulation.state.auto?'自动战斗已开启':'自动战斗已关闭'});}}
function enterDungeon(){visit('stadium',()=>{const answer=progress.prepareDungeon();if(!answer.ok)return answer;if(!save()||!ensureDungeonRun(progress,localStorage))return {ok:false,message:'副本准备保存失败，请先检查存储空间。'};location.assign('/dungeon.html?expedition=1');return answer;});}
function combatAction(id){if(!simulation)return;if(id==='heal'){const answer=progress.use('medkit');syncStats();result(answer);}if(id==='dash'){const dir=movement();const moved=Math.hypot(dir.x,dir.z)>.01;const ok=moved?simulation.dash(dir.x,dir.z):simulation.dash();if(!ok)notify('闪避需体力，冷却 3 秒');}if(id==='trap'){if(zone==='campus'){notify('主城安全，无需陷阱');return;}if(!simulation.placeTrap())notify('陷阱需要 4 零件，最多同时 3 个');simulation.state.resources=syncWorldResources(progress,simulation.state.resources);save();}}
function movement(){return world.screenMovement(Number(keys.has('d')||keys.has('arrowright')||pad.has('right'))-Number(keys.has('a')||keys.has('arrowleft')||pad.has('left')),Number(keys.has('s')||keys.has('arrowdown')||pad.has('down'))-Number(keys.has('w')||keys.has('arrowup')||pad.has('up')));}
function visitStoryEvent(id){
  const event=progress.getMapEvents(zone).find(e=>e.id===id&&!e.resolved);if(!event)return;
  queued=null;closePanel();simulation.state.auto=false;progress.stop();pendingStory=id;
  if(Math.hypot(event.x-simulation.state.player.x,event.z-simulation.state.player.z)<=4)openStoryEvent(id);
  else if(!simulation.setDestination(event)){pendingStory=null;notify('调查点暂不可达，请先清理通道。');}
  else hint('前往调查 · '+event.name);
}
function openStoryEvent(id){pendingStory=null;activeStory=id;simulation.cancelDestination();simulation.state.auto=false;progress.stop();openPanel('mapEvent');}
function mapEventContext(){return {zone,sessionId:simulation.sessionId,player:simulation.state.player};}
function mapEventMenu(){
  const event=progress.getMapEvents(zone).find(e=>e.id===activeStory);if(!event)return '<p>当前没有现场调查。</p>';
  return `<h3>${esc(event.name)}</h3><p class="rpg-note">${esc(event.npc)} · 通讯</p><p>${esc(event.text)}</p><p class="rpg-note">阅读选项时现场战斗暂停。关闭窗口后继续；每处调查结算后 24 小时可再次进行。</p>${event.options.map(o=>{const q=progress.getMapEventQuote(event.id,o.id,mapEventContext());return `<article class="system-card"><h3>${esc(o.name)}</h3><p>${esc(o.description)}</p><p>投入 ${esc(systemMenus.costText(o.cost))}</p>${q.ok?'':'<p class="locked-reason">'+esc(q.message)+'</p>'}${button('mapChoice',o.id,'执行方案',!q.ok)}</article>`;}).join('')}`;
}
function chooseMapOption(optionId){
 const answer=progress.resolveMapEvent(activeStory,optionId,mapEventContext());
 if(answer.ok){simulation.applyMapEventEffects(answer.effects,answer.effectId);syncStats();world.updateStoryEvents(progress.getMapEvents(zone),simulation.state);closePanel();}
 result(answer);
}
function followObjectiveStep(encoded){
 const [goal,key]=String(encoded).split('|'),plan=progress.getObjectivePlan(goal,{zone,field:simulation?.state.field,snapshots:fieldSnapshots}),step=plan.steps.find(s=>s.key===key);
 if(!plan.ok||!step){notify('目标已变化，请重新查看下一步。');return;}
 if(step.kind==='claim'){result(progress.claimObjective(step.target));return;}
 if(step.kind==='panel'){openPanel(step.target);return;}
 if(step.kind==='activity'){visit(step.roomId,()=>progress.startActivity(step.target));return;}
 if(step.kind==='train'){visit(step.roomId,()=>progress.train(step.target));return;}
 if(step.kind==='facility'){visit('workshop',()=>progress.upgradeFacility(step.target));return;}
 if(step.kind==='craft'){visit('workshop',()=>progress.craft(step.target));return;}
 if(step.kind==='dungeon'){openPanel('journey');return;}
 if(['zone','terminal','boss'].includes(step.kind)){
  if(step.mode){const answer=progress.configureExpedition({zone:step.zone,mode:step.mode});if(!answer.ok){result(answer);return;}}
  if(zone!==step.zone)switchZone(step.zone);
  if(zone!==step.zone)return;
  const answer=progress.startActivity('patrol');if(!answer.ok){result(answer);return;}
  closePanel();simulation.state.auto=true;
  if(step.point&&!simulation.setDestination(step.point)){notify('当前通道不可达，请先清理障碍或选择附近地面。');return;}
  hint(step.kind==='terminal'?'自动前往 '+step.label+'，抵达后自动交互':step.kind==='boss'?'前往首领位置，自动战斗已开启':'开始目标清剿');save();
 }
}
function pursueObjective(id){
 const o=progress.getObjectives().find(o=>o.id===id);if(!o)return;
 if(o.action==='scavenge')visit(o.roomId,()=>progress.startActivity('scavenge'));
 else if(o.action==='train')visit('clinic',()=>progress.train('survival'));
 else if(o.action==='facilities')openPanel('facilities');
 else if(o.action==='craft')openPanel('craft');
 else if(o.action==='dungeon')openPanel('journey');
 else openPanel('journey');
}
function exportPortable(){
  if(!save()){notify('保存失败，无法导出。');return;}
  const blob=new Blob([encodePortableSave(readJSON(localStorage,SAVE_KEY))],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download='afterlight-save-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);notify('存档已导出。');
}
async function importPortable(file){
  if(!file)return;
  try{
    if(file.size>2*1024*1024)throw new Error('存档文件超过 2 MB。');
    const input=decodePortableSave(await file.text()),validated=new MudGame({save:input,now:Date.now()}),backup=readJSON(localStorage,SAVE_KEY);
    if(backup&&!writeJSON(localStorage,SAVE_KEY+'-import-backup',backup))throw new Error('备份失败，导入已取消。');
    const restored={...input,...validated.exportSave(Date.now()),fieldSnapshots:input.fieldSnapshots,zoneId:input.zoneId,worldPlayer:input.worldPlayer,fieldAuto:input.fieldAuto};
    importingSave=true;
    if(!writeJSON(localStorage,SAVE_KEY,restored))throw new Error('存档写入失败。');location.reload();
  }catch(error){importingSave=false;notify(error.message);}
}
function suspend(){if(suspendedAt!==null)return;save();suspendedAt=Date.now();keys.clear();pad.clear();}
function resume(){
  if(suspendedAt===null)return;
  const now=Date.now(),saved=progress.exportSave(suspendedAt);progress=new MudGame({save:saved,now});systemMenus=makeMenus();if(progress.state.schedule.status==='running'){scheduleTravel=null;simulation?.cancelDestination();}
  if(progress.state.schedule.offlineMoved){scheduleDriving=true;try{switchZone(progress.state.zoneId||zone,null,true);}finally{scheduleDriving=false;}progress.state.schedule.offlineMoved=false;scheduleTravel=null;}if(activePanel==='mapEvent')closePanel();pendingStory=null;activeStory=null;suspendedAt=null;clockLast=now;last=performance.now();simulation.resumeSafely?.();syncStats();menuStamp='';renderHUD();save();
}
function bind(){
  document.addEventListener('change',event=>{
    const target=event.target;
    if(target.id==='save-file'){importFile=target.files?.[0]||null;return;}
    if(target.dataset.setting==='plan'){
      if(zone!=='campus'){notify('请回校园修改远征计划。');return;}
      result(progress.configureExpedition({mode:$('plan-mode').value,depth:Number($('plan-depth').value),retreatHp:Number($('plan-retreat').value),autoHeal:$('plan-heal').checked,autoSupply:$('plan-supply').checked}));
    }
    if(target.dataset.setting==='autoMaintenance')result(progress.setAutoMaintenance(target.checked));
    if(target.dataset.setting==='autoMedicine')result(progress.setAutoMedicine(target.checked));
    if(target.dataset.setting==='loot')result(progress.setLootFilter({minQuality:$('loot-quality').value,action:$('loot-action').value}));
  });
  document.addEventListener('visibilitychange',()=>document.hidden?suspend():resume());

  document.addEventListener('click',event=>{
    const b=event.target.closest('button');if(!b||b.disabled)return;
    if(b.dataset.action==='inspectGear'){selectedGear=b.dataset.id;menuStamp='';renderMenu();return;}
    if(b.dataset.inspect){inspectedItem=b.dataset.inspect;renderMenu();return;}
    if(b.dataset.panel)openPanel(b.dataset.panel,{toggle:!b.closest('#rpg-popup')});
    if(b.dataset.enemyTarget){survivalUI.inspectEnemy(Number(b.dataset.enemyTarget));return;}if(b.dataset.equipmentSlot){survivalUI.focusEquipment(b.dataset.equipmentSlot);return;}if(b.dataset.worldContainer){survivalUI.openContainer(b.dataset.worldContainer,true);return;}
    if(b.dataset.npc)visit(b.dataset.npc);if(b.dataset.zone)switchZone(b.dataset.zone);if(b.dataset.combat)combatAction(b.dataset.combat);if(b.dataset.camera)cameraAction(b.dataset.camera);
    const id=b.dataset.id,actions={depot:()=>{closePanel();if(zone!=='campus')switchZone('campus');if(zone==='campus')survivalUI.openContainer('campus-depot',true);},visit:()=>visit(id),zone:()=>switchZone(id),recover:()=>visit('clinic',()=>progress.startActivity('recover')),activity:()=>visit(selectedRoom,()=>progress.startActivity(id)),train:()=>visit(ROOMS.find(r=>r.trainingSkills?.includes(id))?.id||'workshop',()=>progress.train(id)),equip:()=>result(progress.equip(id)),use:()=>result(progress.use(id)),buy:()=>visit('canteen',()=>progress.buy(id)),craftBatch:()=>visit('workshop',()=>progress.craft(id,5)),craft:()=>visit('workshop',()=>progress.craft(id)),accept:()=>visit(ROOMS.find(r=>r.tasks.includes(id))?.id||'shelter',()=>progress.acceptQuest(id)),claim:()=>result(progress.claimQuest(id)),dungeon:enterDungeon,resumeDungeon:()=>{if(!ensureDungeonRun(progress,localStorage)){notify('副本准备保存失败，请检查存储空间。');return;}location.assign('/dungeon.html?expedition=1');},abandonDungeon:()=>{const answer=abandonDungeonRun(progress,localStorage);if(answer.ok){progress=answer.game;systemMenus=makeMenus();switchZone('campus',null,true);}result(answer);},save:()=>notify(save()?'进度已保存':'保存失败'),help:showHelp,town:()=>switchZone('campus'),interact:interactNearby,smash:()=>simulation.smash(),loot:()=>simulation.interact(),trap:()=>combatAction('trap')};
    const systemActions={compareExpeditions:()=>{const [targetZone,rawSeconds]=id.includes('|')?id.split('|'):[progress.state.expedition.zone,id];comparisonResult=progress.getOfflineComparison({zone:targetZone,seconds:Number(rawSeconds)||3600});openPanel('comparison');},applyForecast:()=>{if(zone!=='campus'){notify('请回校园修改远征计划。');return;}const q=progress.configureExpedition({zone:comparisonResult?.zone,depth:comparisonResult?.depth,mode:id});result(q);if(q.ok)openPanel('journey');},rescue:()=>{const [group,route]=id.split('|');return visit('shelter',()=>progress.startRescue(group,route));},'research-select':()=>visit('workshop',()=>progress.selectResearch(id)),'research-claim':()=>visit('workshop',()=>progress.claimResearch(id)),objectiveStep:()=>followObjectiveStep(id),pursueObjective:()=>pursueObjective(id),objective:()=>result(progress.claimObjective(id)),story:()=>result(progress.resolveStoryChoice(id)),specialization:()=>visit('clinic',()=>progress.chooseSpecialization(id)),facility:()=>visit('workshop',()=>progress.upgradeFacility(id)),equipGear:()=>result(progress.equipGear(id)),'gear-repair':()=>visit('workshop',()=>progress.repairGear(id)),'gear-enhance':()=>visit('workshop',()=>progress.enhanceGear(id)),'gear-reforge':()=>visit('workshop',()=>progress.reforgeGear(id)),'gear-salvage':()=>result(progress.salvageGear(id)),contractAccept:()=>result(progress.acceptContract(id)),contractClaim:()=>result(progress.claimContract(id)),dispatch:()=>visit('workshop',()=>progress.dispatch(id)),achievement:()=>result(progress.claimAchievement(id)),supplies:()=>visit('canteen',()=>progress.buySupplies()),mapChoice:()=>chooseMapOption(id),exportSave:exportPortable,importSave:()=>importPortable(importFile)};
    (systemActions[b.dataset.action]||actions[b.dataset.action])?.();
  });
  $('menu-btn').onclick=()=>openPanel('menu',{toggle:true});$('close-menu').onclick=()=>closePanel(true);$('auto-btn').onclick=toggleAuto;$('interact-btn').onclick=interactNearby;
  $('touch-btn').onclick=()=>{const padEl=$('mobile-pad');padEl.hidden=!padEl.hidden;pad.clear();$('touch-btn').setAttribute('aria-expanded',String(!padEl.hidden));$('touch-btn').setAttribute('aria-label',padEl.hidden?'展开方向按钮':'收起方向按钮');};
  window.addEventListener('keydown',e=>{
    if(e.target.matches('input,textarea,select')||e.ctrlKey||e.metaKey||e.altKey)return;
    const k=e.key.toLowerCase();
    if(k==='escape'){closePanel(true);keys.clear();pad.clear();e.preventDefault();return;}
    if(k==='tab'){if($('rpg-popup').hidden){openPanel('menu');e.preventDefault();}return;}
    if(e.repeat)return;
    if(PANEL_KEYS[k]){e.preventDefault();openPanel(PANEL_KEYS[k],{toggle:true});return;}
    if(e.target.closest('.game-window')&&[' ','enter','arrowup','arrowdown','arrowleft','arrowright'].includes(k))return;
    if([' ','arrowup','arrowdown','arrowleft','arrowright'].includes(k))e.preventDefault();keys.add(k);
    if(k==='g')toggleAuto();if(k==='q')combatAction('heal');if(k===' ')combatAction('dash');if(k==='c')combatAction('trap');if(k==='f'&&zone!=='campus')simulation.smash();
    if(k==='e')interactNearby();if(k==='j')world.rotate(-Math.PI/12);if(k==='l')world.rotate(Math.PI/12);if(k==='r')world.resetView();
  });
  window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));window.addEventListener('blur',()=>{keys.clear();pad.clear();save();});
  $('npc-labels').addEventListener('contextmenu',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.worldContainer||b.dataset.npc||b.dataset.enemyTarget){e.preventDefault();e.stopPropagation();survivalUI.worldMenu({type:b.dataset.enemyTarget?'enemy':b.dataset.worldContainer?'container':'npc',id:b.dataset.enemyTarget?Number(b.dataset.enemyTarget):b.dataset.worldContainer||b.dataset.npc,name:b.textContent},e.clientX,e.clientY);}});
  $('world').addEventListener('contextmenu',e=>e.preventDefault());
  $('world').addEventListener('wheel',e=>{e.preventDefault();world.playZoom=Math.max(15,Math.min(120,world.playZoom+e.deltaY*.035));},{passive:false});
  $('world').addEventListener('pointerdown',e=>{survivalUI.menu.close();survivalUI.tip.hide();drag={id:e.pointerId,x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,rotate:e.button===2||e.shiftKey,right:e.button===2,moved:false};$('world').setPointerCapture(e.pointerId);});
  $('world').addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;if(Math.hypot(e.clientX-drag.startX,e.clientY-drag.startY)>5)drag.moved=true;if(drag.rotate&&drag.moved)world.rotate(-(e.clientX-drag.x)*.006,(e.clientY-drag.y)*.004);drag.x=e.clientX;drag.y=e.clientY;});
  $('world').addEventListener('pointerup',e=>{if(!drag)return;if(drag.right&&!drag.moved){survivalUI.worldMenu(world.interactionTarget(e.clientX,e.clientY),e.clientX,e.clientY);}else if(!drag.rotate&&!drag.moved){survivalUI.interrupt('已改为手动移动。');const point=world.groundPoint(e.clientX,e.clientY);if(point&&simulation.setDestination(point)){queued=null;pendingStory=null;progress.stop();simulation.state.auto=false;hint('自动寻路到所选位置');}else notify('该位置无法到达。');}drag=null;});
  $('world').addEventListener('pointercancel',()=>drag=null);
  document.querySelectorAll('[data-dir]').forEach(b=>{b.addEventListener('pointerdown',e=>{pad.add(b.dataset.dir);b.setPointerCapture(e.pointerId);});b.addEventListener('pointerup',()=>pad.delete(b.dataset.dir));b.addEventListener('pointercancel',()=>pad.delete(b.dataset.dir));});window.addEventListener('pagehide',save);
}
function showHelp(){openPanel('help');}
function frame(now){
  if(document.hidden||suspendedAt!==null){requestAnimationFrame(frame);return;}
  const dt=Math.min(.05,Math.max(0,(now-last)/1000));last=now;const wallNow=Date.now(),elapsed=Math.max(0,(wallNow-clockLast)/1000);clockLast=wallNow;
  if(elapsed>2){suspend();suspendedAt=wallNow-elapsed*1000;resume();requestAnimationFrame(frame);return;}
  const dir=movement();if(Math.hypot(dir.x,dir.z)>.01)interruptSchedule('已手动移动，排程暂停。');driveSchedule();progress.advance(elapsed,{externalCombat:zone!=='campus'});
  if(Math.hypot(dir.x,dir.z)>.01){interruptSchedule('已手动移动，排程暂停。');queued=null;pendingStory=null;if(zone==='campus'&&progress.state.activity)progress.stop();}
  syncStats();if(activePanel!=='mapEvent'||$('rpg-popup').hidden)simulation.update(dt,{...dir,sprint:keys.has('shift')});
  if(zone!=='campus'){
    simulation.state.resources=syncWorldResources(progress,simulation.state.resources);progress.applyWorldHealth(simulation.state.hp);
    if(simulation.state.auto&&progress.state.expedition.autoHeal&&progress.state.hp<progress.state.maxHp*.45&&(progress.state.inventory.medkit||0)>0){progress.use('medkit');simulation.state.hp=progress.state.hp;}
  }
  let retreat=false;
  for(const event of simulation.consumeEvents()){
    world.event(event);if(event.phase==='spawn'&&ENEMY_TRAITS[event.trait])notify(ENEMY_TRAITS[event.trait].name+'：右键检查弱点。');if(event.kind==='blast'&&event.phase==='warning')notify('爆裂预警：离开警戒圈，或利用爆炸清障。');const eventId=event.sessionId?event.sessionId+':'+event.sequence:null;
    if(event.type==='kill'&&zone!=='campus')progress.rewardWorldKill({type:event.enemyType,zone,eventId,elite:event.elite,boss:event.boss});
    if(event.type==='objective'&&zone!=='campus')result(progress.recordObjective({...event,zone,eventId}));
    if(event.type==='retreat'&&(event.arrived||event.reason==='arrived'))retreat=true;
    if(event.type==='loot')progress.log('从废弃物资箱中回收了零件。','success');
  }
  survivalUI.update(dt);marketUI.update(dt);driveSchedule();scheduleUI.update(dt);
  if(retreat){switchZone('campus');notify('远征触及撤退线，已安全回到校园。');}
  if(simulation.state.phase==='dead'){notify('生命告急，已送回校医院。装备与成长保留。');switchZone('campus');visit('clinic',()=>progress.startActivity('recover'));}
  if(queued){const target=anchors.get(queued.id);if(Math.hypot(simulation.state.player.x-target.x,simulation.state.player.z-target.z)<3)arrive();}
  if(pendingStory){const event=progress.getMapEvents(zone).find(e=>e.id===pendingStory&&!e.resolved);if(!event)pendingStory=null;else if(Math.hypot(event.x-simulation.state.player.x,event.z-simulation.state.player.z)<=4)openStoryEvent(event.id);}
  world.update(simulation.state,simulation,dt);world.updateStoryEvents(progress.getMapEvents(zone),simulation.state);hudTime+=dt;saveTime+=dt;
  if(hudTime>.2){renderHUD();updateCameraReadout();$('world').dataset.characterLevel=String(progress.state.level);$('world').dataset.auto=String(simulation.state.auto||!!progress.state.activity);hudTime=0;}
  if(saveTime>5){save();saveTime=0;}requestAnimationFrame(frame);
}
async function init(){try{world=new RpgWorld($('world'));meta=await world.load(message=>$('loading').querySelector('small').textContent=message);const townData=createWorldData(meta),nav=new GameSimulation({...townData,mode:'town'});const points={shelter:[0,-38.73],courtyard:[-4,-30],clinic:[13,-43],canteen:[-5,-34],library:[-13,-38],teaching:[13,-58],lab:[26,-15],workshop:[7,-35],stadium:[-17,28],tower:[-35,-52],gate:[-35,54]};for(const r of ROOMS){const [x,z]=points[r.id],cell=nav._nearestCell(x,z),safe=nav._free(x,z,1)?{x,z}:nav._cellPosition(cell);anchors.set(r.id,safe);residentPositions.set(r.id,[{x:safe.x+2.5,z:safe.z},{x:safe.x-2.5,z:safe.z},{x:safe.x,z:safe.z+2.5},{x:safe.x,z:safe.z-2.5}].find(p=>nav._free(p.x,p.z,1))||safe);if(r.npcs.length)world.addNPC(r,safe);}world.addPortal({x:0,z:-30});
  const incoming=readJSON(localStorage,RESULT_KEY);if(incoming){const answer=settleDungeonReturn(progress,localStorage);if(answer.ok){progress=answer.game;systemMenus=makeMenus();}if(answer.message)notify(answer.message);}
  const id=progress.state.roomId==='clinic'?'campus':progress.state.zoneId&&ZONES.some(z=>z.id===progress.state.zoneId)?progress.state.zoneId:'campus';if(progress.state.pendingDungeon){simulation=new GameSimulation({...townData,destructibles:[],lootSites:[],mode:'town'});simulation.start();world.activate('campus',simulation.state.player);}else{scheduleDriving=true;try{switchZone(id,progress.state.roomId==='clinic'?null:progress.state.worldPlayer,true);}finally{scheduleDriving=false;}progress.state.schedule.offlineMoved=false;}bind();renderHUD();$('loading').classList.add('hidden');if(progress.state.offline?.seconds>1)notify('离线结算：'+progress.state.offline.summary+'，最长 8 小时。');requestAnimationFrame(frame);
  window.afterlightRpg={getSnapshot:()=>structuredClone({zone,progress:progress.state,combat:simulation.state})};
}catch(error){console.error(error);$('loading').querySelector('b').textContent='主城载入失败';$('loading').querySelector('small').textContent=error.message;}}
init();
