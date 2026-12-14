import {CAMPUS_PLAY} from './edition.js';
import {recordAction,journalLine,hasRoleEntry} from './campus-journal.js';
import {NORTH_KEY,NORTH_ROAD,verifyNorthRoad,seedNorth,fitsNorthSlot,northLegs,northContext,northAction,northView,makeNorthClock} from './north-watch.js';
import {northCard,mountNorthOrder} from './north-watch-ui.js';
import {northActors} from './north-watch-actors.js';
import {inspectNorthGlass,northPatrolLens} from './north-watch-view.js';
import {IS_NORTH_WATCH,CAMPUS_SAVE_KEY,IS_TILED_CAMPUS,LEGACY_CAMPUS_SAVE_KEY,legacySaveAvailable,exportCampusSession,exportLegacyCharacter,CAMPUS_IMPORT_LIMITS,parseCampusImport} from './persistence.js';
import {enterArchive,fieldSite,patrolFix} from './campus-reconnect.js';
import {ARCHIVE_HANDOFF,takeTiledArchive} from './tiled-archive-handoff.js';
import {prepareCampusRestore} from './campus-restore-state.js';
import {commitCampusRestore,readCampusEpoch} from './campus-restore-store.js';
import SOURCE_MANIFEST from './source-manifest.json';
import './theme.css';
import {chartMarkup,rescueSlip,chartDock} from './wound-chart.js';
import './wound-chart.css';
import LEGACY_LAYOUT from './campus-layout.json';
import ICONS from './icons.json';
import {V3,CameraRig,mapLayerVisible,makeBox,parseModel,OfflineRenderer,ThreeRenderer,SoftwareRenderer,preferThree} from './renderer.js';
import {LEGACY_RECOVERY_CAMP,campusRunTitle,clearCasualtyOrders,resolveCampusKnockout} from './campus-recovery.js';
import {CAMERA_ANGLE_ICONS} from './camera-angle-icons.js';
import {compassRotation,syncCameraBearing} from './camera-bearing.js';
import {buildingWatch,returnKey} from './tiled-inspection-watch.js';
import './tiled-inspection-watch.css';
import {attachFolioPulse,receiptWatchCue,firstBleedingSite} from './folio-pulse.js';
import './folio-pulse.css';
import {journalDesk,fitJournal,journalKey,writeJournal} from './journal-leaf.js';
import './journal-leaf.css';
import {arrangeTiledCallouts,HOVER_GAP} from './tiled-callouts.js';
import {tiledBuildingBadge,teachingWallNotice} from './tiled-place-name.js';
import {patrolAction,patrolStrip} from './tiled-patrol-strip.js';
import './tiled-patrol-strip.css';
import {TACTICAL_POINT_ICONS} from './tiled-tactical-icons.js';
import {containedMapPoint} from './tiled-tactical-map.js';
import {resolveGroundPick} from './world-ground-pick.js';
import {westWatchLinked,westPhase,westBrief,linkWestWatch} from './tiled-west-watch.js';
import {westWalkPin,QUEUED_WALK_MPS,bindWestWalk,westWalkChoices} from './tiled-west-retreat.js';
import {showWatchPanel,watchKey,playWatchCall} from './west-watch-panel.js';
import './west-watch-panel.css';
import {GRID_TASK_MARKS} from './tiled-grid-task-marks.js';
import {FIELD_NOTE_MARKS} from './tiled-field-note-marks.js';
import {DORM_DOOR_MARKS} from './tiled-dorm-marks.js';
import {EAVE_ROUTE_MARK,DORM_APPROACH_COPY,dormApproachInSightline} from './tiled-dorm-wayfinding.js';
import {pitchToSeeDormTread,fitDormFloor,canStandOnDormFloor,dormFloorRoute,approachDormProp} from './tiled-dorm-route.js';
import {drawDormFloorplan} from './tiled-dorm-floorplan.js';
import {DORM_STUDY,isDormStudy,dormStudySearched,searchDormStudy} from './tiled-dorm-study.js';
import {AIRDROP_REACH,tiledAirdrops,dropTarget} from './tiled-airdrop.js';
import {tiledBuildingOrders} from './tiled-building-orders.js';
import {buildingWalkTarget} from './tiled-south-approach.js';
import {tiledRegisterSites,tiledRegisterFolio,tiledRegisterEntry,latestRegisterReceipt,frameTiledBuilding} from './tiled-building-register.js';
import {AID_CACHE_MARKS} from './tiled-aid-cache-marks.js';
import {WEST_STAND_AID,aidCacheIssued,aidCacheVisit,takeAidCache} from './tiled-aid-cache.js';
import {makeRelayRoute,dispatchRelay,relayObservation,makeRelayClock,reconcileRelaySave} from './tiled-relay-dispatch.js';
import './tiled-relay-dispatch.css';
import {watchFront,watchTitleKeys} from './watch-front.js';
import {watchRadio} from './watch-radio.js';
import {lockerCue,lockerTally} from './watch-locker.js';
import {attachLockerWatch} from './locker-watch.js';
import './locker-watch.css';
import {drawWatchEngraving} from './watch-engraving.js';
import './watch-front.css';
import './watch-field.css';
import './north-watch.css';
import './campus-atlas.css';
import './west-march.css';
import {EAST_LAMP,eastReceipt,keepEastReceipt,eastVisit,eastOrder,eastEntry,signEastWatch} from './tiled-east-watch.js';
import './tiled-east-watch.css';
import {EAST_LEGS,eastMarch} from './tiled-east-march.js';
import {campusAtlasFrame,atlasLens,returnFromAtlas} from './campus-atlas.js';
import {WEST_RELAY_NOTE,fieldNoteRecorded,fieldNoteVisit,recordFieldNote} from './tiled-field-note.js';
import {canInspectGridLamp,lampHeadBounds,lampSightPan} from './tiled-grid-inspect.js';
import {EAST_DISTRIBUTION,EAST_GRID_RECEIPT,eastGridWorkOrder,gridRestored,distributionVisit,restoreDistribution} from './tiled-grid-service.js';
import {loadCampusModel} from './model-loader.js';
import {loadGroundMaterial} from './ground-material.js';
import {TILED_ID,BLOCKED,loadTiledCampus,tiledNavClass,nearestTiledWalk,seedTiledPosition,seedTiledActors,wireTiledServices,
  worldFromPixel,pixelFromWorld,tiledLineClear,tiledFootFree,tiledShellClear,tiledSubcellRoute,tiledDoorReachable,createTiledArena} from './tiled-campus.js';
import {CampusRpgBridge} from './rpg-bridge.js';
import {CampusServicesUI} from './services-ui.js';
import {CampusScheduleUI} from './schedule-ui.js';
import {CampusFieldSession} from './field-session.js';
import {CampusFieldUI} from './field-ui.js';
import {CampusDungeonLedger} from './dungeon-ledger.js';
import {createDungeonArena} from './dungeon-arena.js';
import {label as scheduleLabel} from '../rpg-schedule.js';
import {SERVICE_POINTS,STORAGE_POINTS,DEPOT_POSITION,servicePoint,serviceName} from './service-points.js';
import {describeEnemy} from '../rpg-enemy-traits.js';
import {pzAudio} from './pz-audio.js';
import {GameEventBus,ACTIVITY_DEFS,ActivityRunner,countSearchedContainers} from './logic-tree.js';
import {getItemDefs} from './data-loader.js';
import {ALL_SCENES_ATLAS,MAP_EDGE_PORTALS as LEGACY_PORTALS,OUTDOOR_LANDMARKS as LEGACY_LANDMARKS,buildExpandedCampusModel,createIndoorScene,getExistingAssetTemplates,stampTemplate,detectSeamlessBuilding,isSeamlessInteriorWalkable,getSeamlessCutawayScene} from './pz-interiors.js';
import {SURVIVOR_CLASSES,applySurvivorClass,getDifficultyMods,getConsumableEffectiveness,canSafehouseRest,canUseSafehouseWater,computeThreatCausalSummary,advanceNpcQuestScavenge,deliverNpcQuestSupply,adjustFactionReputation,getFactionTradeModifiers,STANCES,WEATHER_PRESETS,SURVIVAL_SKILLS,SURVIVOR_TRAITS,CRAFT_RECIPES,SVG_HUD_ICONS,ensurePzState,formatPzClock,computeMoodles,emitNoiseRipple,bandagePart,disinfectOrSplintPart,craftSurvivalRecipe,triggerCampusMetaEvent,lootAirdropCrate,barricadeBuilding,scavengeBuildingFloor,tickPzCampus,performCampusMeleeSwing,performCampusShoveOrStomp,performCampusDodgeRoll,getAimedZombie,toggleCampusDoor,lerpAngle,DEFAULT_WORLD_DOORS,fireCampusWeapon,interactCampusVehicle,tendCampusCrop,handleZombieCorpse,createMcpBridge} from './pz-survival.js';

'use strict';
let LAYOUT=LEGACY_LAYOUT,MAP_EDGE_PORTALS=LEGACY_PORTALS,OUTDOOR_LANDMARKS=LEGACY_LANDMARKS,tiledWorld=null,tiledMapImage=null,distributionSite=null,eastLamp=null,westRelaySite=null,aidCacheSite=null,patrolTrace=null;
const TXT={title:'\u4f59\u70ec\u6821\u56ed',district:'\u5357\u751f\u6d3b\u533a',bag:'\u968f\u8eab\u80cc\u5305',nearby:'\u9644\u8fd1\u5bb9\u5668',character:'\u4eba\u7269',map:'\u6821\u56ed\u5730\u56fe',buildings:'\u5efa\u7b51\u7d22\u5f15',log:'\u884c\u52a8\u65e5\u5fd7',settings:'\u8bbe\u7f6e',health:'\u5065\u5eb7',equipment:'\u88c5\u5907',attributes:'\u5c5e\u6027',skills:'\u6280\u80fd',close:'\u5173\u95ed',minimize:'\u6700\u5c0f\u5316',quantity:'\u6570\u91cf',weight:'\u8d1f\u91cd',name:'\u7269\u54c1',category:'\u5206\u7c7b',condition:'\u72b6\u6001',transfer:'\u8f6c\u79fb',transferSelected:'\u8f6c\u79fb\u6240\u9009',takeAll:'\u62ff\u53d6\u5168\u90e8',selected:'\u5df2\u9009',search:'\u641c\u7d22\u7269\u54c1...',empty:'\u6ca1\u6709\u7b26\u5408\u6761\u4ef6\u7684\u7269\u54c1',used:'\u4f7f\u7528',equip:'\u88c5\u5907',unequip:'\u5378\u4e0b\u88c5\u5907',equipped:'\u5df2\u88c5\u5907',split:'\u62c6\u5206\u5806\u53e0',drop:'\u4e22\u5f03\u5230\u5730\u9762',inspect:'\u67e5\u770b\u8be6\u60c5',cancel:'\u53d6\u6d88',confirm:'\u786e\u5b9a',pause:'\u6682\u505c',resume:'\u7ee7\u7eed',stop:'\u505c\u6b62',action:'\u884c\u52a8\u961f\u5217',open:'\u6253\u5f00\u5bb9\u5668',approach:'\u9760\u8fd1\u5e76\u6253\u5f00',focus:'\u67e5\u770b',walk:'\u524d\u5f80',distance:'\u8ddd\u79bb',dining:'\u5357\u533a\u98df\u5802',dorm:'\u5bbf\u820d',floor:'\u5c42',full:'\u5168\u6821',south:'\u751f\u6d3b\u533a',follow:'\u8ddf\u968f',move:'\u6b65\u884c\u524d\u5f80',completed:'\u5df2\u5b8c\u6210',interrupted:'\u5df2\u4e2d\u65ad',tooFar:'\u8ddd\u79bb\u8fc7\u8fdc\uff0c\u8bf7\u5148\u9760\u8fd1\u5bb9\u5668',fullBag:'\u76ee\u6807\u5bb9\u5668\u5269\u4f59\u8d1f\u91cd\u4e0d\u8db3',missing:'\u7269\u54c1\u6570\u91cf\u5df2\u53d8\u5316',equippedError:'\u8bf7\u5148\u5378\u4e0b\u5df2\u88c5\u5907\u7684\u7269\u54c1',noPath:'\u627e\u4e0d\u5230\u53ef\u901a\u884c\u8def\u7ebf',defaultHint:'I \u80cc\u5305 / C \u4eba\u7269 / B \u5efa\u7b51 / \u53f3\u952e\u4ea4\u4e92',save:'\u672c\u5730\u5b58\u6863',saved:'\u5df2\u4fdd\u5b58\u5230\u6b64\u6d4f\u89c8\u5668',notSaved:'\u6d4f\u89c8\u5668\u7981\u6b62\u672c\u5730\u5b58\u6863\uff0c\u5f53\u524d\u4f1a\u8bdd\u4ecd\u53ef\u6e38\u73a9',reset:'\u91cd\u7f6e\u53c2\u8003\u5b58\u6863',restoreLayout:'\u91cd\u7f6e\u7a97\u53e3\u5e03\u5c40',normal:'\u826f\u597d',buildingInfo:'一楼门窗已被木板封死，可在建筑入口集结或搜寻外围物资箱',survivor:'\u6821\u56ed\u5e78\u5b58\u8005',supply:'\u503c\u5b88\u70b9\u50a8\u7269\u67dc',medical:'\u533b\u7597\u8865\u7ed9\u7bb1',workshop:'\u7ef4\u4fee\u5de5\u5177\u67dc',ground:'\u5730\u9762\u7269\u54c1',mark:'\u6807\u8bb0\u4f4d\u7f6e',toolMissing:'\u7f3a\u5c11\u64ac\u9501\u5de5\u5177',lockpick:'\u64ac\u9501',tools:'\u5de5\u5177',food:'\u98df\u54c1',medicine:'\u533b\u7597',material:'\u6750\u6599',clothing:'\u8863\u7269',knowledge:'\u8d44\u6599'};
TXT.notSaved='本机值守簿写入失败。';TXT.services='营地电台';TXT.schedule='巡逻计划';TXT.expedition='废墟出征';TXT.craft='手工与改装';TXT.pzskills='专长';TXT.defaultHint='左键移动/挥砍 · 按住右键瞄准 · [Space]翻滚/推搡 · [E]交互 · [I]背包 · [T]电台任务';TXT.reset='重置求生档案';TXT.tooFar='够不着该储物箱，请走近至 3 米内再翻找。';
const $=s=>document.querySelector(s),$$=s=>Array.from(document.querySelectorAll(s));const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const DEFS=getItemDefs();

const uid=()=>Math.random().toString(36).slice(2,10);const stack=(type,qty=1,dur=100,equipped=false)=>({id:uid(),type,qty,dur,equipped});
function initialState(){const next={version:3,player:{x:61,z:375,yaw:0,health:86,stamina:94,food:67,water:72,infection:0,xp:12,meters:0},bag:[stack('water',2),stack('food',2),stack('bandage',4),stack('knife',1,86,true),stack('coat',1,76,true),stack('battery',2),stack('scrap',6),stack('book'),stack('bag',1,91,true)],containers:[{id:'supply',name:TXT.supply,x:60,z:377,capacity:160,searched:false,items:[stack('water',8),stack('food',6),stack('bandage',5),stack('wrench',1,72),stack('coat',1,81),...Array.from({length:26},(_,i)=>stack(['scrap','battery','knife','book'][i%4],i%4<2?2+i%5:1,45+i*2))]},{id:'medical',name:TXT.medical,x:60,z:388,capacity:30,searched:false,items:[stack('bandage',12),stack('medkit',3),stack('water',4)]},{id:'workshop',name:TXT.workshop,x:-102,z:465,capacity:100,searched:false,items:[stack('wrench',2,94),stack('scrap',18),stack('battery',9)]}],logs:[],options:{labels:true,sound:true,volume:0.7,shadows:true,resScale:0.75,uiScale:1,reduceMotion:false,timeScale:1,qaTools:false},layouts:{}};if(tiledWorld)seedTiledPosition(next,tiledWorld);return IS_NORTH_WATCH?seedNorth(next):next;}
let state,loadFailure=null,campusRaw=null,pageCampusEpoch='',campusReadError=null;
try{campusRaw=localStorage.getItem(CAMPUS_SAVE_KEY);}catch(e){campusReadError=e;}
let currentCampusRun=campusRunTitle(campusRaw),playOwner=!IS_TILED_CAMPUS,resumeHandoff=false;
try{
 if(campusReadError)throw campusReadError;
 if(campusRaw===null)state=initialState();else{
  const s=JSON.parse(campusRaw);
  if(s?.version!==3||!Array.isArray(s.bag)||!Array.isArray(s.containers)||!Array.isArray(s.logs)||!s.player||!s.options||!s.layouts)throw Error('存档版本或结构不受支持。');
  if(IS_TILED_CAMPUS&&s.mapId!==TILED_ID)throw Error('此档案不属于 R277 校园；旧档请从旧版入口打开');
  if(!fitsNorthSlot(s,IS_NORTH_WATCH))throw Error('请按封面班次调阅值守簿。');
  state=s;
 }
}catch(e){state=initialState();loadFailure='无法读取现有校园存档，已停止写入并保留原数据：'+e.message;}
if(!loadFailure){try{pageCampusEpoch=readCampusEpoch(state);}catch(e){loadFailure='校园存档的 epoch 字段无效，已停止写入并保留原数据：'+e.message;}}
// A tab that claimed a newer on-disk snapshot reloads once to mount its exact world and scene.
if(IS_TILED_CAMPUS&&history.state?.tiledArchiveHandoff){
 const {tiledArchiveHandoff,tiledArchiveSlot,...rest}=history.state;history.replaceState(rest,'');
 resumeHandoff=playOwner=tiledArchiveSlot===CAMPUS_SAVE_KEY&&tiledArchiveHandoff===pageCampusEpoch&&!loadFailure;
}
const eventBus=new GameEventBus();
const activityRunner=new ActivityRunner(eventBus);
eventBus.on('NoiseEvent',evt=>{if(state?.pz)emitNoiseRipple(state,evt.x,evt.z,evt.radius,evt.label||'翻找声');});
const ui={container:'supply',causalOpen:false,activityBacklog:new Map(),selected:{bag:new Set(),nearby:new Set()},last:{},filter:{bag:'',nearby:''},sort:{bag:'name',nearby:'name'},charTab:'health',craftTab:'all',z:50,windows:{},queue:{jobs:[],current:null,paused:false},path:[],scheduleTravel:null,mark:null,drag:null,keys:new Set(),dirty:true,sound:null,tooltipTimer:null};
let rpg,services,scheduleUI,field,fieldUI,dungeonLedger,scheduleStamp='';
let relayRoute=null,paintRelayMap=null;
const stepRelay=makeRelayClock(),stepNorth=makeNorthClock();
const inspection=buildingWatch();
let injuryKey,injuryCall;
const folioPulses=new Map();
let paintLockerWatch;
let model,rig,renderer,nav,ready=false,lastTick=performance.now(),lastPaint=0,lastStats=0,lastFieldSave=0,saveTimer,radio,restoreTransition=null;
function holdTransferredArchive(){
 if(loadFailure===ARCHIVE_HANDOFF)return false;
 loadFailure=ARCHIVE_HANDOFF;ready=false;playOwner=false;$('#dialog')?.classList.add('hidden');$('#start-screen')?.classList.add('hidden');clearTimeout(saveTimer);saveTimer=null;
 ui.keys.clear();ui.path=[];ui.queue.paused=true;
 const menu=$('#pause-menu');
 menu.innerHTML='<div class="start-card" style="width:min(420px,90vw)"><div class="start-kicker">值守交接</div><h2 class="start-title" style="font-size:22px">值守簿已移交</h2><p>'+ARCHIVE_HANDOFF+'</p><div class="pause-btns"><button class="primary" id="archive-reread">重读值守簿</button></div></div>';
 menu.classList.remove('hidden');$('#archive-reread').onclick=()=>location.reload();$('#archive-reread').focus();notify(ARCHIVE_HANDOFF);
 return false;
}
function takePlay(fresh=null){
 try{
  const grant=takeTiledArchive(localStorage,CAMPUS_SAVE_KEY,campusRaw,{fresh});
  if(grant.reload){
   history.replaceState({...history.state,tiledArchiveHandoff:grant.epoch,tiledArchiveSlot:CAMPUS_SAVE_KEY},'');
   location.reload();return false;
  }
  pageCampusEpoch=state.campusEpoch=grant.epoch;campusRaw=grant.raw;playOwner=true;
  return true;
 }catch(error){notify(error.message,true);return false;}
}
function authorStillHoldsArchive(){
 if(!playOwner)return false;
 if(!IS_TILED_CAMPUS)return true;
 try{return readCampusEpoch(JSON.parse(localStorage.getItem(CAMPUS_SAVE_KEY)))===pageCampusEpoch||holdTransferredArchive();}
 catch{return false;}
}
function writeCampusState(next,{requireUnissuedAid=false,requireUnsearchedDorm=false,resetFixtures=false,issueRelay=false,eastAction=null}={}){
 if(!playOwner||!rpg||loadFailure||!ready||restoreTransition)return false;
 try{
  if(pageCampusEpoch)next.campusEpoch=pageCampusEpoch;
  const raw=localStorage.getItem(CAMPUS_SAVE_KEY),current=raw===null?null:JSON.parse(raw);
  if(!fitsNorthSlot(next,IS_NORTH_WATCH)||current&&!fitsNorthSlot(current,IS_NORTH_WATCH))return false;
  if(raw!==null&&current?.version!==3||current?.rpg&&current.rpg.pendingDungeon?.token!==rpg.game.state.pendingDungeon?.token){loadFailure='校园副本凭证与本页角色不一致，已停止写入；可能已在其他页面变化，请重新载入或先导出存档。';ready=false;return false;}
  let diskEpoch='';
  try{diskEpoch=readCampusEpoch(current);}catch(error){loadFailure='磁盘校园存档的 epoch 字段无效，已停止写入与模拟；请重新载入或先导出存档。';ready=false;return false;}
  if(diskEpoch!==pageCampusEpoch){if(IS_TILED_CAMPUS)return holdTransferredArchive();loadFailure='校园存档已在其他页面更新（epoch 不一致），已停止写入与模拟；请重新载入或先导出存档。';ready=false;return false;}
  if(IS_TILED_CAMPUS&&aidCacheIssued(current)&&(requireUnissuedAid||(!resetFixtures&&!aidCacheIssued(next)))){
   loadFailure='看台补给已在另一页登记。请重新载入当前校园档案。';ready=false;return false;
  }
  if(IS_TILED_CAMPUS&&dormStudySearched(current)&&(requireUnsearchedDorm||(!resetFixtures&&!dormStudySearched(next)))){
   loadFailure='08 号宿舍物资已在另一页登记。请重新载入当前校园档案。';ready=false;return false;
  }
  if(IS_TILED_CAMPUS&&!resetFixtures&&!keepEastReceipt(next,current,eastAction))return false;
  if(IS_TILED_CAMPUS&&!reconcileRelaySave(next,current,relayRoute,{newOrder:issueRelay,reset:resetFixtures}))return false;
  const disk=tiledWorld&&ui.indoor&&ui.outdoorReturnPos?{
   ...next,player:{...next.player,...ui.outdoorReturnPos},
   rpg:next.rpg?.worldPlayer?{...next.rpg,worldPlayer:{...next.rpg.worldPlayer,...ui.outdoorReturnPos}}:next.rpg,
   pz:{...next.pz,zombies:ui.outdoorZombies??next.pz?.zombies}
  }:next;
  const serialized=JSON.stringify(disk);localStorage.setItem(CAMPUS_SAVE_KEY,serialized);campusRaw=serialized;return true;
 }catch{return false;}
}
function persist(options){if(!rpg||loadFailure||!ready||restoreTransition||!authorStillHoldsArchive())return false;try{rpg.saveInto(state);return writeCampusState(state,options)}catch{return false}}function saveSoon(){if(!playOwner||saveTimer||restoreTransition)return;saveTimer=setTimeout(()=>{saveTimer=null;persist();},2500)}
function handleStorageEvent(event){
 if(restoreTransition||event.storageArea&&event.storageArea!==localStorage||!rpg||loadFailure)return;
 if(event.key!==CAMPUS_SAVE_KEY&&event.key!==null)return;
 if(IS_TILED_CAMPUS){
  if(playOwner){authorStillHoldsArchive();return;}
  const latest=localStorage.getItem(CAMPUS_SAVE_KEY),hasSave=latest!==null;
  if(hasSave!==currentCampusRun.active){currentCampusRun=campusRunTitle(latest);if($('#start-screen')&&!$('#start-screen').classList.contains('hidden'))showStartScreen();}
  return;
 }
 if(event.key===null||event.newValue===null){loadFailure='校园存档已在其他页面被清除，已停止写入与模拟；请重新载入。';ready=false;ui.keys.clear();ui.path=[];notify(loadFailure,true);return;}
 try{
  const next=event.newValue===null?null:JSON.parse(event.newValue);
  const diskEpoch=next?readCampusEpoch(next):'';
  if(diskEpoch!==pageCampusEpoch){loadFailure='校园存档已在其他页面更新（epoch 不一致），已停止写入与模拟；请重新载入。';ready=false;ui.keys.clear();ui.path=[];notify(loadFailure,true);}
 }catch(error){loadFailure='校园存档已在其他页面更新且无法解析，已停止写入与模拟；请重新载入：'+(error&&error.message?error.message:String(error));ready=false;ui.keys.clear();ui.path=[];notify(loadFailure,true);}
}
function sound(ok=true){if(!state.options.sound)return;try{ui.sound ||= new(window.AudioContext||window.webkitAudioContext)();const o=ui.sound.createOscillator(),g=ui.sound.createGain();o.frequency.value=ok?510:220;g.gain.setValueAtTime(.022,ui.sound.currentTime);g.gain.exponentialRampToValueAtTime(.0001,ui.sound.currentTime+.08);o.connect(g);g.connect(ui.sound.destination);o.start();o.stop(ui.sound.currentTime+.09)}catch{}}
function notify(text,error=false){radio.show(text,error)}
function log(text,error=false){recordAction(state,text,error);if(ui.windows.log&&!ui.windows.log.classList.contains('hidden'))renderLog();saveSoon()}function say(text,error=false){notify(text,error);log(text,error)}
function owner(id){if(id==='bag')return{id:'bag',name:TXT.bag,items:state.bag,capacity:rpg?.capacity()||25,x:state.player.x,z:state.player.z};const c=state.containers.find(c=>c.id===id);return c?.id==='rpg-depot'?{...c,capacity:Infinity}:c}function ownerFor(side){return owner(side==='bag'?'bag':ui.container)}function weight(items){return items.reduce((s,i)=>s+DEFS[i.type].weight*i.qty,0)}function distance(o){return Math.hypot(o.x-state.player.x,o.z-state.player.z)}function accessible(o){return o&&(o.id==='bag'||(o.zone||'campus')===rpg.zone&&distance(o)<=3)}function currentItem(id,side){return ownerFor(side)?.items.find(i=>i.id===id)}function img(icon){return `<img alt="" src="${ICONS[icon]}">`}function formatWeight(x){return x.toFixed(2)+' kg'}function buildingName(b){if(b.name)return b.name;return b.id==='north-admin'?'北区尚学行政主楼':b.id==='central-lab'?'中区联合实验中心':b.id==='west-stadium'?'西区大型综合体育馆':b.type==='dining'?TXT.dining:TXT.dorm+' '+b.id.slice(-2)}
function renderHotbar(){
 const hb=$('#hotbar');if(!hb||!state?.bag)return;
 const slots=['knife','water','food','bandage','medkit'];
 hb.innerHTML=slots.map((type,i)=>{
  const row=state.bag.find(x=>x.type===type);const d=DEFS[type];
  const cnt=row?(row.equipped?'装':row.qty):'空';
  return `<button data-slot-idx="${i}" data-use="${type}" class="${row?(row.equipped?'equipped-slot':''):'empty-slot'}" title="${d.name} [${i+1}]"><em>${i+1}</em>${img(d.icon)}<i class="slot-cnt">${cnt}</i></button>`;
 }).join('');
}
function shell(){document.title=TXT.title;document.body.innerHTML=`<canvas id="world" tabindex="0" aria-label="校园实景"></canvas><div id="hud"><div id="brand"><strong>${TXT.title}</strong><small>南区值守台</small></div><div id="location">${TXT.district}<br><span class="muted">南生活区避难营地 · 封锁第 07 日</span></div><nav id="toolrail"></nav><div id="clock"><strong>16:42</strong><div>09 / 21 &nbsp; \u5b66\u671f\u7b2c 07 \u65e5</div><div>\u6674\u95f4\u591a\u4e91 &nbsp; 21 &#176;C</div></div><div id="camera-station"><div id="views" role="group" aria-label="观察范围">${CAMPUS_PLAY?'':`<select id="quick-scene-sel" class="qa-only qa-hidden" aria-label="12大场景切换" style="height:28px;font-size:11.5px;background:#141a15;color:#e8dec0;border:1px solid #5a6650;padding:0 6px;margin-right:4px"><option value="">🗺️ 12大场景直达...</option>${ALL_SCENES_ATLAS.map(s=>`<option value="${s.id}">${s.name}</option>`).join('')}</select>`}<button type="button" data-view="full" aria-pressed="false">${TXT.full}</button><button type="button" data-view="south" aria-pressed="true" class="active">${TXT.south}</button><button type="button" data-view="follow" aria-pressed="false">${TXT.follow}</button></div><div id="camera-angles" role="group" aria-label="观察机位"><button type="button" data-angle="north" aria-pressed="false">${CAMERA_ANGLE_ICONS.north}<span>正北俯瞰</span></button><button type="button" data-angle="dimetric" aria-pressed="false">${CAMERA_ANGLE_ICONS.dimetric}<span>斜角巡察</span></button><button type="button" id="camera-quarter-turn" disabled><span id="camera-bearing"></span><span id="camera-step" aria-hidden="true"></span></button></div><div id="tutorial-hud" class="hidden"></div></div><div id="compass">N &#8593;</div><div id="moodlerail" aria-label="生存状况"></div><div id="quest-tracker" class="hidden"></div><div id="causal-hud" class="causal-hud"></div><div id="start-screen" class="hidden"></div><div id="pause-menu" class="hidden"></div><div id="world-hover" class="hidden"></div><div id="worldlabels"></div><span id="grid-site-label" class="worldlabel hidden" aria-hidden="true"></span><span id="aid-site-label" class="worldlabel hidden" aria-hidden="true"></span><span id="field-note-label" class="worldlabel hidden" aria-hidden="true"></span><div id="combat-floaters"></div><div id="pz-tv-win" class="hidden" role="dialog" aria-label="瓦卢科技电视"></div><div id="edge-prompt" class="hidden" role="button" tabindex="0"></div><div id="playerlabel" class="worldlabel">${TXT.survivor}</div><div id="bottomhud"><div id="survivor"><b>${TXT.survivor}</b><span class="ecg-box" title="实时心率与应激波形"><svg viewBox="0 0 54 16" fill="none"><polyline id="ecg-line" points="0,9 10,9 14,3 18,14 22,6 26,11 30,9 54,9" stroke="#76b888" stroke-width="1.5" stroke-linejoin="round"/></svg></span><span id="carry"></span></div><button type="button" id="wound-notice" hidden aria-controls="wound-chart"><strong>流血不止</strong><span class="wound-site"></span><span class="wound-action"><kbd>C</kbd> 查看伤处</span></button><div id="vitals"><div><label>HP <span id="hptext"></span></label><div class="bar red"><i id="hpbar"></i></div></div><div><label>STA <span id="statext"></span></label><div class="bar"><i id="stabar"></i></div></div></div><div class="vitals-mini-grid" id="vitals-mini"></div><div id="hotbar"></div><div id="pzactions"><button id="pz-stance-btn" title="切换潜行/常速姿态 [X]">${SVG_HUD_ICONS.stance}<span>常速</span><kbd>X</kbd></button><button id="pz-flash-btn" title="开关战术手电筒光锥 [F]">${SVG_HUD_ICONS.flashlight}<span>手电</span><kbd>F</kbd></button><button id="pz-swing-btn" title="按住右键瞄准后左键挥砍，或点击直接挥砍">${SVG_HUD_ICONS.swing}<span>挥砍</span><kbd>左键</kbd></button><button id="pz-fire-btn" title="9mm手枪远程射击 [R]">${SVG_HUD_ICONS.firearm}<span id="pz-ammo-txt">射击 16</span><kbd>R</kbd></button><button id="pz-shout-btn" title="大声呼喊制造声波引开尸群 [H]">${SVG_HUD_ICONS.shout}<span>呼喊</span><kbd>H</kbd></button></div></div><div id="footer"><span id="status">${TXT.defaultHint}</span><span id="engine" class="qa-only qa-hidden"></span></div></div><div id="windows"></div><div id="queue" class="queue hidden"><div class="queuehead"><span>${TXT.action}</span><button id="collapseq" aria-label="收起行动队列" aria-expanded="true">&#8722;</button></div><div class="qbody"><strong id="qname"></strong><small id="qdetail"></small><div class="bar"><i id="qprogress"></i></div><small id="qnext"></small><div class="controls"><button id="pauseq">${TXT.pause}</button><button id="stopq">${TXT.stop}</button></div></div></div><div id="menu" class="hidden" role="menu"></div><div id="tooltip" class="hidden"></div><div id="toast" role="status"></div><div id="dialog" class="dialog-overlay hidden"></div><div id="loading"><b>${TXT.title}</b><progress></progress><small id="loadtext">\u8f7d\u5165\u6821\u56ed\u6a21\u578b...</small></div>`;
 radio=watchRadio($('#toast'),$('#status'),$('#start-screen'),sound);
 const tool=[['bag','bag','I'],['character','person','C'],['craft','wrench','K'],['services','services','T'],['schedule','schedule','Y'],['expedition','expedition','V'],['map','map','M'],['buildings','building','B'],['log','book','J'],['settings','settings','O']];$('#toolrail').innerHTML=tool.map(([id,icon,key])=>`<button title="${TXT[id]} [${key}]" aria-label="${TXT[id]}" data-tool="${id}">${img(icon)}<span class="key">${key}</span></button>`).join('');$('#toolrail').onclick=e=>{const b=e.target.closest('[data-tool]');if(b)toggle(b.dataset.tool)};
 $('#views').onclick=e=>{if(e.target.dataset.view)setView(e.target.dataset.view)};
 $('#camera-angles').onclick=e=>{const button=e.target.closest('button');if(button?.id==='camera-quarter-turn')setCameraAngle('quarter-turn');else if(button?.dataset.angle)setCameraAngle(button.dataset.angle)};const qSel=CAMPUS_PLAY?null:$('#quick-scene-sel');if(qSel)qSel.onchange=e=>{if(e.target.value)switchScene(e.target.value);};renderHotbar();$('#hotbar').onclick=e=>{const b=e.target.closest('[data-use]');if(b)quickUse(b.dataset.use)};
 if(IS_TILED_CAMPUS){
  window.addEventListener('resize',()=>{
   if(ui.atlasLens&&!ui.indoor&&!field?.active)frameNorthSheet();
  });
  // The same radio and order controls serve both the world and the open chart.
  const dock=document.createElement('div');dock.id='care-dock';
  $('#queue').before(dock);dock.append($('#queue'),$('#toast'));
  $('#survivor').insertAdjacentHTML('beforeend','<button type="button" id="remote-injury-return" hidden aria-keyshortcuts="U">受伤 · 回到身边 <kbd>U</kbd></button><span id="remote-injury-call" role="status" aria-live="polite"></span>');
  injuryKey=$('#remote-injury-return');injuryCall=$('#remote-injury-call');injuryKey.onclick=returnFromInjury;
 }
 $('#wound-notice').onclick=openWoundChart;
 $('#pz-stance-btn').onclick=()=>togglePzStance();
 $('#pz-flash-btn').onclick=()=>togglePzFlashlight();
 $('#pz-swing-btn').onclick=()=>campusMeleeSwing();
 $('#pz-fire-btn').onclick=()=>campusFireWeapon();
 $('#pz-shout-btn').onclick=()=>campusShoutLure();$('#pauseq').onclick=()=>{if(ui.queue.current||ui.queue.jobs.length){ui.queue.paused=!ui.queue.paused;updateQueue();}else if(rpg.game.state.schedule.status==='running')rpgChanged(pauseSchedule());else if(rpg.game.state.schedule.status==='paused'&&rpg.game.state.schedule.current&&(!rpg.game.state.activity||field?.active)&&!state.pausedRpgActivity)rpgChanged(startSchedule());else rpgChanged(rpg.toggleActivityPause());};$('#stopq').onclick=()=>{const plan=rpg.game.state.schedule;if(!ui.queue.current&&!ui.queue.jobs.length&&(plan.status==='running'||plan.status==='paused'&&plan.current&&(!rpg.game.state.activity||field?.active)&&!state.pausedRpgActivity))rpgChanged(rpg.stopSchedule());else stopActions(TXT.interrupted);};$('#collapseq').onclick=({currentTarget:key})=>{
  const folded=$('#queue').classList.toggle('collapsed');
  key.textContent=folded?'+':'−';
  key.setAttribute('aria-expanded',String(!folded));
  key.setAttribute('aria-label',folded?'展开行动队列':'收起行动队列');
 };
 document.addEventListener('pointerdown',e=>{if(!e.target.closest('#menu'))closeMenu();if(!e.target.closest('.itemrow'))hideTooltip()});document.addEventListener('contextmenu',e=>{if(e.target.closest('.win'))e.preventDefault()});window.addEventListener('resize',()=>{clampWindows();ui.dirty=true});window.addEventListener('beforeunload',persist);document.addEventListener('visibilitychange',handleVisibility);window.addEventListener('pagehide',suspendCampus);window.addEventListener('pageshow',handleVisibility);window.addEventListener('blur',()=>ui.keys.clear());document.addEventListener('keydown',keyDown);document.addEventListener('keyup',e=>ui.keys.delete(e.code));window.addEventListener('storage',handleStorageEvent);for(const type of ['pointerdown','pointerup','click','contextmenu','keydown','drop','change','input'])document.addEventListener(type,event=>{if((!restoreTransition&&!casualtyModal())||event.target?.closest?.('#dialog'))return;event.stopPropagation();event.preventDefault();},true);
}
function win(id,title,x,y,w,h){const el=document.createElement('section');el.className='win hidden';el.dataset.win=id;el.setAttribute('role','dialog');el.setAttribute('aria-label',title);el.innerHTML=`<header><b>${title}</b><button class="mini" aria-label="${TXT.minimize}">&#8722;</button><button class="close" aria-label="${TXT.close}">&#215;</button></header><div class="body"></div><span class="resize"></span>`;const layout=state.layouts[id]||{x,y,w,h};el.style.cssText=`left:${layout.x}px;top:${layout.y}px;width:${layout.w}px;height:${layout.h}px`;$('#windows').append(el);ui.windows[id]=el;el.addEventListener('pointerdown',()=>focusWindow(el));el.querySelector('.close').onclick=()=>hideWindow(el);el.querySelector('.mini').onclick=()=>{el.classList.toggle('minimized');if(id==='expedition'&&el.classList.contains('minimized'))endStoryReading();if(keepSheetVisible(id))clampFolio(el);if(!tiledWorld||id!=='log')remember(el)};
 const start=(e,resizing)=>{if(e.button!==0||e.target.closest('button'))return;e.preventDefault();const r=el.getBoundingClientRect(),sx=e.clientX,sy=e.clientY;e.currentTarget.setPointerCapture(e.pointerId);const node=e.currentTarget;const move=e=>{if(resizing){el.style.width=Math.max(290,Math.min(innerWidth-r.x-6,r.width+e.clientX-sx))+'px';el.style.height=Math.max(165,Math.min(innerHeight-r.y-25,r.height+e.clientY-sy))+'px'}else{el.style.left=Math.max(0,Math.min(innerWidth-r.width,e.clientX-sx+r.x))+'px';el.style.top=Math.max(0,Math.min(innerHeight-55,e.clientY-sy+r.y))+'px'}if(tiledWorld&&id==='log')clampFolio(el);};const end=()=>{node.removeEventListener('pointermove',move);node.removeEventListener('pointerup',end);if(id==='map')renderMap();if(keepSheetVisible(id))clampFolio(el);remember(el)};node.addEventListener('pointermove',move);node.addEventListener('pointerup',end)};el.querySelector('header').onpointerdown=e=>start(e,false);el.querySelector('.resize').onpointerdown=e=>start(e,true);return el}
