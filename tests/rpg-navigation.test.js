import test from 'node:test';
import assert from 'node:assert/strict';
import {GameSimulation} from '../src/simulation.js';
import {createExpansionMap} from '../src/expansion-maps.js';
function advance(game,seconds,input={}){for(let t=0;t<seconds;t+=.1)game.update(.1,input);}
test('campus town has no enemy waves, starvation or five-minute ending',()=>{
  const game=new GameSimulation({mode:'town'});game.start();game.state.hunger=1;advance(game,310);
  assert.equal(game.state.enemies.length,0);assert.equal(game.state.phase,'playing');assert.equal(game.state.hunger,100);assert.equal(game.state.hp,100);
});
test('click destination follows a path around buildings and stops on arrival',()=>{
  const game=new GameSimulation({mode:'town',spawn:{x:-14,z:0},obstacles:[{x:0,z:0,w:8,d:14}]});game.start();
  assert.equal(game.setDestination({x:14,z:0}),true);advance(game,15);
  assert.ok(Math.hypot(game.state.player.x-14,game.state.player.z)<1.5);assert.equal(game._destination,null);assert.ok(game._free(game.state.player.x,game.state.player.z,.8));
});
test('manual input cancels automated travel without changing movement speed',()=>{
  const game=new GameSimulation({mode:'town',spawn:{x:0,z:0}});game.start();game.setDestination({x:20,z:0});game.update(.1,{x:0,z:1});
  assert.equal(game._destination,null);assert.ok(game.state.player.z>.6);assert.equal(game.state.player.x,0);
});
test('expansion enemies spawn within the playable bounds and never outside its walls',()=>{
  for(const id of ['outskirts','reactor']){const map=createExpansionMap(id),game=new GameSimulation({...map.data,bounds:42,mode:'field'});game.start();advance(game,30);
    for(const enemy of game.state.enemies){assert.ok(Math.abs(enemy.x)<42&&Math.abs(enemy.z)<42);assert.ok(game._free(enemy.x,enemy.z,enemy.radius));}
  }
});
test('field combat is persistent instead of ending at five minutes or pausing for upgrades',()=>{
  const game=new GameSimulation({mode:'field'});game.start();game.state.enemies=[];game._waveAt=Infinity;game._spawn=Infinity;game.state.xp=99999;
  advance(game,310);assert.equal(game.state.phase,'playing');assert.ok(game.state.time>300);assert.equal(game.state.upgrades.length,0);
});
test('equipped armor reduces live combat damage without protecting against starvation',()=>{
  const game=new GameSimulation({mode:'field'});game.start();game.damageReduction=.5;game._damagePlayer(20);assert.equal(game.state.hp,90);game._damagePlayer(10,false);assert.equal(game.state.hp,80);
});

