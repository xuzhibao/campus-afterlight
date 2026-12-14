import test from 'node:test';
import assert from 'node:assert/strict';
import { SimEngine, FIXED_DT } from '../src/ember/core/sim-engine.js';
import { CommandQueue } from '../src/ember/core/command-queue.js';
import { WorldState } from '../src/ember/core/world-state.js';
import { tiledLineClear } from '../src/ember/tiled-campus.js';

function site() {
  const nav = {width: 64, height: 16, cell: 1, origin: [0, 0], grid: new Uint8Array(1024)};
  const units = {
    a: {id:'a', kind:'engineer', factionId:'f', x:2.5,z:4.5,hp:80,speed:5},
    b: {id:'b', kind:'engineer', factionId:'g', x:57.5,z:4.5,hp:80,speed:5}
  };
  const factions = {f:{type:'human',resources:{scrap:10}},g:{type:'local_ai'}};
  return {nav, mapId:'field', units, factions, structures:{}, powerGraph:{nodes:[],edges:[]}};
}
const order = (seq, target, tick=1) => ({seq, tick, factionId:'f', actorId:'a', type:'UNIT_ORDER',
  payload:{unitIds:['a'],order:'move',targetPos:{x:target,z:4.5}}});
const pause = (seq,paused,tick=1) => ({...order(seq,0,tick),type:'SET_PAUSED',payload:{paused}});
const sim = (map=site()) => new SimEngine({map,seed:2042});
const advance = (engine,n) => {for(let i=0;i<n;i++) engine.step(FIXED_DT);};

test('20 Hz: authored seeds, immutable snapshots and no caller-owned references',()=>{
  const map = site(), engine=sim(map);
  assert.equal(FIXED_DT,0.05);
  assert.ok(new WorldState({map}).factions.f.fogGrid instanceof Uint8Array);
  assert.ok(engine.queue instanceof CommandQueue);
  const initial = engine.snapshot('f');
  assert.equal(initial.schemaVersion,3);
  assert.equal(initial.meta.seed,2042);
  assert.equal(initial.factions.f.fogGrid.length,1024);
  assert.throws(()=>{initial.factions.f.fogGrid[0]=55;},TypeError);
  assert.throws(()=>{initial.entities.units.a.x=99;},TypeError);
  assert.throws(()=>engine.step(0.1),RangeError);
  const cmd=order(1,12.5);
  assert.equal(engine.queue.enqueue(cmd).ok,true);
  map.units.a.x = 61; map.nav.grid.fill(2); cmd.payload.targetPos.x=61;
  advance(engine,20);
  assert.equal(engine.snapshot().entities.units.a.x,7.5);
  assert.equal(initial.entities.units.a.x,2.5);
  advance(engine,20);
  assert.equal(engine.snapshot().entities.units.a.x,12.5);
  assert.equal(engine.snapshot().meta.tick,40);
});

test('canonical execution order, deferred tick, incoming sequence replay and invalid inputs',()=>{
  function record(stream) {
    const engine=sim();
    const receipts=[];
    for(const cmd of stream) assert.ok(engine.enqueue(cmd).ok);
    assert.equal(engine.enqueue(order(2,4.5)).code,'DUPLICATE');
    assert.equal(engine.enqueue(order(8,4,0)).code,'STALE_TICK');
    assert.equal(engine.enqueue(order(-1,4)).ok,false);
    assert.equal(engine.enqueue(null).ok,false);
    receipts.push(engine.step());
    assert.deepEqual(receipts[0].results.map(r=>r.seq),[1,2]);
    assert.equal(engine.snapshot().entities.units.a.path.at(-1)[0],14.5);
    assert.equal(engine.enqueue(order(1,9,2)).ok,false);
    assert.equal(engine.enqueue(order(9,9,1)).ok,false);
    receipts.push(engine.step());
    assert.equal(receipts[1].results.length,0);
    receipts.push(engine.step());
    assert.equal(receipts[2].results[0].seq,3);
    return [receipts,engine.snapshot()];
  }
  const stream=[order(2,14.5),order(1,8.5),order(3,25.5,3)];
  assert.deepEqual(record(stream),record(stream.reverse()));
});

