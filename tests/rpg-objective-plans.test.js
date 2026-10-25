import test from 'node:test';
import assert from 'node:assert/strict';
import { MudGame } from '../src/mud-engine.js';
import { FIELD_OBJECTIVES } from '../src/rpg-field-objectives.js';
import { createExpansionMap } from '../src/expansion-maps.js';
import { GameSimulation } from '../src/simulation.js';
import { createSystemMenus } from '../src/rpg-system-menus.js';

function at(id) {
  const g = new MudGame({ now: 100000, seed: 31 });
  const objectives = g.getObjectives(), index = objectives.findIndex(o => o.id === id);
  g.state.story.claimed = objectives.slice(0, index).map(o => o.id);
  return g;
}
test('new roles get an actionable supply task with a reason, while locked or claimed tasks cannot execute', () => {
  const g = new MudGame({ now: 100000 });
  const plan = g.getObjectivePlan('ch1-supply');
  assert.equal(plan.steps[0].kind, 'activity'); assert.equal(plan.steps[0].target, 'scavenge');
  assert.match(plan.purpose, /储备/);
  assert.equal(g.getObjectivePlan('ch3-core').ok, false);
  g.state.story.claimed.push('ch1-supply'); assert.equal(g.getObjectivePlan('ch1-supply').ok, false);
});

test('facility guidance shows real current costs and missing materials, and offers gathering', () => {
  const g = at('ch2-workshop'), before = structuredClone(g.state), plan = g.getObjectivePlan('ch2-workshop');
  const step = plan.steps.find(s => s.kind === 'facility');
  assert.deepEqual(step.cost, g.getFacilityStatus('workshop').cost);
  assert.equal(step.missing.credits, step.cost.credits - g.state.credits);
  assert.ok(plan.steps.some(s => s.kind === 'activity' && s.roomId === 'lab'));
  assert.deepEqual(g.state, before);
});

test('grid restoration identifies both facilities and changes its next action as repair progresses', () => {
  const g = at('ch2-grid');
  assert.deepEqual(g.getObjectivePlan('ch2-grid').steps.filter(s => s.kind === 'facility').map(s => s.target), ['grid', 'medical']);
  g.state.facilities.grid = 1;
  assert.deepEqual(g.getObjectivePlan('ch2-grid').steps.filter(s => s.kind === 'facility').map(s => s.target), ['medical']);
});

test('boss guidance uses actual terminal progress and navigates to the boss only after both repairs', () => {
  const g = at('ch3-core'), field = { objectives: {}, boss: { status: 'locked' } };
  assert.equal(g.getObjectivePlan('ch3-core', { zone: 'outskirts', field }).steps.filter(s => s.kind === 'terminal').length, 2);
  field.objectives['outskirts-purifier'] = true;
  const next = g.getObjectivePlan('ch3-core', { zone: 'outskirts', field });
  assert.equal(next.steps.find(s => s.kind === 'terminal').target, 'outskirts-relay');
  field.objectives['outskirts-relay'] = true;
  const boss = g.getObjectivePlan('ch3-core', { zone: 'outskirts', field }).steps[0];
  assert.equal(boss.kind, 'boss'); assert.deepEqual(boss.point, FIELD_OBJECTIVES.outskirts.boss.spawn);
});

test('final campus repair routes to the third map facility rather than sending a finished workshop upgrade', () => {
  const g = at('ch4-repair'); g.state.level = 5; g.state.reputation = 90;
  Object.assign(g.state.facilities, { medical: 3, workshop: 3, grid: 3, purifier: 3 });
  Object.assign(g.state.total, { bosses: 1, dungeons: 1, objectives: 2 });
  const snapshots = { outskirts: { state: { field: { objectives: { 'outskirts-purifier': true, 'outskirts-relay': true } } } } };
  const plan = g.getObjectivePlan('ch4-repair', { snapshots });
  const step = plan.steps.find(s => s.kind === 'terminal');
  assert.equal(step.zone, 'reactor'); assert.equal(step.target, 'reactor-west-grid');
  assert.equal(plan.steps.some(s => s.kind === 'facility'), false);
});

test('engineering interaction discount matches actual terminal cost and canonical targets are reachable', () => {
  const g = at('ch3-core'); g.state.specialization = 'engineering';
  const steps = g.getObjectivePlan('ch3-core').steps.filter(s => s.kind === 'terminal');
  const map = createExpansionMap('outskirts');
  assert.deepEqual(map.data.mechanics.terminals, FIELD_OBJECTIVES.outskirts.terminals);
  const sim = new GameSimulation({ ...map.data, mode: 'field', bounds: 42 }); sim.start();
  for (const step of steps) {
    const terminal = map.data.mechanics.terminals.find(t => t.id === step.target);
    assert.equal(step.cost.scrap, terminal.cost - 1);
    assert.ok(sim._findPath(sim.state.player, step.point).length > 0);
  }
});

test('after completing a goal the plan offers a claim without starting another activity', () => {
  const g = new MudGame({ now: 100000 }); g.state.total.scavenges = 5;
  assert.deepEqual(g.getObjectivePlan('ch1-supply').steps.map(s => s.kind), ['claim']);
});

test('all twelve goals have concrete executable steps and render in the compact objective popup', () => {
  const ids = new MudGame({ now: 100000 }).getObjectives().map(o => o.id);
  for (const id of ids) {
    const game = at(id), plan = game.getObjectivePlan(id);
    assert.equal(plan.ok, true, id); assert.ok(plan.steps.length > 0, id);
    for (const step of plan.steps) assert.ok(['claim','panel','activity','train','facility','craft','zone','terminal','boss','dungeon'].includes(step.kind));
    const menus = createSystemMenus({ game, getZone: () => 'campus', esc: v => String(v ?? ''), button: (action, id, label) => `<button data-action="${action}" data-id="${id}">${label}</button>`, itemArt: () => '', getSelectedGear: () => null });
    assert.match(menus.goals(), /objectiveStep/);
  }
});


test('final facility guidance skips already rewarded terminals even when an old map snapshot is unavailable', () => {
  const g = at('ch4-repair'); g.state.level = 5; g.state.reputation = 90;
  Object.assign(g.state.facilities, { medical: 3, workshop: 3, grid: 3, purifier: 3 });
  Object.assign(g.state.total, { bosses: 1, dungeons: 1, objectives: 2 });
  g.state.journal.objectiveKeys.push('objective:outskirts:outskirts:outskirts-purifier', 'objective:outskirts:outskirts:outskirts-relay');
  const plan = g.getObjectivePlan('ch4-repair');
  assert.equal(plan.steps.find(s => s.kind === 'terminal').zone, 'reactor');
});

test('low health adds an actionable hospital preparation and facility labels quote one paid level at a time', () => {
  const g = at('ch3-core'); g.state.hp = 10;
  assert.equal(g.getObjectivePlan('ch3-core').steps[0].target, 'recover');
  const later = at('ch4-purify'), step = later.getObjectivePlan('ch4-purify').steps[0];
  assert.match(step.label, /1 级/); assert.equal(step.required, 3);
  const final = at('ch4-repair').getObjectivePlan('ch4-repair');
  assert.equal(new Set(final.steps.map(s => s.key)).size, final.steps.length);
});
