// Dedicated isolated tests for F11: Bridge.objectivePlan context and the read-only goals advice UI.
// Scope: this file only. It exercises the real production modules (src/ember/rpg-bridge.js,
// src/ember/services-ui.js, src/mud-engine.js) with in-memory fixtures; it never touches real
// saves, localStorage, the network, a browser or a build server.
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
const { QUESTS } = await import('../src/mud-data.js');

const escapeHtml = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

class FakeElement {
  constructor() { this.innerHTML = ''; this.sheet = { scrollTop: 0 }; this.listeners = {}; }
  addEventListener(type, handler) { this.listeners[type] = handler; }
  querySelector(selector) { return selector === '.sheet' ? this.sheet : null; }
  closest() { return null; }
}

function baseObjectives() {
  return [
    { id: 'ch1-supply', chapter: 1, name: '储备物资', description: '为避难所建立储备。', requires: [], unlocked: true, claimed: false, canClaim: false, progress: 0, target: 5, reward: { credits: 10 } },
    { id: 'ch1-train', chapter: 1, name: '恢复训练', description: '恢复基础生存能力。', requires: ['ch1-supply'], unlocked: true, claimed: false, canClaim: true, progress: 4, target: 4, reward: { credits: 20 } },
    { id: 'ch1-patrol', chapter: 1, name: '废墟巡逻', description: '建立战斗经验。', requires: ['ch1-train'], unlocked: true, claimed: true, canClaim: false, progress: 3, target: 3, reward: { credits: 30 } },
    { id: 'ch2-workshop', chapter: 2, name: '修复工坊', description: '完成首次修复。', requires: ['ch1-patrol'], unlocked: false, claimed: false, canClaim: false, progress: 0, target: 1, reward: { credits: 40 } },
  ];
}

function baseRepair() {
  return { ready: true, completed: false, requirements: [{ id: 'medical', name: '医疗站三级', current: 0, target: 3 }] };
}

function renderGoals(options = {}) {
  // Object.hasOwn keeps an explicit `repair: undefined` distinct from "not provided", so the
  // genuinely-missing worldRepair case is actually constructed instead of falling back.
  const objectives = options.objectives ?? baseObjectives();
  const plans = options.plans ?? new Map();
  const nullPlans = options.nullPlans ?? new Set();
  const repair = Object.hasOwn(options, 'repair') ? options.repair : baseRepair();
  const planCalls = [], spyActions = [];
  const game = {
    state: {
      name: '测试角色', level: 2, credits: 0, reputation: 0, inventory: {}, logs: [],
      quests: Object.fromEntries(QUESTS.map(q => [q.id, { accepted: false, claimed: false, progress: 0 }])),
    },
    getObjectives: () => objectives,
    getUnlocks: () => ({ worldRepair: repair, services: {}, zones: [] }),
    getContracts: () => [],
    getStoryChoices: () => [],
    claimObjective: id => { spyActions.push(['claimObjective', id]); return { ok: true }; },
    acceptQuest: id => { spyActions.push(['acceptQuest', id]); return { ok: true }; },
    claimQuest: id => { spyActions.push(['claimQuest', id]); return { ok: true }; },
    addTaskRoute: id => { spyActions.push(['addTaskRoute', id]); return { ok: true }; },
  };
  const bridge = {
    game, world: { player: { x: 0, z: 0 } },
    objectivePlan(id) { planCalls.push([...arguments]); if (nullPlans.has(id)) return null; return plans.has(id) ? plans.get(id) : { ok: false, purpose: '', steps: [] }; },
    // F12 Interface: this fixture isolates the read-only advice section, so every campus step is
    // reported as unsupported and adds no action button of its own. Real execution is covered by
    // tests/ember-objective-actions.test.js against the real bridge and MudGame.
    quoteObjectiveAction: () => ({ ok: false, supported: false, reason: '测试夹具：本页只读建议，不提供校园目标行动。' }),
    scheduleRouteQuote: () => ({ reason: '' }),
    serviceTargetReason: () => '',
    inventoryReason: () => '',
    perform: (...args) => { spyActions.push(['perform', ...args]); return { ok: true }; },
  };
  const element = new FakeElement();
  const ui = new CampusServicesUI(bridge, {
    element, esc: escapeHtml, icon: () => '',
    request: (...args) => spyActions.push(['request', ...args]),
    changed: (...args) => spyActions.push(['changed', ...args]),
  });
  const stateBefore = structuredClone(game.state);
  ui.render();
  return { ui, element, html: element.innerHTML, planCalls, spyActions, game, stateBefore };
}

// ---------------------------------------------------------------------------
// Bridge.objectivePlan: native read-only context
// ---------------------------------------------------------------------------

