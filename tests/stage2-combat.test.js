import test from 'node:test';
import assert from 'node:assert/strict';
import { SimEngine, FIXED_DT } from '../src/ember/core/sim-engine.js';
import { CommandQueue } from '../src/ember/core/command-queue.js';
import { blueprintStats, BLUEPRINTS } from '../src/ember/core/blueprint-system.js';
import { resolveDamage } from '../src/ember/core/combat-math.js';
import data from '../public/ember-campus/data/factions.json' with {type:'json'};

const F='freeband',I='ironhearth';
function arena(side=F) {
  const foe=side===F?I:F;
  const nav={width:64,height:24,origin:[0,0],cell:1,grid:new Uint8Array(64*24)};
  const map={nav,mapId:'court',factions:{},units:{},structures:{},powerGraph:{nodes:[],edges:[]}};
  function addUnit(factionId,id,kind,x,z,patch={}) {
    const base=structuredClone(data.factions[factionId].units[kind]);
    return map.units[id]={...base,maxHp:base.hp,id,kind,factionId,x,z,...patch};
  }
  function build(id,kind,x,z,patch={},factionId=side) {
    const root=kind==='substation';
    map.powerGraph.nodes.push({id,factionId,root,production:root?100:0,load:root?0:10,x,z,structureId:id});
    return map.structures[id]={id,kind,hp:100,maxHp:100,factionId,x,z,...patch};
  }
  for (const factionId of [side,foe]) {
    const {traits}=data.factions[factionId];
    map.factions[factionId]={type:factionId===side?'human':'local_ai',traits,heroEntityId:factionId,
      diplomacy:{[factionId===side?foe:side]:'hostile'}};
  }
  addUnit(side,side,'hero',4.5,10.5);
  addUnit(foe,foe,'hero',43.5,10.5,{shield:100});
  build('home','substation',2.5,10.5);
  build('r1','relay',16.5,10.5);
  build('r2','relay',30.5,10.5);
  build('away','substation',60.5,10.5,{},foe);
  return {map,side,foe,addUnit,build};
}

function play({map,side,foe}) {
  const sim=new SimEngine({map,seed:2042});
  assert.ok(sim.queue instanceof CommandQueue);
  const view=(f=side)=>sim.snapshot(f);
  const hero=()=>view().entities.units[side];
  let seq=0,tick=0;
  function send(payload,actorId=side,type='HERO_CONTROL',factionId=actorId) {
    const r=sim.queue.enqueue({seq:++seq,tick:tick+1,payload,type,actorId,factionId});
    assert.equal(r.ok,true,JSON.stringify(r));
  }
  function step(n=1) {
    let reply;
    for(let i=0;i<n;i++){reply=sim.step(FIXED_DT);tick=reply.tick;}
    return reply.results;
  }
  send({moveVec:{x:0,z:0}});
  send({moveVec:{x:0,z:0}},foe);
  assert.deepEqual(step().map(r=>r.ok),[true,true]);
  return {sim,send,step,view,hero};
}
const resonance={castSlot:'R',aimPos:{x:43.5,z:10.5}};

test('a two-relay pulse amplifies once per powered bounce, obeys the audio ceiling and exposes only the sender for 4s',()=>{
  function run(audioMod) {
    const {send,view,step,hero}=play(arena());
    assert.equal(view(I).entities.units[F],undefined);
    send({...resonance,...(audioMod?{audioMod}:{})});
    assert.equal(step()[0].ok,true);
    const seen=view(I).entities.units[F];
    assert.equal(seen.id,F);
    assert.equal(seen.path,undefined);
    assert.equal(seen.energy,undefined);
    const victim=view(I).entities.units[I];
    assert.ok(Math.abs(victim.shield-(100-35*1.2*1.2*1.6))<1e-8);
    assert.equal(victim.slowTicks,40);
    assert.equal(hero().cooldowns.R,400);
    assert.equal(hero().energy,50);
    assert.equal(view().entities.effects.filter(a=>a.kind==='sonic_wave').length,3);
    send(resonance);assert.equal(step()[0].code,'COOLDOWN');
    step(78);assert.ok(view(I).entities.units[F]);
    step();assert.equal(view(I).entities.units[F],undefined);
    assert.equal(view(I).entities.units[I].slowTicks,0);
    return view();
  }
  assert.deepEqual(run(),run({rms:999,band:'bass',beat:true}));
});

test('broken or occluded relay path and invalid audio never spend energy or reveal a hidden opponent',()=>{
  for(const change of [
    m=>m.powerGraph.nodes.splice(1,1),
    m=>{m.nav.grid[10*64+22]=2;},
    m=>{m.structures.r2.factionId=I;m.powerGraph.nodes[2].factionId=I;}
  ]) {
    const a=arena();change(a.map);
    const {sim,send,step,hero,view}=play(a);
    const malformed={...resonance,audioMod:{rms:NaN,band:'bass',beat:false}};
    assert.equal(sim.queue.enqueue({seq:4,tick:2,actorId:F,factionId:F,type:'HERO_CONTROL',payload:malformed}).ok,false);
    send(resonance);assert.equal(step()[0].ok,false);
    assert.equal(hero().energy,100);
    assert.equal(hero().cooldowns.R,0);
    assert.equal(view(I).entities.units[F],undefined);
    assert.equal(view(I).entities.effects.length,0);
  }
});

