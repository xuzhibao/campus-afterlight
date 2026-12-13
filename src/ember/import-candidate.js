// Read-only candidate parser for campus session exports.
//
// Why this module is side-effect free:
// - The live load path builds MudGame, which applies offline settlement and
//   version migration. Import must be able to inspect a file without either.
// - Dungeon records are tied to RUN/RESULT keys and reward settlement; this
//   round only reports that they need a dedicated recovery path.
// - Nothing here reads or writes localStorage, so the real character save and
//   dungeon keys stay untouched even when parsing fails.
//
// The candidate keeps the parsed export as-is. Fields are validated, never
// rebuilt, trimmed or renamed, so unknown compatibility fields survive.
import {fitsNorthSlot} from './north-watch.js';
import {PORTABLE_FORMAT} from '../rpg-save.js';
import {westWatchLinked} from './tiled-west-watch.js';
import {eastReceipt} from './tiled-east-watch.js';
import {gridRestored} from './tiled-grid-service.js';
import {dormStudySearched} from './tiled-dorm-study.js';
import {aidCacheIssued} from './tiled-aid-cache.js';
import {fieldNoteRecorded} from './tiled-field-note.js';

export const CAMPUS_IMPORT_FORMAT = 'ember-campus-session';
// The byte cap is a conservative, caller-overridable resource limit for this
// module; it is not a measured export size or a product limit. The effective
// limits are returned with each successful result.
export const CAMPUS_IMPORT_LIMITS = Object.freeze({
  maxBytes: 16 * 1024 * 1024,
  maxDepth: 64,
  maxNodes: 500000,
  maxArrayLength: 200000,
  maxObjectKeys: 5000,
});

const ZONES = ['campus', 'outskirts', 'reactor'];
const FIELD_ZONES = ['outskirts', 'reactor'];
const STORY_STAGES = ['approach', 'reading', 'paused'];
const DUNGEON_TOKEN = /^echo-[a-z0-9-]{6,80}$/;
const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const WORLD_KEYS = new Set([
  'version', 'player', 'bag', 'containers', 'logs', 'options', 'layouts', 'rpg',
  'activeField', 'activeDungeon', 'dungeonRun', 'dungeon', 'fieldStory',
  'campusReturn', 'scheduleAdapterVersion', 'pausedRpgActivity', 'gridService', 'fieldNote', 'aidCache', 'dormStudy', 'westWatch', 'eastWatch', 'northWatch',
]);
const ENVELOPE_KEYS = new Set(['format', 'version', 'createdAt', 'state']);
const encoder = typeof TextEncoder === 'function' ? new TextEncoder() : null;

class ImportError extends Error {
  constructor(code, message, path) {
    super(message);
    this.name = 'ImportError';
    this.code = code;
    this.path = path;
  }
}

const fail = (code, message, path = '$') => {
  throw new ImportError(code, message, path);
};
const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const has = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
const show = value => {
  let text;
  try {
    text = typeof value === 'string' ? value : JSON.stringify(value);
  } catch {
    text = String(value);
  }
  if (text === undefined) text = String(value);
  return text.length > 60 ? text.slice(0, 57) + '...' : text;
};
const size = bytes => bytes >= 1048576 ? (bytes / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(bytes / 1024)) + ' KB';
const fmt = value => Number.isFinite(value) ? String(Math.round(value * 100) / 100) : '?';
const shortToken = token => token.length > 14 ? token.slice(0, 14) + '\u2026' : token;
const warn = (ctx, code, message, path) => ctx.warnings.push({code, message, path, blocking: false});
const gap = (ctx, code, message, path, blocking = true) => ctx.gaps.push({code, message, path, blocking});

function byteLength(text) {
  if (encoder) return encoder.encode(text).byteLength;
  let bytes = 0;
  for (const character of text) {
    const point = character.codePointAt(0);
    bytes += point < 0x80 ? 1 : point < 0x800 ? 2 : point < 0x10000 ? 3 : 4;
  }
  return bytes;
}

function num(value, path, label, {min = -Infinity, max = Infinity, integer = false, optional = false} = {}) {
  if (value === undefined && optional) return null;
  if (typeof value !== 'number' || !Number.isFinite(value)) fail('invalid_number', label + '必须是有限数值，实际为 ' + show(value) + '。', path);
  if (integer && !Number.isInteger(value)) fail('invalid_number', label + '必须是整数。', path);
  if (value < min || value > max) fail('invalid_number', label + '超出允许范围（' + min + '..' + max + '）。', path);
  return value;
}

function str(value, path, label, {max = 256, pattern = null, optional = false} = {}) {
  if (value === undefined && optional) return null;
  if (typeof value !== 'string') fail('invalid_text', label + '必须是字符串。', path);
  if (!value.length) fail('invalid_text', label + '不能为空。', path);
  if (value.length > max) fail('invalid_text', label + '长度超过 ' + max + ' 个字符。', path);
  if (pattern && !pattern.test(value)) fail('invalid_text', label + '格式不受支持：' + show(value), path);
  return value;
}