test('Bridge.objectivePlan prefers the real live outskirts/reactor field and keeps snapshots by reference', () => {
  for (const zone of ['outskirts', 'reactor']) {
    const snapshots = { outskirts: { state: { field: { objectives: {} } } } };
    const liveField = { objectives: { 'outskirts-purifier': false }, boss: { status: 'locked' } };
    const field = { active: true, isDungeon: false, zone, simulation: { state: { field: liveField } } };
    const game = { state: { fieldSnapshots: snapshots }, calls: [], getObjectivePlan(id, context) { this.calls.push({ id, context }); return { ok: true, marker: id, context }; } };
    const plan = CampusRpgBridge.prototype.objectivePlan.call({ game, field }, 'ch3-core');
    assert.equal(game.calls.length, 1, zone);
    assert.equal(game.calls[0].id, 'ch3-core', zone);
    assert.equal(game.calls[0].context.zone, zone, zone);
    assert.strictEqual(game.calls[0].context.field, liveField, zone);
    assert.strictEqual(game.calls[0].context.snapshots, snapshots, zone);
    assert.strictEqual(plan.context, game.calls[0].context, zone + ': native return passed through untouched');
  }
});

test('Bridge.objectivePlan gives no live field for inactive, dungeon, campus and unknown zones', () => {
  const cases = [
    ['inactive field', { active: false, isDungeon: false, zone: 'outskirts', simulation: { state: { field: {} } } }],
    ['dungeon field', { active: true, isDungeon: true, zone: 'outskirts', simulation: { state: { field: {} } } }],
    ['campus zone', { active: true, isDungeon: false, zone: 'campus', simulation: { state: { field: {} } } }],
    ['unknown zone', { active: true, isDungeon: false, zone: 'wasteland', simulation: { state: { field: {} } } }],
    ['no field object', undefined],
  ];
  for (const [label, field] of cases) {
    const snapshots = { outskirts: { state: { field: { objectives: {} } } } };
    const game = { state: { fieldSnapshots: snapshots }, seen: null, getObjectivePlan(id, context) { this.seen = context; return { ok: true }; } };
    CampusRpgBridge.prototype.objectivePlan.call({ game, field }, 'ch1-supply');
    assert.equal(game.seen.zone, 'campus', label);
    assert.equal(Object.hasOwn(game.seen, 'field'), false, label + ': must not carry a live field');
    assert.strictEqual(game.seen.snapshots, snapshots, label);
  }
});

test('Bridge.objectivePlan preserves undefined/null/array snapshots and never captures, refreshes or writes', () => {
  for (const snapshots of [undefined, null, []]) {
    const fieldState = { objectives: {}, boss: { status: 'locked' } };
    const field = { active: true, isDungeon: false, zone: 'outskirts', simulation: { state: { field: fieldState } } };
    const state = { fieldSnapshots: snapshots, credits: 7, inventory: { scrap: 3 } };
    const stateBefore = JSON.stringify(state), fieldBefore = JSON.stringify(field);
    const forbidden = [];
    const game = {
      state,
      getObjectivePlan(id, context) { return { ok: true, snapshotsSeen: context.snapshots }; },
      capture() { forbidden.push('capture'); }, refresh() { forbidden.push('refresh'); },
      checkpoint() { forbidden.push('checkpoint'); }, exportSnapshot() { forbidden.push('exportSnapshot'); },
      exportSave() { forbidden.push('exportSave'); }, saveInto() { forbidden.push('saveInto'); },
      advance() { forbidden.push('advance'); },
    };
    const plan = CampusRpgBridge.prototype.objectivePlan.call({ game, field }, 'ch1-supply');
    assert.deepEqual(forbidden, [], String(snapshots) + ': no side effect may run');
    assert.strictEqual(plan.snapshotsSeen, snapshots, String(snapshots) + ': original reference preserved');
    assert.equal(JSON.stringify(state), stateBefore, String(snapshots) + ': state untouched');
    assert.equal(JSON.stringify(field), fieldBefore, String(snapshots) + ': field untouched');
    assert.equal(Object.hasOwn(state, 'fieldSnapshots'), true, String(snapshots) + ': key not rewritten');
  }
});

test('Bridge.objectivePlan feeds the real native planner the same context it would receive directly', () => {
  const game = new MudGame({ now: 100000, seed: 31 });
  const objectives = game.getObjectives();
  game.state.story.claimed = objectives.slice(0, objectives.findIndex(o => o.id === 'ch1-supply')).map(o => o.id);
  const liveField = { objectives: {}, boss: { status: 'locked' }, warnings: [], turrets: [] };
  const field = { active: true, isDungeon: false, zone: 'outskirts', simulation: { state: { field: liveField } } };
  const bridged = CampusRpgBridge.prototype.objectivePlan.call({ game, field }, 'ch1-supply');
  const direct = game.getObjectivePlan('ch1-supply', { zone: 'outskirts', field: liveField, snapshots: game.state.fieldSnapshots });
  assert.deepEqual(bridged, direct);
  assert.equal(bridged.steps[0].kind, 'activity');
  assert.equal(bridged.steps[0].target, 'scavenge');
});

