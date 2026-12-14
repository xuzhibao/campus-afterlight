import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {register} from 'node:module';
import {MudGame} from '../src/mud-engine.js';
import {RESULT_KEY} from '../src/mud-storage.js';
import {prepareTiledWorld,wireTiledServices,worldFromPixel,createTiledArena} from '../src/ember/tiled-campus.js';
import {takeTiledArchive} from '../src/ember/tiled-archive-handoff.js';
import {campusRunTitle} from '../src/ember/campus-recovery.js';
import {patrolFix,enterArchive} from '../src/ember/campus-reconnect.js';
import {recordAction} from '../src/ember/campus-journal.js';
import {watchFront} from '../src/ember/watch-front.js';

// Keep the production field, bridge and dungeon mount. Vite supplies the
// layout import attribute which Node needs here.
const hook="export function load(url,ctx,next){return next(url,url.endsWith('/campus-layout.json')?{...ctx,importAttributes:{type:'json'}}:ctx)}";
register('data:text/javascript,'+encodeURIComponent(hook),import.meta.url);
const {CampusRpgBridge}=await import('../src/ember/rpg-bridge.js');
const {CampusFieldSession}=await import('../src/ember/field-session.js');
const {CampusDungeonLedger}=await import('../src/ember/dungeon-ledger.js');
const {SERVICE_POINTS,DEPOT_POSITION,STORAGE_POINTS}=await import('../src/ember/service-points.js');
const read=k=>JSON.parse(readFileSync(new URL('../public/ember-campus/tiled-r277/'+k+'.json',import.meta.url)));
const map=prepareTiledWorld(read('r277-world'),read('buildings'),read('game-bindings'));
wireTiledServices(map,SERVICE_POINTS,DEPOT_POSITION,STORAGE_POINTS);
const foot=(i,j)=>{const [x,z]=worldFromPixel(i,j);return {x,z};};
const receipt=site=>'电台重连成功：当前位于'+site+'。';
function session(){
 const world={version:3,mapId:map.nav.mapId,player:{...foot(1904,880),health:86,stamina:95,meters:0},
  logs:[],options:{},layouts:{},containers:[],bag:[],pz:{dayNumber:7,clockMinutes:1052.95},rpg:new MudGame().exportSave(Date.now())};
 const bridge=new CampusRpgBridge(world,{});
 const rows=new Map(),storage={getItem:key=>rows.get(key)??null,setItem:(key,v)=>rows.set(key,v),removeItem:key=>rows.delete(key)};
 const log=text=>recordAction(world,text);
 const dungeon=new CampusDungeonLedger(bridge,{storage,arena:createTiledArena({groups:[]},map),notify:log,onPhase(){}});
 const field=new CampusFieldSession(bridge,{dungeon,notify:log,sceneChanged(){}});
 const options={claim:()=>true,holds:()=>true,log,place:()=>patrolFix(map,world.player,false).location};
 const run=campusRunTitle(JSON.stringify(world));
 return {bridge,world,run,field,dungeon,storage,options,enter:changes=>enterArchive(run,field,{...options,...changes})};
}

test('cover names the starting point; only an owned, resumed archive records the actual feet once',()=>{
 const s=session(),{world,run}=s;
 const front=watchFront({site:map.start.name,hasSave:run.active,classes:[],day:9});
 assert.match(front,/首班起点　\/　西侧指挥所/);assert.match(front,/存档 · 第 09 日/);
 assert.equal(world.logs.length,0);
 const old={t:'16:16:53',text:'电台重连成功：当前位于西侧指挥所'};
 world.logs.push(old);
 const before=structuredClone(world);
 assert.equal(s.enter().ok,true);
 assert.deepEqual(world.logs,[{t:'第07日 17:32',text:receipt('东区应急电站'),error:false},old]);
 assert.deepEqual({...world,logs:before.logs},before);
 Object.assign(world.player,foot(1960,1415));world.pz.clockMinutes=1100;
 assert.equal(s.enter({claim:null}).ok,true);
 assert.equal(world.logs.length,2);assert.equal(world.logs[0].t,'第07日 17:32');
});

test('walking feet keep the HUD priorities across both routes, with the camera at the opposite station',()=>{
 const place=(x,y,north=false,east)=>patrolFix(map,{...foot(x,y),target:map.start},north,east).location;
 for(const [x,y,site] of [[1960,1415,'东展廊树径'],[2064,1456,'东展廊西肩'],[1384,3494,'08号宿舍 · 南廊'],[386,2858,'西侧旧中继'],[438,2704,'田径场西看台']])
  assert.equal(place(x,y),site);
 assert.equal(place(2303,1000,false,{here:'lamp'}),'东站检修步道');
 assert.equal(place(2032,944,false,{here:'desk'}),'周衡工坊');
 assert.equal(place(1440,912,true),'中央广场');
 assert.equal(place(1504,720,true),'中央配电枢纽');
 assert.equal(place(1504,566.4,true),'北教学楼 · 南侧');
});

test('fresh, replaced, fallen and disowned sessions never claim a reconnect',()=>{
 for(const mode of ['fresh','replaced','fallen','lost','refused']){
  const s=session();
  if(mode==='fresh')assert.equal(enterArchive(campusRunTitle(null),s.field,{...s.options,claim:null}).ok,true);
  else if(mode==='replaced'){s.run.begin();assert.equal(s.enter({claim:null}).ok,true);}
  else if(mode==='fallen'){s.world.pz.fallenSurvivor={attacker:'失血'};assert.equal(s.enter().ok,true);}
  else if(mode==='lost')assert.equal(s.enter({holds:()=>false}),null);
  else{s.field.restore=()=>assert.fail('no archive grant');assert.equal(s.enter({claim:()=>false}),null);}
  assert.deepEqual(s.world.logs,[],mode);
 }
});