function bool(value, path, label) {
  if (value === undefined) return null;
  if (typeof value !== 'boolean') fail('invalid_flag', label + '必须是布尔值。', path);
  return value;
}

function obj(value, path, label, {optional = false} = {}) {
  if (value === undefined && optional) return null;
  if (!isObject(value)) fail('invalid_structure', label + '必须是对象。', path);
  return value;
}

function arr(value, path, label, {optional = false} = {}) {
  if (value === undefined && optional) return null;
  if (!Array.isArray(value)) fail('invalid_structure', label + '必须是数组。', path);
  return value;
}

// JSON.parse cannot create cycles, but a hostile or corrupt file can still be
// deep or huge. Walk iteratively so validation itself cannot blow the stack.
function scan(root, limits) {
  const stack = [[root, 0, '$']];
  let nodes = 0;
  while (stack.length) {
    const [value, depth, path] = stack.pop();
    nodes++;
    if (typeof value === 'number' && !Number.isFinite(value)) fail('invalid_number', '字段包含非有限数值（Infinity/-Infinity），可能由 JSON 指数溢出或数据损坏产生；已拒绝解析。', path);
    if (nodes > limits.maxNodes) fail('input_too_large', '存档对象节点数超过 ' + limits.maxNodes + '；原始文件未被修改，请从导出源重新生成。', path);
    if (!value || typeof value !== 'object') continue;
    if (depth > limits.maxDepth) fail('input_too_deep', '存档对象嵌套超过 ' + limits.maxDepth + ' 层，已拒绝解析。', path);
    if (Array.isArray(value)) {
      if (value.length > limits.maxArrayLength) fail('input_too_large', '数组长度超过 ' + limits.maxArrayLength + '，已拒绝解析。', path);
      for (let index = 0; index < value.length; index++) stack.push([value[index], depth + 1, path + '[' + index + ']']);
      continue;
    }
    const keys = Object.keys(value);
    if (keys.length > limits.maxObjectKeys) fail('input_too_large', '对象字段数超过 ' + limits.maxObjectKeys + '，已拒绝解析。', path);
    for (const key of keys) {
      const next = path + '.' + key;
      if (DANGEROUS_KEYS.has(key)) fail('prototype_pollution', '存档包含原型污染键 ' + show(key) + '，已拒绝导入。', next);
      stack.push([value[key], depth + 1, next]);
    }
  }
}

function readEnvelope(root) {
  obj(root, '$', '存档文件');
  if (!has(root, 'format')) fail('wrong_format', '这不是校园存档导出文件（缺少 format）；请使用“导出校园存档”生成的 JSON。', '$.format');
  const format = str(root.format, '$.format', '存档格式', {max: 80});
  if (format === PORTABLE_FORMAT) fail('wrong_format', '这是迁移前的角色导出，不是校园存档；当前只接受 ' + CAMPUS_IMPORT_FORMAT + ' v1。', '$.format');
  if (format !== CAMPUS_IMPORT_FORMAT) fail('wrong_format', '存档格式不受支持：' + show(format) + '（需要 ' + CAMPUS_IMPORT_FORMAT + '）。', '$.format');
  if (root.version !== 1) fail('unsupported_version', '导出包版本不受支持（需要 v1，实际 ' + show(root.version) + '）。', '$.version');
  num(root.createdAt, '$.createdAt', '导出时间', {optional: true, min: 0, max: 1e15});
  obj(root.state, '$.state', '存档内容');
  return root;
}

function readGear(gear, path, uids) {
  obj(gear, path, '装备实例');
  const uid = str(gear.uid, path + '.uid', '装备实例 UID', {max: 128});
  if (uids.has(uid)) fail('duplicate_uid', '装备实例 UID 重复：' + show(uid) + '；未合并或丢弃任何一件。', path + '.uid');
  uids.add(uid);
  str(gear.baseId, path + '.baseId', '装备基础类型', {max: 64});
  num(gear.durability, path + '.durability', '装备耐久', {min: 0, max: 1e9, optional: true});
}

function readRows(rows, path, seen, uids) {
  for (let index = 0; index < rows.length; index++) {
    const at = path + '[' + index + ']';
    const row = obj(rows[index], at, '物品行');
    const id = str(row.id, at + '.id', '物品标识', {max: 128});
    if (seen.ids.has(id)) fail('duplicate_id', '物品标识重复：' + show(id) + '；未重命名或丢弃任何一行。', at + '.id');
    seen.ids.add(id);
    str(row.type, at + '.type', '物品类型', {max: 64});
    num(row.qty, at + '.qty', '物品数量', {min: 1, max: 1e6, integer: true});
    num(row.dur, at + '.dur', '物品耐久', {min: 0, max: 1e9, optional: true});
    bool(row.equipped, at + '.equipped', '装备标记');
    if (has(row, 'coreGear')) readGear(row.coreGear, at + '.coreGear', uids);
  }
}

