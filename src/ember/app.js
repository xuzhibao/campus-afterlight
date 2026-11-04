import {CAMPUS_SAVE_KEY,legacySaveAvailable,exportCampusSession,exportLegacyCharacter,CAMPUS_IMPORT_LIMITS,parseCampusImport} from './persistence.js';
import {prepareCampusRestore} from './campus-restore-state.js';
import {commitCampusRestore,readCampusEpoch} from './campus-restore-store.js';
import SOURCE_MANIFEST from './source-manifest.json';
import './theme.css';
import LAYOUT from './campus-layout.json';
import ICONS from './icons.json';
import {V3,CameraRig,makeBox,parseModel,OfflineRenderer,ThreeRenderer,SoftwareRenderer,preferThree} from './renderer.js';
import {loadCampusModel} from './model-loader.js';
import {CampusRpgBridge} from './rpg-bridge.js';
import {CampusServicesUI} from './services-ui.js';
import {CampusScheduleUI} from './schedule-ui.js';
import {CampusFieldSession} from './field-session.js';
import {CampusFieldUI} from './field-ui.js';
import {CampusDungeonLedger} from './dungeon-ledger.js';
import {createDungeonArena} from './dungeon-arena.js';
import {label as scheduleLabel} from '../rpg-schedule.js';
import {SERVICE_POINTS,servicePoint,serviceName} from './service-points.js';
import {describeEnemy} from '../rpg-enemy-traits.js';

'use strict';
const TXT={title:'\u4f59\u70ec\u6821\u56ed',district:'\u5357\u751f\u6d3b\u533a',bag:'\u968f\u8eab\u80cc\u5305',nearby:'\u9644\u8fd1\u5bb9\u5668',character:'\u4eba\u7269',map:'\u6821\u56ed\u5730\u56fe',buildings:'\u5efa\u7b51\u7d22\u5f15',log:'\u884c\u52a8\u65e5\u5fd7',settings:'\u8bbe\u7f6e',health:'\u5065\u5eb7',equipment:'\u88c5\u5907',attributes:'\u5c5e\u6027',skills:'\u6280\u80fd',close:'\u5173\u95ed',minimize:'\u6700\u5c0f\u5316',quantity:'\u6570\u91cf',weight:'\u8d1f\u91cd',name:'\u7269\u54c1',category:'\u5206\u7c7b',condition:'\u72b6\u6001',transfer:'\u8f6c\u79fb',transferSelected:'\u8f6c\u79fb\u6240\u9009',takeAll:'\u62ff\u53d6\u5168\u90e8',selected:'\u5df2\u9009',search:'\u641c\u7d22\u7269\u54c1...',empty:'\u6ca1\u6709\u7b26\u5408\u6761\u4ef6\u7684\u7269\u54c1',used:'\u4f7f\u7528',equip:'\u88c5\u5907',unequip:'\u5378\u4e0b\u88c5\u5907',equipped:'\u5df2\u88c5\u5907',split:'\u62c6\u5206\u5806\u53e0',drop:'\u4e22\u5f03\u5230\u5730\u9762',inspect:'\u67e5\u770b\u8be6\u60c5',cancel:'\u53d6\u6d88',confirm:'\u786e\u5b9a',pause:'\u6682\u505c',resume:'\u7ee7\u7eed',stop:'\u505c\u6b62',action:'\u884c\u52a8\u961f\u5217',open:'\u6253\u5f00\u5bb9\u5668',approach:'\u9760\u8fd1\u5e76\u6253\u5f00',focus:'\u67e5\u770b',walk:'\u524d\u5f80',distance:'\u8ddd\u79bb',dining:'\u5357\u533a\u98df\u5802',dorm:'\u5bbf\u820d',floor:'\u5c42',full:'\u5168\u6821',south:'\u751f\u6d3b\u533a',follow:'\u8ddf\u968f',move:'\u6b65\u884c\u524d\u5f80',completed:'\u5df2\u5b8c\u6210',interrupted:'\u5df2\u4e2d\u65ad',tooFar:'\u8ddd\u79bb\u8fc7\u8fdc\uff0c\u8bf7\u5148\u9760\u8fd1\u5bb9\u5668',fullBag:'\u76ee\u6807\u5bb9\u5668\u5269\u4f59\u8d1f\u91cd\u4e0d\u8db3',missing:'\u7269\u54c1\u6570\u91cf\u5df2\u53d8\u5316',equippedError:'\u8bf7\u5148\u5378\u4e0b\u5df2\u88c5\u5907\u7684\u7269\u54c1',noPath:'\u627e\u4e0d\u5230\u53ef\u901a\u884c\u8def\u7ebf',defaultHint:'I \u80cc\u5305 / C \u4eba\u7269 / B \u5efa\u7b51 / \u53f3\u952e\u4ea4\u4e92',save:'\u672c\u5730\u5b58\u6863',saved:'\u5df2\u4fdd\u5b58\u5230\u6b64\u6d4f\u89c8\u5668',notSaved:'\u6d4f\u89c8\u5668\u7981\u6b62\u672c\u5730\u5b58\u6863\uff0c\u5f53\u524d\u4f1a\u8bdd\u4ecd\u53ef\u6e38\u73a9',reset:'\u91cd\u7f6e\u53c2\u8003\u5b58\u6863',restoreLayout:'\u91cd\u7f6e\u7a97\u53e3\u5e03\u5c40',normal:'\u826f\u597d',buildingInfo:'\u5916\u90e8\u573a\u666f\u6a21\u578b\uff1b\u5185\u90e8\u623f\u95f4\u5c1a\u672a\u5efa\u6a21',survivor:'\u6821\u56ed\u5e78\u5b58\u8005',supply:'\u503c\u5b88\u70b9\u50a8\u7269\u67dc',medical:'\u533b\u7597\u8865\u7ed9\u7bb1',workshop:'\u7ef4\u4fee\u5de5\u5177\u67dc',ground:'\u5730\u9762\u7269\u54c1',mark:'\u6807\u8bb0\u4f4d\u7f6e',toolMissing:'\u7f3a\u5c11\u64ac\u9501\u5de5\u5177',lockpick:'\u64ac\u9501',tools:'\u5de5\u5177',food:'\u98df\u54c1',medicine:'\u533b\u7597',material:'\u6750\u6599',clothing:'\u8863\u7269',knowledge:'\u8d44\u6599'};
TXT.services='校园事务';TXT.schedule='行动排程';TXT.expedition='野外远征';TXT.defaultHint='I 背包 / C 人物 / T 校园事务 / Y 排程 / V 远征 / 右键交互';TXT.reset='重置校园存档';TXT.tooFar='距离过远，请靠近容器（3米内）。';
const $=s=>document.querySelector(s),$$=s=>Array.from(document.querySelectorAll(s));const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const DEFS={water:{name:'\u74f6\u88c5\u996e\u7528\u6c34',icon:'water',cat:'food',weight:.5,use:'water',desc:'\u5bc6\u5c01\u996e\u7528\u6c34\uff0c\u8865\u5145\u6c34\u5206 +25\u3002'},food:{name:'\u8c46\u7c7b\u7f50\u5934',icon:'food',cat:'food',weight:.35,use:'food',desc:'\u4fbf\u643a\u98df\u7269\uff0c\u9971\u98df\u5ea6 +24\u3002'},bandage:{name:'\u6d01\u51c0\u7ef7\u5e26',icon:'bandage',cat:'medicine',weight:.08,use:'health',desc:'\u7b80\u5355\u5904\u7406\u5916\u4f24\uff0c\u751f\u547d +8\u3002'},knife:{name:'\u6298\u53e0\u5c0f\u5200',icon:'knife',cat:'tools',weight:.35,slot:'weapon',desc:'\u53ef\u88c5\u5907\u5230\u4e3b\u624b\u7684\u8f7b\u4fbf\u5de5\u5177\u3002'},wrench:{name:'\u6d3b\u52a8\u6273\u624b',icon:'wrench',cat:'tools',weight:1.2,slot:'weapon',desc:'\u91d1\u5c5e\u7ef4\u4fee\u5de5\u5177\u3002\u4fee\u7406\u7cfb\u7edf\u5c1a\u672a\u63a5\u5165\u3002'},scrap:{name:'\u91d1\u5c5e\u96f6\u4ef6',icon:'scrap',cat:'material',weight:.22,desc:'\u53ef\u7528\u96f6\u4ef6\u3002\u5236\u4f5c\u7cfb\u7edf\u5c1a\u672a\u63a5\u5165\u3002'},battery:{name:'\u901a\u7528\u7535\u6c60',icon:'battery',cat:'material',weight:.18,desc:'\u4fbf\u643a\u7535\u6e90\u6750\u6599\u3002'},book:{name:'\u6821\u56ed\u751f\u5b58\u624b\u518c',icon:'book',cat:'knowledge',weight:.4,use:'read',desc:'\u4e00\u6b21\u6027\u6280\u80fd\u8d44\u6599\uff0c\u9605\u8bfb\u540e\u7ecf\u9a8c +16\u3002'},coat:{name:'\u65e7\u5f0f\u5de5\u4f5c\u5916\u5957',icon:'coat',cat:'clothing',weight:1.1,slot:'body',desc:'\u8010\u78e8\u5e03\u6599\u5236\u6210\u7684\u5916\u5957\u3002'},bag:{name:'\u5e06\u5e03\u80cc\u5305',icon:'bag',cat:'clothing',weight:.7,slot:'pack',desc:'\u53ef\u88c5\u5907\uff1b\u53c2\u8003\u7248\u603b\u8d1f\u91cd\u56fa\u5b9a\u4e3a 25 kg\u3002'},medkit:{name:'\u5c0f\u578b\u6025\u6551\u5305',icon:'medkit',cat:'medicine',weight:.65,use:'medkit',desc:'\u8f83\u5b8c\u6574\u7684\u6025\u6551\u7528\u54c1\uff0c\u751f\u547d +24\u3002'}};
const uid=()=>Math.random().toString(36).slice(2,10);const stack=(type,qty=1,dur=100,equipped=false)=>({id:uid(),type,qty,dur,equipped});
function initialState(){return{version:3,player:{x:61,z:375,health:86,stamina:94,food:67,water:72,infection:0,xp:12,meters:0},bag:[stack('water',2),stack('food',2),stack('bandage',4),stack('knife',1,86,true),stack('coat',1,76,true),stack('battery',2),stack('scrap',6),stack('book'),stack('bag',1,91,true)],containers:[{id:'supply',name:TXT.supply,x:60,z:377,capacity:160,items:[stack('water',8),stack('food',6),stack('bandage',5),stack('wrench',1,72),stack('coat',1,81),...Array.from({length:26},(_,i)=>stack(['scrap','battery','knife','book'][i%4],i%4<2?2+i%5:1,45+i*2))]},{id:'medical',name:TXT.medical,x:60,z:388,capacity:30,items:[stack('bandage',12),stack('medkit',3),stack('water',4)]},{id:'workshop',name:TXT.workshop,x:-102,z:465,capacity:100,items:[stack('wrench',2,94),stack('scrap',18),stack('battery',9)]}],logs:[],options:{labels:true,sound:false,shadows:true},layouts:{}}}
let state,loadFailure=null,campusRaw=null,pageCampusEpoch='',campusReadError=null;
try{campusRaw=localStorage.getItem(CAMPUS_SAVE_KEY);}catch(e){campusReadError=e;}
try{
 if(campusReadError)throw campusReadError;
 if(campusRaw===null)state=initialState();else{
  const s=JSON.parse(campusRaw);
  if(s?.version!==3||!Array.isArray(s.bag)||!Array.isArray(s.containers)||!Array.isArray(s.logs)||!s.player||!s.options||!s.layouts)throw Error('存档版本或结构不受支持。');
  state=s;
 }
}catch(e){state=initialState();loadFailure='无法读取现有校园存档，已停止写入并保留原数据：'+e.message;}
if(!loadFailure){try{pageCampusEpoch=readCampusEpoch(state);}catch(e){loadFailure='校园存档的 epoch 字段无效，已停止写入并保留原数据：'+e.message;}}
const ui={container:'supply',selected:{bag:new Set(),nearby:new Set()},last:{},filter:{bag:'',nearby:''},sort:{bag:'name',nearby:'name'},charTab:'health',z:50,windows:{},queue:{jobs:[],current:null,paused:false},path:[],scheduleTravel:null,mark:null,drag:null,keys:new Set(),dirty:true,sound:null,tooltipTimer:null};
let rpg,services,scheduleUI,field,fieldUI,dungeonLedger,scheduleStamp='';
let model,rig,renderer,nav,ready=false,lastTick=performance.now(),lastPaint=0,lastStats=0,lastFieldSave=0,saveTimer,toastTimer,restoreTransition=null;
function writeCampusState(next){
 if(!rpg||loadFailure||!ready||restoreTransition)return false;
 try{
  if(pageCampusEpoch)next.campusEpoch=pageCampusEpoch;
  const raw=localStorage.getItem(CAMPUS_SAVE_KEY),current=raw===null?null:JSON.parse(raw);
  if(raw!==null&&current?.version!==3||current?.rpg&&current.rpg.pendingDungeon?.token!==rpg.game.state.pendingDungeon?.token){loadFailure='校园副本凭证与本页角色不一致，已停止写入；可能已在其他页面变化，请重新载入或先导出存档。';ready=false;return false;}
  let diskEpoch='';
  try{diskEpoch=readCampusEpoch(current);}catch(error){loadFailure='磁盘校园存档的 epoch 字段无效，已停止写入与模拟；请重新载入或先导出存档。';ready=false;return false;}
  if(diskEpoch!==pageCampusEpoch){loadFailure='校园存档已在其他页面更新（epoch 不一致），已停止写入与模拟；请重新载入或先导出存档。';ready=false;return false;}
  localStorage.setItem(CAMPUS_SAVE_KEY,JSON.stringify(next));return true;
 }catch{return false;}
}
function persist(){if(!rpg||loadFailure||!ready||restoreTransition)return false;try{rpg.saveInto(state);return writeCampusState(state)}catch{return false}}function saveSoon(){if(saveTimer||restoreTransition)return;saveTimer=setTimeout(()=>{saveTimer=null;persist();},500)}
function handleStorageEvent(event){
 if(restoreTransition||event.storageArea&&event.storageArea!==localStorage||!rpg||loadFailure)return;
 if(event.key!==CAMPUS_SAVE_KEY&&event.key!==null)return;
 if(event.key===null||event.newValue===null){loadFailure='校园存档已在其他页面被清除，已停止写入与模拟；请重新载入。';ready=false;ui.keys.clear();ui.path=[];notify(loadFailure,true);return;}
 try{
  const next=event.newValue===null?null:JSON.parse(event.newValue);
  const diskEpoch=next?readCampusEpoch(next):'';
  if(diskEpoch!==pageCampusEpoch){loadFailure='校园存档已在其他页面更新（epoch 不一致），已停止写入与模拟；请重新载入。';ready=false;ui.keys.clear();ui.path=[];notify(loadFailure,true);}
 }catch(error){loadFailure='校园存档已在其他页面更新且无法解析，已停止写入与模拟；请重新载入：'+(error&&error.message?error.message:String(error));ready=false;ui.keys.clear();ui.path=[];notify(loadFailure,true);}
}
function sound(ok=true){if(!state.options.sound)return;try{ui.sound ||= new(window.AudioContext||window.webkitAudioContext)();const o=ui.sound.createOscillator(),g=ui.sound.createGain();o.frequency.value=ok?510:220;g.gain.setValueAtTime(.022,ui.sound.currentTime);g.gain.exponentialRampToValueAtTime(.0001,ui.sound.currentTime+.08);o.connect(g);g.connect(ui.sound.destination);o.start();o.stop(ui.sound.currentTime+.09)}catch{}}
function notify(text,error=false){const t=$('#toast');t.textContent=text;t.className='show'+(error?' error':'');clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.className='',3300);$('#status').textContent=text;sound(!error)}
function log(text,error=false){state.logs.unshift({t:new Date().toLocaleTimeString('zh-CN',{hour12:false}),text,error});state.logs=state.logs.slice(0,80);if(ui.windows.log&&!ui.windows.log.classList.contains('hidden'))renderLog();saveSoon()}function say(text,error=false){notify(text,error);log(text,error)}
function owner(id){if(id==='bag')return{id:'bag',name:TXT.bag,items:state.bag,capacity:rpg?.capacity()||25,x:state.player.x,z:state.player.z};const c=state.containers.find(c=>c.id===id);return c?.id==='rpg-depot'?{...c,capacity:Infinity}:c}function ownerFor(side){return owner(side==='bag'?'bag':ui.container)}function weight(items){return items.reduce((s,i)=>s+DEFS[i.type].weight*i.qty,0)}function distance(o){return Math.hypot(o.x-state.player.x,o.z-state.player.z)}function accessible(o){return o&&(o.id==='bag'||(o.zone||'campus')===rpg.zone&&distance(o)<=3)}function currentItem(id,side){return ownerFor(side)?.items.find(i=>i.id===id)}function img(icon){return `<img alt="" src="${ICONS[icon]}">`}function formatWeight(x){return x.toFixed(2)+' kg'}function buildingName(b){return b.type==='dining'?TXT.dining:TXT.dorm+' '+b.id.slice(-2)}
function shell(){document.title=TXT.title+' | Campus Field Build';document.body.innerHTML=`<canvas id="world" tabindex="0" aria-label="3D campus"></canvas><div id="hud"><div id="brand"><strong>${TXT.title}</strong><small>EMBER CAMPUS</small></div><div id="location">${TXT.district}<br><span class="muted">FIELD BUILD / 02</span></div><nav id="toolrail"></nav><div id="clock"><strong>16:42</strong><div>09 / 21 &nbsp; \u5b66\u671f\u7b2c 07 \u65e5</div><div>\u6674\u95f4\u591a\u4e91 &nbsp; 21 &#176;C</div></div><div id="views"><button data-view="full">${TXT.full}</button><button data-view="south" class="active">${TXT.south}</button><button data-view="follow">${TXT.follow}</button></div><div id="compass">N &#8593;</div><div id="worldlabels"></div><div id="playerlabel" class="worldlabel">${TXT.survivor}</div><div id="bottomhud"><div id="survivor"><b>${TXT.survivor}</b><span id="carry"></span></div><div id="vitals"><div><label>HP <span id="hptext"></span></label><div class="bar red"><i id="hpbar"></i></div></div><div><label>STA <span id="statext"></span></label><div class="bar"><i id="stabar"></i></div></div></div><div id="hotbar"></div></div><div id="footer"><span id="status">${TXT.defaultHint}</span><span id="engine"></span></div></div><div id="windows"></div><div id="queue" class="queue hidden"><div class="queuehead"><span>${TXT.action}</span><button id="collapseq" aria-label="collapse">&#8722;</button></div><div class="qbody"><strong id="qname"></strong><small id="qdetail"></small><div class="bar"><i id="qprogress"></i></div><small id="qnext"></small><div class="controls"><button id="pauseq">${TXT.pause}</button><button id="stopq">${TXT.stop}</button></div></div></div><div id="menu" class="hidden" role="menu"></div><div id="tooltip" class="hidden"></div><div id="toast" role="status"></div><div id="dialog" class="dialog-overlay hidden"></div><div id="loading"><b>${TXT.title}</b><progress></progress><small id="loadtext">\u8f7d\u5165\u6821\u56ed\u6a21\u578b...</small></div>`;
 const tool=[['bag','bag','I'],['character','person','C'],['services','book','T'],['schedule','book','Y'],['expedition','map','V'],['map','map','M'],['buildings','building','B'],['log','book','J'],['settings','settings','O']];$('#toolrail').innerHTML=tool.map(([id,icon,key])=>`<button title="${TXT[id]} [${key}]" aria-label="${TXT[id]}" data-tool="${id}">${img(icon)}<span class="key">${key}</span></button>`).join('');$('#toolrail').onclick=e=>{const b=e.target.closest('[data-tool]');if(b)toggle(b.dataset.tool)};
 $('#views').onclick=e=>{if(e.target.dataset.view)setView(e.target.dataset.view)};$('#hotbar').innerHTML=['knife','water','food','bandage','wrench'].map((type,i)=>`<button data-use="${type}" title="${DEFS[type].name} [${i+1}]"><em>${i+1}</em>${img(DEFS[type].icon)}</button>`).join('');$('#hotbar').onclick=e=>{const b=e.target.closest('[data-use]');if(b)quickUse(b.dataset.use)};$('#pauseq').onclick=()=>{if(ui.queue.current||ui.queue.jobs.length){ui.queue.paused=!ui.queue.paused;updateQueue();}else if(rpg.game.state.schedule.status==='running')rpgChanged(pauseSchedule());else if(rpg.game.state.schedule.status==='paused'&&rpg.game.state.schedule.current&&(!rpg.game.state.activity||field?.active)&&!state.pausedRpgActivity)rpgChanged(startSchedule());else rpgChanged(rpg.toggleActivityPause());};$('#stopq').onclick=()=>{const plan=rpg.game.state.schedule;if(!ui.queue.current&&!ui.queue.jobs.length&&(plan.status==='running'||plan.status==='paused'&&plan.current&&(!rpg.game.state.activity||field?.active)&&!state.pausedRpgActivity))rpgChanged(rpg.stopSchedule());else stopActions(TXT.interrupted);};$('#collapseq').onclick=()=>$('#queue').classList.toggle('collapsed');document.addEventListener('pointerdown',e=>{if(!e.target.closest('#menu'))closeMenu();if(!e.target.closest('.itemrow'))hideTooltip()});document.addEventListener('contextmenu',e=>{if(e.target.closest('.win'))e.preventDefault()});window.addEventListener('resize',()=>{clampWindows();ui.dirty=true});window.addEventListener('beforeunload',persist);document.addEventListener('visibilitychange',handleVisibility);window.addEventListener('pagehide',suspendCampus);window.addEventListener('pageshow',handleVisibility);window.addEventListener('blur',()=>ui.keys.clear());document.addEventListener('keydown',keyDown);document.addEventListener('keyup',e=>ui.keys.delete(e.code));window.addEventListener('storage',handleStorageEvent);for(const type of ['pointerdown','pointerup','click','contextmenu','keydown','drop','change','input'])document.addEventListener(type,event=>{if(!restoreTransition||event.target?.closest?.('#dialog'))return;event.stopPropagation();event.preventDefault();},true);
}
function win(id,title,x,y,w,h){const el=document.createElement('section');el.className='win hidden';el.dataset.win=id;el.setAttribute('role','dialog');el.setAttribute('aria-label',title);el.innerHTML=`<header><b>${title}</b><button class="mini" aria-label="${TXT.minimize}">&#8722;</button><button class="close" aria-label="${TXT.close}">&#215;</button></header><div class="body"></div><span class="resize"></span>`;const layout=state.layouts[id]||{x,y,w,h};el.style.cssText=`left:${layout.x}px;top:${layout.y}px;width:${layout.w}px;height:${layout.h}px`;$('#windows').append(el);ui.windows[id]=el;el.addEventListener('pointerdown',()=>focusWindow(el));el.querySelector('.close').onclick=()=>hideWindow(el);el.querySelector('.mini').onclick=()=>{el.classList.toggle('minimized');if(id==='expedition'&&el.classList.contains('minimized'))endStoryReading();remember(el)};
 const start=(e,resizing)=>{if(e.button!==0||e.target.closest('button'))return;e.preventDefault();const r=el.getBoundingClientRect(),sx=e.clientX,sy=e.clientY;e.currentTarget.setPointerCapture(e.pointerId);const node=e.currentTarget;const move=e=>{if(resizing){el.style.width=Math.max(290,Math.min(innerWidth-r.x-6,r.width+e.clientX-sx))+'px';el.style.height=Math.max(165,Math.min(innerHeight-r.y-25,r.height+e.clientY-sy))+'px'}else{el.style.left=Math.max(0,Math.min(innerWidth-r.width,e.clientX-sx+r.x))+'px';el.style.top=Math.max(0,Math.min(innerHeight-55,e.clientY-sy+r.y))+'px'}};const end=()=>{node.removeEventListener('pointermove',move);node.removeEventListener('pointerup',end);remember(el);if(id==='map')renderMap()};node.addEventListener('pointermove',move);node.addEventListener('pointerup',end)};el.querySelector('header').onpointerdown=e=>start(e,false);el.querySelector('.resize').onpointerdown=e=>start(e,true);return el}