test('a parked title redirects without a report; the receiving page mounts the latest position once',()=>{
 const s=session(),key='ember-campus-r277-v1',stale=JSON.stringify(s.world);
 s.storage.setItem(key,JSON.stringify({...s.world,player:{...s.world.player,...foot(1960,1415)}}));
 const claim=()=>!takeTiledArchive(s.storage,key,stale,{newEpoch:()=>'east-tree'}).reload;
 assert.equal(s.enter({claim}),null);assert.equal(s.world.logs.length,0);
 const latest=s.storage.getItem(key),world=JSON.parse(latest),run=campusRunTitle(latest);
 const field={world,active:false,restore:()=>assert.fail('boot already mounted the received archive')};
 const options={holds:()=>true,place:()=>patrolFix(map,world.player,false).location,log:text=>recordAction(world,text)};
 for(let i=0;i<2;i++)assert.equal(enterArchive(run,field,options).ok,true);
 assert.deepEqual(world.logs.map(x=>x.text),[receipt('东展廊树径')]);
});

test('actual field mounts: manual outskirts and automatic reactor report their paused scenes, not campus',()=>{
 for(const [zone,site] of [['outskirts','校外撤离废墟'],['reactor','地下回声设施']]){
  const s=session(),{world,bridge,field}=s;
  world.activeField={version:1,zone,paused:true};
  const auto=zone==='reactor';
  if(auto){
   bridge.game.state.level=3;bridge.game.state.story.claimed.push('ch2-grid');
   assert.equal(field.restore().ok,true);
  }
  const result=s.enter({claim:auto?null:()=>true,place:()=>assert.fail('field coordinates are local')});
  assert.equal(result.ok,true,result.message);assert.equal(field.zone,zone);
  assert.equal(field.simulation.state.phase,'paused');
  assert.deepEqual(world.logs.map(x=>x.text),[receipt(site)]);
  bridge.suspend();bridge.resume();
  assert.equal(s.enter({claim:null}).ok,true);
  assert.deepEqual(world.logs.map(x=>x.text),[receipt(site)]);
 }
});

test('offline rescue reports the clinic feet after the field is removed',()=>{
 const s=session();
 s.world.activeField={version:1,zone:'outskirts'};
 Object.assign(s.bridge.game.state,{zoneId:'campus',roomId:'clinic'});
 assert.equal(s.enter().ok,true);assert.equal(s.field.active,false);
 assert.equal(s.world.activeField,undefined);
 assert.deepEqual(s.world.logs.map(x=>x.text),[receipt('临时救护站'),'离线远征触发救援，已回到校医院；损耗按原角色账本记录。']);
});

test('the same dungeon marker can reopen a run or return to the rally, without settling or charging again',()=>{
 for(const completed of [false,true]){
  const {bridge,field,world,storage,dungeon,enter}=session(),game=bridge.game;
  game.state.roomId='stadium';
  const {token,ok}=game.prepareDungeon();assert.equal(ok,true);
  const access=game.state.inventory.access;
  world.activeDungeon={version:1,token};world.dungeonRun={version:1,token,arenaVersion:1};
  if(completed)storage.setItem(dungeon.key(RESULT_KEY),JSON.stringify({token,outcome:'retreat',won:false,hp:75,time:10,kills:0}));
  const result=enter();assert.equal(result.ok,true,result.message);
  assert.equal(field.isDungeon,!completed);
  assert.deepEqual(world.logs.map(x=>x.text),[receipt(completed?'田径场集结点':'运动场 · 回声副本')]);
  assert.equal(game.state.inventory.access,access);assert.equal(game.state.pendingDungeon.token,token);
 }
});

test('invalid field markers, stale tokens and failed checkpoints cannot write a successful fix',()=>{
 for(const mode of ['field','token','checkpoint']){
  const s=session();
  if(mode==='field')s.world.activeField={version:2,zone:'outskirts'};
  if(mode==='token')s.world.activeDungeon={version:1,token:'unmatched'};
  if(mode==='checkpoint')s.field.restore=()=>{throw Error('checkpoint');};
  assert.equal(s.enter().ok,false);assert.deepEqual(s.world.logs,[]);
 }
});

test('return from an actual field restores the saved east feet and keeps the original arrival receipt',()=>{
 const s=session(),{field,world}=s;
 assert.equal(s.enter().ok,true);
 const before=structuredClone(world.player);
 assert.equal(field.enter('outskirts').ok,true);
 assert.equal(field.action('retreat').ok,true);
 for(let i=0;field.active&&i<10;i++)field.tick(.1,{});
 assert.equal(field.active,false);
 assert.deepEqual([world.player.x,world.player.z],[before.x,before.z]);
 assert.equal(s.options.place(),'东区应急电站');
 assert.equal(s.enter({claim:null}).ok,true);
 assert.deepEqual(world.logs.filter(l=>l.text.startsWith('电台重连')).map(l=>l.text),[receipt('东区应急电站')]);
});

test('legacy entry keeps its own district and host clock; north entry uses the actor and the shift clock',()=>{
 const old=session();delete old.world.mapId;
 assert.equal(old.enter({claim:null,place:()=>'南生活区'}).ok,true);
 assert.equal(old.world.logs[0].text,receipt('南生活区'));
 assert.match(old.world.logs[0].t,/^\d\d:\d\d:\d\d$/);
 const north=session();Object.assign(north.world.player,foot(1504,720));
 Object.assign(north.world.pz,{dayNumber:8,clockMinutes:0});
 assert.equal(north.enter({place:()=>patrolFix(map,north.world.player,true).location}).ok,true);
 assert.deepEqual(north.world.logs,[{t:'第08日 00:00',text:receipt('中央配电枢纽'),error:false}]);
});
