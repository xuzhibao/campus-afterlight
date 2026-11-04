/* 校园余烬 · 进度仪表盘前端
 *
 * 只读观测视图：
 * - 仅同源 GET /api/progress，按接口 refreshIntervalMs（默认 4000ms）轮询，不重叠请求。
 * - 页面不可见时暂停轮询，重新可见时立即刷新一次。
 * - 所有来自接口的文本一律通过 textContent / DOM 属性写入，绝不拼接 HTML。
 * - 缺字段不造 0、不造百分比、不造随机数；统一显示“无记录 / 无法核实”。
 * - 任务交付、进程在线、源码采用、自动测试、浏览器验收互相独立，未知不可推断完成。
 * - 验收通道三件事分开：授权（是否允许执行）、本轮执行（待执行/进行中/已通过/失败）、
 *   以及原 project.checks（是否出现执行记录）。授权或已执行都不等于通过，也不等于 P0 验收。
 */
'use strict';

(function () {
  var DEFAULT_INTERVAL_MS = 4000;
  var MIN_INTERVAL_MS = 1000;
  var REQUEST_TIMEOUT_MS = 12000;
  var FRESH_MAX_AGE_MS = 30000;
  var FUTURE_SKEW_MS = 5000;
  var ENDPOINT = '/api/progress';
  var NO_RECORD = '无记录';
  var UNVERIFIABLE = '无法核实';

  var state = {
    data: null,
    lastGoodAt: null,
    lastAttemptAt: null,
    lastError: null,
    freshnessIssue: null,
    intervalMs: DEFAULT_INTERVAL_MS,
    view: 'current',
    query: '',
    connTone: 'muted',
    connLabel: '正在连接…'
  };

  var dom = {};
  var inflight = null;
  var timer = null;

  /* ---------- 基础工具 ---------- */

  function $(id) { return document.getElementById(id); }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function clear(node) {
    if (!node) return;
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  function obj(value) {
    return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  }

  function arr(value) {
    return Array.isArray(value) ? value : [];
  }

  function textOrNull(value) {
    return typeof value === 'string' && value.trim() ? value.trim() : null;
  }

  function numOrNull(value) {
    return typeof value === 'number' && Number.isFinite(value) ? value : null;
  }

  function boolOrNull(value) {
    if (value === true) return true;
    if (value === false) return false;
    return null;
  }

  function valueText(value) {
    var s = textOrNull(value);
    return s === null ? NO_RECORD : s;
  }

  function numberText(value) {
    var n = numOrNull(value);
    return n === null ? NO_RECORD : String(n);
  }

  function flagText(value, yes, no) {
    var b = boolOrNull(value);
    if (b === null) return NO_RECORD;
    return b ? yes : no;
  }

  // 仅接受自有属性：constructor / toString 等原型键不得落入已知状态表。
  function ownLookup(table, key) {
    if (typeof key !== 'string') return null;
    return Object.prototype.hasOwnProperty.call(table, key) ? table[key] : null;
  }

  function parseTime(value) {
    var s = textOrNull(value);
    if (!s) return null;
    var t = Date.parse(s);
    return Number.isNaN(t) ? null : t;
  }

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  function formatTime(value) {
    var t = parseTime(value);
    if (t === null) return NO_RECORD;
    var d = new Date(t);
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) +
      ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ':' + pad2(d.getSeconds());
  }

  function formatStamp(ms) {
    if (typeof ms !== 'number' || !Number.isFinite(ms)) return NO_RECORD;
    return formatTime(new Date(ms).toISOString());
  }

  function relativeFrom(ms) {
    if (typeof ms !== 'number' || !Number.isFinite(ms)) return null;
    var diff = Date.now() - ms;
    if (diff < 0) return '刚刚';
    var s = Math.floor(diff / 1000);
    if (s < 60) return s + ' 秒前';
    var m = Math.floor(s / 60);
    if (m < 60) return m + ' 分钟前';
    var h = Math.floor(m / 60);
    if (h < 24) return h + ' 小时前';
    return Math.floor(h / 24) + ' 天前';
  }

  function badge(label, tone, title) {
    var b = el('span', 'badge badge-' + (tone || 'muted'), label);
    if (title) b.title = title;
    return b;
  }

  function addFact(parent, label, value, mono) {
    var row = el('div', 'fact');
    row.appendChild(el('span', 'fact-label', label));
    row.appendChild(el('span', 'fact-value' + (mono ? ' mono' : ''), value));
    parent.appendChild(row);
    return row;
  }

  function kv(parent, label, value, tone) {
    var row = el('div', 'kv');
    row.appendChild(el('span', 'kv-label', label));
    row.appendChild(el('span', 'kv-value' + (tone ? ' text-' + tone : ''), value));
    parent.appendChild(row);
    return row;
  }

  function card(title, note) {
    var c = el('article', 'card');
    c.appendChild(el('h3', 'card-title', title));
    if (note) c.appendChild(el('p', 'card-note', note));
    return c;
  }

  function emptyBox(message) { return el('p', 'empty', message); }

  function tableWrap() { return el('div', 'table-wrap'); }

  /* ---------- 状态映射 ---------- */

  var TASK_STATE_TONES = { active: 'info', delivered: 'ok', failed: 'danger', waiting: 'warn', unknown: 'muted', recorded: 'muted' };
  var TASK_STATE_NOTES = {
    active: 'Orca 记录该任务为进行中；是否正在执行未独立观测。',
    delivered: '任务已交付；交付不代表采用、测试通过或验收完成。',
    failed: '任务记录为失败。',
    waiting: '任务记录为等待中。',
    unknown: '任务状态无法核实。',
    recorded: '仅有记录，无实时状态。'
  };

  var LIVENESS_TONES = { live: 'info', exited: 'muted', unverifiable: 'warn' };
  var LIVENESS_NOTES = {
    live: '进程在线；在线不等于正在工作，也不代表完成。',
    exited: '进程已退出。',
    unverifiable: '进程状态无法核实。'
  };

  var GROUP_TONES = { complete: 'ok', pending: 'warn' };

  // 验收通道：授权与执行分开；状态一律用自有属性查表，未知取值不落已知状态。
  var AUTHORIZATION_CHANNELS = [
    ['automaticTests', '自动测试'],
    ['build', '构建'],
    ['audit', '规则审计'],
    ['browser', '浏览器验收']
  ];
  var STAGE_ORDER = [['tests', '自动测试'], ['build', '构建'], ['audit', '规则审计'], ['browser', '浏览器验收']];
  var STAGE_STATUS_LABELS = { 'not-started': '待执行', running: '进行中', passed: '已通过', failed: '失败' };
  var STAGE_STATUS_TONES = { 'not-started': 'warn', running: 'info', passed: 'ok', failed: 'danger' };
  var FINISHED_STAGE_STATUS = { passed: true, failed: true };

  /* ---------- 数据获取 ---------- */

  function describeError(err) {
    if (err && err.name === 'AbortError') return '请求超时：' + Math.round(REQUEST_TIMEOUT_MS / 1000) + ' 秒内未收到接口响应，已中止本次请求。';
    if (err instanceof TypeError) return '无法连接接口（' + (err.message || '网络错误') + '）';
    if (err && err.message) return err.message;
    return '未知错误';
  }

  function fetchOnce() {
    var controller = new AbortController();
    var timeoutId = setTimeout(function () { controller.abort(); }, REQUEST_TIMEOUT_MS);
    return fetch(ENDPOINT, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      credentials: 'same-origin',
      redirect: 'error',
      signal: controller.signal
    }).then(function (res) {
      if (!res.ok) throw new Error('接口返回 HTTP ' + res.status + (res.statusText ? ' ' + res.statusText : ''));
      return res.json();
    }).then(function (data) {
      if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('接口返回的数据不是对象');
      if (numOrNull(data.schemaVersion) !== 1) {
        var seen = data.schemaVersion === undefined || data.schemaVersion === null ? '缺失' : String(data.schemaVersion);
        throw new Error('接口版本不受支持（接口版本 ' + seen + '，需要 1），已拒绝该快照');
      }
      return data;
    }).finally(function () {
      clearTimeout(timeoutId);
    });
  }

  function computeConnStatus(data) {
    var sources = arr(data.sources);
    if (!sources.length) return { tone: 'muted', label: '已连接 · 来源未记录' };
    var bad = sources.some(function (s) { return obj(s).ok === false; });
    if (bad) return { tone: 'warn', label: '已连接 · 部分来源不可用' };
    var unknown = sources.some(function (s) { var o = obj(s); return o.ok !== true && o.ok !== false; });
    if (unknown) return { tone: 'muted', label: '已连接 · 部分来源无法核实' };
    return { tone: 'ok', label: '已连接 · 来源正常' };
  }

  // HTTP 200 不等于新鲜：生成时间缺失/过旧/超前都明确告警。
  function freshnessIssue(data) {
    var t = parseTime(data.generatedAt);
    if (t === null) return '快照已过期或时间无法核实：接口未提供生成时间，不能视为实时数据。';
    var skew = Date.now() - t;
    if (skew > FRESH_MAX_AGE_MS) return '快照已过期或时间无法核实：接口生成时间距今约 ' + Math.round(skew / 1000) + ' 秒，超过 ' + Math.round(FRESH_MAX_AGE_MS / 1000) + ' 秒，不能视为实时数据。';
    if (skew < -FUTURE_SKEW_MS) return '快照已过期或时间无法核实：接口生成时间比本机时间超前约 ' + Math.round(-skew / 1000) + ' 秒，时钟偏差超过 ' + Math.round(FUTURE_SKEW_MS / 1000) + ' 秒。';
    return null;
  }

  function load() {
    if (inflight) return inflight;
    state.lastAttemptAt = Date.now();
    inflight = fetchOnce().then(function (data) {
      state.data = data;
      state.lastGoodAt = Date.now();
      state.lastError = null;
      state.freshnessIssue = freshnessIssue(data);
      var iv = numOrNull(data.refreshIntervalMs);
      state.intervalMs = iv !== null && iv >= MIN_INTERVAL_MS ? iv : DEFAULT_INTERVAL_MS;
      var conn = computeConnStatus(data);
      state.connTone = conn.tone;
      state.connLabel = conn.label;
      render();
    }).catch(function (err) {
      state.lastError = describeError(err);
      if (state.lastGoodAt !== null) {
        state.connTone = 'warn';
        state.connLabel = '数据可能已过期';
      } else {
        state.connTone = 'danger';
        state.connLabel = '连接失败';
      }
      render();
    }).then(function () {
      inflight = null;
    });
    return inflight;
  }

  function scheduleNext() {
    if (timer !== null) { clearTimeout(timer); timer = null; }
    if (document.hidden) return;
    timer = setTimeout(function () {
      timer = null;
      load().then(scheduleNext);
    }, state.intervalMs);
  }

  /* ---------- 渲染入口 ---------- */

  function render() {
    renderConnection();
    renderBanners();
    if (!state.data) {
      renderEmptyAll('尚未取得进度数据。');
      return;
    }
    renderHeader(state.data);
    renderOverview(state.data);
    renderProject(state.data);
    renderBaseline(state.data);
    renderTests(state.data);
    renderSummaryChips(state.data);
    renderSessions(state.data);
    renderTimeline(state.data);
    renderAlerts(state.data);
    renderSources(state.data);
  }

  var CONTAINERS = ['overview-cards', 'project-body', 'baseline-body', 'tests-body', 'sessions-body', 'timeline-body', 'alerts-body', 'sources-body'];

  function renderEmptyAll(message) {
    CONTAINERS.forEach(function (key) {
      var node = dom[camel(key)];
      if (!node) return;
      clear(node);
      node.appendChild(emptyBox(message));
    });
    if (dom.taskSummary) {
      clear(dom.taskSummary);
      dom.taskSummary.appendChild(el('span', 'empty-inline', '任务统计无记录'));
    }
    if (dom.projectName) dom.projectName.textContent = '项目进度';
    if (dom.projectSubtitle) dom.projectSubtitle.textContent = message + ' 接口 ' + ENDPOINT;
  }

  function camel(id) {
    return id.replace(/-([a-z])/g, function (m, c) { return c.toUpperCase(); });
  }

  function renderConnection() {
    if (!dom.connState) return;
    dom.connState.textContent = state.connLabel;
    dom.connState.className = 'conn conn-' + state.connTone;
    if (dom.connDetail) {
      clear(dom.connDetail);
      if (state.lastAttemptAt) dom.connDetail.appendChild(el('div', 'conn-line', '最近尝试 ' + formatStamp(state.lastAttemptAt)));
      if (state.lastGoodAt) dom.connDetail.appendChild(el('div', 'conn-line', '最后成功 ' + formatStamp(state.lastGoodAt)));
      if (state.lastError) dom.connDetail.appendChild(el('div', 'conn-line conn-error', state.lastError));
    }
  }

  function renderBanners() {
    var host = dom.bannerStack;
    if (!host) return;
    clear(host);
    var notices = [];

    if (state.lastError) {
      if (state.lastGoodAt !== null) {
        notices.push({ tone: 'warn', text: '网络或接口请求失败：' + state.lastError + '。当前显示最后一次成功数据（' + formatStamp(state.lastGoodAt) + '），可能已过期。' });
      } else {
        notices.push({ tone: 'danger', text: '网络或接口请求失败：' + state.lastError + '。尚未取得任何成功数据。' });
      }
    }

    var data = state.data;
    if (data) {
      var badSources = arr(data.sources).filter(function (s) { return obj(s).ok === false; });
      if (badSources.length) {
        notices.push({
          tone: 'warn',
          text: '以下数据来源报告不可用：' + badSources.map(function (s) {
            var o = obj(s);
            var err = textOrNull(o.error);
            return valueText(o.name) + (err ? '（' + err + '）' : '');
          }).join('；') + '。相关分区不作为通过依据。'
        });
      }

      if (state.freshnessIssue) {
        notices.push({ tone: 'warn', text: state.freshnessIssue });
      }

      var goal = obj(obj(data.project).goal);
      if (textOrNull(goal.status) === 'paused') {
        notices.push({ tone: 'info', text: '主目标当前已暂停：不恢复游戏业务开发，不自动 /goal-resume；本仪表盘不修改主目标。' });
      }
    }

    notices.forEach(function (n) {
      var b = el('div', 'banner banner-' + n.tone);
      b.appendChild(el('span', 'banner-text', n.text));
      host.appendChild(b);
    });
  }

  function renderHeader(data) {
    var project = obj(data.project);
    if (dom.projectName) dom.projectName.textContent = textOrNull(project.name) || '项目进度';
    var parts = [];
    var generated = parseTime(data.generatedAt);
    if (generated !== null) {
      parts.push('数据时间 ' + formatTime(data.generatedAt));
      var rel = relativeFrom(generated);
      if (rel) parts.push('（' + rel + '）');
    } else {
      parts.push('数据时间 ' + NO_RECORD);
    }
    parts.push('接口 ' + (textOrNull(data.endpoint) || ENDPOINT));
    parts.push('刷新间隔 ' + Math.round(state.intervalMs / 1000) + ' 秒');
    var schema = numOrNull(data.schemaVersion);
    parts.push('接口版本 ' + (schema === null ? NO_RECORD : String(schema)));
    if (dom.projectSubtitle) dom.projectSubtitle.textContent = parts.join(' · ');
  }

  function statText(stat) {
    var s = obj(stat);
    var total = numOrNull(s.tests);
    var pass = numOrNull(s.pass);
    var exit = numOrNull(s.exit);
    if (total === null && pass === null && exit === null) return NO_RECORD;
    return '通过 ' + numberText(pass) + ' / ' + numberText(total) + ' · 退出码 ' + numberText(exit);
  }

  /* ---------- 验收通道（授权 / 本轮执行 / 执行标记） ---------- */

  function stageStatusText(stage) {
    var raw = textOrNull(obj(stage).status);
    if (raw === null) return NO_RECORD;
    var label = ownLookup(STAGE_STATUS_LABELS, raw);
    return label === null ? '未记录（' + raw + '）' : label;
  }

  function stageStatusTone(stage) {
    var raw = textOrNull(obj(stage).status);
    if (raw === null) return 'muted';
    return ownLookup(STAGE_STATUS_TONES, raw) || 'muted';
  }

  function stageFacts(parent, title, stage) {
    var s = obj(stage);
    var head = el('div', 'stage-head');
    head.appendChild(el('strong', null, title));
    head.appendChild(badge(stageStatusText(stage), stageStatusTone(stage), '状态取值：not-started / running / passed / failed；缺失显示无记录，不推断为通过。'));
    parent.appendChild(head);
    var facts = el('div', 'facts');
    var exit = numOrNull(s.exit);
    addFact(facts, '退出码', exit === null ? NO_RECORD : String(exit), true);
    addFact(facts, '开始', formatTime(s.startedAt));
    addFact(facts, '结束', formatTime(s.finishedAt));
    parent.appendChild(facts);
  }

  function authorizationStatus(auth) {
    if (!auth) return { label: '未记录', tone: 'muted' };
    var allowed = obj(auth.allowed);
    var granted = 0, denied = 0;
    AUTHORIZATION_CHANNELS.forEach(function (pair) {
      var b = boolOrNull(allowed[pair[0]]);
      if (b === true) granted++;
      else if (b === false) denied++;
    });
    if (granted > 0) return { label: '已恢复', tone: 'ok' };
    if (denied > 0) return { label: '未授权', tone: 'warn' };
    return { label: '未记录', tone: 'muted' };
  }

  function renderAuthorization(parent, project) {
    parent.appendChild(el('h4', 'sub-title', '授权（接口 project.authorization）'));
    var auth = project.authorization === null || project.authorization === undefined ? null : obj(project.authorization);
    var status = authorizationStatus(auth);
    kv(parent, '授权状态', status.label, status.tone);
    if (!auth) {
      parent.appendChild(el('p', 'card-note', '接口未提供授权记录：未记录既不代表未授权，也不代表已授权或已通过。'));
      return;
    }
    var allowed = obj(auth.allowed);
    AUTHORIZATION_CHANNELS.forEach(function (pair) {
      var b = boolOrNull(allowed[pair[0]]);
      kv(parent, pair[1], b === null ? NO_RECORD : (b ? '已授权' : '未授权'), b === null ? 'muted' : (b ? 'ok' : 'warn'));
    });
    var workspace = boolOrNull(allowed.newWorkspace);
    if (workspace !== null) kv(parent, '新增代码工作区', workspace ? '已授权' : '未授权', workspace ? 'info' : 'warn');
    kv(parent, '授权时间', formatTime(auth.authorizedAt));
    kv(parent, '授权依据', valueText(auth.authority));
    var isolated = boolOrNull(auth.isolatedDataOnly);
    kv(parent, '仅隔离数据', isolated === null ? NO_RECORD : (isolated ? '是' : '否'), isolated === null ? 'muted' : (isolated ? 'ok' : 'warn'));
    parent.appendChild(el('p', 'card-note', '授权只表示允许执行该类验证，不代表已执行、已通过或 P0 已验收；接口投影不含 scope / gameSaveAccess / yoloMode 字段。'));
  }

  function renderVerification(parent, project) {
    parent.appendChild(el('h4', 'sub-title', '本轮执行（接口 project.verification）'));
    var verification = project.verification === null || project.verification === undefined ? null : obj(project.verification);
    if (!verification) {
      kv(parent, '记录状态', '未记录', 'muted');
      STAGE_ORDER.forEach(function (pair) { kv(parent, pair[1], '未记录', 'muted'); });
      parent.appendChild(el('p', 'card-note', '接口尚无本轮验收记录（r11 记录文件未产生或不可读）：按“未记录 / 待执行”展示，不推断为已通过。'));
      return;
    }
    kv(parent, '记录更新时间', formatTime(verification.updatedAt));
    STAGE_ORDER.forEach(function (pair) { stageFacts(parent, pair[1], verification[pair[0]]); });

    parent.appendChild(el('h4', 'sub-title', '规则审计逐项'));
    var audit = verification.audit === null || verification.audit === undefined ? null : obj(verification.audit);
    var commands = audit ? arr(audit.commands) : [];
    if (!commands.length) {
      parent.appendChild(emptyBox(audit ? '无记录：审计记录未提供子命令清单。' : '无记录：接口未提供审计阶段。'));
      return;
    }
    var finished = 0, unfinished = 0, unknown = 0;
    commands.forEach(function (raw) {
      var st = textOrNull(obj(raw).status);
      if (st !== null && ownLookup(FINISHED_STAGE_STATUS, st) === true) finished++;
      else if (ownLookup(STAGE_STATUS_LABELS, st) !== null) unfinished++;
      else unknown++;
    });
    kv(parent, '已结束 / 总数', finished + ' / ' + commands.length);
    kv(parent, '未结束', String(unfinished));
    if (unknown > 0) kv(parent, '状态无法核实', String(unknown), 'warn');
    parent.appendChild(el('p', 'card-note', '“已结束”只表示该子命令已产生终态（passed / failed），不等于通过；此处只给计数，不计算百分比。'));

    var wrap = tableWrap();
    var table = el('table', 'table');
    var thead = el('thead');
    var hr = el('tr');
    ['审计子命令', '状态', '退出码'].forEach(function (h) { hr.appendChild(el('th', null, h)); });
    thead.appendChild(hr);
    table.appendChild(thead);
    var tbody = el('tbody');
    commands.forEach(function (raw) {
      var c = obj(raw);
      var tr = el('tr');
      tr.appendChild(el('td', 'mono', valueText(c.name)));
      var td = el('td');
      td.appendChild(badge(stageStatusText(c), stageStatusTone(c), '状态取值：not-started / running / passed / failed；缺失显示无记录。'));
      tr.appendChild(td);
      var exit = numOrNull(c.exit);
      var exitTd = el('td', 'mono', exit === null ? NO_RECORD : String(exit));
      if (exit !== null) exitTd.className = 'mono ' + (exit === 0 ? 'text-ok' : 'text-danger');
      tr.appendChild(exitTd);
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    wrap.appendChild(table);
    parent.appendChild(wrap);
  }

  function renderChecks(parent, checks) {
    parent.appendChild(el('h4', 'sub-title', '原“是否执行过”标记（接口 project.checks）'));
    AUTHORIZATION_CHANNELS.forEach(function (pair) {
      var b = boolOrNull(checks[pair[0]]);
      kv(parent, pair[1], b === null ? NO_RECORD : (b ? '已执行' : '未执行'), b === null ? 'muted' : (b ? 'info' : 'warn'));
    });
    parent.appendChild(el('p', 'card-note', '该标记只表示是否出现执行记录（startedAt），不能当授权、通过或验收结论；其中“自动测试”当前由后端固定为 true，与本轮是否实际执行无关。'));
  }

  /* ---------- 总览 ---------- */

  function renderOverview(data) {
    var host = dom.overviewCards;
    if (!host) return;
    clear(host);
    var project = obj(data.project);
    var goal = obj(project.goal);
    var baseline = obj(project.baseline);
    var checks = obj(project.checks);

    var goalCard = card('主目标状态', '状态原样展示（active / paused / unknown），不由本仪表盘修改。');
    var statusRaw = textOrNull(goal.status);
    var statusTone = statusRaw === 'paused' ? 'warn' : (statusRaw === 'active' ? 'info' : 'muted');
    kv(goalCard, '状态', valueText(goal.statusLabel), statusTone);
    kv(goalCard, '原始状态', valueText(statusRaw));
    kv(goalCard, '更新时间', formatTime(goal.updatedAt));
    goalCard.appendChild(el('p', 'card-note', '原始状态取值：paused / active / unknown。'));
    host.appendChild(goalCard);

    var taskCard = card('任务项进度', '仅为 goal 任务项计数，不代表 P0 完成度或验收结论。');
    var done = numOrNull(goal.completed);
    var total = numOrNull(goal.total);
    kv(taskCard, '已完成', done === null ? NO_RECORD : String(done));
    kv(taskCard, '总数', total === null ? NO_RECORD : String(total));
    kv(taskCard, '当前任务', valueText(goal.currentTaskId));
    if (done !== null && total !== null && total > 0) {
      var pct = Math.max(0, Math.min(100, Math.round((done / total) * 100)));
      var bar = el('div', 'bar');
      var fill = el('div', 'bar-fill');
      fill.style.width = pct + '%';
      bar.appendChild(fill);
      taskCard.appendChild(bar);
      taskCard.appendChild(el('p', 'card-note', '任务项计数占比 ' + pct + '%（按接口 completed/total 计算，不代表 P0 完成度）。'));
    } else {
      taskCard.appendChild(el('p', 'card-note', '缺少 completed/total，无法计算任务项占比。'));
    }
    host.appendChild(taskCard);

    var baseCard = card('源码基线', '只读采用；一致性仅指字节核对。');
    kv(baseCard, '功能', valueText(baseline.feature));
    kv(baseCard, '提交', valueText(baseline.commit));
    var adopted = boolOrNull(baseline.adopted);
    kv(baseCard, '已采用', flagText(baseline.adopted, '是', '否'), adopted === null ? 'muted' : (adopted ? 'ok' : 'warn'));
    kv(baseCard, '仅源码采用', flagText(baseline.sourceOnly, '是', '否'));
    var matching = boolOrNull(baseline.matching);
    kv(baseCard, '工作区一致性', matching === null ? UNVERIFIABLE : (matching ? '一致' : '不一致'), matching === null ? 'muted' : (matching ? 'ok' : 'danger'));
    host.appendChild(baseCard);

    var testCard = card('自动测试', '取接口 tests 的第一条轮次；未覆盖项见“自动测试”分区。');
    var tests = arr(data.tests);
    if (tests.length) {
      var t = obj(tests[0]);
      kv(testCard, '轮次', valueText(t.title));
      kv(testCard, '基线', valueText(t.baseline));
      kv(testCard, '聚焦', statText(t.focused));
      kv(testCard, '全套', statText(t.suite));
      kv(testCard, '首次失败保留', flagText(t.firstFailurePreserved, '是', '否'));
    } else {
      testCard.appendChild(emptyBox('无记录：接口未提供测试轮次。'));
    }
    host.appendChild(testCard);

    var channelCard = card('验证通道', '授权、本轮执行与“是否执行过”三件事分开显示；任一为真都不代表通过或 P0 验收。');
    renderAuthorization(channelCard, project);
    renderVerification(channelCard, project);
    renderChecks(channelCard, checks);
    host.appendChild(channelCard);

    var sessCard = card('会话概览', '任务交付与进程状态分开统计，均不代表验收。');
    var sessions = arr(data.sessions);
    if (sessions.length) {
      var live = 0, exited = 0, unver = 0;
      sessions.forEach(function (s) {
        var l = obj(s).liveness;
        if (l === 'live') live++;
        else if (l === 'exited') exited++;
        else unver++;
      });
      kv(sessCard, '会话总数', String(sessions.length));
      kv(sessCard, '进程在线', String(live), 'info');
      kv(sessCard, '已退出', String(exited), 'muted');
      kv(sessCard, '无法核实', String(unver), 'warn');
    } else {
      sessCard.appendChild(emptyBox('无记录：接口未提供会话。'));
    }
    host.appendChild(sessCard);

    var freshCard = card('数据新鲜度', '以接口 generatedAt 与本地最后成功时间为准。');
    var genMs = parseTime(data.generatedAt);
    kv(freshCard, '接口数据时间', formatTime(data.generatedAt));
    kv(freshCard, '距现在', genMs === null ? UNVERIFIABLE : (relativeFrom(genMs) || UNVERIFIABLE));
    kv(freshCard, '本地最后成功', state.lastGoodAt ? formatStamp(state.lastGoodAt) : NO_RECORD);
    kv(freshCard, '最近一次错误', state.lastError ? state.lastError : '无');
    kv(freshCard, '新鲜度判定', state.freshnessIssue ? state.freshnessIssue : '未超过 ' + Math.round(FRESH_MAX_AGE_MS / 1000) + ' 秒阈值，且时钟偏差在 ' + Math.round(FUTURE_SKEW_MS / 1000) + ' 秒内。');
    host.appendChild(freshCard);
  }

  /* ---------- 项目与任务 ---------- */

  function groupNode(group, depth) {
    var item = el('div', 'group group-d' + depth);
    var head = el('div', 'group-head');
    head.appendChild(el('span', 'group-title', valueText(group.title)));
    var status = textOrNull(group.status);
    head.appendChild(badge(valueText(group.statusLabel), ownLookup(GROUP_TONES, status) || 'muted', '任务分组状态；不代表验收完成。'));
    item.appendChild(head);
    var children = arr(group.children);
    if (children.length) {
      var box = el('div', 'group-children');
      children.forEach(function (child) { box.appendChild(groupNode(obj(child), depth + 1)); });
      item.appendChild(box);
    }
    return item;
  }

  function renderProject(data) {
    var host = dom.projectBody;
    if (!host) return;
    clear(host);
    var goal = obj(obj(data.project).goal);

    var head = card('主目标', '当前主目标状态原样展示。');
    kv(head, '状态', valueText(goal.statusLabel), textOrNull(goal.status) === 'paused' ? 'warn' : 'muted');
    kv(head, '原始状态', valueText(goal.status));
    kv(head, '更新时间', formatTime(goal.updatedAt));
    kv(head, '当前任务', valueText(goal.currentTaskId));
    kv(head, '任务项', numberText(goal.completed) + ' / ' + numberText(goal.total));
    head.appendChild(el('p', 'card-note', '任务项计数不等于 P0 完成度；本仪表盘只读展示主目标状态，不修改它。'));
    host.appendChild(head);

    var groupCard = card('任务分组', '来自接口 goal.groups；状态标签原样展示。');
    var groups = arr(goal.groups);
    if (groups.length) {
      groups.forEach(function (g) { groupCard.appendChild(groupNode(obj(g), 0)); });
    } else {
      groupCard.appendChild(emptyBox('无记录：接口未提供 goal 任务分组。'));
    }
    host.appendChild(groupCard);

    var summary = obj(data.taskSummary);
    var summaryCard = card('任务统计', '来自接口 taskSummary；缺字段不补零。');
    var keys = [['total', '全部'], ['delivered', '已交付'], ['active', '进行中'], ['waiting', '等待'], ['failed', '失败'], ['unknown', '无法核实']];
    var any = false;
    keys.forEach(function (pair) {
      var n = numOrNull(summary[pair[0]]);
      if (n === null) return;
      any = true;
      kv(summaryCard, pair[1], String(n));
    });
    if (!any) summaryCard.appendChild(emptyBox('无记录：接口未提供任务统计。'));
    host.appendChild(summaryCard);
  }

  /* ---------- 源码基线 ---------- */

  function renderBaseline(data) {
    var host = dom.baselineBody;
    if (!host) return;
    clear(host);
    var baseline = obj(obj(data.project).baseline);

    var card1 = card('只读采用基线', '“一致”仅表示字节匹配，不是运行验收。');
    kv(card1, '功能', valueText(baseline.feature));
    kv(card1, '提交', valueText(baseline.commit));
    var adopted = boolOrNull(baseline.adopted);
    kv(card1, '已采用', flagText(baseline.adopted, '是', '否'), adopted === null ? 'muted' : (adopted ? 'ok' : 'warn'));
    kv(card1, '仅源码采用', flagText(baseline.sourceOnly, '是', '否'));
    var matching = boolOrNull(baseline.matching);
    kv(card1, '工作区一致性', matching === null ? UNVERIFIABLE : (matching ? '一致' : '不一致'), matching === null ? 'muted' : (matching ? 'ok' : 'danger'));
    host.appendChild(card1);

    var hashes = arr(baseline.hashes);
    var hashCard = card('文件哈希核对', '期望值与工作区实际值逐项比对。');
    if (!hashes.length) {
      hashCard.appendChild(emptyBox('无记录：接口未提供文件哈希核对项。'));
      host.appendChild(hashCard);
      return;
    }
    var wrap = tableWrap();
    var table = el('table', 'table');
    var thead = el('thead');
    var hr = el('tr');
    ['路径', '期望值', '实际值', '一致性'].forEach(function (h) { hr.appendChild(el('th', null, h)); });
    thead.appendChild(hr);
    table.appendChild(thead);
    var tbody = el('tbody');
    hashes.forEach(function (raw) {
      var h = obj(raw);
      var tr = el('tr');
      tr.appendChild(el('td', 'mono', valueText(h.path)));
      tr.appendChild(el('td', 'mono', valueText(h.expected)));
      tr.appendChild(el('td', 'mono', valueText(h.actual)));
      var match = boolOrNull(h.match);
      var td = el('td', match === null ? 'text-muted' : (match ? 'text-ok' : 'text-danger'), match === null ? UNVERIFIABLE : (match ? '一致' : '不一致'));
      tr.appendChild(td);
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    wrap.appendChild(table);
    hashCard.appendChild(wrap);
    host.appendChild(hashCard);
  }

  /* ---------- 自动测试 ---------- */

  function statTable(test) {
    var table = el('table', 'table');
    var thead = el('thead');
    var hr = el('tr');
    ['轮次', '用例', '通过', '失败', '退出码'].forEach(function (h) { hr.appendChild(el('th', null, h)); });
    thead.appendChild(hr);
    table.appendChild(thead);
    var tbody = el('tbody');
    [['聚焦', test.focused], ['全套', test.suite]].forEach(function (pair) {
      var s = obj(pair[1]);
      var tr = el('tr');
      tr.appendChild(el('td', null, pair[0]));
      tr.appendChild(el('td', 'mono', numberText(s.tests)));
      tr.appendChild(el('td', 'mono', numberText(s.pass)));
      tr.appendChild(el('td', 'mono', numberText(s.fail)));
      var exit = numOrNull(s.exit);
      var td = el('td', 'mono', exit === null ? NO_RECORD : String(exit));
      if (exit !== null) td.className = 'mono ' + (exit === 0 ? 'text-ok' : 'text-danger');
      tr.appendChild(td);
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    return table;
  }

  function renderTests(data) {
    var host = dom.testsBody;
    if (!host) return;
    clear(host);
    var tests = arr(data.tests);
    if (!tests.length) {
      host.appendChild(emptyBox('无记录：接口未提供自动测试轮次。'));
      return;
    }
    tests.forEach(function (raw) {
      var t = obj(raw);
      var c = el('article', 'card card-wide');
      var head = el('div', 'card-head');
      head.appendChild(el('h3', 'card-title', valueText(t.title)));
      head.appendChild(el('span', 'mono', valueText(t.baseline)));
      c.appendChild(head);
      c.appendChild(el('p', 'card-note', '时间 ' + formatTime(t.at) + ' · 首次失败保留 ' + flagText(t.firstFailurePreserved, '是', '否')));
      var wrap = tableWrap();
      wrap.appendChild(statTable(t));
      c.appendChild(wrap);

      var gapBox = el('div');
      gapBox.appendChild(el('h4', 'sub-title', '未覆盖 / 未验证'));
      var gaps = arr(t.gaps);
      if (gaps.length) {
        var ul = el('ul', 'gap-list');
        gaps.forEach(function (g) { ul.appendChild(el('li', null, valueText(g))); });
        gapBox.appendChild(ul);
      } else {
        gapBox.appendChild(emptyBox('无记录：接口未提供未覆盖项。'));
      }
      c.appendChild(gapBox);
      host.appendChild(c);
    });
  }

  /* ---------- 会话 ---------- */

  function sessionCard(session) {
    var c = el('article', 'card session');
    if (session.primary === true) c.appendChild(el('span', 'tag tag-primary', '主会话'));
    var head = el('div', 'session-head');
    head.appendChild(el('h3', 'card-title', valueText(session.title)));
    c.appendChild(head);

    var taskState = textOrNull(session.taskState);
    var liveness = textOrNull(session.liveness);
    var badges = el('div', 'badge-row');
    badges.appendChild(badge('任务：' + valueText(session.taskLabel), ownLookup(TASK_STATE_TONES, taskState) || 'muted', ownLookup(TASK_STATE_NOTES, taskState) || '任务状态无法核实。'));
    badges.appendChild(badge('进程：' + valueText(session.livenessLabel), ownLookup(LIVENESS_TONES, liveness) || 'muted', ownLookup(LIVENESS_NOTES, liveness) || '进程状态无法核实。'));
    c.appendChild(badges);

    c.appendChild(el('p', 'card-note', valueText(session.activityLabel)));

    var facts = el('div', 'facts');
    addFact(facts, '角色', valueText(session.role));
    addFact(facts, '会话编号', valueText(session.id), true);
    addFact(facts, '任务编号', valueText(session.taskId), true);
    addFact(facts, '派单编号', valueText(session.dispatchId), true);
    addFact(facts, '观测时间', formatTime(session.observedAt));
    addFact(facts, '模型配置', valueText(session.configuredModel), true);
    addFact(facts, '工作区', valueText(session.workspace), true);
    addFact(facts, '尝试次数', numberText(session.attempts));
    var fresh = boolOrNull(session.sourceFresh);
    addFact(facts, '来源新鲜', fresh === null ? UNVERIFIABLE : (fresh ? '是' : '否'));
    c.appendChild(facts);

    if (session.attention === true) c.appendChild(el('p', 'attention', '需要关注：该会话被标记为需要注意。'));
    return c;
  }

  function historyTable(rows) {
    var wrap = tableWrap();
    var table = el('table', 'table');
    var thead = el('thead');
    var hr = el('tr');
    ['任务标题', '状态', '完成时间'].forEach(function (h) { hr.appendChild(el('th', null, h)); });
    thead.appendChild(hr);
    table.appendChild(thead);
    var tbody = el('tbody');
    rows.forEach(function (raw) {
      var h = obj(raw);
      var tr = el('tr');
      tr.appendChild(el('td', null, valueText(h.title)));
      tr.appendChild(el('td', null, valueText(h.statusLabel)));
      tr.appendChild(el('td', null, formatTime(h.completedAt)));
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    wrap.appendChild(table);
    return wrap;
  }

  function renderSummaryChips(data) {
    var host = dom.taskSummary;
    if (!host) return;
    clear(host);
    var summary = obj(data.taskSummary);
    var rows = [['total', '全部', 'muted'], ['active', '进行中', 'info'], ['delivered', '已交付', 'ok'], ['waiting', '等待', 'warn'], ['failed', '失败', 'danger'], ['unknown', '无法核实', 'warn']];
    var any = false;
    rows.forEach(function (r) {
      var n = numOrNull(summary[r[0]]);
      if (n === null) return;
      any = true;
      var chip = el('span', 'chip chip-' + r[2], r[1] + ' ' + n);
      host.appendChild(chip);
    });
    if (!any) host.appendChild(el('span', 'empty-inline', '任务统计无记录'));
  }

  function isCurrentSession(session) {
    if (session.primary === true) return true;
    var s = textOrNull(session.taskState);
    return s === 'active' || s === 'waiting';
  }

  function renderSessions(data) {
    var host = dom.sessionsBody;
    if (!host) return;
    clear(host);
    var sessions = arr(data.sessions);
    var history = arr(data.history);
    var q = state.query.trim().toLowerCase();
    function matches() {
      if (!q) return true;
      for (var i = 0; i < arguments.length; i++) {
        var v = arguments[i];
        if (typeof v === 'string' && v.toLowerCase().indexOf(q) !== -1) return true;
      }
      return false;
    }
    function sessionMatches(raw) {
      var s = obj(raw);
      return matches(textOrNull(s.title), textOrNull(s.taskId), textOrNull(s.dispatchId), textOrNull(s.role), textOrNull(s.configuredModel));
    }

    var current = sessions.filter(function (raw) { return isCurrentSession(obj(raw)); });
    var others = sessions.filter(function (raw) { return !isCurrentSession(obj(raw)); });

    if (state.view === 'history') {
      var hrows = history.filter(function (raw) {
        var h = obj(raw);
        return matches(textOrNull(h.title), textOrNull(h.id), textOrNull(h.statusLabel));
      });
      if (hrows.length) {
        host.appendChild(el('h3', 'sub-title', '历史任务'));
        host.appendChild(historyTable(hrows));
      } else {
        host.appendChild(emptyBox(history.length ? '没有匹配的历史任务。' : '无记录：接口未提供历史任务。'));
      }
      var orows = others.filter(sessionMatches);
      if (orows.length) {
        host.appendChild(el('h3', 'sub-title', '其他会话（非当前待命视图）'));
        host.appendChild(el('p', 'card-note', '这些会话既不是主会话，也不是进行中/等待中；每个终端只展示其最新任务，历史派单不当作当前进程。'));
        var otherGrid = el('div', 'session-grid');
        orows.forEach(function (raw) { otherGrid.appendChild(sessionCard(obj(raw))); });
        host.appendChild(otherGrid);
      }
      return;
    }

    var rows = current.filter(sessionMatches);
    if (!rows.length) {
      if (!sessions.length) {
        host.appendChild(emptyBox('无记录：接口未提供会话。'));
      } else if (!current.length) {
        host.appendChild(emptyBox('当前没有主会话或进行中/等待中的会话；其余会话见“历史任务”切换。'));
      } else {
        host.appendChild(emptyBox('没有匹配的会话。'));
      }
      return;
    }
    var grid = el('div', 'session-grid');
    rows.forEach(function (raw) { grid.appendChild(sessionCard(obj(raw))); });
    host.appendChild(grid);
    if (others.length) {
      host.appendChild(el('p', 'card-note', '另有 ' + others.length + ' 个非当前会话，见“历史任务”切换。'));
    }
  }

  /* ---------- 时间线 ---------- */

  function renderTimeline(data) {
    var host = dom.timelineBody;
    if (!host) return;
    clear(host);
    var milestones = arr(data.milestones);
    if (!milestones.length) {
      host.appendChild(emptyBox('无记录：接口未提供源码里程碑。'));
      return;
    }
    var list = el('ol', 'timeline');
    milestones.forEach(function (raw) {
      var m = obj(raw);
      var li = el('li', 'timeline-item');
      var head = el('div', 'timeline-head');
      head.appendChild(el('span', 'timeline-dot'));
      head.appendChild(el('strong', 'timeline-name', valueText(m.id) + ' · ' + valueText(m.name)));
      var adopted = boolOrNull(m.adopted);
      head.appendChild(badge(adopted === null ? '采用状态无记录' : (adopted ? '已采用源码' : '未采用'), adopted === null ? 'muted' : (adopted ? 'ok' : 'warn'), '已采用源码不代表功能验收。'));
      li.appendChild(head);
      var facts = el('div', 'facts');
      addFact(facts, '提交', valueText(m.commit), true);
      addFact(facts, '仅源码', flagText(m.sourceOnly, '是', '否'));
      addFact(facts, '证据路径', valueText(m.reference), true);
      li.appendChild(facts);
      list.appendChild(li);
    });
    host.appendChild(list);
  }

  /* ---------- 告警 ---------- */

  // 本地边界提示：由仪表盘按接口 authorization 与项目边界生成，不是接口告警条目。
  function localBoundaryNotes(data) {
    var project = obj(data.project);
    var auth = project.authorization === null || project.authorization === undefined ? null : obj(project.authorization);
    var allowed = auth ? obj(auth.allowed) : {};
    var notes = [];
    var workspace = boolOrNull(allowed.newWorkspace);
    if (workspace === false) {
      notes.push({ tone: 'warn', title: '新增验收工作区仍暂停', detail: '授权范围不含新增代码工作区；本轮验收只在既有工作区、使用隔离数据进行。', reference: '.pi/progress-policy.json' });
    } else if (workspace === null) {
      notes.push({ tone: 'muted', title: '新增验收工作区状态未记录', detail: '接口未提供 newWorkspace 字段，无法核实；不推断为已允许。', reference: '.pi/progress-policy.json' });
    }
    var isolated = auth ? boolOrNull(auth.isolatedDataOnly) : null;
    if (isolated === true) {
      notes.push({ tone: 'info', title: '仅隔离数据', detail: '验收只在既有工作区使用隔离数据；不读取真实角色、校园或存档数据。', reference: '.pi/progress-policy.json' });
    } else {
      notes.push({ tone: 'muted', title: '隔离数据状态未记录', detail: '接口未确认仅使用隔离数据；不推断为已隔离。', reference: '.pi/progress-policy.json' });
    }
    notes.push({ tone: 'info', title: 'P0 未验收', detail: '任务项计数、通道授权与通道执行都不等于 P0 完成；P0 合同仍未完成。', reference: '.pi/goals/active_goal_2026102716050593_mvqehbm4-abgvlg.md' });
    return notes;
  }

  function renderAlerts(data) {
    var host = dom.alertsBody;
    if (!host) return;
    clear(host);
    var alerts = arr(data.alerts);
    if (!alerts.length) {
      host.appendChild(emptyBox('无记录：接口未提供过程告警；未记录不代表没有偏差。'));
    } else {
      var list = el('div', 'alert-list');
      alerts.forEach(function (raw) {
        var a = obj(raw);
        var level = textOrNull(a.level);
        var tone = level === 'error' ? 'danger' : (level === 'warning' ? 'warn' : (level === 'info' ? 'info' : 'muted'));
        var item = el('article', 'alert alert-' + tone);
        var head = el('div', 'alert-head');
        head.appendChild(badge(valueText(level), tone, '告警级别：warning / info / error'));
        head.appendChild(el('h3', 'alert-title', valueText(a.title)));
        item.appendChild(head);
        item.appendChild(el('p', 'alert-detail', valueText(a.detail)));
        var ref = textOrNull(a.reference);
        if (ref) item.appendChild(el('p', 'alert-ref mono', ref));
        list.appendChild(item);
      });
      host.appendChild(list);
    }

    host.appendChild(el('h3', 'sub-title', '本地边界提示（不来自接口）'));
    var localList = el('div', 'alert-list');
    localBoundaryNotes(data).forEach(function (n) {
      var item = el('article', 'alert alert-' + n.tone);
      var head = el('div', 'alert-head');
      head.appendChild(badge('本地', 'muted', '该提示由仪表盘按接口 authorization 与项目边界生成，不是接口告警条目。'));
      head.appendChild(el('h3', 'alert-title', n.title));
      item.appendChild(head);
      item.appendChild(el('p', 'alert-detail', n.detail));
      item.appendChild(el('p', 'alert-ref mono', n.reference));
      localList.appendChild(item);
    });
    host.appendChild(localList);
  }

  /* ---------- 数据来源 ---------- */

  function renderSources(data) {
    var host = dom.sourcesBody;
    if (!host) return;
    clear(host);
    var sources = arr(data.sources);
    if (!sources.length) {
      host.appendChild(emptyBox('无记录：接口未提供数据来源。'));
      return;
    }
    var wrap = tableWrap();
    var table = el('table', 'table');
    var thead = el('thead');
    var hr = el('tr');
    ['来源', '标识', '状态', '最后成功', '错误'].forEach(function (h) { hr.appendChild(el('th', null, h)); });
    thead.appendChild(hr);
    table.appendChild(thead);
    var tbody = el('tbody');
    sources.forEach(function (raw) {
      var s = obj(raw);
      var tr = el('tr');
      tr.appendChild(el('td', null, valueText(s.name)));
      tr.appendChild(el('td', 'mono', valueText(s.id)));
      var ok = boolOrNull(s.ok);
      var td = el('td', null);
      td.appendChild(badge(ok === null ? UNVERIFIABLE : (ok ? '可用' : '不可用'), ok === null ? 'muted' : (ok ? 'ok' : 'danger'), '来源可用性；不可用时相关分区不作为通过依据。'));
      tr.appendChild(td);
      tr.appendChild(el('td', null, formatTime(s.lastSuccessAt)));
      tr.appendChild(el('td', null, textOrNull(s.error) || '无'));
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    wrap.appendChild(table);
    host.appendChild(wrap);
  }

  /* ---------- 交互 ---------- */

  function setActiveNav(button) {
    var items = document.querySelectorAll('.nav-item');
    for (var i = 0; i < items.length; i++) items[i].classList.remove('nav-active');
    if (button) button.classList.add('nav-active');
  }

  function setView(view) {
    state.view = view === 'history' ? 'history' : 'current';
    if (dom.viewCurrent) {
      dom.viewCurrent.classList.toggle('seg-active', state.view === 'current');
      dom.viewCurrent.setAttribute('aria-selected', String(state.view === 'current'));
    }
    if (dom.viewHistory) {
      dom.viewHistory.classList.toggle('seg-active', state.view === 'history');
      dom.viewHistory.setAttribute('aria-selected', String(state.view === 'history'));
    }
    if (state.data) renderSessions(state.data);
  }

  function bind() {
    var navItems = document.querySelectorAll('.nav-item');
    for (var i = 0; i < navItems.length; i++) {
      (function (button) {
        button.addEventListener('click', function () {
          var target = document.getElementById(button.dataset.target);
          if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
          setActiveNav(button);
        });
      })(navItems[i]);
    }

    if (dom.refresh) {
      dom.refresh.addEventListener('click', function () {
        dom.refresh.disabled = true;
        load().then(function () {
          dom.refresh.disabled = false;
          scheduleNext();
        });
      });
    }

    if (dom.search) {
      dom.search.addEventListener('input', function () {
        state.query = dom.search.value || '';
        if (state.data) renderSessions(state.data);
      });
    }

    if (dom.viewCurrent) dom.viewCurrent.addEventListener('click', function () { setView('current'); });
    if (dom.viewHistory) dom.viewHistory.addEventListener('click', function () { setView('history'); });

    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        if (timer !== null) { clearTimeout(timer); timer = null; }
      } else {
        load().then(scheduleNext);
      }
    });
  }

  function init() {
    dom.projectName = $('project-name');
    dom.projectSubtitle = $('project-subtitle');
    dom.bannerStack = $('banner-stack');
    dom.connState = $('conn-state');
    dom.connDetail = $('conn-detail');
    dom.search = $('search');
    dom.refresh = $('refresh');
    dom.viewCurrent = $('view-current');
    dom.viewHistory = $('view-history');
    dom.taskSummary = $('task-summary');
    CONTAINERS.forEach(function (key) { dom[camel(key)] = $(key); });

    bind();
    render();
    load().then(scheduleNext);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