function readContainers(list, path, seen, report, uids, ctx) {
  for (let index = 0; index < list.length; index++) {
    const at = path + '[' + index + ']';
    const container = obj(list[index], at, '容器');
    const id = str(container.id, at + '.id', '容器标识', {max: 128});
    if (seen.containers.has(id)) fail('duplicate_id', '容器标识重复：' + show(id) + '；未覆盖或合并容器。', at + '.id');
    seen.containers.add(id);
    const name = str(container.name, at + '.name', '容器名称', {max: 200});
    const zone = has(container, 'zone') ? str(container.zone, at + '.zone', '容器区域', {max: 32}) : 'campus';
    if (!ZONES.includes(zone)) fail('unsupported_zone', '容器区域不受支持：' + show(zone) + '。', at + '.zone');
    num(container.x, at + '.x', '容器坐标 x', {min: -1e6, max: 1e6});
    num(container.z, at + '.z', '容器坐标 z', {min: -1e6, max: 1e6});
    // An unlimited depot capacity serializes as null because JSON has no Infinity.
    // Keep it as null instead of rejecting an otherwise normal export.
    const capacity = container.capacity === null ? null : num(container.capacity, at + '.capacity', '容器容量', {min: 1, max: 1e6});
    if (capacity === null) warn(ctx, 'container_capacity_unbounded', '容器 ' + show(id) + ' 的容量为 null（通常是 Infinity 的 JSON 序列化），按不限容量保留。', at + '.capacity');
    arr(container.items, at + '.items', '容器物品');
    readRows(container.items, at + '.items', seen, uids);
    if (has(container, 'coreId')) {
      const coreId = str(container.coreId, at + '.coreId', '容器核心标识', {max: 128});
      if (seen.cores.has(coreId)) fail('duplicate_id', '容器核心标识重复：' + show(coreId) + '；未重映射任何容器。', at + '.coreId');
      seen.cores.add(coreId);
    }
    bool(container.ground, at + '.ground', '地面容器标记');
    bool(container.locked, at + '.locked', '容器锁定标记');
    bool(container.searched, at + '.searched', '容器搜索标记');
    bool(container.marked, at + '.marked', '容器标记');
    report.containers.push({id, name, zone, items: container.items.length, capacity, unboundedCapacity: capacity === null});
  }
}

function readCounts(dictionary, path, label) {
  for (const id of Object.keys(dictionary)) num(dictionary[id], path + '.' + id, label + ' ' + show(id), {min: 0, integer: true});
}

function readStorage(value, path, uids) {
  const storage = obj(value, path, '仓储账本');
  if (has(storage, 'sequence')) num(storage.sequence, path + '.sequence', '仓储序号', {min: 0, integer: true, optional: true});
  if (!has(storage, 'containers') || storage.containers === null) return;
  const list = arr(storage.containers, path + '.containers', '仓储容器');
  const ids = new Set();
  for (let index = 0; index < list.length; index++) {
    const at = path + '.containers[' + index + ']';
    const container = obj(list[index], at, '仓储容器');
    const id = str(container.id, at + '.id', '仓储容器标识', {max: 128});
    if (ids.has(id)) fail('duplicate_id', '仓储容器标识重复：' + show(id) + '。', at + '.id');
    ids.add(id);
    if (has(container, 'items') && container.items !== null) readCounts(obj(container.items, at + '.items', '仓储容器物品'), at + '.items', '仓储容器物品');
    if (has(container, 'loot') && container.loot !== null) readCounts(obj(container.loot, at + '.loot', '容器战利品'), at + '.loot', '容器战利品');
    if (!has(container, 'gear') || container.gear === null) continue;
    const gear = arr(container.gear, at + '.gear', '仓储装备');
    for (let gearIndex = 0; gearIndex < gear.length; gearIndex++) readGear(gear[gearIndex], at + '.gear[' + gearIndex + ']', uids);
  }
}

function readDungeonRecord(value, path) {
  const record = obj(value, path, '副本结算记录');
  if (has(record, 'token')) str(record.token, path + '.token', '副本结算凭证', {max: 80, pattern: DUNGEON_TOKEN});
}

