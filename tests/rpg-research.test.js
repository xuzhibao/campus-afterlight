import test from 'node:test';
import assert from 'node:assert/strict';
import { MudGame } from '../src/mud-engine.js';
import { GameSimulation } from '../src/simulation.js';
import {transferItems,ensureStorage,PACK} from '../src/rpg-storage.js';
import { PROTOTYPE_SETS } from '../src/rpg-prototypes.js';
import { createSystemMenus } from '../src/rpg-system-menus.js';

const NOW=100000;
function role(){
 const g=new MudGame({now:NOW,seed:31});
 Object.assign(g.state,{roomId:'workshop',level:10,maxHp:154,hp:154,xpNext:238,credits:10000,reputation:90});
 g.state.story.claimed=g.getObjectives().map(o=>o.id);
 Object.assign(g.state.facilities,{workshop:3,grid:3,medical:3,purifier:3});
 Object.assign(g.state.inventory,{scrap:750,circuit:200,core:50,access:5,medkit:2,ration:2});
 g.state.expedition={...g.state.expedition,zone:'reactor',depth:3,mode:'elite'};return g;
}
function pair(g,id){
 const set=PROTOTYPE_SETS.find(s=>s.id===id);
 for(const baseId of set.items){const gear={uid:'gear-test-'+baseId,baseId,quality:'rare',affixes:[],enhance:0,durability:100,maxDurability:100};g.state.gearBag.push(gear);assert.equal(g.equipGear(gear.uid).ok,true);}
}
function kill(g,id,extra={}){return g.rewardWorldKill({zone:'reactor',elite:true,type:'brute',eventId:'research-kill:'+id,...extra});}

test('research requires repaired campus, actual workshop and payment without changing failed actions',()=>{
 const g=new MudGame({now:NOW}),before=structuredClone(g.state);
 assert.equal(g.selectResearch('assault').ok,false);assert.deepEqual(g.state,before);
 const ready=role();ready.state.facilities.workshop=2;assert.equal(ready.selectResearch('assault').ok,false);
 ready.state.facilities.workshop=3;ready.state.inventory.core=0;
 const poor=structuredClone(ready.state);assert.equal(ready.selectResearch('assault').ok,false);assert.deepEqual(ready.state,poor);
 ready.state.inventory.core=2;assert.equal(ready.selectResearch('assault').ok,true);
 assert.equal(ready.state.inventory.core,1);assert.equal(ready.state.credits,9880);
 const paid=structuredClone(ready.state);assert.equal(ready.selectResearch('assault').ok,false);assert.deepEqual(ready.state,paid);
});

test('research counts only real eligible encounters once and preserves banked progress across route changes',()=>{
 const g=role();g.selectResearch('fieldkit');
 kill(g,1,{elite:false});kill(g,2,{zone:'outskirts'});g.state.expedition.depth=2;kill(g,3);
 assert.equal(g.state.research.progress.fieldkit,0);
 g.state.expedition.depth=3;kill(g,4);kill(g,4);kill(g,5,{boss:true});
 assert.equal(g.state.research.progress.fieldkit,4);
 assert.equal(g.selectResearch('relay').ok,true);kill(g,6);
 assert.equal(g.state.research.progress.relay,1);assert.equal(g.state.research.progress.fieldkit,4);
});

test('twenty records produce a paid rare-or-better missing piece and the next delivery completes the pair',()=>{
 const g=role();g.selectResearch('assault');
 // Protect sample delivery from both an aggressive filter and random prototypes earned along the way.
 g.setLootFilter({minQuality:'legendary',action:'salvage'});
 for(let i=0;i<40;i++)kill(g,i);
 const depot=ensureStorage(g).containers.find(c=>c.id==='campus-depot');assert.equal(transferItems(g,{from:PACK,to:depot.id,entries:[{key:'stack:scrap',qty:200}]},{zone:'campus',position:{x:depot.x,z:depot.z}}).ok,true);const before=g.state.inventory.core;
 const first=g.claimResearch('assault');assert.equal(first.ok,true);assert.equal(first.gear.baseId,'pulsespear');
 assert.notEqual(first.gear.quality,'common');assert.ok(g.state.gearBag.some(x=>x.uid===first.gear.uid));
 assert.equal(g.state.research.progress.assault,20);assert.equal(g.state.inventory.core,before-1);
 const second=g.claimResearch('assault');assert.equal(second.gear.baseId,'shockplate');assert.equal(g.state.research.progress.assault,0);
 assert.equal(g.claimResearch('assault').ok,false);
});