function quietField(id='outskirts'){
  const map=createExpansionMap(id),game=new GameSimulation({...map.data,mode:'field',bounds:42,seed:4821,sessionId:`test-${id}`});
  game.start();game.state.enemies=[];game._waveAt=Infinity;game._spawn=Infinity;game.state.field.nextEliteAt=Infinity;game.stats.regen=0;game.consumeEvents();return game;
}
test('radiation accumulates with real damage, protection lowers exposure, and repairing purifier stops it',()=>{
  const game=quietField(),protectedGame=quietField();
  for(const g of [game,protectedGame])Object.assign(g.state.player,{x:16,z:22});
  protectedGame.applyCombatStats({contaminationResistance:.8});advance(game,15);advance(protectedGame,15);
  assert.ok(game.state.field.contamination>35);assert.ok(game.state.hp<100);
  assert.ok(protectedGame.state.field.contamination<10);assert.equal(protectedGame.state.hp,100);
  game.state.resources=4;assert.equal(game.interact(),true);assert.equal(game.state.resources,1);
  const exposure=game.state.field.contamination;advance(game,5);assert.ok(game.state.field.contamination<exposure);
  assert.equal(game.consumeEvents().filter(e=>e.type==='objective').length,1);
});
test('noisy fighting attracts a real additional encounter rather than changing a cosmetic meter',()=>{
  const game=quietField();Object.assign(game.state.player,{x:0,z:-8});game.fieldSystems.noise(60);game.update(.05);
  assert.ok(game.state.enemies.length>=2);assert.ok(game.consumeEvents().some(e=>e.type==='mechanic'&&e.kind==='noise'&&e.phase==='attracted'));
});
test('facility electricity warns before dealing damage and the corresponding control terminal disables it',()=>{
  const game=quietField('reactor');Object.assign(game.state.player,{x:-10,z:10});game.state.time=8.9;
  advance(game,.3);assert.equal(game.state.field.electricWarning,true);assert.equal(game.state.hp,100);
  advance(game,3);assert.equal(game.state.field.electricActive,true);assert.ok(game.state.hp<100);
  const events=game.consumeEvents().filter(e=>e.kind==='electric');assert.ok(events.findIndex(e=>e.phase==='warning')<events.findIndex(e=>e.phase==='active'));
  Object.assign(game.state.player,{x:-23,z:6});game.state.resources=3;game._interact=0;game.interact();assert.equal(game.state.resources,0);
  Object.assign(game.state.player,{x:-10,z:10});const hp=game.state.hp;advance(game,.3);assert.equal(game.state.hp,hp);
});
test('destroying a physical maintenance gate opens a shortcut and unlocks its special supply',()=>{
  for(const[id,gateId,start,end]of [['outskirts','outskirts-shortcut',{x:-8,z:23.5},{x:-16,z:23.5}],['reactor','reactor-maintenance',{x:11,z:-23.5},{x:19,z:-23.5}]]){
    const game=quietField(id),gate=game.destructibles.find(d=>d.id===gateId),loot=game.lootSites.find(l=>l.requiresDestroyed===gateId);
    assert.equal(game._lineFree(start,end,.85),false);Object.assign(game.state.player,loot);assert.notEqual(game.nearbyLoot()?.id,loot.id);
    Object.assign(game.state.player,start);game.stats.smashDamage=999;game.state.stamina=100;game.smash();
    assert.equal(gate.destroyed,true);assert.equal(game._lineFree(start,end,.85),true);Object.assign(game.state.player,loot);assert.equal(game.nearbyLoot().id,loot.id);
    assert.ok(game.consumeEvents().some(e=>e.type==='objective'&&e.unlockedLootId===loot.id));
  }
});
test('elite and boss attacks target a warned position and boss kill rewards are emitted once',()=>{
  const game=quietField('reactor');Object.assign(game.state.player,{x:0,z:-10});game.fieldSystems.spawn('elite');const elite=game.state.enemies[0];
  Object.assign(elite,{x:0,z:-17,abilityCooldown:0});game.stats.damage=0;game.stats.rangeDamage=0;
  game.update(.05);assert.ok(elite.telegraph);const hp=game.state.hp;
  Object.assign(game.state.player,{x:7,z:-10});advance(game,1.5);assert.equal(game.state.hp,hp);
  game.state.enemies=[];for(const id of Object.keys(game.state.field.objectives))game.state.field.objectives[id]=true;game.update(.05);
  const boss=game.state.enemies.find(e=>e.boss);assert.ok(boss);assert.equal(game.state.field.boss.status,'alive');
  game._hitEnemy(boss,10000,'melee');game._hitEnemy(boss,10000,'melee');assert.equal(game.state.field.boss.status,'defeated');
  const events=game.consumeEvents();assert.equal(events.filter(e=>e.type==='kill'&&e.boss).length,1);assert.equal(events.filter(e=>e.type==='boss'&&e.phase==='defeated').length,1);
  assert.equal(new Set(events.map(e=>`${e.sessionId}:${e.sequence}`)).size,events.length);
});
test('engineering turret uses scrap and damages a target, while combat and survival use different AI',()=>{
  const engineer=quietField();engineer.applyCombatStats({focus:'engineering',turretCost:7,turretDamage:30,turretInterval:1});engineer.state.resources=6;
  assert.equal(engineer.placeTurret(),false);engineer.state.resources=10;assert.equal(engineer.placeTurret(),true);assert.equal(engineer.state.resources,3);assert.equal(engineer.placeTurret(),false);
  engineer.state.enemies=[{id:77,x:0,z:20,type:'zombie',hp:100,maxHp:100,radius:.68,speed:0,damage:6,cooldown:3}];engineer.stats.damage=0;engineer.stats.rangeDamage=0;engineer.update(.05);assert.equal(engineer.state.enemies[0].hp,70);
  const combat=quietField(),survival=quietField();
  for(const g of [combat,survival]){Object.assign(g.state.player,{x:0,z:0});g.state.enemies=[{id:88,x:0,z:-8,hp:100,maxHp:100,type:'zombie',radius:.68,speed:0,damage:6,cooldown:3}];}
  combat.applyCombatStats({focus:'combat'});survival.applyCombatStats({focus:'survival'});
  assert.ok(combat._autoDirection().z<0);assert.ok(survival._autoDirection().z>0);
});
test('depth increases actual enemy health and damage and low-health automation reaches retreat',()=>{
  const shallow=quietField(),deep=quietField();shallow._rng=deep._rng=99;deep.setFieldPolicy({depth:5});shallow._spawnWave(1);deep._spawnWave(1);
  assert.ok(deep.state.enemies[0].hp>shallow.state.enemies[0].hp);assert.ok(deep.state.enemies[0].damage>shallow.state.enemies[0].damage);
  const game=quietField();game.state.auto=true;game.state.hp=25;Object.assign(game.state.player,{x:0,z:16});advance(game,3);
  assert.equal(game.state.field.retreating,true);assert.equal(game.state.field.retreatComplete,true);assert.equal(game.state.auto,false);
});
test('JSON field snapshot resumes identical RNG, fight, cooldown and event sequence without resetting exploration',()=>{
  const original=quietField();original.state.auto=true;original.state.field.nextEliteAt=45;original._spawn=2;advance(original,3);
  const snapshot=JSON.parse(JSON.stringify(original.exportSnapshot()));const restored=quietField();assert.equal(restored.restoreSnapshot(snapshot),true);
  original.consumeEvents();restored.consumeEvents();for(let i=0;i<50;i++){original.update(.05);restored.update(.05);}
  assert.deepEqual(restored.state,original.state);assert.equal(restored._rng,original._rng);assert.deepEqual(restored.consumeEvents(),original.consumeEvents());
});
test('safe offline resume preserves irreversible map progress but removes stale instant danger',()=>{
  const game=quietField('reactor');game.destructibles[0].destroyed=true;game.destructibles[0].hp=0;game.lootSites[0].availableAt=50;
  game.state.field.objectives['reactor-west-grid']=true;game.state.field.boss.status='defeated';game.state.field.contamination=99;
  game.state.enemies=[{id:90,x:0,z:10,hp:100,maxHp:100,damage:100,cooldown:0}];game.state.field.warnings=[{x:0,z:10,radius:8,until:100}];game.state.hp=33;game.state.time=12.5;
  const snapshot=JSON.parse(JSON.stringify(game.exportSnapshot())),restored=quietField('reactor');restored.restoreSnapshot(snapshot,{safeResume:true});
  assert.equal(restored.state.enemies.length,0);assert.equal(restored.state.field.warnings.length,0);assert.equal(restored.state.hp,33);
  assert.equal(restored.destructibles[0].destroyed,true);assert.equal(restored.lootSites[0].availableAt,50);assert.equal(restored.state.field.boss.status,'defeated');assert.equal(restored.state.field.objectives['reactor-west-grid'],true);
  assert.equal(restored._sequence,snapshot.sequence);restored.update(.05);assert.equal(restored.state.hp,33);
});
