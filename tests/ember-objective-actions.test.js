// Dedicated isolated tests for F12: Bridge.quoteObjectiveAction and the campus objective action UI.
// Scope: this file only. It drives the real production modules (src/ember/rpg-bridge.js,
// src/ember/services-ui.js, src/mud-engine.js) against an in-memory world and a real native
// MudGame. It never touches real saves, localStorage, the network, a browser or a build server.
//
// The native planner is stubbed in the few cases where the deterministic planner cannot produce the
// mutation under test (unknown step kind, a same-stage cost change, a plan/native disagreement).
// In those cases only bridge.objectivePlan is replaced; the quote/prepare/run code under test and
// the native game methods stay the adopted production code.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as nodeModule from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// The production modules use Vite-style JSON imports without an import attribute, which Node's
// native ESM loader rejects. Adapt only inside this test file so the same production JSON is read.
if (typeof nodeModule.registerHooks === 'function') {
  nodeModule.registerHooks({
    load(url, context, nextLoad) {
      if (url.endsWith('.json')) return { format: 'json', source: readFileSync(fileURLToPath(url), 'utf8'), shortCircuit: true };
      return nextLoad(url, context);
    },
  });
} else if (typeof nodeModule.register === 'function') {
  const loaderSrc = "import { readFileSync } from 'node:fs'; import { fileURLToPath } from 'node:url'; export async function load(url, context, nextLoad) { if (url.endsWith('.json')) return { format: 'json', source: readFileSync(fileURLToPath(url), 'utf8'), shortCircuit: true }; return nextLoad(url, context); }";
  nodeModule.register('data:text/javascript;base64,' + Buffer.from(loaderSrc).toString('base64'), import.meta.url);
}

const { CampusRpgBridge } = await import('../src/ember/rpg-bridge.js');
const { CampusServicesUI } = await import('../src/ember/services-ui.js');
const { MudGame } = await import('../src/mud-engine.js');
const { SERVICE_POINTS } = await import('../src/ember/service-points.js');

const escapeHtml = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------------------------------------------------------------------------
// In-memory world + real bridge/game fixture
// ---------------------------------------------------------------------------

const BASE_BAG = [['scrap', 4], ['circuit', 1], ['ration', 3], ['medkit', 2], ['baton', 1], ['access', 1]];

let rowSeq = 0;
const bagRow = (type, qty) => ({ id: 'test-' + type + '-' + (++rowSeq), type, qty, dur: 100, equipped: false });

// A real CampusRpgBridge over a plain in-memory world. The world starts at a mapped service point
// so the shared service gate only fails when the test means it to.
function makeBridge({ bag = BASE_BAG, credits, claimed = [], trained, facilities, reputation, at = 'shelter' } = {}) {
  const point = SERVICE_POINTS[at] || SERVICE_POINTS.shelter;
  const world = {
    player: { x: point.x, z: point.z, health: 100, stamina: 100, xp: 0, meters: 0 },
    bag: bag.map(([type, qty]) => bagRow(type, qty)),
    containers: [],
    rpg: null,
  };
  const bridge = new CampusRpgBridge(world, {});
  const game = bridge.game;
  if (credits !== undefined) game.state.credits = credits;
  if (claimed.length) game.state.story.claimed.push(...claimed);
  if (trained !== undefined) game.state.total.trained = trained;
  if (facilities) Object.assign(game.state.facilities, facilities);
  if (reputation !== undefined) game.state.reputation = reputation;
  return { bridge, world, game };
}

function moveTo(world, room) {
  const point = SERVICE_POINTS[room];
  world.player.x = point.x;
  world.player.z = point.z;
}

// Count how often a native method is really reached without changing its behaviour.
function countCalls(target, name) {
  const original = target[name];
  const counter = { count: 0 };
  target[name] = function (...args) { counter.count++; return original.apply(this, args); };
  return counter;
}

// Record whether a side effect ran while still running the original.
function recordCalls(target, name, sink) {
  const original = target[name];
  target[name] = function (...args) { sink.push(name); return original.apply(this, args); };
}