test('pause holds the authoritative clock; only the owning seat can resume',()=>{
  const e=sim();
  e.enqueue(pause(1,true));
  e.step();
  assert.equal(e.snapshot().meta.paused,true);
  const snapshot=e.snapshot();
  advance(e,100);
  assert.deepEqual(e.snapshot(),snapshot);
  e.enqueue({...pause(2,false),factionId:'g',actorId:'b'});
  assert.equal(e.step().results[0].ok,false);
  assert.equal(e.snapshot().meta.tick,0);
  e.enqueue(pause(3,false));
  assert.equal(e.step().tick,1);
});

test('rejects mixed-ownership groups atomically, blocked endpoints, bad actor, data and unknown orders',()=>{
  const map=site();
  map.nav.grid[4*64+16]=2;
  const engine=sim(map);
  const multi=order(1,9); multi.payload.unitIds.push('b');
  const rejected=[];
  for (const cmd of [multi,order(2,16.2),order(3,NaN),{...order(4,4),actorId:'b'},
    {...order(5,2),type:'NOT_A_COMMAND'},order(6,1e20),{...order(7,5),payload:null}]) {
    const registration=engine.enqueue(cmd);
    if(!registration.ok) rejected.push(registration);
  }
  const replies=engine.step().results.concat(rejected);
  assert.equal(replies.length,7);
  for(const result of replies) {
    assert.equal(result.ok,false);
    assert.ok(result.code&&result.message);
  }
  assert.equal(engine.snapshot().entities.units.a.x,2.5);
  assert.deepEqual(engine.snapshot().entities.units.a.path,[]);
});

test('move routes are not teleports; appended destinations round corners without crossing a wall',()=>{
  const map=site();
  for(let j=0;j<10;j++)map.nav.grid[64*j+8]=2;
  const engine=sim(map);
  const first=order(1,12.5),second=order(2,25.5); second.payload.queue=true;
  engine.enqueue(first); engine.enqueue(second);
  let previous=[2.5,4.5],reached=false;
  for(let n=0;n<180;n++){
    const receipt=engine.step();
    if(!n)assert.deepEqual(receipt.results.map(r=>r.ok),[true,true]);
    const {x,z,path}=engine.snapshot().entities.units.a;
    assert.ok(Math.hypot(x-previous[0],z-previous[1])<=0.25000001);
    assert.ok(tiledLineClear(map.nav,previous,[x,z]));
    if(!n)assert.ok(path.some(p=>p[0]===12.5&&p[1]===4.5));
    if(z>=10)reached=true;
    previous=[x,z];
  }
  assert.ok(reached);
  assert.deepEqual(previous,[25.5,4.5]);
  for(let j=10;j<16;j++)map.nav.grid[64*j+8]=2;
  const blocked=sim(map);blocked.enqueue(first);
  assert.equal(blocked.step().results[0].ok,false);
});

function gridMap(){
  const map=site();
  for(const [id,x,root] of [['a0',2.5,true],['b0',18.5,false],['c0',34.5,false]]) {
    map.powerGraph.nodes.push({id,factionId:'f',x,z:8.5,root,production:root?10:0,load:root?0:6,structureId:id});
    map.structures[id]={id,kind:root?'substation':'relay',factionId:'f',x,z:8.5,hp:200,scrapCost:12};
  }
  return map;
}
const remove = (seq,structureId,tick=1) => ({...order(seq,0,tick),type:'DEMOLISH_STRUCTURE',payload:{structureId}});

test('BFS ≤16 metres through a relay, load and 100 ticks of hold-up after a real queued cut',()=>{
  const engine=sim(gridMap());
  const start=engine.snapshot();
  assert.equal(start.map.powerGraph.edges.length,2);
  assert.equal(start.factions.f.resources.powerUsed,12);
  assert.equal(start.factions.f.resources.powerProduced,10);
  assert.equal(start.factions.f.powerRate,0.6);
  assert.ok(start.entities.structures.c0.powered);
  engine.enqueue(remove(1,'b0'));
  engine.enqueue(remove(2,'b0'));
  assert.deepEqual(engine.step().results.map(r=>r.ok),[true,false]);
  assert.equal(engine.snapshot().factions.f.resources.scrap,19);
  assert.equal(engine.snapshot().factions.f.powerRate,1);
  advance(engine,98);
  assert.equal(engine.snapshot().entities.structures.c0.powered,true);
  engine.step();
  assert.equal(engine.snapshot().entities.structures.c0.powered,false);
  assert.equal(engine.snapshot().entities.structures.c0.hp,200);
});

