import test from 'node:test';
import assert from 'node:assert/strict';
import {MudGame} from '../src/mud-engine.js';
import {SurvivalUI} from '../src/rpg-inventory-ui.js';
import {PACK,ensureStorage,performContainer} from '../src/rpg-storage.js';

// Exercise production action timing and commits with only the DOM presentation replaced.
function setup({searched=true}={}){
 const game=new MudGame({now:1000000,seed:31});ensureStorage(game);
 const context={ready:true,zone:'campus',position:{x:2,z:-37},moving:false,inCombat:false};
 if(searched)assert.equal(performContainer(game,'campus-locker','search',context).ok,true);
 const ui=Object.create(SurvivalUI.prototype),progressBar={value:0,removeAttribute(){}};
 const changes=[];Object.assign(ui,{a:{getGame:()=>game,getContext:()=>context,notify(){},changed:r=>changes.push(r),cancelApproach(){}},action:null,status:'就绪',uiTime:0,menu:{close(){}},tip:{hide(){}},progress:{hidden:true,querySelector:s=>s==='progress'?progressBar:{textContent:''}},panes:new Map(),render(){},openInventory(id){this.selectedContainer=id;}});
 const request={from:'campus-locker',to:PACK,entries:[{key:'stack:ration',qty:1}]};
 return {ui,game,context,changes,request};
}

test('transfer commits only after its real duration and emits one persistence callback',()=>{
 const {ui,game,changes,request}=setup(),before=game.state.inventory.ration;
 ui.startTransfer(request);ui.update(.2);assert.equal(game.state.inventory.ration,before);assert.equal(changes.length,0);
 ui.update(.3);assert.equal(game.state.inventory.ration,before+1);assert.equal(changes.length,1);assert.equal(ui.action,null);assert.equal(ui.progress.hidden,true);
 ui.update(2);assert.equal(game.state.inventory.ration,before+1);assert.equal(changes.length,1);
});
test('manual cancellation cannot debit a queued transfer',()=>{
 const {ui,game,request}=setup(),before=structuredClone(game.state);ui.startTransfer(request);ui.update(.1);ui.interrupt('已主动中断。');ui.update(2);assert.deepEqual(game.state,before);assert.equal(ui.status,'已主动中断。');
});
test('combat, range and zone changes interrupt in-flight transfers without loss',()=>{
 for(const change of [c=>c.inCombat=true,c=>c.position={x:20,z:20},c=>c.zone='reactor']){
  const {ui,game,context,request}=setup(),before=structuredClone(game.state);ui.startTransfer(request);ui.update(.1);change(context);ui.update(2);assert.equal(ui.action,null);assert.deepEqual(game.state,before);assert.notEqual(ui.status,'就绪');
 }
});
test('removing a source during transfer cannot duplicate an item',()=>{
 const {ui,game,request}=setup(),before=game.state.inventory.ration;ui.startTransfer(request);game.state.storage.containers[0].items.ration=0;ui.update(2);assert.equal(game.state.inventory.ration,before);assert.equal(ui.action,null);assert.match(ui.status,/数量已经改变/);
});
test('search cancellation preserves hidden loot and a later completed search materializes it once',()=>{
 const {ui,game}=setup({searched:false}),c=game.state.storage.containers[0];ui.startContainer(c.id,'search');ui.update(.5);assert.deepEqual(c.items,{});ui.interrupt();assert.equal(c.searched,false);assert.equal(c.loot.prybar,1);
 ui.startContainer(c.id,'search');ui.update(2);assert.equal(c.searched,true);assert.equal(c.items.prybar,1);assert.deepEqual(c.loot,{});
});
test('disappearing world targets and moving away interrupt before the action executes',()=>{
 for(const disappear of [true,false]){const {ui,context}=setup();let target={x:2,z:-37},executed=0;ui.worldAction({label:'测试场景搜刮',getTarget:()=>target,range:4.5,duration:1.5,check:()=>({ok:true}),execute:()=>{executed++;return {ok:true,message:'完成'};}});ui.update(.5);if(disappear)target=null;else context.position={x:20,z:20};ui.update(2);assert.equal(executed,0);assert.equal(ui.action,null);}
});
test('double-click use failures preserve inventory and expose their real reason',()=>{
 const {ui,game}=setup(),before=game.state.inventory.medkit;ui.useOrEquip({itemId:'medkit'});assert.equal(game.state.inventory.medkit,before);assert.match(ui.status,/状态已满/);
});

test('a stale enemy context cannot inspect a new-region target or a defeated enemy',()=>{
 for(const mode of ['moved','defeated','gone','alive']){const {ui,context}=setup();let seen=0,actions=[],enemy={hp:10};ui.a.getEnemy=()=>enemy;ui.menu.open=(_x,_y,items)=>actions=items;ui.inspectEnemy=()=>seen++;ui.worldMenu({type:'enemy',id:1,name:'测试目标'},10,10);if(mode==='moved')context.zone='reactor';if(mode==='defeated')enemy.hp=0;if(mode==='gone')enemy=null;actions.find(a=>a.label==='检查敌人').action();assert.equal(seen,mode==='alive'?1:0);if(mode!=='alive')assert.match(ui.status,/离开当前区域/);}
});
