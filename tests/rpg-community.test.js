import test from 'node:test';
import assert from 'node:assert/strict';
import {MudGame} from '../src/mud-engine.js';
import {COMMUNITY_GROUPS,RESCUE_ROUTES} from '../src/rpg-community.js';
import {createSystemMenus} from '../src/rpg-system-menus.js';
const NOW=1000000;
function role(){const g=new MudGame({now:NOW,seed:31});Object.assign(g.state,{roomId:'shelter',credits:10000,reputation:100});g.state.story.claimed=g.getObjectives().map(o=>o.id);Object.assign(g.state.inventory,{scrap:1000,circuit:1000,ration:100,medkit:100});Object.assign(g.state.facilities,{workshop:3,medical:3,grid:3,purifier:3});return g;}
function settle(g,id,route='supplied'){g.state.roomId='shelter';assert.equal(g.startRescue(id,route).ok,true);g.advance(RESCUE_ROUTES.find(r=>r.id===route).duration);}

test('rescue requires repaired campus, actual shelter and complete supplies, with no failed deductions',()=>{
 const fresh=new MudGame({now:NOW}),before=structuredClone(fresh.state);assert.equal(fresh.startRescue('medics','quiet').ok,false);assert.deepEqual(fresh.state,before);
 const g=role();g.state.roomId='workshop';assert.equal(g.startRescue('medics','quiet').ok,false);
 g.state.roomId='shelter';g.state.inventory.ration=0;const poor=structuredClone(g.state);assert.equal(g.startRescue('medics','quiet').ok,false);assert.deepEqual(g.state,poor);
 g.state.inventory.ration=100;assert.equal(g.startRescue('medics','quiet').ok,true);assert.equal(g.state.credits,9920);assert.equal(g.state.inventory.ration,96);assert.equal(g.state.inventory.medkit,99);
 const active=structuredClone(g.state);assert.equal(g.startRescue('logistics','supplied').ok,false);assert.deepEqual(g.state,active);
});

test('idle offline rescue completes once and records the arrival without combat, death or extra fees',()=>{
 const g=role();g.startRescue('medics','quiet');const before=g.exportSave(NOW);
 const next=new MudGame({save:before,now:NOW+24*3600000});assert.equal(next.state.community.active,null);assert.equal(next.getCommunityStatus().people,2);assert.deepEqual(next.getOfflineReport().gains.residents,['medics']);assert.equal(next.state.total.deaths,0);assert.equal(next.state.credits,before.credits);
 assert.equal(next.startRescue('medics','supplied').ok,false);
 const reloaded=new MudGame({save:next.exportSave(NOW+24*3600000),now:NOW+24*3600000});assert.deepEqual(reloaded.state.community.settled,['medics']);assert.equal(reloaded.getCommunityStatus().people,2);
});

test('backwards clocks preserve a paid rescue and corrupted active saves do not add inhabitants',()=>{
 const g=role();g.startRescue('logistics','supplied');const save=g.exportSave(NOW);
 const back=new MudGame({save,now:NOW-60000});assert.equal(back.state.community.active.id,'logistics');assert.deepEqual(back.state.community.settled,[]);
 save.community.active.endsAt=save.community.active.startedAt-1;
 const bad=new MudGame({save,now:NOW});assert.equal(bad.state.community.active,null);assert.equal(bad.getCommunityStatus().people,0);
 const old=g.exportSave(NOW);delete old.community;assert.equal(new MudGame({save:old,now:NOW}).getCommunityStatus().people,0);
});

test('rescue coexists with training and ordinary dispatch and all arrivals persist',()=>{
 const g=role();g.dispatch('reclaim');g.startRescue('machinists','supplied');g.state.roomId='clinic';g.startActivity('recover');g.advance(600);assert.equal(g.state.community.settled[0],'machinists');assert.equal(g.state.total.dispatches,1);assert.equal(g.state.activity.id,'recover');
 settle(g,'medics');settle(g,'logistics');assert.equal(g.getCommunityStatus().people,7);
 const r=new MudGame({save:g.exportSave(g._time),now:g._time});assert.equal(r.getCommunityStatus().people,7);assert.equal(r.state.community.autoMedicine,false);
});

