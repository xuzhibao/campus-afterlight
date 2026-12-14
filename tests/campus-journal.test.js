import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
import {MudGame,MUD_WELCOME} from '../src/mud-engine.js';
import {abandonDungeonRun} from '../src/rpg-dungeon-session.js';
import {campusLogbook,campusStamp,hasRoleEntry,journalLine,recordAction} from '../src/ember/campus-journal.js';
import {createInitialPzState,formatPzClock,tickPzCampus,advanceNpcQuestScavenge,
 deliverNpcQuestSupply,triggerUtilityOutage,lootAirdropCrate} from '../src/ember/pz-survival.js';

// The game bundles the service point layout through Vite, without the JSON
// assertion that Node needs for this one native module.
const hook="export function load(url,ctx,next){return next(url,url.endsWith('/campus-layout.json')?{...ctx,importAttributes:{type:'json'}}:ctx)}";
register('data:text/javascript,'+encodeURIComponent(hook),import.meta.url);
const {CampusRpgBridge}=await import('../src/ember/rpg-bridge.js');
const {CampusServicesUI}=await import('../src/ember/services-ui.js');
const {parseCampusImport}=await import('../src/ember/import-candidate.js');
const {prepareCampusRestore}=await import('../src/ember/campus-restore-state.js');

function shift(){
 const pz=createInitialPzState();
 pz.clockMinutes=17*60+32.95;pz.zombies=[];pz.rivalAgents=[];
 return {version:3,mapId:'ember-campus-r277',pz,player:{x:24,z:230,health:86,stamina:95,
  yaw:0,meters:0,xp:0,food:67,water:72,infection:0},containers:[],logs:[],layouts:{},options:{},bag:[]};
}
const line=(w,row)=>journalLine(w,row,String);
const now=1_800_000_000_000;
test('a real #07 action keeps its own shift minute through a new clock, J redraws and reload',()=>{
 const w=shift(),box=w.pz.airdrops[0];
 const result=lootAirdropCrate(w,box.id,()=>true);
 assert.equal(result.ok,true);assert.equal(hasRoleEntry(result),false);
 recordAction(w,result.message);
 assert.equal(w.logs[0].t,'第07日 '+formatPzClock(w.pz).timeStr);
 assert.equal(w.logs[0].t,'第07日 17:32');
 const written=structuredClone(w.logs);
 w.pz.clockMinutes=18*60+48;
 for(const world of [w,JSON.parse(JSON.stringify(w))]){
  assert.match(line(world,world.logs[0]),/<time>第07日 17:32<\/time>.*#07/);
  assert.equal(campusStamp(world),'第07日 18:48');
  assert.deepEqual(world.logs,written);
 }
 assert.equal(lootAirdropCrate(w,box.id,()=>true).ok,false);
 assert.equal(w.logs.length,1);
});

test('midnight rollover stamps all five overnight reports at day 08 00:00 and keeps the last 23:59 action',()=>{
 const w=shift();w.pz.clockMinutes=1439.98;
 Object.assign(w.pz.safehouse,{waterReserve:10,generatorFuel:12});
 recordAction(w,'交班');
 const game=new MudGame({logbook:campusLogbook(w),now});
 tickPzCampus(w,{game,refresh(){}},.1,false,()=>true);
 assert.equal(formatPzClock(w.pz).timeStr,'00:00');
 assert.deepEqual(w.logs.map(l=>l.t),[...Array(5).fill('第08日 00:00'),'第07日 23:59']);
 assert.deepEqual(w.logs.slice(0,5).map(l=>l.text.match(/^【(.*?)】/)[1]),
  ['尸群迁徙','安全屋告急','停水事件','停电事件','封锁第 8 日演进']);
 assert.equal(game._time,now);assert.equal(game.state.clock,0);
 assert.equal(game.state.logs[0].t,'第07日 23:59');
 game.log('接班');
 assert.equal(game.state.logs[1].t,'第08日 00:00');
});

test('quest, handover and reputation notices share the correct minute and the 80-row action bound',()=>{
 const w=shift();
 for(let i=0;i<80;i++)recordAction(w,'值班 '+i);
 assert.equal(advanceNpcQuestScavenge(w,3).advanced,true);
 w.pz.clockMinutes=17*60+33;
 assert.equal(deliverNpcQuestSupply(w,()=>({ok:true})).ok,true);
 assert.equal(w.logs.length,80);
 assert.deepEqual(w.logs.slice(0,3).map(v=>v.t),['第07日 17:33','第07日 17:33','第07日 17:32']);
 assert.deepEqual(w.logs.slice(0,3).map(v=>v.text.match(/^【(.*?)】/)[1]),['委托完成','阵营声望','委托推进']);
});

test('one medical receipt in J and the same receipt in T survive suspension and a native campus import',()=>{
 const w=shift();w.pz.clockMinutes=18*60+48;
 w.bag.push({id:'med',type:'medkit',qty:1,dur:100,equipped:false});
 const bridge=new CampusRpgBridge(w,{});
 assert.equal(bridge.game.state.logs[0].t,'第07日 18:48');
 w.pz={...w.pz,clockMinutes:18*60+51.25};
 const result=bridge.consume(w.bag.find(r=>r.type==='medkit'));
 assert.equal(result.ok,true);assert.equal(hasRoleEntry(result),true);
 assert.equal(hasRoleEntry({...result}),false);
 assert.equal(w.logs.length,0);
 const row=bridge.game.state.logs.at(-1),stamp=row.time;
 assert.equal(row.text,result.message);
 assert.equal(row.t,'第07日 18:51');
 assert.equal(bridge.game.state.logs.filter(r=>r.text===result.message).length,1);
 const expected=line(w,row);
 const element={addEventListener(){},querySelector:()=>({scrollTop:0})};
 const radio=new CampusServicesUI(bridge,{element,esc:String,icon:()=>''});
 radio.tab='records';radio.render();
 assert.ok(element.innerHTML.includes(expected));
 assert.doesNotMatch(element.innerHTML,/主城 NPC|通过传送点/);
 bridge.suspend();bridge.resume();bridge.saveInto();
 assert.deepEqual(w.rpg.logs.at(-1),row);
 const parsed=parseCampusImport(JSON.stringify({format:'ember-campus-session',version:1,createdAt:now,state:w}));
 const restored=prepareCampusRestore(parsed,{now:w.rpg.savedAt});
 assert.equal(restored.ok,true,restored.message);
 assert.deepEqual(restored.state.rpg.logs.at(-1),row);
 assert.equal(restored.state.rpg.logs.at(-1).time,stamp);
 assert.equal(restored.state.pz.clockMinutes,w.pz.clockMinutes);
});

test('unrelated saves keep the old clocks; imported host times never acquire a fictional game date',()=>{
 const w=shift(),legacy=shift();delete legacy.mapId;
 const game=new MudGame({logbook:campusLogbook(legacy),now});
 assert.equal(game.state.logs[0].text,MUD_WELCOME);
 assert.equal('t' in game.state.logs[0],false);
 recordAction(legacy,'旧记录');triggerUtilityOutage(legacy,'power');
 assert.equal(typeof legacy.logs[0].at,'number');
 assert.equal('t' in legacy.logs[0],false);
 assert.match(legacy.logs[1].t,/^\d\d:\d\d:\d\d$/);
 const historical=[{t:'16:16:53',text:'开箱'},...legacy.logs,...game.state.logs];
 const before=structuredClone(historical);
 for(const h of historical){
  assert.match(line(w,h),/<time>旧录 \d\d:\d\d:\d\d<\/time>/);
  assert.doesNotMatch(line(w,h),/主城 NPC|通过传送点|undefined|第07日/);
 }
 assert.match(line(legacy,game.state.logs[0]),/主城 NPC/);
 assert.deepEqual(historical,before);
 const adopted=new MudGame({save:game.exportSave(now),logbook:campusLogbook(w),now});
 assert.deepEqual(adopted.state.logs,game.state.logs);
});

test('the separate settlement candidate keeps the role stamp, with no invented elapsed campus time',()=>{
 const w=shift(),game=new MudGame({logbook:campusLogbook(w),now});
 game.state.roomId='stadium';
 const action=game.prepareDungeon();assert.equal(action.ok,true);
 assert.doesNotMatch(action.message,/传送|主城/);
 const rows=new Map(),storage={getItem:k=>rows.get(k)??null,setItem:(k,v)=>rows.set(k,v),removeItem:k=>rows.delete(k)};
 w.pz.clockMinutes=17*60+34;
 const returned=abandonDungeonRun(game,storage,now+1000);
 assert.equal(returned.ok,true);
 assert.equal(returned.game.state.logs.at(-1).t,'第07日 17:34');
 assert.equal(returned.game.state.logs.at(-2).t,'第07日 17:32');
 assert.equal(w.pz.clockMinutes,17*60+34);
});