// F12 r2: a supported:true refusal always carries a room (null when the target is unknown) and a
// prepare() that keeps failing with the same reason; only unsupported kinds omit both.
function assertRefused(quote, { room = null, reason } = {}) {
  assert.equal(quote.ok, false);
  assert.equal(quote.supported, true);
  assert.equal(quote.room, room);
  assert.equal(typeof quote.reason, 'string');
  assert.ok(quote.reason.length > 0);
  if (reason) assert.match(quote.reason, reason);
  assert.equal(quote.run, undefined);
  assert.equal(typeof quote.prepare, 'function');
  const prepared = quote.prepare();
  assert.equal(prepared.ok, false);
  assert.equal(prepared.reason, quote.reason, 'a refused quote keeps the same reason when re-prepared');
}

// ---------------------------------------------------------------------------
// Read-only quote Interface
// ---------------------------------------------------------------------------

test('quoteObjectiveAction returns a read-only quote with prepare/run and never captures, advances, exports or writes', () => {
  const { bridge, world, game } = makeBridge();
  const forbidden = [];
  for (const [owner, name] of [[bridge, 'capture'], [bridge, 'saveInto'], [bridge, 'snapshotForExport'], [bridge, 'suspend'], [game, 'advance'], [game, 'exportSave'], [game, 'checkpoint']]) {
    if (typeof owner[name] === 'function') recordCalls(owner, name, forbidden);
  }
  const planCalls = [];
  const originalPlan = bridge.objectivePlan;
  bridge.objectivePlan = function (...args) { planCalls.push(args); return originalPlan.apply(this, args); };
  const stateBefore = JSON.stringify(game.state);
  const worldBefore = JSON.stringify(world);

  const quote = bridge.quoteObjectiveAction('ch1-supply', 'supply');
  assert.equal(quote.ok, true);
  assert.equal(quote.supported, true);
  assert.equal(quote.reason, '', 'a successful quote reports no refusal reason');
  assert.equal(quote.room, 'shelter');
  assert.equal(typeof quote.prepare, 'function');
  assert.equal(typeof quote.run, 'function');
  assert.equal(planCalls.length, 1);
  assert.deepEqual(planCalls[0], ['ch1-supply'], 'the quote locates the step through the adopted objectivePlan(id) only');

  const prepared = quote.prepare();
  assert.equal(prepared.ok, true);
  assert.equal(prepared.room, 'shelter');
  assert.equal(typeof prepared.run, 'function');

  assert.deepEqual(forbidden, [], 'quoting and preparing must not capture, advance, export, checkpoint or suspend');
  assert.equal(JSON.stringify(game.state), stateBefore, 'the quote must not write the character ledger');
  assert.equal(JSON.stringify(world), worldBefore, 'the quote must not write the world view');
});

test('refused quotes stay read-only as well', () => {
  const { bridge, game } = makeBridge({ claimed: ['ch1-train'] });
  const forbidden = [];
  for (const [owner, name] of [[bridge, 'capture'], [bridge, 'saveInto'], [game, 'advance'], [game, 'exportSave']]) recordCalls(owner, name, forbidden);
  const stateBefore = JSON.stringify(game.state);
  assert.equal(bridge.quoteObjectiveAction('ch1-patrol', 'hunt').ok, false, 'unsupported kind');
  assert.equal(bridge.quoteObjectiveAction('ch1-supply', 'constructor').ok, false, 'prototype key');
  assert.equal(bridge.quoteObjectiveAction(undefined, undefined).ok, false, 'invalid identifiers');
  assert.equal(bridge.quoteObjectiveAction('not-a-real-objective', 'supply').ok, false, 'unknown objective');
  assert.deepEqual(forbidden, []);
  assert.equal(JSON.stringify(game.state), stateBefore);
});

// ---------------------------------------------------------------------------
// The five supported native actions, driven through the original perform gate
// ---------------------------------------------------------------------------

