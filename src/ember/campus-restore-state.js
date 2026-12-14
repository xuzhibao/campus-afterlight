// F05-B: prepare one normal campus session for a later confirmed restore.
//
// This module never reads or writes storage and never touches the live page. It
// builds exactly one candidate MudGame from the exported character save, runs
// the engine's original import policy (offline capped at 8 hours) once, and
// returns a candidate world plus the offline report, or explicit gaps. The loss
// audit runs through the optional onBeforeOffline seam: after the loader has
// restored fields and before offline rewards and the trailing rescue step, so
// it compares the exact normalization the loader applies.
import {MudGame} from '../mud-engine.js';
import {campusLogbook} from './campus-journal.js';
import {ITEMS,SKILLS} from '../mud-data.js';
import {validateGear} from '../rpg-loot.js';
import {STORAGE_SEEDS} from '../rpg-storage.js';
import {SERVICE_POINTS,STORAGE_POINTS} from './service-points.js';

const clone = value => JSON.parse(JSON.stringify(value));
const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const has = (object,key) => Object.prototype.hasOwnProperty.call(object,key);
const show = value => {
  const text = typeof value === 'string' ? value : JSON.stringify(value);
  const safe = text === undefined ? String(value) : text;
  return safe.length > 80 ? safe.slice(0,77) + '...' : safe;
};

const SKILL_IDS = new Set(SKILLS.map(skill => skill.id));
const GEAR_KEYS = new Set(['uid','baseId','quality','affixes','enhance','durability','maxDurability']);
const SESSION_KEYS = new Set(['offlineEfficiency','supplyBlockedReason','offlineActions']);
const SESSION_ACTION_KEYS = new Set(['combat','recovery','rest']);
const LOG_KEYS = new Set(['id','time','text','kind','t']);
const REPORT_KEYS = new Set(['seconds','cycles','actions','supplySpent','efficiency','safeRecovery','fallbackReason','supplyBlockedReason','summary','reason','gains']);
const REPORT_ACTIONS = new Set(['combat','recovery','rest']);
const REPORT_ITEM_MAPS = new Set(['items','carriedItems','depotItems','uncollectedItems']);

// Exact paths the original loader intentionally normalizes. Nothing else is
// exempt: unknown fields are gaps even when their value is null/false/0/empty.
const NORMALIZED = {
  'rpg.savedAt': 'savedAt',
  'rpg.offline': 'offline',
  'rpg.version': 'version',
  'rpg.maxHp': 'derived',
  'rpg.maxEnergy': 'derived',
  'rpg.xpNext': 'derived',
  'rpg.loot.capacity': 'derived',
  'rpg.activity.duration': 'derived',
  'rpg.story.legacyAccess': 'derived',
  'rpg.journal.firstDungeon': 'derived',
  'rpg.schedule.current.started': 'runtime',
  'rpg.schedule.offlineMoved': 'runtime',
  'rpg.carry.noticeAt': 'runtime',
  'rpg.supply.blockedReason': 'text',
  'rpg.schedule.reason': 'text',
};

function knownKind(path) {
  if (path === 'rpg.session') return 'session';
  if (path === 'rpg.lastOfflineReport') return 'report';
  if (NORMALIZED[path]) return NORMALIZED[path];
  if (path.startsWith('rpg.skills.')) {
    const parts = path.split('.');
    if (parts.length === 4 && parts[3] === 'xpNext' && SKILL_IDS.has(parts[2])) return 'derived';
  }
  return '';
}

// The candidate has no live bridge, so the guard mirrors the bridge's campus
// capability limit: unmapped campus stops pause, field steps never enter or
// leave a scene during offline preparation.
function campusScheduleGuard(target) {
  if (!target) return '';
  if (target.zone !== 'campus') return '离线准备不会进入或撤离野外场景，该步骤保持暂停。';
  if (target.container) return STORAGE_POINTS[target.container] ? '' : '排程容器尚未映射到校园仓储，该步骤保持暂停。';
  return SERVICE_POINTS[target.room] ? '' : '校园地点尚未映射，该步骤保持暂停。';
}