// ---------------------------------------------------------------------------
// CampusServicesUI goals branch: real interface use, honest rendering
// ---------------------------------------------------------------------------

test('goals UI asks the bridge for a plan once per unlocked unclaimed objective only', () => {
  const h = renderGoals();
  assert.deepEqual(h.planCalls.map(call => call[0]), ['ch1-supply', 'ch1-train']);
  for (const call of h.planCalls) assert.equal(call.length, 1, 'objectivePlan must be called with the objective id only');
  assert.match(h.html, /储备物资 · 侦察简报/);
  assert.match(h.html, /恢复训练 · 侦察简报/);
  assert.doesNotMatch(h.html, /修复工坊 · 侦察简报/);
  assert.doesNotMatch(h.html, /废墟巡逻 · 侦察简报/);
});

test('goals UI never fabricates steps when the plan reports ok:false', () => {
  const withSteps = renderGoals({
    plans: new Map([['ch1-supply', { ok: false, purpose: '', steps: [{ key: 'fake', kind: 'activity', label: '伪造步骤', target: 'scavenge' }] }]]),
  });
  assert.match(withSteps.html, /前线侦察哨暂未传回可行路线/);
  assert.doesNotMatch(withSteps.html, /伪造步骤/);
  assert.doesNotMatch(withSteps.html, /建议步骤/);

  const withPurpose = renderGoals({ plans: new Map([['ch1-supply', { ok: false, purpose: '原生未解锁说明', steps: [{ key: 'fake', kind: 'zone', label: '伪造清剿' }] }]]) });
  assert.match(withPurpose.html, /原生未解锁说明/);
  assert.doesNotMatch(withPurpose.html, /伪造清剿/);
});

test('goals UI tolerates a null plan without inventing an advice row', () => {
  const h = renderGoals({ nullPlans: new Set(['ch1-supply']) });
  assert.doesNotMatch(h.html, /储备物资 · 侦察简报/);
  assert.match(h.html, /恢复训练 · 侦察简报/);
});

test('goals UI keeps unknown and prototype-chain step kinds readable instead of mapping them', () => {
  const plans = new Map([['ch1-supply', {
    ok: true, purpose: '原生目的',
    steps: [
      { key: 'k-constructor', kind: 'constructor', label: '构造步骤' },
      { key: 'k-tostring', kind: 'toString', label: '字符串步骤' },
      { key: 'k-proto', kind: '__proto__', label: '原型步骤' },
      { key: 'k-new', kind: 'brandnew', label: '未知步骤' },
    ],
  }]]);
  const h = renderGoals({ plans });
  assert.match(h.html, /行动性质 constructor · 代号 k-constructor/);
  assert.match(h.html, /行动性质 toString · 代号 k-tostring/);
  assert.match(h.html, /行动性质 __proto__ · 代号 k-proto/);
  assert.match(h.html, /行动性质 brandnew · 代号 k-new/);
  assert.match(h.html, /原生目的/);
  assert.doesNotMatch(h.html, /行动性质 营地勤务/);
  assert.doesNotMatch(h.html, /\[object Object\]/);
  assert.doesNotMatch(h.html, /undefined/);
});

test('goals UI escapes every dynamic purpose, label, key, reason and name', () => {
  const objectives = baseObjectives();
  objectives[0].name = '目标<img src=x onerror=alert(1)>';
  objectives[1].description = '<script>alert(2)</script>';
  const plans = new Map([['ch1-supply', {
    ok: true, purpose: '<script>purpose()</script>',
    steps: [{ key: '"><b>key</b>', kind: 'mystery', label: '"><i>label</i>', reason: '<em>reason</em>' }],
  }]]);
  const h = renderGoals({ objectives, plans });
  assert.doesNotMatch(h.html, /<script>|<img |<em>|<i>/);
  assert.ok(h.html.includes('&lt;script&gt;purpose()&lt;/script&gt;'), 'purpose escaped');
  assert.ok(h.html.includes('目标&lt;img src=x onerror=alert(1)&gt;'), 'objective name escaped');
  assert.ok(h.html.includes('&lt;em&gt;reason&lt;/em&gt;'), 'reason escaped');
  assert.ok(h.html.includes('代号 &quot;&gt;&lt;b&gt;key&lt;/b&gt;'), 'unknown key escaped');
});

