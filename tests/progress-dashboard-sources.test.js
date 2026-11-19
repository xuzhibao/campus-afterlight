// Isolated regression tests for the F12 dashboard source-wave isolation (dashboard-source wave1).
// Scope: this file only. It exercises the real production modules
// (scripts/progress-data.mjs, scripts/progress-dashboard.mjs) with in-memory FS/CLI/clock fixtures
// and a loopback HTTP server on 127.0.0.1:0. It never reads real characters/campus/RUN/RESULT, a
// real Orca inbox, credentials or a browser; it never copies projection or planner logic.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

import { buildSnapshot, createCollector } from '../scripts/progress-data.mjs';
import { createDashboardServer } from '../scripts/progress-dashboard.mjs';

const ROOT = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const GAME_FILES = ['src/ember/rpg-bridge.js', 'src/ember/services-ui.js'];
const NOW = Date.parse('2026-11-03T06:00:00Z');
const COMMIT = '2b8a016155a3d4995712a4c46372bb0a56507ca5';
const NODE = process.execPath;
const sha = value => createHash('sha256').update(value).digest('hex');
const toPosix = value => value.replace(/\\/g, '/');
const readSomewhere = (reads, suffix) => reads.some(file => toPosix(file).endsWith(suffix));

// ---------------------------------------------------------------------------
// memory fixtures: FS, CLI and clock are injected; nothing real is touched
// ---------------------------------------------------------------------------

function memoryReads(rootDir, entries) {
  const files = new Map();
  for (const [relative, content] of Object.entries(entries)) files.set(path.normalize(path.resolve(rootDir, relative)), content);
  const reads = [];
  const readFile = async filePath => {
    const key = path.normalize(filePath);
    reads.push(key);
    if (!files.has(key)) { const error = new Error('missing ' + key); error.code = 'ENOENT'; throw error; }
    const value = files.get(key);
    return typeof value === 'string' ? value : JSON.stringify(value);
  };
  return { readFile, reads };
}

function cliExecute({ ref = 'abc123' } = {}) {
  const calls = [];
  const execute = async (file, args) => {
    calls.push([file, args]);
    if (file === 'git') return ref + '\n';
    if (args[0] === 'status') return JSON.stringify({ ok: true, result: { runtime: { reachable: true, runtimeId: 'run_test' } } });
    if (args[1] === 'worker-list') return JSON.stringify({ ok: true, result: { workers: [], page: { hasMore: false } } });
    if (args[1] === 'task-list') return JSON.stringify({ ok: true, result: { tasks: [] } });
    throw new Error('unexpected read-only command');
  };
  return { execute, calls };
}

function makeCollector(entries, { sourceWave, gitRef = 'abc123', goalFile = 'goal.json', roleFile = 'roles.json' } = {}) {
  const rootDir = path.resolve('C:/mem/dashboard-source');
  const cliPath = path.resolve('C:/mem/orca');
  const { readFile, reads } = memoryReads(rootDir, entries);
  const { execute, calls } = cliExecute({ ref: gitRef });
  const options = { root: rootDir, cliPath, goalFile, roleFile, clock: () => NOW, execute, readFile };
  if (sourceWave !== undefined) options.sourceWave = sourceWave;
  return { collect: createCollector(options), reads, calls, rootDir, cliPath };
}

// The fixed historical wave: no `feature` field, r9 tests + r11 verification, no execution record.
function f11Entries({ gitRef = 'abc123', integrationCommit = 'abc123' } = {}) {
  const bridgeBytes = 'F11-BRIDGE', uiBytes = 'F11-UI';
  return {
    gitRef,
    entries: {
      'goal.json': { status: 'paused', activePath: '.pi/goals/active.md', updatedAt: '2026-11-02T05:00:00Z', taskList: { currentTaskId: null, tasks: [] } },
      'roles.json': { model: 'm', roles: [] },
      [GAME_FILES[0]]: bridgeBytes,
      [GAME_FILES[1]]: uiBytes,
      '.pi/orca/r9/f11-integration.json': { commit: 'abc123', adopted: true, hashes: { [GAME_FILES[0]]: sha(bridgeBytes), [GAME_FILES[1]]: sha(uiBytes) } },
      '.pi/orca/r9/dedicated-test-final-evidence.json': { baseline: 'abc123', focused: { tests: 13, pass: 13, fail: 0, exit: 0 }, suite: { tests: 331, pass: 331, fail: 0, exit: 0 }, logs: [{ path: '/scratch/full.log', tests: 331, pass: 331, fail: 0, exit: 0 }] },
      '.pi/orca/r11/p0-verification.json': { version: 1, wave: 'r11', updatedAt: '2026-11-02T16:05:00Z', tests: { status: 'passed-in-separate-task', reference: '.pi/orca/r11/p0-verification.json' }, build: { status: 'passed', startedAt: '2026-11-02T16:03:00Z' }, audit: { status: 'passed', startedAt: '2026-11-02T16:02:00Z' }, browser: { status: 'failed', startedAt: '2026-11-02T16:04:00Z' } },
    },
  };
}