function auditRestore(save, state) {
  const gaps = [];
  const warnings = [];
  const gap = (code, message, path) => gaps.push({code, message, path});
  const warn = (code, message, path) => warnings.push({code, message, path});

  function auditLogs(raw, current) {
    if (raw === undefined || raw === null) return;
    if (!Array.isArray(raw)) { gap('structure-changed', '日志字段不是数组，载入时被忽略。', 'rpg.logs'); return; }
    if (!Array.isArray(current)) { gap('structure-changed', '载入后的日志不是数组。', 'rpg.logs'); return; }
    if (!raw.length) return;
    if (raw.length > 100) gap('logs-truncated', '日志超过 100 条，原引擎只保留最近 100 条。', 'rpg.logs');
    const kept = raw.slice(Math.max(0, raw.length - 100));
    if (current.length !== kept.length) gap('logs-dropped', '部分日志在载入时被丢弃。', 'rpg.logs');
    for (let index = 0; index < Math.min(kept.length, current.length); index++) {
      const from = kept[index], to = current[index];
      const at = 'rpg.logs[' + index + ']';
      if (!isObject(from) || typeof from.text !== 'string') { gap('log-invalid', '无效日志条目在载入时被丢弃。', at); continue; }
      for (const key of Object.keys(from)) if (!LOG_KEYS.has(key)) gap('log-unknown-field', '日志扩展字段在载入时被丢弃。', at + '.' + key);
      if (from.text !== to.text) {
        if (from.text.length > 300) gap('log-text-truncated', '日志文本超过 300 字，载入时被截断。', at + '.text');
        else gap('log-changed', '日志文本在载入时被改写。', at + '.text');
      }
      if (has(from,'t') && from.t !== to.t) gap('log-stamp-dropped', '日志班次时刻无法原样保存。', at + '.t');
      if (from.time !== undefined && from.time !== to.time) warn('log-time-normalized', '日志时间在载入时按原数值规则规范化。', at + '.time');
      if (from.kind !== undefined && from.kind !== to.kind) warn('log-kind-normalized', '日志类型在载入时按原枚举规则规范化。', at + '.kind');
      if (from.id !== undefined && from.id !== to.id) warn('log-id-renumbered', '日志 ID 由原引擎重新编号，其余字段按路径保留。', at + '.id');
    }
  }

  function compareSessionActions(raw, normalized) {
    if (raw === undefined) return;
    if (!isObject(raw)) { gap('structure-changed', '临时离线动作计数结构无效，载入时被重置。', 'rpg.session.offlineActions'); return; }
    for (const key of Object.keys(raw)) {
      const at = 'rpg.session.offlineActions.' + key;
      if (!SESSION_ACTION_KEYS.has(key)) { gap('field-dropped', '未知临时离线动作计数在载入时被丢弃。', at); continue; }
      if (!Number.isInteger(raw[key]) || raw[key] < 0) { gap('session-actions-invalid', '临时离线动作计数不是非负整数，载入时被重置。', at); continue; }
      if (isObject(normalized) && has(normalized, key) && raw[key] !== normalized[key]) warn('session-temporary', '临时离线动作计数属于运行期数据，载入时重置。', at);
    }
    warn('session-temporary', '离线会话动作计数属于运行期数据，载入时重置。', 'rpg.session.offlineActions');
  }

  function compareSession(raw, normalized) {
    if (raw === null || raw === undefined) return;
    if (!isObject(raw) || !isObject(normalized)) { gap('structure-changed', '临时会话字段结构在载入时被替换。', 'rpg.session'); return; }
    for (const key of Object.keys(raw)) {
      const at = 'rpg.session.' + key;
      if (!SESSION_KEYS.has(key)) { gap('field-dropped', '未知临时会话字段在载入时被丢弃。', at); continue; }
      if (key === 'offlineActions') { compareSessionActions(raw[key], normalized[key]); continue; }
      if (!has(normalized, key)) { gap('field-dropped', '临时会话字段在载入时被丢弃。', at); continue; }
      if (raw[key] !== normalized[key]) warn('session-temporary', '临时会话字段属于运行期数据，载入时重置。', at);
    }
  }

  function compareReportGains(raw, normalized) {
    if (raw === null || raw === undefined) return;
    if (!isObject(raw) || !isObject(normalized)) { gap('structure-changed', '历史离线收益结构在载入时被替换。', 'rpg.lastOfflineReport.gains'); return; }
    for (const key of Object.keys(raw)) {
      const at = 'rpg.lastOfflineReport.gains.' + key;
      const value = raw[key];
      if (REPORT_ITEM_MAPS.has(key)) {
        if (!isObject(value)) { gap('report-gains-invalid', '历史离线报告的物品增量结构无效，载入时被丢弃。', at); continue; }
        const current = isObject(normalized[key]) ? normalized[key] : {};
        for (const id of Object.keys(value)) {
          if (!has(current, id)) { gap('report-unknown-item', '历史离线报告包含未知物品 ' + show(id) + '，载入时无法保留。', at + '.' + id); continue; }
          if (value[id] !== current[id]) warn('offline-report-normalized', '历史离线报告增量在载入时按原规则规范化。', at + '.' + id);
        }
        continue;
      }
      if (key === 'residents') {
        if (!Array.isArray(value)) { gap('report-gains-invalid', '历史离线报告的居民增量不是数组。', at); continue; }
        const current = Array.isArray(normalized.residents) ? normalized.residents : [];
        for (const id of value) if (!current.includes(id)) gap('report-unknown-resident', '历史离线报告包含未知居民组 ' + show(id) + '。', at);
        continue;
      }
      if (key === 'research') {
        if (!isObject(value)) { gap('report-gains-invalid', '历史离线报告的研究增量结构无效。', at); continue; }
        const current = isObject(normalized.research) ? normalized.research : {};
        for (const id of Object.keys(value)) {
          if (!has(current, id)) { gap('report-unknown-research', '历史离线报告包含未知研究增量 ' + show(id) + '。', at + '.' + id); continue; }
          if (value[id] !== current[id]) warn('offline-report-normalized', '历史离线报告研究增量在载入时按原规则规范化。', at + '.' + id);
        }
        continue;
      }
      if (!Number.isFinite(value)) { gap('report-unknown-gains', '历史离线报告包含无法保留的增量字段 ' + key + '。', at); continue; }
      if (!has(normalized, key)) { gap('field-dropped', '历史离线报告增量字段未被原载入器保留。', at); continue; }
      if (value !== normalized[key]) warn('offline-report-normalized', '历史离线报告增量在载入时按原规则规范化。', at);
    }
  }

  function compareReport(raw, normalized) {
    if (raw === null || raw === undefined) return;
    if (!isObject(raw) || !isObject(normalized)) { gap('structure-changed', '历史离线报告结构在载入时被替换。', 'rpg.lastOfflineReport'); return; }
    for (const key of Object.keys(raw)) {
      const at = 'rpg.lastOfflineReport.' + key;
      if (!REPORT_KEYS.has(key)) { gap('report-unknown-field', '历史离线报告包含未知字段 ' + key + '，载入时无法保留。', at); continue; }
      if (!has(normalized, key)) { gap('field-dropped', '历史离线报告字段在载入时被丢弃。', at); continue; }
      if (key === 'gains') { compareReportGains(raw.gains, normalized.gains); continue; }
      if (key === 'actions') {
        if (!isObject(raw.actions) || !isObject(normalized.actions)) { gap('report-gains-invalid', '历史离线报告动作结构无效。', at); continue; }
        for (const action of Object.keys(raw.actions)) {
          if (!REPORT_ACTIONS.has(action)) { gap('report-unknown-field', '历史离线报告包含未知动作 ' + action + '。', at + '.' + action); continue; }
          if (!has(normalized.actions, action)) { gap('field-dropped', '历史离线报告动作在载入时被丢弃。', at + '.' + action); continue; }
          if (raw.actions[action] !== normalized.actions[action]) warn('offline-report-normalized', '历史离线报告动作在载入时按原规则规范化。', at + '.' + action);
        }
        continue;
      }
      if (raw[key] !== normalized[key]) warn('offline-report-normalized', '历史离线报告字段在载入时按原规则规范化。', at);
    }
  }

  function compareKnown(raw, normalized, path, kind) {
    if (kind === 'session') { compareSession(raw, normalized); return; }
    if (kind === 'report') { compareReport(raw, normalized); return; }
    if (raw === undefined) return;
    if (normalized === undefined) { gap('field-dropped', '已知规范化字段在载入时被丢弃。', path); return; }
    if (raw === normalized) return;
    const detail = '：' + show(raw) + ' → ' + show(normalized);
    if (kind === 'version') warn('version-migrated', '角色档版本在载入时按原 v1→v2 迁移' + detail, path);
    else if (kind === 'savedAt') warn('saved-at-refreshed', 'savedAt 在准备/导出时刷新' + detail, path);
    else if (kind === 'offline') warn('offline-cleared', '离线报告字段在导出时清空' + detail, path);
    else if (kind === 'runtime') warn('runtime-field-reset', '运行期标记在载入时按原规则重置' + detail, path);
    else if (kind === 'text') warn('text-limit-normalized', '提示文本在载入时按原长度限制规范化' + detail, path);
    else warn('derived-normalized', '派生字段在载入时按原规则重算' + detail, path);
  }

  function compareArray(raw, normalized, path) {
    if (!Array.isArray(normalized)) { gap('structure-changed', '数组在载入时被替换。', path); return; }
    if (raw.every(value => value === null || ['number','string','boolean'].includes(typeof value))) {
      for (const value of raw) if (!normalized.some(item => item === value)) gap('array-item-dropped', '数组项在载入时丢失：' + show(value), path);
      return;
    }
    if (raw.every(item => isObject(item) && (typeof item.uid === 'string' || typeof item.id === 'string'))) {
      const seen = new Set();
      const deduped = /(?:^|\.)(gearBag|gear|affixes|containers)$/.test(path);
      for (const item of raw) {
        const key = item.uid || item.id;
        if (deduped && seen.has(key)) { gap('array-item-duplicate', '重复条目 ' + show(key) + ' 在载入时被合并或丢弃。', path); continue; }
        seen.add(key);
        const match = normalized.find(candidate => isObject(candidate) && (candidate.uid || candidate.id) === key);
        if (!match) { gap('array-item-dropped', '条目 ' + show(key) + ' 在载入时丢失。', path); continue; }
        compare(item, match, path + '[' + key + ']');
      }
      return;
    }
    if (normalized.length < raw.length) gap('array-truncated', '数组在载入时被截断。', path);
    for (let index = 0; index < Math.min(raw.length, normalized.length); index++) compare(raw[index], normalized[index], path + '[' + index + ']');
  }

  function compareObject(raw, normalized, path) {
    if (!isObject(normalized)) { gap('structure-changed', '对象在载入时被替换。', path); return; }
    for (const key of Object.keys(raw)) {
      const child = path + '.' + key;
      const kind = knownKind(child);
      if (kind) { compareKnown(raw[key], normalized[key], child, kind); continue; }
      if (!has(normalized, key)) { gap('field-dropped', '字段在载入时被丢弃。', child); continue; }
      compare(raw[key], normalized[key], child);
    }
  }

  function compare(raw, normalized, path) {
    if (raw === undefined) return;
    const kind = knownKind(path);
    if (kind) { compareKnown(raw, normalized, path, kind); return; }
    if (raw === null || normalized === null || normalized === undefined) {
      if (raw !== normalized) gap('value-normalized', '字段在载入时被改写：' + show(raw) + ' → ' + show(normalized), path);
      return;
    }
    const type = typeof raw;
    if (type === 'number' || type === 'string' || type === 'boolean') {
      if (normalized !== raw) gap('value-normalized', '字段在载入时被改写：' + show(raw) + ' → ' + show(normalized), path);
      return;
    }
    if (Array.isArray(raw)) { compareArray(raw, normalized, path); return; }
    if (isObject(raw)) compareObject(raw, normalized, path);
  }

  for (const key of Object.keys(save)) {
    if (key === 'logs') { auditLogs(save.logs, state.logs); continue; }
    compare(save[key], state[key], 'rpg.' + key);
  }
  return {gaps, warnings};
}

