import { readFile as readDisk } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import path from 'node:path';

const runFile = promisify(execFile);
const GAME_FILES = ['src/ember/rpg-bridge.js', 'src/ember/services-ui.js'];
const FEATURE_FILES = [
  ['F06', '离线准备报告', '.pi/orca/r4/f06-integration.json'],
  ['F07', '真实服务点门禁', '.pi/orca/r5/f07-integration.json'],
  ['F08', '离线报告明细', '.pi/orca/r6/f08-integration.json'],
  ['F09', '校园活动与训练', '.pi/orca/r7/f09-integration.json'],
  ['F10', '敌人图鉴与装备收藏', '.pi/orca/r8/f10-integration.json'],
  ['F11', '只读目标建议与修复条件', '.pi/orca/r9/f11-integration.json'],
  ['F12', '校园目标行动', '.pi/orca/r12/f12-integration.json'],
];

// The dashboard reads only these fixed project records. The wave is a closed enum:
// an unknown value is refused instead of being turned into an arbitrary path.
const SOURCE_WAVES = {
  F11: {
    integration: '.pi/orca/r9/f11-integration.json',
    integrationName: '源码采用记录',
    tests: '.pi/orca/r9/dedicated-test-final-evidence.json',
    testsName: '游戏自动测试记录',
    verification: '.pi/orca/r11/p0-verification.json',
    verificationName: '本轮P0验收记录',
    execution: null,
  },
  F12: {
    integration: '.pi/orca/r12/f12-integration.json',
    integrationName: '源码采用记录',
    tests: '.pi/orca/r12/f12-test-summary.json',
    testsName: '本轮Node测试记录',
    verification: '.pi/orca/r12/f12-build-audit.json',
    verificationName: '本轮构建与审计记录',
    execution: '.pi/orca/r12/f12-test-execution.json',
  },
};
const DASHBOARD_TESTS_FILE = '.pi/orca/r10/dashboard-test-evidence.json';
const number = value => Number.isFinite(value) ? value : null;
const text = value => typeof value === 'string' ? value : '';
const list = value => Array.isArray(value) ? value : [];
const iso = value => {
  if (value === null || value === undefined || value === '') return null;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toISOString() : null;
};
const hash = value => createHash('sha256').update(value).digest('hex');
const safeError = error => `读取失败${typeof error?.code === 'string' && /^[\w-]{1,40}$/.test(error.code) ? `（${error.code}）` : ''}`;
const labelFrom = (labels, state, fallback) => Object.hasOwn(labels, state) ? labels[state] : fallback;
const goalLabel = state => labelFrom({ active: '进行中', paused: '已暂停', complete: '已完成', blocked: '等待处理' }, state, '状态未记录');
const taskLabel = state => labelFrom({ complete: '已完成', completed: '已交付', succeeded: '已交付', pending: '待验收', active: '进行中', running: '进行中', ready: '待派单', waiting: '等待中', blocked: '等待前置', failed: '任务失败', skipped: '已跳过' }, state, '状态无法核实');

function goalView(goal) {
  const groups = list(goal?.taskList?.tasks);
  const flatten = tasks => tasks.flatMap(task => [task, ...flatten(list(task.subtasks))]);
  const all = flatten(groups);
  const present = !!goal && Array.isArray(goal.taskList?.tasks);
  const show = task => ({ id: text(task.id), title: text(task.title), status: text(task.status), statusLabel: taskLabel(task.status), children: list(task.subtasks).map(show) });
  return {
    status: text(goal?.status) || 'unknown', statusLabel: goalLabel(goal?.status),
    completed: present ? all.filter(task => task.status === 'complete').length : null,
    total: present ? all.length : null, updatedAt: iso(goal?.updatedAt),
    currentTaskId: text(goal?.taskList?.currentTaskId || goal?.currentTaskId) || null,
    groups: groups.map(show),
  };
}

function runSummary(log) {
  if (!log || typeof log !== 'object') return null;
  return Object.fromEntries(['tests', 'pass', 'fail', 'exit', 'skipped'].map(key => [key, number(log[key])]));
}

// A build/audit record may only declare that Node ran in a separate task. The tests
// stage is therefore rebuilt from the retained Node execution record's real full
// child (status/exit/command/time) instead of trusting that declaration as a pass.
function mergeExecutionTests(wave, verification, execution) {
  if (!verification || typeof verification !== 'object' || !wave.execution) return verification;
  const full = list(execution?.commands).findLast(command => text(command?.name) === 'full');
  if (!full) return verification;
  return { ...verification, tests: {
    status: text(full.status) || null, exit: number(full.exit),
    command: list(full.command).map(text), startedAt: iso(full.startedAt), finishedAt: iso(full.finishedAt),
    source: 'real-node-execution', reference: wave.execution,
  } };
}

