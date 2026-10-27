import test from 'node:test';
import assert from 'node:assert/strict';
import {MudGame} from '../src/mud-engine.js';
import {depotItems} from '../src/rpg-carry.js';
import {maintenanceBudget,reserveMaintenance} from '../src/rpg-maintenance.js';
import {createSystemMenus} from '../src/rpg-system-menus.js';
const NOW=1000000;
function role(){const g=new MudGame({now:NOW,seed:31});Object.assign(g.state,{level:10,hp:154,maxHp:154,credits:1000,reputation:90});g.state.story.claimed=g.getObjectives().map(o=>o.id);Object.assign(g.state.facilities,{workshop:3,medical:3,grid:3,purifier:3});Object.assign(g.state.inventory,{scrap:200,circuit:20,medkit:12,ration:15});g.state.expedition={...g.state.expedition,zone:'reactor',depth:3,autoSupply:true};
 for(const [i,baseId] of ['pulsespear','shockplate'].entries()){const gear={uid:'gear-budget-'+i,baseId,quality:'rare',affixes:[],enhance:0,durability:90,maxDurability:100};g.state.gearBag.push(gear);g.equipGear(gear.uid);}return g;}
function actual(g,mode,seconds){const save=g.exportSave(NOW);save.roomId='gate';save.activity={id:'patrol',progress:0,duration:g.getPatrolDuration(mode)};if(mode!==save.expedition.mode)save.risk.safeRecovery=false;save.expedition.mode=mode;return new MudGame({save,now:NOW+seconds*1000});}

test('maintenance reserves the actual full bill, reports material shortfalls and never repairs or spends',()=>{
 const g=role();g.state.gearBag.forEach(x=>x.durability=0);g.state.credits=10;g.state.inventory.scrap=0;const before=structuredClone(g.state),b=maintenanceBudget(g);
 assert.deepEqual(b.cost,{credits:70,scrap:8});assert.deepEqual(b.missing,{credits:60,scrap:8});assert.equal(b.broken,2);assert.equal(b.affordable,false);assert.deepEqual(g.state,before);
 const gains={credits:100,items:{scrap:3,circuit:2}};assert.deepEqual(reserveMaintenance(gains,b),{credits:30,items:{scrap:-5,circuit:2}});assert.equal(gains.items.scrap,3);
});

test('one-hour forecasts agree with actual settlement and subsequent paid full workshop repairs',()=>{
 const g=role(),before=structuredClone(g.state);
 for(const mode of ['salvage','patrol','elite','containment']){
  const f=g.getOfflineForecast({mode}),settled=actual(g,mode,3600);assert.deepEqual(f.gains,settled.getOfflineReport().gains);assert.deepEqual(f.maintenance,maintenanceBudget(settled));
  assert.ok(f.maintenance.cost.credits>=8);assert.equal(f.maintenance.affordable,true);settled.state.roomId='workshop';
  for(const item of f.maintenance.gear)assert.equal(settled.repairGear(item.uid).ok,true);
  assert.equal(settled.state.credits-before.credits,f.netAfterRepair.credits);assert.equal((settled.state.inventory.scrap||0)+(depotItems(settled).scrap||0)-before.inventory.scrap,f.netAfterRepair.items.scrap);
  assert.ok(settled.state.gearBag.filter(x=>Object.values(settled.state.equippedGear).includes(x.uid)).every(x=>x.durability===100));
 }assert.deepEqual(g.state,before);
});

test('comparison runs each real eight-hour forecast including optional services without mutating player state',()=>{
 const g=role();g.state.community.settled=['medics','logistics'];g.state.community.autoMedicine=true;g.state.research.target='assault';const before=structuredClone(g.state),c=g.getOfflineComparison({seconds:86400});
 assert.equal(c.seconds,28800);assert.equal(c.options.length,4);for(const o of c.options){assert.equal(o.ok,true);assert.deepEqual(o.gains,g.getOfflineForecast({mode:o.id,seconds:28800}).gains);assert.ok(o.finalHp>0);if(o.id==='salvage')assert.equal(o.gains.research.assault||0,0);else assert.ok(o.gains.research.assault>0);}
 assert.deepEqual(g.state,before);
});

test('comparison keeps locked modes visible and rejects invalid areas or pending dungeons',()=>{
 const fresh=new MudGame({now:NOW}),c=fresh.getOfflineComparison();assert.equal(c.options.length,4);assert.equal(c.options.filter(o=>!o.ok).length,2);assert.equal(fresh.getOfflineComparison({zone:'missing'}).ok,false);
 const g=role();g.state.roomId='stadium';assert.equal(g.prepareDungeon().ok,true);const before=structuredClone(g.state);assert.equal(g.getOfflineComparison().ok,false);assert.deepEqual(g.state,before);
});

test('budget includes existing wear and cached forecast data cannot be changed by a caller',()=>{
 const g=role();const f=g.getOfflineForecast({seconds:1});assert.deepEqual(f.maintenance.cost,{credits:8,scrap:2});assert.equal(f.netAfterRepair.credits,-8);
 f.maintenance.cost.credits=999;f.netAfterRepair.items.scrap=999;
 const next=g.getOfflineForecast({seconds:1});assert.equal(next.maintenance.cost.credits,8);assert.equal(next.netAfterRepair.items.scrap,-2);
 g.state.gearBag.forEach(x=>x.durability=100);assert.deepEqual(g.getOfflineForecast({seconds:1}).maintenance.cost,{});
});

test('comparison disclosure is deliberate and distinguishes reserved net values from spendable resources',()=>{
 const g=role();g.state.credits=0;g.state.inventory.scrap=0;const c=g.getOfflineComparison({seconds:1});
 const menu=choice=>createSystemMenus({game:g,getZone:()=> 'campus',esc:v=>String(v??''),button:(a,id,label)=>'<button>'+label+'</button>',itemArt:()=>'',getSelectedGear:()=>null,getComparison:()=>choice});
 assert.match(menu(null).comparison(),/先点击试算/);const html=menu(c).comparison();assert.match(html,/维修预算尚未扣费/);assert.match(html,/回城维修还缺/);assert.match(html,/预算净值不表示届时可以付清/);assert.match(html,/采用此整备方案/);
});

test('each map comparison entry carries its actual destination rather than the stored plan zone',()=>{
 const g=role();const menus=createSystemMenus({game:g,getZone:()=> 'campus',esc:v=>String(v??''),button:(a,id)=>'<button data-action="'+a+'" data-id="'+id+'"></button>',itemArt:()=>'',getSelectedGear:()=>null});
 assert.match(menus.preview('outskirts'),/data-id="outskirts\|3600"/);assert.match(menus.preview('reactor'),/data-id="reactor\|3600"/);
});
