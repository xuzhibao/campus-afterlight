import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MapLoader } from '../src/ember/core/map-loader.js';
import { SimEngine, FIXED_DT } from '../src/ember/core/sim-engine.js';
import { CommandQueue } from '../src/ember/core/command-queue.js';
import { pixelFromWorld, worldFromPixel, tiledFootFree, tiledLineClear } from '../src/ember/tiled-campus.js';

const read = path => JSON.parse(readFileSync(new URL('../public/' + path, import.meta.url)));
const spec = read('ember-campus/data/maps/r277_south.json');
const source = read(spec.source.manifest), volumes = read(spec.source.buildings);
const map = MapLoader.load(spec, source, volumes);
const crew = map.units['crew-01'];
const engine = () => new SimEngine({map, seed:2042});
const move = (seq, targetPos, queue=false) => ({
  seq, tick:1, type:'UNIT_ORDER', actorId:crew.id, factionId:crew.factionId,
  payload:{unitIds:[crew.id], order:'move', targetPos, queue}
});

test('R277: native IDs survive separately from the six v3 planning anchors; source records stay detached', () => {
  assert.equal(map.mapId,'r277_south');
  assert.equal(map.buildings.length,33);
  assert.equal(map.landmarks.length,6);
  for (const landmark of map.landmarks) {
    const pin = source.tacticalPoints.find(pin => pin.id === landmark.id);
    assert.equal(landmark.name,pin.name);
    assert.deepEqual(landmark.pixel,pin.pixel);
    assert.deepEqual([landmark.x,landmark.z],worldFromPixel(...pin.pixel));
  }
  assert.equal(Object.keys(map.zones).length,6);
  assert.notDeepEqual(map.zones.distribution.pixel, map.landmarks.find(a => a.id === 352).pixel);
  assert.deepEqual([crew.x,crew.z],worldFromPixel(336,2896));
  assert.deepEqual(map.nav.grid,source.navigation.cells);
  assert.equal(map.nav.grid.length,10560);
  assert.equal(map.nav.dormClips.length,5);
  assert.throws(() => {map.nav.grid[0]=1;},TypeError);
  assert.throws(() => {map.powerGraph.nodes[0].load=999;},TypeError);
  assert.throws(() => {map.zones.distribution.pixel[0]=0;},TypeError);
  assert.equal(Object.isFrozen(source.navigation.cells),false);
  assert.equal(Object.isFrozen(spec.zones[0]),false);
  const shifted = structuredClone(spec);
  shifted.units[0].speed = 4;
  assert.equal(MapLoader.load(shifted,source,volumes).units[crew.id].speed,4);
  assert.equal(crew.speed,5);
});

test('registration rejects wrong revisions, width, pins, footprints, sources, ownership, blocked sites and duplicate IDs', () => {
  for (const edit of [
    m=>delete m.mapId,
    m=>m.sceneGeometry='../other.json',
    m=>m.factions.constructor={type:'human'},
    m=>m.units[0].kind='unknown',
    m=>m.powerNodes[0].kind='unknown',
    m=>m.source.tmxSha256='',
    m=>m.source.columns=87,
    m=>m.source.landmarkIds[0]=352,
    m=>m.clips[0].objectId=361,
    m=>m.objects[0].sourceObjectId=268,
    m=>m.units[0].spawnId='absent',
    m=>m.powerNodes[0].factionId='missing',
    m=>m.powerNodes[0].pixel=[336,2896],
    m=>m.zones[0].pixel=[336,2864],
    m=>m.objects[0].id=m.units[0].id,
    m=>m.powerNodes[0].load=-1,
    m=>m.spawns[0].landmarkId=353,
    m=>m.units[0].id='__proto__'
  ]) {
    const candidate=structuredClone(spec);
    edit(candidate);
    assert.throws(()=>MapLoader.load(candidate,source,volumes), /地图登记不符/);
  }
  const broken=structuredClone(source);
  broken.navigation.cells[4500]=3;
  assert.throws(()=>MapLoader.load(spec,broken,volumes),/地形网格/);
});