const F12_GAPS = [
  '本轮只覆盖所列校园服务与目标行动，不代表全部服务业务',
  '野外、剧情及副本完整战斗和结算另轮验收',
  '八小时离线、并发页面及完整导入往返另轮验收',
];

// The current F12 wave: r12 records, feature field, real full child, historical F11 milestone kept.
function f12Entries({ gitRef = COMMIT, withExecution = true, executionCommands, integrationOverrides = {}, summaryOverrides = {}, buildAuditOverrides = {}, dashboardEvidence = { gaps: ['仪表盘专项未覆盖项'] } } = {}) {
  const bridgeBytes = 'F12-BRIDGE', uiBytes = 'F12-UI';
  const execution = withExecution ? {
    version: 1, wave: 'F12-wave1', status: 'passed',
    commands: executionCommands || [
      { name: 'focused', status: 'passed', exit: 0, command: [NODE, '--test', 'tests/ember-objective-actions.test.js', 'tests/ember-objective-guidance.test.js'], startedAt: '2026-11-03T03:02:18.444Z', finishedAt: '2026-11-03T03:02:18.811Z' },
      { name: 'full', status: 'passed', exit: 0, command: [NODE, '--test', 'tests/*.test.js'], startedAt: '2026-11-03T03:02:18.813Z', finishedAt: '2026-11-03T03:02:23.794Z' },
    ],
  } : null;
  const entries = {
    'goal.json': { status: 'paused', activePath: '.pi/goals/active.md', updatedAt: '2026-11-03T00:00:00Z', taskList: { currentTaskId: null, tasks: [] } },
    'roles.json': { model: 'm', roles: [] },
    [GAME_FILES[0]]: bridgeBytes,
    [GAME_FILES[1]]: uiBytes,
    '.pi/orca/r12/f12-integration.json': { commit: COMMIT, adopted: true, feature: 'F12', hashes: { [GAME_FILES[0]]: sha(bridgeBytes), [GAME_FILES[1]]: sha(uiBytes) }, ...integrationOverrides },
    '.pi/orca/r12/f12-test-summary.json': { baseline: COMMIT, at: '2026-11-03T03:00:00Z', focused: { tests: 44, pass: 44, fail: 0, exit: 0 }, suite: { tests: 389, pass: 389, fail: 0, exit: 0 }, gaps: F12_GAPS, logs: [{ path: '/scratch/full.log', tests: 389, pass: 389, fail: 0, exit: 0 }], ...summaryOverrides },
    '.pi/orca/r12/f12-build-audit.json': { version: 1, updatedAt: '2026-11-03T06:05:30Z', tests: { status: 'passed-in-separate-task', reference: '.pi/orca/r12/f12-test-execution.json' }, build: { status: 'passed', startedAt: '2026-11-03T06:03:17Z' }, audit: { status: 'passed', startedAt: '2026-11-03T06:03:19Z' }, browser: { status: 'failed', startedAt: '2026-11-03T06:25:15Z', finishedAt: '2026-11-03T06:33:29Z' }, ...buildAuditOverrides },
    // The historical F11 milestone is still read from the fixed table in the F12 wave.
    '.pi/orca/r9/f11-integration.json': { commit: 'abc123', adopted: true, hashes: { [GAME_FILES[0]]: 'x', [GAME_FILES[1]]: 'y' } },
  };
  if (execution) entries['.pi/orca/r12/f12-test-execution.json'] = execution;
  if (dashboardEvidence !== null) entries['.pi/orca/r10/dashboard-test-evidence.json'] = dashboardEvidence;
  return { entries, execution };
}

