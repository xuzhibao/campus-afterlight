import test from 'node:test';
import assert from 'node:assert/strict';
import {MudGame} from '../src/mud-engine.js';
import {restoreSchedule, normalizeStep} from '../src/rpg-schedule.js';
import {CONTRACTS, periodKey} from '../src/rpg-contracts.js';

const NOW = Date.UTC(2026, 9, 27, 10);
const game = () => new MudGame({now: NOW, seed: 31});
function add(g, kind, arg) { assert.equal(g.addScheduleStep({kind, arg}).ok, true); }
function arrive(g) {const v = g.getScheduleView(); return g.arriveSchedule(v.current.ticket, v.target);}
function run(g, seconds = 900) {assert.equal(g.startSchedule().ok, true); g.advance(seconds, {offline: true});}

test('a fresh supply route accepts before working and returns both real rewards exactly once', () => {
 const g = game(); assert.equal(g.addTaskRoute('supplies').ok, true);
 assert.deepEqual(g.state.schedule.steps.map(s => s.kind), ['questAccept', 'contractAccept', 'scavenge', 'questClaim', 'contractClaim']);
 assert.equal(g.state.schedule.steps[2].count, 12);
 run(g); assert.equal(g.state.schedule.status, 'done'); assert.equal(g.state.total.scavenges, 12);
 assert.equal(g.state.quests.supplies.claimed, true); assert.equal(g.state.contracts['daily-supply'].claimed, true);
 const snapshot = g.exportSave(g._time), next = new MudGame({save: snapshot, now: g._time + 20000});
 assert.equal(next.state.credits, g.state.credits); assert.deepEqual(next.state.inventory, g.state.inventory);
 assert.equal(next.claimQuest('supplies').ok, false); assert.equal(next.claimContract('daily-supply').ok, false);
 assert.equal(next.state.schedule.completed, 5); assert.equal(next.getTaskRoutes()[0].steps.length, 0);
});

test('task actions wait for actual arrival and their work timer before acceptance or claim', () => {
 const g = game(); add(g, 'questAccept', 'supplies'); g.startSchedule(); g.advance(60);
 assert.equal(g.state.quests.supplies.accepted, false); assert.equal(arrive(g).ok, true);
 g.advance(1.1); assert.equal(g.state.quests.supplies.accepted, false);
 g.advance(.1); assert.equal(g.state.quests.supplies.accepted, true);
 g.stopSchedule(); g._count('scavenges', 5); add(g, 'questClaim', 'supplies');
 const before = g.state.credits; g.startSchedule(); arrive(g); g.advance(1.1);
 assert.equal(g.state.credits, before); g.advance(.1); assert.equal(g.state.credits, before + 35);
});

test('unfinished claims pause with actual progress and resume after real manual work', () => {
 const g = game(); g.acceptQuest('supplies'); g._count('scavenges', 2); add(g, 'questClaim', 'supplies');
 g.startSchedule(); assert.equal(arrive(g).ok, false); assert.match(g.state.schedule.reason, /2\/5/);
 const credits = g.state.credits; g._count('scavenges', 3); run(g, 10);
 assert.equal(g.state.credits, credits + 35); assert.equal(g.state.schedule.completed, 1);
});

test('already accepted or manually claimed steps finish idempotently without another payout', () => {
 const g = game(); g.acceptQuest('supplies'); add(g, 'questAccept', 'supplies');
 g._count('scavenges', 5); g.claimQuest('supplies'); const credits = g.state.credits, pack = structuredClone(g.state.inventory);
 add(g, 'questClaim', 'supplies'); add(g, 'questClaim', 'supplies'); run(g);
 assert.equal(g.state.schedule.status, 'done'); assert.equal(g.state.credits, credits); assert.deepEqual(g.state.inventory, pack);
});

