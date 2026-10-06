import test from 'node:test';
import assert from 'node:assert/strict';
import {MudGame} from '../src/mud-engine.js';
import {GameSimulation} from '../src/simulation.js';
import {createExpansionMap} from '../src/expansion-maps.js';
import {MAP_EVENT_COOLDOWN,mapEventsFor,nearbyMapEvent} from '../src/rpg-map-events.js';
const context=(e)=>({zone:e.zone,sessionId:'investigation-test',player:{x:e.x,z:e.z}});
function role(){const g=new MudGame({now:100000});g.state.level=3;g.state.story.claimed=g.getObjectives().filter(o=>o.chapter<=2).map(o=>o.id);g.state.credits=100;g.state.inventory.scrap=20;g.state.inventory.circuit=10;return g;}

test('all six event points are reachable and have a valid alternative with explicit cost',()=>{
 for(const zone of ['outskirts','reactor']){const sim=new GameSimulation({...createExpansionMap(zone).data,mode:'field',bounds:42});sim.start();
  for(const e of mapEventsFor(zone)){assert.ok(sim._free(e.x,e.z,.85),e.id);assert.ok(sim.setDestination(e),e.id);assert.equal(e.options.length,2);for(const option of e.options){assert.ok(option.description);assert.ok(Object.values(option.cost).every(n=>n>=0));}}
 }
});

test('environmental event choice charges resources and applies once across save reload and region switching',()=>{
 const game=role(),event=mapEventsFor('outskirts')[0],c=context(event),credits=game.state.credits;
 const choice=game.resolveMapEvent(event.id,'quiet',c);assert.equal(choice.ok,true);assert.equal(game.state.credits,credits-2);assert.equal(choice.effects.noise,3);assert.equal(choice.reward.items.ration,1);
 const inventory=structuredClone(game.state.inventory),sim=new GameSimulation({mode:'field',zoneId:'outskirts'});sim.start();sim.state.field.noise=0;
 assert.equal(sim.applyMapEventEffects(choice.effects,choice.effectId),true);assert.equal(sim.state.field.noise,3);assert.equal(sim.applyMapEventEffects(choice.effects,choice.effectId),false);assert.equal(sim.state.field.noise,3);
 const restored=new MudGame({save:game.exportSave(100000),now:100000});assert.equal(restored.resolveMapEvent(event.id,'dismantle',c).duplicate,true);assert.deepEqual(restored.state.inventory,inventory);
 const snapshot=JSON.parse(JSON.stringify(sim.exportSnapshot())),scene=new GameSimulation({mode:'field',zoneId:'outskirts'});scene.start();scene.restoreSnapshot(snapshot,{safeResume:true});assert.equal(scene.applyMapEventEffects(choice.effects,choice.effectId),false);assert.equal(scene.state.field.noise,0);
});

test('an event becomes repeatable after 24 hours while discovery reputation is awarded only once',()=>{
 const game=role(),event=mapEventsFor('outskirts')[0],c=context(event),rep=game.state.reputation;
 assert.equal(game.resolveMapEvent(event.id,'dismantle',c).ok,true);assert.equal(game.state.reputation,rep+2);
 const saved=game.exportSave(100000),tooSoon=new MudGame({save:saved,now:100000+MAP_EVENT_COOLDOWN-1});assert.equal(tooSoon.resolveMapEvent(event.id,'dismantle',c).ok,false);
 const next=new MudGame({save:saved,now:100000+MAP_EVENT_COOLDOWN});assert.equal(next.resolveMapEvent(event.id,'quiet',c).ok,true);assert.equal(next.state.reputation,rep+2);
});

test('locked zone, remote selection, unknown choice and insufficient supplies do not mutate the wallet',()=>{
 const game=new MudGame({now:100000}),event=mapEventsFor('reactor')[0],before=game.exportSave(100000);
 assert.equal(game.resolveMapEvent(event.id,'shortcut',context(event)).ok,false);assert.equal(game.state.credits,before.credits);
 const unlocked=role(),e=mapEventsFor('outskirts')[0],c=context(e);unlocked.state.credits=0;const inventory=structuredClone(unlocked.state.inventory);
 assert.equal(unlocked.resolveMapEvent(e.id,'quiet',c).ok,false);assert.deepEqual(unlocked.state.inventory,inventory);
 assert.equal(unlocked.resolveMapEvent(e.id,'unknown',c).ok,false);assert.equal(unlocked.resolveMapEvent(e.id,'dismantle',{...c,player:{x:100,z:100}}).ok,false);assert.deepEqual(unlocked.state.inventory,inventory);
});

test('maintenance event opens real collision and shortens navigation, and the route survives restoration',()=>{
 const game=role(),event=mapEventsFor('reactor').find(e=>e.id==='collapsed-corridor'),sim=new GameSimulation({...createExpansionMap('reactor').data,mode:'field',bounds:42});sim.start();
 Object.assign(sim.state.player,{x:-16,z:7});assert.equal(sim._free(-18,7,.4),false);assert.ok(sim.setDestination({x:-22,z:7}));const before=sim._destinationPath.length;
 const choice=game.resolveMapEvent(event.id,'shortcut',context(event));assert.equal(choice.ok,true);assert.equal(sim.applyMapEventEffects(choice.effects,choice.effectId),true);assert.equal(sim._free(-18,7,.4),true);assert.ok(sim.setDestination({x:-22,z:7}));assert.ok(sim._destinationPath.length<before);
 const restored=new GameSimulation({...createExpansionMap('reactor').data,mode:'field',bounds:42});restored.start();restored.restoreSnapshot(JSON.parse(JSON.stringify(sim.exportSnapshot())),{safeResume:true});assert.equal(restored._free(-18,7,.4),true);
});

test('nearby interaction picks the closest available investigation instead of an already resolved event',()=>{
 const events=role().getMapEvents('outskirts'),p={x:events[0].x,z:events[0].z};assert.equal(nearbyMapEvent(events,p).id,events[0].id);events[0].resolved=true;assert.equal(nearbyMapEvent(events,p),null);
});

test('legacy field saves gain new physical content while retaining destroyed objects and used loot',()=>{
 const old=new GameSimulation({...createExpansionMap('reactor').data,mode:'field',bounds:42});old.start();
 old.destructibles[0].destroyed=true;old.destructibles[0].hp=0;old.lootSites[0].cooldown=91;
 const snapshot=JSON.parse(JSON.stringify(old.exportSnapshot()));delete snapshot.originalMapIds;
 snapshot.destructibles=snapshot.destructibles.filter(o=>o.id!=='reactor-story-seal');snapshot.obstacles=snapshot.obstacles.filter(o=>!o.id.startsWith('reactor-story-partition'));
 const fresh=new GameSimulation({...createExpansionMap('reactor').data,mode:'field',bounds:42});fresh.start();assert.equal(fresh.restoreSnapshot(snapshot,{safeResume:true}),true);
 assert.equal(fresh.destructibles[0].destroyed,true);assert.equal(fresh.lootSites[0].cooldown,91);assert.ok(fresh.destructibles.some(p=>p.id==='reactor-story-seal'));assert.equal(fresh._free(-18,7,.4),false);
});

test('corrupt field arrays are rejected before they can replace a running scene',()=>{
 const sim=new GameSimulation({mode:'field'});sim.start();const snapshot=sim.exportSnapshot();snapshot.obstacles={bad:true};assert.equal(sim.restoreSnapshot(snapshot,{safeResume:true}),false);assert.equal(sim.state.phase,'playing');
});