// ---------------------------------------------------------------------------
// sourceWave is a closed enum and refuses anything that is not a real string
// ---------------------------------------------------------------------------

test('sourceWave refuses non-strings, prototype keys and unknown values with zero reads or executions', () => {
  const rootDir = path.resolve('C:/mem/dashboard-source');
  const cliPath = path.resolve('C:/mem/orca');
  const bad = [
    ['array', ['F12']],
    ['boxed String', new String('F12')],
    ['object with toString', { toString: () => 'F12' }],
    ['object with valueOf', { valueOf: () => 'F12' }],
    ['prototype constructor', 'constructor'],
    ['prototype __proto__', '__proto__'],
    ['prototype toString', 'toString'],
    ['prototype hasOwnProperty', 'hasOwnProperty'],
    ['null', null],
    ['number', 12],
    ['boolean', true],
    ['plain object', {}],
    ['symbol', Symbol('F12')],
    ['unknown lowercase', 'f12'],
    ['unknown next wave', 'F13'],
    ['empty string', ''],
    ['path-like', '../x'],
    ['trailing space', 'F12 '],
  ];
  for (const [label, value] of bad) {
    const { readFile, reads } = memoryReads(rootDir, {});
    const { execute, calls } = cliExecute();
    assert.throws(() => createCollector({ root: rootDir, cliPath, sourceWave: value, goalFile: 'goal.json', roleFile: 'roles.json', readFile, execute }), TypeError, label);
    assert.equal(reads.length, 0, label + ': no file read may happen before the type refusal');
    assert.equal(calls.length, 0, label + ': no CLI execution may happen before the type refusal');
  }
  // The two real waves are accepted; the omitted value defaults to F11.
  for (const wave of ['F11', 'F12']) {
    const { readFile } = memoryReads(rootDir, {});
    const { execute } = cliExecute();
    assert.equal(typeof createCollector({ root: rootDir, cliPath, sourceWave: wave, goalFile: 'goal.json', roleFile: 'roles.json', readFile, execute }), 'function', wave);
  }
  const { readFile } = memoryReads(rootDir, {});
  const { execute } = cliExecute();
  assert.equal(typeof createCollector({ root: rootDir, cliPath, goalFile: 'goal.json', roleFile: 'roles.json', readFile, execute }), 'function', 'default');
});

// ---------------------------------------------------------------------------
// F11 default compatibility: same records, no F12 source paths, milestones intact
// ---------------------------------------------------------------------------

test('the default wave stays F11: r9/r11 source paths, raw verification, historical milestones', async () => {
  const fixture = f11Entries();
  const { collect, reads } = makeCollector(fixture.entries);
  const snapshot = await collect();

  assert.equal(snapshot.project.baseline.feature, 'F11');
  assert.equal(snapshot.project.baseline.commit, 'abc123');
  assert.equal(snapshot.project.baseline.adopted, true);
  // No execution record in F11: the raw build/verification status is shown as-is, never promoted.
  assert.equal(snapshot.project.verification.tests.status, 'passed-in-separate-task');
  assert.equal(snapshot.project.verification.tests.source, undefined);
  assert.equal(snapshot.project.verification.browser.status, 'failed');
  assert.equal(snapshot.project.checks.browser, true);
  // A record without its own gaps keeps the generic wording.
  const game = snapshot.tests.find(item => item.id === 'game');
  assert.equal(game.gaps.length, 4);
  assert.ok(game.gaps.includes('真实浏览器与窗口显示未验收'));
  // Historical milestones come from the fixed table: F11 is adopted, later entries are simply absent.
  assert.equal(snapshot.milestones.find(item => item.id === 'F11').adopted, true);
  assert.equal(snapshot.milestones.find(item => item.id === 'F11').commit, 'abc123');
  assert.equal(snapshot.milestones.find(item => item.id === 'F12').adopted, null);
  assert.ok(snapshot.milestones.find(item => item.id === 'F06'));

  // The F11 wave reads its own three records and never the F12 wave records.
  assert.ok(readSomewhere(reads, '.pi/orca/r9/f11-integration.json'));
  assert.ok(readSomewhere(reads, '.pi/orca/r9/dedicated-test-final-evidence.json'));
  assert.ok(readSomewhere(reads, '.pi/orca/r11/p0-verification.json'));
  assert.equal(readSomewhere(reads, '.pi/orca/r12/f12-test-summary.json'), false);
  assert.equal(readSomewhere(reads, '.pi/orca/r12/f12-build-audit.json'), false);
  assert.equal(readSomewhere(reads, '.pi/orca/r12/f12-test-execution.json'), false);

  // An explicit 'F11' resolves exactly like the default.
  const explicit = makeCollector(fixture.entries, { sourceWave: 'F11' });
  const other = await explicit.collect();
  assert.equal(other.project.baseline.feature, 'F11');
  assert.equal(other.project.verification.tests.status, 'passed-in-separate-task');
});