test('route planning is read-only, respects existing progress and appends atomically', () => {
 const g = game(); g.acceptQuest('supplies'); g.acceptContract('daily-supply'); g._count('scavenges', 7);
 const before = structuredClone(g.state); const r = g.getTaskRoutes().find(r => r.id === 'supplies');
 assert.deepEqual(g.state, before); assert.equal(r.steps.find(s => s.kind === 'scavenge').count, 5);
 assert.equal(r.steps.some(s => s.kind.endsWith('Accept')), false);
 for (let i = 0; i < 14; i++) add(g, 'return', '');
 const draft = structuredClone(g.state.schedule); assert.equal(g.addTaskRoute('supplies').ok, false); assert.deepEqual(g.state.schedule, draft);
 assert.equal(g.addTaskRoute('missing').ok, false);
});

test('production route pays actual ingredients, counts crafted units and returns to each NPC', () => {
 const g = game(); Object.assign(g.state.inventory, {scrap: 12, ration: 4});
 assert.equal(g.addTaskRoute('maker').ok, true); run(g);
 assert.equal(g.state.total.crafted, 4); assert.equal(g.state.quests.maker.claimed, true);
 assert.equal(g.state.contracts['daily-maker'].claimed, true); assert.equal(g.state.roomId, 'shelter');
 assert.equal(g.state.inventory.scrap, 4); assert.equal(g.state.inventory.ration, 3);
});

test('missing route ingredients pause without fabrication or unearned task rewards', () => {
 const g = game(); g.state.inventory.scrap = 0; g.addTaskRoute('maker'); run(g);
 assert.equal(g.state.schedule.status, 'paused'); assert.match(g.state.schedule.reason, /材料/);
 assert.equal(g.state.total.crafted, 0); assert.equal(g.state.quests.maker.claimed, false);
 assert.equal(g.state.contracts['daily-maker'].accepted, true);
});

test('real external kills satisfy a patrol route, with no time-based online kills', () => {
 const g = game(); g.addTaskRoute('patrol'); g.startSchedule(); arrive(g); g.advance(1.2); arrive(g); g.advance(1.2); arrive(g);
 g.advance(100, {externalCombat: true}); assert.equal(g.state.total.kills, 0); assert.equal(g.state.schedule.index, 2);
 for (let i = 0; i < 20; i++) g.rewardWorldKill({zone: 'outskirts', type: 'walker', eventId: 'task-route:' + i});
 g.advance(.01, {externalCombat: true}); arrive(g); g.advance(1.2); arrive(g); g.advance(1.2);
 assert.equal(g.state.schedule.status, 'done'); assert.equal(g.state.quests.patrol.claimed, true);
 assert.equal(g.state.contracts['daily-patrol'].claimed, true);
});

test('daily and weekly actions are pinned to the admission period, including saves and fresh drafts', () => {
 for (const id of ['daily-supply', 'weekly-elite']) {
  const g = game(), q = CONTRACTS.find(q => q.id === id); add(g, 'contractAccept', id);
  assert.equal(g.state.schedule.steps[0].periodKey, periodKey(q.period, NOW));
  const saved = g.exportSave(g._time); saved.savedAt = NOW + 8 * 86400000;
  const next = new MudGame({save: saved, now: saved.savedAt});
  assert.equal(next.startSchedule().ok, false); assert.equal(next.state.schedule.status, 'paused');
  assert.match(next.state.schedule.reason, /周期已刷新/); assert.equal(next.state.contracts[id]?.accepted || false, false);
 }
});

test('expiry during work suspends before further cycles or paying an old-period reward', () => {
 const g = new MudGame({now: Date.UTC(2026, 9, 27, 23, 59, 25), seed: 31}); g.addTaskRoute('supplies'); run(g, 300);
 assert.equal(g.state.schedule.status, 'paused'); assert.match(g.state.schedule.reason, /周期已刷新/);
 assert.equal(g.state.contracts['daily-supply'].claimed, false); assert.ok(g.state.total.scavenges < 12);
 assert.equal(g.state.quests.supplies.claimed, false);
 assert.equal(g.startSchedule().ok, false);
});

