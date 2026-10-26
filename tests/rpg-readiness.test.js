import {GameSimulation} from '../src/simulation.js';
import {createExpansionMap} from '../src/expansion-maps.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {MudGame} from '../src/mud-engine.js';
import {EXPEDITION_MODES} from '../src/rpg-systems.js';
const NOW=1000000;
function role(mode='patrol'){
 const g=new MudGame({now:NOW,seed:31});Object.assign(g.state,{roomId:'gate',level:10,maxHp:200,hp:200,credits:1000,reputation:90});g.state.story.claimed=g.getObjectives().map(o=>o.id);Object.assign(g.state.facilities,{workshop:3,grid:3,medical:3,purifier:3});Object.assign(g.state.inventory,{scrap:300,circuit:60,medkit:20,ration:30,repairkit:2});g.state.community.settled=['machinists'];g.state.expedition={...g.state.expedition,zone:'reactor',depth:3,mode,autoSupply:true};
 for(const [i,baseId] of ['pulsespear','shockplate'].entries()){const gear={uid:'gear-ready-'+i,baseId,quality:'rare',affixes:[],enhance:0,durability:20,maxDurability:100};g.state.gearBag.push(gear);g.equipGear(gear.uid);}return g;
}

test('high-pressure offline combat blocks natural recovery until its declared delay, while safer modes retain six seconds',()=>{
 for(const m of EXPEDITION_MODES){const g=role(m.id);g.state.hp=20;g.state.risk.lastCombatAt=NOW;g.startActivity('patrol');const regen=g.getCombatStats().regen;
  g.advance(m.offlineRecoveryDelay,{offline:true});assert.equal(g.state.hp,20,m.id);g.advance(1,{offline:true});assert.ok(Math.abs(g.state.hp-(20+regen))<1e-8,m.id);assert.equal(g.getExpeditionPreview().offlineRecoveryDelay,m.offlineRecoveryDelay);
 }
});

test('pressure timing remains independent of advance chunk size for all four modes',()=>{
 for(const m of EXPEDITION_MODES){const g=role(m.id);g.startActivity('patrol');const save=g.exportSave(NOW),a=new MudGame({save,now:NOW}),b=new MudGame({save,now:NOW});a.advance(600,{offline:true});for(let n=0;n<600;n++)b.advance(1,{offline:true});assert.deepEqual(a.state.inventory,b.state.inventory,m.id);assert.equal(a.state.credits,b.state.credits,m.id);assert.ok(Math.abs(a.state.hp-b.state.hp)<1e-7,m.id);}
});

test('loot focus affects real elites, with no premium on ordinary kills and no duplicate boss shards',()=>{
 const g=role(),elite=g.getWorldKillQuote({mode:'elite',elite:true}),core=g.getWorldKillQuote({mode:'containment',elite:true});assert.ok(elite.gearChance>core.gearChance);assert.ok(core.shardChance>elite.shardChance);
 for(const mode of ['elite','containment']){assert.equal(g.getWorldKillQuote({mode}).shardChance,0);assert.equal(g.getWorldKillQuote({mode}).gearChance,g.getWorldKillQuote({mode:'patrol'}).gearChance);assert.equal(g.getWorldKillQuote({mode,boss:true,elite:true}).shardChance,0);}
 const a=role('elite'),b=role('containment');a._random=()=>.25;b._random=()=>.25;
 assert.equal(a.rewardWorldKill({zone:'reactor',elite:true,eventId:'pressure-a'}).materials.coreShard,0);assert.equal(b.rewardWorldKill({zone:'reactor',elite:true,eventId:'pressure-b'}).materials.coreShard,1);assert.equal(a.state.total.prototypeDrops,1);assert.equal(b.state.total.prototypeDrops,1);assert.equal(new MudGame({save:a.exportSave(NOW),now:NOW}).state.total.prototypeDrops,1);
});