test('an F11 byte/reference mismatch points at the r9 record and cannot be switched off', async () => {
  const fixture = f11Entries({ gitRef: 'different' });
  const { collect } = makeCollector(fixture.entries, { gitRef: fixture.gitRef });
  const snapshot = await collect();
  const alert = snapshot.alerts.find(item => item.level === 'error' && item.title === '当前源码或采用引用已变化');
  assert.ok(alert);
  assert.ok(toPosix(alert.reference).endsWith('.pi/orca/r9/f11-integration.json'));
});

// ---------------------------------------------------------------------------
// F12 path mapping: only the four r12 source records, historical milestone still read
// ---------------------------------------------------------------------------

test('the F12 wave maps only the four r12 source records and keeps the historical milestone read', async () => {
  const fixture = f12Entries();
  const { collect, reads } = makeCollector(fixture.entries, { sourceWave: 'F12' });
  const snapshot = await collect();

  assert.equal(snapshot.project.baseline.feature, 'F12');
  assert.ok(readSomewhere(reads, '.pi/orca/r12/f12-integration.json'));
  assert.ok(readSomewhere(reads, '.pi/orca/r12/f12-test-summary.json'));
  assert.ok(readSomewhere(reads, '.pi/orca/r12/f12-build-audit.json'));
  assert.ok(readSomewhere(reads, '.pi/orca/r12/f12-test-execution.json'));
  // The F11 wave's own records are not read in the F12 wave.
  assert.equal(readSomewhere(reads, '.pi/orca/r9/dedicated-test-final-evidence.json'), false);
  assert.equal(readSomewhere(reads, '.pi/orca/r11/p0-verification.json'), false);
  // r9 history is not wholesale forbidden: the fixed F11 milestone entry is still legitimate.
  assert.ok(readSomewhere(reads, '.pi/orca/r9/f11-integration.json'));
  const m11 = snapshot.milestones.find(item => item.id === 'F11');
  assert.equal(m11.adopted, true);
  assert.equal(m11.commit, 'abc123');
});

// ---------------------------------------------------------------------------
// tests stage: the real full child wins over the separate-task declaration
// ---------------------------------------------------------------------------

test('the F12 verification.tests is rebuilt from the real full child, not from passed-in-separate-task', async () => {
  const fixture = f12Entries();
  const { collect } = makeCollector(fixture.entries, { sourceWave: 'F12' });
  const snapshot = await collect();
  const tests = snapshot.project.verification.tests;
  assert.equal(tests.status, 'passed');
  assert.equal(tests.exit, 0);
  assert.deepEqual(tests.command, [NODE, '--test', 'tests/*.test.js']);
  assert.equal(tests.startedAt, '2026-11-03T03:02:18.813Z');
  assert.equal(tests.finishedAt, '2026-11-03T03:02:23.794Z');
  assert.equal(tests.source, 'real-node-execution');
  assert.ok(toPosix(tests.reference).endsWith('.pi/orca/r12/f12-test-execution.json'));
  assert.notEqual(tests.status, 'passed-in-separate-task');
  // Build/audit/browser keep their own real values; startedAt is "executed", not "passed".
  assert.equal(snapshot.project.verification.build.status, 'passed');
  assert.equal(snapshot.project.verification.audit.status, 'passed');
  assert.equal(snapshot.project.verification.browser.status, 'failed');
  assert.equal(snapshot.project.checks.build, true);
  assert.equal(snapshot.project.checks.audit, true);
  assert.equal(snapshot.project.checks.browser, true);
});