function endStoryReading(){if(field?.stories.endReading()){ui.dirty=true;updateQueue();fieldUI?.render();saveSoon();}}
function syncToolRail(){$$('#toolrail button[data-tool]').forEach(b=>{const id=b.dataset.tool,w=ui.windows[id];b.classList.toggle('active-win',!!(w&&!w.classList.contains('hidden')));});}
function hideWindow(el){
 folioPulses.get(el)?.close();
 if(el.dataset.win==='expedition')endStoryReading();
 const active=document.activeElement;
 const opener=el.dataset.win==='map'?ui.tacticalMapOpener:el.dataset.win==='buildings'?ui.buildingRegisterOpener:el.dataset.win==='log'?ui.journalOpener:null;
 const restoreFocus=(active===document.body||el.contains(active))?opener:null;
 if(el.dataset.win==='buildings'){
  ui.buildingRegisterOpener=null;
  const sheet=el.querySelector('.sheet');if(tiledWorld&&sheet)sheet.scrollTop=0;
 }
 if(el.dataset.win==='map')ui.tacticalMapOpener=null;
 if(el.dataset.win==='log')ui.journalOpener=null;
 el.classList.add('hidden');hideTooltip();syncToolRail();
 if(el.dataset.win==='settings'&&!$('#start-screen').classList.contains('hidden'))$('#btn-start-opt')?.focus();
 if(restoreFocus)(restoreFocus.isConnected?restoreFocus:$('#world')).focus({preventScroll:true});
}
function focusWindow(el){$$('.win.focus').forEach(x=>x.classList.remove('focus'));el.classList.add('focus');el.style.zIndex=++ui.z}function remember(el){const r=el.getBoundingClientRect();state.layouts[el.dataset.win]={x:r.x,y:r.y,w:r.width,h:parseFloat(el.style.height)};saveSoon()}
// The inventory buttons are below the list. Keep both sheets on screen
// after opening, dragging, restoring a folded window or resizing the game.
function keepSheetVisible(id){
 return id==='character'||(tiledWorld&&(id==='bag'||id==='nearby'||id==='log'));
}
function clampFolio(el,place){
 const {win}=el.dataset;
 if(el.classList.contains('hidden')||(!keepSheetVisible(win)&&!(tiledWorld&&win==='buildings')&&!el.querySelector('.tiled-map-body')))return;
 if(tiledWorld&&win==='log')return fitJournal(el,$('#bottomhud'),place);
 const r=el.getBoundingClientRect();
 const x=Math.max(0,Math.min(r.left,innerWidth-r.width-8)),y=Math.max(0,Math.min(r.top,innerHeight-r.height-8));
 if(x!==r.left)el.style.left=x+'px';
 if(y!==r.top)el.style.top=y+'px';
 if(tiledWorld&&win==='character'){
  const {left,width}=chartDock(x,r.width,innerWidth,$('#bottomhud').getBoundingClientRect().right);
  const dock=$('#care-dock');
  dock.style.left=left+'px';dock.style.width=width+'px';
 }
}
function clampWindows(){
 Object.values(ui.windows).forEach(el=>{
  if(tiledWorld&&el.dataset.win==='log')return clampFolio(el,state.layouts.log||journalDesk);
  el.style.left=Math.max(0,Math.min(parseFloat(el.style.left),innerWidth-Math.min(parseFloat(el.style.width),innerWidth-12)))+'px';
  el.style.top=Math.max(0,Math.min(parseFloat(el.style.top),innerHeight-170))+'px';
  if(keepSheetVisible(el.dataset.win)||el.dataset.win==='map'||el.dataset.win==='buildings')clampFolio(el);
 });
}
function show(id){const el=ui.windows[id];el.classList.remove('hidden','minimized');focusWindow(el);if(folioPulses.has(el))syncFolioPulses();clampWindows();syncToolRail();if(id==='character')renderCharacter();if(id==='craft')renderCraft();if(id==='buildings')renderBuildings();if(id==='log')openJournal();if(id==='settings')renderSettings();if(id==='map')renderMap();if(id==='services')services.render();if(id==='schedule')scheduleUI.render(true);if(id==='expedition')fieldUI.render()}
function toggle(id){if(!ready)return;if(id==='bag'){hideTooltip();const open=ui.windows.bag.classList.contains('hidden');for(const n of ['bag','nearby']){if(open)show(n);else ui.windows[n].classList.add('hidden')}syncToolRail();renderInventories();return}if(ui.windows[id].classList.contains('hidden'))show(id);else hideWindow(ui.windows[id])}
function setupWindows(){win('bag',TXT.bag,68,96,356,340);win('nearby',TXT.nearby,Math.max(78,innerWidth-390),260,356,340);win('character',TXT.character,Math.max(650,innerWidth-448),182,428,488);win('craft',TXT.craft,520,126,460,520);win('buildings',TXT.buildings,Math.max(620,innerWidth-364),165,332,484);win('map',TXT.map,175,115,620,520);win('log',TXT.log,journalDesk.x,journalDesk.y,journalDesk.w,journalDesk.h);ui.windows.character.id='wound-chart';win('settings',TXT.settings,180,160,420,442);win('services',TXT.services,Math.max(78,innerWidth-600),118,540,540);win('schedule',TXT.schedule,Math.max(78,innerWidth-450),130,420,500);win('expedition',TXT.expedition,Math.max(78,innerWidth-600),125,540,540);
 if(tiledWorld)paintLockerWatch=attachLockerWatch(ui.windows,ui.queue,()=>stopActions(TXT.interrupted));
 if(tiledWorld)new ResizeObserver(()=>clampFolio(ui.windows.log)).observe($('#bottomhud'));
 if(tiledWorld)for(const win of [ui.windows.buildings,ui.windows.map,ui.windows.log])
  folioPulses.set(win,attachFolioPulse(win,returnFromFolio,()=>{updateHUD();openWoundChart();},bandageFromFolio));
 fieldUI=new CampusFieldUI(field,{element:ui.windows.expedition.querySelector('.body'),esc,changed:rpgChanged,dungeon:dungeonLedger,confirm:infoDialog,request:requestService,investigate:requestStory,icon:img,move:p=>{moveTo(p.x,p.z,p.name);return{ok:true,message:'正在前往现场目标；抵达后R交互或F拆除。'};}});
 scheduleUI=new CampusScheduleUI(rpg,{element:ui.windows.schedule.querySelector('.body'),esc,start:startSchedule,pause:pauseSchedule,changed:rpgChanged});
 services=new CampusServicesUI(rpg,{element:ui.windows.services.querySelector('.body'),esc,icon:id=>img(DEFS[id]?.icon||'scrap'),request:requestService,changed:rpgChanged,getWorldState:()=>state,onDeliverNpcQuest:()=>deliverNpcQuestSupply(state,()=>{const row=state.bag.find(i=>(i.type==='water'||i.type==='food')&&!i.equipped&&i.qty>=1);if(!row)return{ok:false,message:'背包中缺少可交付的饮用水或食物。'};row.qty-=1;if(row.qty<=0)state.bag.splice(state.bag.indexOf(row),1);rpg.capture();rpg.refresh();return{ok:true};},()=>{state.bag.push(stack('medkit',1),stack('scrap',3));rpg.capture();rpg.refresh();})});
 for(const side of ['bag','nearby']){const el=ui.windows[side];el.querySelector('.body').innerHTML=`<div class="weightline"><span class="ownername"></span><b class="weight"></b></div><div class="toolbar">${side==='nearby'?'<select class="containerchoice" aria-label="container"></select>':''}<input class="search" aria-label="${TXT.search}" placeholder="${TXT.search}"><select class="sort" aria-label="sort"><option value="name">${TXT.name}</option><option value="category">${TXT.category}</option><option value="weight">${TXT.weight}</option></select></div><div class="listhead"><span></span><span>${TXT.name}</span><span>${TXT.quantity}</span><span>${TXT.category}</span><span>${TXT.condition}</span></div><div class="itemlist" role="listbox" aria-multiselectable="true"></div><footer><button class="moveSelected">${TXT.transferSelected}</button>${side==='nearby'?`<button class="takeAll">${TXT.takeAll}</button>`:''}<span class="hint selectedcount"></span></footer>`;
 el.querySelector('.search').oninput=e=>{
  hideTooltip();
  ui.filter[side]=e.target.value;
  if(tiledWorld&&ui.selected[side].size){
   const visible=new Set(itemOrder(side).map(i=>i.id));
   for(const id of ui.selected[side])if(!visible.has(id))ui.selected[side].delete(id);
  }
  renderInventory(side);
 };
 el.querySelector('.sort').onchange=e=>{hideTooltip();ui.sort[side]=e.target.value;renderInventory(side)};
 el.querySelector('.moveSelected').onclick=()=>transferSelected(side);
 if(side==='nearby'){
  el.querySelector('.containerchoice').onchange=e=>{hideTooltip();ui.container=e.target.value;ui.selected.nearby.clear();renderInventory('nearby')};
  el.querySelector('.takeAll').onclick=()=>{
   const c=ownerFor('nearby');
   if(!accessible(c)){say(TXT.tooFar,true);return;}
   const rows=tiledWorld&&ui.filter.nearby.trim()?itemOrder('nearby'):c.items;
   queueTransfers(c.id,'bag',rows.map(i=>({id:i.id,qty:i.qty})));
  };
 }
 const list=el.querySelector('.itemlist');list.addEventListener('click',e=>{const action=e.target.closest('[data-container-action]');if(action&&!action.disabled){requestContainer(ui.container,action.dataset.containerAction);return;}selectItem(e,side);});list.addEventListener('dblclick',e=>{const row=e.target.closest('.itemrow');if(!row)return;const item=currentItem(row.dataset.id,side);if(!item)return say(TXT.missing,true);if(side==='nearby')queueTransfers(ui.container,'bag',[{id:item.id,qty:item.qty}]);else defaultUse(item)});list.addEventListener('contextmenu',e=>{e.preventDefault();const row=e.target.closest('.itemrow');if(row)itemMenu(e,currentItem(row.dataset.id,side),side)});list.addEventListener('dragstart',e=>{const row=e.target.closest('.itemrow');if(!row)return;const id=row.dataset.id;if(!ui.selected[side].has(id)){ui.selected[side].clear();ui.selected[side].add(id)}ui.drag={from:ownerFor(side).id,ids:[...ui.selected[side]]};e.dataTransfer.setData('text/plain',JSON.stringify(ui.drag));e.dataTransfer.effectAllowed='move';hideTooltip()});list.addEventListener('dragend',()=>{$$('.dropover').forEach(x=>x.classList.remove('dropover'));ui.drag=null});el.addEventListener('dragover',e=>{if(!ui.drag)return;e.preventDefault();el.classList.add('dropover');e.dataTransfer.dropEffect='move'});el.addEventListener('dragleave',e=>{if(!el.contains(e.relatedTarget))el.classList.remove('dropover')});el.addEventListener('drop',e=>{e.preventDefault();el.classList.remove('dropover');const d=ui.drag;ui.drag=null;if(!d||d.from===ownerFor(side).id)return;const o=owner(d.from);queueTransfers(d.from,ownerFor(side).id,d.ids.map(id=>o.items.find(i=>i.id===id)).filter(Boolean).map(i=>({id:i.id,qty:i.qty})))});list.addEventListener('pointerover',e=>{const row=e.target.closest('.itemrow');if(row&&!e.buttons){clearTimeout(ui.tooltipTimer);ui.tooltipTimer=setTimeout(()=>showTooltip(e,currentItem(row.dataset.id,side),el),450)}});list.addEventListener('pointerout',hideTooltip);
 }renderInventories();clampWindows();
}
function itemOrder(side){const c=ownerFor(side);if(!c)return[];const f=ui.filter[side].trim().toLowerCase();return c.items.filter(i=>!f||rpg.itemName(i).toLowerCase().includes(f)||i.type.includes(f)||TXT[DEFS[i.type].cat].includes(f)).sort((a,b)=>ui.sort[side]==='weight'?DEFS[b.type].weight*b.qty-DEFS[a.type].weight*a.qty:ui.sort[side]==='category'?DEFS[a.type].cat.localeCompare(DEFS[b.type].cat):DEFS[a.type].name.localeCompare(DEFS[b.type].name,'zh-CN'))}
function selectionText(side,box){
 const selected=ui.selected[side].size;
 if(tiledWorld&&side==='nearby'&&!selected)return lockerTally(box,accessible(box));
 return TXT.selected+' '+selected;
}
function renderInventory(side){
 const el=ui.windows[side],c=ownerFor(side);if(!el||!c)return;
 const locker=tiledWorld&&side==='nearby',reached=accessible(c);
 if(side==='nearby'&&field?.isDungeon){el.querySelector('.ownername').textContent='禁区突围独立行囊';el.querySelector('.weight').textContent='';el.querySelector('.containerchoice').innerHTML='';el.querySelector('.itemlist').innerHTML='<div class="empty">突围战期间随身行囊已封存保护。现场搜集的应急废料与潜能请按 [V] 查看。</div>';el.querySelector('.moveSelected').disabled=true;el.querySelector('.takeAll').disabled=true;el.querySelector('.selectedcount').textContent='';return;}
 el.querySelector('.ownername').textContent=c.name+(side==='nearby'?' / '+distance(c).toFixed(1)+' m':'');
 el.querySelector('.weight').textContent=locker&&(!reached||c.locked||c.searched===false)?'未清点':formatWeight(weight(c.items))+' / '+(Number.isFinite(c.capacity)?c.capacity:'∞')+' kg';
 if(side==='nearby'){const select=el.querySelector('.containerchoice');select.innerHTML=rpg.visibleContainers().map(vc=>{const vd=distance(vc),cue=locker?' · '+lockerCue(vc,vd,accessible(vc)):(vd>3.2?`（距 ${Math.round(vd)}m · 需靠近）`:'（可拿取）');return `<option value="${vc.id}">${esc((vc.marked?'[标记] ':'')+vc.name+cue)}</option>`;}).join('');select.value=ui.container;}
 const tooFarBox=side==='nearby'&&!reached;const gated=side==='nearby'&&(c.locked||c.searched===false),list=el.querySelector('.itemlist');
 const take=side==='nearby'?el.querySelector('.takeAll'):null;
 const openGate=locker&&list.contains(document.activeElement)&&document.activeElement.dataset.box===c.id;
 if(locker){
  list.setAttribute('aria-label',c.name+'物资清单');
  if(gated||tooFarBox)list.removeAttribute('tabindex');
 }
 if(tooFarBox&&!gated){list.innerHTML=`<div class="empty"><p>距离「${esc(c.name)}」过远（${distance(c).toFixed(1)} m），请走近至 3 米内再打开。</p><button id="walk-near-box">走近该容器</button></div>`;const wb=list.querySelector('#walk-near-box');if(wb)wb.onclick=()=>moveTo(c.x,c.z,c.name,c.id);}else if(gated){
  const action=c.locked?'unlock':'search',quote=rpg.containerQuote(c.id,action,{allowApproach:true}),reason=quote.reason||quote.message||'';
  // A vitals refresh can arrive between Tab and Enter. Keep the active
  // locker button mounted until the survivor targets another box or action.
  let button=list.querySelector('[data-container-action]');
  if(!button||button.dataset.containerAction!==action||button.dataset.box!==c.id){
   list.innerHTML=`<div class="empty"><p>${c.locked?'容器已上锁，需要撬棍与5行动体力。':'容器尚未搜刮。'}</p><button data-container-action="${action}"></button><p class="warning" hidden></p></div>`;
   button=list.querySelector('button');
   button.dataset.box=c.id;
  }
  const label=action==='unlock'?'撬锁（10秒）':c.searchProgress>0.05?`继续搜刮 (${Math.round(c.searchProgress*100)}%)`:'搜刮（8.5秒）';
  button.textContent=(reached?'':'靠近并')+label;
  button.disabled=!quote.ok;button.title=reason;
  const notice=list.querySelector('.warning');
  notice.hidden=!reason;notice.textContent=reason;
 }else{
  const items=itemOrder(side);
  list.innerHTML=items.length?items.map(i=>{const d=DEFS[i.type];return `<div class="itemrow${ui.selected[side].has(i.id)?' selected':''}" role="option" aria-selected="${ui.selected[side].has(i.id)}" draggable="true" data-id="${i.id}" data-type="${i.type}">${img(d.icon)}<span class="name">${esc(rpg.itemName(i))}</span><span class="num">${i.qty}</span><span class="type">${TXT[d.cat]}</span><span class="state">${i.equipped?TXT.equipped:(d.slot?Math.ceil(i.dur)+'%':TXT.normal)}</span></div>`;}).join(''):`<div class="empty">${locker&&!c.items.length?'这里已无物资':TXT.empty}</div>`;
 }
 el.querySelector('.selectedcount').textContent=selectionText(side,c);
 el.querySelector('.moveSelected').disabled=!ui.selected[side].size||gated||tooFarBox||!!rpg.inventoryReason();
 if(take){
  const filter=locker&&ui.filter.nearby.trim()!=='';
  const noneShown=filter&&!list.querySelector('.itemrow');
  const handoff=locker&&!gated&&!tooFarBox&&(openGate||document.activeElement===take&&(noneShown||!c.items.length));
  const takeLabel=filter?'拿取所列':TXT.takeAll;
  if(take.textContent!==takeLabel)take.textContent=takeLabel;
  take.disabled=gated||tooFarBox||!c.items.length||noneShown||!!rpg.inventoryReason();
  // The search key vanishes when the drawer opens. Land on the list, not
  // on a transfer action. Never displace a player typing into the filter.
  if(handoff){
   list.tabIndex=0;
   list.focus({preventScroll:true});
  }
 }
}
function renderInventories(){['bag','nearby'].forEach(renderInventory);updateHUD();if(ui.windows.character&&!ui.windows.character.classList.contains('hidden'))renderCharacter()}
function selectItem(e,side){const row=e.target.closest('.itemrow');if(!row)return;const id=row.dataset.id,set=ui.selected[side];if(e.shiftKey&&ui.last[side]){const all=itemOrder(side).map(i=>i.id),a=all.indexOf(ui.last[side]),b=all.indexOf(id);if(a>=0&&b>=0)all.slice(Math.min(a,b),Math.max(a,b)+1).forEach(x=>set.add(x))}else if(e.ctrlKey||e.metaKey){set.has(id)?set.delete(id):set.add(id)}else{set.clear();set.add(id)}ui.last[side]=id;$$(`[data-win="${side}"] .itemrow`).forEach(n=>{const yes=set.has(n.dataset.id);n.classList.toggle('selected',yes);n.setAttribute('aria-selected',yes)});const el=ui.windows[side];el.querySelector('.selectedcount').textContent=selectionText(side,ownerFor(side));el.querySelector('.moveSelected').disabled=!set.size||!!rpg.inventoryReason()||side==='nearby'&&(ownerFor(side).locked||ownerFor(side).searched===false)}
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
function stopActions(reason){const activity=interruptRpg(reason),active=ui.queue.current||ui.queue.jobs.length||ui.path.length||activity;activityRunner.cancel();releaseSchedulePath();ui.queue.current=null;ui.queue.jobs=[];ui.path=[];ui.queue.paused=false;updateQueue();if(active&&reason)say(reason);if(activity)renderInventories();saveSoon();ui.dirty=true}
function rpgChanged(result){
 if(result?.message||result?.reason){
  if(hasRoleEntry(result))notify(result.message);
  else say(result.message||result.reason,!result.ok);
 }
 if(rig?.follow){rig.target=[state.player.x,4,state.player.z];rig.update();}driveSchedule();renderInventories();services?.render();scheduleUI?.render();fieldUI?.render();if(ui.windows.log&&!ui.windows.log.classList.contains('hidden'))renderLog();updateQueue();saveSoon();ui.dirty=true}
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
function enqueueActivity(kind,targetKey,label,onCommit){
 const def=ACTIVITY_DEFS[kind]||ACTIVITY_DEFS.craft;
 const cls=SURVIVOR_CLASSES[state.pz?.survivorClass||'medic'];
 const mult=(kind==='craft'||kind==='barricade')?(cls?.craftTimeMult||1):1;
 const dur=Math.max(2,Math.round(def.duration*mult*10)/10);
 const saved=activityRunner.getSavedProgress(targetKey);
 stopActions();
 enqueue({kind:'activity',actKind:kind,targetKey,label,noiseRadius:def.noiseRadius,noiseInterval:def.noiseInterval,duration:dur,initialElapsed:dur*saved,name:(saved>0.05?`继续${label} (${Math.round(saved*100)}%)`:label),onCommit});
 say(`开始「${label}」（预计 ${Math.ceil(dur*(1-saved))} 秒，声响半径 ${def.noiseRadius}m，遇袭将中断并保留进度）...`);
 return{ok:true,queued:true,duration:dur};
}
function requestContainer(id,action){
 const c=owner(id),quote=rpg.containerQuote(id,action,{allowApproach:true});
 if(!quote.ok){say(quote.reason||quote.message,true);return;}
 const actKind=action==='unlock'?'unlock':'search';
 const def=ACTIVITY_DEFS[actKind];
 const targetKey='cont:'+id+':'+actKind;
 const baseDur=Math.max(quote.duration||2,def.duration);
 const savedFrac=Math.max(activityRunner.getSavedProgress(targetKey),Math.min(0.95,c.searchProgress||0));
 stopActions();if(!accessible(c))enqueue({kind:'move',x:c.x,z:c.z,name:TXT.move+' / '+c.name});
 enqueue({kind:'container',actKind,targetKey,container:id,operation:action,duration:baseDur,initialElapsed:baseDur*savedFrac,name:(action==='unlock'?'撬锁':(savedFrac>0.05?`继续搜刮 (${Math.round(savedFrac*100)}%)`:'搜刮'))+' / '+c.name});ui.mark=[c.x,3.3,c.z];ui.dirty=true;
}
function startJob(job){
 job.elapsed=0;
 if(job.kind==='transfer'){const error=transferError(job.from,job.to,job.id,job.qty);if(error)throw Error(error);}
 if(job.kind==='use'){if(rpg.inventoryReason())throw Error(rpg.inventoryReason());if(!state.bag.some(x=>x.id===job.id))throw Error(TXT.missing);}
 if(job.kind==='service'){const reason=rpg.serviceTargetReason(job.room);if(reason)throw Error(reason);}
 if(job.kind==='activity'){
  const act=activityRunner.start(job.actKind,job.targetKey,{duration:job.duration,label:job.label||job.name,noiseRadius:job.noiseRadius,noiseInterval:job.noiseInterval,onComplete:job.onCommit});
  job.elapsed=act.elapsed;job.duration=act.duration;
 }
 if(job.kind==='container'){
  const quote=rpg.containerQuote(job.container,job.operation);if(!quote.ok)throw Error(quote.reason||quote.message);
  const actKind=job.operation==='unlock'?'unlock':'search';
  const def=ACTIVITY_DEFS[actKind];
  const cObj=owner(job.container);
  const act=activityRunner.start(actKind,job.targetKey||('cont:'+job.container+':'+actKind),{duration:Math.max(quote.duration||2,def.duration),label:job.name,initialProgress:cObj?.searchProgress||0});
  job.elapsed=act.elapsed;job.duration=act.duration;
 }
 if(job.kind==='move'&&field?.active){const result=field.moveTo(job.x,job.z);if(!result.ok)throw Error(result.message);ui.path=field.path();job.startDistance=pathLength(ui.path);job.duration=1;ui.dirty=true;return;}
 if(job.kind==='move'&&tiledWorld&&isDormStudy(ui.indoor)){
  const route=dormFloorRoute(ui.indoor,[state.player.x,state.player.z],[job.x,job.z]);
  if(!route)throw Error(TXT.noPath);
  ui.path=route;job.startDistance=pathLength(ui.path);job.duration=1;ui.dirty=true;return;
 }
 if(job.kind==='move'){let path=findPath(state.player.x,state.player.z,job.x,job.z);if(!path&&(isFree(job.x,job.z)||(ui.seamlessBuildingId||ui.indoor)))path=[[job.x,job.z]];if(!path)throw Error(TXT.noPath);ui.path=path;job.startDistance=pathLength(path);job.duration=1;ui.dirty=true;}
}
function queueTick(dt){
 const q=ui.queue;if(q.paused||field?.active&&field.simulation.state.phase==='paused')return;
 if(!q.current&&q.jobs.length){q.current=q.jobs.shift();try{startJob(q.current);}catch(e){q.current=null;q.jobs=[];say(e.message,true);updateQueue();return;}updateQueue();}
 const job=q.current;if(!job)return;
 if(job.kind==='move'){if(ui.path.length)return;}
 else if(job.kind==='container'||job.kind==='activity'){
  const dangerZ=(state.pz?.zombies||[]).find(z=>z.hp>0&&!(z.knockedDown>0)&&Math.hypot(z.x-state.player.x,z.z-state.player.z)<=3.2);
  const res=activityRunner.tick(dt,{player:state.player,pz:state.pz,threat:dangerZ?dangerZ.name:null});
  if(rpg?.game?.state){rpg.game.state.energy=Math.max(0,Math.min(rpg.game.state.maxEnergy,(state.player.stamina??100)/100*rpg.game.state.maxEnergy));}
  if(res.status==='interrupted'){
   const frac=res.savedProgress||0;
   if(job.kind==='container'){const cObj=owner(job.container);if(cObj)cObj.searchProgress=Math.max(cObj.searchProgress||0,frac);}
   q.current=null;q.jobs=[];updateQueue();
   say(`⚠️ 「${res.reason}」已逼近至 3 米内，「${job.name}」被打断（已保留 ${Math.round(frac*100)}% 进度）！`,true);
   return;
  }
  if(res.status==='running'){job.elapsed=activityRunner.current?.elapsed??job.elapsed;return;}
  job.elapsed=job.duration;
 }else{
  job.elapsed+=dt;
  if(job.elapsed<job.duration)return;
 }
 try{
  if(job.kind==='transfer')commitTransfer(job);if(job.kind==='use')commitUse(job.id);
  if(job.kind==='service'){const result=rpg.perform(job.room,job.run);if(!result.ok)throw Error(result.message||result.reason);rpgChanged(result);}
  if(job.kind==='container'){const cObj=owner(job.container);if(cObj)cObj.searchProgress=0;const result=rpg.operateContainer(job.container,job.operation);if(!result.ok)throw Error(result.reason||result.message);if(job.operation==='search')advanceNpcQuestScavenge(state,1);ui.container=job.container;show('bag');show('nearby');rpgChanged(result);}
  if(job.kind==='move'&&job.open){const c=owner(job.open);if(!accessible(c))throw Error(TXT.tooFar);ui.container=job.open;show('bag');show('nearby');renderInventories();say(TXT.completed+' / '+c.name);}
  if(job.kind==='move'&&!job.open){
   log(TXT.completed+' / '+TXT.move);
   const here=westWalkPin(job);
   if(here)say('抵达'+here.name+' · 留意追赶，按 [C] 查看伤情。');
  }
  q.current=null;if(!q.jobs.length)saveSoon();
 }catch(e){q.current=null;q.jobs=[];say(e.message,true);saveSoon();}
 updateQueue();
}
function updateQueue(){
 syncLockerPulse();
 if(!$('#queue'))return;const q=ui.queue,job=q.current,paused=state.pausedRpgActivity,activity=rpg?.game.state.activity||paused?.activity,plan=rpg?.game.state.schedule;
 const march=westWalkPin(job||q.jobs[0]);
 document.body.classList.toggle('west-march',!!march);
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
 $('#qnext').textContent=q.jobs.length?'后续 '+q.jobs.length+' 项 / '+q.jobs[0].name:(march||job.eastLeg)?'':'无后续行动';
}
function defaultUse(i){if(!i)return;const d=DEFS[i.type];if(d.use)enqueue({kind:'use',id:i.id,duration:d.use==='read'?2.5:1.1,name:TXT.used+' '+d.name});else if(d.slot)toggleEquip(i);else say(d.desc)}function quickUse(type){const i=state.bag.find(i=>i.type===type);if(!i){say('\u80cc\u5305\u4e2d\u6ca1\u6709 '+DEFS[type].name,true);return}defaultUse(i)}
function commitUse(id){const i=state.bag.find(x=>x.id===id);if(!i)throw Error(TXT.missing);const eff=getConsumableEffectiveness(i);if(!eff.usable)throw Error(eff.reason);const result=rpg.consume(i);if(!result.ok)throw Error(result.message);if(eff.degraded)say(eff.reason,true);rpgChanged(result)}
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
function showMenu(x,y,title,entries){const m=$('#menu');delete m.dataset.airdropRef;m.innerHTML='<h4>'+esc(title)+'</h4>';m.classList.remove('hidden');function fill(parent,rows){rows.forEach(a=>{const b=document.createElement('button');b.setAttribute('role','menuitem');b.disabled=!!a.reason;b.innerHTML=esc(a.name)+(a.children?' <span style="float:right">&#8250;</span>':'')+(a.reason?'<small>'+esc(a.reason)+'</small>':'');parent.append(b);const expand=()=>{m.querySelectorAll('.submenu').forEach(el=>{if(!el.contains(b))el.remove()});if(!a.children)return;const sub=document.createElement('div');sub.className='submenu';sub.setAttribute('role','menu');m.append(sub);fill(sub,a.children);const r=b.getBoundingClientRect();sub.style.left=(r.right+sub.offsetWidth+8<innerWidth?r.right+5:Math.max(4,r.left-sub.offsetWidth-5))+'px';sub.style.top=Math.max(4,Math.min(r.top,innerHeight-sub.offsetHeight-8))+'px'};b.onpointerenter=()=>{if(parent===m||a.children)expand()};b.onclick=e=>{e.stopPropagation();if(a.reason)return;if(a.children){expand();return}closeMenu();a.run()};b.onkeydown=e=>{if(e.code==='ArrowRight'&&a.children){e.preventDefault();expand();m.querySelector('.submenu button')?.focus()}}})}fill(m,entries);m.style.left=Math.max(4,Math.min(x,innerWidth-m.offsetWidth-8))+'px';m.style.top=Math.max(4,Math.min(y,innerHeight-m.offsetHeight-8))+'px'}
function closeMenu(){$('#menu')?.classList.add('hidden')}
function showTooltip(e,i,el){
 if(!i||ui.drag||el.classList.contains('hidden'))return;
 const d=DEFS[i.type],t=$('#tooltip');
 t.innerHTML=`<div class="tiphead">${img(d.icon)}<strong>${esc(rpg.itemName(i))}</strong></div><div>${esc(rpg.itemDescription(i))}</div><div class="muted">${TXT.weight} ${formatWeight(d.weight)} / ${TXT.quantity} ${i.qty}</div><div class="muted">\u53f3\u952e\u67e5\u770b\u64cd\u4f5c</div>`;t.classList.remove('hidden');
 // Keep the description off the active item list and its transfer buttons.
 const sheet=el.getBoundingClientRect();
 const right=sheet.right+8,left=sheet.left-t.offsetWidth-8,limit=innerWidth-t.offsetWidth-8;
 const x=right<=limit?right:left>=8?left:Math.max(8,Math.min(e.clientX+16,limit));
 t.style.left=x+'px';
 t.style.top=Math.max(8,Math.min(e.clientY+14,innerHeight-t.offsetHeight-8))+'px';
}
function hideTooltip(){clearTimeout(ui.tooltipTimer);$('#tooltip')?.classList.add('hidden')}
function numberDialog(title,max,fn){const d=$('#dialog');d.innerHTML=`<div class="dialog"><h3>${esc(title)}</h3><p>${TXT.quantity}: 1 - ${max}</p><input id="qtyinput" type="number" min="1" max="${max}" step="1" value="${Math.max(1,Math.floor(max/2))}"><div class="buttons"><button id="dialogcancel">${TXT.cancel}</button><button id="dialogok">${TXT.confirm}</button></div></div>`;d.classList.remove('hidden');$('#qtyinput').focus();$('#qtyinput').select();$('#dialogcancel').onclick=()=>d.classList.add('hidden');$('#dialogok').onclick=()=>{const n=+$('#qtyinput').value;if(!Number.isInteger(n)||n<1||n>max){$('#qtyinput').setCustomValidity('1 - '+max);$('#qtyinput').reportValidity();return}d.classList.add('hidden');fn(n)}}
function infoDialog(title,text,action){const d=$('#dialog');d.innerHTML=`<div class="dialog"><h3>${esc(title)}</h3><p>${esc(text)}</p><div class="buttons"><button id="dialogcancel">${TXT.close}</button>${action?`<button id="dialogok">${TXT.confirm}</button>`:''}</div></div>`;d.classList.remove('hidden');$('#dialogcancel').onclick=()=>d.classList.add('hidden');if(action)$('#dialogok').onclick=()=>{d.classList.add('hidden');action()}}
function togglePzStance(forced){
 const pz=ensurePzState(state,LAYOUT.buildings);
 pz.stance=forced&&(forced==='sneak'||forced==='walk'||forced==='sprint')?forced:(pz.stance==='sneak'?'walk':'sneak');
 const st=STANCES[pz.stance]||STANCES.walk;
 const btn=$('#pz-stance-btn');
 if(btn){btn.innerHTML=SVG_HUD_ICONS.stance+'<span>'+(pz.stance==='sneak'?'潜行':'常速')+'</span><kbd>X</kbd>';btn.classList.toggle('stance-sneak',pz.stance==='sneak');}
 updateHUD();ui.dirty=true;
 const msg=pz.stance==='sneak'?'已压低重心进入「潜行」姿态：脚步声半径降至 4.5 米，尸群察觉范围大幅缩小。':'已恢复「常速步行」姿态：移动速度恢复正常（脚步声半径 11 米）。';
 say(msg);return{ok:true,stance:pz.stance,message:msg};
}
function campusShoutLure(){
 const pz=ensurePzState(state,LAYOUT.buildings),p=state.player;
 const isWhisper=pz.stance==='sneak';
 const rad=isWhisper?9.5:38;
 emitNoiseRipple(state,p.x,p.z,rad,isWhisper?'潜行轻声引尸':'呼喊引尸声');
 updateHUD();ui.dirty=true;
 const msg=isWhisper
  ?'“嘘……过来……”你压低重心发出轻声耳语（声波仅扩散 9.5 米），可单独引出最近的一只感染体而不惊动尸群！'
  :'“喂！在这边！”你发出高分贝呼喊（声波扩散 38 米），周围街区的感染体正闻声向你靠拢！';
 say(msg);return{ok:true,whisper:isWhisper,radius:rad,message:msg};
}
function campusShoveOrStomp(){
 ui.swingAnimUntil=performance.now()+280;ui.dirty=true;
 if(field?.active)return rpgChanged(field.action('dash'));
 const res=performCampusShoveOrStomp(state,rpg,ui.indoor?isFreeIndoor:isFree);if(res.ok&&res.target){spawnFloater(res.target.x,5.4,res.target.z,res.mode==='stomp'?'踩踏 -'+res.dmg:'推倒!',res.mode==='stomp'?'crit':'info');triggerHitImpact(30);if(res.killed)advanceTutorial(3);}
 pzAudio.enabled=state.options.sound!==false;pzAudio.playSwing(!!res.ok);
 say(res.message,!res.ok);
 updateHUD();renderInventories();ui.dirty=true;saveSoon();
 return res;
}
function campusToggleDoor(doorId=null){
 const res=toggleCampusDoor(state,doorId);
 pzAudio.enabled=state.options.sound!==false;if(res.ok)pzAudio.playLoot();
 say(res.message,!res.ok);
 updateHUD();ui.dirty=true;saveSoon();
 return res;
}
function campusContextInteract(){
 const pz=ensurePzState(state,LAYOUT.buildings),p=state.player;
 if(tiledWorld&&ui.indoor){
  const exit=ui.indoor.props.find(prop=>prop.kind==='exit');
  if(exit&&Math.hypot(exit.x-p.x,exit.z-p.z)<=1.8)return exitBuildingInterior();
  if(isDormStudy(ui.indoor)){
   const prop=ui.indoor.props.find(q=>q.id===DORM_STUDY.prop);
   if(prop&&Math.hypot(prop.x-p.x,prop.z-p.z)<=DORM_STUDY.reach)return collectDormStudy(prop);
  }
 }
 if(tiledWorld&&!ui.indoor&&!field?.active){
  if(!isWorldPaused()){
   if(IS_NORTH_WATCH){
    const v=currentNorth();
    if(v?.action)return executeNorth('field');
    if(v?.phase==='filed'&&northSituation().atA){
     const message='两人已经归队。按 [B] 翻回单。';notify(message);return {ok:true,message};
    }
    if(v?.atSite){notify(v.title+' · '+v.detail);return {ok:false,message:v.detail};}
   }
   if(currentGridVisit()?.near)return connectGridSite();
   const east=currentEastVisit();
   if(east?.action)return submitEast(east.action);
   if(east?.here==='lamp'&&east.record){
    const message=eastEntry(east.record);notify(message);return {ok:true,message};
   }
   if(currentFieldNote()?.near)return ['tune','filed'].includes(westPhase(state))?openWestWatch():checkFieldNote();
   if(currentAidVisit()?.near)return collectStandAid();
  }
  const building=LAYOUT.buildings.find(b=>tiledDoorReachable(nav,b,p));
  if(building)return enterBuildingInterior(building.id);
 }
 const nearDoor=(tiledWorld&&!ui.indoor?[]:(pz.doors||[])).filter(d=>Math.hypot(d.x-p.x,d.z-p.z)<=3.4).sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z))[0];
 const activeProps=(ui.indoor?.props)||(ui.seamlessScene?.props)||[];
 const nearProp=activeProps.filter(pr=>pr.kind!=='exit'&&Math.hypot(pr.x-p.x,pr.z-p.z)<=3.2).sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z))[0];
 if(nearProp&&(!nearDoor||Math.hypot(nearProp.x-p.x,nearProp.z-p.z)<Math.hypot(nearDoor.x-p.x,nearDoor.z-p.z))){
  return interactIndoorProp(nearProp.id);
 }
 if(nearDoor){
  return campusToggleDoor(nearDoor.id);
 }
 const nearVeh=(pz.vehicles||[]).find(v=>Math.hypot(v.x-p.x,v.z-p.z)<=3.8);
 if(nearVeh)return campusVehicleAction(nearVeh.id,'toggle_drive');
 if($('#edge-prompt')&&!$('#edge-prompt').classList.contains('hidden')){$('#edge-prompt').click();return{ok:true,message:'已触发边界/门廊交互'};}
 const nearCont=rpg.visibleContainers().find(c=>distance(c)<=3.2);
 if(nearCont){if(nearCont.locked){requestContainer(nearCont.id,'unlock');return{ok:true,message:'开始撬锁：'+nearCont.name};}if(nearCont.searched===false){requestContainer(nearCont.id,'search');return{ok:true,message:'开始搜刮：'+nearCont.name};}ui.container=nearCont.id;show('bag');show('nearby');renderInventories();return{ok:true,message:'已打开附近容器：'+nearCont.name};}
 if(tiledWorld&&!ui.indoor&&!field?.active){
  const drop=!isWorldPaused()&&dropTarget(campusDrops());
  if(drop)return campusLootAirdrop(drop.id);
  const message=teachingWallNotice(tiledWorld,p);
  if(message){notify(message);return {ok:false,message};}
 }
 const msg='附近 3.5 米内没有可交互的房门、家具、载具或容器（走近房门/电视/冰箱/洗手池/载具后按 [E] 即可交互）。';
 say(msg,true);return{ok:false,message:msg};
}

