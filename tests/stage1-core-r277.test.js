import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MapLoader } from '../src/ember/core/map-loader.js';
import { SimEngine, FIXED_DT } from '../src/ember/core/sim-engine.js';
import { tiledLineClear, worldFromPixel } from '../src/ember/tiled-campus.js';

const read = path => JSON.parse(readFileSync(new URL('../public/ember-campus/' + path,import.meta.url)));
const config = read('data/maps/r277_south.json');
const map = MapLoader.load(config,read(config.source.manifest.slice('ember-campus/'.length)),
  read(config.source.buildings.slice('ember-campus/'.length)));
const actorId = 'crew-01', factionId = 'ironhearth';
const move = (seq,x,z) => ({seq, tick:1, actorId, factionId, type:'UNIT_ORDER',
  payload:{order:'move',unitIds:[actorId],targetPos:{x,z}}});

test('R277 real western post → 12.8 m east, a blocked order cannot replace the live route', () => {
  function play() {
    const sim = new SimEngine({map, seed:2042});
    const [x,z] = worldFromPixel(400,2896);
    assert.ok(sim.queue.enqueue(move(1,x,z)).ok);
    assert.ok(sim.queue.enqueue(move(2,...worldFromPixel(336,2864))).ok);
    const {results} = sim.step();
    assert.ok(results[0].ok);
    assert.equal(results[1].code,'UNREACHABLE');
    for(let n=1; n<52; n++) sim.step(FIXED_DT);
    const view = sim.snapshot(factionId);
    const unit = view.entities.units[actorId];
    assert.deepEqual([unit.x,unit.z],[x,z]);
    assert.deepEqual(unit.path,[]);
    assert.equal(view.factions[factionId].fogGrid.length,10560);
    return view;
  }
  assert.deepEqual(play(),play());
});

test('R277 all 30 directed landmark routes reach the target via actual fixed steps', () => {
  let routes=0;
  for (const a of map.landmarks) for (const b of map.landmarks) {
    if(a===b) continue;
    const source = {...map.units[actorId],x:a.x,z:a.z};
    const sim = new SimEngine({map:{...map,units:{[actorId]:source}}});
    assert.ok(sim.queue.enqueue(move(1,b.x,b.z)).ok);
    assert.ok(sim.step().results[0].ok);
    const unit=sim.snapshot().entities.units[actorId];
    let previous=[source.x,source.z],distance=0;
    for(const next of [[unit.x,unit.z],...unit.path]){
      assert.ok(tiledLineClear(map.nav,previous,next), a.id+' → '+b.id);
      distance+=Math.hypot(next[0]-previous[0],next[1]-previous[1]);
      previous=next;
    }
    assert.deepEqual(previous,[b.x,b.z]);
    // Allow one rounding tick at an exact segment boundary. No snapping
    // the unit to the expected coordinates or mutating the returned path.
    const ticks=Math.ceil(distance/(source.speed*FIXED_DT))+1;
    for(let i=1;i<ticks;i++) sim.step(FIXED_DT);
    const arrived=sim.snapshot(factionId).entities.units[actorId];
    assert.deepEqual([arrived.x,arrived.z,arrived.path],[b.x,b.z,[]]);
    routes++;
  }
  assert.equal(routes,30);
});

test('R277 relay cannot be dismantled twice; only one refund and no advance spending', () => {
  const sim = new SimEngine({map});
  const cmd={seq:1,tick:1,factionId,actorId,type:'DEMOLISH_STRUCTURE',payload:{structureId:'relay'}};
  assert.ok(sim.queue.enqueue(cmd).ok);
  assert.ok(sim.queue.enqueue({...cmd,seq:2}).ok);
  const before=sim.snapshot(factionId);
  assert.equal(before.factions[factionId].resources.scrap,0);
  assert.equal(before.map.powerGraph.edges.length,1);
  assert.ok(before.entities.structures.relay.powered);
  const {results}=sim.step();
  assert.deepEqual(results.map(r=>r.ok),[true,false]);
  const after=sim.snapshot(factionId);
  assert.equal(after.entities.structures.relay,undefined);
  assert.equal(after.map.powerGraph.edges.length,0);
  assert.equal(after.factions[factionId].resources.scrap,15);
  assert.equal(after.factions[factionId].resources.powerProduced,100);
  assert.equal(after.factions[factionId].resources.powerUsed,0);
});

test('R277: an 80-pixel wire is exactly 16m after projection; one extra pixel still breaks it',()=>{
  for(const dx of [80,81]) {
    const structures={},nodes=[];
    for (const [id,px] of [['source',1202],['edge',1202+dx]]) {
      const [x,z]=worldFromPixel(px,850), root=id==='source';
      structures[id]={id,x,z,kind:root?'substation':'relay',hp:100,factionId};
      nodes.push({id,x,z,factionId,structureId:id,root,production:root?100:0,load:root?0:10});
    }
    const sim=new SimEngine({map:{...map,structures,powerGraph:{nodes,edges:[]}}});
    sim.step(FIXED_DT);
    const state=sim.snapshot(factionId);
    assert.equal(state.map.powerGraph.edges.length,dx===80?1:0);
    assert.equal(state.entities.structures.edge.powered,dx===80);
  }
});
