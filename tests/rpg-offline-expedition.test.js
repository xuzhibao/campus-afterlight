import test from 'node:test';
import assert from 'node:assert/strict';
import { MudGame } from '../src/mud-engine.js';
import { createSystemMenus } from '../src/rpg-system-menus.js';
import { EXPEDITION_MODES } from '../src/rpg-systems.js';

const NOW = 1_000_000;
function role({ mode = 'patrol', zone = 'outskirts', depth = 1, hp = 124, medical = 1, specialization = 'survival', seed = 31 } = {}) {
  const g = new MudGame({ now: NOW, seed });
  Object.assign(g.state, { level: 5, maxHp: 124, hp, xpNext: 128, maxEnergy: 116, energy: 116, credits: 150, reputation: 20, roomId: 'gate', specialization });
  for (const skill of Object.values(g.state.skills)) skill.level = 5;
  Object.assign(g.state.facilities, { medical, workshop: 1, grid: 1 });
  Object.assign(g.state.inventory, { medkit: 0, ration: 0 });
  g.state.story.legacyAccess = true;
  assert.equal(g.configureExpedition({ zone, depth, mode }).ok, true);
  assert.equal(g.startActivity('patrol').ok, true);
  return g;
}
const resume = (g, seconds) => new MudGame({ save: g.exportSave(NOW), now: NOW + seconds * 1000 });

test('healthy offline patrol does not require carrying an unused medkit', () => {
  const next = resume(role(), 12);
  assert.equal(next.state.total.kills, 1);
  assert.equal(next.state.risk.safeRecovery, false);
  assert.equal(next.state.inventory.medkit || 0, 0);
  assert.equal(next.getOfflineReport().actions.combat, 1);
});

test('offline retreat protects a low-health role and automatically resumes after recovery', () => {
  const g = role({ hp: 1 });
  const next = resume(g, 600), report = next.getOfflineReport();
  assert.ok(report.actions.recovery > 0);
  assert.ok(report.actions.combat > 0);
  assert.equal(next.state.total.deaths, 0);
  assert.ok(next.state.hp > 0);
  assert.match(report.summary, /安全回收/);
  assert.doesNotMatch(report.summary, /补给不足/);
});

test('old saves stuck in safe recovery resume when healthy without buying supplies', () => {
  const g = role(); g.state.risk.safeRecovery = true;
  const next = resume(g, 12);
  assert.equal(next.state.risk.safeRecovery, false);
  assert.equal(next.state.total.kills, 1);
  assert.equal(next.state.supply.spent, 0);
});

test('injury triggers safe recovery until the injury ends, then returns to patrol', () => {
  const g = role(); g.state.risk.injuryUntil = NOW + 60_000;
  const next = resume(g, 120);
  assert.ok(next.getOfflineReport().actions.recovery >= 4);
  assert.ok(next.getOfflineReport().actions.combat > 0);
  assert.equal(next.state.total.deaths, 0);
});

test('healing grace period survives small advances and does not depend on chunk size', () => {
  const a = role({ hp: 50 }), b = role({ hp: 50 });
  a.state.risk.lastCombatAt = b.state.risk.lastCombatAt = NOW;
  a.advance(240, { offline: true });
  for (let i = 0; i < 240; i++) b.advance(1, { offline: true });
  assert.deepEqual(a.state.total, b.state.total);
  assert.deepEqual(a.state.inventory, b.state.inventory);
  assert.equal(a.state.rng, b.state.rng);
  assert.ok(Math.abs(a.state.hp - b.state.hp) < 1e-7);
});

test('automatic supply buys only needed items and reports their actual net cost', () => {
  const healthy = role({ mode: 'containment' });
  healthy.configureExpedition({ autoSupply: true });
  const unchanged = resume(healthy, 30);
  assert.equal(unchanged.state.supply.spent, 0);
  const g = role({ hp: 1 });
  g.state.energy = 0;
  assert.equal(g.configureExpedition({ autoSupply: true }).ok, true);
  const next = resume(g, 12), report = next.getOfflineReport();
  assert.ok(report.supplySpent > 0);
  assert.equal(report.supplySpent, next.state.supply.spent);
  assert.equal(report.gains.credits, next.state.credits - g.state.credits);
  assert.ok(next.state.credits >= 0);
});

test('disabled and locked supply never spend credits even when medicine is missing', () => {
  for (const unlocked of [true, false]) {
    const g = role({ hp: 1 });
    if (!unlocked) { g.state.facilities.grid = 0; g.state.expedition.autoSupply = true; }
    const next = resume(g, 600);
    assert.equal(next.state.supply.spent, 0);
    assert.ok(next.state.credits >= g.state.credits);
  }
});