function readPendingDungeon(rpg, report, ctx) {
  if (!has(rpg, 'pendingDungeon') || rpg.pendingDungeon === null) return;
  const path = 'state.rpg.pendingDungeon';
  const pending = obj(rpg.pendingDungeon, path, '待结算副本');
  const token = str(pending.token, path + '.token', '待结算副本凭证', {max: 80, pattern: DUNGEON_TOKEN});
  report.dungeon.pending = token;
  num(pending.startedAt, path + '.startedAt', '副本开始时间', {min: 0, max: 1e15, optional: true});
  num(pending.startClock, path + '.startClock', '副本开始时钟', {min: 0, max: 1e12, optional: true});
  if (has(pending, 'roomId') && pending.roomId !== 'stadium') warn(ctx, 'dungeon_room_override', '待结算副本房间为 ' + show(pending.roomId) + '；原引擎会强制为 stadium，候选不改写。', path + '.roomId');
  if (!has(pending, 'gearUids')) return;
  const uids = arr(pending.gearUids, path + '.gearUids', '副本装备 UID');
  const known = new Set((Array.isArray(rpg.gearBag) ? rpg.gearBag : []).map(item => item && item.uid));
  for (let index = 0; index < uids.length; index++) {
    const uid = str(uids[index], path + '.gearUids[' + index + ']', '副本装备 UID', {max: 128});
    if (!known.has(uid)) warn(ctx, 'dungeon_gear_missing', '副本携带的装备 ' + show(uid) + ' 不在角色装备列表中；原引擎会静默丢弃该 UID。', path + '.gearUids[' + index + ']');
  }
  if (uids.length > 2) warn(ctx, 'dungeon_gear_truncated', '待结算副本记录携带 ' + uids.length + ' 个装备 UID；原引擎只保留 2 个。', path + '.gearUids');
}

function readRpg(value, report, seen, ctx) {
  const path = 'state.rpg';
  const rpg = obj(value, path, '角色档');
  if (![1, 2].includes(rpg.version)) fail('unsupported_version', '角色档版本不受支持（需要 v1/v2，实际 ' + show(rpg.version) + '）。', path + '.version');
  report.rpg = {
    version: rpg.version,
    level: Number.isFinite(rpg.level) ? rpg.level : null,
    roomId: str(rpg.roomId, path + '.roomId', '角色房间', {max: 64}),
    gear: 0,
    skills: 0,
  };
  readCounts(obj(rpg.inventory, path + '.inventory', '角色物品栏'), path + '.inventory', '角色物品');
  const skills = obj(rpg.skills, path + '.skills', '角色技能');
  report.rpg.skills = Object.keys(skills).length;
  for (const id of Object.keys(skills)) {
    const at = path + '.skills.' + id;
    const skill = obj(skills[id], at, '技能 ' + show(id));
    for (const field of ['level', 'xp', 'xpNext']) {
      if (has(skill, field)) num(skill[field], at + '.' + field, '技能字段 ' + field, {min: 0});
    }
  }
  num(rpg.savedAt, path + '.savedAt', '角色保存时间', {min: 0, max: 1e15, optional: true});
  if (rpg.version === 1) warn(ctx, 'rpg_v1_migration', '角色档为 v1，原引擎载入时会执行既有迁移；候选模块不迁移、不改写字段。', path + '.version');
  if (has(rpg, 'offline') && rpg.offline !== null) warn(ctx, 'offline_pending', '角色档包含离线结算字段；候选未执行离线结算，接入时需明确处理 savedAt/offline。', path + '.offline');
  if (has(rpg, 'gearBag')) {
    const gearBag = arr(rpg.gearBag, path + '.gearBag', '装备实例列表');
    for (let index = 0; index < gearBag.length; index++) readGear(gearBag[index], path + '.gearBag[' + index + ']', seen.rpgUids);
    report.rpg.gear = gearBag.length;
    if (gearBag.length > 100) warn(ctx, 'gear_bag_truncated', '角色档装备超过 100 件，原引擎载入时会截断到 100；候选未裁剪，导入前需确认。', path + '.gearBag');
  }
  if (has(rpg, 'equippedGear') && rpg.equippedGear !== null) {
    const equipped = obj(rpg.equippedGear, path + '.equippedGear', '已装备 UID');
    for (const slot of Object.keys(equipped)) {
      if (equipped[slot] !== null) str(equipped[slot], path + '.equippedGear.' + slot, '已装备 UID', {max: 128});
    }
  }
  if (has(rpg, 'storage')) readStorage(rpg.storage, path + '.storage', seen.rpgUids);
  if (has(rpg, 'journal') && rpg.journal !== null) {
    const journal = obj(rpg.journal, path + '.journal', '角色日志');
    if (has(journal, 'lastDungeon') && journal.lastDungeon !== null) {
      readDungeonRecord(journal.lastDungeon, path + '.journal.lastDungeon');
      report.journalToken = typeof journal.lastDungeon.token === 'string' ? journal.lastDungeon.token : null;
    }
  }
  readPendingDungeon(rpg, report, ctx);
  if (has(rpg, 'fieldSnapshots') && rpg.fieldSnapshots !== null) {
    const snapshots = obj(rpg.fieldSnapshots, path + '.fieldSnapshots', '远征快照索引');
    for (const zone of Object.keys(snapshots)) {
      if (!FIELD_ZONES.includes(zone)) fail('unsupported_zone', '远征快照区域不受支持：' + show(zone) + '。', path + '.fieldSnapshots.' + zone);
      obj(snapshots[zone], path + '.fieldSnapshots.' + zone, '远征快照');
      report.snapshots.push(zone);
    }
  }
  if (has(rpg, 'worldPlayer') && rpg.worldPlayer !== null) {
    const point = obj(rpg.worldPlayer, path + '.worldPlayer', '角色世界坐标');
    num(point.x, path + '.worldPlayer.x', '角色世界坐标 x', {min: -1e6, max: 1e6});
    num(point.z, path + '.worldPlayer.z', '角色世界坐标 z', {min: -1e6, max: 1e6});
  }
}