test('a supported activity quote runs the native startActivity once through the original perform gate', () => {
  const { bridge, world, game } = makeBridge();
  const startActivity = countCalls(game, 'startActivity');
  const quote = bridge.quoteObjectiveAction('ch1-supply', 'supply');
  assert.equal(quote.ok, true);
  const prepared = quote.prepare();
  assert.equal(prepared.ok, true);
  moveTo(world, prepared.room);
  const result = bridge.perform(prepared.room, prepared.run);
  assert.equal(result.ok, true);
  assert.equal(startActivity.count, 1, 'the native action must be attempted at most once');
  assert.equal(game.state.activity?.id, 'scavenge');
  assert.equal(game.state.roomId, 'shelter');
});

test('a supported train quote runs the native train once and keeps the original room', () => {
  const { bridge, world, game } = makeBridge({ claimed: ['ch1-supply'] });
  const train = countCalls(game, 'train');
  const quote = bridge.quoteObjectiveAction('ch1-train', 'train');
  assert.equal(quote.ok, true);
  assert.equal(quote.room, 'clinic');
  const prepared = quote.prepare();
  assert.equal(prepared.ok, true);
  moveTo(world, prepared.room);
  const result = bridge.perform(prepared.room, prepared.run);
  assert.equal(result.ok, true);
  assert.equal(train.count, 1);
  assert.equal(game.state.activity?.id, 'train');
  assert.equal(game.state.trainingSkill, 'survival');
  assert.equal(game.state.roomId, 'clinic');
});

test('a supported facility quote runs the native upgradeFacility once and pays the native cost', () => {
  const { bridge, world, game } = makeBridge({ bag: [['scrap', 20], ['circuit', 5]], credits: 200, claimed: ['ch1-patrol'], at: 'workshop' });
  const upgrade = countCalls(game, 'upgradeFacility');
  const quote = bridge.quoteObjectiveAction('ch2-workshop', 'facility:workshop');
  assert.equal(quote.ok, true);
  assert.equal(quote.room, 'workshop');
  const prepared = quote.prepare();
  assert.equal(prepared.ok, true);
  moveTo(world, prepared.room);
  const result = bridge.perform(prepared.room, prepared.run);
  assert.equal(result.ok, true);
  assert.equal(upgrade.count, 1);
  assert.equal(game.state.facilities.workshop, 1);
  assert.equal(game.state.credits, 145);
  assert.equal(game.state.inventory.scrap, 10);
  assert.equal(game.state.inventory.circuit, 3);
});

test('a supported craft quote runs the native craft once with the original workshop and recipe', () => {
  const { bridge, world, game } = makeBridge({ bag: [['scrap', 20], ['circuit', 5]], credits: 200, claimed: ['ch2-workshop'], at: 'workshop' });
  const craft = countCalls(game, 'craft');
  const quote = bridge.quoteObjectiveAction('ch2-build', 'craft:armor');
  assert.equal(quote.ok, true);
  assert.equal(quote.room, 'workshop');
  const prepared = quote.prepare();
  assert.equal(prepared.ok, true);
  moveTo(world, prepared.room);
  const result = bridge.perform(prepared.room, prepared.run);
  assert.equal(result.ok, true);
  assert.equal(craft.count, 1);
  assert.equal(game.state.inventory.armor, 1);
  assert.equal(game.state.inventory.scrap, 8);
  assert.equal(game.state.inventory.circuit, 4);
});

test('a supported claim quote runs the native claimObjective once for the same objective id', () => {
  const { bridge, world, game } = makeBridge({ claimed: ['ch1-supply'], trained: 4, at: 'shelter' });
  const claim = countCalls(game, 'claimObjective');
  const quote = bridge.quoteObjectiveAction('ch1-train', 'claim');
  assert.equal(quote.ok, true);
  assert.equal(quote.room, 'shelter');
  const prepared = quote.prepare();
  assert.equal(prepared.ok, true);
  moveTo(world, prepared.room);
  const reputationBefore = game.state.reputation;
  const result = bridge.perform(prepared.room, prepared.run);
  assert.equal(result.ok, true);
  assert.equal(claim.count, 1);
  assert.ok(game.state.story.claimed.includes('ch1-train'));
  assert.ok(game.state.reputation > reputationBefore);
});

// ---------------------------------------------------------------------------
// Unsupported kinds, prototype keys, invalid identifiers and unmapped rooms
// ---------------------------------------------------------------------------

