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

test('R277 all 30 directed landmark routes settle real orders and validate every segment', () => {
  let routes=0;
  for (const a of map.landmarks) for (const b of map.landmarks) {
    if(a===b) continue;
    const source = {...map.units[actorId],x:a.x,z:a.z};
    const sim = new SimEngine({map:{...map,units:{[actorId]:source}}});
    assert.ok(sim.queue.enqueue(move(1,b.x,b.z)).ok);
    assert.ok(sim.step().results[0].ok);
    const unit=sim.snapshot().entities.units[actorId];
    let previous=[source.x,source.z];
    for(const next of [[unit.x,unit.z],...unit.path]){
      assert.ok(tiledLineClear(map.nav,previous,next), a.id+' → '+b.id);
      previous=next;
    }
    assert.deepEqual(previous,[b.x,b.z]);
    routes++;
  }
  assert.equal(routes,30);
});

test('native supply and relay: one valid wire, then 100 ticks before power-off', () => {
  const sim = new SimEngine({map});
  const before=sim.snapshot(factionId);
  assert.equal(before.map.powerGraph.edges.length,1);
  const {powerProduced,powerUsed}=before.factions[factionId].resources;
  assert.deepEqual([powerProduced,powerUsed],[100,10]);
  assert.ok(sim.queue.enqueue({seq:1,tick:1,factionId,actorId,
    type:'DEMOLISH_STRUCTURE',payload:{structureId:'supply'}}).ok);
  assert.ok(sim.step().results[0].ok);
  for(let n=1;n<99;n++) sim.step();
  const grace=sim.snapshot(factionId);
  assert.equal(grace.map.powerGraph.edges.length,0);
  assert.equal(grace.entities.structures.relay.holdTicks,1);
  assert.ok(grace.entities.structures.relay.powered);
  sim.step();
  const after=sim.snapshot(factionId);
  assert.equal(after.entities.structures.relay.powered,false);
  assert.equal(after.entities.structures.relay.hp,before.entities.structures.relay.hp);
  assert.equal(after.factions[factionId].resources.powerProduced,0);
});