function spawnFloater(wx,wy,wz,text,cls='hit'){
 if(!rig||!$('#combat-floaters'))return;
 const sc=rig.project([wx,wy,wz]);
 const el=document.createElement('div');
 el.className='dmg-floater '+cls;
 el.textContent=text;
 el.style.left=sc.x+'px';el.style.top=sc.y+'px';
 $('#combat-floaters').append(el);
 setTimeout(()=>el.remove(),860);
}
function triggerHitImpact(ms=35){
 ui.hitstopUntil=performance.now()+ms;
 const c=$('#world');
 if(c){c.style.transform='translate(3px,-2px)';setTimeout(()=>{c.style.transform='';},75);}
}
function campusDodgeRoll(){
 if(field?.active)return rpgChanged(field.action('dash'));
 let mx=0,mz=0;
 if(ui.keys.has('KeyW')){mx-=Math.sin(rig.yaw);mz-=Math.cos(rig.yaw);}
 if(ui.keys.has('KeyS')){mx+=Math.sin(rig.yaw);mz+=Math.cos(rig.yaw);}
 if(ui.keys.has('KeyA')){mx-=Math.cos(rig.yaw);mz+=Math.sin(rig.yaw);}
 if(ui.keys.has('KeyD')){mx+=Math.cos(rig.yaw);mz-=Math.sin(rig.yaw);}
 const res=performCampusDodgeRoll(state,mx,mz,ui.indoor?isFreeIndoor:isFree);
 pzAudio.enabled=state.options.sound!==false;pzAudio.playSwing(!!res.ok);
 if(res.ok){
  const _dCost=SURVIVOR_CLASSES[state.pz?.survivorClass||'medic']?.dodgeSta??16;if(rpg?.game?.state){rpg.game.state.energy=Math.max(0,(rpg.game.state.energy??100)-_dCost);state.player.stamina=rpg.game.state.energy/rpg.game.state.maxEnergy*100;}
  spawnFloater(state.player.x,5.5,state.player.z,'战术翻滚!','info');
  if(rig.follow){rig.target=[state.player.x,4,state.player.z];rig.update();}
 }
 say(res.message,!res.ok);
 updateHUD();ui.dirty=true;saveSoon();
 return res;
}
function inheritSameWorldNewSurvivor(){
 const oldPz=state.pz;
 if(ui.indoor)exitBuildingInterior({rescue:true});
 const keepDays=oldPz?.dayNumber||7,keepClock=oldPz?.clockMinutes||1000,keepDoors=oldPz?.doors,keepBar=oldPz?.barricades,keepDecals=oldPz?.bloodDecals;
 const fresh=initialState();
 // A new survivor inherits the same R277 world and its consumed fixture stock.
 if(tiledWorld){
  if(IS_NORTH_WATCH)fresh.northWatch=state.northWatch;
  if(gridRestored(state))fresh.gridService=state.gridService;
  if(eastReceipt(state))fresh.eastWatch=state.eastWatch;
  if(fieldNoteRecorded(state))fresh.fieldNote=state.fieldNote;
  if(westWatchLinked(state))fresh.westWatch=state.westWatch;
  if(state.relayDispatch)fresh.relayDispatch={...state.relayDispatch};
  if(aidCacheIssued(state))fresh.aidCache=state.aidCache;
  if(dormStudySearched(state))fresh.dormStudy=state.dormStudy;
 }
 fresh.options={...state.options};
 state=fresh;
 const pz=ensurePzState(state,LAYOUT.buildings);
 if(tiledWorld)seedTiledActors(pz,tiledWorld);
 pz.dayNumber=keepDays;pz.clockMinutes=keepClock;
 if(rpg)rpg.attach(state,{fresh:true});
 if(keepDoors)pz.doors=keepDoors;
 if(keepBar)pz.barricades=keepBar;
 if(keepDecals)pz.bloodDecals=keepDecals;
 pz.invulnUntil=performance.now()/1000+3.0;
 setView('follow');if(tiledWorld)updateTiledDistrict();
 applyUiPrefs();renderInventories();renderHotbar();updateHUD();renderQuestTracker();persist();ui.dirty=true;
 say(`新幸存者已接手封锁第 ${keepDays} 日的同一世界（保留已开启门窗、防暴木板与时间演进）！`);
}
function casualtyModal(){return $('#dialog[data-casualty]:not(.hidden)');}
function showCasualtyReport(title,text,terminal=false,slip=null){
 const d=$('#dialog');
 const inspect=slip?.next?()=>{delete d.dataset.casualty;focusWoundChart(slip.next.id);}:null;
 infoDialog(title,text,terminal?()=>{delete d.dataset.casualty;inheritSameWorldNewSurvivor();$('#world').focus({preventScroll:true});}:inspect);
 d.dataset.casualty=terminal?'fallen':'rescued';
 if(slip){
  const card=d.querySelector('.dialog');
  card.setAttribute('role','dialog');card.setAttribute('aria-modal','true');
  card.setAttribute('aria-label',title);card.setAttribute('aria-describedby','rescue-slip');
  card.querySelector('p').insertAdjacentHTML('beforebegin',slip.markup);
  if(inspect)$('#dialogok').textContent='[C] 查看'+slip.next.short+'伤情';
 }
 const close=$('#dialogcancel');
 close.textContent=terminal?'返回标题':'收起医护记录';
 close.onclick=()=>{delete d.dataset.casualty;d.classList.add('hidden');if(terminal)showStartScreen();else $('#world').focus({preventScroll:true});};
 if(terminal)$('#dialogok').textContent='派遣新幸存者';
 close.focus({preventScroll:true});
}
function showFallenReport(){
 const pz=state.pz;
 showCasualtyReport('角色阵亡 · 本局终结',`封锁第 ${pz.dayNumber||7} 日，${pz.fallenSurvivor.attacker}致命。累计击杀 ${pz.kills||0} 只感染体。值守簿已封存；下一名幸存者可以接手现有工事。`,true);
}
function handlePlayerKnockout(){
 const camp=IS_NORTH_WATCH?NORTH_ROAD[0]:tiledWorld?tiledWorld.start:LEGACY_RECOVERY_CAMP;
 const outcome=resolveCampusKnockout(state,rpg.game.state,{camp,permaDeath:getDifficultyMods(state).permaDeath,now:performance.now()/1000});
 if(!outcome)return;
 // Capture the paid losses before interrupting an RPG occupation (interrupt may refresh inventory).
 rpg.capture();interruptRpg('幸存者重伤，当前排程已暂停。');activityRunner.cancel();
 clearCasualtyOrders(ui);ui.cancelWorldPointer?.();closeMenu();hideTooltip();
 if(outcome.terminal){
  updateQueue();persist();showFallenReport();return;
 }
 if(ui.indoor)exitBuildingInterior({rescue:true});
 rpg.refresh();setView('follow');if(tiledWorld)updateTiledDistrict();
 updateQueue();updateHUD();renderInventories();renderQuestTracker();ui.dirty=true;
 const lost=outcome.lost.map(({type,qty})=>DEFS[type].name+'×'+qty);
 persist();
 const slip=rescueSlip(state.pz,outcome.treatedPart,rpg.game.state,carriedDressing());
 showCasualtyReport('医护记录 · '+camp.name,`你因「${outcome.attacker}」重伤昏迷，已送回${camp.name}。生命上限下降 10%。${lost.length?'撤离途中遗落：'+lost.join('、'):''}`,false,slip);
}

function campusMeleeSwing(){ui.swingAnimUntil=performance.now()+380;ui.dirty=true;
 if(field?.active)return rpgChanged(field.action('dash'));
 const res=performCampusMeleeSwing(state,rpg);pzAudio.enabled=state.options.sound!==false;pzAudio.playSwing(!!res.ok);
 if(res.ok&&res.target){
  spawnFloater(res.target.x,5.4,res.target.z,(res.dmg>=32?'暴击 -':'-')+res.dmg+(res.killed?' 击毙!':''),res.dmg>=32?'crit':'hit');
  triggerHitImpact(35);
  if(res.killed)advanceTutorial(3);
 }
 say(res.message,!res.ok);
 updateHUD();renderInventories();ui.dirty=true;saveSoon();
 return res;
}
function campusFireWeapon(){
 if(field?.active)return rpgChanged(field.action('interact'));
 const res=fireCampusWeapon(state,rpg);pzAudio.enabled=state.options.sound!==false;if(res.ok){pzAudio.playGunshot(!!state.pz?.weaponMods?.suppressor);if(res.target)spawnFloater(res.target.x,5.5,res.target.z,'-'+(res.dmg||36)+(res.killed?' 爆头!':''),'crit');if(res.killed)advanceTutorial(3);}
 say(res.message,!res.ok);
 updateHUD();renderInventories();ui.dirty=true;saveSoon();
 return res;
}
function campusVehicleAction(vehId,action='toggle_drive'){
 const res=interactCampusVehicle(state,vehId,action,qty=>{
  const row=state.bag.find(i=>i.type==='scrap'&&i.qty>=qty);
  if(!row)return{ok:false,message:'随身金属废料不足 '+qty+' 份！'};
  row.qty-=qty;if(row.qty<=0)state.bag.splice(state.bag.indexOf(row),1);
  rpg.capture();rpg.refresh();return{ok:true};
 });
 pzAudio.enabled=state.options.sound!==false;if(action==='siren')pzAudio.playSiren();
 say(res.message,!res.ok);
 updateHUD();renderInventories();if(ui.windows.buildings&&!ui.windows.buildings.classList.contains('hidden'))renderBuildings();
 ui.dirty=true;saveSoon();return res;
}
function campusTendCrop(cropId){
 const res=tendCampusCrop(state,cropId,(type,qty)=>{
  const existing=state.bag.find(i=>i.type===type&&!i.coreGear&&!i.equipped);
  if(existing)existing.qty+=qty;else state.bag.push(stack(type,qty,100,false));
  return true;
 });
 if(res.ok){rpg.capture();rpg.refresh();}
 say(res.message,!res.ok);
 renderInventories();if(ui.windows.buildings&&!ui.windows.buildings.classList.contains('hidden'))renderBuildings();
 ui.dirty=true;saveSoon();return res;
}
function campusCorpseAction(zedId,mode='loot'){
 const res=handleZombieCorpse(state,zedId,mode,(type,qty)=>{
  const existing=state.bag.find(i=>i.type===type&&!i.coreGear&&!i.equipped);
  if(existing)existing.qty+=qty;else state.bag.push(stack(type,qty,100,false));
  return true;
 });
 if(res.ok){rpg.capture();rpg.refresh();}
 say(res.message,!res.ok);
 updateHUD();renderInventories();ui.dirty=true;saveSoon();return res;
}
function carriedDressing(){
 return state.bag.find(i=>['bandage','medkit'].includes(i.type)&&i.qty>0);
}
function queueDressing(partId){
 return enqueueActivity('bandage','band:'+partId,'包扎止血',()=>campusBandagePart(partId));
}
function bandageFromFolio(partId){
 const part=state.pz.parts[partId];
 if(!part||part.wound==='none'||part.bandaged||rpg.inventoryReason()||!carriedDressing())return;
 if(returnFromFolio())queueDressing(partId);
}
function campusBandagePart(partId){
 const res=bandagePart(state,partId,()=>{
  const row=carriedDressing();
  if(!row)return{ok:false,message:'随身行囊中没有洁净绷带或急救包！'};
  return rpg.consume(row);
 });
 say(res.message,!res.ok);
 renderInventories();if(ui.windows.character&&!ui.windows.character.classList.contains('hidden'))renderCharacter();
 saveSoon();return res;
}
function togglePzFlashlight(){
 const pz=ensurePzState(state,LAYOUT.buildings);
 pz.flashlightOn=!pz.flashlightOn;
 const btn=$('#pz-flash-btn');
 if(btn)btn.classList.toggle('stance-sneak',pz.flashlightOn);
 updateHUD();ui.dirty=true;
 const msg=pz.flashlightOn?'已开启「战术手电筒光锥」：前方路面照明与夜间视野提升 35%，但光线容易引起尸群注意。':'已关闭「战术手电筒」：隐匿于夜色与阴影中。';
 say(msg);return{ok:true,flashlightOn:pz.flashlightOn,message:msg};
}
function campusClinicalTreat(partId,mode){
 const res=disinfectOrSplintPart(state,partId,mode,reqType=>{
  const row=state.bag.find(i=>i.type===reqType&&i.qty>0);
  if(!row)return{ok:false,message:'随身行囊缺少所需耗材：'+(DEFS[reqType]?.name||reqType)+'！'};
  row.qty-=1;if(row.qty<=0)state.bag.splice(state.bag.indexOf(row),1);
  rpg.capture();rpg.refresh();return{ok:true};
 });
 say(res.message,!res.ok);
 renderInventories();if(ui.windows.character&&!ui.windows.character.classList.contains('hidden'))renderCharacter();
 saveSoon();return res;
}
function campusCraftRecipe(recipeId){
 const bench=state.containers?.find(x=>x.id==='workshop')||{x:-102,z:465};const res=craftSurvivalRecipe(state,recipeId,costs=>{
  for(const c of costs){
   const total=state.bag.filter(i=>i.type===c.type&&!i.equipped).reduce((s,i)=>s+i.qty,0);
   if(total<c.qty)return{ok:false,message:`材料不足：需要 ${DEFS[c.type]?.name||c.type} ×${c.qty}（当前未装备仅 ${total}）`};
  }
  for(const c of costs){
   let rem=c.qty;
   for(let k=state.bag.length-1;k>=0&&rem>0;k--){
    const it=state.bag[k];
    if(it.type===c.type&&!it.equipped){
     const take=Math.min(rem,it.qty);
     it.qty-=take;rem-=take;
     if(it.qty<=0)state.bag.splice(k,1);
    }
   }
  }
  return{ok:true};
 },(type,qty)=>{
  const existing=state.bag.find(i=>i.type===type&&!i.coreGear&&!i.equipped);
  if(existing)existing.qty+=qty;else state.bag.push(stack(type,qty,100,false));
  return true;
 },{requireBench:true,benchPos:bench,nearBench:!!ui.indoor||!!ui.seamlessScene});
 if(res.ok){rpg.capture();rpg.refresh();}
 say(res.message,!res.ok);
 renderInventories();if(ui.windows.craft&&!ui.windows.craft.classList.contains('hidden'))renderCraft();
 ui.dirty=true;saveSoon();return res;
}
function campusTriggerEvent(kind){
 const res=triggerCampusMetaEvent(state,kind);
 say(res.message,!res.ok);
 updateHUD();if(ui.windows.craft&&!ui.windows.craft.classList.contains('hidden'))renderCraft();
 if(ui.windows.buildings&&!ui.windows.buildings.classList.contains('hidden'))renderBuildings();
 ui.dirty=true;saveSoon();return res;
}
function campusDrops(){
 if(tiledWorld)return tiledAirdrops(state,nav,!ui.indoor&&!field?.active);
 return (state.pz?.airdrops||[]).filter(d=>!d.looted);
}
function approachDrop(id){
 const drop=campusDrops().find(d=>d.id===id);
 if(drop&&!isWorldPaused())moveTo(drop.x,drop.z,drop.name);
}
function campusLootAirdrop(dropId){
 const pz=ensurePzState(state,LAYOUT.buildings);
 const drop=tiledWorld?dropTarget(campusDrops(),dropId):(pz.airdrops||[]).find(d=>d.id===dropId);
 if(tiledWorld&&(!drop||isWorldPaused()||!ready||!playOwner||restoreTransition||rpg.suspendedSave||!authorStillHoldsArchive()))
  return {ok:false,message:'走近补给箱再开箱。'};
 if(!drop)return{ok:false,message:'未找到空投补给箱。'};
 if(!tiledWorld&&distance(drop)>AIRDROP_REACH){
  moveTo(drop.x,drop.z,drop.name);
  const msg='正在前往「'+drop.name+'」落点，抵达后即可开启补给箱。';
  say(msg);return{ok:true,approaching:true,message:msg};
 }
 const res=lootAirdropCrate(state,drop.id,(type,qty)=>{
  const existing=state.bag.find(i=>i.type===type&&!i.coreGear&&!i.equipped);
  if(existing)existing.qty+=qty;else state.bag.push(stack(type,qty,100,false));
  return true;
 });
 if(res.ok){
  rpg.capture();rpg.refresh();
  const lootText=res.gained.map(pair=>{const[t,q]=pair.split(':');return (DEFS[t]?.name||t)+' ×'+q;}).join('、');
  res.message+='，获得：'+lootText+'！';
 }
 say(res.message,!res.ok);
 renderInventories();if(ui.windows.buildings&&!ui.windows.buildings.classList.contains('hidden'))renderBuildings();
 ui.dirty=true;saveSoon();return res;
}
function campusSetAgentDiplomacy(agentId,mode){
 const pz=ensurePzState(state,LAYOUT.buildings),ag=(pz.rivalAgents||[]).find(a=>a.id===agentId);
 if(!ag)return{ok:false,message:'未找到该智能体。'};
 if(mode==='trade'){
  const repMod=getFactionTradeModifiers(state,'camp');if(!repMod.serviceAvailable){say(repMod.reason,true);return{ok:false,message:repMod.reason};}
  const scrapRow=state.bag.find(i=>i.type==='scrap'&&i.qty>=2);
  if(!scrapRow){const msg='需要 2 份金属废料才能与 '+ag.name+' 交换战地急救绷带！';say(msg,true);return{ok:false,message:msg};}
  scrapRow.qty-=2;if(scrapRow.qty<=0)state.bag.splice(state.bag.indexOf(scrapRow),1);
  const bRow=state.bag.find(i=>i.type==='bandage'&&!i.equipped);
  if(bRow)bRow.qty+=2;else state.bag.push(stack('bandage',2,100,false));
  rpg.capture();rpg.refresh();renderInventories();
  const msg=`与「${ag.name}」完成无线电物资互换：交出金属废料 ×2，换得洁净绷带 ×2！`;
  say(msg);return{ok:true,message:msg};
 }
 ag.diplomacy=mode;
 ag.hostile=mode==='hostile';
 if(mode==='hostile')adjustFactionReputation(state,'camp',-25,'向营地伙伴宣战');
 ag.intent=mode==='following'?'已结盟随行护卫：紧跟幸存者并协防周围感染体':mode==='hostile'?'敌对交火状态：无差别攻击靠近的目标':'巡查校园街区与搜寻空投箱';
 const msg=mode==='following'?`「${ag.name}」已收到无线电指令，加入你的随行护卫小队！`:mode==='hostile'?`警告：你向「${ag.name}」发出了敌对通牒，双方进入乱斗交火状态！`:`已与「${ag.name}」保持中立守望关系。`;
 say(msg,mode==='hostile');
 if(ui.windows.buildings&&!ui.windows.buildings.classList.contains('hidden'))renderBuildings();
 ui.dirty=true;saveSoon();return{ok:true,diplomacy:mode,message:msg};
}

function renderTvWindow(){
 const el=$('#pz-tv-win');if(!el)return;
 const tv=ui.indoor?.props?.find(p=>p.id==='valutech-tv');
 if(!tv||!ui.tvOpen){el.classList.add('hidden');return;}
 el.classList.remove('hidden');
 const vol=tv.volume??7;
 const bars=Array.from({length:10},(_,i)=>`<i data-tv-vol="${i+1}" class="${i<vol?'on':''}"></i>`).join('');
 const channels=['Life and Living TV','Automated Emergency Broadcast','Triple-N Kentucky News','Paws & Claws TV'];
 el.innerHTML=`<div class="tv-head"><button data-tv-close="1" title="关闭">⊗</button><span>瓦卢科技电视</span><button title="置顶">⊤</button></div><div class="tv-sec">一般</div><div class="tv-row"><div class="tv-icon-box"><svg width="24" height="22" viewBox="0 0 24 22" fill="none"><rect x="3" y="4" width="18" height="13" rx="1.5" fill="#485052" stroke="#9aa4a6" stroke-width="1.3"/><rect x="5" y="6" width="11" height="9" fill="#222a2c"/><line x1="18" y1="7" x2="19.5" y2="7" stroke="#d0d6d8" stroke-width="1.3"/><line x1="18" y1="10" x2="19.5" y2="10" stroke="#d0d6d8" stroke-width="1.3"/><line x1="6" y1="17" x2="5" y2="20" stroke="#786452" stroke-width="2"/><line x1="18" y1="17" x2="19" y2="20" stroke="#786452" stroke-width="2"/></svg></div><div class="tv-meta"><div>设备: 瓦卢科技电视</div><div>频道: ${esc(tv.channel||'Life and Living TV')}</div></div></div><div class="tv-sec">电源</div><div class="tv-row"><span class="tv-led ${tv.power===false?'off':''}"></span><button data-tv-power="1" style="height:22px;padding:0 8px;font-size:11px">${tv.power===false?'开启':'关闭'}</button><span class="tv-power-txt">${tv.power===false?'电视已关闭。':'电力来源就在附近。'}</span></div><div class="tv-sec">音量</div><div class="tv-row"><span style="font-size:13px">🔊</span><div class="tv-vol-bars">${bars}</div></div><div class="tv-sec">频道</div><div class="tv-chan-wrap"><select id="tv-chan-sel">${channels.map(c=>`<option value="${esc(c)}" ${c===tv.channel?'selected':''}>${esc(c)}</option>`).join('')}</select><button class="tv-btn" data-tv-tune="1">切换频道</button></div>`;
 el.onclick=e=>{
  if(e.target.dataset.tvClose){ui.tvOpen=false;el.classList.add('hidden');return;}
  if(e.target.dataset.tvPower){tv.power=!tv.power;renderTvWindow();ui.dirty=true;return;}
  if(e.target.dataset.tvVol){tv.volume=Number(e.target.dataset.tvVol);renderTvWindow();return;}
  if(e.target.dataset.tvTune){
   const sel=el.querySelector('#tv-chan-sel');
   if(sel)tv.channel=sel.value;
   const lines={'Life and Living TV':'Clothes of distinction, at fine prices','Automated Emergency Broadcast':'Knox Event Quarantine: Remain indoors...','Triple-N Kentucky News':'Military blockade holds along Ohio River','Paws & Claws TV':'woof! *happy bark*'};
   tv.broadcastText=lines[tv.channel]||'Clothes of distinction, at fine prices';
   const pz=ensurePzState(state,LAYOUT.buildings);
   if(pz.skills?.carpentry){pz.skills.carpentry.xp+=18;if(pz.skills.carpentry.xp>=pz.skills.carpentry.level*50&&pz.skills.carpentry.level<5){pz.skills.carpentry.xp-=pz.skills.carpentry.level*50;pz.skills.carpentry.level++;}}
   renderTvWindow();ui.dirty=true;
   say(`已调谐瓦卢科技电视至「${tv.channel}」，收看教学广播获得木工与生存经验 (+18 XP)！`);
  }
 };
}
function isFreeIndoor(x,z){
 const ind=ui.indoor;if(!ind)return true;
 if(ind.walkBounds)return canStandOnDormFloor(ind,x,z);
 if(Math.abs(x-ind.centerX)>ind.width/2-0.6||Math.abs(z-ind.centerZ)>ind.depth/2-0.6)return false;
 for(const o of ind.obstacles){
  if(Math.abs(x-o.x)<o.w/2+0.38&&Math.abs(z-o.z)<o.d/2+0.38)return false;
 }
 return true;
}
function enterBuildingInterior(buildingId='dorm-08',floor=1,roomMode='living'){
 if(field?.active)return{ok:false,message:'请先从野外返回校园，再进入楼宇室内场景。'};
 if(tiledWorld){
  const binding=tiledWorld.getBuilding(buildingId);
  if(!binding?.playableInterior)return{ok:false,message:'这栋楼目前只开放室外巡察。'};
  if(ui.indoor&&ui.indoor.buildingId!==binding.id){
   const message='请先从当前楼门回到室外。';notify(message,true);return{ok:false,message};
  }
  if(!ui.indoor&&!tiledDoorReachable(nav,binding,state.player)){
   moveTo(binding.entrance[0],binding.entrance[2],buildingName(binding));
   return {ok:true,walking:true,message:'已标记楼门。到达后按 E 进入。'};
  }
  if(binding.openFloors===1){floor=1;roomMode=binding.interiorMode;}
  else if(binding.interiorMode==='auto'&&roomMode==='living')roomMode='auto';
 }
 const b=LAYOUT.buildings.find(x=>x.id===buildingId)||LAYOUT.buildings[0];
 const pz=ensurePzState(state,LAYOUT.buildings);
 const targetFloor=Math.max(1,Math.min(b.floors||6,Number(floor)||1));
 if(!ui.indoor){
  if(tiledWorld&&b.id===DORM_STUDY.buildingId)ui.dormReturnView={yaw:rig.yaw,pitch:rig.pitch,height:rig.height,
   target:[...rig.target],follow:rig.follow,lastDimetric:rig.lastDimetric,mode:$('#views .active')?.dataset.view};
  ui.outdoorReturnPos={x:state.player.x,z:state.player.z};
  ui.outdoorZombies=pz.zombies;
 }
 const planks=pz.barricades?.[b.id]?.planks||0;
 const scene=createIndoorScene({...b,name:buildingName(b)},targetFloor,makeBox,planks,model,roomMode);
 if(tiledWorld&&isDormStudy(scene)){
  fitDormFloor(scene);scene.maxFloors=1;
  scene.zombies=[];
  scene.props=scene.props.filter(prop=>prop.kind==='exit'||prop.id===DORM_STUDY.prop);
  const wardrobe=scene.props.find(prop=>prop.id===DORM_STUDY.prop);
  if(wardrobe){
   wardrobe.name='书房木衣柜';wardrobe.desc='楼内留存的生存手册和绷带。';wardrobe.looted=dormStudySearched(state);
  }
 }
 if(tiledWorld)stopActions();
 endInspection();ui.indoor=scene;
 pz.zombies=scene.zombies;
 state.player.x=scene.spawn.x;
 state.player.z=scene.spawn.z;
 ui.path=[];ui.mark=null;
 $('#world-hover').classList.add('hidden');
 renderer.setModel(scene.model);
 rig.follow=false;
 rig.target=[...scene.model.center];
 rig.height=roomMode==='bathroom'?18.5:21.5;
 rig.yaw=0.78;
 rig.pitch=0.64;
 rig.update();
 if(tiledWorld&&isDormStudy(scene)){
  ui.tvOpen=false;
  renderTvWindow();
 }else if(roomMode==='living'){
  ui.tvOpen=true;
  renderTvWindow();
 }else{
  ui.tvOpen=false;
  renderTvWindow();
  let cab=state.containers.find(c=>c.id==='cabinet');
  if(!cab){
   cab={id:'cabinet',name:'Cabinet',x:scene.spawn.x,z:scene.spawn.z,capacity:10,items:[stack('medkit',1,100,false),stack('bandage',8,100,false)]};
   state.containers.push(cab);
  }else{
   cab.x=scene.spawn.x;cab.z=scene.spawn.z;
  }
  ui.container='cabinet';
 }
 $('#location').classList.remove('dorm-approach');
 $('#location').innerHTML=buildingName(b)+' · '+targetFloor+'F 室内剖面<br><span class="muted">'+(tiledWorld&&isDormStudy(scene)?'一楼书房 · 走近衣柜按 [E]':'室内探索 · 按 [E] 开关门或返回室外')+'</span>';
 $('#engine').textContent=renderer.name+' / INDOOR '+targetFloor+'F';
 $('#worldlabels').innerHTML='';delete $('#worldlabels').dataset.scene;
 if(ui.windows.buildings&&!ui.windows.buildings.classList.contains('hidden'))renderBuildings();
 if(ui.windows.map&&!ui.windows.map.classList.contains('hidden'))renderMap();
 renderInventories();if(tiledWorld)renderQuestTracker();
 ui.dirty=true;
 const msg=tiledWorld&&isDormStudy(scene)?'进入08号宿舍一楼。书房在左侧，走近木衣柜按 [E]。':`已推门进入「${buildingName(b)}」第 ${targetFloor}/${b.floors} 层 3D 原位剖面室内（${roomMode==='bathroom'?'独立蓝砖浴室':'客厅/书房/厨餐厅'}）！`;
 say(msg);return{ok:true,buildingId:b.id,floor:targetFloor,roomMode,message:msg};
}
function exitBuildingInterior({rescue=false}={}){
 if(!ui.indoor)return{ok:false,message:'当前已在户外校园街道。'};
 const oldName=ui.indoor.buildingName;
 const pz=ensurePzState(state,LAYOUT.buildings);
 if(ui.outdoorZombies)pz.zombies=ui.outdoorZombies;
 if(!rescue&&ui.outdoorReturnPos){state.player.x=ui.outdoorReturnPos.x;state.player.z=ui.outdoorReturnPos.z;}
 ui.indoor=null;ui.tvOpen=false;renderTvWindow();ui.outdoorZombies=null;ui.outdoorReturnPos=null;ui.path=[];ui.mark=null;
 $('#world-hover').classList.add('hidden');
 renderer.setModel(model);
 const entranceView=ui.dormReturnView;ui.dormReturnView=null;
 if(entranceView&&!rescue){
  const {mode,...camera}=entranceView;Object.assign(rig,camera);rig.update();syncCameraAngles();
  syncViewButtons(mode);
 }else setView('follow');
 if(tiledWorld){ui.lastDistrictName='';updateTiledDistrict();}
 else $('#location').innerHTML=TXT.district+'<br><span class="muted">南生活区避难营地 · 封锁第 '+pz.dayNumber+' 日'+'</span>';
 $('#engine').textContent=renderer.name+(tiledWorld?' / TILED R277':' / '+Math.round(renderer.model.triangles/1000)+'k TRI');
 $('#worldlabels').innerHTML='';delete $('#worldlabels').dataset.scene;
 if(ui.windows.buildings&&!ui.windows.buildings.classList.contains('hidden'))renderBuildings();
 if(ui.windows.map&&!ui.windows.map.classList.contains('hidden'))renderMap();
 if(tiledWorld)renderQuestTracker();ui.dirty=true;
 if(rescue)return {ok:true};
 const msg=`已离开「${oldName}」室内，返回校园南生活区街道。`;
 say(msg);return{ok:true,message:msg};
}

function switchModelLod(lodId='rebuilt'){
 if(CAMPUS_PLAY||tiledWorld){renderer.setModel(ui.indoor?ui.indoor.model:model);ui.dirty=true;return;}
 ui.modelLod=lodId;
 const labels={
  rebuilt:'ember-campus-rebuilt.glb (默认分层剖面 25材质模型 · 562k TRI)',
  detail:'campus-detail.glb.gz (全校顶点色高精度模型 · 55.1 MB)',
  three_buildings:'three-buildings.glb (北/中/西三大地标独立精细模型 · 1.98 MB)'
 };
 const label=labels[lodId]||labels.rebuilt;
 if(lodId==='three_buildings'&&model&&Array.isArray(model.rawMeshes)){
  const p0Meshes=model.rawMeshes.filter(rm=>rm.name.startsWith('Source_P0_')||rm.name==='Ground_Underlay');
  if(p0Meshes.length){
   const groups=model.mats.map(()=>[]);let tri=0;
   for(const rm of p0Meshes)for(const p of rm.prims){groups[p.mat].push(p);tri+=p.idx.length/3;}
   const merged=[];groups.forEach((g,mi)=>{if(!g.length)return;const pcount=g.reduce((s,x)=>s+x.pos.length,0),icount=g.reduce((s,x)=>s+x.idx.length,0),pos=new Float32Array(pcount),normal=new Float32Array(pcount),idx=new Uint32Array(icount);let pOff=0,iOff=0;for(const a of g){pos.set(a.pos,pOff);normal.set(a.normal,pOff);for(let k=0;k<a.idx.length;k++)idx[iOff+k]=a.idx[k]+pOff/3;iOff+=a.idx.length;pOff+=a.pos.length;}merged.push({...model.mats[mi],pos,normal,idx});});
   renderer.setModel({center:[0,4,0],triangles:tri,groups:merged});
  }
 }else if(model){
  renderer.setModel(ui.indoor?ui.indoor.model:model);
 }
 $('#engine').textContent=renderer.name+' / '+Math.round(renderer.model.triangles/1000)+'k TRI ('+lodId.toUpperCase()+')';
 if(ui.windows.settings&&!ui.windows.settings.classList.contains('hidden'))renderSettings();
 ui.dirty=true;
 const msg='已切换 3D 模型精度包至：'+label;
 say(msg);
 return{ok:true,lod:lodId,label,triangles:renderer?.model?.triangles||0,message:msg};
}