test('unsupported native step kinds are refused with a reason and no prepare/run', () => {
  const cases = [
    ['ch1-patrol', 'hunt', ['ch1-train'], 'zone'],
    ['ch2-build', 'recipes', ['ch2-workshop'], 'panel'],
    ['ch3-echo', 'dungeon', ['ch3-core'], 'dungeon'],
  ];
  for (const [id, key, claimed, kind] of cases) {
    const { bridge } = makeBridge({ claimed });
    const quote = bridge.quoteObjectiveAction(id, key);
    assert.equal(quote.ok, false, kind);
    assert.equal(quote.supported, false, kind);
    assert.equal(typeof quote.reason, 'string', kind);
    assert.ok(quote.reason.length > 0, kind);
    assert.equal(quote.room, undefined, kind);
    assert.equal(quote.prepare, undefined, kind);
    assert.equal(quote.run, undefined, kind);
  }
});

test('unknown and prototype-chain step kinds are refused by the adopted allow-list, not mapped', () => {
  const { bridge } = makeBridge();
  for (const kind of ['brandnew', 'constructor', 'toString', '__proto__', 'hasOwnProperty']) {
    bridge.objectivePlan = () => ({ ok: true, purpose: '', steps: [{ key: 'k-' + kind, kind, label: '步骤', target: 'scavenge', roomId: 'shelter' }] });
    const quote = bridge.quoteObjectiveAction('ch1-supply', 'k-' + kind);
    assert.equal(quote.ok, false, kind);
    assert.equal(quote.supported, false, kind);
    assert.equal(typeof quote.reason, 'string', kind);
    assert.ok(quote.reason.length > 0, kind);
    assert.equal(quote.room, undefined, kind);
    assert.equal(quote.prepare, undefined, kind);
    assert.equal(quote.run, undefined, kind);
  }
});

test('prototype-chain step keys never match a real step and are refused without a lookup leak', () => {
  const { bridge } = makeBridge();
  for (const key of ['constructor', '__proto__', 'toString', 'hasOwnProperty', 'valueOf']) {
    assertRefused(bridge.quoteObjectiveAction('ch1-supply', key), { room: null, reason: /失效|无效/ });
  }
});

test('non-string or empty objective/step identifiers are refused before any plan lookup', () => {
  const { bridge } = makeBridge();
  const planCalls = [];
  const originalPlan = bridge.objectivePlan;
  bridge.objectivePlan = function (...args) { planCalls.push(args); return originalPlan.apply(this, args); };
  for (const [id, key] of [[undefined, 'supply'], ['ch1-supply', undefined], ['', 'supply'], ['ch1-supply', ''], [42, 'supply'], ['ch1-supply', 42], [null, null]]) {
    assertRefused(bridge.quoteObjectiveAction(id, key), { room: null, reason: /无效/ });
  }
  assert.deepEqual(planCalls, [], 'invalid identifiers must not reach the planner');
});

test('an unmapped lab step is refused by name instead of falling back to a default workshop', () => {
  const { bridge } = makeBridge({ bag: [['scrap', 1]], claimed: ['ch2-workshop'] });
  const gather = bridge.objectivePlan('ch2-build').steps.find(step => step.roomId === 'lab');
  assert.ok(gather, 'the native planner must offer the lab gather step when materials are short');
  assertRefused(bridge.quoteObjectiveAction('ch2-build', gather.key), { room: 'lab', reason: /实验中心|尚未接入/ });
});

test('the lab exclusion is explicit and does not depend on the live service map', () => {
  const { bridge } = makeBridge({ bag: [['scrap', 1]], claimed: ['ch2-workshop'] });
  const gather = bridge.objectivePlan('ch2-build').steps.find(step => step.roomId === 'lab');
  assert.ok(gather);
  const hadLab = Object.hasOwn(SERVICE_POINTS, 'lab');
  const previous = SERVICE_POINTS.lab;
  try {
    SERVICE_POINTS.lab = { id: 'lab', name: '实验中心', npc: '测试', service: '测试', defaultTab: 'activities', x: 0, z: 0 };
    assertRefused(bridge.quoteObjectiveAction('ch2-build', gather.key), { room: 'lab', reason: /实验中心|尚未接入/ });
  } finally {
    if (hadLab) SERVICE_POINTS.lab = previous; else delete SERVICE_POINTS.lab;
  }
});