test('full bags never consume research records, materials or RNG and existing items are retained',()=>{
 const g=role();g.selectResearch('fieldkit');g.state.research.progress.fieldkit=20;
 g.state.loot.capacity=0;const before=structuredClone(g.state);
 assert.equal(g.claimResearch('fieldkit').ok,false);assert.deepEqual(g.state,before);
});

test('prototype drops are gated behind repair and eligible deep encounters; ordinary early loot remains unchanged',()=>{
 const early=new MudGame({now:NOW,seed:1});early._random=()=>.1;
 assert.equal(PROTOTYPE_SETS.flatMap(s=>s.items).includes(early._rollGear({zone:'reactor',elite:true}).baseId),false);
 const late=role();late.selectResearch('relay');late._random=()=>.1;
 assert.ok(PROTOTYPE_SETS.find(s=>s.id==='relay').items.includes(late._rollGear({zone:'reactor',elite:true}).baseId));
 assert.equal(PROTOTYPE_SETS.flatMap(s=>s.items).includes(late._rollGear({zone:'reactor'}).baseId),false);
});

test('pair effects require both equipped unbroken parts and re-enable after real repair',()=>{
 const g=role();pair(g,'fieldkit');const active=g.getCombatStats();
 const armor=g.state.gearBag.find(x=>x.baseId==='filtercoat');armor.durability=0;
 const broken=g.getCombatStats();assert.ok(active.regen>broken.regen);assert.ok(active.heal>broken.heal);assert.ok(active.contaminationResistance>broken.contaminationResistance);
 assert.equal(g.getResearchStatus().projects.find(p=>p.id==='fieldkit').active,false);
 assert.equal(g.repairGear(armor.uid).ok,true);assert.equal(g.getCombatStats().regen,active.regen);
 for(let i=0;i<50;i++)assert.equal(g.getCombatStats().regen,active.regen);
});

test('melee critical damage, dash window and expiry affect actual hits, without enhancing ranged hits',()=>{
 const g=role();pair(g,'assault');const sim=new GameSimulation();sim.applyCombatStats(g.getCombatStats());sim.start();sim._random=()=>.2;
 const target=()=>({id:900,type:'zombie',hp:1000,maxHp:1000,x:0,z:12});
 let e=target();sim._hitEnemy(e,10,'melee');assert.equal(e.hp,990);
 assert.equal(sim.dash(1,0),true);e=target();sim._hitEnemy(e,10,'melee');assert.equal(e.hp,983.5);
 assert.equal(sim.consumeEvents().find(e=>e.type==='hit'&&e.critical)?.amount,16.5);
 e=target();sim._hitEnemy(e,10,'ranged');assert.equal(e.hp,990);
 sim.state.time=4;e=target();sim._hitEnemy(e,10,'melee');assert.equal(e.hp,990);
});

test('engineering pair changes actual trap and turret crafting costs in supported modes',()=>{
 const g=role();g.state.specialization='engineering';pair(g,'relay');
 const field=new GameSimulation({mode:'field'});field.applyCombatStats(g.getCombatStats());field.start();field.state.resources=10;
 assert.equal(field.placeTrap(),true);assert.equal(field.state.resources,8);
 assert.equal(field.placeTurret(),true);assert.equal(field.state.resources,4);
 const paid=new GameSimulation();paid.applyCombatStats(g.getCombatStats());paid.start();paid.state.resources=10;
 assert.equal(paid.placeTrap(),true);assert.equal(paid.state.resources,8);
 assert.equal(paid.placeTurret(),false);
});

test('equipping the assault pair adjusts abstract patrol fraction without granting a free cycle',()=>{
 const g=role();g.state.roomId='tower';g.startActivity('patrol');g.advance(9);
 const fraction=g.state.activity.progress/g.state.activity.duration,kills=g.state.total.kills;
 pair(g,'assault');assert.ok(g.state.activity.duration<18);assert.ok(Math.abs(g.state.activity.progress/g.state.activity.duration-fraction)<1e-9);
 assert.equal(g.state.total.kills,kills);
 const save=g.exportSave(NOW),next=new MudGame({save,now:NOW});
 assert.equal(next.state.activity.duration,g.state.activity.duration);assert.equal(next.state.activity.progress,g.state.activity.progress);
});