test('forecast uses the real offline settlement without mutating the role or cached result', () => {
  const g = role({ hp: 21, mode: 'elite' });
  g.state.inventory.medkit = 2;
  const before = structuredClone(g.state);
  const forecast = g.getOfflineForecast();
  assert.equal(forecast.ok, true);
  assert.deepEqual(g.state, before);
  const actual = resume(g, 3600);
  assert.deepEqual(forecast.gains, actual.getOfflineReport().gains);
  assert.deepEqual(forecast.actions, actual.getOfflineReport().actions);
  assert.equal(forecast.finalHp, actual.state.hp);
  forecast.gains.items.scrap = -999;
  assert.notEqual(g.getOfflineForecast().gains.items.scrap, -999);
});

test('forecast respects area locks, pending dungeons and the eight-hour limit', () => {
  const fresh = new MudGame({ now: NOW });
  assert.equal(fresh.getOfflineForecast({ zone: 'reactor' }).ok, false);
  const g = role();
  assert.equal(g.getOfflineForecast({ seconds: 86400 }).seconds, 8 * 3600);
  assert.equal(g.getOfflineForecast({ mode: 'invalid' }).ok, false);
  g.state.pendingDungeon = { token: 'echo-test-12345' };
  assert.equal(g.getOfflineForecast().ok, false);
});

test('eight hours of offline expeditions preserve life and finite supplies across builds and modes', () => {
  for (const specialization of ['survival', 'combat', 'engineering']) {
    for (const { id: mode } of EXPEDITION_MODES) {
      const next = resume(role({ specialization, mode, zone: 'reactor', depth: 3, hp: 3 }), 8 * 3600);
      assert.equal(next.state.total.deaths, 0, `${specialization}/${mode}`);
      assert.ok(Number.isFinite(next.state.hp) && next.state.hp > 0);
      assert.ok(next.getOfflineReport().gains.credits > 0);
      assert.ok(next.getOfflineReport().actions.recovery > 0);
      for (const n of Object.values(next.state.inventory)) assert.ok(Number.isFinite(n) && n >= 0);
      const saved = next.exportSave(NOW + 8 * 3600_000);
      const restored=new MudGame({save:saved,now:saved.savedAt});assert.equal(restored.state.offline,null);assert.equal(restored.getOfflineReport().seconds,8*3600);assert.deepEqual(restored.state.total,next.state.total);assert.deepEqual(restored.state.inventory,next.state.inventory);assert.equal(restored.state.credits,next.state.credits);
    }
  }
});

test('damage preview bounds actual abstract patrol damage at the same state', () => {
  const g = role({ zone: 'reactor', depth: 3, mode: 'elite' });
  g.state.risk.exposure = 40;
  const [min, max] = g.getExpeditionPreview().damageRange;
  for (const seed of [11, 31, 41, 51]) {
    const other = role({ zone: 'reactor', depth: 3, mode: 'elite', seed });
    other.state.risk.exposure = 40;
    other.advance(18);
    // Level-up healing can change HP after damage; inspect the combat result itself.
    const damage = Number(other.state.logs.findLast(l => l.text.startsWith('清剿结束')).text.match(/受到 (\d+) 点/)[1]);
    assert.ok(damage >= min && damage <= max, `${damage} outside ${min}..${max}`);
  }
});

test('popup shows net forecast, consumables and actual recovery without promising an hourly multiplier', () => {
  const game = resume(role({ hp: 1 }), 600);
  const menus = createSystemMenus({ game, getZone: () => 'campus', esc: value => String(value ?? ''), button: () => '', itemArt: () => '', getSelectedGear: () => null });
  assert.match(menus.preview('outskirts'), /离线一小时试算/);
  assert.match(menus.preview('outskirts'), /并非每小时比例/);
  assert.match(menus.preview('outskirts'), /已计入净收入/);
  assert.match(menus.offline(), /安全回收/);
  assert.match(menus.offline(), /体力休息/);
});


test('offline reward preview includes combat skill and elite reward multipliers', () => {
  for (const { id: mode, duration } of EXPEDITION_MODES) {
    const g = role({ mode });
    const preview = g.getExpeditionPreview().offlineEncounters;
    const next = resume(g, duration);
    const report = next.getOfflineReport();
    assert.equal(report.actions.combat, 1);
    const outcome = report.gains.elites ? preview.elite : preview.normal;
    assert.equal(report.gains.credits, outcome.credits, mode);
    assert.equal(next.state.xp - g.state.xp, outcome.xp, mode);
  }
});