function walkToPortalAndEnter(portalId){
 const pt=MAP_EDGE_PORTALS.find(x=>x.id===portalId);
 if(!pt)return{ok:false,message:'未找到边界或门廊节点：'+portalId};
 if(ui.indoor)exitBuildingInterior();
 if(field?.active){
  field.zone='campus';field.simulation=null;delete state.activeField;delete state.activeDungeon;
  rpg.game.state.zoneId='campus';fieldSceneChanged();
 }
 const d=Math.hypot(state.player.x-pt.x,state.player.z-pt.z);
 if(d<=5.0){
  ui.pendingPortal=null;
  return switchScene(pt.targetScene);
 }
 ui.pendingPortal=pt;
 moveTo(pt.x,pt.z,pt.name);
 rig.follow=true;rig.target=[state.player.x,4,state.player.z];rig.height=72;rig.update();
 const msg=`正在步行前往地图边界/门廊「${pt.name}」（距离 ${d.toFixed(1)}m），抵达后将自动交互进入目标场景！`;
 say(msg);
 return{ok:true,walking:true,portal:pt,distance:d,message:msg};
}
function dormLookContext(){
 const dorm=tiledWorld?.getBuilding(DORM_STUDY.buildingId),p=state.player;
 if(!dorm||ui.indoor||field?.active||isWorldPaused()||!dormApproachInSightline(nav,dorm,p)||!$('#menu').classList.contains('hidden')||
  rig.height>105||Math.hypot(rig.target[0]-p.x,rig.target[2]-p.z)>18||
  Object.values(ui.windows).some(w=>!w.classList.contains('hidden')&&!w.classList.contains('minimized')))return null;
 const [x,z]=worldFromPixel(...dorm.entryVisualPx),neighbor=tiledWorld.getBuilding('dorm-09');
 return {pitch:pitchToSeeDormTread([x,3.23,z],neighbor,rig.yaw,rig.pitch)};
}
function liftDormView(){
 const context=dormLookContext();if(!context?.pitch)return;
 rig.pitch=context.pitch;rig.update();ui.dirty=true;
 $('#world').focus({preventScroll:true});updateTiledDistrict();syncCameraAngles();
}
function updateTiledDistrict(door=tiledWorld.buildings.find(b=>tiledDoorReachable(nav,b,state.player))){
 const east=currentEastVisit();
 const {location,north,porch}=patrolFix(tiledWorld,state.player,IS_NORTH_WATCH,east);
 const look=porch?dormLookContext():null;
 const relay=currentFieldNote();
 const action=(!look&&rpg&&!isWorldPaused())?(
  north?currentNorth()?.action||'':east?.action==='sign'?'验灯':east?.action==='hand'?'交纸单':
  relay?.near&&westPhase(state)==='tune'?'校音':patrolAction(currentGridVisit(),relay,currentAidVisit(),door)):'';
 const key=location+(look?(look.pitch?'|below':'|clear'):'|'+action);
 if(ui.lastDistrictName!==key){
  ui.lastDistrictName=key;
  const plaque=$('#location');plaque.classList.toggle('dorm-approach',!!look);
  plaque.innerHTML=look?'<strong>'+esc(location)+'</strong><span class="dorm-approach-line">'+EAVE_ROUTE_MARK+(look.pitch
   ?'<button type="button" id="dorm-look-up">'+DORM_APPROACH_COPY.look+'</button>'
   :'<span>'+esc(DORM_APPROACH_COPY.landmark.split(' · ').pop())+'</span>')+'</span>'
   :patrolStrip(esc(location),action);
  const lift=plaque.querySelector('#dorm-look-up');if(lift)lift.onclick=liftDormView;
 }
}
function setDormPrompt(el,phase,text,action){
 el.classList.remove('hidden');
 if(el.dataset.dormPhase!==phase||el.querySelector('[data-dorm-cue]')?.textContent!==text){el.innerHTML='<kbd>E</kbd>'+DORM_DOOR_MARKS[phase]+'<span data-dorm-cue>'+esc(text)+'</span>';el.dataset.dormPhase=phase;}
 el.onclick=action;
}
function checkActiveEdgePortal(){
 const promptEl=$('#edge-prompt');if(!promptEl)return;
 if(ui.pendingPortal&&!ui.indoor&&!field?.active){
  const d=Math.hypot(state.player.x-ui.pendingPortal.x,state.player.z-ui.pendingPortal.z);
  if(d<=4.6){
   const target=ui.pendingPortal.targetScene;
   ui.pendingPortal=null;ui.path=[];
   switchScene(target);
   return;
  }
 }
 if(ui.indoor){
  const exitProp=ui.indoor.props.find(p=>p.kind==='exit');
  const roomProp=ui.indoor.props.find(p=>p.kind==='room_mode');
  const dExit=exitProp?Math.hypot(state.player.x-exitProp.x,state.player.z-exitProp.z):999;
  const dRoom=roomProp?Math.hypot(state.player.x-roomProp.x,state.player.z-roomProp.z):999;
  if(tiledWorld&&isDormStudy(ui.indoor)){
   if(isWorldPaused()){promptEl.classList.add('hidden');return;}
   const wardrobe=ui.indoor.props.find(p=>p.id===DORM_STUDY.prop);
   if(dExit<=DORM_STUDY.exitReach){
    setDormPrompt(promptEl,'exit','推门返回室外',()=>interactIndoorProp(exitProp.id));return;
   }
   if(wardrobe&&!dormStudySearched(state)&&distance(wardrobe)<=DORM_STUDY.reach){
    setDormPrompt(promptEl,'search','搜查书房衣柜',()=>interactIndoorProp(wardrobe.id));return;
   }
   promptEl.classList.add('hidden');return;
  }
  if(dRoom<=3.8&&roomProp){
   promptEl.classList.remove('hidden');
   promptEl.innerHTML=`<kbd>E</kbd><span>已走近室内房门：点击或按 [E] ${esc(roomProp.name)}</span>`;
   promptEl.onclick=()=>interactIndoorProp(roomProp.id);
   return;
  }
  if(dExit<=4.5&&exitProp){
   promptEl.classList.remove('hidden');
   promptEl.innerHTML=`<kbd>E</kbd><span>已走近建筑大门边界：点击或按 [E] 推门返回校园街道</span>`;
   promptEl.onclick=()=>exitBuildingInterior();
   return;
  }
  promptEl.classList.add('hidden');
  return;
 }
 if(field?.active){
  const p=state.player;
  if(Math.abs(p.x)>32||Math.abs(p.z)>32||Math.hypot(p.x,p.z-10)<5.5){
   promptEl.classList.remove('hidden');
   promptEl.innerHTML=`<kbd>E</kbd><span>已抵达战区撤离边界 (${Math.round(p.x)}, ${Math.round(p.z)})：点击或按 [E] 穿越边界返回校园主城</span>`;
   promptEl.onclick=()=>switchScene('south_camp');
   return;
  }
  promptEl.classList.add('hidden');
  return;
 }
 if(tiledWorld){
  const p=state.player;
  const b=tiledWorld.buildings.find(x=>tiledDoorReachable(nav,x,p))??null;
  updateTiledDistrict(b);
  if(b){
   if(b.id===DORM_STUDY.buildingId){
    if(isWorldPaused()){promptEl.classList.add('hidden');return;}
    setDormPrompt(promptEl,'enter','进入08号宿舍一楼',()=>enterBuildingInterior(b.id));return;
   }
   promptEl.classList.remove('hidden');
   promptEl.innerHTML=`<kbd>E</kbd><span>进入${esc(buildingName(b))}</span>`;
   promptEl.onclick=()=>enterBuildingInterior(b.id);
  }else promptEl.classList.add('hidden');
  return;
 }
 if(!tiledWorld&&!ui.indoor&&!field?.active&&model){
  const pz=state.player.z,px=state.player.x;
  const seamB=detectSeamlessBuilding(px,pz,LAYOUT.buildings);
  if(seamB){
   const seamSc=getSeamlessCutawayScene(seamB,model);
   const liveCab=state.containers.find(c=>c.id==='cabinet');if(liveCab){liveCab.x=px;liveCab.z=pz;}
   if(ui.seamlessBuildingId!==seamB.id&&seamSc){
    ui.seamlessBuildingId=seamB.id;
    ui.seamlessScene=seamSc;
    renderer.setModel(seamSc.model);
    let cab=state.containers.find(c=>c.id==='cabinet');
    if(!cab){
     cab={id:'cabinet',name:'Cabinet (室内储物柜)',x:px,z:pz,capacity:15,items:[stack('medkit',1,100,false),stack('bandage',6,100,false),stack('food',2,100,false)]};
     state.containers.push(cab);
    }else{cab.x=px;cab.z=pz;}
    ui.container='cabinet';
    renderInventories();
    $('#location').innerHTML=buildingName(seamB)+' · 1F 原位无缝室内<br><span class="muted">室内剖面 · [E] 开关门与家具交互 · 按住右键瞄准</span>';
    ui.dirty=true;
   }else if(ui.seamlessScene){
    const cab=state.containers.find(c=>c.id==='cabinet');
    if(cab){cab.x=px;cab.z=pz;}
   }
  }else if(ui.seamlessBuildingId){
   ui.seamlessBuildingId=null;
   ui.seamlessScene=null;
   if(ui.modelLod==='three_buildings')switchModelLod('three_buildings');
   else renderer.setModel(model);
   ui.lastDistrictName='';
   ui.dirty=true;
  }
  if(!seamB){
   const distName=legacyDistrict();
   if(ui.lastDistrictName!==distName){
    ui.lastDistrictName=distName;
    $('#location').innerHTML=distName+'<br><span class="muted">'+distName+' · 左键移动 / 按住右键瞄准 / [空格]翻滚 / [E]交互</span>';
   }
  }
 }
 let nearest=null,bestD=7.5;
 for(const pt of MAP_EDGE_PORTALS){
  const d=Math.hypot(state.player.x-pt.x,state.player.z-pt.z);
  if(d<bestD){bestD=d;nearest=pt;}
 }
 if(nearest){
  promptEl.classList.remove('hidden');
  promptEl.innerHTML=`<kbd>E</kbd><span>已抵达边界/门廊 (${bestD.toFixed(1)}m)：${esc(nearest.prompt)}</span>`;
  promptEl.onclick=()=>switchScene(nearest.targetScene);
 }else if(ui.pendingPortal){
  const d=Math.hypot(state.player.x-ui.pendingPortal.x,state.player.z-ui.pendingPortal.z);
  promptEl.classList.remove('hidden');
  promptEl.innerHTML=`<kbd>行进中</kbd><span>正在走向边界/门廊「${esc(ui.pendingPortal.name)}」 (剩余 ${d.toFixed(1)}m)... 点击可立即切入</span>`;
  promptEl.onclick=()=>{const t=ui.pendingPortal.targetScene;ui.pendingPortal=null;ui.path=[];switchScene(t);};
 }else{
  promptEl.classList.add('hidden');
 }
}
function switchScene(sceneId){
 const sc=ALL_SCENES_ATLAS.find(s=>s.id===sceneId);
 if(!sc)return{ok:false,message:'未找到目标场景：'+sceneId};
 const qSel=CAMPUS_PLAY?null:$('#quick-scene-sel');if(qSel)qSel.value=sc.id;
 if(sc.category==='indoor'){
  if(field?.active){
   field.zone='campus';field.simulation=null;delete state.activeField;delete state.activeDungeon;
   rpg.game.state.zoneId='campus';fieldSceneChanged();
  }
  return enterBuildingInterior(sc.buildingId,sc.floor||1,sc.roomMode||'living');
 }
 if(ui.indoor)exitBuildingInterior();
 if(sc.category==='expedition'){
  if(field?.active){
   field.zone='campus';field.simulation=null;delete state.activeField;delete state.activeDungeon;
   rpg.game.state.zoneId='campus';
  }
  const gState=rpg.game.state;
  gState.zoneId='campus';
  gState.activity=null;
  gState.roomId=sc.zone==='reactor'?'tower':'gate';
  gState.story=gState.story||{claimed:[],choices:{}};
  gState.story.legacyAccess=true;
  if((gState.level||1)<3)gState.level=3;
  const entered=field.enter(sc.zone,{schedule:false});
  if(sc.target){rig.follow=false;rig.target=[...sc.target];rig.height=sc.height||66;rig.yaw=sc.yaw||0.35;rig.pitch=sc.pitch||0.78;rig.update();}
  ui.dirty=true;
  say(`已抵达「${sc.name.replace(/^[0-9]+\s*·\s*/,'')}」`);
  return{ok:true,sceneId:sc.id,entered,message:sc.name};
 }
 if(tiledWorld){
  if(field?.active)return field.action('retreat');
  const point=({south_camp:351,north_campus:356,central_campus:352,west_stadium:354})[sceneId];
  if(point){
   const anchor=tiledWorld.point(point);
   rig.follow=false;rig.target=[anchor.x,4,anchor.z];rig.height=150;rig.update();ui.dirty=true;
   return {ok:true,sceneId:sc.id,message:anchor.name};
  }
  setView('full');
  return {ok:true,sceneId:sc.id,message:'已打开 R277 全校机位'};
 }
 if(field?.active){
  field.zone='campus';field.simulation=null;delete state.activeField;delete state.activeDungeon;
  rpg.game.state.zoneId='campus';fieldSceneChanged();
 }
 renderer.setModel(model);
 const sp=sc.spawn||sc.target;
 if(sp){state.player.x=sp[0];state.player.z=sp[2];ui.path=[];}
 rig.follow=true;
 rig.target=[state.player.x,3.5,state.player.z];
 rig.height=Math.min(sc.height||95,110);
 rig.yaw=sc.yaw||0.28;
 rig.pitch=sc.pitch||0.80;
 rig.update();
 $('#location').innerHTML=sc.name.replace(/^[0-9]+\s*·\s*/,'')+'<br><span class="muted">'+esc(sc.desc||'封锁区探索中')+'</span>';
 ui.dirty=true;
 say(`已抵达「${sc.name.replace(/^[0-9]+\s*·\s*/,'')}」`);
 return{ok:true,sceneId:sc.id,message:sc.name};
}
function collectDormStudy(prop){
 const add=DORM_STUDY.reward.reduce((n,[type,qty])=>n+DEFS[type].weight*qty,0);
 const canCarry=!rpg.inventoryReason()&&Math.round((weight(state.bag)+add)*1e6)/1e6<=rpg.capacity();
 const oldRpg=state.rpg,result=searchDormStudy(state,ui.indoor,prop,{canCarry,makeItem:stack,commit:()=>persist({requireUnsearchedDorm:true})});
 if(result==='searched'){
  prop.looted=true;rpg.refresh();renderInventories();renderHotbar();updateHUD();
  say('书房衣柜搜获：生存手册 ×1、绷带 ×2。');ui.dirty=true;
 }else if(result==='already-searched')notify('书房衣柜已搜空。');
 else if(result==='pack-unavailable')notify(rpg.inventoryReason()||'行囊无余量，物资仍留在衣柜。',true);
 else if(result==='save-unavailable'){state.rpg=oldRpg;rpg.capture();notify(loadFailure||'搜刮记录未写入，物资仍留在衣柜。',true);}
 else notify('请先走近书房衣柜。',true);
 return{ok:result==='searched',result};
}
function interactIndoorProp(propId){
 const activeIndoor=ui.indoor||ui.seamlessScene;
 if(!activeIndoor)return{ok:false,message:'当前不在室内房间内。'};
 const prop=activeIndoor.props.find(p=>p.id===propId);
 if(!prop)return{ok:false,message:'未找到该室内设施。'};
 if(tiledWorld&&isDormStudy(activeIndoor)){
  if(prop.kind==='exit'&&distance(prop)>DORM_STUDY.exitReach){notify('走近宿舍出口再推门。',true);return{ok:false};}
  if(prop.id===DORM_STUDY.prop)return collectDormStudy(prop);
 }
 const pz=ensurePzState(state,LAYOUT.buildings);
 if(prop.kind==='exit')return exitBuildingInterior();
 if(prop.kind==='room_mode'){
  return enterBuildingInterior(ui.indoor.buildingId,ui.indoor.floor,prop.targetMode||'bathroom');
 }
 if(prop.kind==='tv'){
  pzAudio.enabled=state.options.sound!==false;pzAudio.playTvTune();ui.tvOpen=true;renderTvWindow();
  const msg='已打开「瓦卢科技电视」控制面板，可开关电源、调节音量或收看《Life and Living TV》提升熟练度。';
  say(msg);return{ok:true,message:msg};
 }
 if(prop.kind==='stairs_up'){
  const nextF=Math.min(ui.indoor.maxFloors,ui.indoor.floor+1);
  return enterBuildingInterior(ui.indoor.buildingId,nextF,ui.indoor.roomMode);
 }
 if(prop.kind==='stairs_down'){
  const prevF=Math.max(1,ui.indoor.floor-1);
  return enterBuildingInterior(ui.indoor.buildingId,prevF,ui.indoor.roomMode);
 }
 if(prop.kind==='bed'){
  const restCheck=canSafehouseRest(state);if(!restCheck.ok){say(restCheck.reason,true);return restCheck;}
  return enqueueActivity('sleep','sleep:'+prop.id,'安全屋休整睡眠',()=>{
   pz.fatigue=Math.max(0,(pz.fatigue||0)-45);
   pz.morale=Math.min(100,(pz.morale||80)+18);
   rpg.game.state.hp=Math.min(rpg.game.state.maxHp,rpg.game.state.hp+15);
   rpg.game.state.energy=Math.min(rpg.game.state.maxEnergy,rpg.game.state.energy+35);
   state.player.health=Math.round((rpg.game.state.hp/rpg.game.state.maxHp)*100);
   updateHUD();renderInventories();
   say(`在「${prop.name}」休整睡眠完成：疲劳大幅消除 (-45)，生命与精力显著恢复！`);
  });
 }
 if(prop.kind==='sink'){
  const wCheck=canUseSafehouseWater(state);if(!wCheck.ok){say(wCheck.reason,true);return wCheck;}
  state.player.water=Math.min(100,(state.player.water??70)+35);
  const wRow=state.bag.find(i=>i.type==='water'&&!i.equipped);
  if(wRow)wRow.qty+=1;else state.bag.push(stack('water',1,100,false));
  rpg.capture();rpg.refresh();updateHUD();renderInventories();
  const msg=`在「${prop.name}」畅饮并灌满了 1 瓶密封饮用水（水分 +35）！`;
  say(msg);return{ok:true,message:msg};
 }
 if(prop.kind==='stove'){
  return enqueueActivity('craft','craft:cook-hot-stew','制作 营地热炖罐头',()=>campusCraftRecipe('cook-hot-stew'));
 }
 if(prop.kind==='loot'){
  pzAudio.enabled=state.options.sound!==false;pzAudio.playLoot();if(prop.looted){const msg=`「${prop.name}」已经被翻找空了。`;say(msg,true);return{ok:false,message:msg};}
  prop.looted=true;
  const items=prop.lootPool==='dining'?[['food',2],['water',2],['scrap',2]]:prop.lootPool==='bathroom'?[['medkit',1],['bandage',4]]:[['bandage',2],['water',1],['scrap',2],['book',1]];
  const gained=[];
  for(const[t,q]of items){
   const ex=state.bag.find(i=>i.type===t&&!i.coreGear&&!i.equipped);
   if(ex)ex.qty+=q;else state.bag.push(stack(t,q,100,false));
   gained.push((DEFS[t]?.name||t)+' ×'+q);
  }
  rpg.capture();rpg.refresh();renderInventories();
  const msg=`翻找了「${prop.name}」，搜获：${gained.join('、')}！`;
  say(msg);return{ok:true,gained,message:msg};
 }
 return{ok:false,message:'未知的室内交互。'};
}

function campusBarricadeBuilding(buildingId){
 const b=LAYOUT.buildings.find(x=>x.id===buildingId);
 if(!b)return{ok:false,message:'找不到目标楼宇。'};
 if(Math.hypot(b.entrance[0]-state.player.x,b.entrance[2]-state.player.z)>8){
  moveTo(b.entrance[0],b.entrance[2],buildingName(b)+' 钉板加固');
  const msg='正在前往 '+buildingName(b)+' 入口，抵达后即可用金属废料钉死门窗。';
  say(msg);return{ok:true,approaching:true,message:msg};
 }
 const res=barricadeBuilding(state,{...b,name:buildingName(b)},qty=>{
  const row=state.bag.find(i=>i.type==='scrap'&&i.qty>=qty);
  if(!row)return{ok:false,message:'随身金属废料不足 '+qty+' 份！'};
  row.qty-=qty;if(row.qty<=0)state.bag.splice(state.bag.indexOf(row),1);
  rpg.capture();rpg.refresh();return{ok:true};
 });
 say(res.message,!res.ok);
 renderInventories();if(ui.windows.buildings&&!ui.windows.buildings.classList.contains('hidden'))renderBuildings();
 ui.dirty=true;saveSoon();return res;
}
function campusScavengeFloor(buildingId){
 const b=LAYOUT.buildings.find(x=>x.id===buildingId);
 if(!b)return{ok:false,message:'找不到目标楼宇。'};
 if(Math.hypot(b.entrance[0]-state.player.x,b.entrance[2]-state.player.z)>8){
  moveTo(b.entrance[0],b.entrance[2],buildingName(b)+' 入室搜刮');
  const msg='正在前往 '+buildingName(b)+' 入口，抵达后进入楼层翻找物资。';
  say(msg);return{ok:true,approaching:true,message:msg};
 }
 const res=scavengeBuildingFloor(state,{...b,name:buildingName(b)},(type,qty)=>{
  const curW=weight(state.bag),itemW=(DEFS[type]?.weight||0.2)*qty;
  if(curW+itemW>rpg.capacity())return false;
  const existing=state.bag.find(i=>i.type===type&&!i.coreGear&&!i.equipped);
  if(existing)existing.qty+=qty;else state.bag.push(stack(type,qty,100,false));
  return true;
 });
 if(res.ok){
  rpg.capture();rpg.refresh();
  const lootText=res.gained.length?res.gained.map(pair=>{const[t,q]=pair.split(':');return (DEFS[t]?.name||t)+' ×'+q;}).join('、'):'未翻出可用物资（或行囊已满）';
  res.message+='，搜获：'+lootText+'！';
 }
 say(res.message,!res.ok);
 renderInventories();if(ui.windows.buildings&&!ui.windows.buildings.classList.contains('hidden'))renderBuildings();
 ui.dirty=true;saveSoon();return res;
}
function openWoundChart(){
 // The folio reports a hit before the periodic chest HUD refreshes.
 if(!tiledWorld||field?.active)return false;
 const site=firstBleedingSite(state.pz);
 if(!site)return false;
 focusWoundChart(site);
 return true;
}
function focusWoundChart(partId){
 ui.charTab='health';show('character');
 const action=ui.windows.character.querySelector('[data-bandage-part="'+partId+'"]');
 const target=action.disabled?action.closest('[data-site]'):action;
 if(action.disabled)target.tabIndex=-1;
 target.scrollIntoView({block:'nearest'});target.focus({preventScroll:true});
}
function renderCharacter(){
 const el=ui.windows.character.querySelector('.body'),p=state.player,core=rpg.game.state;
 const previousChart=ui.charTab==='health'&&el.querySelector('[data-tab="health"].active');
 const chartScroll=previousChart?el.querySelector('.sheet').scrollTop:0;
 const previousControl=previousChart&&el.contains(document.activeElement)?document.activeElement:null;
 const chartFocus=previousControl?.matches('[data-bandage-part],[data-disinfect-part],[data-splint-part],[data-site]')?
  Object.entries(previousControl.dataset)[0]:null;
 el.innerHTML=`<div class="tabs">${['health','equipment','pzskills','attributes','skills'].map(t=>`<button data-tab="${t}" class="${t===ui.charTab?'active':''}">${TXT[t]}</button>`).join('')}</div><div class="sheet"></div>`;
 el.querySelector('.tabs').onclick=e=>{if(e.target.dataset.tab){ui.charTab=e.target.dataset.tab;renderCharacter();}};
 const sheet=el.querySelector('.sheet'),adapted=rpg.characterSheet(ui.charTab,esc);if(adapted!==null){sheet.innerHTML=adapted;return;}
 if(ui.charTab==='health'){
  const health=field?.isDungeon?field.simulation.state:core;
  const pz=ensurePzState(state,LAYOUT.buildings);
  const dressing=carriedDressing(),supply=state.bag.find(i=>i.type==='medkit'&&i.qty>0)??dressing;
  const locked=!!rpg.inventoryReason(),dungeon=!!field?.isDungeon;
  sheet.classList.add('chart-sheet');
  sheet.innerHTML=chartMarkup({name:esc(core.name),pz,health,core,player:p,dungeon,
   rest:Math.ceil((core.risk.injuryUntil-rpg.game._time)/1000),supply,dressing,locked});
  sheet.querySelector('#treat')?.addEventListener('click',()=>defaultUse(supply));
  sheet.querySelectorAll('[data-bandage-part]').forEach(btn=>{btn.onclick=()=>queueDressing(btn.dataset.bandagePart);});
  sheet.querySelectorAll('[data-disinfect-part]').forEach(btn=>{btn.onclick=()=>campusClinicalTreat(btn.dataset.disinfectPart,'disinfect');});
  sheet.querySelectorAll('[data-splint-part]').forEach(btn=>{btn.onclick=()=>campusClinicalTreat(btn.dataset.splintPart,'splint');});
  sheet.querySelectorAll('.anat-part[data-part]').forEach(g=>{
   const action=sheet.querySelector('[data-bandage-part="'+g.dataset.part+'"]');
   if(!action || action.disabled)g.style.cursor='default';
   else g.onclick=()=>action.click();
  });
  if(previousChart){
   sheet.scrollTop=chartScroll;
   if(chartFocus){
    const [key,value]=chartFocus;
    const target=[...sheet.querySelectorAll('[data-bandage-part],[data-disinfect-part],[data-splint-part],[data-site]')].find(node=>node.dataset[key]===value);
    if(target&&key==='site')target.tabIndex=-1;
    target?.focus({preventScroll:true});
   }else if(previousControl?.id==='treat')sheet.querySelector('#treat')?.focus({preventScroll:true});
  }
 }
 if(ui.charTab==='equipment'){
  sheet.innerHTML='<div class="sectionlabel">'+TXT.equipment+' / 耐久度</div>'+[['weapon','主手'],['body','防护'],['pack','背包']].map(([slot,label])=>{
   const i=state.bag.find(i=>i.equipped&&DEFS[i.type].slot===slot);
   return `<div class="statrow">${i?img(DEFS[i.type].icon):'<span style="width:30px"></span>'}<div class="grow"><small>${label}</small><div>${i?esc(rpg.itemName(i)):'空'}</div>${i?`<div class="bar"><i style="width:${i.dur}%"></i></div>`:''}</div>${i?`<small>${Math.ceil(i.dur)} / ${i.coreGear?.maxDurability||100}</small><button data-unequip="${i.id}" ${rpg.inventoryReason()?'disabled':''}>${TXT.unequip}</button>`:''}</div>`;
  }).join('')+'<p class="muted">右键点击背包中的武器或护甲即可穿戴替换；精良武装的改造词条与淬火等级永久保留。</p>';
  sheet.onclick=e=>{const i=state.bag.find(i=>i.id===e.target.dataset.unequip);if(i)toggleEquip(i);};
 }
 if(ui.charTab==='pzskills'){
  const pz=ensurePzState(state,LAYOUT.buildings);
  const skRows=SURVIVAL_SKILLS.map(s=>{
   const cur=pz.skills?.[s.id]||{level:1,xp:0},maxXp=cur.level*50;
   const pips=[1,2,3,4,5].map(k=>`<span style="display:inline-block;width:10px;height:8px;margin-right:2px;border:1px solid #5a6650;background:${k<=cur.level?'var(--accent)':'#111612'}"></span>`).join('');
   return `<div class="statrow"><div class="grow"><div><b>${s.name}</b> <span class="wound-tag bandaged">Lv.${cur.level} / 5</span> <span style="margin-left:6px">${pips}</span></div><small>${s.desc}</small><div class="bar"><i style="width:${Math.min(100,cur.xp/maxXp*100)}%"></i></div></div><small style="font-family:var(--mono)">${Math.round(cur.xp)}/${maxXp} XP</small></div>`;
  }).join('');
  const trRows=SURVIVOR_TRAITS.map(t=>`<div class="statrow"><div class="grow"><div><b>${t.name}</b> <span class="wound-tag ${t.kind==='positive'?'ok':'bleed'}">${t.kind==='positive'?'正面特质':'体质特征'}</span></div><small>${t.desc}</small></div></div>`).join('');
  sheet.innerHTML=`<div class="sectionlabel">实战动作熟练度 (PZ 熟能生巧体系)</div>${skRows}<div class="sectionlabel">幸存者先天特质 (Survivor Traits)</div>${trRows}`;
 }
}
function renderCraft(){
 if(!ui.windows.craft)return;
 const pz=ensurePzState(state,LAYOUT.buildings),body=ui.windows.craft.querySelector('.body');
 const mods=[];
 if(pz.weaponMods?.spiked)mods.push('狼牙倒刺(+6伤)');
 if(pz.weaponMods?.electro)mods.push('脉冲电容(+10电伤/麻痹)');
 if(pz.weaponMods?.armorLining)mods.push('防咬钢衬(+25%减伤)');
 if(pz.weaponMods?.suppressor)mods.push('9mm消音器(14m静音)');
 const filtered=CRAFT_RECIPES.filter(r=>ui.craftTab==='all'||r.category===ui.craftTab);
 const rows=filtered.map(r=>{
  const canCraft=r.costs.every(c=>state.bag.filter(i=>i.type===c.type&&!i.equipped).reduce((s,i)=>s+i.qty,0)>=c.qty);
  return `<div class="statrow"><div class="grow"><div><b>${esc(r.name)}</b> <span class="wound-tag ${canCraft?'ok':'bandaged'}">${esc(r.costText)}</span></div><small>${esc(r.desc)}</small></div><button data-craft-id="${r.id}" ${canCraft?'':'disabled'}>制作 / 架设</button></div>`;
 }).join('');
 const w=WEATHER_PRESETS[pz.weather||'clear']||WEATHER_PRESETS.clear;
 body.innerHTML=`<div class="weightline"><span>已激活改装：${mods.length?mods.join(' · '):'尚无武器/护甲改装'}</span><b>场内陷阱 ${(pz.traps||[]).length} · ${tiledWorld?'视野内空投':'空投'} <span data-drop-count>${campusDrops().length}</span></b></div><div class="tabs">${[['all','全部配方'],['medical','医疗与净水'],['weapon','武器与护甲改装'],['trap','拒马与声学陷阱']].map(([k,n])=>`<button data-ctab="${k}" class="${ui.craftTab===k?'active':''}">${n}</button>`).join('')}</div><div class="sheet"><div class="sectionlabel">手工制作与武器改装台 [K]</div>${rows}${(!CAMPUS_PLAY&&(location.search.includes('debug=1')||state.options?.qaTools))?`<div class="sectionlabel">开发者沙盒事件调控</div><div class="statrow"><div class="grow"><div><b>当前气象：${w.name} (${w.temp}°C)</b></div><small>动态事件：${esc(pz.metaEvent?.label||'街区平静')}</small></div><div style="display:flex;gap:4px;flex-wrap:wrap"><button data-meta-event="airdrop">呼叫空投</button><button data-meta-event="helicopter">直升机盘旋</button><button data-meta-event="weather">切换气象</button></div></div>`:`<div class="sectionlabel">环境与气象状态</div><div class="statrow"><div class="grow"><div><b>当前气象：${w.name} (${w.temp}°C) · 应急供电维持中</b></div><small>高阶武器改装与弹药复装需靠近实训车间维修工具柜操作。</small></div></div>`}</div><footer><span class="muted">制作与改装可提升「木工/急救/搜刮」熟练度；架设拒马可致残尸群</span></footer>`;
 body.querySelector('.tabs').onclick=e=>{if(e.target.dataset.ctab){ui.craftTab=e.target.dataset.ctab;renderCraft();}};
 body.querySelectorAll('[data-craft-id]').forEach(btn=>{btn.onclick=()=>{const rid=btn.dataset.craftId,rec=CRAFT_RECIPES.find(r=>r.id===rid);enqueueActivity('craft','craft:'+rid,'制作 '+(rec?.name||rid),()=>campusCraftRecipe(rid));};});
 body.querySelectorAll('[data-meta-event]').forEach(btn=>{btn.onclick=()=>campusTriggerEvent(btn.dataset.metaEvent);});
}
function walkToDormDoor(building){
 if(!building?.playableInterior||ui.indoor||field?.active||isWorldPaused())return;
 hideWindow(ui.windows.buildings);
 const [x,,z]=building.entrance;
 if(!tiledDoorReachable(nav,building,state.player))moveTo(x,z,buildingName(building)+'门口');
 else notify('已到'+buildingName(building)+'门口，按 [E] 进入。');
 setView('follow');$('#world').focus({preventScroll:true});
}
function walkDormInterior(prop,win){
 if(!prop||!isDormStudy(ui.indoor)||isWorldPaused())return;
 const route=approachDormProp(ui.indoor,state.player,prop,prop.kind==='exit'?DORM_STUDY.exitReach:DORM_STUDY.reach);
 if(!route){notify(TXT.noPath);return;}
 if(win)hideWindow(win);
 stopActions();ui.path=route;ui.mark=null;ui.dirty=true;$('#world').focus({preventScroll:true});
}
const registerAttrs={door:'enter-b',enter:'enter-b',outside:'walk',focus:'focus',search:'scavenge',brace:'barricade'};
const registerLabels={focus:'查看楼体',outside:'前往楼外步道',search:'搜寻物资',brace:'加固门板'};
function registerEntry(site,pz){
 return tiledRegisterEntry(nav,site,state.player,{inside:!!ui.indoor,searched:dormStudySearched(state),barricade:pz.barricades[site.b.id]});
}
function renderRegisterSites(sites,pz){
 const row=site=>{
  const b=site.b,{note,orders}=registerEntry(site,pz);
  const name=esc(buildingName(b));
  const controls=orders.map(([key,label])=>`<button type="button" data-${registerAttrs[key]}="${b.id}" data-register-order="${key}" title="${key==='focus'?'仅移动观察镜头':esc(label)}">${site.compound&&key==='focus'?'查看全区':registerLabels[key]||esc(label)}</button>`).join('');
  return `<div class="buildingrow register-row" data-register-site="${b.id}" ${b.id===DORM_STUDY.buildingId?'data-dorm-building':''}><span><b>${name}</b><small>${esc(note)}</small></span>${controls?'<div class="register-controls">'+controls+'</div>':''}</div>`;
 };
 const west=!IS_NORTH_WATCH&&!ui.indoor&&westBrief(westPhase(state));
 const pending=west?`<div data-chapter-pending><b>第一章 · 孤岛残响　${esc(west[0])}</b><small>待办 · ${esc(west[1])}</small></div>`:'';
 return pending+[[true,'开放楼门'],[false,'室外巡察']].map(([open,title])=>'<div class="sectionlabel register-heading">'+title+'</div>'+sites.filter(s=>s.b.playableInterior===open).map(row).join('')).join('');
}
function renderRegisterReceipts(receipts,latest){
 const marked=id=>id===latest?' id="register-latest" tabindex="-1"':'';
 const back=id=>id===latest?'<button type="button" data-register-return>回索引</button>':'';
 return '<section data-register-receipts aria-label="当班手记"><div class="sectionlabel register-heading">当班手记</div>'+
  (receipts.length?receipts.map(([id,place,entry])=>`<div class="buildingrow register-row" data-register-receipt="${id}"${marked(id)}><span><b>${esc(place)}</b><small>${esc(entry)}</small></span>${back(id)}</div>`).join(''):'<div class="buildingrow register-row"><span class="muted">回条夹 · 空</span></div>')+'</section>';
}
function tiledRegisterDoorState(){
 return tiledWorld.buildings.filter(b=>b.playableInterior).map(b=>Number(tiledDoorReachable(nav,b,state.player))).join('')+[dormStudySearched,fieldNoteRecorded,aidCacheIssued,gridRestored,westWatchLinked].map(has=>Number(has(state))).join('')+(eastReceipt(state)?.stage||'')+(state.northWatch?.receipt?'north':'');
}
function renderBuildings(){
 if(field?.active){ui.windows.buildings.querySelector('.body').innerHTML='<div class="sheet"><p class="muted">当前身处校外危险区。按 [V] 查看战地设施，安全返校后可加固校园楼宇或入室搜刮。</p></div>';return;}
 const pz=ensurePzState(state,LAYOUT.buildings),body=ui.windows.buildings.querySelector('.body');
 const dormInside=tiledWorld&&isDormStudy(ui.indoor);
 const sites=tiledWorld?tiledRegisterSites(LAYOUT.buildings):null;
 const folio=sites?tiledRegisterFolio(sites,state):null;
 const latest=folio&&!ui.indoor&&latestRegisterReceipt(state);
 const heading=latest?`<button type="button" data-register-jump="${latest}" aria-controls="register-latest">最新回单 · ${latest==='north'?'北楼归灯':latest==='east'?'东巡 02':'西台'}</button>`:'校舍巡察簿';
 const registerSummary=folio
  ?(ui.indoor?'室内值守 · '+ui.indoor.floor+'F':'册载 '+folio.places+' 处 · 开放楼门 '+folio.open+' 处')
  :'游荡尸群 '+pz.zombies.filter(z=>z.hp>0).length+' · 已清剿 '+pz.kills;
 const sheetTop=body.querySelector('.sheet')?.scrollTop||0,active=document.activeElement;
 const refocus=active?.closest('[data-register-site]')?.dataset.registerSite,oldOrder=active?.dataset.registerOrder;
 if(tiledWorld)ui.buildingRegisterDoors=tiledRegisterDoorState();
 const indBanner=ui.indoor?`<div class="statrow" style="margin:6px 8px;border-color:var(--accent);background:rgba(58,46,24,0.65)"><div class="grow"><b>当前身处：${esc(ui.indoor.buildingName)} · ${ui.indoor.floor}/${ui.indoor.maxFloors}F 室内剖面</b><small>${dormInside?'书房木衣柜在西侧。离开时走向南门，按 [E] 推门。':tiledWorld?'沿楼梯上下楼，或走近室内设施查看。':'左键地面行走，右键床铺/衣柜/水池/冷库交互，或切换楼层'}</small></div><div style="display:flex;gap:4px">${ui.indoor.floor<ui.indoor.maxFloors?`<button data-ind-floor="${ui.indoor.floor+1}">上楼 ▲</button>`:''}${ui.indoor.floor>1?`<button data-ind-floor="${ui.indoor.floor-1}">下楼 ▼</button>`:''}<button data-ind-exit="1" ${dormInside?'data-dorm-walk':''}>${dormInside?'走向出口':'出门 [E]'}</button></div></div>`:'';
 const atlasRows=(!CAMPUS_PLAY&&(location.search.includes('debug=1')||state.options?.qaTools))?('<div class="sectionlabel" style="margin:8px 12px 6px">开发者全校场景跳转</div>'+ALL_SCENES_ATLAS.map(sc=>`<div class="buildingrow"><span><b>${esc(sc.name)}</b><small>${esc(sc.desc)}</small></span><button data-switch-scene="${sc.id}" style="border-color:var(--accent);color:#fff">跳转</button></div>`).join('')+'<div class="sectionlabel" style="margin:12px 12px 6px">南生活区楼宇防线</div>') :tiledWorld?'':'<div class="sectionlabel" style="margin:10px 12px 6px">南生活区楼宇防线与室内入口</div>';
 body.innerHTML='<div class="weightline"><span>'+(tiledWorld?heading:'南生活区楼宇防线与营地设施')+'</span><b>'+registerSummary+'</b></div><div class="sheet" style="padding:0">'+indBanner+atlasRows+(sites?renderRegisterSites(sites,pz):LAYOUT.buildings.map(b=>{
  const info=pz.barricades[b.id]||{planks:0,maxPlanks:4,scavengedFloors:0,maxFloors:b.floors};
  return `<div class="buildingrow"><span><b>${buildingName(b)} ${ui.indoor?.buildingId===b.id?'<span style="color:var(--accent)">['+ui.indoor.floor+'F室内]</span>':''}</b><small>防暴板 ${info.planks}/${info.maxPlanks} · 已搜 ${info.scavengedFloors}/${b.floors}F</small></span><button data-enter-b="${b.id}" style="border-color:var(--accent);color:#fff" title="进入校舍室内">进楼</button><button data-barricade="${b.id}">钉板</button><button data-scavenge="${b.id}">速搜</button><button data-focus="${b.id}">${TXT.focus}</button></div>`;
 }).join(''))+(folio?(ui.indoor?'':renderRegisterReceipts(folio.receipts,latest)):('<div class="sectionlabel" style="margin:12px 12px 6px">校园特种载具与农耕菜畦 (PZ 载具/农耕体系)</div>'+(pz.vehicles||[]).map(v=>`<div class="buildingrow"><span><b>🚗 ${esc(v.name)} ${pz.drivingVehicleId===v.id?'<span style="color:var(--accent)">[驾驶中]</span>':''}</b><small>坐标 (${Math.round(v.x)}, ${Math.round(v.z)}) · 车况 ${Math.round(v.hp)}% · 燃油 ${Math.round(v.fuel)}% ${v.siren?'· 🚨警笛鸣响':''}</small></span><button data-veh-drive="${v.id}">${pz.drivingVehicleId===v.id?'下车':'驾驶'}</button><button data-veh-repair="${v.id}" title="消耗2份金属废料检修引擎">检修</button><button data-veh-siren="${v.id}">警笛</button></div>`).join('')+(pz.crops||[]).map(c=>`<div class="buildingrow"><span><b>🌱 ${esc(c.name)}</b><small>生长进度 ${c.growth}% · 状态：${c.growth>=100?'已成熟可收获':'生长中'}</small></span><button data-crop-tend="${c.id}">${c.growth>=100?'收获作物':'浇水催熟'}</button></div>`).join('')+'<div class="sectionlabel" style="margin:12px 12px 6px">空投补给与同区幸存者小队</div>'+campusDrops().map(d=>`<div class="buildingrow"><span><b>📦 ${esc(d.name)}</b><small>坐标 (${d.x}, ${d.z}) · 内含急救包、口粮与电池</small></span><button data-loot-drop="${d.id}">开启空投</button><button data-focus-drop="${d.id}">定位</button></div>`).join('')+(pz.rivalAgents||[]).map(ag=>`<div class="buildingrow"><span><b>${esc(ag.name)} · <span style="color:${ag.hostile?'var(--danger)':'var(--teal)'}">${esc(ag.faction)} (${ag.diplomacy==='following'?'随行护卫':ag.hostile?'敌对':'中立/同盟'})</span></b><small>${esc(ag.intent)} · 击杀 ${ag.kills} / 搜刮 ${ag.lootCount}</small></span><button data-agent-ally="${ag.id}">${ag.diplomacy==='following'?'已随行':'招募护卫'}</button><button data-agent-trade="${ag.id}" title="用2份金属废料交换2卷洁净绷带">交易</button><button data-agent-focus="${ag.id}">定位</button></div>`).join('')))+'</div><footer><span class="muted">'+(tiledWorld?(ui.indoor?'回到室外，可在册上查阅楼外路线。':'查看只移动镜头。选择「前往」后，幸存者会步行至标注位置。'):'走近入口可「钉板」加固防线或「搜楼」翻找物资；敲击声会惊动附近尸群')+'</span></footer>';
 if(sites){
  const sheet=body.querySelector('.sheet');
  sheet.scrollTop=sheetTop;
  if(latest){
   const jump=body.querySelector('[data-register-jump]'),entry=body.querySelector('#register-latest'),back=entry.querySelector('[data-register-return]');
   jump.onclick=()=>{
    entry.scrollIntoView({block:'nearest'});
    entry.focus({preventScroll:true});
   };
   back.onclick=()=>{
    sheet.scrollTop=0;
    jump.focus({preventScroll:true});
   };
   // A refreshed door status must not pull a reader to the newest record.
   if(active?.matches('[data-register-jump]'))jump.focus({preventScroll:true});
   if(active?.id==='register-latest')entry.focus({preventScroll:true});
   if(active?.matches('[data-register-return]'))back.focus({preventScroll:true});
  }
  if(refocus){
   const row=body.querySelector('[data-register-site="'+refocus+'"]');
   (row?.querySelector('[data-register-order="'+oldOrder+'"]')||row?.querySelector('button'))?.focus({preventScroll:true});
  }
 }
 body.onclick=e=>{
  if(e.target.dataset.switchScene){switchScene(e.target.dataset.switchScene);return;}
  const order=e.target.dataset.registerOrder;
  if(order){
   const id=e.target.closest('[data-register-site]').dataset.registerSite,site=sites.find(s=>s.b.id===id);
   if(!registerEntry(site,pz).orders.some(([k])=>k===order)){renderBuildings();return;}
   if(order==='outside'){hideWindow(ui.windows.buildings);setView('follow');$('#world').focus({preventScroll:true});}
   performTiledBuildingOrder(site.b,order,site.frame);return;
  }
  if(e.target.dataset.enterB){enterBuildingInterior(e.target.dataset.enterB,1,'auto');return;}
  if(e.target.dataset.indFloor){enterBuildingInterior(ui.indoor.buildingId,Number(e.target.dataset.indFloor));return;}
  if(e.target.dataset.indExit){
   if(dormInside){
    const exit=ui.indoor.props.find(p=>p.kind==='exit');
    walkDormInterior(exit,ui.windows.buildings);
   }else exitBuildingInterior();
   return;
  }
  if(e.target.dataset.barricade){const bid=e.target.dataset.barricade;enqueueActivity('barricade','bar:'+bid,'钉装防暴木板',()=>campusBarricadeBuilding(bid));return;}
  if(e.target.dataset.scavenge){campusScavengeFloor(e.target.dataset.scavenge);return;}
  if(e.target.dataset.vehDrive){campusVehicleAction(e.target.dataset.vehDrive,'toggle_drive');return;}
  if(e.target.dataset.vehRepair){campusVehicleAction(e.target.dataset.vehRepair,'repair');return;}
  if(e.target.dataset.vehSiren){campusVehicleAction(e.target.dataset.vehSiren,'siren');return;}
  if(e.target.dataset.cropTend){campusTendCrop(e.target.dataset.cropTend);return;}
  if(e.target.dataset.lootDrop){campusLootAirdrop(e.target.dataset.lootDrop);return;}
  if(e.target.dataset.focusDrop){const d=campusDrops().find(x=>x.id===e.target.dataset.focusDrop);if(d){rig.follow=false;rig.target=[d.x,6,d.z];rig.height=105;rig.update();ui.dirty=true;}return;}
  if(e.target.dataset.agentAlly){campusSetAgentDiplomacy(e.target.dataset.agentAlly,'following');return;}
  if(e.target.dataset.agentTrade){campusSetAgentDiplomacy(e.target.dataset.agentTrade,'trade');return;}
  if(e.target.dataset.agentFocus){const ag=(pz.rivalAgents||[]).find(a=>a.id===e.target.dataset.agentFocus);if(ag){rig.follow=false;rig.target=[ag.x,6,ag.z];rig.height=110;rig.update();ui.dirty=true;}return;}
  const id=e.target.dataset.focus||e.target.dataset.walk,b=LAYOUT.buildings.find(b=>b.id===id);if(!b)return;
  if(e.target.dataset.focus)focusBuilding(b);else moveTo(b.entrance[0],b.entrance[2],buildingName(b));
 };
}
function openJournal(){
 const sheet=renderLog();
 if(!tiledWorld)return;
 ui.journalOpener=document.activeElement===document.body?$('#world'):document.activeElement;
 sheet.focus({preventScroll:true});
}
function renderLog(){
 const sheet=writeJournal(ui.windows.log.querySelector('.body'),[...rpg.game.state.logs].reverse(),
  state.logs,row=>journalLine(state,row,esc),tiledWorld);
 ui.lastJournalEntry=state.logs[0];
 return sheet;
}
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
 if(!playOwner)return '进入校园后可恢复值守簿。';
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
 const candidateId=p.result.candidate?.state?.mapId;
 if(!fitsNorthSlot(p.result.candidate?.state,IS_NORTH_WATCH))return notify('北楼与西侧各自记账。请从对应值守簿调入。',true);
 if(tiledWorld&&candidateId!==TILED_ID)return notify('旧校园与新地图坐标分开保存。请从标题页进入旧版校园，再恢复该档。',true);
 if(!tiledWorld&&candidateId===TILED_ID)return notify('这是 R277 档案，请从新版校园入口恢复。',true);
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
function applyUiPrefs(){
 const sc=state.options?.uiScale||1;
 document.documentElement.style.setProperty('--ui-scale',String(sc));
 document.body.classList.toggle('reduce-motion',!!state.options?.reduceMotion);
 if(pzAudio){pzAudio.enabled=state.options?.sound!==false;pzAudio.setVolume?.(state.options?.volume??0.7);}
 if(renderer&&state.options?.resScale){renderer.resScale=Number(state.options.resScale)||0.75;ui.dirty=true;}
}
function renderSettings(){
 const b=ui.windows.settings.querySelector('.body');
 const vol=Math.round((state.options.volume??0.7)*100);
 const rs=Number(state.options.resScale??0.75);
 const us=Number(state.options.uiScale??1);
 b.innerHTML=`<div class="sheet">
  <div class="sectionlabel">画面与性能</div>
  <label class="statrow"><span>渲染分辨率</span><select id="opt-resscale"><option value="0.5" ${rs===0.5?'selected':''}>50%（核显流畅）</option><option value="0.75" ${rs===0.75?'selected':''}>75%（均衡推荐）</option><option value="1" ${rs===1?'selected':''}>100%（原生清晰）</option></select></label>
  ${tiledWorld?'':'<label class="statrow"><span>建筑模型精度</span><span style="display:flex;gap:4px"><button data-lod="lite">轻量流畅</button><button data-lod="full">高精细节</button></span></label>'}
  ${[['shadows','实时阴影'],['labels','世界地点标签'],['reduceMotion','减少界面动效']].map(([id,n])=>`<label class="statrow"><span>${n}</span><input type="checkbox" data-option="${id}" ${state.options[id]?'checked':''}></label>`).join('')}
  <label class="statrow"><span>界面文字缩放</span><select id="opt-uiscale"><option value="1" ${us===1?'selected':''}>100% 标准</option><option value="1.15" ${us===1.15?'selected':''}>115% 较大</option><option value="1.28" ${us===1.28?'selected':''}>128% 特大</option></select></label>
  <div class="sectionlabel">音频设置</div>
  <label class="statrow"><span>启用游戏音效</span><input type="checkbox" data-option="sound" ${state.options.sound!==false?'checked':''}></label>
  <label class="statrow"><span>主音量 (<b id="vol-val">${vol}%</b>)</span><input id="opt-volume" type="range" min="0" max="100" value="${vol}" style="width:130px"></label>
  <div class="archive-actions">
  <div class="sectionlabel">存档管理</div>
  <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px"><button id="savegame">${TXT.save}</button><button id="layoutreset">${TXT.restoreLayout}</button><button id="exportsession">导出存档</button><button id="resetgame">${TXT.reset}</button></div>
  <details style="margin-top:8px"><summary class="muted" style="cursor:pointer">${CAMPUS_PLAY?'开源协议':'开源协议与开发者选项'}</summary>
   ${CAMPUS_PLAY?'':`<label class="statrow" style="margin-top:6px"><span>显示开发者场景跳转与引擎统计</span><input type="checkbox" data-option="qaTools" ${state.options.qaTools?'checked':''}></label>`}
   <p class="muted" style="line-height:1.6;margin-top:6px">集成资产遵循 MIT / CC0 协议（Crawling Agony、Der Koloss CE、Claude Zombies、Kenney 3D Kits、Three.js），详见 <code>THIRD_PARTY_NOTICES.md</code>。</p>
  </details>
  </div>
 </div>`;
 b.querySelectorAll('[data-lod]').forEach(btn=>{btn.onclick=()=>switchModelLod(btn.dataset.lod);});
 b.querySelector('#opt-resscale').onchange=e=>{state.options.resScale=Number(e.target.value);applyUiPrefs();saveSoon();};
 b.querySelector('#opt-uiscale').onchange=e=>{state.options.uiScale=Number(e.target.value);applyUiPrefs();saveSoon();};
 b.querySelector('#opt-volume').oninput=e=>{const v=Number(e.target.value)/100;state.options.volume=v;$('#vol-val').textContent=e.target.value+'%';applyUiPrefs();};
 b.querySelector('#opt-volume').onchange=()=>saveSoon();
 b.querySelectorAll('[data-option]').forEach(c=>c.onchange=()=>{state.options[c.dataset.option]=c.checked;renderer.shadows=state.options.shadows;if(!CAMPUS_PLAY){const _qa=location.search.includes('debug=1')||state.options.qaTools;$$('.qa-only').forEach(x=>x.classList.toggle('qa-hidden',!_qa));if(_qa){window.CAMPUS_MCP=window.__INTERNAL_MCP__;window.EMBER=window.__INTERNAL_EMBER__;}else{delete window.CAMPUS_MCP;delete window.EMBER;}}applyUiPrefs();saveSoon();ui.dirty=true;});
 $('#exportsession').onclick=()=>{try{exportCampusSession(rpg.snapshotForExport());}catch(error){say('导出失败：'+error.message,true)}};
 $('#savegame').onclick=()=>{const saved=persist();say(saved?TXT.saved:loadFailure||TXT.notSaved,!saved)};
 $('#layoutreset').onclick=()=>{state.layouts={};const pos={bag:[68,96],nearby:[innerWidth-390,260],character:[innerWidth-448,182],craft:[520,126],buildings:[innerWidth-364,165],map:[175,115],log:[100,200],settings:[180,160],services:[innerWidth-600,118],schedule:[innerWidth-450,130],expedition:[innerWidth-600,125]};for(const[id,el]of Object.entries(ui.windows)){el.style.left=Math.max(0,pos[id][0])+'px';el.style.top=Math.max(0,pos[id][1])+'px'}clampWindows();saveSoon()};
 $('#resetgame').onclick=()=>infoDialog(TXT.reset,'重置后将重新开始封锁第 7 日求生进度。',resetCampus);
 mountImportPreview(b);
}
function renderFieldMap(){
 const body=ui.windows.map.querySelector('.body'),sim=field.simulation;
 body.innerHTML='<div class="weightline"><span>'+esc(field.status())+'</span><b>N ↑</b></div><canvas class="mapcanvas"></canvas><footer><span class="muted">单击只定位镜头，不移动角色；V查看现场目标。</span></footer>';
 const c=body.querySelector('canvas');c.width=c.clientWidth;c.height=c.clientHeight;const g=c.getContext('2d'),scale=Math.min(c.width,c.height)/(field.isDungeon?200:96),ox=c.width/2,oz=c.height/2,X=x=>ox+x*scale,Z=z=>oz+z*scale;
 g.fillStyle='#121c1a';g.fillRect(0,0,c.width,c.height);
 g.strokeStyle='rgba(82,209,184,0.08)';g.lineWidth=1;
 for(let gx=0;gx<c.width;gx+=28){g.beginPath();g.moveTo(gx,0);g.lineTo(gx,c.height);g.stroke();}
 for(let gz=0;gz<c.height;gz+=28){g.beginPath();g.moveTo(0,gz);g.lineTo(c.width,gz);g.stroke();}
 for(const o of sim.obstacles){g.fillStyle='#3b5249';g.fillRect(X(o.x-o.w/2),Z(o.z-o.d/2),o.w*scale,o.d*scale);g.strokeStyle='#638577';g.strokeRect(X(o.x-o.w/2),Z(o.z-o.d/2),o.w*scale,o.d*scale);}
 for(const h of field.data.mechanics.hazards||[]){if(sim.state.field.objectives[h.disabledBy])continue;g.fillStyle=sim.state.field.electricActive?'#b56a6277':'#a8aa5c44';g.fillRect(X(h.x-h.w/2),Z(h.z-h.d/2),h.w*scale,h.d*scale);}
 const dot=(p,color,size)=>{g.fillStyle=color;g.beginPath();g.arc(X(p.x),Z(p.z),size,0,Math.PI*2);g.fill();};
 for(const t of field.data.mechanics.terminals||[])dot(t,sim.state.field.objectives[t.id]?'#84988b':'#d9d3a1',4);
 for(const site of sim.lootSites)if(site.availableAt<=sim.state.time)dot(site,'#92c3ab',3);
 for(const event of field.stories.events())if(!event.resolved)dot(event,'#d4bc80',4);
 for(const enemy of sim.state.enemies)if(enemy.hp>0)dot(enemy,enemy.boss?'#e8a878':'#b56a62',enemy.boss?5:2);
 dot(sim._initial.spawn,'#e7dfb3',5);dot(sim.state.player,'#f5f4db',4);
 c.onclick=e=>{const r=c.getBoundingClientRect();rig.target=[(e.clientX-r.left-ox)/scale,4,(e.clientY-r.top-oz)/scale];rig.follow=false;rig.height=86;rig.update();ui.dirty=true;};
}
function renderIndoorMap(){
 const body=ui.windows.map.querySelector('.body'),ind=ui.indoor;
 if(tiledWorld&&isDormStudy(ind)){
  body.innerHTML='<div class="weightline"><span>08号宿舍 · 一楼疏散图</span><b>南廊</b></div><canvas class="mapcanvas" aria-label="书房、木衣柜和南门的位置"></canvas><footer><button type="button" id="map-exit-btn" data-dorm-walk>走向出口</button><span class="hint">到门口按 [E] 推门</span></footer>';
  const c=body.querySelector('canvas');c.width=c.clientWidth;c.height=c.clientHeight;drawDormFloorplan(c,ind,state.player);
  body.querySelector('#map-exit-btn').onclick=()=>walkDormInterior(ind.props.find(p=>p.kind==='exit'),ui.windows.map);
  return;
 }
 body.innerHTML=`<div class="weightline"><span>${esc(ind.buildingName)} · ${ind.floor}/${ind.maxFloors}F 室内建筑平面蓝图</span><b>INDOOR BLUEPRINT</b></div><canvas class="mapcanvas"></canvas><footer><button id="map-up-btn" ${ind.floor>=ind.maxFloors?'disabled':''}>上楼 ▲</button><button id="map-down-btn" ${ind.floor<=1?'disabled':''}>下楼 ▼</button><button id="map-exit-btn">返回校园街道 [E]</button><span class="hint">点击平面图可定位镜头</span></footer>`;
 body.querySelector('#map-up-btn').onclick=()=>enterBuildingInterior(ind.buildingId,ind.floor+1);
 body.querySelector('#map-down-btn').onclick=()=>enterBuildingInterior(ind.buildingId,ind.floor-1);
 body.querySelector('#map-exit-btn').onclick=()=>exitBuildingInterior();
 const c=body.querySelector('canvas');c.width=c.clientWidth;c.height=c.clientHeight;
 const g=c.getContext('2d'),s=Math.min((c.width-40)/ind.width,(c.height-40)/ind.depth),ox=c.width/2,oz=c.height/2,X=x=>ox+(x-ind.centerX)*s,Z=z=>oz+(z-ind.centerZ)*s;
 g.fillStyle='#0d1411';g.fillRect(0,0,c.width,c.height);
 g.strokeStyle='rgba(118,184,136,0.1)';g.lineWidth=1;
 for(let gx=0;gx<c.width;gx+=24){g.beginPath();g.moveTo(gx,0);g.lineTo(gx,c.height);g.stroke();}
 for(let gz=0;gz<c.height;gz+=24){g.beginPath();g.moveTo(0,gz);g.lineTo(c.width,gz);g.stroke();}
 g.fillStyle='#1c2620';g.fillRect(X(-ind.width/2),Z(-ind.depth/2),ind.width*s,ind.depth*s);
 g.fillStyle='#5c6658';
 for(const o of ind.obstacles){g.fillRect(X(o.x-o.w/2),Z(o.z-o.d/2),Math.max(2,o.w*s),Math.max(2,o.d*s));}
 g.font='600 10px "Noto Sans CJK SC",sans-serif';g.textAlign='center';
 for(const pr of ind.props){
  g.fillStyle=pr.kind==='exit'?'#76b888':pr.kind==='loot'?(pr.looted?'#555':'#e59b38'):'#68b8d8';
  g.fillRect(X(pr.x)-5,Z(pr.z)-5,10,10);
  g.fillStyle='#e8e4d5';g.fillText(pr.name.replace(/^[0-9F]+\s*/,''),X(pr.x),Z(pr.z)-8);
 }
 for(const zed of ind.zombies){
  if(zed.hp<=0)continue;
  g.fillStyle='#ee5848';g.beginPath();g.arc(X(zed.x),Z(zed.z),5,0,Math.PI*2);g.fill();
 }
 g.fillStyle='#8fd49e';g.beginPath();g.arc(X(state.player.x),Z(state.player.z),5.5,0,Math.PI*2);g.fill();
}
function renderMap(){
 const body=ui.windows.map.querySelector('.body');
 body.classList.toggle('tiled-map-body',!!tiledWorld&&!field?.active&&!ui.indoor);
 if(field?.active){renderFieldMap();return;}
 if(ui.indoor){renderIndoorMap();return;}
 if(tiledWorld){renderTiledMap();return;}
 const _inS=(state.player.x>=-215&&state.player.x<=275&&state.player.z>=305&&state.player.z<=530);body.innerHTML=`<div class="weightline"><span>${_inS?'南生活区':'全校探索区'} · 第 ${state.pz?.dayNumber||7} 日 (尸群 +${Math.round((getDifficultyMods(state).escalation-1)*100)}% · 储水 ${state.pz?.safehouse?.waterReserve??60}%)</span><b>N &#8593;</b></div><canvas class="mapcanvas"></canvas><footer><span class="muted">单击定位镜头，不会传送角色</span></footer>`;const c=body.querySelector('canvas');c.width=c.clientWidth;c.height=c.clientHeight;const px=state.player.x,pzCoord=state.player.z,inSouth=(px>=-215&&px<=275&&pzCoord>=305&&pzCoord<=530),g=c.getContext('2d'),x0=inSouth?-225:px-255,z0=inSouth?305:pzCoord-115,s=Math.min(c.width/510,c.height/230),ox=(c.width-510*s)/2,oy=(c.height-230*s)/2,X=x=>ox+(x-x0)*s,Z=z=>oy+(z-z0)*s;g.fillStyle='#131d1b';g.fillRect(0,0,c.width,c.height);
 g.strokeStyle='rgba(82,209,184,0.07)';g.lineWidth=1;
 for(let gx=0;gx<c.width;gx+=32){g.beginPath();g.moveTo(gx,0);g.lineTo(gx,c.height);g.stroke();}
 for(let gz=0;gz<c.height;gz+=32){g.beginPath();g.moveTo(0,gz);g.lineTo(c.width,gz);g.stroke();}
 g.strokeStyle='#2f443d';g.lineWidth=6;for(const x of[-203,-102,-18,61,158,261]){g.beginPath();g.moveTo(X(x),Z(325));g.lineTo(X(x),Z(510));g.stroke()}for(const z of[329,375,421,468,509]){g.beginPath();g.moveTo(X(z===329||z===509?-206:61),Z(z));g.lineTo(X(263),Z(z));g.stroke()}g.font='600 11px "Noto Sans CJK SC","Microsoft YaHei",sans-serif';g.textAlign='center';for(const b of (ui.indoor?[]:LAYOUT.buildings)){const bx=X(b.x-b.w/2),bz=Z(b.z-b.d/2),bw=b.w*s,bd=b.d*s;g.fillStyle=b.type==='dining'?'#3b5a52':'#384944';g.fillRect(bx,bz,bw,bd);g.strokeStyle=b.type==='dining'?'#52d1b8':'#84b898';g.lineWidth=1.5;g.strokeRect(bx,bz,bw,bd);g.fillStyle='#eef2ec';g.fillText(b.type==='dining'?'食堂':(b.id.startsWith('dorm-')?b.id.slice(5)+'栋':buildingName(b).slice(0,4)),X(b.x),Z(b.z)+4)}for(const p of Object.values(SERVICE_POINTS)){g.fillStyle='#f0a854';g.beginPath();g.arc(X(p.x),Z(p.z),3.5,0,Math.PI*2);g.fill();}for(const lm of OUTDOOR_LANDMARKS){g.fillStyle='#76b888';g.fillRect(X(lm.x)-3,Z(lm.z)-3,6,6);}const pz=ensurePzState(state,LAYOUT.buildings);
 for(const zed of pz.zombies){if(zed.hp<=0)continue;g.fillStyle=zed.state==='chase'?'#ff5242':'#e86b5c';g.beginPath();g.arc(X(zed.x),Z(zed.z),zed.kind==='brute'?4:2.6,0,Math.PI*2);g.fill();}
 for(const ag of pz.rivalAgents||[]){g.fillStyle='#a78bfa';g.beginPath();g.arc(X(ag.x),Z(ag.z),4,0,Math.PI*2);g.fill();}
 g.strokeStyle='rgba(240,168,84,0.35)';g.lineWidth=1.5;g.beginPath();g.arc(X(state.player.x),Z(state.player.z),Math.max(6,(pz.noiseLevel||6)*s),0,Math.PI*2);g.stroke();
 g.strokeStyle='rgba(82,209,184,0.45)';g.lineWidth=2;g.beginPath();g.arc(X(state.player.x),Z(state.player.z),9,0,Math.PI*2);g.stroke();g.fillStyle='#52d1b8';g.beginPath();g.arc(X(state.player.x),Z(state.player.z),4.5,0,Math.PI*2);g.fill();c.onclick=e=>{const r=c.getBoundingClientRect();rig.target=[(e.clientX-r.left-ox)/s+x0,5,(e.clientY-r.top-oy)/s+z0];rig.follow=false;rig.height=145;rig.update();ui.dirty=true}}