function testView(record, id, title, integration, sourceHashes) {
  if (!record) return null;
  const logs = list(record.logs);
  const focused = record.focused || logs.findLast(log => /focused/i.test(text(log.path)));
  const suite = record.suite || logs.findLast(log => /full/i.test(text(log.path)));
  const expected = record.sourceHashes;
  const matching = expected && GAME_FILES.every(file => typeof expected[file] === 'string' && typeof sourceHashes[file] === 'string')
    ? GAME_FILES.every(file => expected[file] === sourceHashes[file]) : null;
  return {
    id, title, baseline: text(record.baseline) || null, at: iso(record.at),
    focused: runSummary(focused), suite: runSummary(suite),
    firstFailurePreserved: logs.some(log => number(log.fail) > 0) || record.firstFailurePreserved === true,
    firstAttempts: logs.filter(log => number(log.fail) > 0).map(runSummary),
    currentSourceMatch: id === 'game' ? matching : null,
    baselineMatches: typeof integration?.commit === 'string' && typeof record.baseline === 'string' ? record.baseline === integration.commit : null,
    // The record's own gaps win; only records without gaps fall back to the generic wording.
    gaps: list(record.gaps).length ? list(record.gaps).map(text) : (id === 'game' ? ['真实浏览器与窗口显示未验收', '按钮点击与真实野外生命周期未验证', '持久快照驱动终端／首领端到端未验证', '其他事务页与完整P0仍待验收'] : ['不替代浏览器显示验收', '不代表游戏P0完成']),
  };
}

function sessionView(worker, task, role, attempts, sourceFresh, now) {
  const projection = worker.projection || {};
  const stage = projection.stage || {};
  const outcome = projection.outcome || worker.workerState;
  const dispatch = projection.stage?.dispatch || worker.dispatchStatus;
  const activity = text(stage.activity);
  let taskState = 'unknown', label = '执行进展无法核实';
  if (outcome === 'succeeded') { taskState = 'delivered'; label = '任务已交付'; }
  else if (outcome === 'failed' || dispatch === 'failed') { taskState = 'failed'; label = '本次任务失败'; }
  else if (['waiting', 'blocked', 'awaiting_reply', 'waiting_for_reply', 'permission_required'].includes(activity)) { taskState = 'waiting'; label = '等待处理'; }
  else if (activity === 'working' || stage.worker === 'working') { taskState = 'active'; label = '正在处理任务'; }
  else if (['ready', 'running', 'active'].includes(outcome) || ['active', 'dispatched', 'ready'].includes(dispatch)) { taskState = 'waiting'; label = '已派单，开始执行未独立确认'; }
  const rawLiveness = projection.liveness?.verdict;
  const observedAt = iso(projection.liveness?.observedAt ?? projection.evidence?.lastObservedAt);
  const age = observedAt ? now - Date.parse(observedAt) : null;
  const recent = age !== null && age >= -5000 && age <= 60000;
  const liveness = sourceFresh && recent && ['live', 'exited'].includes(rawLiveness) ? rawLiveness : 'unverifiable';
  const livenessLabel = liveness === 'live' ? '进程在线（运行态回执）' : liveness === 'exited' ? '进程已退出' : !sourceFresh ? '状态来源不可用' : rawLiveness && !recent ? '进程记录已过期，无法核实' : '进程状态无法核实';
  if (['active', 'waiting'].includes(taskState) && (!sourceFresh || !recent)) {
    taskState = 'unknown'; label = '执行状态已过期，当前进展无法核实';
  }
  if (liveness === 'exited' && !['delivered', 'failed'].includes(taskState)) {
    taskState = 'unknown'; label = '进程已退出，任务尚未交付';
  }
  return {
    id: worker.agentTerminalHandle || worker.resource?.terminalHandle || worker.dispatchId,
    role: text(role?.label) || '其他会话', title: text(task?.task_title || task?.display_name) || '任务标题未记录',
    taskId: text(worker.taskId) || null, dispatchId: text(worker.dispatchId) || null,
    taskState, taskLabel: label, activityLabel: taskState === 'delivered' ? '已交付不等于已采用或验收；在线不等于仍在工作' : sourceFresh ? '任务状态与进程状态分别展示' : '保留最近快照，不代表当前执行状态',
    liveness, livenessLabel, observedAt, attention: projection.attention?.requiresAction === true || !sourceFresh,
    configuredModel: text(role?.configuredModel) || null,
    workspace: text(worker.resource?.worktreeId || projection.workspace?.id).split('::').at(-1) || null,
    primary: !!role, attempts, sourceFresh,
  };
}