function gearUnknown(worldGear, path, gaps) {
  for (const key of Object.keys(worldGear)) if (!GEAR_KEYS.has(key)) gaps.push({code:'gear-unknown-field', message:'世界装备实例包含未知字段 ' + key + '，载入后会按角色账本重写。', path:path + '.' + key});
  for (const affix of Array.isArray(worldGear.affixes) ? worldGear.affixes : []) {
    if (!isObject(affix)) continue;
    for (const key of Object.keys(affix)) if (!['id','value'].includes(key)) gaps.push({code:'gear-unknown-field', message:'世界装备词条包含未知字段 ' + key + '，载入后会按角色账本重写。', path:path + '.affixes'});
  }
}

function gearContent(worldGear, roleGear, path, gaps) {
  gearUnknown(worldGear, path, gaps);
  for (const field of ['baseId','quality','enhance','maxDurability']) {
    if (worldGear[field] !== roleGear[field]) gaps.push({code:'gear-mirror-content', message:'装备实例 ' + worldGear.uid + ' 的 ' + field + ' 与世界行不一致，载入后会按角色账本重写。', path:path + '.' + field});
  }
  const left = Array.isArray(worldGear.affixes) ? worldGear.affixes : [];
  const right = Array.isArray(roleGear.affixes) ? roleGear.affixes : [];
  let affixDiff = left.length !== right.length;
  for (let index = 0; !affixDiff && index < left.length; index++) affixDiff = left[index]?.id !== right[index]?.id || left[index]?.value !== right[index]?.value;
  if (affixDiff) gaps.push({code:'gear-mirror-content', message:'装备实例 ' + worldGear.uid + ' 的词条与世界行不一致，载入后会按角色账本重写。', path:path + '.affixes'});
}