test('a missing execution record, a missing full child or an unknown exit never fabricates a pass', async () => {
  const cases = [
    ['no execution record', { withExecution: false }, 'passed-in-separate-task', undefined],
    ['execution without a full child', { executionCommands: [{ name: 'focused', status: 'passed', exit: 0, command: [NODE, '--test', 'a.js'] }] }, 'passed-in-separate-task', undefined],
    ['full child still running', { executionCommands: [{ name: 'full', status: 'running', exit: null, command: [NODE, '--test', 'tests/*.test.js'], startedAt: '2026-11-03T03:02:18.813Z' }] }, 'running', 'real-node-execution'],
    ['full child failed', { executionCommands: [{ name: 'full', status: 'failed', exit: 1, command: [NODE, '--test', 'tests/*.test.js'] }] }, 'failed', 'real-node-execution'],
  ];
  for (const [label, options, expectedStatus, expectedSource] of cases) {
    const fixture = f12Entries(options);
    const { collect } = makeCollector(fixture.entries, { sourceWave: 'F12' });
    const snapshot = await collect();
    const tests = snapshot.project.verification.tests;
    assert.equal(tests.status, expectedStatus, label);
    assert.notEqual(tests.status, 'passed', label + ': must not be promoted to passed');
    assert.equal(tests.source, expectedSource, label);
    if (label === 'full child still running') assert.equal(tests.exit, null, label);
    if (label === 'full child failed') assert.equal(tests.exit, 1, label);
  }
});

// ---------------------------------------------------------------------------
// feature and gaps come from the real current records
// ---------------------------------------------------------------------------

test('F12 feature and record gaps win; a missing integration stays null', async () => {
  const fixture = f12Entries();
  const { collect } = makeCollector(fixture.entries, { sourceWave: 'F12' });
  const snapshot = await collect();
  assert.equal(snapshot.project.baseline.feature, 'F12');
  const game = snapshot.tests.find(item => item.id === 'game');
  assert.deepEqual(game.gaps, F12_GAPS);
  const dashboard = snapshot.tests.find(item => item.id === 'dashboard');
  assert.deepEqual(dashboard.gaps, ['仪表盘专项未覆盖项']);
  // No integration record at all: the wave label is null, never invented.
  assert.equal(buildSnapshot({ integration: null, sources: [], now: NOW }).project.baseline.feature, null);
  // An older record without `feature` keeps the historical F11 label.
  assert.equal(buildSnapshot({ integration: { commit: 'abc123', adopted: true, hashes: {} }, sources: [], now: NOW }).project.baseline.feature, 'F11');
});

// ---------------------------------------------------------------------------
// the byte/reference gate uses the real current record and has no config off-switch
// ---------------------------------------------------------------------------

test('the F12 byte/reference mismatch alert uses the r12 record and cannot be disabled', async () => {
  const fixture = f12Entries({ gitRef: 'different', integrationOverrides: { hashes: { [GAME_FILES[0]]: 'expected-x', [GAME_FILES[1]]: 'expected-y' } } });
  const { collect } = makeCollector(fixture.entries, { sourceWave: 'F12' });
  const snapshot = await collect();
  assert.equal(snapshot.project.baseline.matching, false);
  assert.equal(snapshot.project.baseline.refMatches, false);
  const alert = snapshot.alerts.find(item => item.level === 'error' && item.title === '当前源码或采用引用已变化');
  assert.ok(alert);
  assert.ok(toPosix(alert.reference).endsWith('.pi/orca/r12/f12-integration.json'));
  // There is no configuration value that turns the gate off: unknown options are ignored and the
  // mismatch still raises the same alert with the same real reference.
  const forced = buildSnapshot({
    integration: { commit: COMMIT, adopted: true, feature: 'F12', hashes: { [GAME_FILES[0]]: 'expected-x', [GAME_FILES[1]]: 'expected-y' } },
    sourceHashes: { [GAME_FILES[0]]: 'actual-x', [GAME_FILES[1]]: 'actual-y' }, ref: 'different',
    integrationReference: '.pi/orca/r12/f12-integration.json',
    disableReferenceGate: true, referenceGate: false, config: { suppressWarnings: true }, sources: [], now: NOW,
  });
  const forcedAlert = forced.alerts.find(item => item.level === 'error' && item.title === '当前源码或采用引用已变化');
  assert.ok(forcedAlert, JSON.stringify(forced.alerts));
  assert.equal(forcedAlert.reference, '.pi/orca/r12/f12-integration.json');
});

// ---------------------------------------------------------------------------
// milestones: F12 coexists with the historical F06-F11 entries
// ---------------------------------------------------------------------------

