import test from 'node:test';
import assert from 'node:assert/strict';
import { MudGame } from '../src/mud-engine.js';

const WORKSHOP = 'workshop';
const findGear = (g, uid) => g.state.gearBag.find(gear => gear.uid === uid);

// Builds a real game whose gear maintenance operations are affordable and
// unlocked, so any refusal can only come from the missing room prerequisite.
function preparedGame() {
  const g = new MudGame({ now: 1000000, seed: 17 });
  const reward = g.rewardWorldKill({ zone: 'outskirts', boss: true, elite: true, eventId: 'workshop-prereq:1' });
  assert.equal(reward.ok, true, 'setup: boss reward must apply');
  const gear = g.state.gearBag[0];
  assert.ok(gear, 'setup: boss reward must place gear in the bag');
  gear.durability = 10;
  gear.enhance = 0;
  gear.quality = 'rare';
  gear.affixes = [{ id: 'attack', value: 2 }];
  g.state.credits = 5000;
  g.state.inventory.scrap = 200;
  g.state.inventory.circuit = 200;
  g.state.inventory.core = 20;
  g.state.facilities.workshop = 2;
  g.state.reputation = 50;
  return { g, uid: gear.uid };
}

test('gear services refuse to run away from the engineering workshop', () => {
  const { g, uid } = preparedGame();
  assert.equal(g.state.roomId, 'shelter', 'setup: player starts outside the workshop');

  const repair = g.repairGear(uid);
  assert.equal(repair.ok, false, 'gear room prerequisite: repairGear must reject calls outside the engineering workshop');
  assert.equal(findGear(g, uid).durability, 10, 'gear room prerequisite: repair must not restore durability off-site');
  assert.equal(g.state.credits, 5000, 'gear room prerequisite: repair must not charge resources off-site');

  const enhance = g.enhanceGear(uid);
  assert.equal(enhance.ok, false, 'gear room prerequisite: enhanceGear must reject calls outside the engineering workshop');
  assert.equal(findGear(g, uid).enhance, 0, 'gear room prerequisite: enhance must not change the gear off-site');

  const reforge = g.reforgeGear(uid);
  assert.equal(reforge.ok, false, 'gear room prerequisite: reforgeGear must reject calls outside the engineering workshop');
});

test('gear services still run after reaching the engineering workshop', () => {
  const { g, uid } = preparedGame();
  for (const room of ['courtyard', 'canteen', WORKSHOP]) {
    assert.equal(g.move(room).ok, true, `setup: must be able to move to ${room}`);
  }
  assert.equal(g.state.roomId, WORKSHOP, 'setup: player reached the workshop');

  assert.equal(g.repairGear(uid).ok, true, 'repairGear must succeed inside the workshop');
  assert.equal(findGear(g, uid).durability, 100, 'repair restores full durability inside the workshop');

  assert.equal(g.enhanceGear(uid).ok, true, 'enhanceGear must succeed inside the workshop');
  assert.equal(findGear(g, uid).enhance, 1, 'enhance increments the gear inside the workshop');

  assert.equal(g.reforgeGear(uid).ok, true, 'reforgeGear must succeed inside the workshop');
});
