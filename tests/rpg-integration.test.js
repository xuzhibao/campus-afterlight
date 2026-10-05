import test from 'node:test';
import assert from 'node:assert/strict';
import {MudGame} from '../src/mud-engine.js';
import {GameSimulation} from '../src/simulation.js';
import {encodePortableSave,decodePortableSave} from '../src/rpg-save.js';
import {createSystemMenus} from '../src/rpg-system-menus.js';

test('field reward replay across a portable save does not award a second boss kill',()=>{
 const game=new MudGame({now:10000,seed:29});
 const event={zone:'outskirts',type:'brute',eventId:'session-test:12',elite:true,boss:true};
 assert.equal(game.rewardWorldKill(event).ok,true);
 const credits=game.state.credits,kills=game.state.total.kills,gear=game.state.gearBag.length;
 const restored=new MudGame({save:decodePortableSave(encodePortableSave(game.exportSave(10000))),now:10000});
 assert.equal(restored.rewardWorldKill(event).duplicate,true);
 assert.equal(restored.state.credits,credits);assert.equal(restored.state.total.kills,kills);assert.equal(restored.state.gearBag.length,gear);
});

test('equipped loot and an engineering specialization change actual field combat stats without stacking',()=>{
 const game=new MudGame({now:10000,seed:83});
 game.rewardWorldKill({zone:'reactor',boss:true,elite:true,eventId:'equip-test:1'});
 const gear=game.state.gearBag[0];assert.ok(gear);assert.equal(game.equipGear(gear.uid).ok,true);
 game.state.specialization='engineering';
 const sim=new GameSimulation({mode:'field',seed:31});sim.start();
 sim.applyCombatStats(game.getCombatStats());const damage=sim.stats.damage,turret=sim.stats.turretDamage;
 for(let i=0;i<100;i++)sim.applyCombatStats(game.getCombatStats());
 assert.equal(sim.stats.damage,damage);assert.equal(sim.stats.turretDamage,turret);assert.equal(sim.stats.focus,'engineering');assert.equal(sim.damageReduction,game.getCombatStats().damageReduction);
});

test('all system popups render for both a fresh role and a restored role',()=>{
 const game=new MudGame({now:10000});
 const render=createSystemMenus({game,getZone:()=> 'campus',esc:v=>String(v??''),button:(a,id,text)=>`<button>${text}</button>`,itemArt:()=>'',getSelectedGear:()=>null});
 for(const panel of ['goals','contracts','facilities','specializations','gears','plan','dispatch','collection','offline','saves'])assert.equal(typeof render[panel](),'string',panel);
 assert.match(render.goals(),/建立补给线/);assert.match(render.plan(),/撤退线/);
 game.rewardWorldKill({boss:true,eventId:'popup-test:1'});
 assert.match(render.gears(),/独立品质/);assert.match(render.preview('outskirts'),/离线效率/);
});

test('map objective reward is unique across safe field restoration',()=>{
 const game=new MudGame({now:10000});
 const sim=new GameSimulation({mode:'field',zoneId:'outskirts',seed:17,mechanics:{terminals:[{id:'outskirts-relay',x:0,z:12,cost:2}]}});sim.start();
 const event={id:'outskirts-relay',zone:'outskirts',eventId:sim.sessionId+':8',rewardKey:'outskirts:outskirts-relay'};
 assert.equal(game.recordObjective(event).ok,true);const count=game.state.total.objectives;
 const snapshot=JSON.parse(JSON.stringify(sim.exportSnapshot()));
 const restored=new GameSimulation({mode:'field',zoneId:'outskirts',seed:2});assert.equal(restored.restoreSnapshot(snapshot,{safeResume:true}),true);
 assert.equal(restored.sessionId,sim.sessionId);assert.equal(game.recordObjective({...event,eventId:restored.sessionId+':9'}).duplicate,true);assert.equal(game.state.total.objectives,count);
});

test('chapter decisions unlock through real chapter gates and retain exactly one effect after save migration',()=>{
 const game=new MudGame({now:10000});game.state.credits=2000;game.state.inventory.scrap=200;game.state.inventory.circuit=100;
 assert.equal(game.resolveStoryChoice('supply-first').ok,false);
 game.state.story.claimed=game.getObjectives().filter(o=>o.chapter===1).map(o=>o.id);
 assert.equal(game.getStoryChoices()[0].unlocked,true);assert.equal(game.getStoryChoices()[1].unlocked,false);
 assert.equal(game.resolveStoryChoice('supply-first').ok,true);assert.equal(game.getStoryEffects().offlineEfficiency,.05);
 const credits=game.state.credits;assert.equal(game.resolveStoryChoice('supply-first').ok,false);assert.equal(game.state.credits,credits);
 assert.equal(game.resolveStoryChoice('silent-recovery').ok,true);assert.equal(game.getStoryEffects().offlineEfficiency,0);assert.equal(game.getStoryEffects().noiseMultiplier,.85);
 const restored=new MudGame({save:game.exportSave(10000),now:10000});assert.equal(restored.getStoryChoices()[0].selected,'silent-recovery');assert.equal(restored.getCombatStats().noiseMultiplier,.85);
 for(let chapter=2;chapter<=4;chapter++){restored.state.story.claimed.push(...restored.getObjectives().filter(o=>o.chapter===chapter).map(o=>o.id));assert.equal(restored.getStoryChoices()[chapter-1].unlocked,true);}
});

test('story damage modifiers replace a previous chapter choice instead of accumulating on each click',()=>{
 const game=new MudGame({now:10000});game.state.credits=3000;game.state.inventory.scrap=300;game.state.inventory.circuit=300;
 game.state.story.claimed=game.getObjectives().filter(o=>o.chapter<=2).map(o=>o.id);
 const base=game.getCombatStats().damage;assert.equal(game.resolveStoryChoice('frontline-grid').ok,true);assert.equal(game.getCombatStats().damage,base*1.08);
 assert.equal(game.resolveStoryChoice('island-grid').ok,true);assert.equal(game.getCombatStats().damage,base*.95);
});