// Both the HTTP caller and isolated tests use this same read-only projection.
// Fleet rows are in Orca's authoritative newest-first order, not heartbeat order.
export function buildSnapshot({ goal = null, integration = null, testEvidence = null, dashboardEvidence = null, policy = null, verification = null, workers = [], tasks = [], roles = null, runtime = null, sources = [], sourceHashes = {}, ref = null, milestones = [], integrationReference = '.pi/orca/r9/f11-integration.json', now = Date.now() } = {}) {
  const sourceOk = id => sources.find(source => source.id === id)?.ok === true;
  const taskMap = new Map(list(tasks).map(task => [task.id, task]));
  const roleMap = new Map(list(roles?.roles).map(role => [role.terminal, { ...role, configuredModel: roles.model }]));
  const latest = new Map(), attempts = new Map();
  for (const worker of list(workers)) {
    const key = worker.agentTerminalHandle || worker.resource?.terminalHandle || worker.dispatchId;
    if (!key) continue;
    attempts.set(key, (attempts.get(key) || 0) + 1);
    if (!latest.has(key)) latest.set(key, worker);
  }
  const sessions = [...latest].map(([key, worker]) => sessionView(worker, taskMap.get(worker.taskId), roleMap.get(key), attempts.get(key), sourceOk('workers'), now));
  for (const role of list(roles?.roles)) if (!latest.has(role.terminal)) sessions.push({ id: role.terminal, role: text(role.label), title: text(role.title), taskId: text(role.task) || null, dispatchId: text(role.dispatch) || null, taskState: 'unknown', taskLabel: '派单记录存在，运行态尚未核实', activityLabel: '不以派单或输入接收代替执行证据', liveness: 'unverifiable', livenessLabel: '进程状态无法核实', observedAt: null, attention: true, configuredModel: text(roles.model) || null, workspace: null, primary: true, attempts: 0, sourceFresh: false });
  if (roles?.coordinator?.terminal) sessions.unshift({ id: roles.coordinator.terminal, role: '总控', title: text(roles.coordinator.task), taskId: null, dispatchId: null, taskState: 'recorded', taskLabel: '当前协调分工记录', activityLabel: '此卡为协调记录，不冒充实时执行证明', liveness: 'unverifiable', livenessLabel: '进程状态未独立核实', observedAt: null, attention: false, configuredModel: 'openai-codex/gpt-6.1-sol', workspace: null, primary: true, attempts: 0, sourceFresh: sourceOk('roles') });
  const hashes = GAME_FILES.map(file => {
    const expected = text(integration?.hashes?.[file]) || null, actual = text(sourceHashes[file]) || null;
    return { path: file, expected, actual, match: expected && actual ? expected === actual : null };
  });
  const matching = hashes.some(entry => entry.match === false) ? false : hashes.every(entry => entry.match === true) ? true : null;
  const project = {
    name: '校园余烬 · 项目进度', goal: goalView(goal),
    // The wave name comes from the adopted record itself; older records without the
    // field keep the historical F11 label instead of inventing a new one.
    baseline: { feature: integration ? (text(integration.feature) || 'F11') : null, commit: text(integration?.commit) || null, adopted: integration?.adopted === true, sourceOnly: true, matching, refMatches: ref && integration?.commit ? ref === integration.commit : null, hashes },
    authorization: policy ? { allowed: policy.allowed || {}, authorizedAt: iso(policy.authorizedAt), authority: text(policy.authority), isolatedDataOnly: policy.isolatedDataOnly === true } : null,
    verification: verification ? { updatedAt: iso(verification.updatedAt), tests: verification.tests || null, build: verification.build || null, audit: verification.audit || null, browser: verification.browser || null } : null,
    checks: { automaticTests: true, browser: !!verification?.browser?.startedAt, audit: !!verification?.audit?.startedAt, build: !!verification?.build?.startedAt },
  };
  const tests = [testView(testEvidence, 'game', '目标建议与既有业务自动测试', integration, sourceHashes), testView(dashboardEvidence, 'dashboard', '仪表盘自身自动测试', integration, sourceHashes)].filter(Boolean);
  const taskSummary = { total: sourceOk('tasks') ? list(tasks).length : null, delivered: null, failed: null, active: null, waiting: null, unknown: null };
  if (sourceOk('tasks')) {
    taskSummary.delivered = list(tasks).filter(task => task.status === 'completed').length;
    taskSummary.failed = list(tasks).filter(task => task.status === 'failed').length;
    taskSummary.active = list(tasks).filter(task => ['active', 'running', 'dispatched'].includes(task.status)).length;
    taskSummary.waiting = list(tasks).filter(task => ['pending', 'ready', 'blocked', 'waiting'].includes(task.status)).length;
    taskSummary.unknown = list(tasks).length - taskSummary.delivered - taskSummary.failed - taskSummary.active - taskSummary.waiting;
  }
  const alerts = [{ level: 'info', title: '验收边界', detail: '任务项完成率不是P0完成度。源码采用、自动测试、浏览器验收和项目完成分别记账。', reference: 'AGENTS.md' }];
  // The paused wording is neutral: a paused Goal does not make this round's explicitly
  // authorised work disappear, and it must not be read as the Goal having resumed.
  if (goal?.status === 'paused') alerts.push({ level: 'warning', title: '主目标已暂停', detail: 'Goal 自动续跑已暂停，本次明确授权的工作单独执行；不据此推断 Goal 已恢复。', reference: goal.activePath || null });
  for (const source of sources.filter(source => source.ok === false)) alerts.push({ level: 'warning', title: `${source.name}暂不可用`, detail: source.lastSuccessAt ? '正在显示上次成功快照，不代表当前实时状态。' : '尚无可用记录，不推断为零或完成。', reference: source.id });
  // The reference always points at the record actually being displayed, and the byte/reference
  // gate stays on: no configuration value can switch it off.
  if (matching === false || project.baseline.refMatches === false) alerts.push({ level: 'error', title: '当前源码或采用引用已变化', detail: '历史测试和采用记录不能自动证明当前工作区通过。', reference: integrationReference });
  if (testEvidence?.processDeviation) alerts.push({ level: 'warning', title: '已披露的测试流程偏差', detail: '测试会话曾在总控许可前执行一次临时JSON加载探针；不追认授权，不计通过，未重做。', reference: '.pi/orca/r9/dedicated-test-report.md' });
  if (dashboardEvidence?.processDeviation) alerts.push({ level: 'warning', title: '已披露的仪表盘测试偏差', detail: '此前为捕获退出码额外重复了一次聚焦测试；历史记录保留，不追认为授权的一次。', reference: '.pi/orca/r10/dashboard-test-report.md' });
  if (integration?.processDeviation?.knownDeviation) alerts.push({ level: 'warning', title: '已披露的历史实施偏差', detail: '此前C初稿做过一次未授权文本括号计数，已停止，不作语法或功能通过证据。', reference: '.pi/orca/r9/f11-process-note.json' });
  for (const test of tests) if (test.currentSourceMatch === false) alerts.push({ level: 'error', title: '历史测试与当前源码不一致', detail: '通过数量保留为历史记录，不视为当前源码通过。', reference: test.id });
  return {
    schemaVersion: 1, generatedAt: new Date(now).toISOString(), refreshIntervalMs: 4000,
    sources, runtime: { reachable: runtime?.runtime?.reachable === true, runtimeId: text(runtime?.runtime?.runtimeId) || null }, project, tests, sessions, taskSummary,
    history: list(tasks).slice().reverse().slice(0, 30).map(task => ({ id: text(task.id), title: text(task.task_title || task.display_name), statusLabel: taskLabel(task.status), completedAt: iso(task.completed_at), status: text(task.status) })),
    milestones: list(milestones).map(feature => ({ id: feature.id, name: feature.name, adopted: typeof feature.record?.adopted === 'boolean' ? feature.record.adopted : null, commit: text(feature.record?.commit || feature.record?.integrationCommit) || null, sourceOnly: true, reference: feature.reference })),
    alerts,
  };
}