function readDungeonWorld(world, report, ctx) {
  const dungeon = report.dungeon;
  if (has(world, 'activeDungeon') && world.activeDungeon !== null) {
    const path = 'state.activeDungeon';
    const active = obj(world.activeDungeon, path, '副本场景标记');
    if (active.version !== 1) fail('unsupported_version', '副本场景标记版本不受支持（需要 v1，实际 ' + show(active.version) + '）。', path + '.version');
    dungeon.active = str(active.token, path + '.token', '副本场景凭证', {max: 80, pattern: DUNGEON_TOKEN});
  }
  if (has(world, 'dungeonRun') && world.dungeonRun !== null) {
    const path = 'state.dungeonRun';
    const marker = obj(world.dungeonRun, path, '副本入场标记');
    if (marker.version !== 1) fail('unsupported_version', '副本入场标记版本不受支持（需要 v1，实际 ' + show(marker.version) + '）。', path + '.version');
    dungeon.marker = str(marker.token, path + '.token', '副本入场凭证', {max: 80, pattern: DUNGEON_TOKEN});
    if (has(marker, 'arenaVersion')) num(marker.arenaVersion, path + '.arenaVersion', '副本地图版本', {min: 0, max: 1, integer: true});
  }
  if (has(world, 'dungeon') && world.dungeon !== null) {
    const path = 'state.dungeon';
    const portable = obj(world.dungeon, path, '导出的副本记录');
    if (portable.version !== 1) fail('unsupported_version', '导出的副本记录版本不受支持（需要 v1，实际 ' + show(portable.version) + '）。', path + '.version');
    dungeon.portable = str(portable.token, path + '.token', '导出副本凭证', {max: 80, pattern: DUNGEON_TOKEN});
    if (has(portable, 'run') && portable.run !== null) {
      const run = obj(portable.run, path + '.run', '副本 Run');
      if (has(run, 'token')) {
        const runToken = str(run.token, path + '.run.token', 'Run 凭证', {max: 80, pattern: DUNGEON_TOKEN});
        if (runToken !== dungeon.portable) fail('inconsistent_dungeon', '副本 Run 凭证与导出记录不一致，候选未重置任何记录。', path + '.run.token');
      }
      if (has(run, 'checkpoint') && run.checkpoint !== null) obj(run.checkpoint, path + '.run.checkpoint', '副本检查点');
      dungeon.run = true;
    }
    if (has(portable, 'result') && portable.result !== null) {
      const result = obj(portable.result, path + '.result', '副本 Result');
      if (has(result, 'token')) {
        const resultToken = str(result.token, path + '.result.token', 'Result 凭证', {max: 80, pattern: DUNGEON_TOKEN});
        if (resultToken !== dungeon.portable) fail('inconsistent_dungeon', '副本 Result 凭证与导出记录不一致，候选未重置任何记录。', path + '.result.token');
      }
      dungeon.result = true;
    }
    if (has(portable, 'unreadable') && portable.unreadable !== null) {
      obj(portable.unreadable, path + '.unreadable', '不可读副本记录');
      dungeon.unreadable = true;
    }
  }
  const tokens = [['activeDungeon', dungeon.active], ['dungeonRun', dungeon.marker], ['dungeon', dungeon.portable]].filter(([, token]) => !!token);
  if (dungeon.pending === null && tokens.length) {
    fail('inconsistent_dungeon', '存档包含副本记录（' + tokens.map(([name]) => name).join('、') + '），但角色档没有待结算凭证；候选未重置任何记录。', 'state');
  }
  for (const [name, token] of tokens) {
    if (token !== dungeon.pending) fail('inconsistent_dungeon', '副本凭证与角色待结算凭证不一致（' + name + '），候选未重置任何记录。', 'state.' + name + '.token');
  }
  if (!dungeon.pending) return;
  gap(ctx, 'dungeon_pending_recovery', '候选包含待结算副本（' + shortToken(dungeon.pending) + '）。副本 Run/Result 归属校验与奖励结算尚未接入：不会发放奖励、不会清除 RUN/RESULT，需专门的副本恢复流程完成后再导入。', 'state.rpg.pendingDungeon');
  if (dungeon.unreadable) gap(ctx, 'dungeon_unreadable', '导出包标记副本记录不可读（unreadable）；原始内容已保留，不能用默认值重建。', 'state.dungeon.unreadable');
  if (!dungeon.run && !dungeon.result) gap(ctx, 'dungeon_run_missing', '导出包没有可用的 Run/Result 副本；本机 RUN/RESULT 存储未被读取，需原页面或专门恢复流程提供。', 'state.dungeon');
  // A prepared run legitimately keeps the previous report; only a finished run
  // needs the matching journal token for the existing settlement check.
  if (dungeon.result && report.journalToken !== dungeon.pending) warn(ctx, 'dungeon_journal_missing', '副本结束凭证已存在，但 journal.lastDungeon 的凭证不匹配；现有返校结算校验会拒绝保存，候选保留原始记录。', 'state.rpg.journal.lastDungeon');
}

