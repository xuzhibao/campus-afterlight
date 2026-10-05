import test from 'node:test';
import assert from 'node:assert/strict';
import { GameSimulation } from '../src/simulation.js';

function quiet(options={}) {
  const game=new GameSimulation(options);game.start();game.state.enemies=[];
  game._spawn=Infinity;game._waveAt=Infinity;return game;
}
function advance(game,seconds,input={}) {
  for(let t=0;t<seconds-1e-8;t+=0.05){game.update(Math.min(.05,seconds-t),input);if(game.state.phase==='upgrade')game.chooseUpgrade(game.state.upgrades[0].id);}
}
function enemy(x,z,hp=200) {return {id:900,x,z,hp,maxHp:hp,speed:0,radius:.7,damage:12,cooldown:0,type:'zombie'};}

test('dash consumes stamina once, evades contact and respects collision and cooldown',()=>{
  const game=quiet({spawn:{x:0,z:0},obstacles:[{x:4,z:0,w:1,d:20}]});
  game.state.enemies=[enemy(0,0)];const hp=game.state.hp;
  assert.equal(game.dash(1,0),true);assert.equal(game.state.stamina,78);
  assert.equal(game.dash(1,0),false);advance(game,.2);
  assert.equal(game.state.hp,hp);assert.ok(game.state.player.x<=2.71);assert.ok(game.state.player.x>2);
  game.state.enemies=[];advance(game,3);assert.equal(game.dash(0,1),true);
});
test('dash cannot activate with insufficient stamina, invalid direction or paused time',()=>{
  const game=quiet();game.state.stamina=21;assert.equal(game.dash(1,0),false);
  game.state.stamina=100;assert.equal(game.dash(0,0),false);assert.equal(game.dash(Infinity,0),false);
  game.togglePause();assert.equal(game.dash(1,0),false);assert.equal(game.placeTrap(),false);
});
test('trap arms after a delay and applies one area hit and slow, excluding enemies behind a wall',()=>{
  const game=quiet({spawn:{x:0,z:0},obstacles:[{x:3,z:0,w:.2,d:8}]});
  game.stats.damage=0;game.stats.rangeDamage=0;game.state.resources=10;
  game.state.enemies=[enemy(1,0),{...enemy(4,0),id:901}];
  assert.equal(game.placeTrap(),true);assert.equal(game.state.resources,6);
  advance(game,.4);assert.equal(game.state.traps.length,1);assert.equal(game.state.enemies[0].hp,200);
  advance(game,.3);assert.equal(game.state.traps.length,0);assert.equal(game.state.enemies[0].hp,166);
  assert.ok(game.state.enemies[0].slow>3.8);assert.equal(game.state.enemies[1].hp,200);
  advance(game,.5);assert.equal(game.state.enemies[0].hp,166);
  assert.equal(game.consumeEvents().filter(e=>e.type==='trapTriggered').length,1);
});
test('trap kills award normal drops once, and slow makes pursuers move more slowly',()=>{
  const game=quiet({spawn:{x:0,z:0}});game.stats.damage=0;game.stats.rangeDamage=0;
  game.state.enemies=[enemy(2.3,0,10)];game.placeTrap();advance(game,.65);
  assert.equal(game.state.kills,1);assert.equal(game.state.enemies.length,0);
  assert.equal(game.consumeEvents().filter(e=>e.type==='kill').length,1);
  const normal=quiet({spawn:{x:0,z:0}}), slowed=quiet({spawn:{x:0,z:0}});
  for(const g of [normal,slowed]){g.stats.damage=0;g.stats.rangeDamage=0;g.state.enemies=[{...enemy(15,0),speed:4}];}
  slowed.state.enemies[0].slow=4;advance(normal,1);advance(slowed,1);
  assert.ok(slowed.state.enemies[0].x>normal.state.enemies[0].x+2);
});
test('trap cooldown, maximum count, expiry and pause keep crafting bounded',()=>{
  const game=quiet();game.state.resources=40;
  assert.equal(game.placeTrap(),true);assert.equal(game.placeTrap(),false);
  advance(game,8.1);assert.equal(game.placeTrap(),true);
  advance(game,8.1);assert.equal(game.placeTrap(),true);
  advance(game,8.1);assert.equal(game.placeTrap(),false);
  game.togglePause();const before=JSON.stringify(game.state.traps);advance(game,3);assert.equal(JSON.stringify(game.state.traps),before);
  game.togglePause();advance(game,11);assert.equal(game.placeTrap(),true);
});
test('different supply types offer distinct recovery and material benefits',()=>{
  for(const kind of ['medical','food','tools']){
    const game=quiet({lootSites:[{id:kind,x:0,z:12,kind}]});game.state.hp=50;game.state.hunger=40;game.state.stamina=30;
    game.interact();const event=game.consumeEvents().find(e=>e.type==='loot');
    assert.equal(game.state.resources,6+event.amount);assert.equal(event.kind,kind);
    assert.equal(game.state.hp,kind==='medical'?72:50);
    assert.equal(game.state.hunger,kind==='food'?90:58);
    assert.equal(game.state.stamina,kind==='food'?60:30);
    if(kind==='tools')assert.ok(event.amount>=6);
  }
});
test('exploration reward requires distinct sites and cannot be farmed by refreshing one box',()=>{
  const game=quiet({lootSites:[0,1,2,3].map(i=>({id:`s${i}`,x:i,z:12}))});game.state.hp=50;
  game.interact();game._interact=0;game.lootSites[0].availableAt=0;game.interact();
  assert.equal(game.state.explored,1);assert.equal(game.state.missions.explore,false);
  for(const i of [1,2,3]){game._interact=0;game.lootSites.forEach((site,n)=>site.availableAt=n===i?0:Infinity);game.interact();}
  assert.equal(game.state.explored,4);assert.equal(game.state.missions.explore,true);assert.equal(game.state.hp,70);
  assert.equal(game.state.xp,43);assert.equal(game.consumeEvents().filter(e=>e.type==='mission').length,1);
});
test('salvage reward is paid once and restart clears missions and all active skills',()=>{
  const game=quiet({destructibles:[0,1,2].map(i=>({id:i,x:i,z:14,hp:10}))});
  for(let i=0;i<3;i++){game._smash=0;game.smash();}
  assert.equal(game.state.missions.salvage,true);assert.equal(game.state.resources,16);
  assert.equal(game.consumeEvents().filter(e=>e.type==='mission').length,1);
  game.dash(1,0);game.placeTrap();game.restart();assert.deepEqual(game.state.missions,{explore:false,salvage:false});
  assert.equal(game.state.traps.length,0);assert.equal(game.state.dashTime,0);assert.equal(game.state.dashCooldown,0);
});
test('wave warning fires once five seconds before the next wave and nearest loot matches interaction',()=>{
  const game=quiet({lootSites:[{id:'far',x:4,z:12},{id:'near',x:1,z:12}]});game._waveAt=25;
  assert.equal(game.nearbyLoot().id,'near');game.interact();assert.equal(game.lootSites[1].looted,true);
  advance(game,24);assert.equal(game.consumeEvents().filter(e=>e.type==='waveWarning').length,1);
  assert.ok(game.state.nextWaveIn<1.01);advance(game,1.1);assert.equal(game.state.wave,2);
});
test('a stationary dash retreats away from the current attack facing',()=>{
  const game=quiet({spawn:{x:0,z:0}});game.state.player.angle=Math.PI/2;
  game.dash();advance(game,.22);assert.ok(game.state.player.x<-5);assert.ok(Math.abs(game.state.player.z)<1e-6);
});
test('skill upgrades affect the next craft and dash without granting free consumables',()=>{
  const game=quiet();game.state.phase='upgrade';game.state.upgrades=[{id:'engineer'}];game.chooseUpgrade('engineer');
  assert.equal(game.stats.trapMultiplier,1.4);assert.equal(game.stats.trapSlow,5);
  game.placeTrap();assert.ok(Math.abs(game.state.trapCooldown-6.8)<1e-6);assert.equal(game.state.resources,2);
  game.state.phase='upgrade';game.state.upgrades=[{id:'evasion'}];game.chooseUpgrade('evasion');
  game.dash(1,0);assert.ok(Math.abs(game.state.dashCooldown-2.4)<1e-6);assert.ok(Math.abs(game.state.stamina-81.3)<1e-6);
});
