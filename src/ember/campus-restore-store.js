// Confirmation-time storage commit for a campus restore candidate.
//
// This module has no top-level storage access. It is only called after the user
// confirms a restore: it reads the current campus keys, writes one new backup
// key, then writes the campus main key. It checks the campus RUN/RESULT keys
// without parsing or clearing them, never reads or writes the legacy character
// keys, and never removes any key.
import {fitsNorthSlot} from './north-watch.js';
import {CAMPUS_SAVE_KEY,IS_NORTH_WATCH} from './persistence.js';

// Mirrors the scoped campus keys owned by dungeon-ledger.js; these are not the
// legacy afterlight RUN/RESULT keys.
const CAMPUS_RUN_KEY = CAMPUS_SAVE_KEY + '-dungeon-run-v1';
const CAMPUS_RESULT_KEY = CAMPUS_SAVE_KEY + '-dungeon-result-v1';
const BACKUP_PREFIX = CAMPUS_SAVE_KEY + '-import-backup-v1-';
const ATTEMPTED = new WeakSet();

const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const hasOwn = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
const missing = value => value === null || value === undefined;
const clone = value => JSON.parse(JSON.stringify(value));
const messageOf = error => error && typeof error.message === 'string' ? error.message : String(error);
// canResume is fail-closed by default; only an explicit post-failure safety
// recheck may authorize the old page to write again.
const fail = (status, message, backupKey, canResume = false) => {
  const result = {ok: false, status, message, canResume: canResume === true};
  if (backupKey) result.backupKey = backupKey;
  return result;
};

function validEpoch(value) {
  return typeof value === 'string' && value.length > 0 && Number.isFinite(value.length);
}

export function readCampusEpoch(state) {
  if (!state || typeof state !== 'object' || !hasOwn(state, 'campusEpoch')) return '';
  const epoch = state.campusEpoch;
  if (!validEpoch(epoch)) throw new Error('campusEpoch 必须是非空字符串。');
  return epoch;
}

function assertCampus(state, label) {
  if (!isObject(state)) throw new Error(label + '不是校园存档对象。');
  if (!fitsNorthSlot(state,IS_NORTH_WATCH)) throw new Error('北楼值守使用独立值守簿。');
  if (state.version !== 3) throw new Error(label + '不是校园存档 v3。');
  if (!isObject(state.player)) throw new Error(label + '缺少角色位置。');
  if (!Array.isArray(state.bag)) throw new Error(label + '缺少背包列表。');
  if (!Array.isArray(state.containers)) throw new Error(label + '缺少容器列表。');
  if (!Array.isArray(state.logs)) throw new Error(label + '缺少行动日志。');
  if (!isObject(state.options)) throw new Error(label + '缺少界面选项。');
  if (!isObject(state.layouts)) throw new Error(label + '缺少窗口布局。');
  if (!isObject(state.rpg)) throw new Error(label + '缺少角色档。');
  if (![1, 2].includes(state.rpg.version)) throw new Error(label + '的角色档版本不受支持。');
  if (typeof state.rpg.roomId !== 'string' || !state.rpg.roomId) throw new Error(label + '缺少角色房间。');
  return state;
}

function assertNoScenes(state, label) {
  for (const key of ['activeField', 'activeDungeon', 'dungeonRun', 'dungeon']) {
    if (hasOwn(state, key) && !missing(state[key])) {
      throw new Error(label + '仍有活动场景或副本记录（' + key + '），未提交。');
    }
  }
  const pending = hasOwn(state.rpg, 'pendingDungeon') ? state.rpg.pendingDungeon : null;
  if (!missing(pending)) throw new Error(label + '仍有待结算副本，未提交。');
}

function assertCampusRunResultEmpty(storage) {
  for (const [key, label] of [[CAMPUS_RUN_KEY, 'RUN'], [CAMPUS_RESULT_KEY, 'RESULT']]) {
    const raw = storage.getItem(key);
    if (!missing(raw) && raw !== '') {
      throw new Error('校园独立 ' + label + ' 记录非空，未解析、未清除，未提交。');
    }
  }
}

// A failure may release the old page only after a fresh read proves the main
// raw is still this attempt's baseline and every write guard still holds.
// Detected conflicts/corruption must return false without a second chance.
// Read-only. It never writes or repairs the main key.
function canResumeAfterFailure({storage, baselineRaw, expectedEpoch, currentState}) {
  if (typeof baselineRaw !== 'string' || baselineRaw === '') return false;
  try {
    const raw = storage.getItem(CAMPUS_SAVE_KEY);
    if (raw !== baselineRaw) return false;
    const diskState = JSON.parse(raw);
    assertCampus(diskState, '磁盘校园主档');
    assertNoScenes(diskState, '磁盘校园主档');
    if (readCampusEpoch(diskState) !== expectedEpoch) return false;
    assertCampusRunResultEmpty(storage);
    assertCampus(currentState, '当前内存校园快照');
    assertNoScenes(currentState, '当前内存校园快照');
    if (readCampusEpoch(currentState) !== expectedEpoch) return false;
    return true;
  } catch {
    return false;
  }
}

