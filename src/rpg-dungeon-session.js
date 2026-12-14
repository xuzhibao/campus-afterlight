import { MudGame } from './mud-engine.js';
import { SAVE_KEY, RUN_KEY, RESULT_KEY, readJSON, writeJSON } from './mud-storage.js';
import { applyDungeonLoadout, dungeonRunFor } from './rpg-dungeon-loadout.js';
import { dungeonOutcome } from './rpg-dungeon-rules.js';

export function ensureDungeonRun(game, storage, now = Date.now()) {
  const token = game.state.pendingDungeon?.token;
  if (!token) return false;
  const saved = readJSON(storage, RUN_KEY);
  if (saved?.token === token) return true;
  return writeJSON(storage, RUN_KEY, dungeonRunFor(game, token, now));
}

export function settleDungeonReturn(game, storage, now = Date.now()) {
  const incoming = readJSON(storage, RESULT_KEY);
  if (!incoming) return { ok: false, empty: true, game };
  const candidate = new MudGame({ save: { ...structuredClone(game.state), savedAt: now }, now, logbook: game.logbook });
  const result = candidate.resolveDungeon(incoming);
  if (!result.ok) return { ...result, game };
  if (!writeJSON(storage, SAVE_KEY, { ...(readJSON(storage, SAVE_KEY) || {}), ...candidate.exportSave(now) })) return { ok: false, game, message: '副本结算尚未保存，请释放存储空间后重新载入；凭证和进度已保留。' };
  try {
    storage.removeItem(RESULT_KEY);
    if (readJSON(storage, RUN_KEY)?.token === incoming.token) storage.removeItem(RUN_KEY);
  } catch { /* The committed save prevents a second payout even if cleanup fails. */ }
  return { ...result, game: candidate };
}

export function abandonDungeonRun(game, storage, now = Date.now()) {
  const token = game.state.pendingDungeon?.token;
  if (!token) return { ok: false, message: '当前没有待结算的副本。', game };
  if (readJSON(storage, RESULT_KEY)?.token !== token) {
    const run = readJSON(storage, RUN_KEY), state = run?.token === token ? run.checkpoint?.state : null;
    const usable = state && Number.isFinite(state.hp) && Number.isFinite(state.time) && ['ready', 'playing', 'paused', 'upgrade', 'dead', 'won'].includes(state.phase);
    const result = usable ? dungeonOutcome(state, token) : { token, won: false, outcome: 'retreat', hp: game.state.hp, kills: 0, time: 0 };
    if (!writeJSON(storage, RESULT_KEY, result)) return { ok: false, message: '撤离凭证保存失败，请释放存储空间后重试。', game };
  }
  return settleDungeonReturn(game, storage, now);
}

export class DungeonSession {
  constructor({ storage, run, now = () => Date.now(), onError = () => {} }) {
    this.storage = storage; this.run = run; this.now = now; this.onError = onError;
    this.lastCheckpointAt = -Infinity; this.simulation = null; this.failed = false;
    const result = readJSON(storage, RESULT_KEY);
    this.result = result?.token === run.token ? result : null;
  }
  error(message) { if (!this.failed) this.onError(message); this.failed = true; return false; }
  get obsolete() { return readJSON(this.storage, RUN_KEY)?.token !== this.run.token; }
  adoptResult() { const stored = readJSON(this.storage, RESULT_KEY); if (stored?.token === this.run.token) this.result = stored; return !!this.result; }
  prepare(simulation) {
    if (this.adoptResult()) return false;
    if (this.obsolete) return this.error('本局已结束或另一个页面已开启新副本，请返回主城。');
    if (this.simulation === simulation) return true;
    if (this.run.checkpoint) {
      const state = this.run.checkpoint.state;
      if (!state || !['ready', 'playing', 'paused', 'upgrade', 'dead', 'won'].includes(state.phase) || !Number.isFinite(state.time) || state.time < 0 || state.time > 300 || !Number.isFinite(state.hp) || state.hp < 0) return this.error('副本进度无效，请返回主城撤离；不会自动重置本局。');
      try {
        if (!simulation.restoreSnapshot(this.run.checkpoint)) return this.error('副本进度无法恢复，请返回主城撤离；不会自动重置本局。');
      } catch { return this.error('副本进度无法恢复，请返回主城撤离；不会自动重置本局。'); }
    } else applyDungeonLoadout(simulation, this.run);
    this.simulation = simulation;
    if (!this.checkpoint(simulation, true)) { this.simulation = null; return false; }
    return true;
  }
  checkpoint(simulation = this.simulation, force = false) {
    if (this.adoptResult()) return true;
    if (!simulation) return false;
    if (this.obsolete) return this.error('本局已结束或另一个页面已开启新副本，请返回主城。');
    const time = this.now();
    if (!force && time - this.lastCheckpointAt < 2000) return true;
    let checkpoint;
    try { checkpoint = simulation.exportSnapshot(); }
    catch { return this.error('副本保存失败，请先返回主城检查存储空间。'); }
    const next = { ...this.run, checkpoint };
    if (!writeJSON(this.storage, RUN_KEY, next)) return this.error('副本保存失败，请先返回主城检查存储空间。');
    this.run = next; this.lastCheckpointAt = time; this.failed = false; return true;
  }
  settle(state = this.simulation?.state) {
    if (this.adoptResult()) return true;
    if (this.obsolete) return this.error('本局已结束或另一个页面已开启新副本，请返回主城。');
    if (!state) state = { phase: 'ready', hp: this.run.hp ?? 100, kills: 0, time: 0 };
    const result = dungeonOutcome(state, this.run.token);
    if (!writeJSON(this.storage, RESULT_KEY, result)) return this.error('结算保存失败，请勿关闭页面，释放存储空间后重试。');
    this.result = result; this.failed = false; return true;
  }
  update(simulation) {
    if (this.result) return true;
    if (['won', 'dead'].includes(simulation.state.phase)) return this.settle(simulation.state);
    return this.checkpoint(simulation);
  }
}
