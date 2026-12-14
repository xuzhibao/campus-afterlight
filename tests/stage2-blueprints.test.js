import test from 'node:test';
import assert from 'node:assert/strict';
import { BLUEPRINTS, blueprintStats, retrofitCost, findBlueprint, readBlueprintPayload }
  from '../src/ember/core/blueprint-system.js';

test('Three chassis × two switches: one shared rating for the workshop and the field', () => {
  const {standards} = BLUEPRINTS;
  assert.deepEqual(Object.keys(standards),['turret','relay','cover']);
  for (const base of Object.values(standards)) {
    const auto = blueprintStats(base);
    for (const trigger of ['auto','sonic']) for (const delivery of ['direct','chain']) {
      const next={...base,trigger,delivery}, s=blueprintStats(next);
      assert.equal(s.kind,base.chassis);
      assert.equal(s.effect,base.effect);
      assert.equal(s.power,auto.power*(trigger==='sonic'?80:100)/100);
      assert.equal(s.damage,auto.damage*(trigger==='sonic'?135:100)/100);
      assert.equal(s.maxTargets,delivery==='chain'?3:1);
      assert.equal(s.cooldownTicks,auto.cooldownTicks+(delivery==='chain'?10:0));
      assert.equal(s.dps,s.damage*20/s.cooldownTicks);
      assert.deepEqual(retrofitCost(next,base),{scrap:0,emberCore:0});
      assert.deepEqual(retrofitCost(base,next),{scrap:s.scrapCost-auto.scrapCost,emberCore:s.emberCoreCost});
    }
    assert.ok(Object.isFrozen(base));
    assert.equal(findBlueprint({customBlueprints:{}},base.id),base);
  }
});

test('Blueprint payload keeps serializable fields only and cannot override the price', () => {
  const input={blueprintId:'relay',pos:{x:1,z:2},rotation:0};
  const read = p=>readBlueprintPayload('BUILD_BLUEPRINT',p);
  const valid = read(input);
  input.pos.z = 10;
  assert.equal(valid.pos.z,2);
  assert.equal(read({...input,scrapCost:-20}),null);
  assert.equal(read({...input,rotation:Infinity}),null);
  assert.equal(findBlueprint({customBlueprints:{}},'__proto__'),undefined);
});