function uniqueId(now) {
  const cryptoObject = globalThis.crypto;
  if (cryptoObject && typeof cryptoObject.randomUUID === 'function') {
    try { return cryptoObject.randomUUID(); } catch {}
  }
  return Math.floor(now).toString(36) + '-' + Math.random().toString(36).slice(2, 10) + '-' + Date.now().toString(36);
}

function newEpoch(now, previous) {
  let epoch = 'campus-' + uniqueId(now);
  if (epoch === previous) epoch += '-restore';
  return epoch;
}

export const newCampusEpoch=previous=>newEpoch(Date.now(),previous);

export function commitCampusRestore(options = {}) {
  const {storage, prepared, currentState, expectedEpoch, now} = options || {};
  if (!isObject(prepared)) return fail('not-committed', '准备票据无效：缺少准备结果。');
  if (ATTEMPTED.has(prepared)) return fail('not-committed', '同一准备票据已尝试过；请重新准备后再确认。');
  ATTEMPTED.add(prepared);

  if (!storage || typeof storage.getItem !== 'function' || typeof storage.setItem !== 'function') {
    return fail('not-committed', '存储接口不可用，未提交。');
  }
  if (expectedEpoch !== '' && !validEpoch(expectedEpoch)) return fail('not-committed', '预期校园 epoch 无效，未提交。');
  if (!Number.isFinite(now) || now < 0 || now > 1e15) return fail('not-committed', '提交时间无效，未提交。');

  let diskRaw;
  let candidate;
  let candidateRaw;
  let backupKey;
  let backupRaw;

  // Preflight and disk validation fail closed: these paths either have no
  // captured baseline yet or have already detected a main/epoch/credential
  // conflict, so they must not grant write access to the old page.
  try {
    if (prepared.ok !== true) throw new Error('准备结果未成功，未提交。');
    if (!isObject(prepared.sourceEnvelope) || !isObject(prepared.sourceEnvelope.state)) {
      throw new Error('准备票据缺少完整来源 envelope，未提交。');
    }
    if (typeof prepared.policy !== 'string' || !prepared.policy) throw new Error('准备票据缺少收益政策，未提交。');
    assertCampus(prepared.state, '准备候选');
    assertNoScenes(prepared.state, '准备候选');
    assertCampus(currentState, '当前内存校园快照');
    assertNoScenes(currentState, '当前内存校园快照');
    if (readCampusEpoch(currentState) !== expectedEpoch) throw new Error('当前内存校园快照的 epoch 已变化，未提交。');

    diskRaw = storage.getItem(CAMPUS_SAVE_KEY);
    if (typeof diskRaw !== 'string' || diskRaw === '') throw new Error('磁盘校园主档不存在或为空，未提交。');
    let diskState;
    try { diskState = JSON.parse(diskRaw); }
    catch { throw new Error('磁盘校园主档不是有效 JSON，未提交。'); }
    assertCampus(diskState, '磁盘校园主档');
    assertNoScenes(diskState, '磁盘校园主档');
    if (readCampusEpoch(diskState) !== expectedEpoch) throw new Error('磁盘校园主档的 epoch 与本页不一致，未提交。');
    assertCampusRunResultEmpty(storage);
  } catch (error) {
    return fail('not-committed', '提交前复核失败：' + messageOf(error), undefined, false);
  }

  // Candidate/backup preparation does not touch the main key. If it fails, the
  // old page may resume only when a fresh safety check proves the main is still
  // this attempt's baseline.
  try {
    candidate = clone(prepared.state);
    candidate.campusEpoch = newEpoch(now, expectedEpoch);
    candidate.rpg.savedAt = now;
    candidateRaw = JSON.stringify(candidate);

    backupKey = BACKUP_PREFIX + uniqueId(now);
    if (!missing(storage.getItem(backupKey))) throw new Error('备份键已存在，未覆盖旧备份，未写入主档。');
    backupRaw = JSON.stringify({
      format: 'ember-campus-restore-backup',
      version: 1,
      createdAt: now,
      policy: prepared.policy,
      expectedEpoch,
      originalRaw: diskRaw,
      currentState,
      sourceEnvelope: prepared.sourceEnvelope,
    });
  } catch (error) {
    return fail(
      'not-committed',
      '提交准备失败：' + messageOf(error),
      undefined,
      canResumeAfterFailure({storage, baselineRaw: diskRaw, expectedEpoch, currentState}),
    );
  }

  // A backup-only failure leaves the main key untouched; canResume still
  // requires the full main/epoch/scene/RUN recheck below.
  try {
    storage.setItem(backupKey, backupRaw);
  } catch (error) {
    return fail(
      'not-committed',
      '备份写入失败，未写入主档：' + messageOf(error),
      undefined,
      canResumeAfterFailure({storage, baselineRaw: diskRaw, expectedEpoch, currentState}),
    );
  }

  try {
    if (storage.getItem(backupKey) !== backupRaw) {
      return fail(
        'not-committed',
        '备份回读不一致，未写入主档；备份键已返回待检查。',
        backupKey,
        canResumeAfterFailure({storage, baselineRaw: diskRaw, expectedEpoch, currentState}),
      );
    }
  } catch (error) {
    return fail(
      'not-committed',
      '备份写入后无法回读确认，未写入主档；备份键已返回待检查：' + messageOf(error),
      backupKey,
      canResumeAfterFailure({storage, baselineRaw: diskRaw, expectedEpoch, currentState}),
    );
  }

  // Sticky stop: once a CAS/epoch/credential conflict or damaged main is
  // detected, this attempt must not be re-authorized by any later read.
  try {
    const checkRaw = storage.getItem(CAMPUS_SAVE_KEY);
    if (checkRaw !== diskRaw) {
      return fail('not-committed', '校园主档在提交期间已被其他页面修改，未写入；备份已保留。本页停止写入。', backupKey, false);
    }
    const checkState = JSON.parse(checkRaw);
    assertCampus(checkState, '磁盘校园主档');
    assertNoScenes(checkState, '磁盘校园主档');
    if (readCampusEpoch(checkState) !== expectedEpoch) {
      return fail('not-committed', '磁盘校园主档的 epoch 在提交期间变化，未写入；备份已保留。本页停止写入。', backupKey, false);
    }
    assertCampusRunResultEmpty(storage);
    if (readCampusEpoch(currentState) !== expectedEpoch) {
      return fail('not-committed', '当前内存快照的 epoch 在提交期间变化，未写入；备份已保留。本页停止写入。', backupKey, false);
    }
    assertNoScenes(currentState, '当前内存校园快照');
  } catch (error) {
    return fail('not-committed', '提交前复核失败，未写入主档；备份已保留：' + messageOf(error), backupKey, false);
  }

  // The backup is the only guard that may fail here without proving a main
  // conflict. Recheck the main before allowing the old page to write again.
  let backupCheck;
  try { backupCheck = storage.getItem(backupKey); }
  catch (error) {
    return fail(
      'not-committed',
      '备份在提交前无法再次确认，未写入；备份键已返回待检查：' + messageOf(error),
      backupKey,
      canResumeAfterFailure({storage, baselineRaw: diskRaw, expectedEpoch, currentState}),
    );
  }
  if (backupCheck !== backupRaw) {
    return fail(
      'not-committed',
      '备份在提交前无法再次确认，未写入；备份键已返回待检查。',
      backupKey,
      canResumeAfterFailure({storage, baselineRaw: diskRaw, expectedEpoch, currentState}),
    );
  }

  let writeError = null;
  try { storage.setItem(CAMPUS_SAVE_KEY, candidateRaw); }
  catch (error) { writeError = error; }

  let readBack;
  try { readBack = storage.getItem(CAMPUS_SAVE_KEY); }
  catch (error) {
    return fail('uncertain', '主档写入后无法回读确认，状态不确定，未自动回滚：' + messageOf(error), backupKey, false);
  }
  if (readBack === candidateRaw) return {ok: true, status: 'committed', backupKey, epoch: candidate.campusEpoch};
  if (readBack === diskRaw) {
    if (writeError) {
      // A thrown setItem with the baseline read back is a known no-write;
      // permit resume only after the same full safety recheck.
      return fail(
        'not-committed',
        '主档写入失败，回读仍为原值，未提交；备份已保留：' + messageOf(writeError),
        backupKey,
        canResumeAfterFailure({storage, baselineRaw: diskRaw, expectedEpoch, currentState}),
      );
    }
    // A successful setItem that reads back the old raw means the write did not
    // stick or another page overwrote it. That is a detected write conflict;
    // do not re-authorize the old page just because the raw is the old one.
    return fail(
      'not-committed',
      '主档写入后回读仍为原值，写入未生效或已被其他页面覆盖；未提交，本页停止写入。备份已保留。',
      backupKey,
      false,
    );
  }
  return fail('uncertain', '主档回读既不是原值也不是候选值，状态不确定，未自动回滚；请保留页面并检查后再处理。', backupKey, false);
}