test('logistics applies the same real prices to manual and automatic supply purchases',()=>{
 const g=role();assert.equal(g.getShopPrice('medkit'),20);settle(g,'logistics');assert.equal(g.getShopPrice('medkit'),18);assert.equal(g.getShopPrice('ration'),11);assert.equal(g.getShopPrice('access'),40);
 g.state.roomId='canteen';let credit=g.state.credits;assert.equal(g.buy('medkit').ok,true);assert.equal(credit-g.state.credits,18);
 const quote=g.getMarketQuote({direction:'buy',entries:[{key:'stack:medkit',qty:2},{key:'stack:ration',qty:2}]});assert.equal(quote.total,62);credit=g.state.credits;assert.equal(g.buySupplies({medkit:2,ration:2}).ok,true);assert.equal(credit-g.state.credits,quote.total);assert.equal(g.state.supply.spent,18+quote.total);
 g.state.hp=1;g.state.inventory.medkit=0;g.state.expedition.autoSupply=true;g.state.credits=g.getShopPrice('medkit');g._autoSupply();assert.equal(g.state.credits,0);assert.equal(g.state.inventory.medkit,1);
});

test('optional auto medicine pays actual ingredients, preserves the last ration and honors automation gates',()=>{
 const g=role();assert.equal(g.setAutoMedicine(true).ok,false);settle(g,'medics');assert.equal(g.state.community.autoMedicine,false);g.state.hp=1;g.state.inventory.medkit=0;g.state.inventory.scrap=12;g.state.inventory.ration=2;g.state.credits=0;g.state.expedition.autoSupply=true;
 g._autoSupply();assert.equal(g.state.inventory.medkit,0);g.setAutoMedicine(true);g._autoSupply();assert.equal(g.state.inventory.medkit,1);assert.equal(g.state.inventory.scrap,9);assert.equal(g.state.inventory.ration,1);
 g.state.inventory.medkit=0;g._autoSupply();assert.equal(g.state.inventory.medkit,0);assert.equal(g.state.inventory.ration,1);
 g.state.inventory.ration=3;g.state.expedition.autoSupply=false;g._autoSupply();assert.equal(g.state.inventory.medkit,0);
});

test('field repair recipe is earned, consumes supplies, repairs both equipped instances and restores a broken set',()=>{
 const g=role();g.state.roomId='workshop';assert.equal(g.getCraftQuote('repairkit').ok,false);settle(g,'machinists');g.state.roomId='workshop';const scrap=g.state.inventory.scrap,circuit=g.state.inventory.circuit;assert.equal(g.craft('repairkit').ok,true);assert.equal(g.state.inventory.scrap,scrap-10);assert.equal(g.state.inventory.circuit,circuit-2);
 for(const baseId of ['pulsespear','shockplate']){const gear={uid:'gear-test-'+baseId,baseId,quality:'rare',affixes:[],enhance:0,durability:0,maxDurability:100};g.state.gearBag.push(gear);g.equipGear(gear.uid);}
 assert.equal(g.getCombatStats().critChance,0);g.state.roomId='gate';assert.equal(g.use('repairkit').ok,true);assert.equal(g.getCombatStats().critChance,.18);assert.equal(g.state.inventory.repairkit,undefined);assert.ok(g.state.gearBag.every(x=>x.durability===40));
 g.state.inventory.repairkit=1;g.state.gearBag.forEach(x=>x.durability=100);assert.equal(g.use('repairkit').ok,false);assert.equal(g.state.inventory.repairkit,1);
});

test('rescue arrival remains separate from pending player dungeon rewards and its consumables remain locked',()=>{
 const g=role();g.startRescue('medics','supplied');g.state.roomId='stadium';assert.equal(g.prepareDungeon().ok,true);
 const next=new MudGame({save:g.exportSave(NOW),now:NOW+3600000});assert.ok(next.state.pendingDungeon);assert.deepEqual(next.state.community.settled,['medics']);assert.equal(next.state.total.dungeons,0);assert.equal(next.setAutoMedicine(true).ok,false);
});

test('community interface exposes service consequences, both route budgets and opt-in automation',()=>{
 const g=role(),menus=createSystemMenus({game:g,getZone:()=> 'campus',esc:v=>String(v??''),button:(a,id)=>'<button data-action="'+a+'" data-id="'+id+'"></button>',itemArt:()=>'',getSelectedGear:()=>null});
 const html=menus.community();for(const group of COMMUNITY_GROUPS)assert.ok(html.includes(group.name));assert.match(html,/10分钟/);assert.match(html,/30分钟/);assert.match(html,/配给 150/);assert.match(html,/离线/);
 settle(g,'medics');assert.match(menus.community(),/data-setting="autoMedicine"/);assert.doesNotMatch(menus.community(),/data-setting="autoMedicine" checked/);
});
