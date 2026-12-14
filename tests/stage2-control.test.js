import test from 'node:test';
import assert from 'node:assert/strict';
import { SimEngine, FIXED_DT } from '../src/ember/core/sim-engine.js';
import { CommandQueue } from '../src/ember/core/command-queue.js';
import { tiledLineClear } from '../src/ember/tiled-campus.js';

function field() {
  const nav={width:64,height:32,cell:1,origin:[0,0],grid:new Uint8Array(64*32)};
  const units={}, factions={}, structures={}, nodes=[];
  for(const [factionId,other,x] of [['a','b',4.5],['b','a',54.5]]) {
    factions[factionId]={type:factionId==='a'?'human':'local_ai',heroEntityId:factionId,
      resources:{scrap:40}, diplomacy:{[other]:'hostile'}};
    for(const [suffix,kind,z] of [['','hero',4.5],['1','vanguard',7.5],['2','engineer',10.5],['3','logistics',13.5]]) {
      const id=factionId+suffix;
      units[id]={id,kind,factionId,x,z,hp:100,maxHp:100,speed:5};
    }
    const id=factionId+'-supply';
    structures[id]={id,factionId,x,z:16.5,hp:100,maxHp:100,kind:'substation'};
    nodes.push({id,structureId:id,factionId,root:true,production:100,load:0,x,z:16.5});
  }
  const zones={hub:{id:'hub',x:9.5,z:7.5,captureTicks:60,captureRadius:2,
    captureProgress:0,ownerFactionId:null,powered:false,production:80}};
  return {nav,units,factions,structures,powerGraph:{nodes,edges:[]},zones,mapId:'test'};
}

function match(map=field()) {
  const e=new SimEngine({map,seed:2042});
  assert.ok(e.queue instanceof CommandQueue);
  let seq=0;
  return {e, send(type,payload,actorId='a',factionId='a') {
    const cmd={type,actorId,factionId,seq:++seq,payload,tick:e.snapshot().meta.tick+1};
    return e.queue.enqueue(cmd);
  }};
}
const go=(unitIds,x,z,queue=false)=>({order:'move',unitIds,targetPos:{x,z},queue});
function step(engine,n=1) { for(let i=0;i<n;i++) engine.step(FIXED_DT); }
const enter={moveVec:{x:0,z:0}};

test('both seats aim and move at 20 Hz without double-speed diagonals or shared input state',()=>{
  const {e,send}=match(), p={moveVec:{x:1,z:1},aimPos:{x:8,z:3}};
  assert.equal(send('HERO_CONTROL',p).ok,true);
  assert.equal(send('HERO_CONTROL',{moveVec:{x:-1,z:0}},'b','b').ok,true);
  p.moveVec.z=-1;p.aimPos.z=-7;
  step(e,20);
  const a=e.snapshot('a'), b=e.snapshot('b');
  assert.equal(a.factions.a.controlMode,'hero');
  assert.equal(b.factions.b.controlMode,'hero');
  assert.deepEqual(a.entities.units.a.aimPos,{x:8,z:3});
  assert.ok(Math.abs(a.entities.units.a.x-4.5-5/Math.sqrt(2))<1e-8);
  assert.ok(Math.abs(a.entities.units.a.z-4.5-5/Math.sqrt(2))<1e-8);
  assert.equal(b.entities.units.b.x,49.5);
  assert.equal(a.entities.units.b,undefined);
  assert.equal(b.entities.units.a,undefined);
  assert.equal(a.factions.b,undefined);
  send('HERO_CONTROL',enter);step(e,8);
  assert.equal(e.snapshot().entities.units.a.x,a.entities.units.a.x);
});