function renderTiledMap(){
 const body=ui.windows.map.querySelector('.body'),previous=document.activeElement?.dataset.tacticalPoint;
 const initial=body.querySelector('.tactical-map-head')?.dataset.sheet;
 body.innerHTML='<div class="weightline tactical-map-head"><span>值守室 · 校园战术图</span><b>N ↑</b></div><div class="tactical-map-stage"><canvas class="mapcanvas" aria-label="校园俯视图"></canvas></div><div class="tactical-map-dock"><div class="tactical-map-caption">只定位镜头</div><div class="tiled-districts" role="group" aria-label="镜头定位"></div></div>';
 const canvas=body.querySelector('canvas'),g=canvas.getContext('2d'),dock=body.querySelector('.tiled-districts');
 canvas.width=352;canvas.height=480;
 const w=canvas.width,h=canvas.height,W=tiledMapImage.width,H=tiledMapImage.height;
 g.imageSmoothingEnabled=false;g.drawImage(tiledMapImage,0,0,w,h);
 if(patrolTrace&&fieldNoteRecorded(state)){
  g.save();g.lineJoin='round';g.lineCap='round';g.strokeStyle='#171e17';g.lineWidth=3;
  g.beginPath();patrolTrace.forEach(([x,z],i)=>{
   const [px,pz]=pixelFromWorld(x,z);g[i?'lineTo':'moveTo'](px/W*w,pz/H*h);
  });g.stroke();
  g.setLineDash([3,2]);g.strokeStyle='#ead396';g.lineWidth=1.35;g.stroke();
  g.restore();
  const caption=body.querySelector('.tactical-map-caption');
  caption.dataset.patrolTrace='recorded';caption.textContent='巡检线已记录 · 只定位镜头';
 }
 const [px,pz]=pixelFromWorld(state.player.x,state.player.z),x=px/W*w,y=pz/H*h;
 g.fillStyle='#52d1b8';g.strokeStyle='#07120e';g.lineWidth=2;
 if(!IS_NORTH_WATCH){g.beginPath();g.arc(x,y,4,0,Math.PI*2);g.fill();g.stroke();}
 for(const p of tiledWorld.tactical){
  const cx=p.pixel[0]/W*w,cz=p.pixel[1]/H*h;
  g.fillStyle='#e8c585';g.fillRect(cx-3,cz-3,6,6);g.strokeRect(cx-3,cz-3,6,6);
 }
 const look=(a,b)=>{
  endInspection();rig.target=[a,4,b];rig.height=135;rig.follow=false;rig.update();
  syncViewButtons('');ui.dirty=true;
 };
 canvas.onclick=e=>{
  const point=containedMapPoint(canvas.getBoundingClientRect(),W,H,e.clientX,e.clientY);
  if(point)look(...worldFromPixel(...point));
 };
 let restore=null;
 for(const p of tiledWorld.tactical){
  const button=document.createElement('button'),label=document.createElement('span');
  button.type='button';button.dataset.tacticalPoint=p.id;
  button.innerHTML=TACTICAL_POINT_ICONS[p.id]??'';
  label.textContent=p.name;button.append(label);button.onclick=()=>look(p.x,p.z);
  dock.append(button);
  if(previous===String(p.id))restore=button;
 }
 const caption=body.querySelector('.tactical-map-caption');
 if(IS_NORTH_WATCH){
  paintRelayMap=mountNorthOrder(caption,canvas,()=>{
   const view=currentNorth();
   return view&&{view,player:state.player,stock:state.northWatch.stock};
  },()=>executeNorth('dispatch'),{image:tiledMapImage,look,initial,returnToField(){
   hideWindow(ui.windows.map);$('#world').focus({preventScroll:true});
  }});
  paintRelayMap();
 }else if(relayRoute){
  const recorded=fieldNoteRecorded(state);
  caption.textContent='';
  const report=document.createElement('span');report.dataset.relayReport='';
  const issue=document.createElement('button');issue.type='button';issue.dataset.relayDispatch='';
  const glyph='<svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M2 2h12v12H2zm2 2v8h8V4zM5 5h2v2H5zm3 0h3v1H8zM5 9h6v1H5z"/></svg>';
  caption.append(report,issue);
  // Paint only the own-unit signal on top of the camera map; preserve the
  // patrol imprint, the authored six anchors and all unobserved site states.
  const base=document.createElement('canvas');base.width=w;base.height=h;base.getContext('2d').drawImage(canvas,0,0);
  let prev=null,lastText='';
  paintRelayMap=()=>{
   if(!report.isConnected||ui.windows.map.classList.contains('hidden')||field?.active||ui.indoor)return;
   const unit=relayObservation(state.relayDispatch,relayRoute);
   if(!unit)return;
   const waiting=unit.stage==='waiting';
   if(lastText!==unit.stage){
    lastText=unit.stage;report.textContent=(recorded?'巡检线已记录 · ':'')+(waiting?'地标只定位镜头':unit.label);
    report.dataset.phase=unit.stage;
    issue.innerHTML=glyph+(waiting?'派工 · 西侧中继':'工单 01');
    issue.disabled=!waiting;issue.title=waiting?'派余白从西侧指挥所到旧中继核对，再回所归档':unit.label;
   }
   if(prev)g.drawImage(base,prev[0]-6,prev[1]-6,13,13,prev[0]-6,prev[1]-6,13,13);
   prev=null;
   if(!waiting){const [u,v]=pixelFromWorld(unit.x,unit.z);const cx=Math.round(u/W*w),cy=Math.round(v/H*h);g.fillStyle='#25332d';g.fillRect(cx-4,cy-4,9,9);g.fillStyle='#cfab6d';g.fillRect(cx-2,cy-2,5,5);g.fillStyle='#fff0be';g.fillRect(cx-1,cy-2,2,2);prev=[cx,cy];}
  };
  issue.onclick=()=>{
   if(!dispatchRelay(state,relayRoute))return;
   const issued=state.relayDispatch;
   if(!persist({issueRelay:true})){if(state.relayDispatch===issued)delete state.relayDispatch;paintRelayMap();notify(state.relayDispatch?'西巡工单已登记':'调度簿未落笔',true);return;}
   log('西巡 01：余白领单，复核西侧旧中继。');
   paintRelayMap();ui.dirty=true;
  };
  paintRelayMap();
 }
 clampFolio(ui.windows.map);
 restore?.focus({preventScroll:true});
}
function advanceTutorial(stepDone){
 const pz=ensurePzState(state,LAYOUT.buildings);
 if(!pz.tut)pz.tut={active:true,step:1,done:[false,false,false]};
 if(!pz.tut.active)return;
 if(stepDone>=1&&stepDone<=3)pz.tut.done[stepDone-1]=true;
 while(pz.tut.step<=3&&pz.tut.done[pz.tut.step-1])pz.tut.step++;
 if(pz.tut.done.every(Boolean)&&pz.tut.active){
  pz.tut.active=false;
  state.bag.push(stack('bandage',2),stack('food',1));
  rpg.capture();rpg.refresh();renderInventories();
  say('新手生存训练完成！获得补给奖励：洁净绷带×2、豆类罐头×1。');
 }
 renderTutorialHud();saveSoon();
}
function renderTutorialHud(){
 const el=$('#tutorial-hud');if(!el)return;
 const pz=ensurePzState(state,LAYOUT.buildings);
 const tut=pz.tut||{active:false,step:1,done:[false,false,false]};
 if(!tut.active){el.classList.add('hidden');return;}
 if(tiledWorld&&!IS_NORTH_WATCH&&!westWatchLinked(state)&&!ui.showTraining){
  el.classList.remove('hidden');
  el.innerHTML=`<div class="watch-hint" role="note" aria-label="西巡值班须知">
   <div class="tut-step active"><span>点金色路签步行</span><span>到站 <kbd>E</kbd> · 急救包 <kbd>5</kbd></span></div>
   <button type="button" class="tut-skip" id="tut-skip-btn" aria-label="收起西巡值班须知">收起</button>
  </div>`;
  $('#tut-skip-btn').onclick=()=>{tut.active=false;renderTutorialHud();saveSoon();};return;
 }
 if(tiledWorld&&!ui.showTraining){el.classList.add('hidden');return;}
 el.classList.remove('hidden');
 const labels=[
  '1. 使用 [W A S D] 或左键点击地面移动至补给箱旁',
  `2. 靠近补给箱按 [E] 或点击「搜刮」完成 1 个物资箱搜刮 (${Math.min(1,countSearchedContainers(state.containers))}/1)`,
  '3. 按住 [右键] 瞄准感染者，[左键] 挥砍或 [空格] 推搡击败 1 只丧尸'
 ];
 el.innerHTML=`<div class="tut-top"><span>新兵求生引导 (${tut.done.filter(Boolean).length}/3)</span><button class="tut-skip" id="tut-skip-btn">跳过引导</button></div><div class="tut-steps">${labels.map((lbl,idx)=>`<div class="tut-step ${tut.done[idx]?'done':(tut.step===idx+1?'active':'')}">${tut.done[idx]?'✓':'▸'} ${lbl}</div>`).join('')}</div>`;
 const skip=$('#tut-skip-btn');if(skip)skip.onclick=()=>{tut.active=false;renderTutorialHud();saveSoon();};
}
function renderCausalHud(){
 const el=$('#causal-hud');if(!el||!state?.pz)return;
 const sum=computeThreatCausalSummary(state);
 const distTxt=sum.nearestZombieDist==null?'无':sum.nearestZombieDist+'m';
 el.innerHTML=`<div class="causal-head"><span>威胁与因果 · 逼近 ${sum.approachingCount} 只</span><button id="causal-toggle" type="button">${ui.causalOpen?'收起 ▴':'展开 ▾'}</button></div>`+(ui.causalOpen?`<div class="causal-body"><div><b>最近噪音：</b>${esc(sum.lastNoise.label)} · ${sum.lastNoise.radius}m</div><div><b>逼近尸群：</b>${sum.approachingCount} 只（最近 ${distTxt}）</div><div><b>创伤状态：</b>伤口 ${sum.woundCount} 处 · 感染 ${sum.infection}% · 永久创伤 ${sum.permanentTrauma} 层</div></div>`:'');
 const btn=el.querySelector('#causal-toggle');if(btn)btn.onclick=()=>{ui.causalOpen=!ui.causalOpen;renderCausalHud();};
}
function gridInteractionContext(){
 return localFixtureContext(distributionSite,EAST_DISTRIBUTION.reach);
}
function localFixtureContext(site,reach){
 const p=state.player,outdoor=!!site&&!ui.indoor&&!field?.active;
 return {outdoor,walkable:outdoor&&Math.hypot(p.x-site.x,p.z-site.z)<=reach&&
  isFree(p.x,p.z)&&tiledLineClear(nav,[p.x,p.z],[site.x,site.z])};
}
function currentGridVisit(){
 return distributionSite?distributionVisit(state,distributionSite,gridInteractionContext()):null;
}
function connectGridSite(){
 const proposed=restoreDistribution(state,distributionSite,gridInteractionContext());
 if(!proposed.changed){
  if(proposed.result==='already-restored')notify('馈线已经接通。');
  return proposed;
 }
 if(!persistFixtureRecord('gridService',proposed.record)){
  notify('供电记录未能写入。',true);return {changed:false,result:'save-unavailable'};
 }
 say(EAST_GRID_RECEIPT);
 renderer.gridRestored=true;renderQuestTracker();ui.dirty=true;
 return proposed;
}
function persistFixtureRecord(key,record){
 const previous=state[key];state[key]=record;
 if(persist())return true;
 if(previous===undefined)delete state[key];else state[key]=previous;
 return false;
}
function eastContext(){
 const at=(site,reach)=>localFixtureContext(site,reach).walkable;
 return {
  atLamp:at(eastLamp,EAST_LAMP.reach),atDesk:at(servicePoint('workshop'),EAST_LAMP.deskReach),
  locked:!!rpg.inventoryReason(),
  active:ready&&playOwner&&!field?.active&&!ui.indoor&&!restoreTransition&&!isWorldPaused()&&
   !ui.queue.paused&&!rpg.suspendedSave&&rpg.game.state.hp>0
 };
}
function currentEastVisit(){
 if(!eastLamp||!gridRestored(state)||!rpg||ui.indoor||field?.active)return null;
 return eastVisit(state,eastContext());
}
function submitEast(action){
 const result=signEastWatch(state,action,eastContext(),persist);
 if(result==='not-saved'){
  rpg.capture();notify(loadFailure||'回单留在原处，稍后再签。',true);return {ok:false,result};
 }
 if(result==='unavailable')return {ok:false,result};
 if(action==='radio'){rpg.refresh();renderInventories();renderHotbar();updateHUD();}
 const message=action==='sign'?'灯罩里亮着暖光。验灯时间已写上纸单。':
  action==='radio'?'西台收报：「看见灯了，回程认这条路。」电池 −1':'周衡收下纸单，盖上工坊印。';
 say(message);updateTiledDistrict();renderQuestTracker();ui.dirty=true;
 return {ok:true,message};
}
function startEastLeg(point,leg){
 moveTo(point.x,point.z,EAST_LEGS[leg],undefined,leg);
 setView('follow');$('#world').focus({preventScroll:true});
}
function walkEastSlip(){
 const current=currentEastVisit();
 if(!current||!eastOrder(current).walk||isWorldPaused())return;
 const lamp=current.stage==='fed',point=lamp?eastLamp.paver:servicePoint('workshop');
 startEastLeg(point,lamp?'lamp':'desk');
}
function sendEastSlip(){
 if(!currentEastVisit()?.radio||isWorldPaused())return;
 ui.keys.clear();closeMenu();
 infoDialog('东巡 02 · 回电西台','通用电池 ×1。西台收到验灯时间后，纸单就地归档。',()=>{
  submitEast('radio');$('#world').focus({preventScroll:true});
 });
 const ok=$('#dialogok'),cancel=$('#dialogcancel');
 ok.dataset.eastConfirm='';ok.textContent='耗一节电池发报';
 cancel.textContent='留着纸单';cancel.focus();
}
function currentFieldNote(){
 return westRelaySite?fieldNoteVisit(state,westRelaySite,localFixtureContext(westRelaySite,WEST_RELAY_NOTE.reach)):null;
}
function checkFieldNote(){
 const out=recordFieldNote(state,westRelaySite,localFixtureContext(westRelaySite,WEST_RELAY_NOTE.reach));
 if(!out.changed){
  if(out.result==='already-recorded')notify('巡检路线已在战术图。');
  return out;
 }
 if(!persistFixtureRecord('fieldNote',out.record)){
  notify('巡检路线未能写入。',true);return {changed:false,result:'save-unavailable'};
 }
 say('巡检路线已记录 · 战术图 [M] 上可对照巡检线。');
 if(!ui.windows.map.classList.contains('hidden'))renderMap();
 renderQuestTracker();ui.dirty=true;
 return out;
}
function aidInteractionContext(){
 const pack=Math.round((weight(state.bag)+DEFS[WEST_STAND_AID.item].weight)*1e6)/1e6;
 return {...localFixtureContext(aidCacheSite,WEST_STAND_AID.reach),canCarry:!rpg.inventoryReason()&&pack<=rpg.capacity()};
}
let westContact=null;
function currentWestWalk(){
 const busy=ui.queue.paused||ui.queue.current||ui.queue.jobs.length||ui.path.length||
  rpg.game.state.activity||rpg.game.state.schedule.status==='running';
 return westWalkChoices(state,nav,findPath,{
  outdoor:ready&&playOwner&&westRelaySite&&aidCacheSite&&!ui.indoor&&!field?.active&&!restoreTransition,
  hp:rpg.game.state.hp,busy,contact:westContact?.pz===state.pz&&westContact.left>0,
 });
}
function startWestWalk(kind,name){
 if(isWorldPaused())return;
 const point=currentWestWalk()?.[kind];
 if(!point||point.name!==name)return;
 moveTo(...point.point,point.order);
 $('#world').focus({preventScroll:true});
}
function openWestWatch(){
 if(isWorldPaused()||!relayRoute||!playOwner||field?.active||ui.indoor)return;
 const filed=westWatchLinked(state);
 if(!filed&&(!currentFieldNote()?.near||westPhase(state)!=='tune'))return;
 ui.keys.clear();closeMenu();
 showWatchPanel($('#dialog'),{
  saved:filed?state.westWatch:null,
  exits:currentWestWalk,walk:startWestWalk,
  fieldCue:receiptWatchCue(state,rpg.game.state,!!rpg.inventoryReason()),
  next:gridRestored(state)?'东站已送电。灯下有人，西台有人。':'下一站：东区应急电站。检修步道还等着亮灯。',
  order:()=>relayObservation(state.relayDispatch,relayRoute)?.label||'西台值班记录已归档。',
  play:tones=>{
   const audio=window.AudioContext||window.webkitAudioContext;
   if(!state.options.sound||!audio)return;
   ui.sound ||= new audio();
   playWatchCall(ui.sound,tones,state.options.volume??.7);
  },
  complete:tones=>{
   const linked=linkWestWatch(state,westRelaySite,localFixtureContext(westRelaySite,WEST_RELAY_NOTE.reach),tones,relayRoute,persist);
   if(!linked)return null;
   log('西巡 01：值守台接通。第一章《孤岛残响》回执已归档。');
   renderQuestTracker();renderTutorialHud();paintRelayMap?.();ui.dirty=true;
   return state.westWatch;
  },
  close:()=>{$('#world').focus({preventScroll:true});ui.dirty=true;}
 });
}
function currentAidVisit(){
 return aidCacheSite?aidCacheVisit(state,aidCacheSite,aidInteractionContext()):null;
}
function collectStandAid(){
 const previousRpg=state.rpg;
 const result=takeAidCache(state,aidCacheSite,aidInteractionContext(),{makeItem:stack,commit:()=>persist({requireUnissuedAid:true})});
 if(result==='issued'){
  rpg.refresh();renderInventories();renderHotbar();updateHUD();renderQuestTracker();
  say('急救包 ×1 · 铁盒盖内有校音片：低、高、中。按 [5] 用药。');ui.dirty=true;
 }else if(result==='save-unavailable'){
  state.rpg=previousRpg;rpg.capture();notify(loadFailure||'补给登记未能写入，急救包仍在柜中。',true);
 }else if(result==='pack-unavailable'){
  notify(rpg.inventoryReason()||'行囊没有余量。急救包留在补给柜。',true);
 }else if(result==='already-issued')notify('补给柜已空。');
 return {ok:result==='issued',result};
}
function renderAidCard(card){
 const row=card.querySelector('#aid-stop'),visit=currentAidVisit();
 const active=westPhase(state)==='tin';
 const inRange=visit&&(visit.phase==='issued'?visit.dist<=20:visit.dist<=WEST_STAND_AID.notice||active);
 row.hidden=!inRange;if(!inRange)return;
 const step=visit.phase+active;
 if(row.dataset.step===step)return;
 row.dataset.step=step;row.dataset.phase=visit.phase;
 const done=visit.phase==='issued';
 row.querySelector('small').textContent=active?'西巡 02':done?'西看台':'顺路补给';
 row.querySelector('[data-aid-icon]').innerHTML=done?AID_CACHE_MARKS.issued:AID_CACHE_MARKS.ready;
 row.querySelector('[data-aid-status]').textContent=done?'急救包已领':visit.phase==='near'?'[E] 领取急救包':visit.phase==='full'?'行囊无余量':'西看台备用补给';
 row.querySelector('[data-aid-goal]').hidden=visit.phase!=='ready';
}
function renderAidSite(){
 const el=$('#aid-site-label'),visit=currentAidVisit();
 if(!el)return;
 if(!visit||visit.dist>26||isWorldPaused()||rig.height>=120){el.classList.add('hidden');return;}
 const [x,z]=worldFromPixel(...WEST_STAND_AID.footPx),p=rig.project([x,6.6,z]);
 if(p.x<95||p.x>innerWidth-95||p.y<45||p.y>innerHeight-104){el.classList.add('hidden');return;}
 const text=visit.phase==='issued'?'补给柜已空':visit.phase==='near'?'[E] 领取急救包':visit.phase==='full'?'行囊无余量':'看台补给柜';
 if(el.textContent!==text)el.textContent=text;
 el.dataset.phase=visit.phase;el.style.left=p.x+'px';el.style.top=p.y+'px';el.classList.remove('hidden');
}
function renderFieldNoteCard(card){
 const row=card.querySelector('#field-note'),visit=currentFieldNote(),phase=westPhase(state);
 row.hidden=!visit;if(!visit)return;
 const stamp=visit.phase+phase+visit.near;
 if(row.dataset.step===stamp)return;
 row.dataset.step=stamp;row.dataset.phase=visit.phase;
 const done=visit.phase==='recorded',back=phase==='tune',filed=phase==='filed';
 row.querySelector('[data-field-note-icon]').innerHTML=done?FIELD_NOTE_MARKS.complete:FIELD_NOTE_MARKS.idle;
 row.querySelector('small').textContent=filed?'第一章 · 孤岛残响':back?'校音片已取':'西巡 01';
 row.querySelector('[data-field-note-status]').textContent=filed?'西台已接通':back?(visit.near?'[E] 校音':'西侧旧中继'):done?'巡检路线已记录':visit.near?'[E] 抄巡检条':'西侧旧中继';
 const go=row.querySelector('[data-field-note-goal]');
 go.textContent=back?'返回中继':'前往';
 go.hidden=visit.near||done&&!back;
 row.querySelector('[data-field-note-map]').hidden=!done||back||filed;
 row.querySelector('[data-echo-read]').hidden=!filed;
}
function inspectGridLamp(){
 if(!canInspectGridLamp(currentGridVisit())||isWorldPaused())return;
 const canvas=rig.canvas,box=canvas.getBoundingClientRect();
 const panels=[];
 for(const el of $$('#brand,#location,#toolrail,#clock,#views,#camera-angles,#compass,#moodlerail,#quest-tracker,#tutorial-hud,#causal-hud,#bottomhud,#footer,#queue,#edge-prompt,#toast,#menu,.win:not(.hidden)')){
  const r=el.getBoundingClientRect(),style=getComputedStyle(el);
  if(r.width&&r.height&&style.visibility==='visible'&&Number(style.opacity)>0)
   panels.push({left:r.left-box.left,right:r.right-box.left,top:r.top-box.top,bottom:r.bottom-box.top});
 }
 const head=lampHeadBounds(p=>rig.project(p),worldFromPixel);
 const pan=lampSightPan(head,canvas.clientWidth,canvas.clientHeight,panels);
 if(pan&&(pan.dx||pan.dy)){
  rig.pan(pan.dx,pan.dy);ui.dirty=true;
  syncViewButtons(null);
 }
 canvas.focus({preventScroll:true});
}
function renderGridGoal(el,visit){
 let card=el.querySelector('#grid-task');
 if(!card){
  el.innerHTML='<section id="grid-task"><div class="qt-head"><span>当前主线目标</span><b data-grid-status aria-live="polite"></b></div><div class="qt-title grid-task-title"><span data-grid-mark></span><span data-grid-title></span></div><div class="qt-desc" data-grid-desc></div><div class="qt-actions"><button type="button" data-grid-goal>步行前往</button><button type="button" data-grid-lamp hidden>查看路灯</button><button type="button" data-east-walk hidden>走到灯下</button><button type="button" data-east-radio hidden>回电西台</button><button type="button" data-grid-radio>电台任务 [T]</button></div><div id="field-note" hidden><span data-field-note-icon></span><span class="field-note-copy"><small>顺路可选</small><b data-field-note-status aria-live="polite"></b></span><button type="button" data-field-note-goal>前往</button><button type="button" data-field-note-map>战术图 [M]</button><button type="button" data-echo-read hidden>查看回执</button></div><div id="aid-stop" hidden><span data-aid-icon></span><span class="field-note-copy"><small>顺路补给</small><b data-aid-status aria-live="polite"></b></span><button type="button" data-aid-goal>前往</button></div></section>';
  card=el.querySelector('#grid-task');
  card.querySelector('[data-grid-goal]').onclick=()=>{
   const now=currentGridVisit();
   if(!now||now.near||now.phase==='restored'||isWorldPaused())return;
   startEastLeg(distributionSite,'cabinet');
  };
  card.querySelector('[data-grid-lamp]').onclick=inspectGridLamp;
  card.querySelector('[data-grid-radio]').onclick=()=>show('services');
  card.querySelector('[data-east-walk]').onclick=walkEastSlip;
  card.querySelector('[data-east-radio]').onclick=sendEastSlip;
  card.querySelector('[data-field-note-goal]').onclick=()=>{
   const now=currentFieldNote();
   if(!now||now.near||!['slip','tune'].includes(westPhase(state))||isWorldPaused())return;
   moveTo(westRelaySite.x,westRelaySite.z,WEST_RELAY_NOTE.name);
   setView('follow');$('#world').focus({preventScroll:true});
  };
  card.querySelector('[data-field-note-map]').onclick=()=>show('map');
  card.querySelector('[data-echo-read]').onclick=openWestWatch;
  card.querySelector('[data-aid-goal]').onclick=()=>{
   const now=currentAidVisit();
   if(!now||now.phase!=='ready'||(now.dist>WEST_STAND_AID.notice&&westPhase(state)!=='tin')||isWorldPaused())return;
   moveTo(aidCacheSite.x,aidCacheSite.z,WEST_STAND_AID.name);
   setView('follow');$('#world').focus({preventScroll:true});
  };
 }
 const restored=visit.phase==='restored',near=visit.phase==='near',east=currentEastVisit();
 const phase=westPhase(state),relay=currentFieldNote(),aid=currentAidVisit();
 const local=east&&(visit.dist<=90||phase==='filed'),slip=east&&eastOrder(east);
 const march=eastMarch(ui.queue,ui.path,visit,east,pathLength);
 const brief=march||visit.near||local?null:westBrief(phase,relay,aid);
 const order=march||slip||eastGridWorkOrder(visit);
 const stamp=[phase,visit.phase,relay?.near,aid?.phase,visit.near,!!local,east?.stage,east?.here,east?.radio,order.title,march?.status].join(':');
 if(card.dataset.stage!==stamp){
  card.dataset.stage=stamp;card.dataset.phase=visit.phase;card.dataset.westPhase=phase;
  // Keep reading order, Tab and the physical route in step. The long east
  // walk remains available throughout, but never precedes the current stop.
  const front=brief?phase:'east';
  if(card.dataset.front!==front){
   card.dataset.front=front;
   const grid=card.querySelector('.qt-actions'),west=card.querySelector('#field-note'),tin=card.querySelector('#aid-stop');
   if(front==='east')card.append(grid,west,tin);
   else if(front==='tin')card.append(tin,west,grid);
   else card.append(west,tin,grid);
  }
  if(march)card.dataset.eastOrder=march.leg;else delete card.dataset.eastOrder;
  if(local)card.dataset.east=east.stage;else delete card.dataset.east;
  card.querySelector('.qt-head span').textContent=march?'行军单 · [B] 巡察簿':brief?'第一章 · 孤岛残响':local?'东巡 02 · 灯下回单':'东站 · 检修步道';
  card.querySelector('[data-grid-status]').textContent=brief?brief[0]:order.status;
  card.querySelector('[data-grid-mark]').innerHTML=brief?FIELD_NOTE_MARKS.idle:restored?GRID_TASK_MARKS.restored:GRID_TASK_MARKS.idle;
  card.querySelector('[data-grid-title]').textContent=brief?brief[1]:order.title;
  card.querySelector('[data-grid-goal]').hidden=restored||near;
  const walk=card.querySelector('[data-east-walk]');
  walk.hidden=!slip?.walk;
  if(!walk.hidden)walk.textContent=slip.walk;
  card.querySelector('[data-east-radio]').hidden=!east?.radio;
  const radio=card.querySelector('[data-grid-radio]');
  radio.hidden=!restored;radio.textContent=local?'电台 [T]':'电台任务 [T]';
 }
 card.querySelector('[data-grid-lamp]').hidden=!canInspectGridLamp(visit);
 const line=card.querySelector('[data-grid-desc]');
 const detail=brief?brief[2]:order.detail;
 if(line.textContent!==detail)line.textContent=detail;
 const action=card.querySelector('[data-grid-goal]');
 const walkTitle=brief?(fieldNoteRecorded(state)||aidCacheIssued(state)?'继续前往东站 · 长途':'前往东站 · 长途'):'步行前往东站';
 if(action.textContent!==walkTitle)action.textContent=walkTitle;
 renderFieldNoteCard(card);renderAidCard(card);
 bindWestWalk(card,currentWestWalk(),startWestWalk);
 el.classList.remove('hidden');
}
function renderGridSiteLabel(){
 const el=$('#grid-site-label'),visit=currentGridVisit();
 if(!el)return;
 if(!visit||visit.dist>28||isWorldPaused()||rig.height>=120){el.classList.add('hidden');return;}
 const p=rig.project([distributionSite.x,5.65,distributionSite.z-2.4]);
 if(p.x<95||p.x>innerWidth-95||p.y<45||p.y>innerHeight-104){el.classList.add('hidden');return;}
 const text=visit.phase==='restored'?'馈线已接通':visit.near?'[E] 接通馈线':EAST_DISTRIBUTION.name;
 if(el.textContent!==text)el.textContent=text;
 el.dataset.phase=visit.phase;el.style.left=p.x+'px';el.style.top=p.y+'px';el.classList.remove('hidden');
}
function renderFieldNoteSite(){
 const el=$('#field-note-label'),visit=currentFieldNote();
 if(!el)return;
 if(!visit||visit.dist>17||isWorldPaused()||rig.height>=120){el.classList.add('hidden');return;}
 const [x,z]=worldFromPixel(...WEST_RELAY_NOTE.footPx),p=rig.project([x,8.9,z]);
 if(p.x<95||p.x>innerWidth-95||p.y<45||p.y>innerHeight-104){el.classList.add('hidden');return;}
 const text=westWatchLinked(state)?'西台已接通':westPhase(state)==='tune'?(visit.near?'[E] 校音':'西侧值守台'):visit.phase==='recorded'?'巡检路线已记录':visit.near?'[E] 抄巡检条':'西侧旧中继';
 if(el.textContent!==text)el.textContent=text;
 el.dataset.phase=visit.phase;el.style.left=p.x+'px';el.style.top=p.y+'px';el.classList.remove('hidden');
}
function northSituation(){
 return northContext(state,nav,{outdoor:!field?.active&&!ui.indoor,hp:rpg.game.state.hp});
}
function currentNorth(){
 if(!IS_NORTH_WATCH||!state.northWatch||!rpg||field?.active||ui.indoor)return null;
 return northView(state.northWatch,northSituation());
}
function renderCampusFrame(liveDrops=campusDrops()){
 renderer.gridRestored=gridRestored(state);
 if(IS_NORTH_WATCH)renderer.centralGrid=currentNorth()?.circuit;
 renderer.render();updateLabels(liveDrops);
}
function northOnDuty(){
 return IS_NORTH_WATCH&&ready&&playOwner&&!restoreTransition&&!document.hidden&&!isWorldPaused()&&
  !ui.indoor&&!field.active&&!rpg.suspendedSave&&!ui.queue.paused&&authorStillHoldsArchive();
}
function executeNorth(kind){
 if(!northOnDuty())return false;
 const message=northAction(state,northSituation(),kind,persist);
 if(!message)return false;
 if(kind==='dispatch')hideWindow(ui.windows.map);
 say(message);renderQuestTracker();updateTiledDistrict();ui.dirty=true;
 $('#world').focus({preventScroll:true});
 return {ok:true,message};
}
function followNorth(){
 if(!northOnDuty())return;
 const view=currentNorth();
 if(view.phase==='order'){
  ui.tacticalMapOpener=document.activeElement;
  show('map');ui.windows.map.querySelector('[data-north-order]')?.focus({preventScroll:true});
  return;
 }
 if(view.phase==='filed'){
  show('buildings');ui.windows.buildings.querySelector('[data-register-jump]')?.click();return;
 }
 if(view.action)return executeNorth('field');
 if(!view.target||view.atSite)return;
 const legs=northLegs(state.player,view.target);
 if(!legs.length)return;
 stopActions();
 for(const point of legs)enqueue({kind:'move',x:point.x,z:point.z,name:TXT.move+' / '+point.name});
 ui.mark=[view.target.x,3.3,view.target.z];
 setView('follow');$('#world').focus({preventScroll:true});
}
function inspectNorth(){
 if(!northOnDuty())return;
 const glass=model.groups.find(g=>g.tiledSignal==='north-watch');
 const atlas=ui.atlasLens;
 endInspection();releaseNorthSheet();
 const patrol=inspectNorthGlass(rig,glass,$('#camera-angles').getBoundingClientRect(),$('#quest-tracker').getBoundingClientRect(),ui.northLens);
 ui.northLens=atlas??patrol;
 syncViewButtons('');ui.dirty=true;$('#world').focus({preventScroll:true});
}
function renderQuestTracker(){
 const el=$('#quest-tracker');if(!el||!rpg)return;
 if(field?.active){el.classList.add('hidden');return;}
 if(tiledWorld&&isDormStudy(ui.indoor)){
  const searched=dormStudySearched(state),phase=searched?'searched':'available';
  if(el.querySelector('#dorm-study-card')?.dataset.phase!==phase){
   el.innerHTML=`<section id="dorm-study-card" data-phase="${phase}"><div class="qt-head"><span>08号宿舍 · 1F</span><b>${searched?'已搜空':'书房'}</b></div><div class="qt-title">${searched?'书房物资已收录':'搜查书房衣柜'}</div><div class="qt-desc">${searched?'走至门边，按 [E] 返回原路。':'书房在左侧。走近木衣柜，按 [E] 搜查。'}</div></section>`;
  }
  el.classList.remove('hidden');return;
 }
 const north=currentNorth();
 if(north){
  northCard(el,north,state.player,{go:followNorth,look:inspectNorth});
  return;
 }
 const staged=currentGridVisit();
 if(staged){renderGridGoal(el,staged);return;}
 const objs=(typeof rpg.game.getObjectives==='function'?rpg.game.getObjectives():rpg.game.state.objectives)||[];
 const cur=objs.find(o=>o.unlocked&&!o.claimed)||objs[0];
 if(!cur){el.classList.add('hidden');return;}
 el.classList.remove('hidden');
 const sp=SERVICE_POINTS.supply;
 const d=sp?Math.round(Math.hypot(sp.x-state.player.x,sp.z-state.player.z)):0;
 el.innerHTML=`<div class="qt-head"><span>当前主线目标</span><span>${cur.progress||0}/${cur.target||1}</span></div><div class="qt-title">${esc(cur.name||cur.title||'建立营地补给线')}</div><div class="qt-desc">${esc(cur.description||'前往避难所补给点搜刮物资并包扎伤口，确保在封锁区存活下来。')}（距补给点 ${d}m）</div><div class="qt-actions"><button id="qt-nav-btn">寻路前往</button><button id="qt-radio-btn">电台详情 [T]</button></div>`;
 $('#qt-nav-btn').onclick=()=>{if(sp)moveTo(sp.x,sp.z,sp.name);};
 $('#qt-radio-btn').onclick=()=>show('services');
}
function showPauseMenu(){
 const el=$('#pause-menu');if(!el)return;
 el.classList.remove('hidden');
 el.innerHTML=`<div class="start-card" style="width:min(420px,90vw)">
  <div class="start-kicker">已暂停</div>
  <h2 class="start-title" style="font-size:22px;margin-bottom:10px">余烬校园 · 战术菜单</h2>
  <div class="pause-btns">
   <button id="pm-resume" class="primary">继续生存 [Esc]</button>
   <button id="pm-settings">画面、性能与音频设置</button>
   <button id="pm-tut">重看新兵三步引导</button>
   <button id="pm-save">立即保存进度</button>
   <button id="pm-title">返回标题画面</button>
  </div>
  <div class="start-controls" style="margin-top:12px">
   <div><kbd>WASD</kbd> / <kbd>左键地面</kbd> 移动</div>
   <div><kbd>按住右键</kbd> + <kbd>左键</kbd> 瞄准挥砍</div>
   <div><kbd>Space</kbd> 翻滚闪避 / 推搡踩踏</div>
   <div><kbd>E</kbd> 推门进屋 / 搜刮交互</div>
  </div>
 </div>`;
 $('#pm-resume').onclick=()=>el.classList.add('hidden');
 $('#pm-settings').onclick=()=>{el.classList.add('hidden');show('settings');};
 $('#pm-tut').onclick=()=>{ui.showTraining=true;el.classList.add('hidden');const pz=ensurePzState(state,LAYOUT.buildings);pz.tut={active:true,step:1,done:[false,false,false]};renderTutorialHud();};
 $('#pm-save').onclick=()=>{const ok=persist();say(ok?TXT.saved:loadFailure||TXT.notSaved,!ok);};
 $('#pm-title').onclick=()=>{el.classList.add('hidden');showStartScreen();};
}
function legacyDistrict(){
 const {x,z}=state.player;
 return z<-220?'北区尚学/尚知教学楼群与图书馆':z<50?'中区联合实验中心与中央广场':(x<-30&&z<310)?'西区大型体育馆与田径运动场':TXT.district;
}
function continueCampus(){
 if(loadFailure){notify(loadFailure,true);return false;}
 const entry=enterArchive(currentCampusRun,field,{
  claim:playOwner?null:takePlay,holds:authorStillHoldsArchive,log,
  place:()=>tiledWorld?patrolFix(tiledWorld,state.player,IS_NORTH_WATCH,currentEastVisit()).location:legacyDistrict()
 });
 if(!entry)return false;
 if(!entry.ok){loadFailure=entry.message;notify(loadFailure,true);return false;}
 return true;
}
function showStartScreen(){
 const el=$('#start-screen');if(!el)return;
 if(el.classList.contains('hidden'))radio.retire();
 const hasSave=currentCampusRun.active;
 let legacyFound=false,northSaved=false;
 if(tiledWorld&&!IS_NORTH_WATCH)try{
  legacyFound=!CAMPUS_PLAY&&localStorage.getItem(LEGACY_CAMPUS_SAVE_KEY)!==null;
  northSaved=localStorage.getItem(NORTH_KEY)!==null;
 }catch{}
 let diff=state.options?.difficulty||'standard',sClass=state.pz?.survivorClass||'medic';
 if(IS_NORTH_WATCH){diff='standard';sClass='mechanic';}
 el.classList.remove('hidden');
 const render=()=>{
  if(CAMPUS_PLAY||tiledWorld){
   el.innerHTML=watchFront({north:IS_NORTH_WATCH,northSaved,site:IS_NORTH_WATCH?'中央广场':esc(tiledWorld.start.name),hasSave,legacyFound,classes:Object.values(SURVIVOR_CLASSES),diff,sClass,day:Number(state.pz?.dayNumber)||7,fallen:!!state.pz?.fallenSurvivor});
   drawWatchEngraving(el.querySelector('.watch-print canvas'));
   el.querySelector('#btn-north-watch').onclick=()=>{
    const url=new URL(location.href);
    url.searchParams.delete('autostart');
    if(IS_NORTH_WATCH)url.searchParams.delete('watch');else url.searchParams.set('watch','north');
    location.assign(url);
   };
   el.setAttribute('role','dialog');el.setAttribute('aria-labelledby','cover-title');
   el.querySelector('.lead').focus({preventScroll:true});
  }else el.innerHTML=`<div class="start-card"><div class="start-kicker">末日生存沙盒 · 封锁区实景求生</div><h1 class="start-title">余烬校园 · EMBER CAMPUS</h1><p class="start-sub">封锁第 07 日 · ${tiledWorld?esc(tiledWorld.start.name):'南生活区避难营地'}</p><div class="start-brief"><b>无线电紧急简报：</b>校外撤离车队已失联 48 小时。你在昨晚突围时左臂被感染体抓伤，虽已草草包扎，但仍需尽快补充水分与食物、搜刮附近补给箱，并建立稳定的营地补给线——在这里，<b>重伤昏迷会遗落物资，你必须真正活下来。</b></div><div class="start-diff"><button data-diff="standard" class="${diff==='standard'?'active':''}"><b>标准生存</b><br><span class="muted">3 次重伤上限 · 平衡消耗</span></button><button data-diff="hardcore" class="${diff==='hardcore'?'active':''}"><b>硬核拟真（永久死亡）</b><br><span class="muted">极暗夜晚 · 伤害与饥渴 ×1.45</span></button></div><div class="start-diff" style="grid-template-columns:repeat(3,1fr)">${Object.values(SURVIVOR_CLASSES).map(c=>`<button data-sclass="${c.id}" class="${sClass===c.id?'active':''}"><b>${c.name}</b><br><span class="muted">${c.desc}</span></button>`).join('')}</div><div class="start-actions">${hasSave?'<button id="btn-continue" class="primary">继续求生档案</button>':''}<button id="btn-newgame" class="${hasSave?'':'primary'}">开始新游戏</button><button id="btn-start-opt">画面与音频设置</button>${legacyFound?'<button id="btn-legacy-campus">打开旧版校园档案</button>':''}</div><div class="start-controls"><div><kbd>WASD</kbd> / <kbd>左键地面</kbd> 移动</div><div><kbd>按住右键</kbd> + <kbd>左键</kbd> 瞄准挥砍</div><div><kbd>Space</kbd> 翻滚闪避 / 推搡踩踏</div><div><kbd>E</kbd> 推门进屋 / 搜刮交互</div></div></div>`;
  const pick=button=>{
   if(!tiledWorld)return render();
   for(const other of button.parentElement.querySelectorAll('button'))other.setAttribute('aria-pressed',String(other===button));
  };
  el.querySelectorAll('[data-diff]').forEach(b=>b.onclick=()=>{diff=b.dataset.diff;pick(b);});
  el.querySelectorAll('[data-sclass]').forEach(b=>b.onclick=()=>{sClass=b.dataset.sclass;pick(b);});
  const old=CAMPUS_PLAY?null:el.querySelector('#btn-legacy-campus');
  if(old)old.onclick=()=>{const url=new URL(location.href);url.searchParams.set('campus','legacy');url.searchParams.delete('autostart');location.assign(url);};
  const cont=el.querySelector('#btn-continue');
  if(cont)cont.onclick=()=>{
   if(!continueCampus())return;
   el.classList.add('hidden');setView('follow');applyUiPrefs();renderInventories();renderHotbar();updateHUD();renderTutorialHud();renderQuestTracker();ui.dirty=true;if(state.pz?.fallenSurvivor)showFallenReport();};
  const launchFresh=()=>{
   if(loadFailure)return notify(loadFailure,true);
   if(tiledWorld){if(localStorage.getItem(CAMPUS_SAVE_KEY)!==campusRaw){location.reload();return;}playOwner=false;clearTimeout(saveTimer);saveTimer=null;}
   if(!tiledWorld){try{localStorage.removeItem(CAMPUS_SAVE_KEY);}catch{}campusRaw=null;pageCampusEpoch='';}
   const prefs=state.options;
   state=initialState();
   for(const key of ['volume','sound','resScale','shadows','labels','uiScale','reduceMotion'])if(prefs[key]!==undefined)state.options[key]=prefs[key];
   state.options.difficulty=diff;
   const {pz}=applySurvivorClass(state,sClass,LAYOUT.buildings);
   if(IS_NORTH_WATCH)pz.clockMinutes=18*60+48;
   if(rpg)rpg.attach(state,{fresh:true});
   if(IS_NORTH_WATCH)rpg.game.state.name='周砺';
   if(tiledWorld)seedTiledActors(pz,tiledWorld);
   if(sClass==='medic'){state.bag.push(stack('medkit',1));}
   else if(sClass==='mechanic'){state.bag.push(stack('wrench',1,92),stack('scrap',4));}
   else if(sClass==='athlete'){state.bag.push(stack('water',1));}
   if(diff==='hardcore'){state.bag=state.bag.filter(x=>x.equipped||x.type==='bandage'||x.type==='water');}
   if(rpg){rpg.capture();rpg.refresh();}
   pz.tut={active:!IS_NORTH_WATCH,step:1,done:[false,false,false]};
   activityRunner.cancel();activityRunner.backlog.clear();
   ui.showTraining=false;ui.path=[];ui.keys.clear();ui.queue.jobs=[];ui.queue.current=null;ui.queue.paused=false;
   if(tiledWorld){state.rpg=rpg.game.exportSave(Date.now());if(!takePlay(state))return;}
   currentCampusRun.begin();el.classList.add('hidden');setView('follow');
   applyUiPrefs();renderInventories();renderHotbar();updateHUD();renderTutorialHud();renderQuestTracker();
   persist();ui.dirty=true;
   say(IS_NORTH_WATCH?'周砺，北楼还有两人等你。先接管广场枢纽。':tiledWorld?'第一章 · 孤岛残响　先去西侧旧中继，按 [E] 抄巡检条。':'封锁第 7 日清晨：先移动 3 米熟悉走位，再按 [I] 打开背包检查物资！');
   if(tiledWorld&&!IS_NORTH_WATCH)$('#toast').classList.add('west-brief');
  };
  el.querySelector('#btn-newgame').onclick=()=>{
   if(hasSave){
    infoDialog('重开值守簿',IS_NORTH_WATCH?'本班会覆盖北楼值守记录。重新从公告栏前场出发吗？':'新的一班会覆盖这份求生档案。要从封锁第 07 日重新开始吗？',launchFresh);
    $('#dialogcancel').focus();
   }else launchFresh();
  };
  el.querySelector('#btn-start-opt').onclick=()=>{show('settings');ui.windows.settings.querySelector('#opt-resscale')?.focus();};
 };
 render();
}