test('invalid task IDs, forged missing periods and unknown route fields cannot execute', () => {
 const g = game(); assert.equal(g.addScheduleStep({kind: 'questClaim', arg: 'constructor'}).ok, false);
 assert.equal(g.addScheduleStep(null).ok, false);
 assert.equal(normalizeStep({kind: 'contractClaim', arg: 'daily-supply', count: 1}), null);
 assert.equal(restoreSchedule({steps: [{kind: 'contractClaim', arg: 'daily-supply', count: 1}], status: 'running'}).steps.length, 0);
});

test('mid-claim reload retains timer and pays once; reward overflow uses the real depot', () => {
 const g = game(); g.acceptQuest('supplies'); g._count('scavenges', 5); g._add('scrap', 2000);
 add(g, 'questClaim', 'supplies'); g.startSchedule(); arrive(g); g.advance(.7);
 const before = g.state.credits, depot = g.getCarryStatus().waiting;
 const next = new MudGame({save: g.exportSave(g._time), now: g._time + 1000});
 assert.equal(next.state.schedule.status, 'done'); assert.equal(next.state.credits, before + 35);
 assert.ok(next.getCarryStatus().waiting > depot); assert.ok(next.getCarryStatus().weight <= next.getCarryStatus().capacity + 1e-8);
 const again = new MudGame({save: next.exportSave(next._time), now: next._time});
 assert.equal(again.state.credits, next.state.credits); assert.equal(again.getCarryStatus().waiting, next.getCarryStatus().waiting);
});

test('weekly reward claims use actual elite progress and remain single-use in the same period', () => {
 const g = game(); g.acceptContract('weekly-elite'); g._count('elites', 11); add(g, 'contractClaim', 'weekly-elite');
 g.startSchedule(); assert.equal(arrive(g).ok, false); assert.match(g.state.schedule.reason, /11\/12/);
 g._count('elites'); const before = g.state.credits; run(g, 10);
 assert.equal(g.state.credits, before + 160); assert.equal(g.state.inventory.core, 2);
 g.stopSchedule(); add(g, 'contractClaim', 'weekly-elite'); run(g, 10);
 assert.equal(g.state.credits, before + 160); assert.equal(g.state.inventory.core, 2);
});

test('period rollover during the final claim timer cannot award a previous-day completion', () => {
 const g = new MudGame({now: Date.UTC(2026, 9, 27, 23, 59, 59, 500), seed: 31});
 g.acceptContract('daily-supply'); g._count('scavenges', 12); add(g, 'contractClaim', 'daily-supply');
 g.startSchedule(); arrive(g); const credits = g.state.credits, pack = structuredClone(g.state.inventory);
 g.advance(1.2); assert.equal(g.state.schedule.status, 'paused');
 assert.match(g.state.schedule.reason, /周期已刷新/); assert.equal(g.state.credits, credits); assert.deepEqual(g.state.inventory, pack);
});

test('historical unaccepted kills cannot retroactively satisfy a newly planned daily route', () => {
 const g = game(); g._count('kills', 50); const route = g.getTaskRoutes().find(r => r.id === 'patrol');
 assert.equal(route.steps.find(s => s.kind === 'patrol').count, 20);
 g.addTaskRoute('patrol'); g.startSchedule(); arrive(g); g.advance(1.2); arrive(g); g.advance(1.2);
 assert.equal(g.state.quests.patrol.progress, 0); assert.equal(g.state.contracts['daily-patrol'].progress, 0);
});

test('route shortcuts reject duplicate pending commissions without growing or replacing the plan', () => {
 const g = game(); assert.equal(g.addTaskRoute('supplies').ok, true);
 const before = structuredClone(g.state.schedule); assert.equal(g.addTaskRoute('supplies').ok, false);
 assert.deepEqual(g.state.schedule, before); assert.match(g.getTaskRoutes()[0].reason, /已在未完成排程/);
 run(g); g.stopSchedule();
 const next = new MudGame({save: g.exportSave(g._time), now: NOW + 86400000});
 assert.equal(next.addTaskRoute('supplies').ok, true); assert.equal(next.state.schedule.steps.length, 3);
 assert.equal(next.state.schedule.steps.some(s => s.kind.startsWith('quest')), false);
});