test('the real command queue finds all 30 directed routes between the native pins without cutting a shell', () => {
  const sim=engine();
  assert.ok(sim.queue instanceof CommandQueue);
  const targets=[];
  let seq=0;
  for (const from of map.landmarks) for (const to of map.landmarks) {
    if (from.id===to.id) continue;
    if (targets.at(-1)!==from && !(from.id===351 && !targets.length)) {
      assert.ok(sim.queue.enqueue(move(++seq,from,true)).ok);
      targets.push(from);
    }
    assert.ok(sim.queue.enqueue(move(++seq,to,true)).ok);
    targets.push(to);
  }
  const {results}=sim.step(FIXED_DT);
  assert.equal(results.length,targets.length);
  assert.ok(results.every(r=>r.ok));
  const unit=sim.snapshot().entities.units[crew.id];
  let previous=[crew.x,crew.z], goal=0;
  for (const p of [[unit.x,unit.z], ...unit.path]) {
    assert.ok(tiledFootFree(map.nav,...p));
    assert.ok(tiledLineClear(map.nav,previous,p));
    if (p[0]===targets[goal]?.x && p[1]===targets[goal]?.z) goal++;
    previous=p;
  }
  assert.equal(goal,targets.length);
});

test('a blocked order does not move the crew; 19.2 metres south reveals real R277 ground and leaves shroud', () => {
  const [x,z]=worldFromPixel(336,2992);
  const [wallX,wallZ]=worldFromPixel(336,2864);
  const sim=engine();
  assert.ok(sim.queue.enqueue(move(1,{x:wallX,z:wallZ})).ok);
  const reply=sim.step(FIXED_DT);
  assert.equal(reply.results[0].code,'UNREACHABLE');
  const first=sim.snapshot('ironhearth');
  const origin=first.entities.units[crew.id];
  assert.deepEqual([origin.x,origin.z],[crew.x,crew.z]);
  assert.equal(first.factions.ironhearth.fogGrid[93*88+10],0);
  assert.ok(sim.queue.enqueue({...move(2,{x,z}),tick:2}).ok);
  for(let n=0;n<77;n++) sim.step(FIXED_DT);
  const final=sim.snapshot('ironhearth');
  const reached=final.entities.units[crew.id];
  assert.deepEqual([reached.x,reached.z],[x,z]);
  assert.equal(final.factions.ironhearth.fogGrid[93*88+10],2);
  assert.equal(final.factions.ironhearth.fogGrid[90*88+10],1);
});

test('original sockets energize the surveyed relay and a real cut deactivates it after 100 steps', () => {
  const sim=engine();
  const start=sim.snapshot();
  const {nodes,edges}=start.map.powerGraph;
  assert.equal(edges.length,1);
  assert.deepEqual(nodes.map(({x,z})=>pixelFromWorld(x,z).map(Math.round)),[[298,2831],[349,2842]]);
  assert.equal(start.factions.ironhearth.resources.powerUsed,10);
  assert.equal(start.factions.ironhearth.resources.powerProduced,100);
  assert.ok(sim.queue.enqueue({seq:1,tick:1,factionId:crew.factionId,actorId:crew.id,
    type:'DEMOLISH_STRUCTURE',payload:{structureId:'supply'}}).ok);
  for(let n=0;n<99;n++)sim.step(FIXED_DT);
  assert.equal(sim.snapshot().entities.structures.relay.powered,true);
  sim.step(FIXED_DT);
  const end=sim.snapshot();
  assert.equal(end.entities.structures.relay.powered,false);
  assert.equal(end.entities.structures.relay.hp,start.entities.structures.relay.hp);
  assert.equal(end.map.powerGraph.edges.length,0);
  assert.equal(map.powerGraph.nodes.length,2);
});