function updateHUD(){
 if(tiledWorld&&!field?.active&&ui.windows.buildings&&!ui.windows.buildings.classList.contains('hidden')&&ui.buildingRegisterDoors!==tiledRegisterDoorState())renderBuildings();
 if(!$('#carry')||!rpg)return;checkActiveEdgePortal();const p=state.player,s=rpg.game.state,cw=weight(state.bag),cap=rpg.capacity();
 $('#carry').textContent=cw.toFixed(1)+' / '+cap+' kg';
 $('#hptext').textContent=field?.isDungeon?Math.ceil(field.simulation.state.hp)+'/'+field.simulation.state.maxHp:Math.ceil(s.hp)+'/'+s.maxHp;
 $('#statext').textContent=field?.active?Math.round(field.simulation.state.stamina)+'/100':Math.round(s.energy)+'/'+s.maxEnergy;
 $('#hpbar').style.width=Math.max(0,Math.min(100,(field?.isDungeon?field.simulation.state.hp/field.simulation.state.maxHp*100:s.hp/s.maxHp*100)))+'%';$('#stabar').style.width=Math.max(0,Math.min(100,(field?.active?field.simulation.state.stamina:s.energy/s.maxEnergy*100)))+'%';
 $('#survivor b').textContent=s.name;$('#playerlabel').textContent=s.name+' · Lv.'+s.level;
 const rail=$('#moodlerail');
 if(rail){
  const moodles=computeMoodles(state,cw,cap);
  const notice=$('#wound-notice'),bleed=tiledWorld&&!field?.active?moodles.find(m=>m.id==='bleeding'):null;
  notice.hidden=!bleed;
  if(bleed){
   notice.dataset.part=bleed.sites[0].id;
   const label=bleed.sites.length===1?bleed.sites[0].short:bleed.sites.length+' 处伤口';
   const site=notice.querySelector('.wound-site');
   if(site.textContent!==label)site.textContent=label;
   notice.title=bleed.desc;
  }
  rail.innerHTML=moodles.filter(m=>m!==bleed).map(m=>{
   const sev=m.severity||1;
   const pips=[4,3,2,1].map(k=>`<i class="${k<=sev?'on':''}"></i>`).join('');
   return `<div class="moodle-badge ${m.level}" title="${esc(m.title+'：'+m.desc)}"><span class="m-icon">${m.svg||m.icon}</span><div class="m-info"><b>${esc(m.title)}</b><small>${esc(m.short||m.desc)}</small></div><span class="moodle-pips">${pips}</span></div>`;
  }).join('');
 }
 const ecg=$('#ecg-line');
 if(ecg){
  const pz=ensurePzState(state,LAYOUT.buildings);
  const danger=(pz?.panic||0)>=50||Object.values(pz?.parts||{}).some(pt=>pt.wound!=='none'&&!pt.bandaged);
  ecg.setAttribute('stroke',danger?'#ee6e5e':'#76b888');
  const clk=formatPzClock(pz),w=WEATHER_PRESETS[pz.weather||'clear']||WEATHER_PRESETS.clear;
  const ammoEl=$('#pz-ammo-txt');if(ammoEl)ammoEl.textContent=`射击 ${pz.magAmmo??8}/${pz.ammo??16}`;
  const clockEl=$('#clock');
  if(clockEl){
   clockEl.innerHTML=`<strong>${clk.timeStr}</strong><div>09 / ${14+clk.dayNumber} &nbsp; 封锁第 ${String(clk.dayNumber).padStart(2,'0')} 日</div><div>${w.name} ${w.temp}°C · 体温 ${(pz.bodyTemp||36.8).toFixed(1)}°C</div>`;
  }
  const mini=$('#vitals-mini');
  if(mini){
   const hg=Math.round(p.food??70),th=Math.round(p.water??70),inf=Math.round(p.infection??0),fat=Math.round(pz.fatigue??10);
   mini.innerHTML=[
    ['饱食',hg,hg<25?'#e05848':'#7ec472'],
    ['水分',th,th<25?'#e05848':'#58b4d8'],
    ['感染',inf,inf>30?'#e04848':'#96b454'],
    ['疲劳',fat,fat>70?'#e09248':'#b49ed8'],
   ].map(([lbl,val,col])=>`<div class="vital-mini"><div class="vital-mini-lbl"><span>${lbl}</span><span>${val}%</span></div><div class="vital-mini-bar"><i style="width:${Math.max(0,Math.min(100,val))}%;background:${col}"></i></div></div>`).join('');
  }
  if(pz.tut?.active){
   if(!pz.tut.done[0]&&(p.meters||0)>=2.5)advanceTutorial(1);
   if(!pz.tut.done[1]&&countSearchedContainers(state.containers)>=1)advanceTutorial(2);
  }
  renderCausalHud();
  renderQuestTracker();
 }
}
function fieldSceneChanged({resuming=false}={}){
 for(const pulse of folioPulses.values())pulse.close();
 if(!resuming){ui.queue.current=null;ui.queue.jobs=[];ui.queue.paused=false;ui.selected={bag:new Set(),nearby:new Set()};}
 else if(ui.queue.current?.kind==='move'){ui.queue.jobs.unshift(ui.queue.current);ui.queue.current=null;}
 ui.path=[];ui.scheduleTravel=null;ui.mark=null;ui.keys.clear();
 const containers=rpg.visibleContainers();if(!resuming||!containers.some(c=>c.id===ui.container))ui.container=containers[0]?.id||'supply';closeMenu();hideTooltip();$('#worldlabels').innerHTML='';delete $('#worldlabels').dataset.scene;
 renderer.setModel(field.active?field.model:model);$('#world').dataset.zone=field.zone;
 ui.lastDistrictName='';
 $('#location').classList.remove('dorm-approach');
 if(field.active)$('#location').innerHTML=fieldSite(field)+'<br><span class="muted">'+(field.isDungeon?'V 副本 / P 暂停':'V 远征 / P 暂停')+'</span>';
 else if(tiledWorld)updateTiledDistrict();
 else $('#location').innerHTML=TXT.district+'<br><span class="muted">校园封锁区 · 避难营地</span>';
 $('#views [data-view="full"]').textContent=field.active?'全区':TXT.full;$('#views [data-view="south"]').textContent=field.active?'入场点':TXT.south;
 $('#engine').textContent=renderer.name+' / '+Math.round(renderer.model.triangles/1000)+'k TRI';
 if(field.active)ui.windows.buildings?.classList.add('hidden');if(!resuming)setView(field.active?'follow':'south');
 renderInventories();services?.render();fieldUI?.render();if(ui.windows.map&&!ui.windows.map.classList.contains('hidden'))renderMap();saveSoon();ui.dirty=true;
}
function resetCampus(){
 if(loadFailure||restoreTransition||!authorStillHoldsArchive())return false;
 const next=initialState(),result=rpg.reset(next);if(!result.ok){say(result.message,true);return false;}
 for(const pulse of folioPulses.values())pulse.close();
 state=next;stopActions();ui.container='supply';ui.selected={bag:new Set(),nearby:new Set()};ui.mark=null;
 persist({resetFixtures:true});renderInventories();services.render();scheduleUI.render(true);setView('south');ui.dirty=true;say('已备份并重置校园存档；迁移前角色仍独立保留。');return true;
}
function suspendCampus(){
 if(restoreTransition||!authorStillHoldsArchive())return;
 if(!rpg||rpg.suspendedSave)return;ui.keys.clear();if(ui.queue.current||ui.queue.jobs.length)ui.queue.paused=true;
 rpg.suspend();persist();
}
function handleVisibility(){
 if(restoreTransition||!authorStillHoldsArchive())return;
 if(document.hidden){suspendCampus();return;}
 try{if(rpg?.resume()){lastTick=performance.now();if(rig?.follow){rig.target=[state.player.x,4,state.player.z];rig.update();}if(ready)rpgChanged();persist();if(ui.queue.paused){ui.queue.paused=false;updateQueue();}}}
 catch(error){loadFailure='场景恢复失败，已停止写入：'+error.message;ready=false;if(field)field.suspended=true;say(loadFailure,true);}
}
/* Navigation: bounded A* on the collision grid exported by build_model.py. */
class MinHeap{constructor(){this.a=[]}push(v){const a=this.a;let i=a.length;a.push(v);while(i){const p=(i-1)>>1;if(a[p][0]<=v[0])break;a[i]=a[p];i=p}a[i]=v}pop(){const a=this.a,out=a[0],v=a.pop();if(a.length){let i=0;while(i*2+1<a.length){let j=i*2+1;if(j+1<a.length&&a[j+1][0]<a[j][0])j++;if(a[j][0]>=v[0])break;a[i]=a[j];i=j}a[i]=v}return out}get length(){return this.a.length}}
function cellAt(x,z){return[Math.floor((x-nav.origin[0])/nav.cell),Math.floor((z-nav.origin[1])/nav.cell)]}function isFreeCell(x,y){return x>=0&&y>=0&&x<nav.width&&y<nav.height&&
 (tiledWorld?nav.grid[y*nav.width+x]<2:(x>=1&&y>=1&&x<nav.width-1&&y<nav.height-1&&!nav.grid[y*nav.width+x]))}