test('the F12 milestone coexists with the historical entries without rewriting them', async () => {
  const fixture = f12Entries();
  const { collect } = makeCollector(fixture.entries, { sourceWave: 'F12' });
  const snapshot = await collect();
  const f12 = snapshot.milestones.find(item => item.id === 'F12');
  assert.equal(f12.name, '校园目标行动');
  assert.equal(f12.adopted, true);
  assert.equal(f12.commit, COMMIT);
  assert.ok(toPosix(f12.reference).endsWith('.pi/orca/r12/f12-integration.json'));
  const f11 = snapshot.milestones.find(item => item.id === 'F11');
  assert.equal(f11.adopted, true);
  assert.equal(f11.commit, 'abc123');
  for (const id of ['F06', 'F07', 'F08', 'F09', 'F10']) {
    const milestone = snapshot.milestones.find(item => item.id === id);
    assert.ok(milestone, id);
    assert.equal(milestone.adopted, null, id);
    assert.equal(milestone.commit, null, id);
  }
});

// ---------------------------------------------------------------------------
// a paused Goal stays paused: neutral wording, no inferred resume
// ---------------------------------------------------------------------------

test('the paused Goal alert is neutral and never infers that the Goal resumed', () => {
  const snapshot = buildSnapshot({ goal: { status: 'paused', activePath: '.pi/goals/active.md', taskList: { tasks: [] } }, sources: [], now: NOW });
  const alert = snapshot.alerts.find(item => item.title === '主目标已暂停');
  assert.ok(alert);
  assert.equal(alert.level, 'warning');
  assert.match(alert.detail, /本次明确授权的工作单独执行/);
  assert.match(alert.detail, /不据此推断 Goal 已恢复/);
  assert.doesNotMatch(alert.detail, /不恢复游戏业务/);
  assert.equal(snapshot.project.goal.status, 'paused');
  assert.equal(snapshot.project.goal.statusLabel, '已暂停');
  // No paused goal => no such alert at all.
  const active = buildSnapshot({ goal: { status: 'active', taskList: { tasks: [] } }, sources: [], now: NOW });
  assert.equal(active.alerts.some(item => item.title === '主目标已暂停'), false);
});

// ---------------------------------------------------------------------------
// the F12 snapshot is still served read-only over a loopback socket
// ---------------------------------------------------------------------------

function request(port, pathname, { method = 'GET', headers = {} } = {}) {
  return new Promise((resolve, reject) => {
    const call = http.request({ host: '127.0.0.1', port, path: pathname, method, headers, agent: false }, response => {
      const chunks = [];
      response.on('data', chunk => chunks.push(chunk));
      response.on('end', () => resolve({ status: response.statusCode, headers: response.headers, body: Buffer.concat(chunks).toString('utf8') }));
    });
    call.on('error', reject);
    call.end();
  });
}

test('the F12 snapshot keeps same-origin, CSP and read-only HTTP semantics', async () => {
  const fixture = f12Entries();
  const { collect } = makeCollector(fixture.entries, { sourceWave: 'F12' });
  const snapshot = await collect();
  const server = createDashboardServer({ collect: async () => snapshot, root: ROOT });
  await new Promise((resolve, reject) => { server.on('error', reject); server.listen(0, '127.0.0.1', resolve); });
  try {
    const port = server.address().port;
    const progress = await request(port, '/api/progress');
    assert.equal(progress.status, 200);
    assert.equal(progress.headers['content-type'], 'application/json; charset=utf-8');
    assert.equal(progress.headers['cache-control'], 'no-store');
    assert.equal(progress.headers['x-content-type-options'], 'nosniff');
    assert.match(progress.headers['content-security-policy'], /default-src 'self'/);
    const body = JSON.parse(progress.body);
    assert.equal(body.project.baseline.feature, 'F12');
    assert.ok(body.milestones.some(item => item.id === 'F12' && item.adopted === true));
    // same-origin only, read-only verbs only
    assert.equal((await request(port, '/api/health', { headers: { Host: 'evil.example' } })).status, 403);
    assert.equal((await request(port, '/api/health', { headers: { Origin: 'http://evil.example' } })).status, 403);
    const post = await request(port, '/api/progress', { method: 'POST' });
    assert.equal(post.status, 405);
    assert.equal(post.headers.allow, 'GET, HEAD');
    assert.equal((await request(port, '/api/health')).status, 200);
    assert.equal((await request(port, '/api/run')).status, 404);
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});