test('offline research and prototype forecasts use the actual engine, remain safe and do not mutate the source role',()=>{
 const g=role();g.selectResearch('assault');pair(g,'assault');g.state.roomId='tower';g.startActivity('patrol');
 const before=structuredClone(g.state),forecast=g.getOfflineForecast();assert.deepEqual(g.state,before);
 const actual=new MudGame({save:g.exportSave(NOW),now:NOW+3600000});
 assert.deepEqual(forecast.gains,actual.getOfflineReport().gains);assert.ok(actual.state.research.progress.assault>0);
 assert.equal(actual.state.total.deaths,0);assert.ok(actual.state.hp>0);
 const next=new MudGame({save:actual.exportSave(NOW+3600000),now:NOW+3600000});assert.equal(next.state.offline,null);assert.deepEqual(next.getOfflineReport().gains.items,actual.getOfflineReport().gains.items);assert.deepEqual(next.state.research,actual.state.research);assert.deepEqual(next.state.inventory,actual.state.inventory);assert.equal(next.state.credits,actual.state.credits);
});

test('dungeon wins add three records exactly once, while failed or pre-repair runs add none',()=>{
 const g=role();g.selectResearch('relay');g.state.roomId='stadium';const p=g.prepareDungeon();
 assert.equal(g.resolveDungeon({token:p.token,won:true,time:300,hp:100,kills:30}).ok,true);
 assert.equal(g.state.research.progress.relay,3);assert.equal(g.getDungeonReport().researchPoints,3);
 g.resolveDungeon({token:p.token,won:true,time:300,hp:100});assert.equal(g.state.research.progress.relay,3);
 g.advance(120);const next=g.prepareDungeon();g.resolveDungeon({token:next.token,won:false,time:20,hp:90});assert.equal(g.state.research.progress.relay,3);
});

test('legacy and current saves preserve gear, banked research, pair effects and report fields',()=>{
 const old=new MudGame({now:NOW});const legacy=old.exportSave(NOW);delete legacy.research;
 const migrated=new MudGame({save:legacy,now:NOW});assert.equal(migrated.state.research.target,null);
 const g=role();pair(g,'fieldkit');g.selectResearch('fieldkit');g.state.research.progress.fieldkit=57;
 const restored=new MudGame({save:g.exportSave(NOW),now:NOW});
 assert.equal(restored.state.research.progress.fieldkit,57);assert.equal(restored.getCombatStats().regen,g.getCombatStats().regen);
 const menus=createSystemMenus({game:restored,getZone:()=> 'campus',esc:v=>String(v??''),button:()=>'',itemArt:()=>'',getSelectedGear:()=>g.state.gearBag[0].uid});
 assert.match(menus.research(),/57 \/ 20/);assert.match(menus.research(),/两件效果已启用/);assert.match(menus.gears(),/巡护者/);
});


test('repeat deliveries increase research and resource sinks and guarantee named quality milestones',()=>{
 const g=role();g.selectResearch('assault');g.setLootFilter({minQuality:'legendary',action:'salvage'});
 g.state.research.progress.assault=100000;
 const qualities=[];
 for(let i=0;i<15;i++){
  const quote=g.getResearchQuote('claim','assault'),before=g.state.research.progress.assault;
  assert.equal(quote.required,i<2?20:40+(i-2)*20);
  assert.equal(quote.cost.core,1+Math.floor(i/5));
  const r=g.claimResearch('assault');assert.equal(r.ok,true);qualities.push(r.gear.quality);
  assert.equal(g.state.research.progress.assault,before-quote.required);const depot=ensureStorage(g).containers.find(c=>c.id==='campus-depot');assert.equal(transferItems(g,{from:PACK,to:depot.id,entries:[{key:'gear:'+r.gear.uid,qty:1}]},{zone:'campus',position:{x:depot.x,z:depot.z}}).ok,true);
 }
 for(const i of [4,9])assert.ok(['epic','legendary'].includes(qualities[i]));
 assert.equal(qualities[14],'legendary');
});

test('gear UI exposes real paid upgrade costs and keeps the reason when resources are insufficient',()=>{
 const g=role();pair(g,'assault');const uid=g.state.equippedGear.armor;
 const menus=createSystemMenus({game:g,getZone:()=> 'campus',esc:v=>String(v??''),button:()=>'',itemArt:()=>'',getSelectedGear:()=>uid});
 assert.match(menus.gears(),/投入 配给 30 · 金属废料 3 · 电子元件 1/);
 assert.match(menus.gears(),/投入 配给 60 · 电子元件 3 · 金属废料 5/);
 assert.doesNotMatch(menus.gears(),/无费用/);
 g.state.credits=0;
 assert.match(menus.gears(),/投入 配给 30 · 金属废料 3 · 电子元件 1；资源不足/);
});