test('goals UI separates zero from missing, flags unmapped service points and field/dungeon steps', () => {
  const plans = new Map([['ch1-supply', {
    ok: true, purpose: '先建立储备。',
    steps: [
      { key: 'facility:workshop', kind: 'facility', label: '升级工坊至 1 级', target: 'workshop', current: 0, required: 1, cost: { credits: 50 }, missing: { credits: 50 } },
      { key: 'gather', kind: 'activity', label: '前往实验中心搜集材料', roomId: 'lab', target: 'scavenge' },
      { key: 'hunt', kind: 'zone', label: '进入废墟常规清剿', zone: 'outskirts', mode: 'patrol' },
      { key: 'dungeon', kind: 'dungeon', label: '查看隔离副本与整备条件' },
      { key: 'craft', kind: 'craft', label: '制造防护背心', target: 'armor' },
    ],
  }]]);
  const h = renderGoals({ plans });
  assert.match(h.html, /行动性质 工事扩建/);
  assert.match(h.html, /完成度 0\/1/);
  assert.match(h.html, /预计耗材 配给券 50/);
  assert.match(h.html, /紧缺物资 配给券 50/);
  assert.match(h.html, /联络据点 lab/);
  assert.match(h.html, /该楼宇尚处于封锁状态/);
  assert.match(h.html, /需按 \[V\] 深入校外危险区实地作战/);
  assert.match(h.html, /需前往运动场集结点刷卡进入隔离禁区/);
  assert.ok(h.html.includes('<small>行动性质 军工制造 · 目标 armor</small>'), 'a step without current/required shows no progress field');
});

test('goals UI lists locked follow-up objectives without unlocking or planning them', () => {
  const objectives = baseObjectives();
  objectives.push({ id: 'ch3-echo', chapter: 3, name: '隔离副本', description: '取得数据。', requires: ['ch1-patrol', 'unknown-goal'], unlocked: false, claimed: false, canClaim: false, progress: 0, target: 1, reward: {} });
  const h = renderGoals({ objectives });
  assert.match(h.html, /后续阶段要务（未解锁）/);
  assert.match(h.html, /修复工坊 · 第2阶段 · 待解锁/);
  assert.match(h.html, /隔离副本 · 第3阶段 · 待解锁/);
  assert.match(h.html, /需先完成：废墟巡逻、unknown-goal/);
  assert.ok(!h.planCalls.some(call => call[0] === 'ch2-workshop' || call[0] === 'ch3-echo'), 'locked goals are never planned');
});

test('goals UI shows ready and completed as independent original booleans and marks missing as unrecorded', () => {
  const readyOnly = renderGoals({ repair: { ready: true, completed: false, requirements: [{ id: 'medical', name: '医疗站三级', current: 0, target: 3 }, { id: 'reputation', name: '校园声望 60', current: undefined, target: 60 }] } });
  assert.match(readyOnly.html, /各项指标就绪：已达成/);
  assert.match(readyOnly.html, /重建工程验收：筹备中/);
  assert.match(readyOnly.html, /全部指标就绪后可在上方签收最终重建奖励/);
  assert.match(readyOnly.html, /医疗站三级 · 0\/3/);
  assert.match(readyOnly.html, /校园声望 60 · 未知\/60/);

  const doneOnly = renderGoals({ repair: { ready: false, completed: true, requirements: [] } });
  assert.match(doneOnly.html, /各项指标就绪：筹备中/);
  assert.match(doneOnly.html, /重建工程验收：已达成/);

  const unknownFlags = renderGoals({ repair: { requirements: [] } });
  assert.match(unknownFlags.html, /各项指标就绪：未知/);
  assert.match(unknownFlags.html, /重建工程验收：未知/);

  const absent = renderGoals({ repair: undefined });
  assert.match(absent.html, /防线重建指标/);
  assert.match(absent.html, /暂无侦测数据/);
});

test('goals UI renders read-only advice, performs no action and keeps the original claim/quest buttons', () => {
  const plans = new Map([['ch1-supply', { ok: true, purpose: 'p', steps: [{ key: 'a', kind: 'activity', label: 'x', roomId: 'shelter', target: 'scavenge' }] }]]);
  const h = renderGoals({ plans });
  assert.deepEqual(h.spyActions, [], 'render must not run any game action');
  assert.deepEqual(h.game.state, h.stateBefore, 'render must not mutate state');
  assert.match(h.html, /电台值班员根据当前营地储备整理了以下侦察情报/);
  assert.match(h.html, /仅供制定生存路线参考/);
  assert.match(h.html, /可在下方「营地即刻行动」直接动身前往对应据点/);
  const expectedButtons = baseObjectives().filter(o => o.unlocked || o.claimed).length + QUESTS.length * 2;
  assert.equal(h.ui.actions.length, expectedButtons, 'advice rows add no buttons of their own');
  assert.ok(h.ui.actions.some(action => action.room === 'shelter'), 'original claim path preserved');
});