test('unknown objectives are refused with the native plan reason and a failing prepare', () => {
  const { bridge } = makeBridge();
  assertRefused(bridge.quoteObjectiveAction('not-a-real-objective', 'supply'), { room: null, reason: /失效/ });
});

// ---------------------------------------------------------------------------
// Stale plans, claimed rewards, cost ceilings, stage changes, character swaps and replays
// ---------------------------------------------------------------------------

test('a quote is invalidated when the objective is claimed before prepare, without any execution', () => {
  const { bridge, game } = makeBridge();
  const startActivity = countCalls(game, 'startActivity');
  const quote = bridge.quoteObjectiveAction('ch1-supply', 'supply');
  assert.equal(quote.ok, true);
  game.state.story.claimed.push('ch1-supply');
  const prepared = quote.prepare();
  assert.equal(prepared.ok, false);
  assert.match(prepared.reason, /失效/);
  const stale = quote.run(game);
  assert.equal(stale.ok, false);
  assert.equal(startActivity.count, 0, 'a stale quote must not reach the native action');
  assert.equal(game.state.activity, null);
});

test('a stage change on the same step is rejected at prepare/run even though the plan still exists', () => {
  const { bridge, game } = makeBridge({ bag: [['scrap', 40], ['circuit', 10]], credits: 300, claimed: ['ch3-echo'], facilities: { grid: 1 }, reputation: 20, at: 'workshop' });
  const upgrade = countCalls(game, 'upgradeFacility');
  const quote = bridge.quoteObjectiveAction('ch4-purify', 'facility:purifier');
  assert.equal(quote.ok, true);
  const prepared = quote.prepare();
  assert.equal(prepared.ok, true);
  game.state.facilities.purifier = 1;
  const stale = prepared.run(game);
  assert.equal(stale.ok, false);
  assert.match(stale.reason, /阶段已变化/);
  assert.equal(upgrade.count, 0);
  assert.equal(game.state.credits, 300, 'no cost may be paid for a stale stage');
  assert.equal(game.state.facilities.purifier, 1);
});

test('a higher cost on the same step is rejected before the native action runs', () => {
  const { bridge, game } = makeBridge({ at: 'workshop' });
  const upgrade = countCalls(game, 'upgradeFacility');
  const step = { key: 'facility:workshop', kind: 'facility', target: 'workshop', current: 0, required: 1, cost: { credits: 10 }, missing: {} };
  bridge.objectivePlan = () => ({ ok: true, purpose: '', steps: [step] });
  const quote = bridge.quoteObjectiveAction('ch2-workshop', 'facility:workshop');
  assert.equal(quote.ok, true);
  const prepared = quote.prepare();
  assert.equal(prepared.ok, true);
  bridge.objectivePlan = () => ({ ok: true, purpose: '', steps: [{ ...step, cost: { credits: 20 } }] });
  const raised = prepared.run(game);
  assert.equal(raised.ok, false);
  assert.match(raised.reason, /费用已增加/);
  assert.equal(upgrade.count, 0);
  assert.equal(game.state.facilities.workshop, 0);
});

test('a newly added cost key on the same step is rejected before the native action runs', () => {
  const { bridge, game } = makeBridge({ at: 'workshop' });
  const upgrade = countCalls(game, 'upgradeFacility');
  const step = { key: 'facility:workshop', kind: 'facility', target: 'workshop', current: 0, required: 1, missing: {} };
  bridge.objectivePlan = () => ({ ok: true, purpose: '', steps: [step] });
  const quote = bridge.quoteObjectiveAction('ch2-workshop', 'facility:workshop');
  assert.equal(quote.ok, true);
  const prepared = quote.prepare();
  assert.equal(prepared.ok, true);
  bridge.objectivePlan = () => ({ ok: true, purpose: '', steps: [{ ...step, cost: { credits: 1 } }] });
  const raised = prepared.run(game);
  assert.equal(raised.ok, false);
  assert.match(raised.reason, /费用已增加/);
  assert.equal(upgrade.count, 0);
});