test('Zhou Li drains non-core power for exactly 160 ticks and temporary shields expire without absorbing later repairs',()=>{
  const a=arena(I);
  const {send,step,view,hero}=play(a);
  send({castSlot:'R',aimPos:{x:4.5,z:10.5}});
  assert.equal(step()[0].ok,true);
  assert.equal(view().entities.structures.home.powered,true);
  assert.equal(view().entities.structures.r1.powered,false);
  assert.equal(hero().shield,130);
  assert.equal(hero().overdriveTicks,160);
  assert.equal(hero().overdriveRate,1.5);
  send({castSlot:'E'});assert.equal(step()[0].ok,true);
  assert.equal(hero().shield,150);
  step(158);
  assert.equal(hero().overdriveTicks,1);
  assert.equal(view().entities.structures.r1.powered,false);
  step();
  assert.equal(view().entities.structures.r1.powered,true);
  assert.equal(hero().shield,70);
  assert.equal(hero().overdriveTicks,0);
});

test('an aimed shot and direct focus use the same armour formula; no fire through walls, no double charge',()=>{
  const a=arena(I);
  const victim=a.map.units[F];
  Object.assign(victim,{x:12.5,shield:0});
  a.map.nav.grid[10*64+1]=2;
  const {send,step,view,hero}=play(a);
  const shot={castSlot:'Q',aimPos:{x:12.5,z:10.5}};
  send(shot);send(shot);
  assert.deepEqual(step().map(r=>r.ok),[true,false]);
  const hit=resolveDamage(hero(),victim,{kind:'kinetic',damage:hero().skills.Q.damage});
  assert.equal(view(F).entities.units[F].hp,hit.hp);
  assert.equal(hero().energy,88);
  send({order:'attack_move',unitIds:[I],targetId:F},I,'UNIT_ORDER');
  assert.equal(step()[0].ok,true);
  const basic=resolveDamage(hero(),{...victim,hp:hit.hp},{kind:'kinetic',damage:hero().damage});
  assert.equal(view(F).entities.units[F].hp,basic.hp);
  send({castSlot:'Shift',aimPos:{x:.5,z:10.5}});
  assert.equal(step()[0].ok,false);
  assert.equal(hero().x,4.5);
  send({castSlot:'Shift',aimPos:{x:26.5,z:10.5}});
  assert.equal(step()[0].ok,true);
  assert.equal(hero().x,10.5);
});

test('falling hero loses direct controls, freezes for 500 ticks and deploys at its own nearest powered root',()=>{
  const a=arena(I);
  Object.assign(a.map.units[F],{x:12.5,shield:0,hp:1});
  const {send,step,view}=play(a);
  send({castSlot:'Q',aimPos:{x:12.5,z:10.5}});step();
  assert.equal(view(F).factions[F].controlMode,'macro');
  assert.equal(view(F).entities.units[F].respawnTicks,500);
  send({moveVec:{x:1,z:0}},F);
  assert.equal(step()[0].ok,false);
  step(498);
  assert.equal(view(F).entities.units[F].respawnTicks,1);
  assert.equal(view(F).entities.units[F].hp,0);
  step();
  const h=view(F).entities.units[F];
  assert.equal(h.x,60.5);
  assert.equal(h.hp,h.maxHp);
  assert.equal(h.respawnTicks,0);
});

test('changing delivery on a live powered turret changes hit count; sound trigger waits for a live pulse',()=>{
  for (const [trigger,delivery,count] of [['auto','direct',1],['auto','chain',3],['sonic','chain',0]]) {
    const a=arena();
    const blueprint={...BLUEPRINTS.standards.turret,trigger,delivery};
    const rated=blueprintStats(blueprint);
    a.build('t','turret',11.5,8.5,{blueprint});
    for(let i=0;i<4;i++) a.addUnit(I,'target'+i,'vanguard',15.5+i,8.5,{shield:0,damage:0});
    const {view,send,step}=play(a);
    const struck=()=>Object.values(view(I).entities.units).filter(u=>u.hp<u.maxHp).length;
    assert.equal(struck(),count);
    if(trigger==='sonic') {
      send(resonance);assert.equal(step()[0].ok,true);
      assert.equal(struck(),rated.maxTargets);
    }
  }
});

test('high and sustain presets change the timed combat result without exceeding the legal pulse budget',()=>{
  function run(band) {
    const {send,step,view,hero}=play(arena());
    send({...resonance,audioMod:{rms:1,beat:true,band}});
    assert.equal(step()[0].ok,true);
    const first=100-view(I).entities.units[I].shield;
    step(3);
    assert.equal(100-view(I).entities.units[I].shield,first);
    step();
    const last=100-view(I).entities.units[I].shield;
    assert.equal(hero().cooldowns.R,396);
    assert.equal(view(I).entities.units[F].pendingPulse,undefined);
    return {first,last,shield:hero().shield};
  }
  const bass=run('bass'), echo=run('high'), sustained=run('sustain');
  assert.equal(bass.first,bass.last);
  assert.ok(echo.first<echo.last && echo.last<=bass.last);
  assert.ok(sustained.shield>echo.shield && sustained.last<bass.last);
});

test('drawing the reticle back to the hero releases direct focus without cancelling movement or switching modes',()=>{
  const a=arena(I);
  Object.assign(a.map.units[F],{x:12.5,shield:0});
  const {hero,send,step,view}=play(a);
  send({order:'attack_move',unitIds:[I],targetId:F},I,'UNIT_ORDER');
  assert.ok(step()[0].ok);
  const first=view(F).entities.units[F].hp;
  assert.equal(hero().focusId,F);
  send({moveVec:{x:0,z:1}});
  send({aimPos:{x:hero().x,z:hero().z}});
  step(hero().attackTicks+1);
  assert.equal(hero().focusId,undefined);
  assert.equal(view().factions[I].controlMode,'hero');
  assert.ok(hero().z>10.5);
  assert.equal(view(F).entities.units[F].hp,first);
});