// Production adapters are read-only. Tests inject memory reads and fixed CLI replies;
// neither path consumes an Orca inbox or reads character saves/credentials.
export function createCollector({ root, cliPath, runId = 'run_fbcea1ab9d75', sourceWave = 'F11', goalFile = '.pi/goals/active_goal_2026102716050593_mvqehbm4-abgvlg.md', roleFile = '.pi/orca/r10/dashboard-roles.json', clock = Date.now, execute, readFile = readDisk } = {}) {
  if (!root || !cliPath) throw new TypeError('必须指定项目目录与已核实的Orca路径');
  // The wave must be a real string: an array (['F12']), a boxed String or any other object
  // would be coerced into a valid key by the lookup and must be refused with zero reads.
  if (typeof sourceWave !== 'string' || !Object.hasOwn(SOURCE_WAVES, sourceWave)) throw new TypeError('不支持的数据波次，仅允许 F11 或 F12');
  const wave = SOURCE_WAVES[sourceWave];
  const command = execute || (async (file, args) => (await runFile(file, args, { cwd: root, timeout: 8000, maxBuffer: 12 * 1024 * 1024, encoding: 'utf8', windowsHide: true, env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' } })).stdout);
  const previous = new Map();
  return async function collect() {
    const sources = [];
    const obtain = async (id, name, load, optional = false) => {
      try {
        const value = await load();
        const at = new Date(clock()).toISOString();
        previous.set(id, { value, at });
        sources.push({ id, name, ok: true, lastSuccessAt: at, error: null });
        return value;
      } catch (error) {
        const prior = previous.get(id);
        const absentOptional = optional && error?.code === 'ENOENT' && !prior;
        sources.push({ id, name, ok: absentOptional, available: !absentOptional, lastSuccessAt: prior?.at || null, error: absentOptional ? null : safeError(error) });
        return prior?.value ?? null;
      }
    };
    const json = relative => async () => JSON.parse(await readFile(path.resolve(root, relative), 'utf8'));
    const goalRecord = async () => {
      // Pi's goal document is a JSON record followed by its Markdown prompt view.
      const raw = await readFile(path.resolve(root, goalFile), 'utf8');
      const boundary = raw.search(/\r?\n# Goal Prompt(?:\r?\n|$)/);
      return JSON.parse(boundary < 0 ? raw : raw.slice(0, boundary));
    };
    const cli = async args => {
      const response = JSON.parse(await command(cliPath, args));
      if (response?.ok !== true || !response.result) throw new Error('状态接口未返回有效结果');
      return response.result;
    };
    const fleet = async () => {
      const workers = [];
      let cursor = null;
      const seen = new Set();
      for (let page = 0; page < 20; page++) {
        const response = await cli(['orchestration', 'worker-list', '--run', runId, '--include-remote', ...(cursor ? ['--cursor', cursor] : []), '--json']);
        if (!Array.isArray(response.workers)) throw new Error('会话列表格式不符');
        workers.push(...response.workers);
        if (!response.page?.hasMore) return workers;
        cursor = response.page.nextCursor;
        if (typeof cursor !== 'string' || !cursor || seen.has(cursor)) throw new Error('会话分页不完整');
        seen.add(cursor);
      }
      throw new Error('会话分页超过只读采集上限');
    };
    const [goal, integration, testEvidence, dashboardEvidence, roles, runtime, workers, tasksResult, ref, sourceHashes, policy, verification, execution, milestones] = await Promise.all([
      obtain('goal', '项目目标文件', goalRecord),
      obtain('integration', wave.integrationName, json(wave.integration)),
      obtain('tests', wave.testsName, json(wave.tests)),
      obtain('dashboard-tests', '仪表盘自动测试记录', json(DASHBOARD_TESTS_FILE), true),
      obtain('roles', '当前会话分工', json(roleFile)),
      obtain('runtime', 'Orca运行时', () => cli(['status', '--json'])),
      obtain('workers', 'Orca会话', fleet),
      obtain('tasks', 'Orca任务', async () => {
        const result = await cli(['orchestration', 'task-list', '--run', runId, '--json']);
        if (!Array.isArray(result.tasks)) throw new Error('任务列表格式不符');
        return result.tasks;
      }),
      obtain('ref', '实际采用引用', async () => (await command('git', ['--no-optional-locks', 'rev-parse', 'pi/orca-integration-r1'])).trim()),
      obtain('hashes', '当前游戏源码字节', async () => Object.fromEntries(await Promise.all(GAME_FILES.map(async file => [file, hash(await readFile(path.resolve(root, file)))])))),
      obtain('policy', '当前验收授权', json('.pi/progress-policy.json'), true),
      obtain('verification', wave.verificationName, json(wave.verification), true),
      wave.execution ? obtain('execution', '本轮Node原始执行记录', json(wave.execution), true) : null,
      Promise.all(FEATURE_FILES.map(async ([id, name, reference]) => ({ id, name, reference, record: await obtain(`feature-${id}`, `${id}源码记录`, json(reference), true) }))),
    ]);
    return buildSnapshot({ goal, integration, testEvidence, dashboardEvidence, policy, verification: mergeExecutionTests(wave, verification, execution), roles, runtime, workers: workers || [], tasks: tasksResult || [], ref, sourceHashes: sourceHashes || {}, sources, milestones, integrationReference: wave.integration, now: clock() });
  };
}