test('automatic maintenance is opt-in, needs supply automation and uses a carried kit after real wear',()=>{
 const g=role();g.state.community.settled=[];assert.equal(g.setAutoMaintenance(true).ok,false);g.state.community.settled=['machinists'];assert.equal(g.state.community.autoMaintenance,false);assert.equal(g._autoMaintainGear(),false);
 g.setAutoMaintenance(true);g.state.expedition.autoSupply=false;assert.equal(g._autoMaintainGear(),false);g.state.expedition.autoSupply=true;
 const scrap=g.state.inventory.scrap,circuit=g.state.inventory.circuit;g.rewardWorldKill({zone:'reactor',eventId:'ready-kill'});
 assert.equal(g.state.inventory.repairkit,1);assert.ok(g.state.gearBag.every(g=>g.durability>59&&g.durability<60));assert.equal(g.state.inventory.scrap>=scrap,true);assert.equal(g.state.inventory.circuit>=circuit,true);
 g.rewardWorldKill({zone:'reactor',eventId:'ready-kill-2'});assert.equal(g.state.inventory.repairkit,1);
});

test('maintenance never buys or creates missing kits and cannot use them during a paid dungeon',()=>{
 const g=role();g.setAutoMaintenance(true);g.state.inventory.repairkit=0;const before=structuredClone(g.state);assert.equal(g._autoMaintainGear(),false);assert.deepEqual(g.state,before);
 g.state.inventory.repairkit=1;g.state.roomId='stadium';assert.equal(g.prepareDungeon().ok,true);assert.equal(g._autoMaintainGear(),false);assert.equal(g.state.inventory.repairkit,1);
});

test('bulk repair-kit production pays exact total ingredients, yields and crafting progress atomically',()=>{
 const g=role();g.state.roomId='workshop';const before=structuredClone(g.state);for(const n of [0,-1,1.5,21])assert.equal(g.craft('repairkit',n).ok,false);assert.deepEqual(g.state,before);
 g.state.inventory.scrap=49;const poor=structuredClone(g.state);assert.equal(g.craft('repairkit',5).ok,false);assert.deepEqual(g.state,poor);
 g.state.inventory.scrap=100;const circuit=g.state.inventory.circuit,crafted=g.state.total.crafted;assert.equal(g.craft('repairkit',5).ok,true);assert.equal(g.state.inventory.scrap,50);assert.equal(g.state.inventory.circuit,circuit-10);assert.equal(g.state.inventory.repairkit,7);assert.equal(g.state.total.crafted,crafted+5);
});

test('offline forecast and actual settlement both maintain equipment using finite stock',()=>{
 const g=role();g.setAutoMaintenance(true);g.state.inventory.repairkit=1;g.state.gearBag.forEach(x=>x.durability=0);g.startActivity('patrol');const before=structuredClone(g.state),f=g.getOfflineForecast({seconds:3600});
 const a=new MudGame({save:g.exportSave(NOW),now:NOW+3600000});assert.deepEqual(f.gains,a.getOfflineReport().gains);assert.equal(f.gains.items.repairkit,-1);assert.equal(a.state.total.deaths,0);assert.ok(a.state.hp>0);assert.deepEqual(g.state,before);
});

test('maintenance preference persists only for an unlocked service and old saves default to off',()=>{
 const g=role();g.setAutoMaintenance(true);let save=g.exportSave(NOW);assert.equal(new MudGame({save,now:NOW}).state.community.autoMaintenance,true);
 save.community.settled=[];assert.equal(new MudGame({save,now:NOW}).state.community.autoMaintenance,false);
 delete save.community.autoMaintenance;assert.equal(new MudGame({save,now:NOW}).state.community.autoMaintenance,false);
});

test('live field advancement repairs broken gear before the first attack without needing a kill',()=>{
 const g=role();g.state.gearBag.forEach(x=>x.durability=0);g.setAutoMaintenance(true);const kills=g.state.total.kills;
 const sim=new GameSimulation({...createExpansionMap('outskirts').data,mode:'field',seed:31});sim.start();sim.applyCombatStats(g.getCombatStats());const damage=sim.stats.damage;
 g.advance(.1,{externalCombat:true});sim.applyCombatStats(g.getCombatStats());assert.ok(sim.stats.damage>damage);assert.equal(g.state.inventory.repairkit,1);assert.equal(g.state.total.kills,kills);assert.ok(g.state.gearBag.every(x=>x.durability===40));
});
