// Isolated tests for the read-only progress dashboard backend (F-dashboard).
// Scope: this file only. It exercises the real production modules
// (scripts/progress-data.mjs, scripts/progress-dashboard.mjs) with in-memory
// fixtures and a loopback HTTP server on 127.0.0.1:0. It never starts Orca,
// reads real processes/credentials/character saves, or touches the network.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import path from 'node:path';
import { existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

import { buildSnapshot, createCollector } from '../scripts/progress-data.mjs';
import { createDashboardServer } from '../scripts/progress-dashboard.mjs';

const ROOT = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const GAME_FILES = ['src/ember/rpg-bridge.js', 'src/ember/services-ui.js'];
const NOW = Date.parse('2026-11-02T06:00:00Z');
const sha = value => createHash('sha256').update(value).digest('hex');
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const workersSource = { id: 'workers', name: 'Orca会话', ok: true, lastSuccessAt: '2026-11-02T06:00:00Z', error: null };

// ---------------------------------------------------------------------------
// fixtures
// ---------------------------------------------------------------------------

// 29 task items across two levels, exactly 10 complete; every other state stays "not complete".
function goalFixture() {
  const complete = Array.from({ length: 10 }, (_, i) => ({ id: `p0-done-${i}`, title: `已完成项 ${i}`, status: 'complete' }));
  const subtasks = [
    { id: 'sub-pending', title: '待验收子项', status: 'pending' },
    { id: 'sub-ready', title: '待派单子项', status: 'ready' },
    { id: 'sub-active', title: '进行中子项', status: 'active' },
    { id: 'sub-running', title: '运行中子项', status: 'running' },
    { id: 'sub-blocked', title: '阻塞子项', status: 'blocked' },
    { id: 'sub-failed', title: '失败子项', status: 'failed' },
    { id: 'sub-skipped', title: '跳过子项', status: 'skipped' },
    { id: 'sub-mystery', title: '未知状态子项', status: 'mystery' },
  ];
  const group = { id: 'p0-group', title: 'P0业务迁移', status: 'pending', subtasks };
  const rest = Array.from({ length: 10 }, (_, i) => ({
    id: `p0-open-${i}`, title: `未验收项 ${i}`,
    status: ['pending', 'ready', 'active', 'running', 'blocked', 'failed', 'skipped', 'mystery'][i % 8],
  }));
  return {
    status: 'paused', activePath: '.pi/goals/active.md', updatedAt: '2026-11-02T05:00:00Z',
    taskList: { currentTaskId: 'task_b0d93b89771f', tasks: [...complete, group, ...rest] },
  };
}

function snapshotFixture(overrides = {}) {
  return {
    schemaVersion: 1, generatedAt: '2026-11-02T06:00:00Z', refreshIntervalMs: 4000,
    sources: [workersSource],
    project: {
      name: '校园余烬 · 项目进度',
      goal: { status: 'paused', statusLabel: '已暂停', completed: 10, total: 29, currentTaskId: null, updatedAt: null, groups: [] },
      baseline: { feature: 'F11', commit: 'abc123', adopted: true, sourceOnly: true, matching: true, hashes: [] },
      checks: { automaticTests: true, browser: false, audit: false, build: false },
    },
    tests: [], sessions: [],
    taskSummary: { total: 0, delivered: 0, failed: 0, active: 0, waiting: 0, unknown: 0 },
    history: [], milestones: [], alerts: [],
    ...overrides,
  };
}

function memoryFiles(rootDir, entries) {
  const files = new Map();
  for (const [relative, content] of Object.entries(entries)) files.set(path.normalize(path.resolve(rootDir, relative)), content);
  return async (filePath) => {
    const key = path.normalize(filePath);
    if (!files.has(key)) { const error = new Error('missing ' + key); error.code = 'ENOENT'; throw error; }
    const value = files.get(key);
    return typeof value === 'string' ? value : JSON.stringify(value);
  };
}

// ---------------------------------------------------------------------------
// buildSnapshot: goal hierarchy, paused state, honest completion
// ---------------------------------------------------------------------------

test('goal hierarchy counts exactly the complete items (10/29) and keeps the real paused state', () => {
  const snapshot = buildSnapshot({ goal: goalFixture(), sources: [{ id: 'tasks', name: 'Orca任务', ok: true }], now: NOW });
  const goal = snapshot.project.goal;
  assert.equal(goal.total, 29);
  assert.equal(goal.completed, 10);
  assert.equal(goal.status, 'paused');
  assert.equal(goal.statusLabel, '已暂停');
  assert.equal(goal.currentTaskId, 'task_b0d93b89771f');
  assert.equal(goal.updatedAt, '2026-11-02T05:00:00.000Z');
  // Nested groups keep the original ids/status and map labels without inventing completion.
  const group = goal.groups.find(item => item.id === 'p0-group');
  assert.equal(group.children.length, 8);
  assert.equal(group.children[0].id, 'sub-pending');
  assert.equal(group.children[0].statusLabel, '待验收');
  assert.equal(group.children.find(item => item.id === 'sub-failed').statusLabel, '任务失败');
  assert.equal(group.children.find(item => item.id === 'sub-mystery').statusLabel, '状态无法核实');
  // Not-verified work is never rendered as complete, and the goal itself is not "已完成".
  assert.ok(!JSON.stringify(group.children).includes('"statusLabel":"已完成"'));
  assert.notEqual(goal.statusLabel, '已完成');
  assert.equal(snapshot.project.checks.browser, false);
  assert.equal(snapshot.project.checks.audit, false);
  assert.equal(snapshot.project.checks.build, false);
  assert.equal(snapshot.project.checks.automaticTests, true);
  assert.ok(snapshot.alerts.some(alert => alert.level === 'warning' && alert.title === '主目标已暂停'));
});

test('missing or malformed goal data reports null totals instead of a fabricated zero', () => {
  for (const goal of [null, undefined, { status: 'paused', taskList: {} }, { status: 'paused', taskList: { tasks: 'nope' } }]) {
    const snapshot = buildSnapshot({ goal, now: NOW });
    assert.equal(snapshot.project.goal.completed, null, JSON.stringify(goal));
    assert.equal(snapshot.project.goal.total, null, JSON.stringify(goal));
    assert.equal(snapshot.project.goal.groups.length, 0);
  }
  const unknown = buildSnapshot({ now: NOW });
  assert.equal(unknown.project.goal.status, 'unknown');
  assert.equal(unknown.project.goal.statusLabel, '状态未记录');
  assert.equal(unknown.project.goal.completed, null);
});

// ---------------------------------------------------------------------------
// buildSnapshot: sessions, delivery vs liveness, ownership
// ---------------------------------------------------------------------------

test('a delivered session stays separate from its live process and keeps the newest task plus attempt history', () => {
  const tasks = [{ id: 'task_new', task_title: '新任务标题' }, { id: 'task_old', task_title: '旧任务标题' }];
  const workers = [
    { agentTerminalHandle: 'term_same', taskId: 'task_new', dispatchId: 'ctx_new', projection: { outcome: 'succeeded', stage: { activity: 'idle' }, liveness: { verdict: 'live', observedAt: '2026-11-02T05:59:30Z' } } },
    { agentTerminalHandle: 'term_same', taskId: 'task_old', dispatchId: 'ctx_old', projection: { outcome: 'working', stage: { activity: 'working' }, liveness: { verdict: 'live', observedAt: '2026-11-02T05:10:00Z' } } },
  ];
  const snapshot = buildSnapshot({ tasks, workers, roles: { model: 'cline-workers/cline-pass/deepseek-v4.1-flash', roles: [] }, sources: [workersSource], now: NOW });
  const rows = snapshot.sessions.filter(session => session.id === 'term_same');
  assert.equal(rows.length, 1, 'one row per terminal');
  const session = rows[0];
  assert.equal(session.attempts, 2);
  // Newest fleet row wins: the old dispatch must not leak into the current row.
  assert.equal(session.title, '新任务标题');
  assert.equal(session.taskId, 'task_new');
  assert.equal(session.dispatchId, 'ctx_new');
  // Delivery and liveness are two independent badges.
  assert.equal(session.taskState, 'delivered');
  assert.equal(session.taskLabel, '任务已交付');
  assert.equal(session.liveness, 'live');
  assert.equal(session.livenessLabel, '进程在线（运行态回执）');
  assert.match(session.activityLabel, /已交付不等于已采用或验收/);
  assert.notEqual(session.taskLabel, '正在处理任务');
  assert.equal(session.attention, false);
});

test('exited, stale, unknown and unavailable sources are never presented as working', () => {
  const make = projection => buildSnapshot({
    tasks: [{ id: 'task_x', task_title: '任务X' }],
    workers: [{ agentTerminalHandle: 'term_live', taskId: 'task_x', projection }],
    sources: [workersSource], now: NOW,
  }).sessions.find(session => session.id === 'term_live');

  const exited = make({ outcome: 'working', stage: { activity: 'working' }, liveness: { verdict: 'exited', observedAt: '2026-11-02T05:59:30Z' } });
  assert.equal(exited.liveness, 'exited');
  assert.equal(exited.livenessLabel, '进程已退出');
  assert.notEqual(exited.taskState, 'active');
  assert.equal(exited.taskState, 'unknown');
  assert.equal(exited.taskLabel, '进程已退出，任务尚未交付');

  const stale = make({ outcome: 'working', stage: { activity: 'working' }, liveness: { verdict: 'live', observedAt: '2026-11-02T05:00:00Z' } });
  assert.equal(stale.liveness, 'unverifiable');
  assert.equal(stale.livenessLabel, '进程记录已过期，无法核实');
  assert.notEqual(stale.livenessLabel, '进程在线（运行态回执）');
  assert.notEqual(stale.taskState, 'active');
  assert.equal(stale.taskState, 'unknown');
  assert.equal(stale.taskLabel, '执行状态已过期，当前进展无法核实');

  // A verdict without an observation time counts as stale, not as online.
  const noTime = make({ outcome: 'working', stage: { activity: 'working' }, liveness: { verdict: 'live' } });
  assert.equal(noTime.livenessLabel, '进程记录已过期，无法核实');
  assert.notEqual(noTime.taskState, 'active');

  // No liveness record at all: unverifiable, and an unconfirmed activity is not "working".
  const noLiveness = make({ outcome: 'working', stage: { activity: 'working' } });
  assert.equal(noLiveness.liveness, 'unverifiable');
  assert.equal(noLiveness.livenessLabel, '进程状态无法核实');
  assert.equal(noLiveness.taskState, 'unknown');

  // No projection evidence at all must stay "unknown", not "working".
  const bare = make({});
  assert.equal(bare.taskState, 'unknown');
  assert.equal(bare.taskLabel, '执行进展无法核实');
  assert.notEqual(bare.taskState, 'active');

  // A dispatch/ready record with fresh evidence is "waiting", never "currently working".
  const dispatched = make({ outcome: 'ready', liveness: { verdict: 'live', observedAt: '2026-11-02T05:59:30Z' } });
  assert.equal(dispatched.taskState, 'waiting');
  assert.equal(dispatched.taskLabel, '已派单，开始执行未独立确认');

  // The same dispatch record without fresh evidence falls back to unknown instead of waiting.
  const dispatchedStale = make({ outcome: 'ready' });
  assert.equal(dispatchedStale.taskState, 'unknown');
  assert.equal(dispatchedStale.taskLabel, '执行状态已过期，当前进展无法核实');
});

test('role records without live evidence stay unknown, and the coordinator is a recorded card', () => {
  const snapshot = buildSnapshot({
    tasks: [], workers: [],
    roles: {
      model: 'cline-workers/cline-pass/deepseek-v4.1-flash',
      coordinator: { terminal: 'term_coord', task: '采集真实状态并接入只读仪表盘' },
      roles: [{ terminal: 'term_role', label: '专职测试', title: '仪表盘测试', task: 'task_b0d93b89771f', dispatch: 'ctx_4163f7121a79' }],
    },
    sources: [workersSource], now: NOW,
  });
  const role = snapshot.sessions.find(session => session.id === 'term_role');
  assert.equal(role.taskState, 'unknown');
  assert.equal(role.taskLabel, '派单记录存在，运行态尚未核实');
  assert.equal(role.attention, true);
  assert.equal(role.sourceFresh, false);
  assert.equal(role.attempts, 0);
  const coordinator = snapshot.sessions.find(session => session.role === '总控');
  assert.equal(coordinator.id, 'term_coord');
  assert.equal(coordinator.taskState, 'recorded');
  assert.equal(coordinator.taskLabel, '当前协调分工记录');
  assert.match(coordinator.activityLabel, /不冒充实时执行证明/);
  assert.equal(coordinator.attention, false);
  // Without a coordinator record in the roles file the dashboard must not invent a card.
  const withoutCoordinator = buildSnapshot({ tasks: [], workers: [], roles: { model: 'm', roles: [] }, sources: [workersSource], now: NOW });
  assert.deepEqual(withoutCoordinator.sessions, []);
});

test('a failed status source turns its sessions unverifiable and never fabricates green counts', () => {
  const snapshot = buildSnapshot({
    tasks: [{ id: 'task_a', task_title: '任务A', status: 'completed' }],
    workers: [{ agentTerminalHandle: 'term_live', taskId: 'task_a', projection: { outcome: 'working', stage: { activity: 'working' }, liveness: { verdict: 'live', observedAt: '2026-11-02T05:59:30Z' } } }],
    runtime: null,
    sources: [{ id: 'workers', name: 'Orca会话', ok: false, lastSuccessAt: '2026-11-02T05:00:00Z', error: '读取失败' }],
    now: NOW,
  });
  const session = snapshot.sessions.find(item => item.id === 'term_live');
  assert.equal(session.liveness, 'unverifiable');
  assert.equal(session.livenessLabel, '状态来源不可用');
  assert.equal(session.sourceFresh, false);
  assert.equal(session.attention, true);
  assert.match(session.activityLabel, /保留最近快照/);
  assert.ok(snapshot.alerts.some(alert => alert.level === 'warning' && alert.title === 'Orca会话暂不可用'));
  // No tasks source => null, not 0; and runtime stays unreachable.
  assert.equal(snapshot.taskSummary.total, null);
  assert.equal(snapshot.taskSummary.delivered, null);
  assert.equal(snapshot.runtime.reachable, false);
  assert.equal(snapshot.runtime.runtimeId, null);
});

test('task summary counts only when the task source is available and reports the unknown remainder', () => {
  const tasks = [
    { id: 't1', task_title: 'A', status: 'completed' },
    { id: 't2', task_title: 'B', status: 'failed' },
    { id: 't3', task_title: 'C', status: 'active' },
    { id: 't4', task_title: 'D', status: 'ready' },
    { id: 't5', task_title: 'E', status: 'mystery' },
  ];
  const snapshot = buildSnapshot({ tasks, sources: [{ id: 'tasks', name: 'Orca任务', ok: true }], now: NOW });
  assert.deepEqual(snapshot.taskSummary, { total: 5, delivered: 1, failed: 1, active: 1, waiting: 1, unknown: 1 });
  assert.equal(snapshot.history.length, 5);
  assert.equal(snapshot.history[0].id, 't5');
});

// ---------------------------------------------------------------------------
// buildSnapshot: automatic test evidence
// ---------------------------------------------------------------------------

test('test evidence keeps the original failure and the last pass apart, per run', () => {
  const testEvidence = {
    baseline: 'abc123', at: '2026-11-02T04:09:00Z',
    focused: { tests: 13, pass: 13, fail: 0, exit: 0 },
    suite: { tests: 331, pass: 331, fail: 0, exit: 0 },
    logs: [
      { path: '/scratch/focused.log', tests: 13, pass: 12, fail: 1, exit: 1 },
      { path: '/scratch/full.log', tests: 331, pass: 330, fail: 1, exit: 1 },
      { path: '/scratch/focused2.log', tests: 13, pass: 13, fail: 0, exit: 0 },
      { path: '/scratch/full2.log', tests: 331, pass: 331, fail: 0, exit: 0 },
    ],
    sourceHashes: { [GAME_FILES[0]]: 'h1', [GAME_FILES[1]]: 'h2' },
  };
  const snapshot = buildSnapshot({
    testEvidence, integration: { commit: 'abc123', adopted: true, hashes: {} },
    sourceHashes: { [GAME_FILES[0]]: 'h1', [GAME_FILES[1]]: 'h2' }, sources: [], now: NOW,
  });
  const game = snapshot.tests.find(item => item.id === 'game');
  assert.equal(game.focused.tests, 13);
  assert.equal(game.focused.fail, 0);
  assert.equal(game.suite.tests, 331);
  assert.equal(game.suite.pass, 331);
  assert.equal(game.firstFailurePreserved, true);
  assert.equal(game.firstAttempts.length, 2);
  assert.deepEqual(game.firstAttempts.map(run => run.fail), [1, 1]);
  assert.equal(game.baselineMatches, true);
  assert.equal(game.currentSourceMatch, true);
  assert.equal(game.baseline, 'abc123');
  assert.equal(game.at, '2026-11-02T04:09:00.000Z');
});

test('a missing test record produces no entry, and absent counters stay null instead of zero', () => {
  assert.deepEqual(buildSnapshot({ sources: [], now: NOW }).tests, []);
  const partial = buildSnapshot({ testEvidence: { focused: { tests: 13, pass: 13 }, logs: [] }, sources: [], now: NOW });
  const game = partial.tests.find(item => item.id === 'game');
  assert.equal(game.focused.tests, 13);
  assert.equal(game.focused.fail, null);
  assert.equal(game.focused.exit, null);
  assert.equal(game.suite, null);
  assert.equal(game.baseline, null);
  assert.equal(game.baselineMatches, null);
  assert.equal(game.firstFailurePreserved, false);
});

test('a source-hash drift is reported instead of reusing historical passes', () => {
  const testEvidence = {
    baseline: 'abc123', focused: { tests: 13, pass: 13, fail: 0, exit: 0 }, suite: { tests: 331, pass: 331, fail: 0, exit: 0 },
    logs: [{ path: '/scratch/full2.log', tests: 331, pass: 331, fail: 0, exit: 0 }],
    sourceHashes: { [GAME_FILES[0]]: 'old', [GAME_FILES[1]]: 'h2' },
  };
  const snapshot = buildSnapshot({
    testEvidence, integration: { commit: 'other', adopted: true, hashes: { [GAME_FILES[0]]: 'expected-a', [GAME_FILES[1]]: 'expected-b' } },
    sourceHashes: { [GAME_FILES[0]]: 'actual-a', [GAME_FILES[1]]: 'actual-b' }, sources: [], now: NOW,
  });
  const game = snapshot.tests.find(item => item.id === 'game');
  assert.equal(game.currentSourceMatch, false);
  assert.equal(game.baselineMatches, false);
  assert.equal(snapshot.project.baseline.matching, false);
  assert.ok(snapshot.alerts.some(alert => alert.level === 'error' && alert.title === '历史测试与当前源码不一致'));
  assert.ok(snapshot.alerts.some(alert => alert.level === 'error' && alert.title === '当前源码或采用引用已变化'));
});

// ---------------------------------------------------------------------------
// buildSnapshot: r11 authorization is not execution, and real child results stay real
// ---------------------------------------------------------------------------

test('a restored authorization is neither an execution nor a pass, and only a real startedAt moves the matching check', () => {
  const policy = {
    version: 1, authorizedAt: '2026-11-02T15:57:46.901Z', authority: '用户选择恢复范围2，随后主Goal已恢复active',
    allowed: { automaticTests: true, build: true, audit: true, browser: true, newWorkspace: false },
    isolatedDataOnly: true, gameSaveAccess: false, yoloMode: false,
  };
  const authorized = buildSnapshot({ policy, sources: [workersSource], now: NOW });
  assert.equal(authorized.project.authorization.allowed.automaticTests, true);
  assert.equal(authorized.project.authorization.allowed.build, true);
  assert.equal(authorized.project.authorization.allowed.audit, true);
  assert.equal(authorized.project.authorization.allowed.browser, true);
  assert.equal(authorized.project.authorization.allowed.newWorkspace, false);
  assert.equal(authorized.project.authorization.authorizedAt, '2026-11-02T15:57:46.901Z');
  assert.equal(authorized.project.authorization.isolatedDataOnly, true);
  // allowed:true 只是许可：既不代表已执行，也不代表已通过。
  assert.equal(authorized.project.verification, null);
  assert.equal(authorized.project.checks.build, false);
  assert.equal(authorized.project.checks.audit, false);
  assert.equal(authorized.project.checks.browser, false);
  // automaticTests 是既有字段，只表示“执行过”，不能当授权或通过。
  assert.equal(authorized.project.checks.automaticTests, true);
  // 没有授权记录时不凭空造授权对象。
  assert.equal(buildSnapshot({ sources: [workersSource], now: NOW }).project.authorization, null);

  const verification = {
    version: 1, wave: 'r11', updatedAt: '2026-11-02T16:05:00Z',
    tests: { status: 'running', startedAt: '2026-11-02T16:01:00Z', exit: null, command: [process.execPath, '--test', 'tests/*.test.js'] },
    build: { status: 'not-started' },
    audit: { status: 'running', startedAt: '2026-11-02T16:02:00Z', commands: [
      { name: 'audit:economy', status: 'passed', exit: 0 },
      { name: 'audit:campaign', status: 'failed', exit: 1 },
    ] },
    browser: { status: 'not-started' },
  };
  const running = buildSnapshot({ policy, verification, sources: [workersSource], now: NOW });
  // 只有真实 startedAt 才点亮对应 check；未开始的阶段仍为 false。
  assert.equal(running.project.checks.audit, true);
  assert.equal(running.project.checks.build, false);
  assert.equal(running.project.checks.browser, false);
  // 真实 status/exit/commands 原样保留，不因 allowed 为 true 而变成通过。
  assert.equal(running.project.verification.updatedAt, '2026-11-02T16:05:00.000Z');
  assert.equal(running.project.verification.tests.status, 'running');
  assert.equal(running.project.verification.tests.exit, null);
  assert.deepEqual(running.project.verification.tests.command, [process.execPath, '--test', 'tests/*.test.js']);
  assert.equal(running.project.verification.build.status, 'not-started');
  assert.equal(running.project.verification.audit.status, 'running');
  assert.equal(running.project.verification.audit.commands.length, 2);
  assert.deepEqual(running.project.verification.audit.commands[0], { name: 'audit:economy', status: 'passed', exit: 0 });
  assert.deepEqual(running.project.verification.audit.commands[1], { name: 'audit:campaign', status: 'failed', exit: 1 });

  // startedAt 出现后对应 check 才变化；失败和退出码不会被改写成通过。
  const started = buildSnapshot({ policy, verification: { ...verification, build: { status: 'failed', startedAt: '2026-11-02T16:03:00Z', exit: 1 }, browser: { status: 'running', startedAt: '2026-11-02T16:04:00Z' } }, sources: [workersSource], now: NOW });
  assert.equal(started.project.checks.build, true);
  assert.equal(started.project.checks.browser, true);
  assert.equal(started.project.verification.build.status, 'failed');
  assert.equal(started.project.verification.build.exit, 1);
  assert.equal(started.project.checks.automaticTests, true);
});

test('a disclosed dashboard process deviation raises its own warning and is never silently dropped', () => {
  const withDeviation = buildSnapshot({ dashboardEvidence: { processDeviation: { knownDeviation: true } }, sources: [workersSource], now: NOW });
  const alert = withDeviation.alerts.find(item => item.title === '已披露的仪表盘测试偏差');
  assert.ok(alert, JSON.stringify(withDeviation.alerts));
  assert.equal(alert.level, 'warning');
  assert.match(alert.detail, /额外重复了一次聚焦测试/);
  assert.match(alert.detail, /不追认为授权的一次/);
  assert.equal(alert.reference, '.pi/orca/r10/dashboard-test-report.md');
  // 无偏差时不造告警，也不与 r9 的游戏测试偏差告警混为一条。
  const clean = buildSnapshot({ dashboardEvidence: { baseline: 'abc123' }, sources: [workersSource], now: NOW });
  assert.equal(clean.alerts.some(item => item.title === '已披露的仪表盘测试偏差'), false);
  const gameOnly = buildSnapshot({ testEvidence: { processDeviation: { knownDeviation: true } }, sources: [workersSource], now: NOW });
  assert.equal(gameOnly.alerts.some(item => item.title === '已披露的仪表盘测试偏差'), false);
  assert.ok(gameOnly.alerts.some(item => item.title === '已披露的测试流程偏差'));
});

// ---------------------------------------------------------------------------
// createCollector: injected memory reads, fixed CLI replies, clock
// ---------------------------------------------------------------------------

function collectorFixture({ failExecute = false, failGoalOnSecondCall = false } = {}) {
  const rootDir = path.resolve('C:/mem/project');
  const cliPath = path.resolve('C:/mem/orca');
  const bridgeBytes = 'BRIDGE-BYTES', uiBytes = 'UI-BYTES';
  const goal = goalFixture();
  const tasks = [
    { id: 'task_b0d93b89771f', task_title: '仪表盘测试', status: 'active' },
    { id: 'task_old', task_title: '旧任务', status: 'completed' },
  ];
  const workerNew = { agentTerminalHandle: 'term_test', taskId: 'task_b0d93b89771f', dispatchId: 'ctx_4163f7121a79', projection: { outcome: 'working', stage: { activity: 'working' }, liveness: { verdict: 'live', observedAt: '2026-11-02T05:59:30Z' } } };
  const workerOld = { agentTerminalHandle: 'term_test', taskId: 'task_old', dispatchId: 'ctx_old', projection: { outcome: 'succeeded', liveness: { verdict: 'exited', observedAt: '2026-11-02T05:00:00Z' } } };
  const entries = {
    'goal.json': goal,
    '.pi/orca/r9/f11-integration.json': { commit: 'abc123', adopted: true, hashes: { [GAME_FILES[0]]: sha(bridgeBytes), [GAME_FILES[1]]: sha(uiBytes) } },
    '.pi/orca/r9/dedicated-test-final-evidence.json': { baseline: 'abc123', focused: { tests: 13, pass: 13, fail: 0, exit: 0 }, suite: { tests: 331, pass: 331, fail: 0, exit: 0 }, logs: [{ path: '/scratch/full.log', tests: 331, pass: 330, fail: 1, exit: 1 }] },
    'roles.json': { model: 'cline-workers/cline-pass/deepseek-v4.1-flash', roles: [{ terminal: 'term_test', label: '专职测试', title: '仪表盘测试', task: 'task_b0d93b89771f', dispatch: 'ctx_4163f7121a79' }] },
    [GAME_FILES[0]]: bridgeBytes,
    [GAME_FILES[1]]: uiBytes,
  };
  const readFile = memoryFiles(rootDir, entries);
  const calls = [];
  let goalReads = 0;
  const wrappedRead = async (filePath, encoding) => {
    if (path.normalize(filePath).endsWith(path.normalize('goal.json'))) {
      goalReads += 1;
      if (failGoalOnSecondCall && goalReads > 1) { const error = new Error('boom'); error.code = 'ENOENT'; throw error; }
    }
    return readFile(filePath, encoding);
  };
  const execute = async (file, args) => {
    calls.push([file, args]);
    if (failExecute) throw new Error('cli unavailable');
    if (file === 'git') return 'abc123\n';
    if (args[0] === 'status') return JSON.stringify({ ok: true, result: { runtime: { reachable: true, runtimeId: 'run_fbcea1ab9d75' } } });
    if (args[1] === 'worker-list') {
      const cursor = args.indexOf('--cursor');
      if (cursor === -1) return JSON.stringify({ ok: true, result: { workers: [workerNew], page: { hasMore: true, nextCursor: 'page-2' } } });
      return JSON.stringify({ ok: true, result: { workers: [workerOld], page: { hasMore: false } } });
    }
    if (args[1] === 'task-list') return JSON.stringify({ ok: true, result: { tasks } });
    throw new Error('unexpected read-only command');
  };
  return { rootDir, cliPath, readFile: wrappedRead, execute, calls, goal };
}

test('the collector reads only allow-listed commands and normalises injected status into one snapshot', async () => {
  const fixture = collectorFixture();
  const collect = createCollector({ root: fixture.rootDir, cliPath: fixture.cliPath, runId: 'run_test', goalFile: 'goal.json', roleFile: 'roles.json', clock: () => NOW, execute: fixture.execute, readFile: fixture.readFile });
  const snapshot = await collect();

  assert.equal(snapshot.schemaVersion, 1);
  assert.equal(snapshot.generatedAt, new Date(NOW).toISOString());
  assert.ok(snapshot.sources.every(source => source.ok === true), JSON.stringify(snapshot.sources.filter(source => !source.ok)));
  assert.equal(snapshot.project.goal.completed, 10);
  assert.equal(snapshot.project.goal.total, 29);
  assert.equal(snapshot.project.goal.statusLabel, '已暂停');
  assert.equal(snapshot.project.baseline.matching, true);
  assert.equal(snapshot.project.baseline.refMatches, true);
  assert.equal(snapshot.runtime.reachable, true);
  assert.equal(snapshot.runtime.runtimeId, 'run_fbcea1ab9d75');
  // Fleet pagination is followed and both pages belong to one terminal with 2 attempts.
  const session = snapshot.sessions.find(item => item.id === 'term_test');
  assert.equal(session.attempts, 2);
  assert.equal(session.taskId, 'task_b0d93b89771f');
  assert.equal(session.title, '仪表盘测试');
  assert.equal(session.taskState, 'active');
  assert.equal(session.liveness, 'live');
  assert.equal(snapshot.taskSummary.total, 2);
  assert.equal(snapshot.tests.find(item => item.id === 'game').firstFailurePreserved, true);
  // The optional dashboard evidence file is absent: an optional source stays ok but unavailable.
  const optional = snapshot.sources.find(source => source.id === 'dashboard-tests');
  assert.equal(optional.ok, true);
  assert.equal(optional.available, false);
  assert.equal(optional.error, null);
  assert.equal(snapshot.tests.some(item => item.id === 'dashboard'), false);

  // Only read-only commands may run, and only against the Orca CLI or git.
  for (const [file, args] of fixture.calls) {
    assert.ok(file === fixture.cliPath || file === 'git', 'unexpected executable ' + file);
    for (const forbidden of ['send', 'check', 'ack', 'dispatch', 'claim', 'cancel', 'kill']) assert.ok(!args.includes(forbidden), 'forbidden command ' + forbidden);
    if (file === 'git') assert.deepEqual(args, ['--no-optional-locks', 'rev-parse', 'pi/orca-integration-r1']);
    else if (args[0] === 'orchestration') assert.ok(['worker-list', 'task-list'].includes(args[1]));
    else assert.deepEqual(args, ['status', '--json']);
  }
});

test('a source failure keeps the previous value and reports a safe error without inventing data', async () => {
  const fixture = collectorFixture({ failGoalOnSecondCall: true });
  const collect = createCollector({ root: fixture.rootDir, cliPath: fixture.cliPath, runId: 'run_test', goalFile: 'goal.json', roleFile: 'roles.json', clock: () => NOW, execute: fixture.execute, readFile: fixture.readFile });
  const first = await collect();
  const second = await collect();
  const goalSource = second.sources.find(source => source.id === 'goal');
  assert.equal(goalSource.ok, false);
  assert.equal(goalSource.error, '读取失败（ENOENT）');
  assert.equal(goalSource.lastSuccessAt, first.sources.find(source => source.id === 'goal').lastSuccessAt);
  assert.equal(second.project.goal.completed, 10);
  assert.equal(second.project.goal.total, 29);
});

test('a failing read-only CLI degrades its sources without throwing or faking completion', async () => {
  const fixture = collectorFixture({ failExecute: true });
  const collect = createCollector({ root: fixture.rootDir, cliPath: fixture.cliPath, runId: 'run_test', goalFile: 'goal.json', roleFile: 'roles.json', clock: () => NOW, execute: fixture.execute, readFile: fixture.readFile });
  const snapshot = await collect();
  assert.equal(snapshot.schemaVersion, 1);
  for (const id of ['runtime', 'workers', 'tasks', 'ref']) assert.equal(snapshot.sources.find(source => source.id === id).ok, false, id);
  assert.equal(snapshot.runtime.reachable, false);
  assert.equal(snapshot.taskSummary.total, null);
  assert.equal(snapshot.taskSummary.delivered, null);
  // Sessions come only from the role records; nothing is promoted to "working".
  assert.ok(snapshot.sessions.every(session => session.taskState !== 'active'));
});

test('the collector refuses to run without a project root and CLI path', () => {
  assert.throws(() => createCollector({ cliPath: 'x' }), TypeError);
  assert.throws(() => createCollector({ root: 'x' }), TypeError);
});

// The on-disk goal document is one JSON object, a blank line, then "# Goal Prompt" and the
// rendered Markdown view. Every sample below lives in this test and is served from memory.
test('a goal document that appends the Markdown prompt view resolves exactly like plain JSON, and unusable documents stay unavailable', async () => {
  const fixture = collectorFixture();
  const goalPath = path.resolve(fixture.rootDir, 'goal.json');
  const markdownView = '# Goal Prompt\n\n## 目标\n- 状态：已暂停\n- 已完成 10 / 29\n\n## 任务清单\n1. 只读采集进度\n';
  const samples = [
    { name: 'JSON header + Markdown prompt view', content: `${JSON.stringify(fixture.goal, null, 2)}\n\n${markdownView}`, usable: true },
    { name: 'plain JSON without the Markdown view', content: JSON.stringify(fixture.goal), usable: true },
    { name: 'unexpected trailing garbage after the JSON header', content: `${JSON.stringify(fixture.goal)}\n{"tail":true}\n`, usable: false },
    { name: 'broken JSON header before the Markdown view', content: `{"status":"paused",\n\n${markdownView}`, usable: false },
  ];
  for (const sample of samples) {
    const readFile = async (filePath, encoding) => path.normalize(filePath) === path.normalize(goalPath)
      ? sample.content
      : fixture.readFile(filePath, encoding);
    const collect = createCollector({ root: fixture.rootDir, cliPath: fixture.cliPath, runId: 'run_test', goalFile: 'goal.json', roleFile: 'roles.json', clock: () => NOW, execute: fixture.execute, readFile });
    const snapshot = await collect();
    const goalSource = snapshot.sources.find(source => source.id === 'goal');
    const projectGoal = snapshot.project.goal;
    if (sample.usable) {
      assert.equal(goalSource.ok, true, sample.name);
      assert.equal(projectGoal.status, 'paused', sample.name);
      assert.equal(projectGoal.statusLabel, '已暂停', sample.name);
      assert.equal(projectGoal.completed, 10, sample.name);
      assert.equal(projectGoal.total, 29, sample.name);
      assert.equal(projectGoal.currentTaskId, 'task_b0d93b89771f', sample.name);
      assert.equal(projectGoal.groups.find(item => item.id === 'p0-group').children.length, 8, sample.name);
    } else {
      assert.equal(goalSource.ok, false, sample.name);
      assert.match(goalSource.error, /^读取失败/, sample.name);
      assert.equal(goalSource.lastSuccessAt, null, sample.name);
      assert.equal(projectGoal.status, 'unknown', sample.name);
      assert.equal(projectGoal.statusLabel, '状态未记录', sample.name);
      assert.equal(projectGoal.completed, null, sample.name);
      assert.equal(projectGoal.total, null, sample.name);
      assert.notEqual(projectGoal.completed, 0, sample.name);
      assert.notEqual(projectGoal.total, 0, sample.name);
      assert.equal(projectGoal.groups.length, 0, sample.name);
    }
  }
});

// ---------------------------------------------------------------------------
// createDashboardServer: read-only loopback HTTP
// ---------------------------------------------------------------------------

function startServer(collect, options = {}) {
  const server = createDashboardServer({ collect, root: ROOT, ...options });
  return new Promise((resolve, reject) => {
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

function connectionCount(server) {
  return new Promise(resolve => server.getConnections((error, value) => resolve(error ? 0 : value)));
}

function request(port, pathname, { method = 'GET', headers = {} } = {}) {
  return new Promise((resolve, reject) => {
    // agent:false keeps every call on its own one-shot socket, so server.close() never waits on keep-alive.
    const call = http.request({ host: '127.0.0.1', port, path: pathname, method, headers, agent: false }, response => {
      const chunks = [];
      response.on('data', chunk => chunks.push(chunk));
      response.on('end', () => resolve({ status: response.statusCode, headers: response.headers, body: Buffer.concat(chunks).toString('utf8') }));
    });
    call.on('error', reject);
    call.end();
  });
}

async function withServer(collect, run, options = {}) {
  const server = await startServer(collect, options);
  try {
    return await run(server.address().port, server);
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
}

test('importing the module does not listen, and the factory validates its inputs', () => {
  const server = createDashboardServer({ collect: async () => snapshotFixture(), root: ROOT });
  assert.equal(server.listening, false);
  server.close(() => {});
  assert.throws(() => createDashboardServer({ root: ROOT }), TypeError);
  assert.throws(() => createDashboardServer({ collect: async () => snapshotFixture() }), TypeError);
});

test('only GET and HEAD are accepted, with an explicit Allow header', async () => {
  await withServer(async () => snapshotFixture(), async port => {
    for (const method of ['POST', 'PUT', 'DELETE', 'PATCH']) {
      const response = await request(port, '/api/progress', { method });
      assert.equal(response.status, 405, method);
      assert.equal(response.headers.allow, 'GET, HEAD');
    }
    const head = await request(port, '/api/health', { method: 'HEAD' });
    assert.equal(head.status, 200);
    assert.equal(head.body, '');
    assert.match(head.headers['content-type'], /application\/json/);
  });
});

test('foreign Host and Origin headers are rejected, same-origin is accepted', async () => {
  await withServer(async () => snapshotFixture(), async port => {
    assert.equal((await request(port, '/api/health', { headers: { Host: 'evil.example' } })).status, 403);
    assert.equal((await request(port, '/api/health', { headers: { Origin: 'http://evil.example' } })).status, 403);
    assert.equal((await request(port, '/api/health', { headers: { Origin: `http://127.0.0.1:${port}` } })).status, 200);
    assert.equal((await request(port, '/api/health', { headers: { Host: `localhost:${port}` } })).status, 200);
  });
});

test('the static whitelist rejects traversal, double-encoding, unknown paths and existing non-whitelisted files', async () => {
  await withServer(async () => snapshotFixture(), async port => {
    for (const pathname of ['/../../package.json', '/%2e%2e/%2e%2e/package.json', '/dashboard.js/../package.json', '//evil.example/x', '/..%5c..%5cpackage.json']) {
      const response = await request(port, pathname);
      assert.equal(response.status, 400, pathname);
    }
    assert.equal((await request(port, '/package.json')).status, 404);
    assert.equal((await request(port, '/api/exec?cmd=ls')).status, 404);
    assert.equal((await request(port, '/nope')).status, 404);
    const health = await request(port, '/api/health');
    assert.equal(health.status, 200);
    assert.deepEqual(JSON.parse(health.body), { ok: true, readOnly: true, message: '中文进度仪表盘运行中' });
  });
});

test('whitelisted dashboard assets are never treated as missing pages', async () => {
  const frontendPresent = existsSync(path.join(ROOT, 'src/progress-dashboard/index.html'));
  await withServer(async () => snapshotFixture(), async port => {
    for (const [pathname, type] of [['/', 'text/html'], ['/index.html', 'text/html'], ['/dashboard.js', 'text/javascript'], ['/dashboard.css', 'text/css']]) {
      const response = await request(port, pathname);
      assert.notEqual(response.status, 404, pathname);
      assert.ok([200, 503].includes(response.status), pathname + ' -> ' + response.status);
      if (response.status === 200) assert.ok(response.headers['content-type'].startsWith(type), pathname);
    }
    if (!frontendPresent) {
      const root = await request(port, '/');
      assert.equal(root.status, 503);
    }
  });
});

test('concurrent refreshes share one collection, and the cache window is honoured', async () => {
  let calls = 0, release;
  const gate = new Promise(resolve => { release = resolve; });
  const collect = async () => { calls += 1; await gate; return snapshotFixture(); };
  await withServer(collect, async (port, server) => {
    const pending = [request(port, '/api/progress'), request(port, '/api/progress'), request(port, '/api/progress')];
    for (let i = 0; i < 400 && calls === 0; i++) await sleep(5);
    assert.equal(calls, 1, 'the first request started the single collection');
    // Wait until all three loopback sockets are connected, so the dedupe is not timing-based.
    for (let i = 0; i < 400; i++) { if (await connectionCount(server) >= 3) break; await sleep(5); }
    release();
    const responses = await Promise.all(pending);
    for (const response of responses) assert.equal(response.status, 200);
    assert.equal(calls, 1, 'overlapping requests never collect twice');
  }, { cacheMs: 4000, clock: () => NOW });

  let cached = 0, now = NOW;
  const counting = async () => { cached += 1; return snapshotFixture(); };
  await withServer(counting, async port => {
    await request(port, '/api/progress');
    await request(port, '/api/progress');
    assert.equal(cached, 1, 'within cacheMs the snapshot is reused');
    now = NOW + 5000;
    await request(port, '/api/progress');
    assert.equal(cached, 2, 'after cacheMs a fresh collection happens');
  }, { cacheMs: 4000, clock: () => now });
});

test('collector failures still return JSON without leaking internals or last-good data', async () => {
  const marker = 'internal-stack-marker-please-do-not-leak';
  await withServer(async () => { throw new Error(marker); }, async port => {
    const response = await request(port, '/api/progress');
    assert.equal(response.status, 503);
    const body = JSON.parse(response.body);
    assert.equal(body.schemaVersion, 1);
    assert.equal(body.project, null);
    assert.equal(body.sources.find(source => source.id === 'collector').ok, false);
    assert.ok(body.alerts.some(alert => alert.level === 'error'));
    assert.equal(response.body.includes(marker), false);
    assert.doesNotMatch(response.body, /at [\w$.<>]+ \(/);
  }, { cacheMs: 0 });
});

test('after a good snapshot a later failure degrades to a marked last-good payload', async () => {
  const marker = 'later-failure-marker';
  let mode = 'ok';
  const collect = async () => { if (mode === 'fail') throw new Error(marker); return snapshotFixture(); };
  await withServer(collect, async port => {
    const good = await request(port, '/api/progress');
    assert.equal(good.status, 200);
    mode = 'fail';
    const degraded = await request(port, '/api/progress');
    assert.equal(degraded.status, 200);
    const body = JSON.parse(degraded.body);
    assert.equal(body.project.goal.completed, 10);
    assert.equal(body.sources.filter(source => source.id === 'collector').length, 1);
    assert.equal(body.sources.find(source => source.id === 'collector').ok, false);
    assert.equal(degraded.body.includes(marker), false);
  }, { cacheMs: 0 });
});

test('dynamic hostile strings are preserved verbatim as data and never HTML-escaped by the API', async () => {
  const fixture = snapshotFixture({
    project: { name: '<script>alert(1)</script>', goal: null, baseline: null, checks: {} },
    sessions: [{ id: 'term_x', title: '"><img src=x onerror=alert(2)>' }],
  });
  await withServer(async () => fixture, async port => {
    const response = await request(port, '/api/progress');
    assert.equal(response.status, 200);
    assert.equal(response.headers['content-type'], 'application/json; charset=utf-8');
    assert.equal(response.headers['x-content-type-options'], 'nosniff');
    assert.equal(response.headers['cache-control'], 'no-store');
    assert.match(response.headers['content-security-policy'], /default-src 'self'/);
    const body = JSON.parse(response.body);
    assert.equal(body.project.name, '<script>alert(1)</script>');
    assert.equal(body.sessions[0].title, '"><img src=x onerror=alert(2)>');
    assert.ok(response.body.includes('<script>alert(1)</script>'));
    assert.equal(response.body.includes('&lt;script&gt;'), false);
  });
});

test('health checks do not collect, and no command or file surface is exposed', async () => {
  let calls = 0;
  const collect = async () => { calls += 1; return snapshotFixture(); };
  await withServer(collect, async port => {
    assert.equal((await request(port, '/api/health')).status, 200);
    assert.equal(calls, 0, 'health must not trigger a collection');
    await request(port, '/api/progress');
    assert.equal(calls, 1);
    for (const pathname of ['/api/run', '/api/exec', '/api/shell', '/api/file?path=/etc/passwd', '/api/collect']) {
      assert.equal((await request(port, pathname)).status, 404, pathname);
    }
  }, { cacheMs: 0 });
});