test('disconnected nodes never bootstrap from walls, a foreign grid or a >16m gap',()=>{
  for (const alter of [
    m=>{m.nav.grid[8*64+9]=2;},
    m=>{m.powerGraph.nodes[1].x+=0.001;},
    m=>{m.powerGraph.nodes[1].factionId='g';m.structures.b0.factionId='g';}
  ]) {
    const map=gridMap();alter(map);
    const e=sim(map); e.step();
    assert.equal(e.snapshot().entities.structures.c0.powered,false);
  }
});

test('fog uses radii at cell centres and a wall blocks hostile units and relay information',()=>{
  const m=site(); m.units.b.x=13.5; m.nav.grid[64*4+9]=2;
  const engine=sim(m); engine.step();
  const snap=engine.snapshot('f');
  assert.equal(snap.entities.units.b,undefined);
  assert.equal(snap.factions.g,undefined);
  assert.equal(snap.factions.f.fogGrid[4*64+13],0);
  for (const [kind,radius] of [['hero',22],['engineer',15]]) {
    const map=site();map.units.a.kind=kind;
    const grid=sim(map).snapshot('f').factions.f.fogGrid;
    assert.equal(grid[64*4+2+radius],2);
    assert.equal(grid[64*4+3+radius],0);
  }
  const relay=sim(gridMap()).snapshot('f').factions.f.fogGrid;
  assert.equal(relay[64*8+52],2);
  assert.equal(relay[64*8+53],0);
});

test('static structure shrouds remember only what was observed and vanish on rescout',()=>{
  const map=site();
  map.structures.depot={id:'depot',kind:'substation',x:3.5,z:4.5,hp:100,factionId:'g'};
  const e=sim(map);
  assert.equal(e.snapshot('f').entities.structures.depot.hp,100);
  e.enqueue(order(1,32.5));advance(e,120);
  const before=e.snapshot('f');
  assert.equal(before.factions.f.fogGrid[64*4+3],1);
  assert.ok(before.entities.structures.depot.lastSeenTick>=0);
  e.enqueue({...remove(1,'depot',121),actorId:'b',factionId:'g'});
  assert.ok(e.step().results[0].ok);
  assert.deepEqual(e.snapshot('f').entities.structures.depot,before.entities.structures.depot);
  e.enqueue(order(2,4.5,122));advance(e,120);
  assert.equal(e.snapshot('f').entities.structures.depot,undefined);
});

test('a future move survives the host pause / resume sequence even when it has the older seq',()=>{
  const e=sim();
  assert.ok(e.enqueue(order(1,12.5,4)).ok);
  e.enqueue(pause(2,true));e.step();
  assert.equal(e.queue.size,1);
  advance(e,12);
  e.enqueue(pause(3,false));advance(e,3);
  assert.equal(e.snapshot().meta.tick,3);
  assert.deepEqual(e.step().results.map(r=>r.ok),[true]);
  assert.equal(e.snapshot().entities.units.a.x,2.75);
});

test('a deferred move stays pending until the host resumes the same simulation tick',()=>{
  const e=sim();e.enqueue(pause(1,true));e.enqueue(order(2,9.5));
  assert.deepEqual(e.step().results.map(r=>r.seq),[1]);
  assert.equal(e.queue.size,1);
  e.enqueue(pause(3,false));
  assert.ok(e.step().results.find(r=>r.seq===2&&r.ok));
  assert.equal(e.queue.size,0);
});

test('cell visibility and point-to-point sight must both allow an observation',()=>{
  // A cell centre is just beyond 15m even though the enemy hugs the near edge.
  const m=site();m.units.a.x=2.2;m.units.b.x=17.1;
  const view=sim(m).snapshot('f');
  assert.equal(view.factions.f.fogGrid[4*64+17],0);
  assert.equal(view.entities.units.b,undefined);
  const m2=site();m2.units.b.x=17.9;
  assert.equal(sim(m2).snapshot('f').entities.units.b,undefined);
  m2.units.b.x=17.1;
  assert.equal(sim(m2).snapshot('f').entities.units.b.id,'b');
});

test('no cyclic inputs in command ledger, no covert orders in enemy snapshot',()=>{
  const e=sim();
  const cmd=order(1,7.5);
  cmd.payload.cycle=cmd.payload;
  assert.equal(e.enqueue(cmd).ok,false);
  assert.ok(e.enqueue(order(1,14.5)).ok);
  assert.equal(e.snapshot('g').meta.commands,undefined);
  assert.equal(e.snapshot().meta.commands.pending.length,1);
  assert.throws(()=>e.snapshot('not-a-faction'),RangeError);
});