function readField(world, report, ctx) {
  if (!has(world, 'activeField') || world.activeField === null) return;
  const path = 'state.activeField';
  const field = obj(world.activeField, path, '远征场景标记');
  if (field.version !== 1) fail('unsupported_version', '远征场景标记版本不受支持（需要 v1，实际 ' + show(field.version) + '）。', path + '.version');
  const zone = str(field.zone, path + '.zone', '远征区域', {max: 32});
  if (!FIELD_ZONES.includes(zone)) fail('unsupported_zone', '远征区域不受支持：' + show(zone) + '。', path + '.zone');
  report.field = {
    zone,
    auto: bool(field.auto, path + '.auto', '自动标记') === true,
    paused: bool(field.paused, path + '.paused', '暂停标记') === true,
    returning: bool(field.returning, path + '.returning', '撤退标记') === true,
  };
  warn(ctx, 'field_scene_pending', '候选包含 ' + zone + ' 远征场景与快照；恢复必须走原远征检查点路径，候选模块不重建物理场景。', path);
}

function readStory(world, report, ctx) {
  if (!has(world, 'fieldStory') || world.fieldStory === null) return;
  const path = 'state.fieldStory';
  const story = obj(world.fieldStory, path, '调查上下文');
  if (story.version !== 1) fail('unsupported_version', '调查上下文版本不受支持（需要 v1，实际 ' + show(story.version) + '）。', path + '.version');
  const zone = str(story.zone, path + '.zone', '调查区域', {max: 32});
  if (!FIELD_ZONES.includes(zone)) fail('unsupported_zone', '调查区域不受支持：' + show(zone) + '。', path + '.zone');
  str(story.sessionId, path + '.sessionId', '调查会话', {max: 128});
  str(story.eventId, path + '.eventId', '调查事件', {max: 128});
  str(story.ticket, path + '.ticket', '调查凭证', {max: 128});
  const stage = str(story.stage, path + '.stage', '调查阶段', {max: 16});
  if (!STORY_STAGES.includes(stage)) warn(ctx, 'story_stage_unknown', '调查阶段 ' + show(stage) + ' 未在现有流程中出现；候选保留原记录，接入时需人工确认。', path + '.stage');
  num(story.period, path + '.period', '调查时段', {optional: true, min: 0, max: 1e15});
  bool(story.resume, path + '.resume', '调查继续标记');
  report.story = {zone, stage};
  warn(ctx, 'story_restore_pending', '调查上下文在现有恢复流程中会回到暂停态；候选模块保留原记录，不改写调查进度。', path);
}

function readMisc(world) {
  if (has(world, 'campusReturn') && world.campusReturn !== null) {
    const point = obj(world.campusReturn, 'state.campusReturn', '返校坐标');
    num(point.x, 'state.campusReturn.x', '返校坐标 x', {min: -1e6, max: 1e6});
    num(point.z, 'state.campusReturn.z', '返校坐标 z', {min: -1e6, max: 1e6});
  }
  if (has(world, 'pausedRpgActivity') && world.pausedRpgActivity !== null) {
    const paused = obj(world.pausedRpgActivity, 'state.pausedRpgActivity', '暂停活动');
    str(paused.room, 'state.pausedRpgActivity.room', '暂停活动房间', {max: 64, optional: true});
    str(paused.skill, 'state.pausedRpgActivity.skill', '暂停活动技能', {max: 64, optional: true});
    if (has(paused, 'activity') && paused.activity !== null) obj(paused.activity, 'state.pausedRpgActivity.activity', '暂停活动数据');
  }
  if (has(world, 'scheduleAdapterVersion')) num(world.scheduleAdapterVersion, 'state.scheduleAdapterVersion', '排程适配版本', {min: 0, max: 10, integer: true, optional: true});
  const options = obj(world.options, 'state.options', '界面选项');
  for (const key of ['labels', 'sound', 'shadows']) if (has(options, key)) bool(options[key], 'state.options.' + key, '界面选项 ' + key);
  const layouts = obj(world.layouts, 'state.layouts', '窗口布局');
  for (const key of Object.keys(layouts)) {
    const at = 'state.layouts.' + key;
    const layout = obj(layouts[key], at, '窗口布局');
    for (const field of ['x', 'y', 'w', 'h']) if (has(layout, field)) num(layout[field], at + '.' + field, '窗口布局 ' + field, {optional: true});
  }
  const logs = arr(world.logs, 'state.logs', '行动日志');
  for (let index = 0; index < logs.length; index++) {
    const at = 'state.logs[' + index + ']';
    const entry = obj(logs[index], at, '日志条目');
    str(entry.text, at + '.text', '日志内容', {max: 4000, optional: true});
    str(entry.t, at + '.t', '日志时间', {max: 64, optional: true});
    bool(entry.error, at + '.error', '日志错误标记');
  }
}