test('direct mode suspends only hero route and restores it from current feet after a wall detour',()=>{
  const map=field();
  for(let j=6;j<11;j++)map.nav.grid[j*64+9]=2;
  const {e,send}=match(map);
  send('UNIT_ORDER',go(['a','a1'],18.5,4.5));
  send('UNIT_ORDER',go(['a','a1'],20.5,5.5,true));
  step(e,2);
  const paths=e.snapshot().entities.units.a.path;
  const squadEnd=e.snapshot().entities.units.a1.path.at(-1);
  assert.ok(Math.hypot(squadEnd[0]-20.5,squadEnd[1]-5.5)>1);
  send('HERO_CONTROL',{moveVec:{x:0,z:1}});step(e,12);
  const held=e.snapshot('a');
  assert.deepEqual(held.entities.units.a.path,paths);
  assert.equal(held.entities.units.a.z,7.5);
  assert.ok(held.entities.units.a1.x>5.5);
  send('HERO_CONTROL',{});
  let prev=[5,7.5];
  for(let i=0;i<100;i++) {
    step(e); const hero=e.snapshot('a').entities.units.a;
    assert.ok(tiledLineClear(map.nav,prev,[hero.x,hero.z]));
    assert.ok(Math.hypot(prev[0]-hero.x,prev[1]-hero.z)<=.25000001);
    prev=[hero.x,hero.z];
  }
  const result=e.snapshot('a');
  assert.equal(result.factions.a.controlMode,'macro');
  assert.deepEqual(prev,[20.5,5.5]);
  assert.deepEqual([result.entities.units.a1.x,result.entities.units.a1.z],squadEnd);
});

test('blocked direct input cannot cross a wall; malformed, dead, hostile and mixed orders do not mutate',()=>{
  const map=field();map.units.b.hp=0;
  for(let j=0;j<32;j++)map.nav.grid[j*64+6]=2;
  const {e,send}=match(map);
  for(const p of [{moveVec:{x:NaN,z:0}},{aimPos:{x:Infinity,z:1}},{controlMode:'hero'},{castSlot:'F'}]) {
    assert.equal(send('HERO_CONTROL',p).ok,false);
  }
  send('HERO_CONTROL',enter,'a1');
  send('HERO_CONTROL',enter,'b','b');
  send('HERO_CONTROL',enter,'b','a');
  send('UNIT_ORDER',go(['a1','b1'],3.5,8.5));
  send('HERO_CONTROL',{moveVec:{x:1,z:0},aimPos:{x:5.5,z:3.5}});
  assert.deepEqual(e.step().results.map(r=>r.ok),[false,false,false,false,true]);
  step(e,20);
  const units=e.snapshot().entities.units;
  assert.ok(units.a.x<6&&units.a.x>5);
  assert.deepEqual(units.a1.path,[]);
  assert.equal(e.snapshot().factions.b.controlMode,'macro');
});

test('quick squad follow and retreat are direct-only and leave the remote team alone',()=>{
  const {e,send}=match();
  send('SQUAD_QUICK_ORDER',{order:'follow_hero'});
  send('HERO_CONTROL',{moveVec:{x:1,z:0}});
  send('SQUAD_QUICK_ORDER',{order:'follow_hero'});
  send('SQUAD_QUICK_ORDER',{order:'focus_target',targetId:'b'});
  assert.deepEqual(e.step().results.map(r=>r.ok),[false,true,true,false]);
  step(e,60);
  const {units}=e.snapshot().entities;
  for(const id of ['a1','a2','a3'])assert.ok(Math.hypot(units.a.x-units[id].x,units.a.z-units[id].z)<5);
  assert.equal(units.b1.x,54.5);
  send('SQUAD_QUICK_ORDER',{order:'retreat_safe'});
  send('HERO_CONTROL',{});step(e,100);
  for(const id of ['a1','a2','a3']) {
    const unit=e.snapshot().entities.units[id];
    assert.ok(Math.hypot(unit.x-4.5,unit.z-16.5)<4);
  }
});

test('capture needs presence, LOS and 60 uninterrupted ticks; unseen zone changes stay private',()=>{
  const map=field();map.units.a1.x=9.5;map.units.b1.x=10.5;
  const {e,send}=match(map);
  send('UNIT_ORDER',{unitIds:['a1'],order:'capture',targetId:'hub'});
  step(e,10);
  assert.equal(e.snapshot().map.zones.hub.captureProgress,0);
  send('UNIT_ORDER',go(['b1'],49.5,7.5),'b1','b');
  for(let i=0;i<30&&!e.snapshot().map.zones.hub.captureProgress;i++)step(e);
  assert.equal(e.snapshot().map.zones.hub.captureProgress,1/60);
  step(e,58);
  assert.equal(e.snapshot().map.zones.hub.ownerFactionId,null);
  step(e);
  const done=e.snapshot('a');
  assert.equal(done.map.zones.hub.captureProgress,1);
  assert.equal(done.map.zones.hub.ownerFactionId,'a');
  assert.equal(done.factions.a.resources.powerProduced,180);
  step(e,120);
  assert.notEqual(e.snapshot('b').map.zones.hub.ownerFactionId,'a');
  assert.equal(e.snapshot('b').factions.b.resources.powerProduced,100);
});