function slowAt(x,z){return tiledWorld&&!ui.indoor&&tiledNavClass(nav,x,z)===1?.62:1}
function isFree(x,z){if(tiledWorld)return tiledFootFree(nav,x,z);const s=isSeamlessInteriorWalkable(x,z,LAYOUT.buildings,state?.pz?.doors||[]);if(s==='blocked')return false;if(s==='walkable')return true;return isFreeCell(...cellAt(x,z))}
function nearestFree(x,z){const [gx,gy]=cellAt(x,z);if(isFreeCell(gx,gy))return[gx,gy];for(let r=1;r<=12;r++)for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){if(Math.max(Math.abs(dx),Math.abs(dy))!==r)continue;if(isFreeCell(gx+dx,gy+dy))return[gx+dx,gy+dy]}return null}
function lineClear(a,b,requireFast=false){if(tiledWorld)return tiledLineClear(nav,a,b,requireFast);const d=Math.hypot(b[0]-a[0],b[1]-a[1]),steps=Math.ceil(d/(nav.cell*.35));for(let i=0;i<=steps;i++){const t=steps?i/steps:0;const x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t;if(!isFree(x,z)||requireFast&&tiledWorld&&tiledNavClass(nav,x,z)!==0)return false}return true}
function findPath(x,z,tx,tz){
 const path=findGridPath(x,z,tx,tz);
 return tiledWorld&&path?tiledSubcellRoute(nav,[x,z],path):path;
}
function findGridPath(x,z,tx,tz){const s=nearestFree(x,z),t=nearestFree(tx,tz);if(!s||!t)return null;const world=([a,b])=>[nav.origin[0]+(a+.5)*nav.cell,nav.origin[1]+(b+.5)*nav.cell],goal=isFree(tx,tz)?[tx,tz]:world(t);if(lineClear([x,z],goal,true))return[goal];const W=nav.width,N=W*nav.height,start=s[1]*W+s[0],end=t[1]*W+t[0],cost=new Float32Array(N).fill(Infinity),parent=new Int32Array(N).fill(-1),closed=new Uint8Array(N),heap=new MinHeap();cost[start]=0;heap.push([0,start]);let expanded=0;const dirs=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];while(heap.length&&expanded++<120000){const[,id]=heap.pop();if(closed[id])continue;closed[id]=1;if(id===end){const ids=[];let q=end;while(q!==start&&q>=0){ids.push(world([q%W,Math.floor(q/W)]));q=parent[q]}ids.reverse();ids.push(goal);const smooth=[];let prev=[x,z],i=0;while(i<ids.length){let far=i;while(far+1<ids.length&&lineClear(prev,ids[far+1],true))far++;smooth.push(ids[far]);prev=ids[far];i=far+1}return smooth}const cx=id%W,cy=Math.floor(id/W);for(const[dx,dy]of dirs){const nx=cx+dx,ny=cy+dy;if(!isFreeCell(nx,ny)||(dx&&dy&&(!isFreeCell(cx+dx,cy)||!isFreeCell(cx,cy+dy))))continue;const ni=ny*W+nx,nc=cost[id]+(dx&&dy?1.41421356:1)*(tiledWorld&&nav.grid[ni]===1?1/.62:1);if(nc>=cost[ni])continue;cost[ni]=nc;parent[ni]=id;heap.push([nc+Math.hypot(nx-t[0],ny-t[1]),ni])}}return null}
function pathLength(path){let x=state.player.x,z=state.player.z,s=0;for(const p of path){s+=Math.hypot(p[0]-x,p[1]-z);[x,z]=p}return s}
function moveTo(x,z,name,open,eastLeg){stopActions();enqueue({kind:'move',x,z,name:TXT.move+' / '+(name||TXT.district),open,eastLeg});ui.mark=[x,3.3,z];ui.dirty=true}
function walkGround([x,,z]){
 moveTo(x,z,tiledWorld&&!field?.active&&!ui.indoor?'选定路点':undefined);
}
function fieldInput(){
 let x=0,z=0;for(const[code,angle]of [['KeyW',Math.PI],['KeyS',0],['KeyA',-Math.PI/2],['KeyD',Math.PI/2]])if(ui.keys.has(code)){x+=Math.sin(rig.yaw+angle);z+=Math.cos(rig.yaw+angle);}
 return{x,z,sprint:ui.keys.has('ShiftLeft')};
}
function movePlayer(dt){
 if(field?.active){field.tick(dt,fieldInput());ui.path=field.path();if(rig.follow){rig.target=[state.player.x,4,state.player.z];rig.update();}ui.dirty=true;return true;}
 const p=state.player;let mx=0,mz=0,moved=false,moveDx=0,moveDz=0;
 ui.aiming=!!(ui.rmbDown||ui.keys.has('ControlLeft')||ui.keys.has('ControlRight'));
 if(ui.keys.size){
  if(ui.keys.has('KeyW')){mx-=Math.sin(rig.yaw);mz-=Math.cos(rig.yaw);}
  if(ui.keys.has('KeyS')){mx+=Math.sin(rig.yaw);mz+=Math.cos(rig.yaw);}
  if(ui.keys.has('KeyA')){mx-=Math.cos(rig.yaw);mz+=Math.sin(rig.yaw);}
  if(ui.keys.has('KeyD')){mx+=Math.cos(rig.yaw);mz-=Math.sin(rig.yaw);}
 }
 // The native walking grid still controls terrain; the physical edge of
 // an 08/09 exterior corner can split a tile without closing its footpath.
 const canStep=(ax,az,bx,bz)=>ui.indoor?isFreeIndoor(bx,bz):
   tiledWorld?tiledNavClass(nav,bx,bz)!==2&&tiledShellClear(nav,[ax,az],[bx,bz]):isFree(bx,bz);
 const len=Math.hypot(mx,mz);
 if(len){
  const pz=ensurePzState(state,LAYOUT.buildings);
  if(ui.keys.has('ShiftLeft')&&!ui.aiming&&pz.stance!=='sprint')pz.stance='sprint';
  else if((!ui.keys.has('ShiftLeft')||ui.aiming)&&pz.stance==='sprint')pz.stance='walk';
  const aimSlowdown=ui.aiming?0.74:1.0;
  const stMult=(pz.drivingVehicleId?2.0:(STANCES[pz.stance]?.speedMult||1))*((pz.fatigue||0)>=70?0.78:1)*aimSlowdown;
  const speed=5.6*stMult*slowAt(p.x,p.z),dx=mx/len*speed*dt,dz=mz/len*speed*dt;
  moveDx=dx;moveDz=dz;
  const ox=p.x,oz=p.z;
  if(canStep(p.x,p.z,p.x+dx,p.z))p.x+=dx;
  if(canStep(p.x,p.z,p.x,p.z+dz))p.z+=dz;
  const d=Math.hypot(p.x-ox,p.z-oz);
  p.meters+=d;moved=d>.001;
 }else if(ui.path.length&&!ui.queue.paused){
  let remaining=QUEUED_WALK_MPS*dt*slowAt(p.x,p.z);
  while(ui.path.length&&remaining>0){
   const next=ui.path[0],d=Math.hypot(next[0]-p.x,next[1]-p.z);
   if(d<.06){ui.path.shift();continue;}
   const step=Math.min(d,remaining),nx=p.x+(next[0]-p.x)/d*step,nz=p.z+(next[1]-p.z)/d*step;
   if(!canStep(p.x,p.z,nx,nz)){stopActions('\u8def\u7ebf\u88ab\u963b\u6321');break;}
   moveDx=nx-p.x;moveDz=nz-p.z;
   p.x=nx;p.z=nz;p.meters+=step;remaining-=step;moved=true;
   if(step>=d)ui.path.shift();
  }
 }
 if(ui.aiming&&ui.mouseWorld){
  p.aimX=ui.mouseWorld[0];p.aimZ=ui.mouseWorld[2];
  const targetYaw=Math.atan2(ui.mouseWorld[0]-p.x,ui.mouseWorld[2]-p.z);
  p.yaw=lerpAngle(p.yaw??0,targetYaw,Math.min(1,dt*18));
 }else if(moved&&(Math.abs(moveDx)+Math.abs(moveDz)>1e-5)){
  const targetYaw=Math.atan2(moveDx,moveDz);
  p.yaw=lerpAngle(p.yaw??0,targetYaw,Math.min(1,dt*14));
  if(state.pz?.drivingVehicleId){
   const veh=(state.pz.vehicles||[]).find(v=>v.id===state.pz.drivingVehicleId);
   if(veh)veh.yaw=p.yaw;
  }
 }
 const contact=tickPzCampus(state,rpg,dt,moved,ui.indoor?isFreeIndoor:isFree);
 if(contact&&tiledWorld&&!ui.indoor)westContact={pz:state.pz,left:8};
 else if(westContact&&(westContact.pz!==state.pz||(westContact.left-=dt)<=0))westContact=null;
 updateInspectionInjury(contact);
 syncFolioPulses(contact,dt);
 ui.dirty=true;
 if(moved&&rig.follow){rig.target=[p.x,4,p.z];rig.update();}
 if(moved)saveSoon();
 return moved;
}
function syncViewButtons(mode){
 if(mode!=='full')ui.atlasLens=null;
 for(const button of $$('#views [data-view]')){
  const selected=button.dataset.view===mode;
  button.classList.toggle('active',selected);
  button.setAttribute('aria-pressed',String(selected));
 }
}
function syncLockerPulse(contact=false,dt=0){
 paintLockerWatch?.({pz:!field?.active&&!ui.indoor?state.pz:null,hp:rpg.game.state.hp,contact,dt,dressing:carriedDressing(),paused:dt===0&&isWorldPaused()});
}
function syncFolioPulses(contact=false,dt=0){
 syncLockerPulse(contact,dt);
 for(const [win,pulse] of folioPulses){
  if(win.classList.contains('hidden'))continue;
  const wrapping=ui.queue.current?.actKind==='bandage'||ui.queue.jobs.some(job=>job.actKind==='bandage');
  pulse.paint({wrapping,dressing:carriedDressing(),locked:!!rpg.inventoryReason(),pz:!field?.active&&!ui.indoor?state.pz:null,hp:rpg.game.state.hp,contact,dt,
   paused:dt===0&&isWorldPaused(),remote:win===ui.windows.buildings&&!injuryKey.hidden});
 }
}
function returnFromFolio(){
 if(!ready||restoreTransition||isWorldPaused()||field?.active||ui.indoor)return;
 for(const win of folioPulses.keys())if(!win.classList.contains('hidden'))hideWindow(win);
 setView('follow');$('#world').focus({preventScroll:true});return true;
}
function updateInspectionInjury(contact=false){
 if(!injuryKey)return false;
 const show=inspection.update(rig,state.player,!!(tiledWorld&&!ui.indoor&&!field?.active&&!state.pz?.knockoutPending&&!state.pz?.fallenSurvivor),contact);
 if(injuryKey.hidden===show){
  injuryKey.hidden=!show;
  injuryCall.textContent=show?'幸存者受伤。按 U 回到身边。':'';
 }
 return show;
}
function endInspection(){inspection.end();if(injuryKey&&!injuryKey.hidden){injuryKey.hidden=true;injuryCall.textContent='';}}
function returnFromInjury(){
 if(!ready||restoreTransition||isWorldPaused()||!updateInspectionInjury())return false;
 const book=ui.windows.buildings;
 if(book&&!book.classList.contains('hidden'))hideWindow(book);
 setView('follow');$('#world').focus({preventScroll:true});return true;
}
function frameNorthSheet(){
 const hud=$('#hud'),rail=Number(getComputedStyle(hud).getPropertyValue('--atlas-clearance'));
 const {target,height,gutter}=campusAtlasFrame(tiledWorld.bounds,rig.canvas,rail);
 hud.style.setProperty('--atlas-edge',Math.floor(gutter-8)+'px');
 rig.follow=false;rig.target=target;rig.height=height;rig.setAnglePreset('north');
}
function releaseNorthSheet(){
 if(ui.atlasLens)syncViewButtons('');
}
function setView(mode){
 endInspection();
 if(tiledWorld&&!field?.active&&!ui.indoor){
  const lens=ui.atlasLens??northPatrolLens(rig,ui.northLens);
  ui.northLens=null;
  if(mode==='full'){
   ui.atlasLens=lens??atlasLens(rig,$('#views .active')?.dataset.view);
   frameNorthSheet();
  }else returnFromAtlas(rig,lens,mode,mode==='south'?tiledWorld.start:state.player);
  syncViewButtons(mode);
  ui.dirty=true;return;
 }
 rig.follow=mode==='follow';if(field?.active){const p=mode==='south'?field.simulation._initial.spawn:mode==='full'?{x:0,z:0}:state.player;rig.target=[p.x,4,p.z];rig.height=mode==='full'?(field.isDungeon?220:125):(field.isDungeon?65:86);rig.pitch=.91;}else if(mode==='full'){rig.target=[0,5,0];rig.height=1200;rig.yaw=0;rig.pitch=1.21}else if(mode==='south'){rig.target=[25,5,417];rig.height=295;rig.yaw=.22;rig.pitch=.91}else{rig.target=[state.player.x,4,state.player.z];rig.height=86;rig.pitch=.91}rig.update();syncViewButtons(mode);ui.dirty=true}
function syncCameraAngles(){
 const active=syncCameraBearing(rig,$('#camera-quarter-turn'),$('#camera-bearing'),$('#camera-step'));
 const compass=$('#compass'),angle=compassRotation(rig);
 compass.style.visibility=angle===null?'hidden':'';
 if(angle!==null)compass.style.transform=`rotate(${angle}rad)`;
 for(const button of $$('#camera-angles [data-angle]')){
  const pressed=String(button.dataset.angle===active);
  if(button.getAttribute('aria-pressed')!==pressed)button.setAttribute('aria-pressed',pressed);
 }
}
function setCameraAngle(id){
 if(!ready||restoreTransition)return;
 if(!(id==='quarter-turn'?rig.turnDimetric():rig.setAnglePreset(id)))return;
 if(id!=='north')releaseNorthSheet();
 $('#world-hover')?.classList.add('hidden');
 syncCameraAngles();
 ui.dirty=true;
}
function focusBuilding(b){
 if(tiledWorld){
  frameTiledBuilding(rig,b);inspection.begin(rig.target);updateInspectionInjury();syncViewButtons('');
  $('#status').textContent=buildingName(b)+' / '+(b.playableInterior?'到门口后按 [E] 进入。':'室外巡察 · 查看只移动镜头。');
 }else{
  rig.follow=false;rig.target=[b.x,9,b.z+5];rig.height=Math.max(90,b.w*.85,b.d*1.5);
  rig.yaw=.28;rig.pitch=.76;rig.update();
  $('#status').textContent=buildingName(b)+' / '+b.floors+' '+TXT.floor+' / '+TXT.buildingInfo;
 }
 ui.dirty=true;
}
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
 if(ui.indoor){
  const boxes=[];
  const screenCandidate=(kind,obj,height)=>{const pp=rig.project([obj.x,height,obj.z]),d=Math.hypot(x-pp.x,y-pp.y);if(d<22&&d<screenDistance){screenDistance=d;screenHit={kind,obj};}};
  for(const pr of ui.indoor.props){screenCandidate('indoor_prop',pr,4.5);boxes.push({kind:'indoor_prop',obj:pr,min:[pr.x-1.2,3.2,pr.z-1.2],max:[pr.x+1.2,5.6,pr.z+1.2]});}
  for(const zed of ui.indoor.zombies){if(zed.hp<=0)continue;screenCandidate('zed',zed,4.8);boxes.push({kind:'zed',obj:zed,min:[zed.x-.8,3.2,zed.z-.8],max:[zed.x+.8,5.8,zed.z+.8]});}
  if(screenHit)return screenHit;
  return{kind:'ground',pos:ground};
 }
 const boxes=(field?.active?[]:LAYOUT.buildings).map(b=>({kind:'building',obj:b,min:[b.x-b.w/2,3,b.z-b.d/2],max:[b.x+b.w/2,b.h+5,b.z+b.d/2]}));
 const screenCandidate=(kind,obj,height)=>{const pp=rig.project([obj.x,height,obj.z]),d=Math.hypot(x-pp.x,y-pp.y);if(d<Math.max(12,12*100/rig.height)&&d<screenDistance){screenDistance=d;screenHit={kind,obj};}};
 for(const p of (field?.active?[]:Object.values(SERVICE_POINTS))){screenCandidate('service',p,5);boxes.push({kind:'service',obj:p,min:[p.x-.6,3.3,p.z-.4],max:[p.x+.6,5.7,p.z+.4]});}
 if(!field?.active&&state.pz){
  for(const zed of state.pz.zombies||[]){if(zed.hp<=0)continue;screenCandidate('zed',zed,5);boxes.push({kind:'zed',obj:zed,min:[zed.x-.7,3.2,zed.z-.7],max:[zed.x+.7,5.8,zed.z+.7]});}
  for(const ag of (ui.indoor?[]:state.pz.rivalAgents||[])){screenCandidate('agent',ag,5);boxes.push({kind:'agent',obj:ag,min:[ag.x-.7,3.2,ag.z-.7],max:[ag.x+.7,5.8,ag.z+.7]});}
  for(const zed of state.pz.zombies||[]){if(zed.hp>0||zed.burned)continue;screenCandidate('corpse',zed,3.5);boxes.push({kind:'corpse',obj:zed,min:[zed.x-.9,3.1,zed.z-.9],max:[zed.x+.9,4.2,zed.z+.9]});}
  for(const veh of (ui.indoor?[]:state.pz.vehicles||[])){screenCandidate('vehicle',veh,4.8);boxes.push({kind:'vehicle',obj:veh,min:[veh.x-1.8,3.2,veh.z-1.2],max:[veh.x+1.8,5.8,veh.z+1.2]});}
  for(const cr of (ui.indoor?[]:state.pz.crops||[])){screenCandidate('crop',cr,3.6);boxes.push({kind:'crop',obj:cr,min:[cr.x-1.0,3.2,cr.z-1.0],max:[cr.x+1.0,4.5,cr.z+1.0]});}
  for(const dr of campusDrops()){screenCandidate('airdrop',dr,4.5);boxes.push({kind:'airdrop',obj:dr,min:[dr.x-1.1,3.2,dr.z-1.1],max:[dr.x+1.1,5.6,dr.z+1.1]});}
 }
 for(const pt of (field?.active||ui.indoor?[]:MAP_EDGE_PORTALS)){screenCandidate('portal',pt,4.5);boxes.push({kind:'portal',obj:pt,min:[pt.x-1.8,3.2,pt.z-1.8],max:[pt.x+1.8,5.5,pt.z+1.8]});}
 for(const c of (ui.indoor?[]:rpg.visibleContainers())){screenCandidate('container',c,4);boxes.push({kind:'container',obj:c,min:[c.x-.9,3,c.z-.7],max:[c.x+.9,5.5,c.z+.7]});}
 for(const target of fieldTargets()){const o=target.obj;screenCandidate(target.kind,o,5);boxes.push({...target,min:[o.x-.8,3.25,o.z-.8],max:[o.x+.8,6.3,o.z+.8]});}
 if(screenHit)return screenHit;
 for(const box of boxes){let t0=0,t1=Infinity;for(let k=0;k<3;k++){if(Math.abs(direction[k])<1e-6){if(origin[k]<box.min[k]||origin[k]>box.max[k]){t1=-1;break;}}else{const a=(box.min[k]-origin[k])/direction[k],b=(box.max[k]-origin[k])/direction[k];t0=Math.max(t0,Math.min(a,b));t1=Math.min(t1,Math.max(a,b));}}if(t1>=t0&&t0<bestT){bestT=t0;best=box;}}
 const roof=tiledWorld&&!field?.active&&model.tiledLook.raised;
 if(roof&&mapLayerVisible(roof,rig)){
  const obj=roof.pick(origin,direction,bestT);
  if(obj)return {kind:'building',obj};
 }
 const gallery=tiledWorld&&!field?.active&&model.tiledLook.gallery;
 if(gallery&&tiledNavClass(nav,ground[0],ground[2])===BLOCKED){
  const angled=mapLayerVisible(gallery,rig);
  const face=angled&&gallery.pick(origin,direction,bestT);
  const obj=face||(!best&&gallery.foot(...pixelFromWorld(ground[0],ground[2]),angled));
  if(obj)return {kind:'exhibit',obj};
 }
 return resolveGroundPick(best,ground,tiledWorld&&!field?.active?tiledWorld.bounds:null);
}
function walkToBuildingExterior(b,label){
 // The north exhibition joint is closed. Its registered point is not a
 // step outside: primary click must match its sole right-click action.
 if(tiledWorld&&b.id==='r277-visual-east-exhibition-north-hall-1'){
  const orders=tiledBuildingOrders(nav,b,state.player);
  if(orders.length===1&&orders[0][0]==='focus')return focusBuilding(b);
 }
 const target=tiledWorld?buildingWalkTarget(nav,b,state.player):b.entrance;
 if(target)moveTo(target[0],target[2],label);
}
function performTiledBuildingOrder(b,order,frame=b){
 const actions={
  enter:()=>enterBuildingInterior(b.id,1,b.interiorMode),
  door:()=>walkToDormDoor(b),
  outside:()=>walkToBuildingExterior(b,buildingName(b)+'外围'),
  focus:()=>focusBuilding(frame),
  search:()=>campusScavengeFloor(b.id),
  brace:()=>enqueueActivity('barricade','bar:'+b.id,'钉装防暴木板',()=>campusBarricadeBuilding(b.id)),
  mark:()=>{ui.mark=b.entrance;ui.dirty=true;say('已标记'+buildingName(b)+'门口');}
 };
 actions[order]();
}
function showTiledBuildingMenu(e,b){
 const entries=tiledBuildingOrders(nav,b,state.player).map(([key,name])=>({name,run:()=>performTiledBuildingOrder(b,key)}));
 showMenu(e.clientX,e.clientY,buildingName(b),entries);
}
function inspectExhibit(obj){
 notify(obj.name+' · '+obj.note);
}
function worldMenu(e){
 const hit=pickWorld(e.clientX,e.clientY);
 if(!hit)return;
 if(tiledWorld&&hit.kind==='airdrop'){
  const {id,name,near}=hit.obj;
  showMenu(e.clientX,e.clientY,name,[near
   ?{name:'开启空投补给箱',run:()=>campusLootAirdrop(id)}
   :{name:'走近补给箱',run:()=>approachDrop(id)}]);
  $('#menu').dataset.airdropRef=id;
  return;
 }
 if(hit.kind==='exhibit'){
  showMenu(e.clientX,e.clientY,hit.obj.name,[{name:'查看展具',run:()=>inspectExhibit(hit.obj)}]);
  return;
 }
 if(field?.active&&['enemy','prop','loot','terminal','story','exit'].includes(hit.kind)){fieldWorldMenu(e,hit);return;}if(hit.kind==='service'){const p=hit.obj;showMenu(e.clientX,e.clientY,p.name,[{name:'校园事务',run:()=>openService(p.id)},{name:'靠近并交谈',run:()=>requestService(p.id,game=>game.talk(game.getNpcStatus(p.id).name),'交谈')},{name:TXT.mark,run:()=>{ui.mark=[p.x,3.3,p.z];ui.dirty=true;}}]);}else if(hit.kind==='container'){const c=hit.obj,search=rpg.containerQuote(c.id,'search',{allowApproach:true}),unlock=rpg.containerQuote(c.id,'unlock',{allowApproach:true});showMenu(e.clientX,e.clientY,c.name,[{name:TXT.open,reason:accessible(c)?'':TXT.tooFar,run:()=>{ui.container=c.id;show('bag');show('nearby');renderInventories()}},{name:TXT.approach,run:()=>moveTo(c.x,c.z,c.name,c.id)},{name:accessible(c)?'搜刮物品':'靠近并搜刮',reason:search.ok?'':search.reason,run:()=>requestContainer(c.id,'search')},{name:accessible(c)?TXT.lockpick:'靠近并撬锁',reason:unlock.ok?'':unlock.reason,run:()=>requestContainer(c.id,'unlock')},{name:TXT.inspect,run:()=>infoDialog(c.name,(c.locked?'已上锁':c.searched===false?'尚未搜刮':c.items.length+' 组物品 / '+formatWeight(weight(c.items)))+' / '+TXT.distance+' '+distance(c).toFixed(1)+' m')},{name:TXT.mark,run:()=>{ui.mark=[c.x,3.3,c.z];ui.dirty=true;rpgChanged(rpg.markContainer(c.id));}}])}else if(hit.kind==='zed'){const z=hit.obj;showMenu(e.clientX,e.clientY,z.name+' (HP '+Math.ceil(z.hp)+'/'+z.maxHp+')',[{name:distance(z)<=4.2?'挥舞武器劈砍 [空格]':'冲上去迎击',run:()=>{if(distance(z)<=4.2)campusMeleeSwing();else moveTo(z.x,z.z,z.name);}},{name:'举枪远程射击 [R] (余弹 '+(state.pz?.ammo??16)+')',run:()=>campusFireWeapon()},{name:'大声呼喊引开 [H]',run:()=>campusShoutLure()},{name:'观察感染体特征',run:()=>infoDialog(z.name,'生命体征 '+Math.ceil(z.hp)+'/'+z.maxHp+' · 状态：'+(z.state==='chase'?'正在追咬你！':z.state==='alert'?'循声警觉':'漫无目的游荡')+'。可按 [R] 远程射击或走近按 [空格] 劈砍。')}]);}else if(hit.kind==='corpse'){const z=hit.obj;showMenu(e.clientX,e.clientY,z.name+' (倒地尸骸)',[{name:z.looted?'已翻找过遗物':'搜刮尸骸遗物 (弹药/废料)',run:()=>campusCorpseAction(z.id,'loot')},{name:'火化焚烧尸骸 (消除尸臭与假死)',run:()=>campusCorpseAction(z.id,'burn')}]);}else if(hit.kind==='vehicle'){const v=hit.obj;showMenu(e.clientX,e.clientY,v.name+' (车况 '+Math.round(v.hp)+'% · 油量 '+Math.round(v.fuel)+'%)',[{name:state.pz?.drivingVehicleId===v.id?'熄火下车':'进入驾驶载具 (200%移速/撞击尸群)',run:()=>campusVehicleAction(v.id,'toggle_drive')},{name:'检修引擎与电瓶 (耗2废料)',run:()=>campusVehicleAction(v.id,'repair')},{name:v.siren?'关闭车载警笛':'拉响车载防空警笛 (72m引尸)',run:()=>campusVehicleAction(v.id,'siren')}]);}else if(hit.kind==='crop'){const cr=hit.obj;showMenu(e.clientX,e.clientY,cr.name+' (生长 '+cr.growth+'%)',[{name:cr.growth>=100?'收获成熟作物与草药':'浇水施肥催熟',run:()=>campusTendCrop(cr.id)}]);}else if(hit.kind==='airdrop'){const dr=hit.obj;showMenu(e.clientX,e.clientY,dr.name,[{name:'开启空投补给箱',run:()=>campusLootAirdrop(dr.id)},{name:'前往空投点',run:()=>moveTo(dr.x,dr.z,dr.name)},{name:'查看空投信号',run:()=>infoDialog(dr.name,'军方伞降的高级应急补给箱，内含战地急救包、高能口粮、饮用水与通用电池。')}]);}else if(hit.kind==='agent'){const ag=hit.obj;showMenu(e.clientX,e.clientY,ag.name+' ('+ag.faction+')',[{name:ag.diplomacy==='following'?'保持随行护卫':'招募为随行护卫 (结盟)',run:()=>campusSetAgentDiplomacy(ag.id,'following')},{name:'物资互换 (2废料换2绷带)',run:()=>campusSetAgentDiplomacy(ag.id,'trade')},{name:'无线电询问动向',run:()=>say(ag.name+'：「正在'+ag.intent+'，附近尸群密集，注意隐蔽脚步声！」')},{name:'切换为敌对交火状态',run:()=>campusSetAgentDiplomacy(ag.id,'hostile')},{name:'查看特遣员装备与战绩',run:()=>infoDialog(ag.name+' · '+ag.faction,'主手武装：'+ag.weapon+' · 累计击毙感染体：'+ag.kills+' · 搜刮物资：'+ag.lootCount+' 件。可招募其随行护卫或在安全距离互换物资。')}]);}else if(hit.kind==='portal'){const pt=hit.obj;showMenu(e.clientX,e.clientY,pt.name,[{name:'🚶 走向该地图边界/门廊并交互进入',run:()=>walkToPortalAndEnter(pt.id)},{name:'⚡ 立即穿过边界进入目标场景',run:()=>switchScene(pt.targetScene)}]);}else if(hit.kind==='indoor_prop'){const pr=hit.obj;showMenu(e.clientX,e.clientY,pr.name,[{name:'立即交互 / 使用',run:()=>interactIndoorProp(pr.id)},{name:'走近至设施旁',run:()=>{if(tiledWorld&&isDormStudy(ui.indoor))walkDormInterior(pr);else{ui.path=[[pr.x,pr.z]];ui.dirty=true;}}},{name:'查看设施详情',run:()=>infoDialog(pr.name,pr.desc)}]);}else if(hit.kind==='building'&&tiledWorld){showTiledBuildingMenu(e,hit.obj);}else if(hit.kind==='building'){const b=hit.obj,pz=ensurePzState(state,LAYOUT.buildings),info=pz.barricades[b.id]||{planks:0,maxPlanks:4,scavengedFloors:0};showMenu(e.clientX,e.clientY,buildingName(b)+' (防板 '+info.planks+'/4 · 搜楼 '+info.scavengedFloors+'/'+b.floors+'F)',[{name:'🚪 推门进入 3D 室内场景 (1F-'+b.floors+'F)',run:()=>enterBuildingInterior(b.id,1)},{name:'快速搜刮楼层物资',run:()=>campusScavengeFloor(b.id)},{name:'钉上防暴木板/钢板 (耗2废料)',run:()=>enqueueActivity('barricade','bar:'+b.id,'钉装防暴木板',()=>campusBarricadeBuilding(b.id))},{name:TXT.walk+' / 建筑入口',run:()=>moveTo(b.entrance[0],b.entrance[2],buildingName(b))},{name:TXT.focus+' / 聚焦镜头',run:()=>focusBuilding(b)},{name:TXT.inspect,run:()=>infoDialog(buildingName(b),b.floors+' '+TXT.floor+' · 已钉防暴板 '+info.planks+'/4 层 · 已搜刮 '+info.scavengedFloors+'/'+b.floors+' 层 / '+TXT.buildingInfo)},{name:TXT.mark,run:()=>{ui.mark=b.entrance;ui.dirty=true;say(TXT.mark+' / '+buildingName(b))}}])}else showMenu(e.clientX,e.clientY,TXT.ground,[{name:TXT.move,run:()=>walkGround(hit.pos)},{name:TXT.mark,run:()=>{ui.mark=hit.pos;ui.dirty=true;say(TXT.mark)}}])}
function setupWorld(){
 const c=$('#world');let drag=null,suppress=false;
 ui.cancelWorldPointer=()=>{if(drag&&c.hasPointerCapture(drag.id))c.releasePointerCapture(drag.id);drag=null;suppress=false;};
 c.onpointerdown=e=>{
  if(!ready)return;c.focus();closeMenu();hideTooltip();
  // A contextmenu can arrive before or after pointerup, but belongs to this press only.
  suppress=false;
  ui.mouseWorld=rig.ground(e.clientX,e.clientY);
  if(e.button===2){
   ui.rmbDown=true;ui.rmbDownAt=performance.now();ui.rmbAimUsed=false;ui.aiming=true;
   state.player.aimX=ui.mouseWorld[0];state.player.aimZ=ui.mouseWorld[2];
   state.player.yaw=Math.atan2(ui.mouseWorld[0]-state.player.x,ui.mouseWorld[2]-state.player.z);
   ui.dirty=true;
  }
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,button:e.button,moved:false};
  c.setPointerCapture(e.pointerId);
 };
 c.onpointermove=e=>{
  if(!ready||casualtyModal())return;
  ui.mouseWorld=rig.ground(e.clientX,e.clientY);
  if(ui.rmbDown||ui.keys.has('ControlLeft')||ui.keys.has('ControlRight')){
   ui.aiming=true;
   state.player.aimX=ui.mouseWorld[0];state.player.aimZ=ui.mouseWorld[2];
   state.player.yaw=Math.atan2(ui.mouseWorld[0]-state.player.x,ui.mouseWorld[2]-state.player.z);
   ui.dirty=true;
  }else if(!drag&&!ui.path.length&&!ui.keys.size){
   const lookYaw=Math.atan2(ui.mouseWorld[0]-state.player.x,ui.mouseWorld[2]-state.player.z);
   state.player.yaw=lerpAngle(state.player.yaw??0,lookYaw,0.18);
   const hov=$('#world-hover');if(hov&&performance.now()-(ui.lastHoverAt||0)>90){ui.lastHoverAt=performance.now();const hh=pickWorld(e.clientX,e.clientY);
   delete hov.dataset.airdropRef;
   if(hh&&hh.kind!=='ground'&&hh.obj){
    const drop=tiledWorld&&hh.kind==='airdrop'&&hh.obj;
    if(drop)hov.dataset.airdropRef=drop.id;
    const nm=tiledWorld&&hh.kind==='vehicle'?vehicleCallsign(hh.obj):hh.obj.name||buildingName(hh.obj);const tip=drop?(drop.near?(dropTarget(campusDrops())?.id===drop.id?'[E] 开箱 · 左键开启':'左键开启'):'左键走近补给箱'):hh.kind==='exhibit'?'左键查看展具':hh.kind==='zed'?'按住右键瞄准 + 左键挥砍':hh.kind==='container'?'左键走近 / [E] 搜刮':hh.kind==='portal'?'走近按 [E] 穿过边界':'右键菜单 / 左键交互';hov.innerHTML=`<b>${esc(nm)}</b><span>${tip}</span>`;hov.style.left=(e.clientX+HOVER_GAP)+'px';hov.style.top=(e.clientY+HOVER_GAP)+'px';hov.style.translate='';hov.classList.remove('hidden');}else hov.classList.add('hidden');}
   ui.dirty=true;
  }
  if(!drag)return;
  const dx=e.clientX-drag.lastX,dy=e.clientY-drag.lastY;
  if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>6)drag.moved=true;
  if(drag.moved){
   if(!drag.manualView&&(drag.button===1||drag.button===0&&!ui.aiming)){
    syncViewButtons('');drag.manualView=true;
   }
   if(drag.button===1){rig.yaw-=dx*.006;if(dy)rig.pitch=Math.max(.35,Math.min(Math.PI/2,rig.pitch+dy*.005));rig.follow=false;}
   else if(drag.button===0&&!ui.aiming){
    rig.pan(dx,dy);
    if(tiledWorld&&!field?.active&&!ui.indoor){
     const [x0,z0,x1,z1]=tiledWorld.bounds;
     rig.target[0]=Math.max(x0,Math.min(x1,rig.target[0]));
     rig.target[2]=Math.max(z0,Math.min(z1,rig.target[2]));
    }
   }
   rig.update();ui.dirty=true;
  }
  drag.lastX=e.clientX;drag.lastY=e.clientY;
 };
 c.onpointerup=e=>{
  suppress=!!drag?.moved;
  if(e.button===2){ui.rmbDown=false;const held=performance.now()-(ui.rmbDownAt||0);if(held>180||ui.rmbAimUsed)suppress=true;ui.aiming=false;}
  if(!drag)return;
  if(!drag.moved&&drag.button===0){
   if(ui.aiming&&!field?.active){
    ui.rmbAimUsed=true;
    state.player.yaw=Math.atan2(ui.mouseWorld[0]-state.player.x,ui.mouseWorld[2]-state.player.z);
    campusMeleeSwing();
    drag=null;return;
   }
   const hit=pickWorld(e.clientX,e.clientY);
   if(!hit){drag=null;return;}
   if(field?.active&&hit.kind==='story'){rpgChanged(requestStory(hit.obj.id));}
   else if(field?.active&&['enemy','prop','loot','terminal','exit'].includes(hit.kind)){moveTo(hit.obj.x,hit.obj.z,hit.obj.name||'现场目标');}
   else if(hit.kind==='zed'){
    state.player.yaw=Math.atan2(hit.obj.x-state.player.x,hit.obj.z-state.player.z);
    if(distance(hit.obj)<=4.2)campusMeleeSwing();else moveTo(hit.obj.x,hit.obj.z,hit.obj.name);
   }else if(hit.kind==='service'){openService(hit.obj.id);requestService(hit.obj.id,game=>game.talk(game.getNpcStatus(hit.obj.id).name),'交谈');}
   else if(hit.kind==='container'){const o=hit.obj;if(accessible(o)){ui.container=o.id;show('bag');show('nearby');renderInventories();}else moveTo(o.x,o.z,o.name,o.id);}
   else if(hit.kind==='airdrop'){
    const d=hit.obj;
    if(!tiledWorld||d.near)campusLootAirdrop(d.id);else approachDrop(d.id);
   }
   else if(hit.kind==='portal'){const pt=hit.obj;showMenu(e.clientX,e.clientY,pt.name,[{name:'🚶 走向该地图边界/门廊并交互进入',run:()=>walkToPortalAndEnter(pt.id)},{name:'⚡ 立即穿过边界进入目标场景',run:()=>switchScene(pt.targetScene)}]);}
   else if(hit.kind==='indoor_prop'&&tiledWorld&&isDormStudy(ui.indoor)){
    const reach=hit.obj.kind==='exit'?DORM_STUDY.exitReach:DORM_STUDY.reach;
    if(distance(hit.obj)<=reach)interactIndoorProp(hit.obj.id);else walkDormInterior(hit.obj);
   }
   else if(hit.kind==='indoor_prop'){if(distance(hit.obj)<=3.8)interactIndoorProp(hit.obj.id);else moveTo(hit.obj.x,hit.obj.z,hit.obj.name);}
   else if(hit.kind==='exhibit')inspectExhibit(hit.obj);
   else if(hit.kind==='building')walkToBuildingExterior(hit.obj,buildingName(hit.obj));
   else{
    state.player.yaw=Math.atan2(hit.pos[0]-state.player.x,hit.pos[2]-state.player.z);
    walkGround(hit.pos);
   }
  }
  drag=null;
 };
 c.onpointercancel=()=>{drag=null;suppress=false;ui.rmbDown=false;};
 c.oncontextmenu=e=>{e.preventDefault();if(!suppress&&!drag?.moved)worldMenu(e);suppress=false;};
 c.addEventListener('wheel',e=>{e.preventDefault();releaseNorthSheet();rig.height=Math.max(22,Math.min(1500,rig.height*Math.exp(e.deltaY*.001)));rig.update();ui.dirty=true;},{passive:false});
}
function keyDown(e){
 if(!ready||restoreTransition)return;
 if(watchKey(e,$('#dialog:not(.hidden) #echo-sheet')))return;
 if(tiledWorld&&!$('#start-screen').classList.contains('hidden')){
  watchTitleKeys(e,$('#start-screen'),ui.windows.settings,$('#dialog'),hideWindow);return;
 }
 const report=casualtyModal();
 if(report){
  if(e.code==='Escape'){e.preventDefault();if(!e.repeat)$('#dialogcancel').click();}
  else if(e.code==='KeyC'&&report.dataset.casualty==='rescued'&&!e.ctrlKey&&!e.metaKey&&!e.altKey){
   e.preventDefault();if(!e.repeat)report.querySelector('#dialogok')?.click();
  }
  else if(e.code==='Tab'){e.preventDefault();const buttons=[...report.querySelectorAll('button')];const i=buttons.indexOf(document.activeElement);buttons[(i+(e.shiftKey?-1:1)+buttons.length)%buttons.length].focus();}
  else if(!['Space','Enter','NumpadEnter'].includes(e.code)||e.repeat||!e.target.closest?.('#dialog button'))e.preventDefault();
  return;
 }
 if(e.code==='Escape'){e.preventDefault();const pm=$('#pause-menu');if(pm&&!pm.classList.contains('hidden')){pm.classList.add('hidden');return;}if(!$('#dialog').classList.contains('hidden'))return $('#dialog').classList.add('hidden');if(!$('#menu').classList.contains('hidden'))return closeMenu();const top=Object.values(ui.windows).filter(w=>!w.classList.contains('hidden')).sort((a,b)=>(+b.style.zIndex||0)-(+a.style.zIndex||0))[0];if(top){hideWindow(top);return;}if(ui.queue.current||rpg.game.state.schedule.status==='running'){stopActions(TXT.interrupted);return;}showPauseMenu();return;}
 if(returnKey(e)&&$('#menu').classList.contains('hidden')&&returnFromInjury()){e.preventDefault();return;}
 if(e.target?.closest?.('input,select,textarea')||!$('#dialog').classList.contains('hidden'))return;
 if(tiledWorld&&journalKey(e,ui.windows.log))return;
 const shortcuts={KeyI:'bag',KeyC:'character',KeyK:'craft',KeyM:'map',KeyB:'buildings',KeyJ:'log',KeyO:'settings',KeyT:'services',KeyY:'schedule',KeyV:'expedition'};
 if(shortcuts[e.code]&&!e.repeat){
  e.preventDefault();
  const previous=document.activeElement,map=ui.windows.map;
  if(e.code==='KeyC'&&(ui.windows.character.classList.contains('hidden')||ui.charTab!=='health')&&openWoundChart())return;
  toggle(shortcuts[e.code]);
  if(e.code==='KeyB'&&tiledWorld&&!ui.windows.buildings.classList.contains('hidden')){
   ui.buildingRegisterOpener=previous!==document.body?previous:$('#world');
   ui.windows.buildings.querySelector('[data-ind-exit],[data-register-order]')?.focus();
  }
  if(e.code==='KeyM'&&!map.classList.contains('hidden')){
   const first=map.querySelector('[data-north-order]:enabled')||map.querySelector('[data-north-scope][aria-pressed=true]')||map.querySelector('[data-tactical-point],[data-dorm-walk]');
   if(first){
    ui.tacticalMapOpener=previous!==document.body?previous:$('#world');
    first.focus({preventScroll:true});
   }
  }
  return;
 }
 if((e.code==='Space'||e.code==='Enter')&&e.target?.closest?.('#camera-station button,#toolrail button,#pzactions button,.folio-pulse button,[data-win=bag] button,[data-win=nearby] button,[data-win=nearby] .itemlist,[data-register-order],[data-register-jump],[data-register-return],#register-latest,[data-ind-exit],[data-ind-floor],[data-tactical-point],[data-dorm-walk],[data-north-scope],[data-north-site],[data-north-order],[data-north-return],[data-relay-dispatch],[data-grid-lamp],#dorm-look-up,#wound-notice,#remote-injury-return,#wound-chart button,#quest-tracker button,#queue button')){
  if(e.repeat)e.preventDefault();
  return; // native control activation must never trigger an avatar action
 }
 if(field?.isDungeon&&!e.repeat&&e.code==='Enter'){e.preventDefault();rpgChanged(field.action('start'));return;}
 if(field?.isDungeon&&!e.repeat&&field.simulation.state.phase==='upgrade'&&/^Digit[1-3]$/.test(e.code)){e.preventDefault();const choice=field.simulation.state.upgrades[+e.code.slice(-1)-1];if(choice)rpgChanged(field.action('upgrade',choice.id));return;}
 const fieldKeys={KeyP:'pause',KeyG:'auto',KeyR:'interact',KeyF:'smash',KeyZ:'trap',KeyX:'turret',KeyH:'heal',Space:'dash'};
 if(field?.active&&fieldKeys[e.code]&&!e.repeat){e.preventDefault();rpgChanged(field.action(fieldKeys[e.code],null,fieldInput()));return;}
 if(e.code==='KeyG'&&!e.repeat&&rpg.game.state.schedule.status==='running'){e.preventDefault();rpgChanged(pauseSchedule('快捷键暂停排程，进度保留。'));return;}
 if(['KeyW','KeyA','KeyS','KeyD','ShiftLeft','ControlLeft','ControlRight'].includes(e.code)){e.preventDefault();if(e.repeat&&!ui.keys.has(e.code))return;if(!e.repeat&&!['ShiftLeft','ControlLeft','ControlRight'].includes(e.code))stopActions('\u624b\u52a8\u79fb\u52a8\u4e2d\u65ad\u884c\u52a8');ui.keys.add(e.code);}
 if(!field?.active&&!e.repeat&&e.code==='KeyX'){e.preventDefault();togglePzStance();return;}
 if(!field?.active&&!e.repeat&&e.code==='KeyF'){e.preventDefault();togglePzFlashlight();return;}
 if(!field?.active&&!e.repeat&&e.code==='Space'){
  e.preventDefault();
  const nearDown=(state.pz?.zombies||[]).some(z=>z.hp>0&&(z.knockedDown||0)>0&&Math.hypot(z.x-state.player.x,z.z-state.player.z)<=2.4);
  const nearCloseAim=ui.aiming&&(state.pz?.zombies||[]).some(z=>z.hp>0&&Math.hypot(z.x-state.player.x,z.z-state.player.z)<=2.5);
  if(nearDown||nearCloseAim)campusShoveOrStomp();else campusDodgeRoll();
  return;
 }
 if(!field?.active&&!e.repeat&&(e.code==='KeyQ'||e.code==='KeyH')){e.preventDefault();campusShoutLure();return;}
 if(!field?.active&&!e.repeat&&e.code==='KeyR'){e.preventDefault();campusFireWeapon();return;}
 if(!field?.active&&!e.repeat&&e.code==='KeyE'){e.preventDefault();campusContextInteract();return;}
 if((e.code==='BracketLeft'||e.code==='BracketRight')&&!e.repeat){releaseNorthSheet();rig.yaw+=(e.code==='BracketLeft'?-.18:.18);rig.update();ui.dirty=true;}
 if(/^Digit[1-5]$/.test(e.code)&&!e.repeat)quickUse(['knife','water','food','bandage','medkit'][+e.code.slice(-1)-1]);
}
function dynamicParts(liveDrops=campusDrops()){const p=state.player,parts=[],col=c=>c.map(v=>Math.pow(v/255,2.2)),tpl=getExistingAssetTemplates(),nowMs=performance.now();const box=(x,y,z,w,h,d,c)=>parts.push(makeBox(x,y,z,w,h,d,col(c)));const makeRing=(x,y,z,rIn,rOut,c,segs=28)=>{const pos=[],normal=[],rgb=col(c),color=[];for(let i=0;i<segs;i++){const a0=i/segs*Math.PI*2,a1=(i+1)/segs*Math.PI*2,c0=Math.cos(a0),s0=Math.sin(a0),c1=Math.cos(a1),s1=Math.sin(a1);const p0=[x+c0*rIn,y,z+s0*rIn],p1=[x+c0*rOut,y,z+s0*rOut],p2=[x+c1*rIn,y,z+s1*rIn],p3=[x+c1*rOut,y,z+s1*rOut];for(const v of [p0,p1,p2,p1,p3,p2]){pos.push(...v);normal.push(0,1,0);color.push(...rgb);}}parts.push({pos:new Float32Array(pos),normal:new Float32Array(normal),color:new Float32Array(color)});};const makeFan=(x,y,z,yaw,len,spread,c,segs=10)=>{const pos=[],normal=[],rgb=col(c),color=[];for(let i=0;i<segs;i++){const a0=yaw-spread/2+(i/segs)*spread,a1=yaw-spread/2+((i+1)/segs)*spread;for(const v of [[x,y,z],[x+Math.sin(a0)*len,y,z+Math.cos(a0)*len],[x+Math.sin(a1)*len,y,z+Math.cos(a1)*len]]){pos.push(...v);normal.push(0,1,0);color.push(...rgb);}}parts.push({pos:new Float32Array(pos),normal:new Float32Array(normal),color:new Float32Array(color)});};const pYaw=Number.isFinite(p.yaw)?p.yaw:(ui.indoor?(ui.indoor.roomMode==='bathroom'?2.4:-0.75):rig.yaw+Math.PI);const activeWalls=ui.indoor?(ui.indoor.wallSegments||[]):ui.seamlessScene?(ui.seamlessScene.wallSegments||[]):[];if(renderer){renderer.playerPos=[p.x,3.5,p.z];renderer.facing=[Math.sin(pYaw),Math.cos(pYaw)];renderer.visionActive=true;renderer.walls=activeWalls;}const isMoving=ui.path.length>0||['KeyW','KeyA','KeyS','KeyD'].some(k=>ui.keys.has(k));const pTpl=(ui.swingAnimUntil||0)>nowMs?tpl.survivorSwing:ui.aiming?(isMoving?tpl.survivorAimWalk[Math.floor(nowMs/95)%tpl.survivorAimWalk.length]:tpl.survivorAim):isMoving?tpl.survivorWalk[Math.floor(nowMs/95)%tpl.survivorWalk.length]:tpl.survivor;const survivor=stampTemplate(pTpl,p.x,3.32,p.z,pYaw,1.0);
 survivor.localSurvivor=!!(tiledWorld&&!field?.active&&!ui.indoor&&!ui.seamlessScene&&!state.pz?.fallenSurvivor);
 parts.push(survivor);if(!field?.active&&state.pz){
  for(const d of (ui.indoor?[]:state.pz.doors||[])){
   const dCol=d.open?[118,82,48]:[138,88,46];
   if(d.open){
    box(d.x-0.58,4.45,d.z-0.55,0.12,2.28,1.18,dCol);
   }else{
    box(d.x,4.45,d.z,1.22,2.28,0.14,dCol);
   }
  }
  for(const bd of (state.pz.bloodDecals||[])){
   makeRing(bd.x,3.345,bd.z,0.04,bd.r||0.52,[118,22,20],14);
  }
  const aimedZed=getAimedZombie(state,ui.aiming?6.0:4.2);
  if(aimedZed){
   makeRing(aimedZed.x,3.36,aimedZed.z,0.64,0.84,[66,245,108],28);
  }
  if(ui.aiming&&ui.mouseWorld){
   makeRing(ui.mouseWorld[0],3.36,ui.mouseWorld[2],0.26,0.36,[66,245,108],20);
   box(ui.mouseWorld[0],3.365,ui.mouseWorld[2],0.45,0.03,0.06,[66,245,108]);
   box(ui.mouseWorld[0],3.365,ui.mouseWorld[2],0.06,0.03,0.45,[66,245,108]);
  }
  for(const veh of (ui.indoor?[]:state.pz.vehicles||[])){
   const vTpl=veh.kind==='ambulance'?tpl.furniture.vehicleAmbulance:veh.kind==='patrol'?tpl.furniture.vehiclePatrol:tpl.furniture.vehicleVan;
   parts.push(stampTemplate(vTpl,veh.x,3.32,veh.z,veh.yaw||0,1.0));
  }
  for(const cr of (ui.indoor?[]:state.pz.crops||[])){
   parts.push(stampTemplate(tpl.furniture.cropPlot,cr.x,3.32,cr.z,0,1.0));
  }
  for(let zi=0;zi<(state.pz.zombies||[]).length;zi++){
   const zed=state.pz.zombies[zi];
   if(Math.hypot(zed.x-p.x,zed.z-p.z)>75)continue;
   if(zed.hp<=0){
    if(!zed.burned)parts.push(stampTemplate(tpl.corpse,zed.x,3.32,zed.z,zi*1.7,1.0));
    continue;
   }
   if((zed.knockedDown||0)>0){
    parts.push(stampTemplate(tpl.zombieDowned||tpl.corpse,zed.x,3.32,zed.z,zed.yaw||0,1.0));
    continue;
   }
   const animArr=zed.kind==='brute'?tpl.bruteChase:zed.kind==='runner'?tpl.runnerChase:tpl.walkerChase;
   const zTpl=(zed.moving||zed.state==='chase')?animArr[Math.floor(nowMs/120+zi)%animArr.length]:(zed.kind==='brute'?tpl.brute:zed.kind==='runner'?tpl.runner:tpl.walker);
   const zYaw=Number.isFinite(zed.yaw)?zed.yaw:Math.atan2(p.x-zed.x,p.z-zed.z);
   parts.push(stampTemplate(zTpl,zed.x,3.32,zed.z,zYaw,1.0));
  }
  for(let ai=0;ai<(ui.indoor?[]:state.pz.rivalAgents||[]).length;ai++){
   const ag=state.pz.rivalAgents[ai];
   const agWalk=tpl.npcWalk||tpl.survivorWalk;
   const agTpl=ag.moving?agWalk[Math.floor(nowMs/100+ai)%agWalk.length]:(tpl.npcSurvivor||tpl.survivor);
   parts.push(stampTemplate(agTpl,ag.x,3.32,ag.z,ag.yaw??0.6,1.0));
  }
  for(const b of (ui.indoor?[]:LAYOUT.buildings)){
   const planks=state.pz.barricades?.[b.id]?.planks||0;
   if(planks>0){
    const [bx,bz]=tiledWorld&&b.id===DORM_STUDY.buildingId?worldFromPixel(...DORM_STUDY.oldBoardPx):[b.entrance[0],b.entrance[2]-1.1];
    parts.push(stampTemplate(tpl.barricade,bx,3.32,bz,0,1.0));
   }
  }
  for(const tr of state.pz.traps||[]){
   if(tr.kind==='spike'){
    parts.push(stampTemplate(tpl.furniture.spikeTrap,tr.x,3.32,tr.z,0,1.0));
   }else{
    box(tr.x,3.6,tr.z,0.65,0.45,0.65,[235,168,68]);
   }
  }
  for(const dr of (ui.indoor?[]:liveDrops)){
   parts.push(stampTemplate(tpl.furniture.airdropCrate,dr.x,3.32,dr.z,0,1.0));
  }
  if(state.pz.flashlightOn&&(renderer?.lightness??1)<0.82){
   makeFan(p.x,3.355,p.z,pYaw,12.5,0.62,[210,196,138],14);
  }
  for(const rp of state.pz.noiseRipples||[]){
   const r=Math.max(1.5,rp.maxRadius*Math.min(1,rp.age/1.2));
   makeRing(rp.x,3.36,rp.z,Math.max(0.5,r-0.25),r,[240,168,84],32);
  }
 }
 if(IS_NORTH_WATCH){
  const view=currentNorth();
  if(view&&rig.height<480)northActors(view,parts,makeRing,nowMs);
 }
 if(relayRoute&&!field?.active&&!ui.indoor){
  const tech=relayObservation(state.relayDispatch,relayRoute);
  if(tech&&Math.hypot(tech.x-p.x,tech.z-p.z)<75){
   const walk=tpl.npcWalk||tpl.survivorWalk;
   const companion=stampTemplate(tech.moving?walk[Math.floor(nowMs/150)%walk.length]:(tpl.npcSurvivor||tpl.survivor),tech.x,3.32,tech.z,tech.yaw,1);
   companion.friendlyCover=true;
   parts.push(companion);
   const sx=Math.cos(tech.yaw)*.27,sz=-Math.sin(tech.yaw)*.27;
   box(tech.x+sx,4.04,tech.z+sz,.29,.25,.22,[151,112,65]);
  }
 }
 for(const npc of (field?.active||ui.indoor?[]:Object.values(SERVICE_POINTS))){parts.push(stampTemplate(tpl.npcSurvivor||tpl.survivor,npc.x,3.32,npc.z,0,1.0));}
 for(const c of (ui.indoor?[]:rpg.visibleContainers())){
  if(c.id==='cabinet')continue;
  const crate=stampTemplate(c.id==='medical'?tpl.supplyCase:tpl.crate,c.x,3.32,c.z,0,1.0);
  crate.friendlyCover=c.id==='supply';
  parts.push(crate);
 }
 if(!field?.active&&!ui.indoor){if(tiledWorld&&rig.height<480)for(const point of tiledWorld.tactical){makeRing(point.x,3.344,point.z,.85,1.1,[171,141,94],4);}for(const pt of MAP_EDGE_PORTALS){const c=pt.kind==='edge'?[82,209,184]:[235,178,72];box(pt.x,3.36,pt.z,3.2,0.08,3.2,c);box(pt.x-1.5,4.1,pt.z,0.22,1.5,0.22,c);box(pt.x+1.5,4.1,pt.z,0.22,1.5,0.22,c);}}if(ui.mark){const[x,y,z]=ui.mark;box(x,3.35,z,1.8,.08,.12,[211,208,154]);box(x,3.35,z,.12,.08,1.8,[211,208,154])}for(const v of ui.path.slice(0,20))box(v[0],3.35,v[1],.55,.06,.55,[154,172,130]);if(field?.active)parts.push(...field.parts());return parts}