function readWorld(state, ctx) {
  if (!isObject(state)) fail('invalid_structure', '存档内容必须是对象。', 'state');
  if (state.version !== 3) fail('unsupported_version', '校园存档版本不受支持（需要 v3，实际 ' + show(state.version) + '）。', 'state.version');
  const report = {
    player: {},
    containers: [],
    snapshots: [],
    rpg: null,
    field: null,
    story: null,
    dungeon: {pending: null, active: null, marker: null, portable: null, run: false, result: false, unreadable: false},
    journalToken: null,
    preserved: [],
  };
  const player = obj(state.player, 'state.player', '角色位置');
  for (const axis of ['x', 'z']) report.player[axis] = num(player[axis], 'state.player.' + axis, '角色坐标 ' + axis, {min: -1e6, max: 1e6});
  for (const meter of ['health', 'stamina', 'food', 'water', 'infection']) report.player[meter] = num(player[meter], 'state.player.' + meter, '角色状态 ' + meter, {min: 0, max: 100});
  for (const value of ['xp', 'meters']) if (has(player, value)) num(player[value], 'state.player.' + value, '角色数值 ' + value, {min: 0, max: 1e9, optional: true});
  arr(state.bag, 'state.bag', '背包');
  // The world bag/containers mirror the RPG gear ledger, so instance UIDs are
  // unique per layer (world vs character), not across both representations.
  const seen = {ids: new Set(), worldUids: new Set(), rpgUids: new Set(), containers: new Set(), cores: new Set()};
  readRows(state.bag, 'state.bag', seen, seen.worldUids);
  readContainers(arr(state.containers, 'state.containers', '容器列表'), 'state.containers', seen, report, seen.worldUids, ctx);
  readRpg(state.rpg, report, seen, ctx);
  readDungeonWorld(state, report, ctx);
  readField(state, report, ctx);
  readStory(state, report, ctx);
  readMisc(state);
  if (has(state,'northWatch')&&!fitsNorthSlot(state,true))
    fail('invalid_north_watch','归灯工单与值守记录不符。','state.northWatch');
  if (has(state,'gridService')&&!gridRestored(state))
    fail('invalid_grid_service','东区供电记录与当前校园档案不一致。','state.gridService');
  if (has(state,'fieldNote')&&!fieldNoteRecorded(state))
    fail('invalid_field_note','西侧巡检记录与当前校园档案不一致。','state.fieldNote');
  if (has(state,'aidCache')&&!aidCacheIssued(state))
    fail('invalid_aid_cache','看台补给记录与当前校园档案不一致。','state.aidCache');
  if (has(state,'eastWatch')&&!eastReceipt(state))
    fail('invalid_east_watch','灯下回单与本次巡检不符。','state.eastWatch');
  if (has(state,'westWatch')&&!westWatchLinked(state))
    fail('invalid_west_watch','西台回执与巡检记录不一致。','state.westWatch');
  if (has(state,'dormStudy')&&!dormStudySearched(state))
    fail('invalid_dorm_study','宿舍搜刮记录与当前校园档案不一致。','state.dormStudy');
  // world rows and the RPG ledger are two mirrors of the same gear. Each layer
  // is checked for duplicates on its own; the mirror is compared, not merged.
  const missing = [...seen.worldUids].filter(uid => !seen.rpgUids.has(uid));
  const unlisted = [...seen.rpgUids].filter(uid => !seen.worldUids.has(uid));
  if (missing.length) gap(ctx, 'gear_mirror_missing', '世界物品行包含 ' + missing.length + ' 件角色档没有的装备实例（如 ' + show(missing[0]) + '）；现有载入路径会按角色档重建物品行并丢弃这些行，候选未合并或裁剪。', 'state.bag');
  if (unlisted.length) warn(ctx, 'gear_mirror_unlisted', '角色档包含 ' + unlisted.length + ' 件世界物品行未列出的装备实例（如 ' + show(unlisted[0]) + '）；现有载入路径会从角色档重建物品行。', 'state.rpg.gearBag');
  report.preserved = Object.keys(state).filter(key => !WORLD_KEYS.has(key));
  return report;
}