function effectiveContainers(rpg) {
  const list = Array.isArray(rpg.storage?.containers) ? rpg.storage.containers.slice() : [];
  for (const seed of STORAGE_SEEDS) if (!list.some(container => container && container.id === seed.id)) list.push({...seed,items:{},gear:[],searched:seed.searched === true,marked:false});
  return list;
}

function mountGearCheck(entry, path, gaps) {
  const start = gaps.length;
  gearUnknown(entry.gear, path + '.coreGear', gaps);
  const checked = validateGear({...entry.gear,durability:entry.row.dur}, ITEMS);
  if (!checked) { gaps.push({code:'gear-mount-unsupported', message:'装备实例 ' + entry.gear.uid + ' 无法按原仓储账本无损保留。', path:path + '.coreGear'}); return false; }
  for (const field of ['baseId','quality','enhance','maxDurability']) if (entry.gear[field] !== checked[field]) gaps.push({code:'gear-mount-unsupported', message:'装备实例 ' + entry.gear.uid + ' 的 ' + field + ' 无法按原仓储账本无损保留。', path:path + '.coreGear.' + field});
  const left = Array.isArray(entry.gear.affixes) ? entry.gear.affixes : [];
  const right = Array.isArray(checked.affixes) ? checked.affixes : [];
  let affixDiff = left.length !== right.length;
  for (let index = 0; !affixDiff && index < left.length; index++) affixDiff = left[index]?.id !== right[index]?.id || left[index]?.value !== right[index]?.value;
  if (affixDiff) gaps.push({code:'gear-mount-unsupported', message:'装备实例 ' + entry.gear.uid + ' 的词条无法按原仓储账本无损保留。', path:path + '.coreGear.affixes'});
  if (entry.row.dur !== checked.durability) gaps.push({code:'gear-mount-unsupported', message:'装备实例 ' + entry.gear.uid + ' 的显示耐久无法按原仓储账本无损保留。', path:path + '.dur'});
  return gaps.length === start;
}

