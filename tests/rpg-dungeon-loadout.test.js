import test from 'node:test';
import assert from 'node:assert/strict';
import {MudGame} from '../src/mud-engine.js';
import {GameSimulation} from '../src/simulation.js';
import {dungeonRunFor,applyDungeonLoadout} from '../src/rpg-dungeon-loadout.js';

test('paid dungeon carries actual equipment, specialization, armor and current life before the first attack',()=>{
 const game=new MudGame({now:10000,seed:11});game.rewardWorldKill({boss:true,eventId:'loadout-test:1'});game.equipGear(game.state.gearBag[0].uid);game.state.specialization='engineering';game.state.hp=67;
 const stats=game.getCombatStats(),run=JSON.parse(JSON.stringify(dungeonRunFor(game,'valid-run'))),sim=new GameSimulation();
 assert.equal(applyDungeonLoadout(sim,run),true);assert.equal(sim.state.hp,67);assert.equal(sim.state.maxHp,stats.maxHp);assert.equal(sim.stats.damage,stats.damage);assert.equal(sim.stats.focus,'engineering');assert.equal(sim.damageReduction,stats.damageReduction);
 sim.start();assert.equal(sim.stats.damage,stats.damage);assert.equal(sim.state.hp,67);
});

test('free practice and old bridge records preserve the original survival parameters',()=>{
 const sim=new GameSimulation(),damage=sim.stats.damage,hp=sim.state.hp;assert.equal(applyDungeonLoadout(sim,null),false);assert.equal(applyDungeonLoadout(sim,{token:'old-run'}),false);assert.equal(sim.stats.damage,damage);assert.equal(sim.state.hp,hp);
});

test('a fresh survival run can reapply the same loadout without multiplying its stats',()=>{
 const game=new MudGame({now:10000}),run=dungeonRunFor(game,'repeat-run'),sim=new GameSimulation();applyDungeonLoadout(sim,run);const damage=sim.stats.damage;sim.restart();applyDungeonLoadout(sim,run);assert.equal(sim.stats.damage,damage);
});
