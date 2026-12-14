import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CommandQueue } from '../src/ember/core/command-queue.js';
import { SimEngine, FIXED_DT } from '../src/ember/core/sim-engine.js';
import { MapLoader } from '../src/ember/core/map-loader.js';
import { UNEXPLORED, VISIBLE } from '../src/ember/core/fog-of-war.js';
import { WALK, tiledNavClass, tiledLineClear } from '../src/ember/tiled-campus.js';

const read = path => JSON.parse(readFileSync(new URL('../public/'+path, import.meta.url)));
const config = read('ember-campus/data/maps/r277_south.json');
const map = MapLoader.load(config,read(config.source.manifest),read(config.source.buildings),{
  factions:read('ember-campus/data/factions.json'), events:read('ember-campus/data/events.json')
});
const target = map.zones['teaching-corridor'];
const sides = map.spawns.map(s=>s.factionId);
const cell = ({pixel:[x,y]}) => Math.floor(y/32)*map.nav.width + Math.floor(x/32);

function race(squads, role) {
  const engine = new SimEngine({map, seed:2042});
  assert.ok(engine.queue instanceof CommandQueue);
  for (const factionId of squads) {
    const unit = Object.values(map.units).find(u=>u.factionId===factionId && u.kind===role);
    assert.equal(tiledNavClass(map.nav,unit.x,unit.z),WALK);
    const command = {seq:1,tick:1,factionId,actorId:unit.id,type:'UNIT_ORDER',
      payload:{unitIds:[unit.id],order:'capture',targetId:target.id}};
    assert.ok(engine.queue.enqueue(command).ok);
  }
  const {results} = engine.step(FIXED_DT);
  assert.equal(results.length,squads.length);
  assert.ok(results.every(r=>r.ok));
  for (const side of squads) {
    const unit = engine.snapshot(side).entities.units[side+'-'+role];
    let from = [unit.x,unit.z];
    for (const p of unit.path) {
      assert.ok(tiledLineClear(map.nav,from,p));
      from = p;
    }
    assert.deepEqual(from,[target.x,target.z]);
  }
  return engine;
}

test('both R277 posts start powered with local terrain visible, neither sees the unclaimed broadcast or opposing force', () => {
  const sim = new SimEngine({map});
  for (const {factionId,zoneId} of map.spawns) {
    const state = sim.snapshot(factionId);
    const {resources,fogGrid} = state.factions[factionId];
    assert.deepEqual([resources.powerProduced,resources.powerUsed],[80,10]);
    assert.equal(state.map.powerGraph.edges.length,1);
    assert.equal(fogGrid[cell(map.zones[zoneId])],VISIBLE);
    assert.equal(fogGrid[cell(target)],UNEXPLORED);
    assert.equal(Object.keys(state.entities.units).length,4);
    assert.equal(Object.keys(state.entities.structures).length,2);
  }
});

// Run each public order from its real spawn. Equal elapsed ticks include the
// 60-tick on-site hold, not just a distance estimate or the navigation result.
for (const [role,decisiveTick] of [['hero',345],['vanguard',424],['logistics',378]]) {
  test(role+' can dispute the library link before either side can finish an uncontested claim', () => {
    for (const side of sides) {
      const engine = race([side],role);
      for (let i=2;i<decisiveTick;i++) engine.step(FIXED_DT);
      const near = engine.snapshot(side);
      assert.equal(near.map.zones[target.id].captureProgress,59/60);
      assert.equal(near.campaign.activeEvents.length,0);
      assert.equal(engine.step(FIXED_DT).tick,decisiveTick);
      const won = engine.snapshot(side);
      assert.equal(won.map.zones[target.id].ownerFactionId,side);
      assert.equal(won.campaign.activeEvents[0].zoneId,target.id);
    }

    const opposed = race(sides,role);
    for (let i=2;i<=decisiveTick;i++) opposed.step(FIXED_DT);
    const contested = opposed.snapshot();
    assert.equal(contested.map.zones[target.id].ownerFactionId,null);
    assert.equal(contested.map.zones[target.id].captureProgress,0);
    assert.deepEqual(contested.campaign.activeEvents,[]);
    for (const side of sides) {
      const view = opposed.snapshot(side);
      const enemy = Object.values(view.entities.units).find(u=>u.factionId!==side);
      assert.equal(enemy.kind,role);
      assert.ok(enemy.hp>0 && (enemy.shield<map.units[enemy.id].shield || enemy.hp<enemy.maxHp));
    }
  });
}