// World rows are a mirror of the character ledger, not a second copy. Compare
// them with the same collect/refresh semantics the bridge uses: equal data is
// not a duplicate UID, but a mismatch in quantity, ownership or instance fields
// would be overwritten on the next refresh.
function mirrorGaps(world) {
  const gaps = [];
  const rpg = world.rpg;
  const bagCounts = {};
  const bagGear = new Map();
  for (let index = 0; index < world.bag.length; index++) {
    const row = world.bag[index], at = 'state.bag[' + index + ']';
    if (row.coreGear) {
      if (row.qty !== 1) gaps.push({code:'gear-quantity', message:'装备实例 ' + row.coreGear.uid + ' 的物品行数量为 ' + row.qty + '，载入后会按单件重写。', path:at});
      if (!ITEMS[row.type] || !ITEMS[row.coreGear.baseId]) gaps.push({code:'world-unknown-item', message:'世界背包装备实例 ' + row.coreGear.uid + ' 的基础类型不在物品表中，无法迁入角色账本。', path:at + '.type'});
      else if (row.type !== row.coreGear.baseId) gaps.push({code:'gear-type-mismatch', message:'装备实例 ' + row.coreGear.uid + ' 的物品类型与世界装备基础类型不一致，载入后会按装备重写。', path:at + '.type'});
      bagGear.set(row.coreGear.uid, {gear:row.coreGear, path:at, row});
      continue;
    }
    if (!ITEMS[row.type]) { gaps.push({code:'world-unknown-item', message:'世界背包包含未知物品类型 ' + show(row.type) + '，不会进入角色账本。', path:at + '.type'}); continue; }
    bagCounts[row.type] = (bagCounts[row.type] || 0) + row.qty;
  }
  const inventory = isObject(rpg.inventory) ? rpg.inventory : {};
  for (const id of new Set([...Object.keys(bagCounts), ...Object.keys(inventory).filter(item => ITEMS[item])])) {
    if (!ITEMS[id]) continue;
    const left = bagCounts[id] || 0, right = Number.isFinite(inventory[id]) ? inventory[id] : 0;
    if (left !== right) gaps.push({code:'mirror-quantity', message:'世界背包与角色账本的 ' + id + ' 数量不一致（' + left + ' / ' + right + '）；载入后物品行会按角色账本重建。', path:'state.bag'});
  }
  const roleGear = new Map((Array.isArray(rpg.gearBag) ? rpg.gearBag : []).map(gear => [gear.uid, gear]));
  for (const [uid, entry] of bagGear) {
    if (!roleGear.has(uid)) { gaps.push({code:'gear-world-only', message:'世界背包装备实例 ' + uid + ' 不在角色装备账本中，载入后该行会被移除。', path:entry.path + '.coreGear'}); continue; }
    const role = roleGear.get(uid);
    gearContent(entry.gear, role, entry.path + '.coreGear', gaps);
    if (entry.row.dur !== (Number.isFinite(role.durability) ? Math.max(0, Math.min(100, role.durability)) : 100)) gaps.push({code:'gear-row-durability', message:'世界背包装备实例 ' + uid + ' 的显示耐久与角色耐久不一致，载入后会按角色账本重写。', path:entry.path + '.dur'});
    const equipped = !!(rpg.equippedGear && (rpg.equippedGear.weapon === uid || rpg.equippedGear.armor === uid));
    if ((entry.row.equipped === true) !== equipped) gaps.push({code:'gear-equipped-mismatch', message:'世界背包装备实例 ' + uid + ' 的装备标记与角色 equippedGear 不一致，载入后会按角色账本重写。', path:entry.path + '.equipped'});
  }
  for (const uid of roleGear.keys()) if (!bagGear.has(uid)) gaps.push({code:'gear-role-only', message:'角色装备账本中的实例 ' + uid + ' 不在世界背包行中，载入后会新增物品行。', path:'state.rpg.gearBag'});

  const containers = effectiveContainers(rpg);
  const storage = new Map(containers.map(container => [container.id, container]));
  const seenGear = new Set([...((Array.isArray(rpg.gearBag) ? rpg.gearBag : []).map(gear => gear.uid)), ...containers.flatMap(container => Array.isArray(container.gear) ? container.gear : []).map(gear => gear.uid)]);
  const resolved = new Map();
  for (let index = 0; index < world.containers.length; index++) {
    const view = world.containers[index];
    if (!view) continue;
    const counts = {}, viewGear = new Map();
    for (let rowIndex = 0; rowIndex < (Array.isArray(view.items) ? view.items.length : 0); rowIndex++) {
      const row = view.items[rowIndex], at = 'state.containers[' + index + '].items[' + rowIndex + ']';
      if (row.coreGear) {
        if (row.qty !== 1) gaps.push({code:'gear-quantity', message:'容器「' + (view.name || view.id) + '」的装备实例 ' + row.coreGear.uid + ' 物品行数量为 ' + row.qty + '，载入后会按单件重写。', path:at});
        if (!ITEMS[row.type] || !ITEMS[row.coreGear.baseId]) gaps.push({code:'world-unknown-item', message:'容器「' + (view.name || view.id) + '」的装备实例 ' + row.coreGear.uid + ' 基础类型不在物品表中。', path:at + '.type'});
        else if (row.type !== row.coreGear.baseId) gaps.push({code:'gear-type-mismatch', message:'容器「' + (view.name || view.id) + '」的装备实例 ' + row.coreGear.uid + ' 物品类型与基础类型不一致，载入后会按装备重写。', path:at + '.type'});
        if (row.equipped === true) gaps.push({code:'gear-equipped-mismatch', message:'容器「' + (view.name || view.id) + '」的装备实例 ' + row.coreGear.uid + ' 不应带有已装备标记，载入后会按未装备重写。', path:at + '.equipped'});
        viewGear.set(row.coreGear.uid, {gear:row.coreGear, path:at, row});
        continue;
      }
      if (!ITEMS[row.type]) { gaps.push({code:'world-unknown-item', message:'容器「' + (view.name || view.id) + '」包含未知物品类型 ' + show(row.type) + '，不会进入角色账本。', path:at + '.type'}); continue; }
      counts[row.type] = (counts[row.type] || 0) + row.qty;
    }
    const id = view.coreId || (view.id === 'rpg-depot' ? 'campus-depot' : 'ember-' + view.id);
    const first = resolved.get(id);
    if (first !== undefined) {
      gaps.push({code:'container-mapping-duplicate', message:'容器「' + (view.name || view.id) + '」与 state.containers[' + first + '] 解析到同一核心标识 ' + id + '，载入时无法安全挂载。', path:'state.containers[' + index + ']'});
      continue;
    }
    resolved.set(id, index);
    const native = storage.get(id);
    if (!native) {
      const reasons = [];
      if (!id.startsWith('ember-') || id.length > 90) reasons.push('核心标识不是可新建的 ember- 容器');
      if (!Number.isFinite(view.capacity) || view.capacity < 1 || view.capacity > 10000) reasons.push('容量不是 1..10000 的有限值');
      if (containers.length >= 512) reasons.push('角色仓储容器已达 512 上限');
      const zone = view.zone || 'campus';
      if (!['campus','outskirts','reactor'].includes(zone)) reasons.push('区域无效');
      else if (zone !== 'campus' && (!Number.isFinite(view.x) || !Number.isFinite(view.z) || Math.abs(view.x) > 200 || Math.abs(view.z) > 200)) reasons.push('野外坐标超出原账本范围');
      if (typeof view.name === 'string' && view.name.length > 60) reasons.push('容器名称超过 60 字，下一次恢复会截断');
      if (viewGear.size > 100) reasons.push('装备实例超过 100 件，下一次恢复会截断');
      if (view.locked === true) reasons.push('已提供的 locked=true 会被新账本置为 false');
      if (view.marked === true) reasons.push('已提供的 marked=true 会被新账本置为 false');
      if (view.relocated) reasons.push('已提供的 relocated 标记会追加迁入名称前缀');
      if (reasons.length) {
        gaps.push({code:'container-mount-unsupported', message:'本候选准备尚未支持该容器的自动挂载：' + reasons.join('；') + '。原候选保留，未重建或裁剪。', path:'state.containers[' + index + ']'});
        continue;
      }
      const start = gaps.length;
      for (const [type,total] of Object.entries(counts)) if (total > 1e6) gaps.push({code:'container-mount-unsupported', message:'容器「' + (view.name || view.id) + '」的 ' + type + ' 合计数量 ' + total + ' 超过原账本单类上限，无法无损装载。', path:'state.containers[' + index + '].items'});
      const newGear = [];
      for (const [uid, entry] of viewGear) {
        if (seenGear.has(uid)) { gaps.push({code:'gear-owner-duplicate', message:'容器「' + (view.name || view.id) + '」的装备实例 ' + uid + ' 已属于背包或其他容器，无法安全新建。', path:entry.path + '.coreGear'}); continue; }
        if (mountGearCheck(entry, entry.path, gaps)) newGear.push(uid);
      }
      if (gaps.length > start) continue;
      for (const uid of newGear) seenGear.add(uid);
      containers.push({id, zone, items:counts, gear:[]});
      continue;
    }
    if (view.zone && native.zone && view.zone !== native.zone) {
      gaps.push({code:'container-zone', message:'容器「' + (view.name || view.id) + '」的区域（' + view.zone + '）与角色仓储账本（' + native.zone + '）不一致，载入时无法安全挂载。', path:'state.containers[' + index + '].zone'});
      continue;
    }
    const nativeItems = isObject(native.items) ? native.items : {};
    for (const id of new Set([...Object.keys(counts), ...Object.keys(nativeItems).filter(item => ITEMS[item])])) {
      if (!ITEMS[id]) continue;
      const left = counts[id] || 0, right = Number.isFinite(nativeItems[id]) ? nativeItems[id] : 0;
      if (left !== right) gaps.push({code:'mirror-quantity', message:'容器「' + (view.name || view.id) + '」与角色仓储账本的 ' + id + ' 数量不一致（' + left + ' / ' + right + '）；载入后容器行会按账本重建。', path:'state.containers[' + index + '].items'});
    }
    const nativeGear = new Map((Array.isArray(native.gear) ? native.gear : []).map(gear => [gear.uid, gear]));
    for (const [uid, entry] of viewGear) {
      if (!nativeGear.has(uid)) { gaps.push({code:'gear-world-only', message:'容器「' + (view.name || view.id) + '」的装备实例 ' + uid + ' 不在角色仓储账本中，载入后该行会丢失。', path:entry.path + '.coreGear'}); continue; }
      const role = nativeGear.get(uid);
      gearContent(entry.gear, role, entry.path + '.coreGear', gaps);
      if (entry.row.dur !== (Number.isFinite(role.durability) ? Math.max(0, Math.min(100, role.durability)) : 100)) gaps.push({code:'gear-row-durability', message:'容器「' + (view.name || view.id) + '」的装备实例 ' + uid + ' 显示耐久与角色耐久不一致，载入后会按角色账本重写。', path:entry.path + '.dur'});
    }
    for (const uid of nativeGear.keys()) if (!viewGear.has(uid)) gaps.push({code:'gear-role-only', message:'角色仓储账本中的装备实例 ' + uid + ' 不在容器「' + (view.name || view.id) + '」的物品行中，载入后会新增该行。', path:'state.containers[' + index + '].items'});
  }
  return gaps;
}