function endStoryReading(){if(field?.stories.endReading()){ui.dirty=true;updateQueue();fieldUI?.render();saveSoon();}}
function hideWindow(el){if(el.dataset.win==='expedition')endStoryReading();el.classList.add('hidden');hideTooltip();}
function focusWindow(el){$$('.win.focus').forEach(x=>x.classList.remove('focus'));el.classList.add('focus');el.style.zIndex=++ui.z}function remember(el){const r=el.getBoundingClientRect();state.layouts[el.dataset.win]={x:r.x,y:r.y,w:r.width,h:parseFloat(el.style.height)};saveSoon()}
function clampWindows(){Object.values(ui.windows).forEach(el=>{el.style.left=Math.max(0,Math.min(parseFloat(el.style.left),innerWidth-Math.min(parseFloat(el.style.width),innerWidth-12)))+'px';el.style.top=Math.max(0,Math.min(parseFloat(el.style.top),innerHeight-170))+'px'})}
function show(id){const el=ui.windows[id];el.classList.remove('hidden','minimized');focusWindow(el);clampWindows();if(id==='character')renderCharacter();if(id==='buildings')renderBuildings();if(id==='log')renderLog();if(id==='settings')renderSettings();if(id==='map')renderMap();if(id==='services')services.render();if(id==='schedule')scheduleUI.render(true);if(id==='expedition')fieldUI.render()}
function toggle(id){if(!ready)return;if(id==='bag'){const open=ui.windows.bag.classList.contains('hidden');for(const n of ['bag','nearby']){if(open)show(n);else ui.windows[n].classList.add('hidden')}renderInventories();return}if(ui.windows[id].classList.contains('hidden'))show(id);else hideWindow(ui.windows[id])}
function setupWindows(){win('bag',TXT.bag,78,136,420,425);win('nearby',TXT.nearby,510,136,420,425);win('character',TXT.character,Math.max(650,innerWidth-448),182,408,458);win('buildings',TXT.buildings,Math.max(620,innerWidth-364),165,332,484);win('map',TXT.map,175,115,620,520);win('log',TXT.log,100,200,430,335);win('settings',TXT.settings,180,160,420,442);win('services',TXT.services,Math.max(78,innerWidth-600),118,540,540);win('schedule',TXT.schedule,Math.max(78,innerWidth-450),130,420,500);win('expedition',TXT.expedition,Math.max(78,innerWidth-600),125,540,540);
 fieldUI=new CampusFieldUI(field,{element:ui.windows.expedition.querySelector('.body'),esc,changed:rpgChanged,dungeon:dungeonLedger,confirm:infoDialog,request:requestService,investigate:requestStory,icon:img,move:p=>{moveTo(p.x,p.z,p.name);return{ok:true,message:'正在前往现场目标；抵达后R交互或F拆除。'};}});
 scheduleUI=new CampusScheduleUI(rpg,{element:ui.windows.schedule.querySelector('.body'),esc,start:startSchedule,pause:pauseSchedule,changed:rpgChanged});
 services=new CampusServicesUI(rpg,{element:ui.windows.services.querySelector('.body'),esc,icon:id=>img(DEFS[id]?.icon||'scrap'),request:requestService,changed:rpgChanged});
 for(const side of ['bag','nearby']){const el=ui.windows[side];el.querySelector('.body').innerHTML=`<div class="weightline"><span class="ownername"></span><b class="weight"></b></div><div class="toolbar">${side==='nearby'?'<select class="containerchoice" aria-label="container"></select>':''}<input class="search" aria-label="${TXT.search}" placeholder="${TXT.search}"><select class="sort" aria-label="sort"><option value="name">${TXT.name}</option><option value="category">${TXT.category}</option><option value="weight">${TXT.weight}</option></select></div><div class="listhead"><span></span><span>${TXT.name}</span><span>${TXT.quantity}</span><span>${TXT.category}</span><span>${TXT.condition}</span></div><div class="itemlist" role="listbox" aria-multiselectable="true"></div><footer><button class="moveSelected">${TXT.transferSelected}</button>${side==='nearby'?`<button class="takeAll">${TXT.takeAll}</button>`:''}<span class="hint selectedcount"></span></footer>`;
 el.querySelector('.search').oninput=e=>{ui.filter[side]=e.target.value;renderInventory(side)};el.querySelector('.sort').onchange=e=>{ui.sort[side]=e.target.value;renderInventory(side)};el.querySelector('.moveSelected').onclick=()=>transferSelected(side);if(side==='nearby'){el.querySelector('.containerchoice').onchange=e=>{ui.container=e.target.value;ui.selected.nearby.clear();renderInventory('nearby')};el.querySelector('.takeAll').onclick=()=>{const c=ownerFor('nearby');if(!accessible(c)){say(TXT.tooFar,true);return}queueTransfers(c.id,'bag',c.items.map(i=>({id:i.id,qty:i.qty})))}}
 const list=el.querySelector('.itemlist');list.addEventListener('click',e=>{const action=e.target.closest('[data-container-action]');if(action&&!action.disabled){requestContainer(ui.container,action.dataset.containerAction);return;}selectItem(e,side);});list.addEventListener('dblclick',e=>{const row=e.target.closest('.itemrow');if(!row)return;const item=currentItem(row.dataset.id,side);if(!item)return say(TXT.missing,true);if(side==='nearby')queueTransfers(ui.container,'bag',[{id:item.id,qty:item.qty}]);else defaultUse(item)});list.addEventListener('contextmenu',e=>{e.preventDefault();const row=e.target.closest('.itemrow');if(row)itemMenu(e,currentItem(row.dataset.id,side),side)});list.addEventListener('dragstart',e=>{const row=e.target.closest('.itemrow');if(!row)return;const id=row.dataset.id;if(!ui.selected[side].has(id)){ui.selected[side].clear();ui.selected[side].add(id)}ui.drag={from:ownerFor(side).id,ids:[...ui.selected[side]]};e.dataTransfer.setData('text/plain',JSON.stringify(ui.drag));e.dataTransfer.effectAllowed='move';hideTooltip()});list.addEventListener('dragend',()=>{$$('.dropover').forEach(x=>x.classList.remove('dropover'));ui.drag=null});el.addEventListener('dragover',e=>{if(!ui.drag)return;e.preventDefault();el.classList.add('dropover');e.dataTransfer.dropEffect='move'});el.addEventListener('dragleave',e=>{if(!el.contains(e.relatedTarget))el.classList.remove('dropover')});el.addEventListener('drop',e=>{e.preventDefault();el.classList.remove('dropover');const d=ui.drag;ui.drag=null;if(!d||d.from===ownerFor(side).id)return;const o=owner(d.from);queueTransfers(d.from,ownerFor(side).id,d.ids.map(id=>o.items.find(i=>i.id===id)).filter(Boolean).map(i=>({id:i.id,qty:i.qty})))});list.addEventListener('pointerover',e=>{const row=e.target.closest('.itemrow');if(row&&!e.buttons){clearTimeout(ui.tooltipTimer);ui.tooltipTimer=setTimeout(()=>showTooltip(e,currentItem(row.dataset.id,side)),450)}});list.addEventListener('pointerout',hideTooltip);
 }renderInventories();clampWindows();
}
function itemOrder(side){const c=ownerFor(side);if(!c)return[];const f=ui.filter[side].trim().toLowerCase();return c.items.filter(i=>!f||rpg.itemName(i).toLowerCase().includes(f)||i.type.includes(f)||TXT[DEFS[i.type].cat].includes(f)).sort((a,b)=>ui.sort[side]==='weight'?DEFS[b.type].weight*b.qty-DEFS[a.type].weight*a.qty:ui.sort[side]==='category'?DEFS[a.type].cat.localeCompare(DEFS[b.type].cat):DEFS[a.type].name.localeCompare(DEFS[b.type].name,'zh-CN'))}
function renderInventory(side){
 const el=ui.windows[side],c=ownerFor(side);if(!el||!c)return;
 if(side==='nearby'&&field?.isDungeon){el.querySelector('.ownername').textContent='副本行囊独立结算';el.querySelector('.weight').textContent='';el.querySelector('.containerchoice').innerHTML='';el.querySelector('.itemlist').innerHTML='<div class="empty">角色物品锁定。本局材料、潜能与剩余时间见V→副本。</div>';el.querySelector('.moveSelected').disabled=true;el.querySelector('.takeAll').disabled=true;el.querySelector('.selectedcount').textContent='';return;}
 el.querySelector('.ownername').textContent=c.name+(side==='nearby'?' / '+distance(c).toFixed(1)+' m':'');
 el.querySelector('.weight').textContent=formatWeight(weight(c.items))+' / '+(Number.isFinite(c.capacity)?c.capacity:'∞')+' kg';
 if(side==='nearby'){const select=el.querySelector('.containerchoice');select.innerHTML=rpg.visibleContainers().map(c=>`<option value="${c.id}">${esc((c.marked?'[标记] ':'')+c.name)}</option>`).join('');select.value=ui.container;}
 const gated=side==='nearby'&&(c.locked||c.searched===false),list=el.querySelector('.itemlist');
 if(gated){
  const action=c.locked?'unlock':'search',quote=rpg.containerQuote(c.id,action,{allowApproach:true}),reason=quote.reason||quote.message||'';
  list.innerHTML=`<div class="empty"><p>${c.locked?'容器已上锁，需要撬棍与5行动体力。':'容器尚未搜刮。'}</p><button data-container-action="${action}" ${quote.ok?'':'disabled'} title="${esc(reason)}">${accessible(c)?'':'靠近并'}${action==='unlock'?'撬锁（4秒）':'搜刮（2秒）'}</button>${reason?'<p class="warning">'+esc(reason)+'</p>':''}</div>`;
 }else{
  const items=itemOrder(side);
  list.innerHTML=items.length?items.map(i=>{const d=DEFS[i.type];return `<div class="itemrow${ui.selected[side].has(i.id)?' selected':''}" role="option" aria-selected="${ui.selected[side].has(i.id)}" draggable="true" data-id="${i.id}" data-type="${i.type}">${img(d.icon)}<span class="name">${esc(rpg.itemName(i))}</span><span class="num">${i.qty}</span><span class="type">${TXT[d.cat]}</span><span class="state">${i.equipped?TXT.equipped:(d.slot?Math.ceil(i.dur)+'%':TXT.normal)}</span></div>`;}).join(''):`<div class="empty">${TXT.empty}</div>`;
 }
 el.querySelector('.selectedcount').textContent=TXT.selected+' '+ui.selected[side].size;
 el.querySelector('.moveSelected').disabled=!ui.selected[side].size||gated||!!rpg.inventoryReason();
 if(side==='nearby')el.querySelector('.takeAll').disabled=gated||!c.items.length||!!rpg.inventoryReason();
}
function renderInventories(){['bag','nearby'].forEach(renderInventory);updateHUD();if(ui.windows.character&&!ui.windows.character.classList.contains('hidden'))renderCharacter()}
function selectItem(e,side){const row=e.target.closest('.itemrow');if(!row)return;const id=row.dataset.id,set=ui.selected[side];if(e.shiftKey&&ui.last[side]){const all=itemOrder(side).map(i=>i.id),a=all.indexOf(ui.last[side]),b=all.indexOf(id);if(a>=0&&b>=0)all.slice(Math.min(a,b),Math.max(a,b)+1).forEach(x=>set.add(x))}else if(e.ctrlKey||e.metaKey){set.has(id)?set.delete(id):set.add(id)}else{set.clear();set.add(id)}ui.last[side]=id;$$(`[data-win="${side}"] .itemrow`).forEach(n=>{const yes=set.has(n.dataset.id);n.classList.toggle('selected',yes);n.setAttribute('aria-selected',yes)});const el=ui.windows[side];el.querySelector('.selectedcount').textContent=TXT.selected+' '+set.size;el.querySelector('.moveSelected').disabled=!set.size||!!rpg.inventoryReason()||side==='nearby'&&(ownerFor(side).locked||ownerFor(side).searched===false)}
function transferSelected(side){const from=ownerFor(side),to=side==='bag'?ui.container:'bag';queueTransfers(from.id,to,from.items.filter(i=>ui.selected[side].has(i.id)).map(i=>({id:i.id,qty:i.qty})))}
function transferError(from,to,id,qty){const quote=rpg.quoteTransfer({from,to,id,qty});return quote.ok?'':quote.reason||quote.message;}
function commitTransfer(job){
 const result=rpg.transfer(job);if(!result.ok)throw Error(result.reason||result.message);
 log(result.message);ui.selected.bag.delete(job.id);ui.selected.nearby.delete(job.id);renderInventories();saveSoon();sound();
}
function queueTransfers(from,to,items){if(from===to)return;let added=0;for(const item of items){const err=transferError(from,to,item.id,item.qty);if(err){say(err,true);break}const st=owner(from).items.find(i=>i.id===item.id);ui.queue.jobs.push({kind:'transfer',from,to,...item,duration:.5+Math.min(1.3,item.qty*.12),name:TXT.transfer+' '+DEFS[st.type].name});added++}if(added){interruptRpg();ui.queue.paused=false;updateQueue();saveSoon()}}
function releaseSchedulePath(){if(!ui.scheduleTravel)return;ui.path=[];ui.scheduleTravel=null;ui.dirty=true;}
function interruptRpg(reason){const interrupted=rpg?.interrupt(reason);field?.interrupt();if(interrupted)releaseSchedulePath();return interrupted;}
function enqueue(job){interruptRpg();ui.queue.jobs.push(job);ui.queue.paused=false;updateQueue();saveSoon()}
function stopActions(reason){const activity=interruptRpg(reason),active=ui.queue.current||ui.queue.jobs.length||ui.path.length||activity;releaseSchedulePath();ui.queue.current=null;ui.queue.jobs=[];ui.path=[];ui.queue.paused=false;updateQueue();if(active&&reason)say(reason);if(activity)renderInventories();saveSoon();ui.dirty=true}
function rpgChanged(result){if(result?.message||result?.reason)say(result.message||result.reason,!result.ok);if(rig?.follow){rig.target=[state.player.x,4,state.player.z];rig.update();}driveSchedule();renderInventories();services?.render();scheduleUI?.render();fieldUI?.render();if(ui.windows.log&&!ui.windows.log.classList.contains('hidden'))renderLog();updateQueue();saveSoon();ui.dirty=true}
function requestService(room,run,name){
 // Same gate as perform/startJob: allowApproach=true only queues the walk, it never teleports or picks a default point.
 const reason=rpg.serviceTargetReason(room,{allowApproach:true});
 if(reason){say(reason,true);return{ok:false,message:reason};}
 const point=servicePoint(room);if(!point){const message='服务点尚未映射，暂不可用。';say(message,true);return{ok:false,message};}
 stopActions();if(distance(point)>4.5)enqueue({kind:'move',x:point.x,z:point.z,name:TXT.move+' / '+point.name});
 enqueue({kind:'service',room,run,duration:.7,name:(name||'服务')+' / '+point.name});ui.mark=[point.x,3.3,point.z];ui.dirty=true;
 return{ok:true,message:'已排队：前往'+point.name+'，抵达后再执行'+(name||'服务')+'。'};
}
function requestStory(id){
 if(!field?.active||field.isDungeon)return{ok:false,message:'请先进入对应野外区域。'};
 stopActions();const result=field.stories.request(id);fieldUI.tab='investigate';show('expedition');saveSoon();ui.dirty=true;return result;
}
function openService(room){services.selectService(room);show('services')}
function startSchedule(){
 if(rpg.game.state.schedule.status==='running')return{ok:false,message:'排程已经运行。'};
 if(field?.active){
  if(field.isDungeon)return{ok:false,message:'副本进行中，不能运行排程。'};
  const view=rpg.scheduleView(),target=view.target,returning=target?.zone==='campus'&&fieldReturnTarget(view);
  if(!returning&&(!target||target.zone!==field.zone))return{ok:false,message:'请先安全撤回校园，再继续校园服务排程。'};
  if(field.simulation.state.phase!=='playing')return{ok:false,message:'现场已暂停；请先按P继续，再开始排程。'};
  if(field.simulation.state.field.retreating&&!returning)return{ok:false,message:'正在撤往入场点，不能开始野外排程。'};
  ui.queue.current=null;ui.queue.jobs=[];ui.queue.paused=false;ui.path=[];ui.scheduleTravel=null;ui.keys.clear();field.simulation.cancelDestination();
  const result=rpg.perform(null,game=>game.startSchedule());
  if(result.ok){driveSchedule();if(rpg.game.state.schedule.status==='paused')return{ok:false,message:rpg.game.state.schedule.reason};}
  return result;
 }
 if(rpg.serviceReason())return{ok:false,message:rpg.serviceReason()};
 stopActions();const result=rpg.perform(null,game=>game.startSchedule());
 if(result.ok){driveSchedule();if(rpg.game.state.schedule.status==='paused')return{ok:false,message:rpg.game.state.schedule.reason};}
 return result;
}
function pauseSchedule(reason){const result=rpg.perform(null,game=>game.pauseSchedule(reason));releaseSchedulePath();saveSoon();return result;}
function scheduleZoneName(zone){return zone==='reactor'?'地下回声设施':'校外撤离废墟'}
function driveFieldSchedule(view,fail){
 const target=view.target,zone=target.zone;
 if(field?.isDungeon){fail('副本进行中，不能执行野外排程。');return;}
 if(view.current?.phase==='travel'){
  if(field?.active&&field.zone!==zone){fail('当前在其他远征区域；请先安全撤回校园，再进入'+scheduleZoneName(zone)+'。');return;}
  if(!field?.active){
   const entered=field.enter(zone,{schedule:true});
   if(!entered.ok){fail(entered.message);return;}
  }
  const result=rpg.arriveSchedule(view.current.ticket);
  if(!result.ok){fail(result.message||result.reason);return;}
  if(view.step?.kind==='patrol')field.setScheduleDrive();
  saveSoon();return;
 }
 if(view.current?.phase==='work'){
  if(!field?.active||field.zone!==zone){fail('已离开野外现场，排程暂停；已取得击杀保留。');return;}
  if(field.simulation.state.phase!=='playing'){fail('现场未在运行，排程暂停；按P继续后可恢复。');return;}
  if(field.scheduleEntry!==true)field.setScheduleDrive();
 }
}
function fieldReturnTarget(view){
 if(!field?.active||field.isDungeon)return false;
 if(view.step?.kind==='return')return true;
 return (view.steps||[]).slice(0,view.index).some(step=>step.kind==='patrol'&&step.arg===field.zone);
}
function scheduleDoneReturn(plan){
 // Ownership is persisted in activeField.forSchedule; manual takeover clears it.
 if(!field?.active||field.isDungeon||field.scheduleEntry!==true)return;
 const sim=field.simulation.state;
 if(sim.phase!=='playing')return;
 if(sim.field.retreating||sim.field.retreatComplete)return;
 const last=plan.steps[plan.index-1];
 const completedField=!!last&&last.kind==='patrol'&&last.arg===field.zone&&!(plan.skipped||[]).includes(plan.index-1);
 if(completedField&&sim.auto){const result=field.returnForSchedule();if(result.ok){say(result.message);updateQueue();saveSoon();}return;}
 if(sim.auto)field.stopScheduleDrive();
}
function driveSchedule(){
 if(!ready||!rpg)return;
 const plan=rpg.game.state.schedule;
 const record=()=>{const p=rpg.game.state.schedule,stamp=JSON.stringify([p.status,p.index,p.current?.phase,p.current?.ticket,p.reason]);if(stamp!==scheduleStamp){scheduleStamp=stamp;saveSoon();scheduleUI?.render();}};
 if(plan.status!=='running'){releaseSchedulePath();if(plan.status==='done')scheduleDoneReturn(plan);record();return;}
 const view=rpg.scheduleView(),point=view.point;
 const fail=reason=>{pauseSchedule(reason);say(reason,true);scheduleUI?.render(true);record();};
 if(view.targetReason){fail(view.targetReason);return;}
 if(view.target&&view.target.zone!=='campus'){driveFieldSchedule(view,fail);record();return;}
 if(field?.active){
  if(fieldReturnTarget(view)){
   const sim=field.simulation.state;
   if(sim.phase!=='playing'){fail('现场未在运行，排程暂停；按P继续后可恢复撤离。');return;}
   if(field.scheduleEntry!==true||(!sim.field.retreating&&!sim.field.retreatComplete)){
    const result=field.returnForSchedule();
    if(!result.ok){fail(result.message||result.reason);return;}
    say(result.message);updateQueue();
   }
   record();return;
  }
  fail('请先安全撤回校园，再继续校园服务排程。');return;
 }
 if(!point||![point.x,point.z].every(Number.isFinite)){fail('排程服务目标已不存在。');return;}
 if(view.current?.phase==='travel'){
  if(ui.scheduleTravel?.ticket!==view.current.ticket){
   ui.queue.current=null;ui.queue.jobs=[];ui.queue.paused=false;ui.path=[];
   const path=Math.hypot(point.x-state.player.x,point.z-state.player.z)<=2.9?[]:findPath(state.player.x,state.player.z,point.x,point.z);
   if(!path){fail('找不到前往排程服务点的可行路线。');return;}
   ui.scheduleTravel={ticket:view.current.ticket,point,startDistance:pathLength(path)};ui.path=path;ui.mark=[point.x,3.3,point.z];ui.dirty=true;
  }
  if(Math.hypot(point.x-state.player.x,point.z-state.player.z)<=2.9){
   const ticket=ui.scheduleTravel.ticket;releaseSchedulePath();const result=rpg.arriveSchedule(ticket);
   if(!result.ok){if(rpg.game.state.schedule.status==='running')pauseSchedule(result.message||result.reason);say(result.message||result.reason,true);}
   saveSoon();
  }else if(!ui.path.length){fail('排程路线已中断，请处理后继续。');return;}
 }else{
  releaseSchedulePath();
  if(view.current?.phase==='work'&&(rpg.game.state.roomId!==view.target.room||Math.hypot(point.x-state.player.x,point.z-state.player.z)>3)){fail('已离开排程服务点，进度保留。');return;}
 }
 record();
}
function requestContainer(id,action){
 const c=owner(id),quote=rpg.containerQuote(id,action,{allowApproach:true});
 if(!quote.ok){say(quote.reason||quote.message,true);return;}
 stopActions();if(!accessible(c))enqueue({kind:'move',x:c.x,z:c.z,name:TXT.move+' / '+c.name});
 enqueue({kind:'container',container:id,operation:action,duration:quote.duration,name:(action==='unlock'?'撬锁':'搜刮')+' / '+c.name});ui.mark=[c.x,3.3,c.z];ui.dirty=true;
}
function startJob(job){
 job.elapsed=0;
 if(job.kind==='transfer'){const error=transferError(job.from,job.to,job.id,job.qty);if(error)throw Error(error);}
 if(job.kind==='use'){if(rpg.inventoryReason())throw Error(rpg.inventoryReason());if(!state.bag.some(x=>x.id===job.id))throw Error(TXT.missing);}
 if(job.kind==='service'){const reason=rpg.serviceTargetReason(job.room);if(reason)throw Error(reason);}
 if(job.kind==='container'){const quote=rpg.containerQuote(job.container,job.operation);if(!quote.ok)throw Error(quote.reason||quote.message);job.duration=quote.duration;}
 if(job.kind==='move'&&field?.active){const result=field.moveTo(job.x,job.z);if(!result.ok)throw Error(result.message);ui.path=field.path();job.startDistance=pathLength(ui.path);job.duration=1;ui.dirty=true;return;}
 if(job.kind==='move'){const path=findPath(state.player.x,state.player.z,job.x,job.z);if(!path)throw Error(TXT.noPath);ui.path=path;job.startDistance=pathLength(path);job.duration=1;ui.dirty=true;}
}
function queueTick(dt){
 const q=ui.queue;if(q.paused||field?.active&&field.simulation.state.phase==='paused')return;
 if(!q.current&&q.jobs.length){q.current=q.jobs.shift();try{startJob(q.current);}catch(e){q.current=null;q.jobs=[];say(e.message,true);updateQueue();return;}updateQueue();}
 const job=q.current;if(!job)return;
 if(job.kind==='move'){if(ui.path.length)return;}else{job.elapsed+=dt;if(job.elapsed<job.duration)return;}
 try{
  if(job.kind==='transfer')commitTransfer(job);if(job.kind==='use')commitUse(job.id);
  if(job.kind==='service'){const result=rpg.perform(job.room,job.run);if(!result.ok)throw Error(result.message||result.reason);rpgChanged(result);}
  if(job.kind==='container'){const result=rpg.operateContainer(job.container,job.operation);if(!result.ok)throw Error(result.reason||result.message);ui.container=job.container;show('bag');show('nearby');rpgChanged(result);}
  if(job.kind==='move'&&job.open){const c=owner(job.open);if(!accessible(c))throw Error(TXT.tooFar);ui.container=job.open;show('bag');show('nearby');renderInventories();say(TXT.completed+' / '+c.name);}
  if(job.kind==='move'&&!job.open)log(TXT.completed+' / '+TXT.move);
  q.current=null;if(!q.jobs.length)saveSoon();
 }catch(e){q.current=null;q.jobs=[];say(e.message,true);saveSoon();}
 updateQueue();
}
function updateQueue(){
 if(!$('#queue'))return;const q=ui.queue,job=q.current,paused=state.pausedRpgActivity,activity=rpg?.game.state.activity||paused?.activity,plan=rpg?.game.state.schedule;
 const planned=!job&&!q.jobs.length&&(plan?.status==='running'||plan?.status==='paused'&&plan.current&&(!activity||field?.active));
 if(planned){
  const view=rpg.scheduleView(),step=view.step;$('#queue').classList.remove('hidden');$('#pauseq').textContent=view.status==='paused'?TXT.resume:TXT.pause;
  $('#qname').textContent=(view.status==='paused'?'[已暂停] ':'')+view.label;
  $('#qdetail').textContent=view.status==='paused'?view.reason:view.phase+' · '+(view.returning?'正在撤离现场':view.point?.name||view.field?.name||'目标地点')+(view.current?.phase==='travel'&&Number.isFinite(view.distance)?' · '+view.distance.toFixed(1)+' m':'');
  let progress=0;
  if(view.current?.phase==='travel'&&ui.scheduleTravel)progress=1-pathLength(ui.path)/Math.max(1,ui.scheduleTravel.startDistance);
  else if(view.current?.phase==='work')progress=['scavenge','train','recover'].includes(step?.kind)?(view.units+view.progress)/step.count:step?.kind==='patrol'?view.units/step.count:view.progress;
  $('#qprogress').style.width=Math.max(0,Math.min(100,progress*100))+'%';
  $('#qnext').textContent=view.steps[view.index+1]?'后续 '+(view.steps.length-view.index-1)+' 步 / '+scheduleLabel(view.steps[view.index+1]):'最后一步 · Y编辑排程';return;
 }
 $('#queue').classList.toggle('hidden',!job&&!q.jobs.length&&!activity);
 $('#pauseq').textContent=(job||q.jobs.length?q.paused:!!paused)?TXT.resume:TXT.pause;
 if(!job){
  $('#qname').textContent=q.jobs[0]?.name||(activity?rpg.activityText():'');
  $('#qprogress').style.width=activity?Math.min(100,activity.progress/activity.duration*100)+'%':'0%';
  $('#qdetail').textContent=activity?serviceName(rpg.game.state.roomId,'校园活动'):'';
  $('#qnext').textContent=activity?'持续活动；移动或物品操作会中断。':'';return;
 }
 $('#qname').textContent=(q.paused?'[ '+TXT.pause+' ] ':'')+job.name;
 const dist=job.kind==='move'?pathLength(ui.path):0;
 $('#qdetail').textContent=job.kind==='move'?TXT.distance+' '+dist.toFixed(1)+' m':job.kind==='transfer'?owner(job.to)?.name||'目标已消失':job.kind==='service'?serviceName(job.room,'服务点不可用'):job.kind==='container'?owner(job.container)?.name||'容器已消失':TXT.character;
 $('#qprogress').style.width=100*Math.min(1,job.kind==='move'?1-dist/Math.max(1,job.startDistance):job.elapsed/job.duration)+'%';
 $('#qnext').textContent=q.jobs.length?'后续 '+q.jobs.length+' 项 / '+q.jobs[0].name:'无后续行动';
}
function defaultUse(i){if(!i)return;const d=DEFS[i.type];if(d.use)enqueue({kind:'use',id:i.id,duration:d.use==='read'?2.5:1.1,name:TXT.used+' '+d.name});else if(d.slot)toggleEquip(i);else say(d.desc)}function quickUse(type){const i=state.bag.find(i=>i.type===type);if(!i){say('\u80cc\u5305\u4e2d\u6ca1\u6709 '+DEFS[type].name,true);return}defaultUse(i)}
function commitUse(id){const i=state.bag.find(x=>x.id===id);if(!i)throw Error(TXT.missing);const result=rpg.consume(i);if(!result.ok)throw Error(result.message);rpgChanged(result)}
function toggleEquip(i){if(!DEFS[i.type].slot)return;stopActions();rpgChanged(rpg.equip(i))}
function itemMenu(e,i,side){
 if(!i)return;hideTooltip();const d=DEFS[i.type],name=rpg.itemName(i),from=ownerFor(side).id,to=side==='bag'?ui.container:'bag',locked=rpg.inventoryReason(),entries=[];
 if(side==='bag'&&d.use)entries.push({name:TXT.used,reason:locked,run:()=>defaultUse(i)});
 if(side==='bag'&&d.slot)entries.push({name:i.equipped?TXT.unequip:TXT.equip,reason:locked,run:()=>toggleEquip(i)});
 entries.push({name:TXT.transfer+' > '+owner(to).name,reason:transferError(from,to,i.id,i.qty),run:()=>queueTransfers(from,to,[{id:i.id,qty:i.qty}])});
 entries.push({name:'指定数量转移...',reason:locked||(i.equipped?TXT.equippedError:!accessible(owner(from))||!accessible(owner(to))?TXT.tooFar:''),run:()=>numberDialog(name,i.qty,n=>queueTransfers(from,to,[{id:i.id,qty:n}]))});
 entries.push({name:TXT.split,reason:locked||(i.equipped?TXT.equippedError:i.coreGear?'独立装备不能拆分。':i.qty<2?'至少需要2件物品。':''),run:()=>numberDialog(TXT.split+' / '+name,i.qty-1,n=>{
  stopActions();if(rpg.inventoryReason())return say(rpg.inventoryReason(),true);
  const source=owner(from),old=source?.items.find(x=>x.id===i.id);
  if(!old||old.qty<=n||old.coreGear)return say(TXT.missing,true);if(old.equipped)return say(TXT.equippedError,true);if(!accessible(source))return say(TXT.tooFar,true);if(source.locked||source.searched===false)return say('请先撬锁并搜刮容器。',true);
  old.qty-=n;source.items.push({...old,id:uid(),qty:n,equipped:false});rpg.capture();renderInventories();saveSoon();say(TXT.completed+' / '+TXT.split);
 })});
 if(side==='bag')entries.push({name:TXT.drop,reason:locked||(i.equipped?TXT.equippedError:''),run:()=>{
  if(rpg.inventoryReason())return say(rpg.inventoryReason(),true);
  const result=rpg.createGround();if(!result.ok)return say(result.reason||result.message,true);
  queueTransfers('bag',result.container.id,[{id:i.id,qty:i.qty}]);ui.dirty=true;
 }});
 entries.push({name:TXT.inspect,run:()=>infoDialog(name,rpg.itemDescription(i)+' / '+formatWeight(d.weight)+' / '+TXT.condition+' '+Math.ceil(i.dur)+'%')});
 const more=entries.splice(entries.findIndex(x=>x.name===TXT.split));entries.push({name:'更多操作',children:more});showMenu(e.clientX,e.clientY,name,entries);
}
function showMenu(x,y,title,entries){const m=$('#menu');m.innerHTML='<h4>'+esc(title)+'</h4>';m.classList.remove('hidden');function fill(parent,rows){rows.forEach(a=>{const b=document.createElement('button');b.setAttribute('role','menuitem');b.disabled=!!a.reason;b.innerHTML=esc(a.name)+(a.children?' <span style="float:right">&#8250;</span>':'')+(a.reason?'<small>'+esc(a.reason)+'</small>':'');parent.append(b);const expand=()=>{m.querySelectorAll('.submenu').forEach(el=>{if(!el.contains(b))el.remove()});if(!a.children)return;const sub=document.createElement('div');sub.className='submenu';sub.setAttribute('role','menu');m.append(sub);fill(sub,a.children);const r=b.getBoundingClientRect();sub.style.left=(r.right+sub.offsetWidth+8<innerWidth?r.right+5:Math.max(4,r.left-sub.offsetWidth-5))+'px';sub.style.top=Math.max(4,Math.min(r.top,innerHeight-sub.offsetHeight-8))+'px'};b.onpointerenter=()=>{if(parent===m||a.children)expand()};b.onclick=e=>{e.stopPropagation();if(a.reason)return;if(a.children){expand();return}closeMenu();a.run()};b.onkeydown=e=>{if(e.code==='ArrowRight'&&a.children){e.preventDefault();expand();m.querySelector('.submenu button')?.focus()}}})}fill(m,entries);m.style.left=Math.max(4,Math.min(x,innerWidth-m.offsetWidth-8))+'px';m.style.top=Math.max(4,Math.min(y,innerHeight-m.offsetHeight-8))+'px'}
function closeMenu(){$('#menu')?.classList.add('hidden')}function showTooltip(e,i){if(!i||ui.drag)return;const d=DEFS[i.type],t=$('#tooltip');t.innerHTML=`<div class="tiphead">${img(d.icon)}<strong>${esc(rpg.itemName(i))}</strong></div><div>${esc(rpg.itemDescription(i))}</div><div class="muted">${TXT.weight} ${formatWeight(d.weight)} / ${TXT.quantity} ${i.qty}</div><div class="muted">\u53f3\u952e\u67e5\u770b\u64cd\u4f5c</div>`;t.classList.remove('hidden');t.style.left=Math.max(6,Math.min(e.clientX+16,innerWidth-250))+'px';t.style.top=Math.max(6,Math.min(e.clientY+14,innerHeight-t.offsetHeight-9))+'px'}function hideTooltip(){clearTimeout(ui.tooltipTimer);$('#tooltip')?.classList.add('hidden')}
function numberDialog(title,max,fn){const d=$('#dialog');d.innerHTML=`<div class="dialog"><h3>${esc(title)}</h3><p>${TXT.quantity}: 1 - ${max}</p><input id="qtyinput" type="number" min="1" max="${max}" step="1" value="${Math.max(1,Math.floor(max/2))}"><div class="buttons"><button id="dialogcancel">${TXT.cancel}</button><button id="dialogok">${TXT.confirm}</button></div></div>`;d.classList.remove('hidden');$('#qtyinput').focus();$('#qtyinput').select();$('#dialogcancel').onclick=()=>d.classList.add('hidden');$('#dialogok').onclick=()=>{const n=+$('#qtyinput').value;if(!Number.isInteger(n)||n<1||n>max){$('#qtyinput').setCustomValidity('1 - '+max);$('#qtyinput').reportValidity();return}d.classList.add('hidden');fn(n)}}
function infoDialog(title,text,action){const d=$('#dialog');d.innerHTML=`<div class="dialog"><h3>${esc(title)}</h3><p>${esc(text)}</p><div class="buttons"><button id="dialogcancel">${TXT.close}</button>${action?`<button id="dialogok">${TXT.confirm}</button>`:''}</div></div>`;d.classList.remove('hidden');$('#dialogcancel').onclick=()=>d.classList.add('hidden');if(action)$('#dialogok').onclick=()=>{d.classList.add('hidden');action()}}
function renderCharacter(){
 const el=ui.windows.character.querySelector('.body'),p=state.player,core=rpg.game.state;
 el.innerHTML=`<div class="tabs">${['health','equipment','attributes','skills'].map(t=>`<button data-tab="${t}" class="${t===ui.charTab?'active':''}">${TXT[t]}</button>`).join('')}</div><div class="sheet"></div>`;
 el.querySelector('.tabs').onclick=e=>{if(e.target.dataset.tab){ui.charTab=e.target.dataset.tab;renderCharacter();}};
 const sheet=el.querySelector('.sheet'),adapted=rpg.characterSheet(ui.charTab,esc);if(adapted!==null){sheet.innerHTML=adapted;return;}
 if(ui.charTab==='health'){
  const health=field?.isDungeon?field.simulation.state:core;
  const injured=rpg.game._time<core.risk.injuryUntil;
  sheet.innerHTML=`<div class="sectionlabel">${esc(core.name)} / ${TXT.health}</div><div class="healthbody"><div class="silhouette"><span class="head"></span><span class="torso"></span><span class="arm left"></span><span class="arm right"></span><span class="leg left"></span><span class="leg right"></span></div><div class="details"><p>${field?.isDungeon?'本局生命':'生命'} <b>${Math.ceil(health.hp)} / ${health.maxHp}</b></p><div class="bar red"><i style="width:${p.health}%"></i></div><p class="${injured?'warning':'muted'}">${field?.isDungeon?'副本状态；角色物品保持锁定，局内包扎见V。':injured?'重伤恢复剩余 '+Math.ceil((core.risk.injuryUntil-rpg.game._time)/1000)+' 秒':core.hp<core.maxHp?'生命未满，可治疗或休整。':'生命状态良好。'}</p><p class="muted">污染暴露 ${p.infection}%</p><button id="treat">使用医疗补给</button></div></div><div class="sectionlabel">生存状态</div>${[['饱食度',p.food,100],['水分',p.water,100],['体力',core.energy,core.maxEnergy]].map(([n,v,max])=>`<div class="statrow"><span>${n}</span><div style="width:65%"><small>${Math.round(v)} / ${max}</small><div class="bar"><i style="width:${v/max*100}%"></i></div></div></div>`).join('')}`;
  const supply=state.bag.find(i=>['bandage','medkit'].includes(i.type));sheet.querySelector('#treat').onclick=()=>defaultUse(supply);
  sheet.querySelector('#treat').disabled=core.hp>=core.maxHp||!supply||!!rpg.inventoryReason();
 }
 if(ui.charTab==='equipment'){
  sheet.innerHTML='<div class="sectionlabel">'+TXT.equipment+' / 耐久度</div>'+[['weapon','主手'],['body','防护'],['pack','背包']].map(([slot,label])=>{
   const i=state.bag.find(i=>i.equipped&&DEFS[i.type].slot===slot);
   return `<div class="statrow">${i?img(DEFS[i.type].icon):'<span style="width:30px"></span>'}<div class="grow"><small>${label}</small><div>${i?esc(rpg.itemName(i)):'空'}</div>${i?`<div class="bar"><i style="width:${i.dur}%"></i></div>`:''}</div>${i?`<small>${Math.ceil(i.dur)} / ${i.coreGear?.maxDurability||100}</small><button data-unequip="${i.id}" ${rpg.inventoryReason()?'disabled':''}>${TXT.unequip}</button>`:''}</div>`;
  }).join('')+'<p class="muted">右键背包物品可更换装备；实例装备的品质、词条与强化保留。</p>';
  sheet.onclick=e=>{const i=state.bag.find(i=>i.id===e.target.dataset.unequip);if(i)toggleEquip(i);};
 }
}
function renderBuildings(){if(field?.active){ui.windows.buildings.querySelector('.body').innerHTML='<div class="sheet"><p class="muted">当前位于野外。V查看现场设施，M查看当前区域；安全返校后再查看校园建筑。</p></div>';return;}const body=ui.windows.buildings.querySelector('.body');body.innerHTML='<div class="weightline"><span>\u5357\u533a\u8865\u5efa</span><b>10 / 10</b></div><div class="sheet" style="padding:0">'+LAYOUT.buildings.map(b=>`<div class="buildingrow"><span><b>${buildingName(b)}</b><small>${b.floors} ${TXT.floor} / ${Math.round(b.w)} x ${Math.round(b.d)}</small></span><button data-focus="${b.id}">${TXT.focus}</button><button data-walk="${b.id}">${TXT.walk}</button></div>`).join('')+'</div><footer><span class="muted">\u697c\u53f7\u4e3a\u53c2\u8003\u9879\u76ee\u7f16\u53f7</span></footer>';body.onclick=e=>{const id=e.target.dataset.focus||e.target.dataset.walk,b=LAYOUT.buildings.find(b=>b.id===id);if(!b)return;if(e.target.dataset.focus)focusBuilding(b);else moveTo(b.entrance[0],b.entrance[2],buildingName(b))}}
function renderLog(){const body=ui.windows.log.querySelector('.body'),scroll=body.querySelector('.sheet')?.scrollTop||0;body.innerHTML='<div class="sheet"><div class="sectionlabel">角色记录</div>'+[...rpg.game.state.logs].reverse().map(l=>`<div class="logentry ${l.kind==='danger'?'warning':''}"><time>${esc(new Date(l.time).toLocaleTimeString('zh-CN',{hour12:false}))}</time>${esc(l.text)}</div>`).join('')+'<div class="sectionlabel">场景与操作</div>'+state.logs.map(l=>`<div class="logentry ${l.error?'warning':''}"><time>${esc(l.t)}</time>${esc(l.text)}</div>`).join('')+'</div>';body.querySelector('.sheet').scrollTop=scroll;}
// In-memory preview survives settings re-render; seq only invalidates on new select, clear or cancel.
const importPreview={seq:0,status:'idle',file:'',bytes:0,result:null,message:'',prepared:null};
function importSizeText(bytes){return bytes>=1048576?(bytes/1048576).toFixed(1)+' MB':Math.max(1,Math.round(bytes/1024))+' KB'}
function importReportLine(box,text,className){const line=document.createElement('div');if(className)line.className=className;line.textContent=text;box.append(line);return line}
function importReportStat(box,name,value,className){const row=document.createElement('div');row.className='statrow';const label=document.createElement('span');label.textContent=name;const val=document.createElement('b');val.textContent=value;if(className)val.className=className;row.append(label,val);box.append(row);return row}
function renderImportPreview(){
 const box=$('#importreport');if(!box)return;
 box.textContent='';
 const p=importPreview;if(p.status==='idle')return;
 if(p.file)importReportLine(box,'文件：'+p.file+(p.bytes?' · '+importSizeText(p.bytes):''),'muted');
 if(p.status==='reading'){importReportLine(box,'正在读取文件并调用候选解析；尚未导入。');return}
 if(p.status==='blocked'||p.status==='read_failed'){importReportLine(box,p.message,'warning');return}
 if(p.status==='cancelled'){importReportLine(box,p.message,'muted');return}
 const result=p.result;if(!result){importReportLine(box,'没有可显示的预览结果。','warning');return}
 if(!result.ok){
  importReportLine(box,'预览失败 · '+result.error.code,'warning');
  importReportLine(box,result.error.message);
  importReportLine(box,'位置：'+result.error.path,'muted');
  return;
 }
 importReportLine(box,result.ready?'结构预检通过 · 尚未导入':'结构预检未就绪 · 尚未导入',result.ready?'':'warning');
 importReportStat(box,'解析结果','成功');
 importReportStat(box,'结构预检',result.ready?'通过（未导入）':'未就绪（未导入）',result.ready?'':'warning');
 for(const text of result.summary.lines){if(!text.startsWith('未就绪：'))importReportLine(box,text)}
 if(result.summary.containers.length){
  importReportLine(box,'容器（只读预览）','sectionlabel');
  for(const item of result.summary.containers)importReportStat(box,item.name,item.items+' 行物品 · '+(item.unboundedCapacity?'容量不限':'容量 '+item.capacity));
 }
 if(result.summary.field)importReportStat(box,'当前远征',result.summary.field.zone+(result.summary.field.paused?' · 暂停':''));
 if(result.summary.dungeon.pending)importReportStat(box,'副本记录',[result.summary.dungeon.run?'Run':'',result.summary.dungeon.result?'Result':''].filter(Boolean).join(' / ')||'无内嵌 Run/Result');
 if(result.summary.dungeon.pending)importReportLine(box,'待结算副本：存在凭证，需专门流程处理；预览不提供恢复、结算或奖励，也不会清除 RUN/RESULT。','warning');
 if(result.gaps.length){
  importReportLine(box,'未就绪缺口','sectionlabel');
  for(const item of result.gaps){importReportLine(box,item.code+'：'+item.message,'warning');importReportLine(box,'位置：'+item.path,'muted')}
 }
 if(result.warnings.length){
  importReportLine(box,'兼容提示','sectionlabel');
  for(const item of result.warnings){importReportLine(box,item.code+'：'+item.message);importReportLine(box,'位置：'+item.path,'muted')}
 }
 importReportLine(box,'解析字节：'+((result.source&&Number.isFinite(result.source.bytes))?result.source.bytes:p.bytes)+' · 模块上限：'+result.limits.maxBytes+' 字节（本模块资源上限）','muted');
 renderRestorePanel(box);
}
function restoreResultDialog(title,lines,actions){
 const d=$('#dialog');if(!d)return;
 d.textContent='';
 const wrap=document.createElement('div');wrap.className='dialog';
 const heading=document.createElement('h3');heading.textContent=title;
 const body=document.createElement('p');body.textContent=(lines||[]).filter(Boolean).join(' ');
 const bar=document.createElement('div');bar.className='buttons';
 for(const action of actions||[]){const button=document.createElement('button');button.textContent=action.label;button.onclick=()=>{d.classList.add('hidden');if(action.run){try{action.run();}catch(error){notify(error&&error.message?error.message:String(error),true);}}};bar.append(button);}
 wrap.append(heading,body,bar);d.append(wrap);d.classList.remove('hidden');
}
function restoreBlockReason(){
 if(restoreTransition)return '已有恢复转换在进行，页面保持冻结。';
 if(!ready||loadFailure)return loadFailure||'页面尚未就绪，不能确认恢复。';
 if(document.hidden)return '页面在后台，未提交恢复；请回到页面后重试。';
 if(field?.active||field?.isDungeon)return '当前仍在野外或副本场景；请先安全撤回校园再确认恢复。';
 if(rpg?.game?.state.pendingDungeon)return '角色仍有待结算副本；请先结算或撤离，未提交恢复。';
 if(rpg?.suspendedSave)return '页面仍有后台挂起快照；请先恢复页面状态，未提交恢复。';
 return '';
}
function restoreTicketReason(ticket){
 const p=importPreview;
 if(!ticket||ticket.ok!==true)return '准备票据无效，请重新准备。';
 if(p.prepared!==ticket)return '该准备票据已失效（已放弃或已被替换），请重新准备后再确认。';
 if(ticket.seq!==p.seq||p.status!=='parsed'||!p.result?.ok||p.result.ready!==true)return '候选文件或票据已变化，请重新准备。';
 const pos=ticket.state?.player;
 if(!pos||![pos.x,pos.z].every(Number.isFinite))return '候选角色缺少有效的校园位置；未移动或复活角色。';
 if(!isFree(pos.x,pos.z))return '候选角色的校园位置不可通行；未移动或复活角色。';
 return '';
}
function exportRestoreSnapshot(){
 if(!restoreTransition?.snapshot)return;
 try{exportCampusSession(restoreTransition.snapshot);}catch(error){notify('导出本页旧快照失败：'+(error&&error.message?error.message:String(error)),true);}
}
function reloadFrozenPage(title,lines){
 try{location.reload();setTimeout(()=>{if(restoreTransition)restoreFrozen(title,lines);},1200);}catch(error){notify('重新载入失败：'+(error&&error.message?error.message:String(error)),true);restoreFrozen(title,lines);}
}
function restoreFrozen(title,lines){
 restoreResultDialog(title,lines,[{label:'重新载入',run:()=>reloadFrozenPage(title,lines)},{label:'导出本页旧快照',run:()=>{exportRestoreSnapshot();restoreFrozen(title,lines);}},{label:'保持冻结'}]);
}
function restoreReload(){
 if(!restoreTransition||restoreTransition.reloaded)return;
 restoreTransition.reloaded=true;
 reloadFrozenPage('恢复已提交，但页面未自动重载',['校园主档已写入新角色，本页保持冻结，旧内存不会覆盖新档。','请手动重新载入；如仍需保留本页旧快照，可先导出。']);
}
function runCampusRestore(ticket){
 const reason=restoreBlockReason()||restoreTicketReason(ticket);
 if(reason){notify(reason,true);return;}
 let snapshot;
 try{snapshot=rpg.snapshotForExport();}catch(error){notify('无法取得当前校园快照，未提交：'+(error&&error.message?error.message:String(error)),true);return;}
 if(saveTimer){clearTimeout(saveTimer);saveTimer=null;}
 restoreTransition={phase:'committing',seq:ticket.seq,expectedEpoch:pageCampusEpoch,snapshot,reloaded:false,result:null};
 let result;
 try{result=commitCampusRestore({storage:localStorage,prepared:ticket,currentState:snapshot,expectedEpoch:pageCampusEpoch,now:Date.now()});}
 catch(error){result={ok:false,status:'uncertain',message:'提交调用异常，状态不确定，未自动回滚：'+(error&&error.message?error.message:String(error))};}
 restoreTransition.result=result;
 if(result.status==='committed'){restoreTransition.phase='committed';restoreReload();return;}
 if(result.status==='uncertain'){restoreTransition.phase='uncertain';restoreFrozen('恢复状态不确定',['提交结果无法确认，本页已冻结，旧内存不会覆盖磁盘。',result.message,result.backupKey?'备份键：'+result.backupKey:'','请先核对磁盘与备份，再选择重新载入或导出本页旧快照。']);return;}
 if(result.status==='not-committed'&&result.canResume===true){
  restoreTransition=null;lastTick=performance.now();importPreview.prepared=null;
  say('恢复未提交：'+result.message,true);renderImportPreview();
  restoreResultDialog('恢复未提交',[result.message,result.backupKey?'备份键：'+result.backupKey:'',result.backupKey?'旧角色与校园主档未改变；备份键已保留，请按需检查。':'旧角色与校园主档未改变。','页面时钟与写入已恢复；请重新准备后再确认。'],[{label:'知道了'}]);
  return;
 }
 restoreTransition.phase='not-committed-held';
 restoreFrozen('恢复未提交，但本页写入权无法确认',[result.message,result.backupKey?'备份键：'+result.backupKey:'','本次未提交，但不能确认本页仍可继续写入；本页保持冻结，旧内存不会覆盖磁盘。','请重新载入或先导出本页旧快照，再检查磁盘/备份后处理。']);
}
function prepareImportRestore(){
 const p=importPreview;
 if(restoreTransition)return notify('恢复转换进行中，页面已冻结。',true);
 if(p.status!=='parsed'||!p.result?.ok||p.result.ready!==true)return notify('只有结构预检通过的候选才能准备恢复。',true);
 if(p.prepared?.ok)return notify('该候选已准备好，请在下方确认恢复。');
 let prepared;
 try{prepared=prepareCampusRestore(p.result,{now:Date.now()});}
 catch(error){prepared={ok:false,message:'准备调用失败：'+(error&&error.message?error.message:String(error)),gaps:[],warnings:[]};}
 prepared.seq=p.seq;p.prepared=prepared;renderImportPreview();
 if(!prepared.ok)notify('准备未通过：'+prepared.message,true);
}
function confirmImportRestore(){
 const p=importPreview,ticket=p.prepared,reason=restoreBlockReason()||restoreTicketReason(ticket);
 if(reason){notify(reason,true);if(ticket&&ticket.ok!==true)p.prepared=null;renderImportPreview();return;}
 const detail=Array.isArray(ticket.summary?.lines)?ticket.summary.lines.filter(line=>typeof line==='string'&&line.trim()):[];
 if(!detail.length)detail.push('本次准备摘要不可用，无法据此判断离线结算或收益；请重新准备后核对。');
 const text=[
  '将用候选角色替换当前校园主档；提交前先写唯一新备份键，迁移前角色与独立 RUN/RESULT 不写不清。',
  '离线收益沿用原角色导入政策：按存档时间补算最多 8 小时，费用、风险与派遣沿原规则。',
  ...detail,
  '活动野外、待结算副本与独立 RUN/RESULT 不在本片恢复范围。请先关闭其他校园页面；确认前不改实时角色，确认后页面冻结并在结束时重载一次。',
 ].join('\n');
 infoDialog('确认恢复校园角色',text,()=>runCampusRestore(ticket));
 const body=$('#dialog')?.querySelector('.dialog p');
 if(body){body.style.maxHeight='calc(100vh - 190px)';body.style.overflowY='auto';body.style.whiteSpace='pre-line';}
}
function renderRestoreWarnings(box,warnings){
 if(!Array.isArray(warnings)||!warnings.length)return;
 importReportLine(box,'兼容提示','sectionlabel');
 for(const item of warnings){
  const code=item&&item.code?item.code:'warning';
  const message=item&&item.message?item.message:'未提供说明';
  const path=item&&item.path?item.path:'$';
  importReportLine(box,code+'：'+message,'muted');
  importReportLine(box,'位置：'+path,'muted');
 }
}
function renderRestorePanel(box){
 const p=importPreview;if(p.status!=='parsed'||!p.result?.ok||p.result.ready!==true)return;
 const prep=p.prepared;
 if(prep&&prep.ok===true){
  importReportLine(box,'确认恢复准备','sectionlabel');
  for(const line of prep.summary?.lines||[])importReportLine(box,line);
  renderRestoreWarnings(box,prep.warnings);
  importReportLine(box,'准备只使用候选副本；确认前不会改动实时角色。确认后页面冻结，先写备份再提交校园主档。','muted');
  const row=document.createElement('div');row.className='toolbar';
  const confirm=document.createElement('button');confirm.textContent='确认恢复';confirm.onclick=confirmImportRestore;
  const discard=document.createElement('button');discard.textContent='放弃准备';discard.onclick=()=>{p.prepared=null;renderImportPreview();};
  row.append(confirm,discard);box.append(row);return;
 }
 if(prep&&prep.ok!==true){
  importReportLine(box,'准备未通过','sectionlabel');
  importReportLine(box,prep.message,'warning');
  for(const item of prep.gaps||[]){importReportLine(box,item.code+'：'+item.message,'warning');importReportLine(box,'位置：'+item.path,'muted');}
  renderRestoreWarnings(box,prep.warnings);
 }
 const row=document.createElement('div');row.className='toolbar';
 const prepare=document.createElement('button');prepare.textContent=prep?'重新准备恢复':'准备恢复';prepare.onclick=prepareImportRestore;
 row.append(prepare);box.append(row);
 importReportLine(box,'准备会构造一次候选角色并执行原最多 8 小时离线，不改实时角色；活动野外/副本不在本片恢复范围。确认前请关闭其他校园页面；旧版本页面不遵守 epoch，无法强并发保护。','muted');
}
async function previewImportFile(file){
 const seq=++importPreview.seq;
 importPreview.status='reading';importPreview.file=file.name||'（未命名文件）';importPreview.bytes=Number.isFinite(file.size)?file.size:0;importPreview.result=null;importPreview.message='';importPreview.prepared=null;
 renderImportPreview();
 if(file.size>CAMPUS_IMPORT_LIMITS.maxBytes){
  if(seq!==importPreview.seq)return;
  importPreview.status='blocked';importPreview.message='文件 '+importSizeText(file.size)+' 超过预览读取上限 '+importSizeText(CAMPUS_IMPORT_LIMITS.maxBytes)+'；未读取、未解析，原文件未被修改。';renderImportPreview();return;
 }
 let text;
 try{text=await file.text()}catch(error){
  if(seq!==importPreview.seq)return;
  importPreview.status='read_failed';importPreview.message='读取文件失败：'+(error&&error.message?error.message:String(error));renderImportPreview();return;
 }
 if(seq!==importPreview.seq)return;
 let result;
 try{result=parseCampusImport(text)}catch(error){result={ok:false,error:{code:'preview_failed',message:'候选解析调用失败：'+(error&&error.message?error.message:String(error)),path:'$'}}}
 if(seq!==importPreview.seq)return;
 importPreview.result=result;importPreview.status='parsed';renderImportPreview();
}
function clearImportPreview(){
 importPreview.seq++;importPreview.status='idle';importPreview.file='';importPreview.bytes=0;importPreview.result=null;importPreview.message='';importPreview.prepared=null;
 const input=$('#importfile');if(input)input.value='';
 renderImportPreview();
}
function mountImportPreview(body){
 const section=document.createElement('div');
 section.innerHTML='<div class="sectionlabel">导入预览</div><div class="toolbar" style="padding:0 0 7px;border-bottom:0"><button id="importpick">预览导入文件</button><button id="importclear">清除预览</button><input id="importfile" type="file" accept="application/json,.json" hidden></div><p class="muted" style="line-height:1.7">先准备候选（不改实时角色），再确认写入；确认前会再校验页面、场景与票据。活动野外/待结算副本不在本片恢复范围；确认后页面冻结并重载一次。</p><div id="importreport"></div>';
 (body.querySelector('.sheet')||body).append(section);
 const input=$('#importfile'),pick=$('#importpick'),clear=$('#importclear');
 if(!input||!pick||!clear)return;
 pick.onclick=()=>{input.value='';input.click()};
 clear.onclick=clearImportPreview;
 input.onchange=()=>{const file=input.files&&input.files[0];input.value='';if(file)previewImportFile(file)};
 input.addEventListener('cancel',()=>{clearImportPreview();importPreview.status='cancelled';importPreview.message='已取消选择，未读取新文件。';renderImportPreview()});
 renderImportPreview();
}
function renderSettings(){const b=ui.windows.settings.querySelector('.body');b.innerHTML=`<div class="sheet"><div class="sectionlabel">\u753b\u9762\u4e0e\u58f0\u97f3</div>${[['labels','\u5efa\u7b51\u6807\u7b7e'],['shadows','\u573a\u666f\u9634\u5f71'],['sound','\u64cd\u4f5c\u97f3\u6548']].map(([id,n])=>`<label class="statrow"><span>${n}</span><input type="checkbox" data-option="${id}" ${state.options[id]?'checked':''}></label>`).join('')}<div class="sectionlabel">\u6e32\u67d3\u73af\u5883</div><p>${renderer.name}</p><p class="muted" style="line-height:1.7">${renderer instanceof SoftwareRenderer?'\u6d4f\u89c8\u5668\u672a\u63d0\u4f9b WebGL\uff0c\u6b63\u5728\u4f7f\u7528 CPU \u4e09\u7ef4\u517c\u5bb9\u663e\u793a\u3002\u955c\u5934\u79fb\u52a8\u65f6\u7684\u6d41\u7545\u5ea6\u4f4e\u4e8e GPU \u6a21\u5f0f\u3002':'\u5b9e\u65f6\u4e09\u7ef4\u6a21\u578b\u6e32\u67d3\u3002'}<br>${renderer.model.triangles.toLocaleString()} triangles</p><div class="sectionlabel">\u672c\u5730\u6570\u636e</div><div style="display:flex;gap:6px;margin-bottom:10px"><button id="savegame">${TXT.save}</button><button id="layoutreset">${TXT.restoreLayout}</button></div><button id="resetgame">${TXT.reset}</button><div class="sectionlabel">角色档案</div><div style="display:flex;gap:6px;flex-wrap:wrap"><button id="exportsession">导出校园存档</button><button id="exportlegacy" ${legacySaveAvailable()?'':'disabled'}>导出迁移前角色</button></div><p class="muted">迁移前角色独立保留，不会被此页面的重置操作覆盖。</p><p class="muted">\u5b58\u6863\u4ec5\u4fdd\u5b58\u5728\u5f53\u524d\u6d4f\u89c8\u5668\uff0c\u4e0d\u4e0a\u4f20\u4efb\u4f55\u6570\u636e\u3002</p></div>`;b.querySelectorAll('[data-option]').forEach(c=>c.onchange=()=>{state.options[c.dataset.option]=c.checked;renderer.shadows=state.options.shadows;saveSoon();ui.dirty=true});$('#exportsession').onclick=()=>{try{exportCampusSession(rpg.snapshotForExport());}catch(error){say('导出失败，未清除记录：'+error.message,true)}};$('#exportlegacy').onclick=()=>{if(!exportLegacyCharacter())say('未找到迁移前角色存档',true)};$('#savegame').onclick=()=>{const saved=persist();say(saved?TXT.saved:loadFailure||TXT.notSaved,!saved)};$('#layoutreset').onclick=()=>{state.layouts={};const pos={bag:[78,136],nearby:[510,136],character:[innerWidth-448,182],buildings:[innerWidth-364,165],map:[175,115],log:[100,200],settings:[180,160],services:[innerWidth-600,118],schedule:[innerWidth-450,130],expedition:[innerWidth-600,125]};for(const[id,el]of Object.entries(ui.windows)){el.style.left=Math.max(0,pos[id][0])+'px';el.style.top=pos[id][1]+'px'}clampWindows();saveSoon()};$('#resetgame').onclick=()=>infoDialog(TXT.reset,'先备份当前校园角色，再重置校园进度；迁移前角色与模型文件不受影响。',resetCampus);mountImportPreview(b)}
function renderFieldMap(){
 const body=ui.windows.map.querySelector('.body'),sim=field.simulation;
 body.innerHTML='<div class="weightline"><span>'+esc(field.status())+'</span><b>N ↑</b></div><canvas class="mapcanvas"></canvas><footer><span class="muted">单击只定位镜头，不移动角色；V查看现场目标。</span></footer>';
 const c=body.querySelector('canvas');c.width=c.clientWidth;c.height=c.clientHeight;const g=c.getContext('2d'),scale=Math.min(c.width,c.height)/(field.isDungeon?200:96),ox=c.width/2,oz=c.height/2,X=x=>ox+x*scale,Z=z=>oz+z*scale;
 g.fillStyle='#29362c';g.fillRect(0,0,c.width,c.height);
 for(const o of sim.obstacles){g.fillStyle='#70796c';g.fillRect(X(o.x-o.w/2),Z(o.z-o.d/2),o.w*scale,o.d*scale);}
 for(const h of field.data.mechanics.hazards||[]){if(sim.state.field.objectives[h.disabledBy])continue;g.fillStyle=sim.state.field.electricActive?'#b56a6277':'#a8aa5c44';g.fillRect(X(h.x-h.w/2),Z(h.z-h.d/2),h.w*scale,h.d*scale);}
 const dot=(p,color,size)=>{g.fillStyle=color;g.beginPath();g.arc(X(p.x),Z(p.z),size,0,Math.PI*2);g.fill();};
 for(const t of field.data.mechanics.terminals||[])dot(t,sim.state.field.objectives[t.id]?'#84988b':'#d9d3a1',4);
 for(const site of sim.lootSites)if(site.availableAt<=sim.state.time)dot(site,'#92c3ab',3);
 for(const event of field.stories.events())if(!event.resolved)dot(event,'#d4bc80',4);
 for(const enemy of sim.state.enemies)if(enemy.hp>0)dot(enemy,enemy.boss?'#e8a878':'#b56a62',enemy.boss?5:2);
 dot(sim._initial.spawn,'#e7dfb3',5);dot(sim.state.player,'#f5f4db',4);
 c.onclick=e=>{const r=c.getBoundingClientRect();rig.target=[(e.clientX-r.left-ox)/scale,4,(e.clientY-r.top-oz)/scale];rig.follow=false;rig.height=86;rig.update();ui.dirty=true;};
}
function renderMap(){if(field?.active){renderFieldMap();return;}const body=ui.windows.map.querySelector('.body');body.innerHTML='<div class="weightline"><span>\u5357\u751f\u6d3b\u533a / \u5efa\u7b51\u4e0e\u9053\u8def\u793a\u610f</span><b>N &#8593;</b></div><canvas class="mapcanvas"></canvas><footer><span class="muted">\u5355\u51fb\u5b9a\u4f4d\u955c\u5934\uff0c\u4e0d\u4f1a\u4f20\u9001\u89d2\u8272</span></footer>';const c=body.querySelector('canvas');c.width=c.clientWidth;c.height=c.clientHeight;const g=c.getContext('2d'),x0=-225,z0=305,s=Math.min(c.width/510,c.height/230),ox=(c.width-510*s)/2,oy=(c.height-230*s)/2,X=x=>ox+(x-x0)*s,Z=z=>oy+(z-z0)*s;g.fillStyle='#29362c';g.fillRect(0,0,c.width,c.height);g.strokeStyle='#727b66';g.lineWidth=5;for(const x of[-203,-102,-18,61,158,261]){g.beginPath();g.moveTo(X(x),Z(325));g.lineTo(X(x),Z(510));g.stroke()}for(const z of[329,375,421,468,509]){g.beginPath();g.moveTo(X(z===329||z===509?-206:61),Z(z));g.lineTo(X(263),Z(z));g.stroke()}g.font='11px "Microsoft YaHei",sans-serif';g.textAlign='center';for(const b of LAYOUT.buildings){g.fillStyle=b.type==='dining'?'#9a967e':'#8e7061';g.fillRect(X(b.x-b.w/2),Z(b.z-b.d/2),b.w*s,b.d*s);g.fillStyle='#e7e5d8';g.fillText(b.type==='dining'?TXT.dining:b.id.slice(-2),X(b.x),Z(b.z)+4)}g.fillStyle='#e5ead0';g.beginPath();g.arc(X(state.player.x),Z(state.player.z),4,0,Math.PI*2);g.fill();c.onclick=e=>{const r=c.getBoundingClientRect();rig.target=[(e.clientX-r.left-ox)/s+x0,5,(e.clientY-r.top-oy)/s+z0];rig.follow=false;rig.height=145;rig.update();ui.dirty=true}}
function updateHUD(){if(!$('#carry')||!rpg)return;const p=state.player,s=rpg.game.state;$('#carry').textContent=weight(state.bag).toFixed(1)+' / '+rpg.capacity()+' kg';$('#hptext').textContent=field?.isDungeon?Math.ceil(field.simulation.state.hp)+'/'+field.simulation.state.maxHp:Math.ceil(s.hp)+'/'+s.maxHp;$('#statext').textContent=field?.active?Math.round(field.simulation.state.stamina)+'/100':Math.round(s.energy)+'/'+s.maxEnergy;$('#hpbar').style.width=p.health+'%';$('#stabar').style.width=(field?.active?field.simulation.state.stamina:p.stamina)+'%';$('#survivor b').textContent=s.name;$('#playerlabel').textContent=s.name+' · Lv.'+s.level;}
function fieldSceneChanged({resuming=false}={}){
 if(!resuming){ui.queue.current=null;ui.queue.jobs=[];ui.queue.paused=false;ui.selected={bag:new Set(),nearby:new Set()};}
 else if(ui.queue.current?.kind==='move'){ui.queue.jobs.unshift(ui.queue.current);ui.queue.current=null;}
 ui.path=[];ui.scheduleTravel=null;ui.mark=null;ui.keys.clear();
 const containers=rpg.visibleContainers();if(!resuming||!containers.some(c=>c.id===ui.container))ui.container=containers[0]?.id||'supply';closeMenu();hideTooltip();$('#worldlabels').innerHTML='';delete $('#worldlabels').dataset.scene;
 renderer.setModel(field.active?field.model:model);$('#world').dataset.zone=field.zone;
 $('#location').innerHTML=(field.active?(field.isDungeon?'运动场 · 回声副本':field.zone==='reactor'?'地下回声设施':'校外撤离废墟'):TXT.district)+'<br><span class="muted">'+(field.active?(field.isDungeon?'V 副本 / P 暂停':'V 远征 / P 暂停'):'CAMPUS / 安全区')+'</span>';
 $('#views [data-view="full"]').textContent=field.active?'全区':TXT.full;$('#views [data-view="south"]').textContent=field.active?'入场点':TXT.south;
 $('#engine').textContent=renderer.name+' / '+Math.round(renderer.model.triangles/1000)+'k TRI';
 if(field.active)ui.windows.buildings?.classList.add('hidden');if(!resuming)setView(field.active?'follow':'south');
 renderInventories();services?.render();fieldUI?.render();if(ui.windows.map&&!ui.windows.map.classList.contains('hidden'))renderMap();saveSoon();ui.dirty=true;
}
function resetCampus(){
 if(loadFailure||restoreTransition)return false;
 const next=initialState(),result=rpg.reset(next);if(!result.ok){say(result.message,true);return false;}
 state=next;stopActions();ui.container='supply';ui.selected={bag:new Set(),nearby:new Set()};ui.mark=null;
 persist();renderInventories();services.render();scheduleUI.render(true);setView('south');ui.dirty=true;say('已备份并重置校园存档；迁移前角色仍独立保留。');return true;
}
function suspendCampus(){
 if(restoreTransition)return;
 if(!rpg||rpg.suspendedSave)return;ui.keys.clear();if(ui.queue.current||ui.queue.jobs.length)ui.queue.paused=true;
 rpg.suspend();persist();
}
function handleVisibility(){
 if(restoreTransition)return;
 if(document.hidden){suspendCampus();return;}
 try{if(rpg?.resume()){lastTick=performance.now();if(rig?.follow){rig.target=[state.player.x,4,state.player.z];rig.update();}if(ready)rpgChanged();persist();if(ui.queue.current||ui.queue.jobs.length)say('后台收益已结算，行动队列保持暂停，请手动继续。');}}
 catch(error){loadFailure='场景恢复失败，已停止写入：'+error.message;ready=false;if(field)field.suspended=true;say(loadFailure,true);}
}
/* Navigation: bounded A* on the collision grid exported by build_model.py. */
class MinHeap{constructor(){this.a=[]}push(v){const a=this.a;let i=a.length;a.push(v);while(i){const p=(i-1)>>1;if(a[p][0]<=v[0])break;a[i]=a[p];i=p}a[i]=v}pop(){const a=this.a,out=a[0],v=a.pop();if(a.length){let i=0;while(i*2+1<a.length){let j=i*2+1;if(j+1<a.length&&a[j+1][0]<a[j][0])j++;if(a[j][0]>=v[0])break;a[i]=a[j];i=j}a[i]=v}return out}get length(){return this.a.length}}
function cellAt(x,z){return[Math.floor((x-nav.origin[0])/nav.cell),Math.floor((z-nav.origin[1])/nav.cell)]}function isFreeCell(x,y){return x>=1&&y>=1&&x<nav.width-1&&y<nav.height-1&&!nav.grid[y*nav.width+x]}function isFree(x,z){return isFreeCell(...cellAt(x,z))}
function nearestFree(x,z){const [gx,gy]=cellAt(x,z);if(isFreeCell(gx,gy))return[gx,gy];for(let r=1;r<=12;r++)for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){if(Math.max(Math.abs(dx),Math.abs(dy))!==r)continue;if(isFreeCell(gx+dx,gy+dy))return[gx+dx,gy+dy]}return null}
function lineClear(a,b){const d=Math.hypot(b[0]-a[0],b[1]-a[1]),steps=Math.ceil(d/(nav.cell*.35));for(let i=0;i<=steps;i++){const t=steps?i/steps:0;if(!isFree(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t))return false}return true}
function findPath(x,z,tx,tz){const s=nearestFree(x,z),t=nearestFree(tx,tz);if(!s||!t)return null;const world=([a,b])=>[nav.origin[0]+(a+.5)*nav.cell,nav.origin[1]+(b+.5)*nav.cell],goal=isFree(tx,tz)?[tx,tz]:world(t);if(lineClear([x,z],goal))return[goal];const W=nav.width,N=W*nav.height,start=s[1]*W+s[0],end=t[1]*W+t[0],cost=new Float32Array(N).fill(Infinity),parent=new Int32Array(N).fill(-1),closed=new Uint8Array(N),heap=new MinHeap();cost[start]=0;heap.push([0,start]);let expanded=0;const dirs=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];while(heap.length&&expanded++<120000){const[,id]=heap.pop();if(closed[id])continue;closed[id]=1;if(id===end){const ids=[];let q=end;while(q!==start&&q>=0){ids.push(world([q%W,Math.floor(q/W)]));q=parent[q]}ids.reverse();ids.push(goal);const smooth=[];let prev=[x,z],i=0;while(i<ids.length){let far=i;while(far+1<ids.length&&lineClear(prev,ids[far+1]))far++;smooth.push(ids[far]);prev=ids[far];i=far+1}return smooth}const cx=id%W,cy=Math.floor(id/W);for(const[dx,dy]of dirs){const nx=cx+dx,ny=cy+dy;if(!isFreeCell(nx,ny)||(dx&&dy&&(!isFreeCell(cx+dx,cy)||!isFreeCell(cx,cy+dy))))continue;const ni=ny*W+nx,nc=cost[id]+(dx&&dy?1.41421356:1);if(nc>=cost[ni])continue;cost[ni]=nc;parent[ni]=id;heap.push([nc+Math.hypot(nx-t[0],ny-t[1]),ni])}}return null}
function pathLength(path){let x=state.player.x,z=state.player.z,s=0;for(const p of path){s+=Math.hypot(p[0]-x,p[1]-z);[x,z]=p}return s}
function moveTo(x,z,name,open){stopActions();enqueue({kind:'move',x,z,name:TXT.move+' / '+(name||TXT.district),open});ui.mark=[x,3.3,z];ui.dirty=true}
function fieldInput(){
 let x=0,z=0;for(const[code,angle]of [['KeyW',Math.PI],['KeyS',0],['KeyA',-Math.PI/2],['KeyD',Math.PI/2]])if(ui.keys.has(code)){x+=Math.sin(rig.yaw+angle);z+=Math.cos(rig.yaw+angle);}
 return{x,z,sprint:ui.keys.has('ShiftLeft')};
}
function movePlayer(dt){if(field?.active){field.tick(dt,fieldInput());ui.path=field.path();if(rig.follow){rig.target=[state.player.x,4,state.player.z];rig.update();}ui.dirty=true;return true;}const p=state.player;let mx=0,mz=0,moved=false;if(ui.keys.size){if(ui.keys.has('KeyW')){mx-=Math.sin(rig.yaw);mz-=Math.cos(rig.yaw)}if(ui.keys.has('KeyS')){mx+=Math.sin(rig.yaw);mz+=Math.cos(rig.yaw)}if(ui.keys.has('KeyA')){mx-=Math.cos(rig.yaw);mz+=Math.sin(rig.yaw)}if(ui.keys.has('KeyD')){mx+=Math.cos(rig.yaw);mz-=Math.sin(rig.yaw)}}const len=Math.hypot(mx,mz);if(len){const speed=ui.keys.has('ShiftLeft')?8:5.6,dx=mx/len*speed*dt,dz=mz/len*speed*dt;const ox=p.x,oz=p.z;if(isFree(p.x+dx,p.z))p.x+=dx;if(isFree(p.x,p.z+dz))p.z+=dz;const d=Math.hypot(p.x-ox,p.z-oz);p.meters+=d;moved=d>.001}else if(ui.path.length&&!ui.queue.paused){let remaining=6.5*dt;while(ui.path.length&&remaining>0){const next=ui.path[0],d=Math.hypot(next[0]-p.x,next[1]-p.z);if(d<.06){ui.path.shift();continue}const step=Math.min(d,remaining),nx=p.x+(next[0]-p.x)/d*step,nz=p.z+(next[1]-p.z)/d*step;if(!isFree(nx,nz)){stopActions('\u8def\u7ebf\u88ab\u963b\u6321');break}p.x=nx;p.z=nz;p.meters+=step;remaining-=step;moved=true;if(step>=d)ui.path.shift()}}if(moved){ui.dirty=true;if(rig.follow){rig.target=[p.x,4,p.z];rig.update()}saveSoon()}return moved}
function setView(mode){rig.follow=mode==='follow';if(field?.active){const p=mode==='south'?field.simulation._initial.spawn:mode==='full'?{x:0,z:0}:state.player;rig.target=[p.x,4,p.z];rig.height=mode==='full'?(field.isDungeon?220:125):(field.isDungeon?65:86);rig.pitch=.91;}else if(mode==='full'){rig.target=[0,5,0];rig.height=1200;rig.yaw=0;rig.pitch=1.21}else if(mode==='south'){rig.target=[25,5,417];rig.height=295;rig.yaw=.22;rig.pitch=.91}else{rig.target=[state.player.x,4,state.player.z];rig.height=86;rig.pitch=.91}rig.update();$$('#views button').forEach(b=>b.classList.toggle('active',b.dataset.view===mode));ui.dirty=true}
function focusBuilding(b){rig.follow=false;rig.target=[b.x,9,b.z+5];rig.height=Math.max(90,b.w*.85,b.d*1.5);rig.yaw=.28;rig.pitch=.76;rig.update();ui.dirty=true;$('#status').textContent=buildingName(b)+' / '+b.floors+' '+TXT.floor+' / '+TXT.buildingInfo}
function fieldTargets(){
 if(!field?.active)return[];const sim=field.simulation,s=sim.state;
 return [...s.enemies.filter(o=>o.hp>0).map(obj=>({kind:'enemy',obj})),...sim.destructibles.filter(o=>!o.destroyed).map(obj=>({kind:'prop',obj})),...sim.lootSites.filter(o=>o.availableAt<=s.time&&(!o.requiresDestroyed||sim.destructibles.some(d=>d.id===o.requiresDestroyed&&d.destroyed))).map(obj=>({kind:'loot',obj})),...field.data.mechanics.terminals.map(obj=>({kind:'terminal',obj})),...field.stories.events().filter(event=>!event.resolved).map(obj=>({kind:'story',obj})),{kind:'exit',obj:{...sim._initial.spawn,name:'入场撤离点'}}];
}
function fieldWorldMenu(e,hit){
 if(hit.kind==='story'){const event=hit.obj;showMenu(e.clientX,e.clientY,event.name,[{name:distance(event)<=4.5?'打开调查选项':'靠近并调查',run:()=>rpgChanged(requestStory(event.id))},{name:TXT.mark,run:()=>{ui.mark=[event.x,3.3,event.z];ui.dirty=true;}}]);return;}
 const o=hit.obj,entries=[{name:'前往附近',run:()=>moveTo(o.x,o.z,o.name||'现场目标')}];
 if(hit.kind==='enemy')entries.push({name:'暂停并检查弱点',run:()=>{if(field.simulation.state.phase==='playing')rpgChanged(field.action('pause'));const d=describeEnemy(o,field.simulation.state.time);infoDialog(d.name,'生命 '+Math.ceil(d.hp)+' / '+d.maxHp+'；'+d.trait+'。'+d.counter+' 关闭后按P继续远征。');}});
 if(hit.kind==='prop')entries.push({name:'拆除 [F]',reason:distance(o)>5.5?'请先靠近。':'',run:()=>rpgChanged(field.action('smash',o.id))});
 if(hit.kind==='loot'||hit.kind==='terminal')entries.push({name:'交互 [R]',reason:distance(o)>(hit.kind==='terminal'?4.5:5.5)?'请先靠近。':'',run:()=>rpgChanged(field.action('interact',o.id))});
 entries.push({name:field.isDungeon?'撤离并结算副本':'撤往入场点',run:()=>{if(field.isDungeon)infoDialog('撤离并结算副本','没有通关记录则不发放通关奖励；生命、救援费与耐久按本局状态结算。',()=>rpgChanged(field.action('retreat')));else rpgChanged(field.action('retreat'));}});
 showMenu(e.clientX,e.clientY,o.name||'现场目标',entries);
}
function pickWorld(x,y){
 let best=null,bestT=Infinity,screenHit=null,screenDistance=Infinity;
 const ground=rig.ground(x,y),origin=V3.add(ground,V3.scale(rig.back,1800)),direction=V3.scale(rig.back,-1);
 const boxes=(field?.active?[]:LAYOUT.buildings).map(b=>({kind:'building',obj:b,min:[b.x-b.w/2,3,b.z-b.d/2],max:[b.x+b.w/2,b.h+5,b.z+b.d/2]}));
 const screenCandidate=(kind,obj,height)=>{const pp=rig.project([obj.x,height,obj.z]),d=Math.hypot(x-pp.x,y-pp.y);if(d<Math.max(12,12*100/rig.height)&&d<screenDistance){screenDistance=d;screenHit={kind,obj};}};
 for(const p of (field?.active?[]:Object.values(SERVICE_POINTS))){screenCandidate('service',p,5);boxes.push({kind:'service',obj:p,min:[p.x-.6,3.3,p.z-.4],max:[p.x+.6,5.7,p.z+.4]});}
 for(const c of rpg.visibleContainers()){screenCandidate('container',c,4);boxes.push({kind:'container',obj:c,min:[c.x-.9,3,c.z-.7],max:[c.x+.9,5.5,c.z+.7]});}
 for(const target of fieldTargets()){const o=target.obj;screenCandidate(target.kind,o,5);boxes.push({...target,min:[o.x-.8,3.25,o.z-.8],max:[o.x+.8,6.3,o.z+.8]});}
 if(screenHit)return screenHit;
 for(const box of boxes){let t0=0,t1=Infinity;for(let k=0;k<3;k++){if(Math.abs(direction[k])<1e-6){if(origin[k]<box.min[k]||origin[k]>box.max[k]){t1=-1;break;}}else{const a=(box.min[k]-origin[k])/direction[k],b=(box.max[k]-origin[k])/direction[k];t0=Math.max(t0,Math.min(a,b));t1=Math.min(t1,Math.max(a,b));}}if(t1>=t0&&t0<bestT){bestT=t0;best=box;}}
 return best||{kind:'ground',pos:ground};
}
function worldMenu(e){const hit=pickWorld(e.clientX,e.clientY);if(field?.active&&['enemy','prop','loot','terminal','story','exit'].includes(hit.kind)){fieldWorldMenu(e,hit);return;}if(hit.kind==='service'){const p=hit.obj;showMenu(e.clientX,e.clientY,p.name,[{name:'校园事务',run:()=>openService(p.id)},{name:'靠近并交谈',run:()=>requestService(p.id,game=>game.talk(game.getNpcStatus(p.id).name),'交谈')},{name:TXT.mark,run:()=>{ui.mark=[p.x,3.3,p.z];ui.dirty=true;}}]);}else if(hit.kind==='container'){const c=hit.obj,search=rpg.containerQuote(c.id,'search',{allowApproach:true}),unlock=rpg.containerQuote(c.id,'unlock',{allowApproach:true});showMenu(e.clientX,e.clientY,c.name,[{name:TXT.open,reason:accessible(c)?'':TXT.tooFar,run:()=>{ui.container=c.id;show('bag');show('nearby');renderInventories()}},{name:TXT.approach,run:()=>moveTo(c.x,c.z,c.name,c.id)},{name:accessible(c)?'搜刮物品':'靠近并搜刮',reason:search.ok?'':search.reason,run:()=>requestContainer(c.id,'search')},{name:accessible(c)?TXT.lockpick:'靠近并撬锁',reason:unlock.ok?'':unlock.reason,run:()=>requestContainer(c.id,'unlock')},{name:TXT.inspect,run:()=>infoDialog(c.name,(c.locked?'已上锁':c.searched===false?'尚未搜刮':c.items.length+' 组物品 / '+formatWeight(weight(c.items)))+' / '+TXT.distance+' '+distance(c).toFixed(1)+' m')},{name:TXT.mark,run:()=>{ui.mark=[c.x,3.3,c.z];ui.dirty=true;rpgChanged(rpg.markContainer(c.id));}}])}else if(hit.kind==='building'){const b=hit.obj;showMenu(e.clientX,e.clientY,buildingName(b),[{name:TXT.walk+' / \u5efa\u7b51\u5165\u53e3',run:()=>moveTo(b.entrance[0],b.entrance[2],buildingName(b))},{name:TXT.focus+' / \u805a\u7126\u955c\u5934',run:()=>focusBuilding(b)},{name:TXT.inspect,run:()=>infoDialog(buildingName(b),b.floors+' '+TXT.floor+' / '+TXT.buildingInfo)},{name:TXT.mark,run:()=>{ui.mark=b.entrance;ui.dirty=true;say(TXT.mark+' / '+buildingName(b))}}])}else showMenu(e.clientX,e.clientY,TXT.ground,[{name:TXT.move,run:()=>moveTo(hit.pos[0],hit.pos[2])},{name:TXT.mark,run:()=>{ui.mark=hit.pos;ui.dirty=true;say(TXT.mark)}}])}
function setupWorld(){const c=$('#world');let drag=null,suppress=false;c.onpointerdown=e=>{if(!ready)return;c.focus();closeMenu();hideTooltip();drag={x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,button:e.button,moved:false};c.setPointerCapture(e.pointerId)};c.onpointermove=e=>{if(!drag)return;const dx=e.clientX-drag.lastX,dy=e.clientY-drag.lastY;if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>4)drag.moved=true;if(drag.moved){if(drag.button===1||drag.button===2){rig.yaw-=dx*.006;rig.pitch=Math.max(.35,Math.min(1.48,rig.pitch+dy*.005));rig.follow=false}else rig.pan(dx,dy);rig.update();ui.dirty=true}drag.lastX=e.clientX;drag.lastY=e.clientY};c.onpointerup=e=>{if(!drag)return;suppress=drag.moved;if(!drag.moved&&drag.button===0){const hit=pickWorld(e.clientX,e.clientY);if(field?.active&&hit.kind==='story'){rpgChanged(requestStory(hit.obj.id));}else if(field?.active&&['enemy','prop','loot','terminal','exit'].includes(hit.kind)){moveTo(hit.obj.x,hit.obj.z,hit.obj.name||'现场目标');}else if(hit.kind==='service'){openService(hit.obj.id);requestService(hit.obj.id,game=>game.talk(game.getNpcStatus(hit.obj.id).name),'交谈');}else if(hit.kind==='container'){const o=hit.obj;if(accessible(o)){ui.container=o.id;show('bag');show('nearby');renderInventories()}else moveTo(o.x,o.z,o.name,o.id)}else if(hit.kind==='building'){const b=hit.obj;moveTo(b.entrance[0],b.entrance[2],buildingName(b))}else moveTo(hit.pos[0],hit.pos[2])}drag=null};c.onpointercancel=()=>drag=null;c.oncontextmenu=e=>{e.preventDefault();if(!suppress)worldMenu(e);suppress=false};c.addEventListener('wheel',e=>{e.preventDefault();rig.height=Math.max(35,Math.min(1500,rig.height*Math.exp(e.deltaY*.001)));rig.update();ui.dirty=true},{passive:false})}
function keyDown(e){if(!ready||restoreTransition)return;if(e.code==='Escape'){e.preventDefault();if(!$('#dialog').classList.contains('hidden'))return $('#dialog').classList.add('hidden');if(!$('#menu').classList.contains('hidden'))return closeMenu();const top=Object.values(ui.windows).filter(w=>!w.classList.contains('hidden')).sort((a,b)=>(+b.style.zIndex||0)-(+a.style.zIndex||0))[0];if(top){hideWindow(top);return}if(ui.queue.current||rpg.game.state.schedule.status==='running')stopActions(TXT.interrupted);return}if(e.target.closest('input,select,textarea')||!$('#dialog').classList.contains('hidden'))return;const shortcuts={KeyI:'bag',KeyC:'character',KeyM:'map',KeyB:'buildings',KeyJ:'log',KeyO:'settings',KeyT:'services',KeyY:'schedule',KeyV:'expedition'};if(shortcuts[e.code]&&!e.repeat){e.preventDefault();toggle(shortcuts[e.code]);return}if(field?.isDungeon&&!e.repeat&&e.code==='Enter'){e.preventDefault();rpgChanged(field.action('start'));return}if(field?.isDungeon&&!e.repeat&&field.simulation.state.phase==='upgrade'&&/^Digit[1-3]$/.test(e.code)){e.preventDefault();const choice=field.simulation.state.upgrades[+e.code.slice(-1)-1];if(choice)rpgChanged(field.action('upgrade',choice.id));return}const fieldKeys={KeyP:'pause',KeyG:'auto',KeyR:'interact',KeyF:'smash',KeyZ:'trap',KeyX:'turret',KeyH:'heal',Space:'dash'};if(field?.active&&fieldKeys[e.code]&&!e.repeat){e.preventDefault();rpgChanged(field.action(fieldKeys[e.code],null,fieldInput()));return}if(e.code==='KeyG'&&!e.repeat&&rpg.game.state.schedule.status==='running'){e.preventDefault();rpgChanged(pauseSchedule('快捷键暂停排程，进度保留。'));return}if(['KeyW','KeyA','KeyS','KeyD','ShiftLeft'].includes(e.code)){e.preventDefault();if(!e.repeat&&e.code!=='ShiftLeft')stopActions('\u624b\u52a8\u79fb\u52a8\u4e2d\u65ad\u884c\u52a8');ui.keys.add(e.code)}if((e.code==='KeyQ'||e.code==='KeyE')&&!e.repeat){rig.yaw+=(e.code==='KeyQ'?-.16:.16);rig.update();ui.dirty=true}if(/^Digit[1-5]$/.test(e.code)&&!e.repeat)quickUse(['knife','water','food','bandage','wrench'][+e.code.slice(-1)-1])}
function dynamicParts(){const p=state.player,parts=[],col=c=>c.map(v=>Math.pow(v/255,2.2)),step=ui.path.length||ui.keys.size?Math.sin(performance.now()*.012)*.2:0;const box=(x,y,z,w,h,d,c)=>parts.push(makeBox(x,y,z,w,h,d,col(c)));box(p.x,4.55,p.z,.72,1,.44,[102,122,105]);box(p.x,5.32,p.z,.46,.46,.43,[198,176,144]);box(p.x-.22,3.67,p.z+step,.25,.8,.3,[58,66,62]);box(p.x+.22,3.67,p.z-step,.25,.8,.3,[58,66,62]);box(p.x-.5,4.6,p.z,.22,.9,.25,[120,131,108]);box(p.x+.5,4.6,p.z,.22,.9,.25,[120,131,108]);box(p.x,4.55,p.z+.35,.6,.74,.25,[85,84,63]);for(const npc of (field?.active?[]:Object.values(SERVICE_POINTS))){box(npc.x,4.55,npc.z,.72,1,.44,npc.id==='clinic'?[152,159,142]:[118,126,112]);box(npc.x,5.32,npc.z,.46,.46,.43,[198,176,144]);box(npc.x-.22,3.67,npc.z,.25,.8,.3,[58,66,62]);box(npc.x+.22,3.67,npc.z,.25,.8,.3,[58,66,62]);}for(const c of rpg.visibleContainers()){box(c.x,4.1,c.z,1.6,1.7,.9,c.id==='medical'?[135,147,128]:[103,116,105]);box(c.x,4.8,c.z+.47,1.3,.12,.05,[196,198,178]);box(c.x,4.0,c.z+.48,.13,.34,.08,[205,205,185])}if(ui.mark){const[x,y,z]=ui.mark;box(x,3.35,z,1.8,.08,.12,[211,208,154]);box(x,3.35,z,.12,.08,1.8,[211,208,154])}for(const v of ui.path.slice(0,20))box(v[0],3.35,v[1],.55,.06,.55,[154,172,130]);if(field?.active)parts.push(...field.parts());return parts}
function updateLabels(){
 const place=(el,p)=>{const s=rig.project(p);el.style.left=s.x+'px';el.style.top=s.y+'px';el.style.display=s.x<65||s.x>innerWidth-12||s.y<85||s.y>innerHeight-25?'none':'';};
 const holder=$('#worldlabels');if(field?.active){const events=field.stories.events().filter(event=>!event.resolved),key=field.zone+':'+events.map(event=>event.id).join(',');if(holder.dataset.scene!==key){holder.dataset.scene=key;holder.innerHTML=events.map(event=>'<div class="worldlabel" data-story="'+esc(event.id)+'"><img alt="" src="'+ICONS.book+'" width="16" height="16" style="vertical-align:middle"> '+esc(event.name)+'</div>').join('');}holder.style.display=state.options.labels&&rig.height<200?'':'none';for(const el of holder.children){const event=events.find(event=>event.id===el.dataset.story);if(event)place(el,[event.x,5.4,event.z]);}place($('#playerlabel'),[state.player.x,6,state.player.z]);$('#compass').style.transform=`rotate(${-rig.yaw}rad)`;return;}delete holder.dataset.scene;if(!holder.children.length)holder.innerHTML=LAYOUT.buildings.map(b=>`<div class="worldlabel" data-b="${b.id}">${buildingName(b)} <span class="muted">${b.floors}F</span></div>`).join('')+Object.values(SERVICE_POINTS).map(p=>`<div class="worldlabel" data-service="${p.id}">${esc(p.name)}</div>`).join('');
 holder.style.display=state.options.labels&&rig.height<600?'':'none';
 for(const el of holder.children){const p=SERVICE_POINTS[el.dataset.service];if(p)place(el,[p.x,6.7,p.z]);else{const b=LAYOUT.buildings.find(b=>b.id===el.dataset.b);place(el,[b.x,b.h+7,b.z]);}}
 place($('#playerlabel'),[state.player.x,6,state.player.z]);$('#compass').style.transform=`rotate(${-rig.yaw}rad)`;
}
function tick(now){
 if(loadFailure||restoreTransition){requestAnimationFrame(tick);return;}
 const dt=Math.min(.12,(now-lastTick)/1000);lastTick=now;if(document.hidden){requestAnimationFrame(tick);return;}
 if(ui.scheduleTravel&&rpg.game.state.schedule.status!=='running')releaseSchedulePath();
 movePlayer(dt);queueTick(dt);driveSchedule();if(rpg.tick(state,dt)){renderInventories();if(!ui.windows.log.classList.contains('hidden'))renderLog();saveSoon();}driveSchedule();services.tick(dt);scheduleUI.tick(dt);fieldUI.tick(dt);
 if(field.active&&now-lastFieldSave>5000){lastFieldSave=now;saveSoon();}
 if(now-lastStats>220){updateHUD();updateQueue();if(field.isDungeon&&ui.charTab==='health'&&!ui.windows.character.classList.contains('hidden'))renderCharacter();if(field.active&&!ui.windows.map.classList.contains('hidden'))renderMap();if(!$('#toast').classList.contains('show'))$('#status').textContent=rpg.activityText();lastStats=now;}
 if(ui.dirty&&now-lastPaint>(renderer instanceof SoftwareRenderer?90:16)){rig.update();renderer.setDynamic(dynamicParts());renderer.render();updateLabels();lastPaint=now;ui.dirty=false;}
 requestAnimationFrame(tick);
}
async function inflate(b64,format){const a=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));return await new Response(new Blob([a]).stream().pipeThrough(new DecompressionStream(format))).arrayBuffer()}
async function boot(){shell();if(loadFailure)throw Error(loadFailure);rpg=new CampusRpgBridge(state,DEFS);if(document.hidden)suspendCampus();const canvas=$('#world');rig=new CameraRig(canvas);$('#loadtext').textContent='\u52a0\u8f7d\u6821\u56ed\u6a21\u578b...';model=parseModel(await loadCampusModel(value=>{const progress=$('#loading progress');if(progress){progress.max=1;progress.value=value;}}));nav={...LAYOUT.navigation,grid:new Uint8Array(await inflate(LAYOUT.navigation.data,'deflate'))};
 // Probe only on an expendable canvas; a 2D context cannot replace an existing WebGL context.
 const probe=document.createElement('canvas');let canGL=false;try{canGL=!!probe.getContext('webgl2')}catch{}if(canGL){$('#loadtext').textContent='\u521d\u59cb\u5316\u6e32\u67d3\u5f15\u64ce...';const three=await preferThree();try{renderer=three?new ThreeRenderer(canvas,model,rig):new OfflineRenderer(canvas,model,rig)}catch(e){console.warn('GPU renderer unavailable',e);const fresh=canvas.cloneNode();canvas.replaceWith(fresh);rig.canvas=fresh;renderer=new SoftwareRenderer(fresh,model,rig)}}else renderer=new SoftwareRenderer(canvas,model,rig);
 const metaResponse=await fetch(import.meta.env.BASE_URL+'assets/campus-meta.json');if(!metaResponse.ok)throw Error('副本投影元数据加载失败（HTTP '+metaResponse.status+'）。');
 const arena=createDungeonArena(model,nav,await metaResponse.json()),sp=arena.servicePoint,cell=nearestFree(sp.x,sp.z);if(!cell)throw Error('运动场服务点无法映射，未准备或扣票。');
 Object.assign(SERVICE_POINTS.stadium,isFree(sp.x,sp.z)?sp:{x:nav.origin[0]+(cell[0]+.5)*nav.cell,z:nav.origin[1]+(cell[1]+.5)*nav.cell});rpg.setLocationsReady();
 if(rpg.game.state.roomId==='stadium'&&rpg.game.state.activity&&distance(SERVICE_POINTS.stadium)>4.5){rpg.toggleActivityPause();rpg.note='运动场服务已映射到包内实际模型；原训练/排程进度保留，请抵达后继续。';}
 renderer.shadows=state.options.shadows;
 dungeonLedger=new CampusDungeonLedger(rpg,{storage:localStorage,writeCampus:writeCampusState,canWrite:()=>ready&&!loadFailure&&!restoreTransition,arena,notify:say,onSettled:()=>field.finishDungeon(),onPhase:phase=>{if(fieldUI&&['ready','upgrade','won','dead'].includes(phase)){fieldUI.tab='dungeon';show('expedition');}}});
 field=new CampusFieldSession(rpg,{sceneChanged:fieldSceneChanged,notify:say,dungeon:dungeonLedger,canAct:()=>ready&&!loadFailure&&!restoreTransition,onStoryOpen:()=>{ui.keys.clear();ui.path=[];ui.queue.current=null;ui.queue.jobs=[];ui.queue.paused=false;if(fieldUI){fieldUI.tab='investigate';show('expedition');}ui.dirty=true;saveSoon();}});const restored=field.restore();if(!restored.ok)throw Error(restored.message);setupWindows();setupWorld();setView(field.active?'follow':'south');$('#world').dataset.zone=field.zone;$('#engine').textContent=renderer.name+' / '+Math.round(renderer.model.triangles/1000)+'k TRI';renderer.setDynamic(dynamicParts());renderer.render();updateLabels();ready=true;if(!persist())say(loadFailure||TXT.notSaved,true);$('#loading').classList.add('hidden');lastTick=performance.now();ui.dirty=false;requestAnimationFrame(tick);window.EMBER={source:SOURCE_MANIFEST,get state(){return state},ui,model,rig,renderer,layout:LAYOUT,owner,weight,transferError,queueTransfers,stopActions,moveTo,findPath,isFree,show,setView,focusBuilding,renderInventories,refresh:()=>{ui.dirty=true},initialState,rpg,services,scheduleUI,field,fieldUI,dungeonLedger,startSchedule,pauseSchedule,servicePoints:SERVICE_POINTS,reset:resetCampus,project:p=>rig.project(p),get ready(){return ready}};log(field.active?'恢复野外远征；V现场 / R交互 / G挂机 / P暂停。':'进入南生活区；I背包 / C人物 / T校园事务 / Y排程 / V远征。');if(rpg.note)say(rpg.note);if(field.isDungeon&&field.simulation.state.phase!=='playing'){fieldUI.tab='dungeon';show('expedition');}driveSchedule();updateQueue();}
boot().catch(e=>{loadFailure ||= e.message;console.error(e);$('#loadtext').textContent='\u521d\u59cb\u5316\u5931\u8d25: '+e.message;$('#loading progress')?.remove()});
