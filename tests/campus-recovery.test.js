import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {prepareTiledWorld,pixelFromWorld,tiledFootFree} from '../src/ember/tiled-campus.js';
import {MudGame} from '../src/mud-engine.js';
import {LEGACY_RECOVERY_CAMP,resolveCampusKnockout,clearCasualtyOrders,recoverRoleLedger,campusRunTitle} from '../src/ember/campus-recovery.js';
const map=JSON.parse(readFileSync(new URL('../public/ember-campus/tiled-r277/r277-world.json',import.meta.url)));
const world=prepareTiledWorld(map);
function make(){
 return {state:{player:{x:61,z:375,health:0,meters:199.97},bag:[{type:'bandage',qty:4},{type:'scrap',qty:6},{type:'coat',qty:1,equipped:true}],
   pz:{knockoutPending:{attacker:'游荡感染学生'},permanentTrauma:0,parts:{left:{wound:'scratch',hp:30,bandaged:false},right:{wound:'bite',hp:50,bandaged:false}},drivingVehicleId:'van'},
   relayDispatch:{site:'west-relay-255',tick:8},fieldNote:{site:'west-relay-255',state:'recorded'},aidCache:{state:'issued'}},core:{hp:0,maxHp:100}};
}
const rescue=(s,camp=world.start,permaDeath=false)=>resolveCampusKnockout(s.state,s.core,{camp,permaDeath,now:20});
test('R277 recovery uses original walkable command post, preserving receipts and travelled distance',()=>{
 const s=make(),before=structuredClone(s.state),o=rescue(s);
 assert.equal(o.terminal,false);assert.equal(o.attacker,'游荡感染学生');assert.equal(world.start.id,351);
 assert.deepEqual(pixelFromWorld(s.state.player.x,s.state.player.z).map(Math.round),[336,2896]);
 assert.equal(tiledFootFree(world.nav,s.state.player.x,s.state.player.z),true);
 assert.equal(s.state.player.meters,199.97);assert.equal(s.state.pz.drivingVehicleId,null);
 for(const k of ['relayDispatch','fieldNote','aidCache'])assert.deepEqual(s.state[k],before[k]);
});
test('the camp treats one wound, retains equipped gear, pays exactly one usual loss and never replays it on reload',()=>{
 const s=make(),o=rescue(s);
 assert.deepEqual(s.core,{hp:31,maxHp:90,campusCasualty:{loss:10,fallen:false}});assert.equal(s.state.pz.invulnUntil,23);
 assert.deepEqual(o.lost,[{type:'scrap',qty:2},{type:'bandage',qty:1}]);
 assert.deepEqual(s.state.bag.map(v=>v.qty),[3,4,1]);assert.equal(s.state.pz.parts.left.bandaged,true);assert.equal(s.state.pz.parts.right.bandaged,false);
 assert.equal(s.state.pz.permanentTrauma,1);assert.equal(s.state.pz.knockoutPending,null);
 const loaded=JSON.parse(JSON.stringify(s));assert.equal(rescue(loaded),null);assert.deepEqual(loaded,s);
});
test('legacy stays at its original (61,375) camp',()=>{const s=make();s.state.player.x=6;rescue(s,LEGACY_RECOVERY_CAMP);assert.deepEqual([s.state.player.x,s.state.player.z],[61,375]);});
test('third trauma and hardcore close the survivor record at the fall, without rescue or a repeated loss',()=>{
 for(const n of [2,0]){
  const s=make();s.state.pz.permanentTrauma=n;const before=structuredClone(s);const o=rescue(s,world.start,n===0);
  assert.equal(o.terminal,true);assert.equal(s.state.pz.permanentTrauma,n+1);
  assert.deepEqual(s.state.player,before.state.player);assert.equal(s.core.hp,before.core.hp);assert.equal(s.core.maxHp,before.core.maxHp);assert.equal(s.core.campusCasualty.fallen,true);assert.deepEqual(s.state.bag,before.state.bag);
  assert.deepEqual(s.state.pz.fallenSurvivor,{attacker:'游荡感染学生'});
  const loaded=JSON.parse(JSON.stringify(s));assert.equal(rescue(loaded),null);assert.deepEqual(loaded,s);
 }
});
test('injury cancels current and queued hero actions, pointer, aim and route but no companion orders or settlements',()=>{
 const ui={queue:{current:{kind:'move'},jobs:[{kind:'transfer'},{kind:'use'}],paused:true},path:[[1,2]],scheduleTravel:{ticket:8},mark:[8,3,2],keys:new Set(['KeyW','ControlLeft']),rmbDown:true,rmbAimUsed:true,aiming:true,mouseWorld:[1,2,3],companion:{tick:13}};
 clearCasualtyOrders(ui);
 assert.deepEqual(ui.queue,{current:null,jobs:[],paused:false});assert.deepEqual(ui.path,[]);assert.equal(ui.keys.size,0);
 for(const v of ['mark','scheduleTravel','mouseWorld'])assert.equal(ui[v],null);
 for(const v of ['rmbDown','aiming','rmbAimUsed'])assert.equal(ui[v],false);assert.deepEqual(ui.companion,{tick:13});
});