const vehicleCallsign=v=>v.name+' · 油'+Math.round(v.fuel)+'%';
function updateLabels(liveDrops){
 renderGridSiteLabel();renderFieldNoteSite();renderAidSite();
 const tags=tiledWorld&&!field?.active&&!ui.indoor?[]:null;
 const marker=$('#playerlabel'),sheet=!!(tags&&ui.atlasLens);
 marker.classList.toggle('atlas-pin',sheet);
 if(!tags||sheet)marker.removeAttribute('data-folded');
 if(sheet){
  const pin=rig.project([state.player.x,3.25,state.player.z]);
  marker.style.display='';marker.style.translate='';
  marker.style.left=pin.x+'px';marker.style.top=pin.y+'px';
  $('#worldlabels').style.display='none';
  return;
 }
 if(!tags)marker.style.translate='';
 const placedRects=[];
 const place=(el,p,pri=1)=>{
  const s=rig.project(p);
  if(s.x<68||s.x>innerWidth-24||s.y<86||s.y>innerHeight-42){el.style.display='none';return;}
  if(tags){
   const d=el.dataset,mobile=d.zed||d.agent&&!d.veh;
   if(mobile&&(Math.hypot(p[0]-state.player.x,p[2]-state.player.z)>(d.zed?14:45)||
      !tiledLineClear(tiledWorld.nav,[state.player.x,state.player.z],[p[0],p[2]]))){
     el.style.display='none';return;
   }
   const kind=el===marker?'survivor':d.veh?'vehicle':pri===2&&d.service&&!d.drop?'service':null;
   const active=(kind==='service'||kind==='vehicle')&&
    ((ui.mark?.[0]===p[0]&&ui.mark[2]===p[2])||(d.veh&&d.veh===state.pz.drivingVehicleId));
   const rank=el===marker?5:d.zed?4:d.drop?pri:active?3.5:pri===2?3:d.veh?2:d.agent?1:0;
   el.style.display='';el.style.left=s.x+'px';el.style.top=s.y+'px';
   tags.push({el,x:s.x,y:s.y,rank,kind,active});return;
  }
  let tx=s.x,ty=s.y;const w=Math.max(76,Math.min(176,(el.textContent?.length||6)*11+18)),h=24;
  for(let k=0;k<3;k++){
   const hit=placedRects.some(r=>Math.abs(tx-r.x)<(w+r.w)*0.48&&Math.abs(ty-r.y)<(h+r.h)*0.52);
   if(!hit)break;
   if(pri>=2)ty-=26;else{el.style.display='none';return;}
  }
  placedRects.push({x:tx,y:ty,w,h});
  el.style.left=tx+'px';el.style.top=ty+'px';el.style.display='';
 };
 const holder=$('#worldlabels');if(field?.active){const events=field.stories.events().filter(event=>!event.resolved),key=field.zone+':'+events.map(event=>event.id).join(',');if(holder.dataset.scene!==key){holder.dataset.scene=key;holder.innerHTML=events.map(event=>'<div class="worldlabel" data-story="'+esc(event.id)+'"><img alt="" src="'+ICONS.book+'" width="16" height="16" style="vertical-align:middle"> '+esc(event.name)+'</div>').join('');}holder.style.display=state.options.labels&&rig.height<200?'':'none';for(const el of holder.children){const event=events.find(event=>event.id===el.dataset.story);if(event)place(el,[event.x,5.4,event.z]);}if(rig.height<20){$('#playerlabel').style.display='none';}else{place($('#playerlabel'),[state.player.x,6.35,state.player.z],3);}return;}if(ui.indoor){
  const ind=ui.indoor,tv=ind.props.find(p=>p.id==='valutech-tv');
  const iKey='indoor:'+ind.buildingId+':'+ind.floor+':'+ind.roomMode+':'+(tv?.power!==false?tv?.broadcastText:'off');
  if(holder.dataset.scene!==iKey){
   holder.dataset.scene=iKey;
   holder.innerHTML=(ind.roomMode==='living'&&tv&&tv.power!==false)?`<div class="worldlabel tv-broadcast" data-tv-sub="1">${esc(tv.broadcastText||'Clothes of distinction, at fine prices')}</div>`:'';
  }
  holder.style.display='';
  for(const el of holder.children){
   if(el.dataset.tvSub&&tv)place(el,[tv.x,5.25,tv.z-0.3]);
  }
  $('#playerlabel').style.display='none';return;
 }
 $('#playerlabel').style.display='';
 const pz=ensurePzState(state,LAYOUT.buildings),px0=state.player.x,pz0=state.player.z,liveZeds=pz.zombies.filter(z=>z.hp>0&&(z.state==='chase'||z.state==='alert'||z.hp<z.maxHp||(z.knockedDown||0)>0||Math.hypot(z.x-px0,z.z-pz0)<14)).sort((a,b)=>Math.hypot(a.x-px0,a.z-pz0)-Math.hypot(b.x-px0,b.z-pz0)).slice(0,6),pickup=dropTarget(liveDrops),nearPortals=MAP_EDGE_PORTALS.filter(pt=>Math.hypot(pt.x-px0,pt.z-pz0)<36),nearLms=OUTDOOR_LANDMARKS.filter(lm=>Math.hypot(lm.x-px0,lm.z-pz0)<45),nearBlds=LAYOUT.buildings.filter(b=>rig.height>110||Math.hypot(b.x-px0,b.z-pz0)<55),cKey='campus:'+lastDropScene+':'+liveZeds.map(z=>z.id+':'+z.state+':'+Math.ceil(z.hp)).join(',')+':'+nearPortals.map(x=>x.id).join(',')+':'+(tiledWorld?nearBlds.map(b=>b.id).join(','):nearBlds.length)+':'+(pz.rivalAgents||[]).map(a=>a.id+':'+a.kills+':'+a.diplomacy).join(',');
 if(holder.dataset.scene!==cKey){holder.dataset.scene=cKey;holder.innerHTML=nearBlds.map(b=>`<div class="worldlabel" data-b="${b.id}"${tiledWorld&&b.clusterId&&b.type!=='grandstand'?' data-venue="'+b.clusterId+'"':''}>${buildingName(b)} <span class="muted">${tiledWorld?tiledBuildingBadge(b):b.floors+'F'}</span></div>`).join('')+Object.values(SERVICE_POINTS).filter(sp=>Math.hypot(sp.x-px0,sp.z-pz0)<50).map(p=>`<div class="worldlabel" data-service="${p.id}">${esc(p.npc)}<span> · ${esc(p.service)}</span></div>`).join('')+liveZeds.map(z=>`<div class="worldlabel zedlabel" data-zed="${z.id}">${SVG_HUD_ICONS.zedSkull} ${esc(z.name)} · ${Math.ceil(z.hp)}HP</div>`).join('')+(pz.rivalAgents||[]).filter(a=>Math.hypot(a.x-px0,a.z-pz0)<45).map(a=>`<div class="worldlabel agentlabel" data-agent="${a.id}">${SVG_HUD_ICONS.agentBadge} ${esc(a.name)}</div>`).join('')+liveDrops.map(d=>`<div class="worldlabel" data-service="airdrop" data-drop="${esc(d.id)}">${SVG_HUD_ICONS.airdrop} ${esc(d.name)}${d===pickup?" · [E] 开箱":""}</div>`).join('')+(pz.vehicles||[]).filter(v=>Math.hypot(v.x-px0,v.z-pz0)<50).map(v=>`<div class="worldlabel" data-agent="veh" data-veh="${v.id}">${SVG_HUD_ICONS.vehicle}<span> ${esc(vehicleCallsign(v))}</span></div>`).join('')+nearLms.map(lm=>`<div class="worldlabel" data-service="lm" data-lm="${lm.id}">${esc(lm.name)}</div>`).join('')+nearPortals.map(pt=>`<div class="worldlabel edge-portal" data-pt="${pt.id}">${esc(pt.name)}</div>`).join('');}
 holder.style.display=state.options.labels&&rig.height<600?'':'none';
 if(holder.style.display!=='none')for(const el of holder.children){if(el.dataset.pt){const pt=MAP_EDGE_PORTALS.find(x=>x.id===el.dataset.pt);if(pt)place(el,[pt.x,5.0,pt.z],2);continue;}if(el.dataset.lm){const lm=OUTDOOR_LANDMARKS.find(x=>x.id===el.dataset.lm);if(lm)place(el,[lm.x,8.2,lm.z]);continue;}if(el.dataset.veh){const v=(pz.vehicles||[]).find(x=>x.id===el.dataset.veh);if(v)place(el,[v.x,6.3,v.z]);continue;}if(el.dataset.drop){const dr=liveDrops.find(x=>x.id===el.dataset.drop);if(dr)place(el,[dr.x,7.2,dr.z],dr===pickup?6:2);continue;}const p=SERVICE_POINTS[el.dataset.service];if(p){place(el,[p.x,7.8,p.z],2);continue;}const z=liveZeds.find(x=>x.id===el.dataset.zed);if(z){place(el,[z.x,6.2,z.z],3);continue;}const ag=(pz.rivalAgents||[]).find(x=>x.id===el.dataset.agent);if(ag){place(el,[ag.x,6.4,ag.z]);continue;}const b=LAYOUT.buildings.find(b=>b.id===el.dataset.b);if(b)place(el,[b.x,b.h+7,b.z]);}
 if(rig.height<20){$('#playerlabel').style.display='none';}else{place($('#playerlabel'),[state.player.x,6.35,state.player.z],3);}
 if(tags){
  // Reserve only the five lit glass faces. The actual tag can move up
  // without shifting the survivor, walk target or camera framing.
  const glass=eastLamp&&gridRestored(state)&&rig.anglePreset!=='north'&&distance(eastLamp)<70
   ?lampHeadBounds(p=>rig.project(p),worldFromPixel):null;
  arrangeTiledCallouts(tags,rig,state.player,glass);
 }
}
// Key only the contacts the survivor can see. A pickup or a step past
// cover invalidates the model, tag, K tally and any menu on that frame.
let lastDynamicUpload=0,lastDropScene='';
function syncDropContacts(live){
 const key=JSON.stringify(live.map(({id,x,z,name,near})=>[id,x,z,name,near]));
 if(lastDropScene===key)return false;
 lastDropScene=key;
 const tally=$('[data-drop-count]');
 if(tally)tally.textContent=live.length;
 for(const el of $$('#world-hover[data-airdrop-ref],#menu[data-airdrop-ref]')){
  delete el.dataset.airdropRef;
  el.classList.add('hidden');el.replaceChildren();
 }
 return true;
}
function computeDaylight(mins){
 const diff=getDifficultyMods(state);
 const nf=diff.powerOut?0.12:diff.nightDarkness;
 const h=((mins%1440)+1440)%1440/60;
 if(h>=6.5&&h<=17.5)return 1.0;
 if(h>17.5&&h<20.5)return 1.0-(1.0-nf)*((h-17.5)/3.0);
 if(h>=5.0&&h<6.5)return nf+(1.0-nf)*((h-5.0)/1.5);
 return nf;
}
function isWorldPaused(){
 const sEl=$('#start-screen'),pEl=$('#pause-menu'),dEl=$('#dialog');
 return !!(state.pz?.fallenSurvivor||(sEl&&!sEl.classList.contains('hidden'))||(pEl&&!pEl.classList.contains('hidden'))||(dEl&&!dEl.classList.contains('hidden')));
}
function tick(now){
 try{
  if(loadFailure||restoreTransition){return;}
  if(ui.hitstopUntil&&now<ui.hitstopUntil){lastTick=now;return;}
  const dt=Math.min(.12,(now-lastTick)/1000);lastTick=now;
  if(document.hidden){return;}
  const paused=isWorldPaused();
  if(!paused){
   if(ui.scheduleTravel&&rpg.game.state.schedule.status!=='running')releaseSchedulePath();
   if(stepRelay(state,relayRoute,dt)){
    ui.dirty=true;
    if(state.relayDispatch.tick===relayRoute.total){log('西巡 01：余白已回所，中继巡检回执归档。');persist();}
    else if(state.relayDispatch.tick%20<=2)saveSoon();
   }
   movePlayer(dt);
   if(IS_NORTH_WATCH&&playOwner&&!field.active&&!ui.indoor&&!rpg.suspendedSave&&!state.pz?.knockoutPending){
    const report=stepNorth(state,nav,northSituation(),dt);
    if(report){say(report);persist();}
    else if(state.northWatch.order&&!state.northWatch.receipt)saveSoon();
   }
   if(state.pz?.knockoutPending)handlePlayerKnockout();
   else{queueTick(dt);driveSchedule();
   if(rpg.tick(state,dt)){renderInventories();if(!ui.windows.log.classList.contains('hidden'))renderLog();saveSoon();}
   driveSchedule();services.tick(dt);scheduleUI.tick(dt);fieldUI.tick(dt);
   }
  }
  if(renderer&&state.pz){
   const wMult=state.pz.weather==='storm'?0.72:state.pz.weather==='rain'?0.84:state.pz.weather==='fog'?0.88:1.0;
   const nextLight=Math.min(1.05,computeDaylight(state.pz.clockMinutes??1000)*wMult+(state.pz.flashlightOn?0.16:0));
   if(Math.abs((renderer.lightness??1)-nextLight)>0.01)ui.dirty=true;
   renderer.lightness=nextLight;
  }
  if(!paused&&field.active&&now-lastFieldSave>5000){lastFieldSave=now;saveSoon();}
  if(now-lastStats>220){
   if(paused)syncFolioPulses();
   if(tiledWorld&&ui.lastJournalEntry!==state.logs[0]&&!ui.windows.log.classList.contains('hidden'))renderLog();
   updateHUD();renderHotbar();updateQueue();
   if($('#start-screen')?.classList.contains('hidden'))renderQuestTracker();
   if(field.isDungeon&&ui.charTab==='health'&&!ui.windows.character.classList.contains('hidden'))renderCharacter();
   if(!ui.windows.map.classList.contains('hidden')){
    if(field.active)renderMap();
    else if(tiledWorld&&!ui.indoor)paintRelayMap?.();
    else if(tiledWorld&&isDormStudy(ui.indoor)){const c=ui.windows.map.querySelector('canvas');if(c)drawDormFloorplan(c,ui.indoor,state.player);}
   }
   if(!$('#toast').classList.contains('show'))$('#status').textContent=rpg.activityText(tiledWorld?'滚轮调距 · 右键现场交互':undefined);
   lastStats=now;
  }
  if(ui.dirty&&now-lastPaint>(renderer instanceof SoftwareRenderer?110:renderer?.isSwiftShader?220:16)){
   rig.update();
   const drops=campusDrops();
   if(syncDropContacts(drops)||now-lastDynamicUpload>65){renderer.setDynamic(dynamicParts(drops));lastDynamicUpload=now;}
   renderCampusFrame(drops);syncCameraAngles();lastPaint=now;ui.dirty=false;
  }
 }catch(err){
  console.error('[Ember tick error]',err);
 }finally{
  requestAnimationFrame(tick);
 }
}
async function inflate(b64,format){const a=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));return await new Response(new Blob([a]).stream().pipeThrough(new DecompressionStream(format))).arrayBuffer()}
async function boot(){
 shell();
 if(loadFailure)throw Error(loadFailure);
 const base=import.meta.env?.BASE_URL||'/';
 const canvas=$('#world');
 rig=new CameraRig(canvas);
 if(IS_TILED_CAMPUS){
  $('#loadtext').textContent='展开南区巡察图…';
  const loaded=await loadTiledCampus(base,makeBox,{northWatch:IS_NORTH_WATCH});
  tiledWorld=loaded.world;tiledMapImage=loaded.mapImage;
  model=loaded.model;nav=tiledWorld.nav;
  LAYOUT={...LEGACY_LAYOUT,buildings:tiledWorld.buildings,navigation:{width:nav.width,height:nav.height,cell:nav.cell,origin:nav.origin},tacticalPoints:tiledWorld.tactical};
  MAP_EDGE_PORTALS=[];
  OUTDOOR_LANDMARKS=tiledWorld.tactical.map(p=>({...p,id:String(p.id),desc:'R277 战术点'}));
  wireTiledServices(tiledWorld,SERVICE_POINTS,DEPOT_POSITION,STORAGE_POINTS);
  if(IS_NORTH_WATCH&&!verifyNorthRoad(tiledWorld))throw Error('北楼归灯路线与值守图不符。');
  if(campusRaw===null){
   seedTiledPosition(state,tiledWorld);
   if(IS_NORTH_WATCH)seedNorth(state);
  }
  const [x,z]=worldFromPixel(...EAST_DISTRIBUTION.approachPx),pin=tiledWorld.point(EAST_DISTRIBUTION.pointId);
  if(pin&&EAST_DISTRIBUTION.pinPx.every((v,i)=>pin.pixel[i]===v)&&tiledNavClass(tiledWorld.nav,x,z)===0)
   distributionSite={x,z};
  const lamp=tiledWorld.manifest.authoredObjects.find(o=>o.id===EAST_LAMP.id&&o.layerId===EAST_LAMP.layer&&o.asset?.gid===EAST_LAMP.gid&&o.visible);
  const paver=worldFromPixel(...EAST_LAMP.paverPx),foot=worldFromPixel(...EAST_LAMP.footPx);
  if(distributionSite&&lamp&&EAST_LAMP.footPx.every((v,i)=>lamp.footOpaquePx[i]===v)&&tiledNavClass(nav,...paver)===0&&tiledLineClear(nav,paver,foot))
   eastLamp={x:foot[0],z:foot[1],paver:{x:paver[0],z:paver[1]}};
  const relay=tiledWorld.manifest.authoredObjects.find(o=>o.id===WEST_RELAY_NOTE.objectId&&o.layerId===WEST_RELAY_NOTE.layerId&&o.asset?.gid===WEST_RELAY_NOTE.gid&&o.visible);
  const [rx,rz]=worldFromPixel(...WEST_RELAY_NOTE.approachPx);
  if(relay&&distributionSite&&tiledNavClass(nav,rx,rz)===0){
   const path=findPath(rx,rz,distributionSite.x,distributionSite.z);
   if(path?.length){
    westRelaySite={x:rx,z:rz};
    patrolTrace=[[rx,rz],...path];
   }
  }
  if(westRelaySite)relayRoute=makeRelayRoute(tiledWorld,findPath);
  const westStand=tiledWorld.manifest.authoredObjects.find(o=>o.id===WEST_STAND_AID.standSourceId&&o.layerId===23&&o.asset?.gid===14959&&o.visible);
  const [ax,az]=worldFromPixel(...WEST_STAND_AID.approachPx),mount=worldFromPixel(...WEST_STAND_AID.footPx);
  if(westStand&&tiledNavClass(nav,ax,az)===0&&tiledNavClass(nav,...mount)===2)aidCacheSite={x:ax,z:az};
  if(!state.activeField&&!state.activeDungeon){
   const [x,z]=nearestTiledWalk(nav,state.player.x,state.player.z)??[tiledWorld.start.x,tiledWorld.start.z];
   Object.assign(state.player,{x,z});
   seedTiledActors(ensurePzState(state,LAYOUT.buildings),tiledWorld);
  }
  document.body.classList.add('tiled-campus');
  TXT.district=IS_NORTH_WATCH?'中央广场':tiledWorld.start.name;
  $('#location').innerHTML=patrolStrip(esc(TXT.district));
  $('#views [data-view="south"]').textContent='指挥所';
 }else{
  $('#loadtext').textContent='载入旧版校园模型…';
  model=buildExpandedCampusModel(parseModel(await loadCampusModel(value=>{const progress=$('#loading progress');if(progress){progress.max=1;progress.value=value;}})),makeBox);
  nav={...LAYOUT.navigation,grid:new Uint8Array(await inflate(LAYOUT.navigation.data,'deflate'))};
 }
 rpg=new CampusRpgBridge(state,DEFS);
 if(tiledWorld&&!IS_NORTH_WATCH&&location.search.includes('autostart=1')&&!playOwner){
  if(campusRaw===null){state.rpg=rpg.game.exportSave(Date.now());if(!takePlay(state))return;}
  else if(!takePlay())return;
 }
 if(document.hidden)suspendCampus();
 // Probe only on an expendable canvas; a 2D context cannot replace an existing WebGL context.
 const probe=document.createElement('canvas');let canGL=false;try{canGL=!!probe.getContext('webgl2')}catch{}if(canGL){$('#loadtext').textContent='调校值守终端…';const three=await preferThree();try{renderer=three?new ThreeRenderer(canvas,model,rig):new OfflineRenderer(canvas,model,rig)}catch(e){console.warn('GPU renderer unavailable',e);const fresh=canvas.cloneNode();canvas.replaceWith(fresh);rig.canvas=fresh;renderer=new SoftwareRenderer(fresh,model,rig)}}else renderer=new SoftwareRenderer(canvas,model,rig);
 let arena;
 if(CAMPUS_PLAY||tiledWorld){
  arena=createTiledArena(model,tiledWorld);
 }else{
  const groundMaterial=await loadGroundMaterial(base).catch(error=>{console.warn('[Ember ground material]',error);return null});if(groundMaterial)renderer.setGroundMaterial(groundMaterial);
  const metaResponse=await fetch(base+'assets/campus-meta.json');if(!metaResponse.ok)throw Error('副本投影元数据加载失败（HTTP '+metaResponse.status+'）。');
  arena=createDungeonArena(model,nav,await metaResponse.json());
  const sp=arena.servicePoint,cell=nearestFree(sp.x,sp.z);if(!cell)throw Error('运动场服务点无法映射，未准备或扣票。');
  Object.assign(SERVICE_POINTS.stadium,isFree(sp.x,sp.z)?sp:{x:nav.origin[0]+(cell[0]+.5)*nav.cell,z:nav.origin[1]+(cell[1]+.5)*nav.cell});
 }
 rpg.setLocationsReady();
 if(rpg.game.state.roomId==='stadium'&&rpg.game.state.activity&&distance(SERVICE_POINTS.stadium)>4.5){rpg.toggleActivityPause();rpg.note='运动场服务已映射到包内实际模型；原训练/排程进度保留，请抵达后继续。';}
 renderer.shadows=state.options.shadows;
 dungeonLedger=new CampusDungeonLedger(rpg,{storage:localStorage,writeCampus:writeCampusState,canWrite:()=>playOwner&&ready&&!loadFailure&&!restoreTransition,arena,notify:say,onSettled:()=>field.finishDungeon(),onPhase:phase=>{if(fieldUI&&['ready','upgrade','won','dead'].includes(phase)){fieldUI.tab='dungeon';show('expedition');}}});
 field=new CampusFieldSession(rpg,{sceneChanged:fieldSceneChanged,notify:say,dungeon:dungeonLedger,canAct:()=>playOwner&&ready&&!loadFailure&&!restoreTransition,onStoryOpen:()=>{ui.keys.clear();ui.path=[];ui.queue.current=null;ui.queue.jobs=[];ui.queue.paused=false;if(fieldUI){fieldUI.tab='investigate';show('expedition');}ui.dirty=true;saveSoon();}});
 if(playOwner){const restored=field.restore();if(!restored.ok)throw Error(restored.message);}
 setupWindows();setupWorld();setView(field.active?'follow':'south');$('#world').dataset.zone=field.zone;$('#engine').textContent=renderer.name+(tiledWorld?' / TILED R277':' / '+Math.round(renderer.model.triangles/1000)+'k TRI');const drops=campusDrops();syncDropContacts(drops);renderer.setDynamic(dynamicParts(drops));renderCampusFrame(drops);ready=true;if(playOwner&&!persist())say(loadFailure||TXT.notSaved,true);$('#loading').classList.add('hidden');lastTick=performance.now();ui.dirty=false;requestAnimationFrame(tick);ensurePzState(state,LAYOUT.buildings);
 const _mcpApi=CAMPUS_PLAY?null:createMcpBridge({getState:()=>state,getRpg:()=>rpg,getLayout:()=>LAYOUT,getVisibleDrops:tiledWorld?campusDrops:null,moveTo,toggleStance:togglePzStance,toggleFlashlight:togglePzFlashlight,shout:campusShoutLure,swing:campusMeleeSwing,fireWeapon:campusFireWeapon,interactVehicle:campusVehicleAction,tendCrop:campusTendCrop,handleCorpse:campusCorpseAction,bandage:campusBandagePart,clinicalTreat:campusClinicalTreat,craftRecipe:campusCraftRecipe,triggerEvent:campusTriggerEvent,lootAirdrop:campusLootAirdrop,setAgentDiplomacy:campusSetAgentDiplomacy,barricade:campusBarricadeBuilding,scavengeFloor:campusScavengeFloor,enterBuilding:enterBuildingInterior,exitBuilding:exitBuildingInterior,interactIndoor:interactIndoorProp,switchScene,walkToPortal:walkToPortalAndEnter,switchModelLod,shoveOrStomp:campusShoveOrStomp,campusDodgeRoll,toggleDoor:campusToggleDoor});
 const _emberApi=CAMPUS_PLAY?null:{get pz(){return state.pz;},spawnFloater,showPauseMenu,audio:pzAudio,mcp:_mcpApi,scenes:ALL_SCENES_ATLAS,portals:MAP_EDGE_PORTALS,walkToPortalAndEnter,switchScene,switchModelLod,enterBuildingInterior,exitBuildingInterior,interactIndoorProp,landmarks:OUTDOOR_LANDMARKS,togglePzStance,togglePzFlashlight,campusShoutLure,campusMeleeSwing,campusShoveOrStomp,campusDodgeRoll,campusToggleDoor,campusContextInteract,campusFireWeapon,campusVehicleAction,campusTendCrop,campusCorpseAction,campusBandagePart,campusClinicalTreat,campusCraftRecipe,campusTriggerEvent,campusLootAirdrop,campusSetAgentDiplomacy,campusBarricadeBuilding,campusScavengeFloor,source:tiledWorld?.manifest??SOURCE_MANIFEST,tiledWorld,nav,get state(){return state},ui,model,rig,renderer,layout:LAYOUT,owner,weight,transferError,queueTransfers,stopActions,moveTo,findPath,isFree,show,setView,focusBuilding,renderInventories,refresh:()=>{ui.dirty=true},initialState,rpg,services,scheduleUI,field,fieldUI,dungeonLedger,startSchedule,pauseSchedule,servicePoints:SERVICE_POINTS,reset:resetCampus,project:p=>rig.project(p),get ready(){return ready}};
 if(rpg.note)say(rpg.note);
 if(field.isDungeon&&field.simulation.state.phase!=='playing'){fieldUI.tab='dungeon';show('expedition');}
 if(!CAMPUS_PLAY&&(location.search.includes('debug=1')||state.options?.qaTools)){window.CAMPUS_MCP=_mcpApi;window.EMBER=_emberApi;$$('.qa-only').forEach(x=>x.classList.remove('qa-hidden'));}
 applyUiPrefs();
 if(resumeHandoff){showStartScreen();$('#btn-continue')?.click();}
 else if(IS_NORTH_WATCH||!location.search.includes('autostart=1'))showStartScreen();
 else if(continueCampus()){
  if(state.pz.fallenSurvivor)showFallenReport();
  else{renderTutorialHud();renderQuestTracker();}
 }
 if(playOwner&&!loadFailure)driveSchedule();
 updateQueue();
}
boot().catch(e=>{loadFailure ||= e.message;console.error(e);$('#loadtext').textContent='\u521d\u59cb\u5316\u5931\u8d25: '+e.message;$('#loading progress')?.remove()});
