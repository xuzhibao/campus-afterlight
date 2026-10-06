import fs from 'node:fs';
import {MudGame} from '../src/mud-engine.js';
import {GameSimulation} from '../src/simulation.js';
import {createExpansionMap} from '../src/expansion-maps.js';
import {EXPEDITION_MODES} from '../src/rpg-systems.js';

function role(seed){
 const g=new MudGame({now:100000,seed});Object.assign(g.state,{level:5,roomId:'gate',credits:150,reputation:20,specialization:'survival'});
 for(const skill of Object.values(g.state.skills))skill.level=5;
 Object.assign(g.state.inventory,{scrap:35,circuit:8,medkit:6,ration:10,access:2});Object.assign(g.state.facilities,{medical:1,workshop:1,grid:1});
 g.state.story.claimed=g.getObjectives().filter(o=>o.chapter<=2).map(o=>o.id);return g;
}
function capture(g){return {credits:g.state.credits,kills:g.state.total.kills,medkit:g.state.inventory.medkit||0,ration:g.state.inventory.ration||0,scrap:g.state.inventory.scrap||0,circuit:g.state.inventory.circuit||0,gear:g.state.gearBag.length,access:g.state.inventory.access||0,core:g.state.inventory.core||0,deaths:g.state.total.deaths||0};}
function diff(g,b){const a=capture(g);return Object.fromEntries(Object.keys(a).map(k=>[k,a[k]-b[k]]));}
function live({seed,manual=false,mode='patrol',seconds=600}){
 const g=role(seed);g.configureExpedition({zone:'outskirts',mode});g.startActivity('patrol');
 const sim=new GameSimulation({...createExpansionMap('outskirts').data,mode:'field',bounds:42,seed});sim.start();sim.state.auto=true;sim._waveAt=Infinity;sim._spawn=3;sim.consumeEvents();
 const before=capture(g);let stopped=null;
 for(let t=0;t<seconds;t+=.1){
  g.advance(.1,{externalCombat:true});sim.applyCombatStats(g.getCombatStats());sim.setFieldPolicy(g.state.expedition);sim.state.maxHp=g.state.maxHp;sim.state.hp=g.state.hp;sim.state.resources=g.state.inventory.scrap||0;
  if(manual){
   const terminal=sim.fieldSystems.rules.terminals.find(o=>!sim.state.field.objectives[o.id]);
   if(terminal&&t%5<.1)sim.setDestination(terminal);
   if(terminal&&Math.hypot(terminal.x-sim.state.player.x,terminal.z-sim.state.player.z)<4.5)sim.interact();
   const warning=sim.state.field.warnings.find(w=>Math.hypot((w.x||0)-sim.state.player.x,(w.z||0)-sim.state.player.z)<5);
   if(warning)sim.dash(sim.state.player.x-warning.x,sim.state.player.z-warning.z);
   if(sim.state.enemies.length>=3&&sim.state.resources>=4)sim.placeTrap();
  }
  sim.update(.1);g.state.inventory.scrap=sim.state.resources;g.applyWorldHealth(sim.state.hp);
  if(g.state.expedition.autoHeal&&g.state.hp<g.state.maxHp*.45&&(g.state.inventory.medkit||0)>0)g.use('medkit');
  let retreated=false;
  for(const event of sim.consumeEvents()){
   const eventId=event.sessionId+':'+event.sequence;
   if(event.type==='kill')g.rewardWorldKill({type:event.enemyType,zone:'outskirts',eventId,elite:event.elite,boss:event.boss});
   if(event.type==='objective')g.recordObjective({...event,zone:'outskirts',eventId});
   if(event.type==='retreat'&&event.reason==='arrived')retreated=true;
  }
  if(sim.state.phase==='dead'||retreated){stopped={at:Math.round(t),reason:retreated?'safe retreat':'rescue'};break;}
 }
 return {kind:manual?'scripted-intervention':'online-auto',seed,mode,windowSeconds:seconds,net:diff(g,before),stopped};
}
function offline(mode,seed=31){const g=role(seed);g.configureExpedition({zone:'outskirts',mode});g.startActivity('patrol');const before=capture(g),saved=g.exportSave(100000),next=new MudGame({save:saved,now:100000+3600000});return {kind:'offline',mode,windowSeconds:3600,net:diff(next,before),fallback:next.state.risk.safeRecovery,report:next.getOfflineReport()};}
function dungeon(first){const g=role(31);g.state.roomId='stadium';g.state.journal.firstDungeon=!first;if(!first)g.state.journal.claimedDungeonWeeks.push('w0');const before=capture(g),p=g.prepareDungeon();if(!p.ok)throw new Error(p.message);const result=g.resolveDungeon({token:p.token,won:true,kills:30,time:300});return {kind:first?'dungeon-first':'dungeon-repeat',windowSeconds:300,net:diff(g,before),first:result.first,weekly:result.weekly};}
const previews=EXPEDITION_MODES.map(m=>{const g=role(31);g.configureExpedition({zone:'outskirts',mode:m.id});return g.getExpeditionPreview();});
const results={fixture:'Lv5, skills5, survival, medical/workshop/grid1, medkit6/ration10, credits150',previews,live:[31,41,51].flatMap(seed=>[live({seed}),live({seed,manual:true})]),offline:EXPEDITION_MODES.map(m=>offline(m.id)),dungeon:[dungeon(true),dungeon(false)]};
fs.mkdirSync('output/economy',{recursive:true});fs.writeFileSync('output/economy/current.json',JSON.stringify(results,null,2));
console.log(JSON.stringify({live:results.live.map(({kind,seed,net,stopped})=>({kind,seed,net,stopped})),offline:results.offline.map(({mode,net,fallback})=>({mode,net,fallback})),dungeon:results.dungeon},null,2));