test('a stage change is rejected even when the fresh cost is lower', () => {
  const { bridge, game } = makeBridge({ at: 'workshop' });
  const upgrade = countCalls(game, 'upgradeFacility');
  const step = { key: 'facility:workshop', kind: 'facility', target: 'workshop', current: 0, required: 3, cost: { credits: 50 }, missing: {} };
  bridge.objectivePlan = () => ({ ok: true, purpose: '', steps: [step] });
  const quote = bridge.quoteObjectiveAction('ch2-workshop', 'facility:workshop');
  const prepared = quote.prepare();
  assert.equal(prepared.ok, true);
  bridge.objectivePlan = () => ({ ok: true, purpose: '', steps: [{ ...step, current: 1, cost: { credits: 30 } }] });
  const stale = prepared.run(game);
  assert.equal(stale.ok, false);
  assert.match(stale.reason, /阶段已变化/);
  assert.doesNotMatch(stale.reason, /费用已增加/);
  assert.equal(upgrade.count, 0);
});

test('a lower cost on the same stage is allowed and the native rule still owns the final charge', () => {
  const { bridge, game } = makeBridge({ bag: [['scrap', 20], ['circuit', 5]], credits: 200, at: 'workshop' });
  const upgrade = countCalls(game, 'upgradeFacility');
  const step = { key: 'facility:workshop', kind: 'facility', target: 'workshop', current: 0, required: 1, cost: { credits: 90 }, missing: {} };
  bridge.objectivePlan = () => ({ ok: true, purpose: '', steps: [step] });
  const quote = bridge.quoteObjectiveAction('ch2-workshop', 'facility:workshop');
  const prepared = quote.prepare();
  assert.equal(prepared.ok, true);
  bridge.objectivePlan = () => ({ ok: true, purpose: '', steps: [{ ...step, cost: { credits: 30 } }] });
  const result = bridge.perform(prepared.room, prepared.run);
  assert.equal(result.ok, true);
  assert.equal(upgrade.count, 1);
  assert.equal(game.state.credits, 145, 'the native facility cost decides the charge, not the shown quote');
  assert.equal(game.state.facilities.workshop, 1);
});

test('a quote bound to another character is rejected and never runs against the replacement', () => {
  const { bridge } = makeBridge();
  const other = new MudGame({ now: 1000 });
  const startActivity = countCalls(other, 'startActivity');
  const quote = bridge.quoteObjectiveAction('ch1-supply', 'supply');
  const prepared = quote.prepare();
  assert.equal(prepared.ok, true);
  bridge.game = other;
  const result = bridge.perform(prepared.room, prepared.run);
  assert.equal(result.ok, false);
  assert.match(result.reason, /角色档案已更换|不一致/);
  assert.equal(startActivity.count, 0);
  assert.equal(other.state.activity, null);
});

test('a quote can submit the native action at most once, even when the same callback is replayed', () => {
  const { bridge, game } = makeBridge({ bag: [['scrap', 20], ['circuit', 5]], credits: 200, claimed: ['ch1-patrol'], at: 'workshop' });
  const upgrade = countCalls(game, 'upgradeFacility');
  const quote = bridge.quoteObjectiveAction('ch2-workshop', 'facility:workshop');
  const prepared = quote.prepare();
  const first = bridge.perform(prepared.room, prepared.run);
  assert.equal(first.ok, true);
  assert.equal(upgrade.count, 1);
  const replayed = prepared.run(game);
  assert.equal(replayed.ok, false);
  assert.match(replayed.reason, /已经尝试提交/);
  assert.equal(upgrade.count, 1, 'a replay must not run the native action again');
  assert.equal(game.state.facilities.workshop, 1);
  assert.equal(game.state.credits, 145);
  const again = quote.prepare();
  assert.equal(again.ok, false);
  assert.match(again.reason, /已经尝试提交/);
});

// ---------------------------------------------------------------------------
// Position, zone and pending-dungeon locks reuse the shared service gate
// ---------------------------------------------------------------------------