test('the actual RPG loader, suspension copy and export preserve paid trauma, later levels and terminal zero',()=>{
 const s=make(),g=new MudGame({now:1000});g.state.hp=0;
 resolveCampusKnockout(s.state,g.state,{camp:world.start,permaDeath:false,now:0});
 const load=g=>new MudGame({save:g.exportSave(1000),now:1000});
 let restored=load(g);assert.deepEqual([restored.state.hp,restored.state.maxHp],[31,90]);
 restored.state.xp=restored.state.xpNext-1;restored._xp(1);assert.equal(restored.state.level,2);
 restored=load(restored);assert.equal(restored.state.maxHp,96);
 s.state.pz.knockoutPending={attacker:'失血过多'};restored.state.hp=0;
 resolveCampusKnockout(s.state,restored.state,{camp:world.start,permaDeath:false,now:1});
 restored=load(restored);assert.deepEqual([restored.state.hp,restored.state.maxHp],[30,86]);
 s.state.pz.knockoutPending={attacker:'失血过多'};restored.state.hp=0;
 resolveCampusKnockout(s.state,restored.state,{camp:world.start,permaDeath:false,now:2});
 restored=load(restored);assert.deepEqual([restored.state.hp,restored.state.maxHp],[0,86]);assert.equal(restored.state.campusCasualty.fallen,true);
});
test('older injured campus records transfer their own saved limit; ordinary roles cannot import an arbitrary maxHp',()=>{
 const base=new MudGame({now:1000}).exportSave(1000),old={...base,hp:31,maxHp:90};
 const intact=recoverRoleLedger(old,{permanentTrauma:0});assert.equal(intact,old);assert.equal(new MudGame({save:intact,now:1000}).state.maxHp,100);
 const migrated=recoverRoleLedger(old,{permanentTrauma:1});assert.notEqual(migrated,old);
 const loaded=new MudGame({save:migrated,now:1000});assert.deepEqual([loaded.state.hp,loaded.state.maxHp],[31,90]);
 assert.equal(recoverRoleLedger(migrated,{permanentTrauma:1}),migrated);
});

test('title offers no Continue on first boot, resumes an actual new run in this page and reopens a saved fallen run',()=>{
 const first=campusRunTitle(null);assert.equal(first.active,false);
 first.begin();assert.equal(first.active,true);
 const s=make();s.state.pz.permanentTrauma=2;const result=rescue(s);
 assert.equal(result.terminal,true);assert.equal(first.active,true);
 const reopened=campusRunTitle(JSON.stringify(s));assert.equal(reopened.active,true);
 assert.equal(campusRunTitle(null).active,false);
});