function preparedFailure(message, gaps, warnings = []) {
  return {ok: false, message, gaps, warnings};
}

export function prepareCampusRestore(parsed, {now = Date.now()} = {}) {
  if (!Number.isFinite(now) || now < 0) return preparedFailure('准备时间无效，未构造候选角色。', [{code:'invalid-now',message:'now 必须是有限的非负时间戳。',path:'$'}]);
  if (!parsed || parsed.ok !== true) {
    const error = parsed && parsed.error ? parsed.error : null;
    return preparedFailure(error && error.message ? error.message : '候选预览未成功解析，无法准备恢复。',
      error ? [{code:error.code || 'candidate-not-parsed',message:error.message,path:error.path || '$'}] : [{code:'candidate-not-parsed',message:'候选预览未成功解析。',path:'$'}]);
  }
  const candidate = parsed.candidate;
  if (!isObject(candidate) || !isObject(candidate.envelope) || !isObject(candidate.state)) {
    return preparedFailure('候选缺少完整的 envelope 或 state，未构造角色。', [{code:'candidate-missing',message:'候选 envelope/state 不完整。',path:'$'}]);
  }
  if (!parsed.ready) {
    const gaps = Array.isArray(parsed.gaps) && parsed.gaps.length
      ? parsed.gaps.map(item => ({code:item.code || 'not-ready',message:item.message || '候选未就绪。',path:item.path || '$'}))
      : [{code:'not-ready',message:'候选结构预检未就绪。',path:'$'}];
    return preparedFailure('候选结构预检未就绪，未构造候选角色。', gaps, Array.isArray(parsed.warnings) ? parsed.warnings : []);
  }

  const envelope = clone(candidate.envelope);
  const world = clone(candidate.state);
  const gaps = [];
  const active = (value, message, path) => { if (value !== undefined && value !== null) gaps.push({code:'active-scene', message, path}); };
  if (world.version !== 3) gaps.push({code:'unsupported-world', message:'校园存档版本不是 v3。', path:'state.version'});
  if (!isObject(world.rpg)) gaps.push({code:'missing-rpg', message:'候选缺少角色档。', path:'state.rpg'});
  active(world.activeField, '候选包含活动野外场景，本片只准备普通校园会话。', 'state.activeField');
  active(world.activeDungeon, '候选包含副本场景，本片只准备普通校园会话。', 'state.activeDungeon');
  active(world.dungeonRun, '候选包含副本入场标记，本片只准备普通校园会话。', 'state.dungeonRun');
  active(world.dungeon, '候选包含副本记录，本片只准备普通校园会话。', 'state.dungeon');
  active(world.fieldStory, '候选包含现场调查上下文，本片只准备普通校园会话。', 'state.fieldStory');
  if (isObject(world.rpg)) {
    active(world.rpg.pendingDungeon, '候选角色仍有待结算副本，本片不准备或清除副本凭证。', 'state.rpg.pendingDungeon');
    if (world.rpg.zoneId !== undefined && world.rpg.zoneId !== 'campus') gaps.push({code:'non-campus-role', message:'角色档区域不是校园（' + show(world.rpg.zoneId) + '）。', path:'state.rpg.zoneId'});
    if (world.rpg.fieldAuto === true) gaps.push({code:'non-campus-role', message:'角色档仍标记野外自动状态。', path:'state.rpg.fieldAuto'});
    if (world.rpg.activity?.id === 'patrol') gaps.push({code:'non-campus-activity', message:'角色档仍有野外巡逻活动；本片不准备，避免离线伪造野外收益。', path:'state.rpg.activity'});
  }
  if (gaps.length) return preparedFailure('候选包含活动场景或未处理副本，未构造候选角色。', gaps, Array.isArray(parsed.warnings) ? parsed.warnings : []);
  const mirror = mirrorGaps(world);
  if (mirror.length) return preparedFailure('世界物品行与角色账本不一致，载入后会按账本重建并丢数据，未构造候选角色。', mirror, Array.isArray(parsed.warnings) ? parsed.warnings : []);

  let audit = {gaps: [], warnings: []};
  let beforeSchedule = null;
  let game;
  try {
    game = new MudGame({
      save: clone(world.rpg),
      logbook: campusLogbook(world),
      now,
      scheduleGuard: campusScheduleGuard,
      onBeforeOffline: ({save, state}) => {
        // Read-only snapshot of the schedule after the loader's own restore and
        // before offline rewards, so a later running→paused change is attributable
        // to this preparation instead of to the saved file.
        beforeSchedule = state.schedule && typeof state.schedule === 'object'
          ? {status: state.schedule.status, completed: state.schedule.completed}
          : null;
        audit = auditRestore(save, state);
        if (audit.gaps.length) {
          const error = new Error(audit.gaps[0].message);
          error.restoreGaps = audit.gaps;
          throw error;
        }
      },
    });
  } catch (error) {
    if (audit.gaps.length) return preparedFailure('候选角色会在载入时丢失数据，未执行离线或采用。', audit.gaps, audit.warnings);
    return preparedFailure('候选角色载入失败，未执行离线或采用：' + (error && error.message ? error.message : String(error)),
      [{code:'engine-load-failed', message:'原引擎无法载入候选角色：' + (error && error.message ? error.message : String(error)), path:'rpg'}], audit.warnings);
  }

  const offlineReport = game.state.offline ? clone(game.state.offline) : null;
  const restored = clone(world);
  restored.rpg = game.exportSave(now);
  const level = game.state.level, inventoryKinds = Object.keys(game.state.inventory).length, gearCount = game.state.gearBag.length;
  const lines = [
    '校园角色 Lv.' + level + ' · 物品 ' + inventoryKinds + ' 类 · 装备实例 ' + gearCount + ' 件。',
    '离线政策：沿用原角色导入规则，按存档时间补算最多 8 小时；确认写入时刷新 savedAt，不二次补算。',
    offlineReport
      ? '本次离线 ' + Math.floor(offlineReport.seconds) + ' 秒：' + (offlineReport.summary || '无收益摘要') + '。'
      : '本次没有可结算的离线间隔，未追加离线收益。',
    '确认后将先写新备份键，再替换校园主档；旧角色与独立 RUN/RESULT 不写不清。',
  ];
  if (offlineReport) {
    // Only this run's report is shown; a null report never borrows the historical
    // lastOfflineReport, so missing intervals cannot look like zero-yield runs.
    const actions = isObject(offlineReport.actions) ? offlineReport.actions : null;
    const recovery = actions && Number.isInteger(actions.recovery) ? actions.recovery : null;
    const rest = actions && Number.isInteger(actions.rest) ? actions.rest : null;
    const parts = [
      '本次补给支出 ' + (Number.isFinite(offlineReport.supplySpent) ? offlineReport.supplySpent + ' 配给点' : '记录缺失'),
      recovery === null ? '本次安全回收轮数记录缺失' : '本次安全回收 ' + recovery + ' 轮',
      rest === null ? '本次体力休息轮数记录缺失' : '本次体力休息 ' + rest + ' 轮',
    ];
    if (offlineReport.safeRecovery === true) parts.push('当前仍处于安全回收保护');
    else if (offlineReport.safeRecovery === false) parts.push('当前已不在安全回收保护');
    else parts.push('当前安全回收状态记录缺失');
    if (Number.isFinite(offlineReport.efficiency)) parts.push('本次离线折算 ' + Math.round(offlineReport.efficiency * 100) + '%');
    lines.push('本次离线明细：' + parts.join(' · ') + '。本次回收轮数是本段离线内的动作计数，保护状态是当前值。');
    if (typeof offlineReport.fallbackReason === 'string' && offlineReport.fallbackReason.trim()) lines.push('安全回收原因：' + offlineReport.fallbackReason.trim());
    if (typeof offlineReport.supplyBlockedReason === 'string' && offlineReport.supplyBlockedReason.trim()) lines.push('本次补给阻断：' + offlineReport.supplyBlockedReason.trim());
  }
  const normalizedWarnings = audit.warnings.length;
  const afterSchedule = game.state.schedule;
  if (beforeSchedule && beforeSchedule.status === 'running' && afterSchedule && afterSchedule.status === 'paused') {
    const reason = typeof afterSchedule.reason === 'string' && afterSchedule.reason.trim() ? afterSchedule.reason.trim() : '原排程未给出原因文本';
    lines.push('准备期间排程已暂停：' + reason + '（准备前 running，准备后 ' + afterSchedule.status + '）；这是原排程在载入/离线准备中的原生原因，不是候选新增的行动。');
    audit.warnings.push({code:'schedule-paused-during-prepare', message:'准备期间排程由 running 变为 ' + afterSchedule.status + '：' + reason, path:'rpg.schedule.reason'});
  }
  if (normalizedWarnings) lines.push('已知规范化：' + normalizedWarnings + ' 项（见 warnings）。');
  return {
    ok: true,
    state: restored,
    sourceEnvelope: envelope,
    summary: {lines, offlineReport},
    policy: 'legacy-import',
    preparedAt: now,
    warnings: audit.warnings,
  };
}