test('a quote reached from the wrong position refuses to submit until the character really arrives', () => {
  const { bridge, game } = makeBridge({ bag: [['scrap', 20], ['circuit', 5]], credits: 200, claimed: ['ch1-patrol'], at: 'shelter' });
  const upgrade = countCalls(game, 'upgradeFacility');
  const quote = bridge.quoteObjectiveAction('ch2-workshop', 'facility:workshop');
  assert.equal(quote.ok, true, 'the read-only quote does not require arrival');
  const prepared = quote.prepare();
  assert.equal(prepared.ok, true, 'prepare only re-validates the shown ceiling and stage');
  const performed = bridge.perform(prepared.room, prepared.run);
  assert.equal(performed.ok, false);
  assert.match(performed.reason, /尚未抵达/);
  assert.equal(upgrade.count, 0);
  assert.equal(game.state.facilities.workshop, 0);
  assert.equal(game.state.credits, 200);
});

test('the same stale quote also refuses a direct run before arrival', () => {
  const { bridge, game } = makeBridge({ bag: [['scrap', 20], ['circuit', 5]], credits: 200, claimed: ['ch1-patrol'], at: 'shelter' });
  const upgrade = countCalls(game, 'upgradeFacility');
  const quote = bridge.quoteObjectiveAction('ch2-workshop', 'facility:workshop');
  const prepared = quote.prepare();
  const direct = prepared.run(game);
  assert.equal(direct.ok, false);
  assert.match(direct.reason, /尚未抵达/);
  assert.equal(upgrade.count, 0);
});

test('a quote outside the campus zone reuses the shared service gate', () => {
  const { bridge } = makeBridge();
  bridge.field = { active: true, isDungeon: false, zone: 'outskirts', simulation: { state: { field: {} } }, inCombat: () => false };
  assertRefused(bridge.quoteObjectiveAction('ch1-supply', 'supply'), { room: 'shelter', reason: /撤回校园/ });
});

test('a pending dungeon locks objective quotes and callbacks', () => {
  const { bridge, game } = makeBridge();
  const startActivity = countCalls(game, 'startActivity');
  game.state.pendingDungeon = { token: 'echo-abcdef123456' };
  assertRefused(bridge.quoteObjectiveAction('ch1-supply', 'supply'), { room: 'shelter', reason: /副本/ });
  assert.equal(startActivity.count, 0);
});

// ---------------------------------------------------------------------------
// The native facility reason never covers materials; the native rule is final
// ---------------------------------------------------------------------------

test('the native facility reason never covers materials: the quote refuses a shortfall through the plan gap', () => {
  const { bridge } = makeBridge({ bag: [['scrap', 1]], credits: 0, claimed: ['ch1-patrol'] });
  const plan = bridge.objectivePlan('ch2-workshop');
  const step = plan.steps.find(s => s.key === 'facility:workshop');
  assert.ok(step);
  assert.equal(step.reason, '', 'the facility reason only reports level/prerequisite/reputation');
  assert.ok(Object.keys(step.missing).length > 0, 'materials are reported through the plan gap, not the reason');
  const quote = bridge.quoteObjectiveAction('ch2-workshop', 'facility:workshop');
  assert.equal(quote.ok, false);
  assert.equal(quote.supported, true);
  assert.match(quote.reason, /资源尚未补齐/);
  assert.doesNotMatch(quote.reason, /声望|前置|最高等级/);
});

test('the quote is not a transaction: the native method still owns the final submission', () => {
  const { bridge, game } = makeBridge({ bag: [['scrap', 1]], credits: 0, at: 'workshop' });
  const upgrade = countCalls(game, 'upgradeFacility');
  const step = { key: 'facility:workshop', kind: 'facility', target: 'workshop', current: 0, required: 1, cost: { credits: 1 }, missing: {} };
  bridge.objectivePlan = () => ({ ok: true, purpose: '', steps: [step] });
  const quote = bridge.quoteObjectiveAction('ch2-workshop', 'facility:workshop');
  assert.equal(quote.ok, true);
  const prepared = quote.prepare();
  assert.equal(prepared.ok, true);
  const result = bridge.perform(prepared.room, prepared.run);
  assert.equal(result.ok, false);
  assert.match(result.message, /不足/, 'the native refusal message is the final word');
  assert.equal(upgrade.count, 1, 'the native rule is consulted exactly once');
  assert.equal(game.state.facilities.workshop, 0);
  assert.equal(game.state.credits, 0);
});