test('engineer repairs only own damaged installations, spends only while in reach and respects queue order',()=>{
  const map=field();
  Object.assign(map.units.a2,{repairRange:2,repairRate:20,repairScrap:2});
  map.structures['a-supply'].hp=90;
  const {e,send}=match(map);
  send('UNIT_ORDER',{unitIds:['a1'],order:'repair',targetId:'a-supply'});
  send('UNIT_ORDER',{unitIds:['a2'],order:'repair',targetId:'a-supply'});
  send('UNIT_ORDER',go(['a2'],4.5,4.5,true));
  assert.deepEqual(e.step().results.map(r=>r.ok),[false,true,true]);
  assert.equal(e.snapshot().factions.a.resources.scrap,40);
  step(e,88);
  const end=e.snapshot();
  assert.equal(end.entities.structures['a-supply'].hp,100);
  assert.equal(end.factions.a.resources.scrap,39);
  assert.equal(end.entities.units.a2.z,4.5);
});

test('beacon allocation is host-independent, owner-only, 10-unit stepped and frozen for 600 ticks',()=>{
  const map=field();
  map.beacon={ownerFactionId:'b',totalCompute:100,alloc:{lifeSupport:40,overdrive:30,beacon:30},cooldownTicks:0,decayProgress:0};
  const {e,send}=match(map);
  const plan={lifeSupport:20,overdrive:60,beacon:20};
  const allocate=p=>send('ALLOCATE_BEACON',p,'b','b');
  send('ALLOCATE_BEACON',plan);
  allocate({...plan,lifeSupport:21,beacon:19});
  allocate({...plan,overdrive:80});
  allocate({...plan,beacon:-10,lifeSupport:50});
  allocate(plan);
  allocate(map.beacon.alloc);
  assert.deepEqual(e.step().results.map(r=>r.ok),[false,false,false,false,true,false]);
  assert.equal(e.snapshot().beacon.cooldownTicks,600);
  assert.deepEqual(e.snapshot().beacon.alloc,plan);
  send('SET_PAUSED',{paused:true});step(e,5);
  assert.equal(e.snapshot().beacon.cooldownTicks,600);
  send('SET_PAUSED',{paused:false});step(e,598);
  allocate(map.beacon.alloc); assert.equal(e.step().results[0].code,'COOLDOWN');
  assert.equal(e.snapshot().beacon.cooldownTicks,1);
  allocate(map.beacon.alloc); assert.equal(e.step().results[0].ok,true);
  assert.deepEqual(e.snapshot().beacon.alloc,map.beacon.alloc);
});

test('a four-unit move keeps one precise anchor, spreads the squad and never displaces a slot through a blocked flank',()=>{
  function play(narrow) {
    const map=field();
    if(narrow) for(let j=0;j<map.nav.height;j++)for(let i=11;i<34;i++) {
      if(j!==10 || i>20) map.nav.grid[j*64+i]=2;
    }
    const {e,send}=match(map);
    assert.ok(send('UNIT_ORDER',go(['a','a1','a2','a3'],20.5,10.5)).ok);
    assert.equal(e.step().results[0].ok,true);
    const orders=Object.values(e.snapshot('a').entities.units);
    const ends=orders.map(u=>u.path.at(-1));
    assert.deepEqual(ends[0],[20.5,10.5]);
    for(const end of ends)assert.ok(tiledLineClear(map.nav,ends[0],end));
    step(e,165);
    const endPositions=Object.values(e.snapshot('a').entities.units).map(u=>[u.x,u.z]);
    assert.deepEqual(endPositions,ends);
    return new Set(ends.map(String)).size;
  }
  assert.equal(play(false),4);
  assert.ok(play(true)<4);
});

test('an aim update already in transit cannot steal control after an explicit handoff',()=>{
  const {send,e}=match();
  send('HERO_CONTROL',enter);
  send('HERO_CONTROL',{});
  send('HERO_CONTROL',{aimPos:{x:7.5,z:3.5}});
  assert.deepEqual(e.step().results.map(r=>r.ok),[true,true,false]);
  assert.equal(e.snapshot('a').factions.a.controlMode,'macro');
});