function summarize(envelope, state, report, ctx) {
  const {player, rpg} = report;
  const lines = [];
  lines.push('校园存档 v3 · 角色 Lv.' + (rpg.level === null ? '?' : rpg.level) + ' · ' + report.containers.length + ' 个容器 · 背包 ' + state.bag.length + ' 行');
  lines.push('位置 x ' + fmt(player.x) + ' / z ' + fmt(player.z) + ' · 生命 ' + fmt(player.health) + '% · 体力 ' + fmt(player.stamina) + '% · 饱食 ' + fmt(player.food) + '% · 水分 ' + fmt(player.water) + '% · 感染 ' + fmt(player.infection) + '%');
  lines.push('角色档 v' + rpg.version + ' · 房间 ' + rpg.roomId + ' · 装备实例 ' + rpg.gear + ' 件 · 技能 ' + rpg.skills + ' 项');
  if (report.snapshots.length) lines.push('远征快照：' + report.snapshots.join('、'));
  if (report.field) lines.push('当前远征场景：' + report.field.zone + (report.field.paused ? '（暂停）' : ''));
  if (report.story) lines.push('调查上下文：' + report.story.zone + ' / ' + report.story.stage);
  lines.push(report.dungeon.pending ? '待结算副本：有（' + shortToken(report.dungeon.pending) + '），不会自动结算、发放奖励或清除凭证' : '待结算副本：无');
  if (ctx.gaps.length) lines.push('未就绪：' + ctx.gaps.map(item => item.message).join(' '));
  if (report.preserved.length) lines.push('保留未知字段：' + report.preserved.join('、'));
  lines.push('本次仅解析校验：未写盘、未读取本地存档、未执行离线结算或角色迁移。');
  return {
    worldVersion: state.version,
    player: {...player},
    rpg: {version: rpg.version, level: rpg.level, roomId: rpg.roomId, gear: rpg.gear, skills: rpg.skills, pendingDungeon: !!report.dungeon.pending},
    containers: report.containers.map(container => ({...container})),
    fieldSnapshots: [...report.snapshots],
    field: report.field ? {...report.field} : null,
    story: report.story ? {...report.story} : null,
    dungeon: {pending: !!report.dungeon.pending, run: report.dungeon.run, result: report.dungeon.result, unreadable: report.dungeon.unreadable},
    preservedKeys: [...report.preserved],
    preservedEnvelopeKeys: Object.keys(envelope).filter(key => !ENVELOPE_KEYS.has(key)),
    lines,
  };
}

/**
 * Parse an exported campus session without touching live state.
 *
 * @param {string} text Raw JSON text from "导出校园存档".
 * @param {{maxBytes?: number}} [options]
 * @returns {{ok: true, ready: boolean, candidate: {envelope: object, state: object}, summary: object, warnings: object[], gaps: object[], limits: object, source: {bytes: number}}
 *   | {ok: false, error: {code: string, message: string, path: string}}}
 */
export function parseCampusImport(text, options = {}) {
  const limits = {...CAMPUS_IMPORT_LIMITS};
  if (Number.isFinite(options.maxBytes) && options.maxBytes > 0) limits.maxBytes = options.maxBytes;
  try {
    if (typeof text !== 'string') fail('invalid_input', '导入内容必须是 JSON 文本。', '$');
    if (!text.trim()) fail('invalid_input', '导入内容为空。', '$');
    const bytes = byteLength(text);
    if (bytes > limits.maxBytes) fail('input_too_large', '导入文本 ' + size(bytes) + ' 超过候选解析上限 ' + size(limits.maxBytes) + '（本模块保守资源上限，可通过 options.maxBytes 调整）；原文件未被修改；如确需处理，请调整上限后重试。', '$');
    let root;
    try {
      root = JSON.parse(text);
    } catch (error) {
      fail('invalid_json', '无法解析 JSON：' + String(error && error.message ? error.message : error), '$');
    }
    scan(root, limits);
    const envelope = readEnvelope(root);
    const ctx = {warnings: [], gaps: []};
    const report = readWorld(envelope.state, ctx);
    return {
      ok: true,
      ready: ctx.gaps.every(item => !item.blocking),
      candidate: {envelope, state: envelope.state},
      summary: summarize(envelope, envelope.state, report, ctx),
      warnings: ctx.warnings,
      gaps: ctx.gaps,
      limits: {...limits},
      source: {bytes},
    };
  } catch (error) {
    if (error instanceof ImportError) return {ok: false, error: {code: error.code, message: error.message, path: error.path}};
    return {ok: false, error: {code: 'internal_error', message: '候选解析意外失败：' + String(error && error.message ? error.message : error), path: '$'}};
  }
}