// ---------------------------------------------------------------------------
// Campus objective action UI: real execution button, disabled initial quote,
// failed prepare never requests
// ---------------------------------------------------------------------------

class FakeElement {
  constructor() { this.innerHTML = ''; this.sheet = { scrollTop: 0 }; this.listeners = {}; }
  addEventListener(type, handler) { this.listeners[type] = handler; }
  querySelector(selector) { return selector === '.sheet' ? this.sheet : null; }
  closest() { return null; }
}

function renderGoalsUI(bridge) {
  const calls = [];
  const element = new FakeElement();
  const ui = new CampusServicesUI(bridge, {
    element, esc: escapeHtml, icon: () => '',
    request: (...args) => calls.push(['request', ...args]),
    changed: (...args) => calls.push(['changed', ...args]),
  });
  ui.render();
  return { ui, element, calls };
}

function actionButtonIndex(html, label) {
  const match = html.match(new RegExp('data-rpg-action="(\\d+)"[^>]*>' + label));
  return match ? Number(match[1]) : -1;
}

function clickAction(element, index, disabled = false) {
  element.listeners.click({ target: { closest: selector => selector === '[data-rpg-action]' ? { dataset: { rpgAction: String(index) }, disabled } : null } });
}

test('the goals UI sends a supported campus action through request and never calls perform itself', () => {
  const { bridge, game } = makeBridge();
  const perform = countCalls(bridge, 'perform');
  const { element, calls } = renderGoalsUI(bridge);
  const html = element.innerHTML;
  assert.match(html, /无线电侦察简报/, 'the read-only advice section stays');
  assert.match(html, /营地即刻行动/, 'the campus action section is separate');
  const index = actionButtonIndex(html, '动身执行');
  assert.ok(index >= 0, 'a supported step must render a real campus action button');
  clickAction(element, index);
  const request = calls.find(entry => entry[0] === 'request');
  assert.ok(request, 'the click must go through the original service request');
  assert.equal(request[1], 'shelter');
  assert.equal(typeof request[2], 'function');
  assert.equal(calls.some(entry => entry[0] === 'changed'), false);
  assert.equal(perform.count, 0, 'the UI must not perform before the real service arrives');

  const result = bridge.perform(request[1], request[2]);
  assert.equal(result.ok, true);
  assert.equal(game.state.activity?.id, 'scavenge');
});

test('the goals UI disables the campus action when the first quote is unavailable', () => {
  const { bridge, game } = makeBridge();
  game.state.pendingDungeon = { token: 'echo-abcdef123456' };
  const { element, calls } = renderGoalsUI(bridge);
  const html = element.innerHTML;
  const button = html.match(/<button data-rpg-action="\d+"[^>]*>动身执行<\/button>/);
  assert.ok(button, 'the unavailable step still renders its row');
  assert.match(button[0], /disabled/);
  clickAction(element, actionButtonIndex(html, '动身执行'), true);
  assert.equal(calls.some(entry => entry[0] === 'request'), false);
});

test('a failed prepare reports the reason without requesting, clearing the queue or moving', () => {
  const { bridge, game } = makeBridge();
  const perform = countCalls(bridge, 'perform');
  const { element, calls } = renderGoalsUI(bridge);
  const index = actionButtonIndex(element.innerHTML, '动身执行');
  assert.ok(index >= 0);
  game.state.pendingDungeon = { token: 'echo-abcdef123456' };
  const roomBefore = game.state.roomId;
  clickAction(element, index);
  assert.equal(calls.some(entry => entry[0] === 'request'), false, 'a failed prepare must not request');
  const changed = calls.find(entry => entry[0] === 'changed');
  assert.ok(changed, 'the failure must be reported back to the page');
  assert.equal(changed[1].ok, false);
  assert.match(changed[1].reason, /副本/);
  assert.equal(perform.count, 0);
  assert.equal(game.state.activity, null);
  assert.equal(game.state.roomId, roomBefore);
});
