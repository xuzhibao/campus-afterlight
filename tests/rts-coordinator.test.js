import test from 'node:test';
import assert from 'node:assert/strict';
import {
  QUALITY_PRESETS,
  createRtsCoordinator,
  findClosestProjected,
  normalizeQuality,
  selectInBox,
} from '../src/ember/rts/coordinator.js';
import { createRuntime, createWorld } from '../src/game/sim/campus-rts.js';

const stubMap = {
  route(_from, to) {
    return { status: 'complete', path: [{ x: to.x, z: to.z }] };
  },
};

function spyRuntime(runtime) {
  let observeCalls = 0;
  let advanceCalls = 0;
  return {
    get observeCalls() { return observeCalls; },
    get advanceCalls() { return advanceCalls; },
    submit: cmd => runtime.submit(cmd),
    advance: sec => {
      advanceCalls++;
      return runtime.advance(sec);
    },
    tick: () => runtime.tick(),
    observe: () => {
      observeCalls++;
      return runtime.observe();
    },
    snapshot: () => runtime.snapshot(),
    setPaused: v => runtime.setPaused(v),
  };
}

test('separates 20 Hz simulation from presentation and avoids idle redraws or sub-tick clones', () => {
  const real = createRuntime(stubMap, createWorld('test-idle'));
  const rt = spyRuntime(real);
  let draws = 0;
  let uiRenders = 0;

  const coord = createRtsCoordinator({
    runtime: rt,
    draw: () => {
      draws++;
      return { calls: 542, triangles: 90000, geometries: 120, textures: 24, pixelRatio: 1.5, modelMode: 'native' };
    },
    renderUi: () => { uiRenders++; },
    selection: new Set(['lin']),
    perfNow: () => 0,
  });

  // Constructor performs initial observation once.
  assert.equal(rt.observeCalls, 1);

  // First frame renders initial state without advancing simulation.
  const first = coord.step(0);
  assert.equal(first.steps, 0);
  assert.equal(first.drew, true);
  assert.equal(first.updatedUi, true);
  assert.equal(draws, 1);
  assert.equal(uiRenders, 1);
  assert.equal(rt.observeCalls, 1);

  // Sub-50ms frames must not clone observations, redraw, or update UI.
  const f1 = coord.step(16);
  const f2 = coord.step(32);
  assert.equal(f1.steps, 0);
  assert.equal(f2.steps, 0);
  assert.equal(rt.observeCalls, 1);
  assert.equal(draws, 1);
  assert.equal(uiRenders, 1);

  // Step 60 frames over 1 second (1000ms) while units are idle: exactly 20 ticks, 0 extra draws.
  for (let i = 3; i <= 60; i++) {
    coord.step((i * 1000) / 60);
  }
  assert.equal(real.snapshot().tick, 20);
  assert.equal(draws, 1);
  assert.equal(uiRenders, 1);
  assert.equal(coord.getDiagnostics().drawCalls, 542);
});

test('visibility transitions freeze simulation with zero background catch-up and pause presentation while hidden', () => {
  const real = createRuntime(stubMap, createWorld('test-visibility'));
  const rt = spyRuntime(real);
  let draws = 0;
  let uiRenders = 0;

  const coord = createRtsCoordinator({
    runtime: rt,
    draw: () => { draws++; },
    renderUi: () => { uiRenders++; },
    selection: new Set(['lin']),
    perfNow: () => 0,
  });

  coord.step(0);
  coord.step(50);
  coord.step(100);
  coord.step(150);
  coord.step(200);
  assert.equal(real.snapshot().tick, 4);

  const obsBeforeHide = rt.observeCalls;
  const drawsBeforeHide = draws;
  const uiBeforeHide = uiRenders;

  coord.setHidden(true);
  coord.step(1000);
  coord.step(30000);
  coord.step(60000);

  assert.equal(real.snapshot().tick, 4);
  assert.equal(rt.observeCalls, obsBeforeHide);
  assert.equal(draws, drawsBeforeHide);
  assert.equal(uiRenders, uiBeforeHide);

  // Returning to visible redraws cleanly with zero background catch-up ticks.
  coord.setHidden(false);
  const resume = coord.step(60500);
  assert.equal(resume.steps, 0);
  assert.equal(resume.drew, true);
  assert.equal(real.snapshot().tick, 4);

  // Normal 20 Hz stepping resumes after the first visible frame.
  const next = coord.step(60550);
  assert.equal(next.steps, 1);
  assert.equal(real.snapshot().tick, 5);
});

test('pause freezes world ticks while keeping selection, view changes, and command queuing responsive', () => {
  const real = createRuntime(stubMap, createWorld('test-pause'));
  const rt = spyRuntime(real);
  let draws = 0;
  let uiRenders = 0;

  const coord = createRtsCoordinator({
    runtime: rt,
    draw: () => { draws++; },
    renderUi: () => { uiRenders++; },
    selection: new Set(['lin']),
    perfNow: () => 0,
  });

  coord.step(0);
  coord.step(50);
  coord.step(100);
  assert.equal(real.snapshot().tick, 2);

  coord.setPaused(true);
  const pauseFrame = coord.step(150);
  assert.equal(pauseFrame.steps, 0);
  assert.equal(pauseFrame.drew, false);
  assert.equal(pauseFrame.updatedUi, true);

  const obsAtPause = rt.observeCalls;
  const drawsAtPause = draws;
  const uiAtPause = uiRenders;

  // Idle paused frames do zero work.
  coord.step(1000);
  coord.step(5000);
  assert.equal(real.snapshot().tick, 2);
  assert.equal(rt.observeCalls, obsAtPause);
  assert.equal(draws, drawsAtPause);
  assert.equal(uiRenders, uiAtPause);

  // Selecting another unit while paused immediately redraws and updates HUD.
  coord.setSelection(['qiao'], false);
  const selFrame = coord.step(5016);
  assert.equal(selFrame.steps, 0);
  assert.equal(selFrame.drew, true);
  assert.equal(selFrame.updatedUi, true);
  assert.equal(coord.getFocus(), 'qiao');

  // Panning/zooming while paused immediately redraws without churning UI.
  coord.markViewDirty();
  const panFrame = coord.step(5032);
  assert.equal(panFrame.steps, 0);
  assert.equal(panFrame.drew, true);
  assert.equal(panFrame.updatedUi, false);

  // Commands can be queued while paused without advancing ticks.
  const cmd = coord.submitCommand({ unitIds: ['qiao'], type: 'Search', target: { site: 'dining' }, queue: false });
  assert.equal(cmd.accepted, true);
  assert.equal(real.snapshot().tick, 2);

  // Unpausing causes no catch-up burst, then dispatches queued work on the next 50ms step.
  coord.setPaused(false);
  const unpauseFrame = coord.step(5200);
  assert.equal(unpauseFrame.steps, 0);
  assert.equal(real.snapshot().tick, 2);

  const moveFrame = coord.step(5250);
  assert.equal(moveFrame.steps, 1);
  assert.equal(moveFrame.drew, true);
  assert.equal(real.snapshot().tick, 3);
});

test('camera, quality, model load, and slow-render throttling never change authoritative world ticks or state', () => {
  const rtA = createRuntime(stubMap, createWorld('test-determinism'));
  const rtB = createRuntime(stubMap, createWorld('test-determinism'));

  const order = { unitIds: ['lin'], type: 'Search', target: { site: 'dining' }, queue: false };
  rtA.submit(order);
  rtB.submit(order);

  const coordA = createRtsCoordinator({
    runtime: rtA,
    draw: () => {},
    renderUi: () => {},
    selection: new Set(['lin']),
    quality: 'high',
    perfNow: () => 0,
  });

  let fakeClock = 0;
  let qualityCallbacks = [];
  const coordB = createRtsCoordinator({
    runtime: rtB,
    draw: () => {
      // Simulate heavy 180ms software-WebGL frame.
      fakeClock += 180;
      return { calls: 542, triangles: 120000, modelMode: 'native' };
    },
    renderUi: () => {},
    selection: new Set(['lin']),
    quality: 'high',
    perfNow: () => fakeClock,
    onQualityChange: q => qualityCallbacks.push(q),
  });

  for (let t = 0; t <= 2000; t += 50) {
    if (t === 200) coordB.setQuality('low');
    if (t === 400) coordB.markViewDirty();
    if (t === 700) coordB.markSceneDirty(true, { modelMode: 'native', modelLoadMs: 1240 });
    if (t === 1100) coordB.setQuality('medium');
    if (t === 1500) coordB.markViewDirty();
    coordA.step(t);
    coordB.step(t);
  }

  assert.deepEqual(rtA.snapshot(), rtB.snapshot());
  assert.equal(rtA.snapshot().tick, 40);
  assert.deepEqual(qualityCallbacks, ['low', 'medium']);

  const diagB = coordB.getDiagnostics();
  assert.ok(diagB.throttledRenders > 0, 'slow draws should trigger adaptive cadence pacing');
  assert.ok(diagB.renders < coordA.getDiagnostics().renders, 'throttled path should draw fewer frames');
  assert.equal(diagB.modelMode, 'native');
  assert.equal(diagB.modelLoadMs, 1240);
  assert.equal(diagB.lastRenderMs, 180);
});

test('input picking projects each entity exactly once and quality presets do not alter picking math', () => {
  const units = [
    { id: 'lin', x: 10, z: 20 },
    { id: 'qiao', x: 30, z: 40 },
    { id: 'yu', x: 100, z: 120 },
  ];
  const projectedCoords = {
    lin: { x: 100, y: 100 },
    qiao: { x: 112, y: 104 },
    yu: { x: 240, y: 210 },
  };

  let singleClickProjections = 0;
  const hit = findClosestProjected(units, { x: 110, y: 103 }, 16, u => {
    singleClickProjections++;
    return projectedCoords[u.id];
  });
  assert.equal(hit?.id, 'qiao');
  assert.equal(singleClickProjections, units.length);

  let missProjections = 0;
  const miss = findClosestProjected(units, { x: 10, y: 10 }, 16, u => {
    missProjections++;
    return projectedCoords[u.id];
  });
  assert.equal(miss, undefined);
  assert.equal(missProjections, units.length);

  // Reversed drag box corners still select exact entities with 1 projection per entity.
  let boxProjections = 0;
  const inBox = selectInBox(units, { x: 130, y: 120 }, { x: 90, y: 90 }, u => {
    boxProjections++;
    return projectedCoords[u.id];
  });
  assert.deepEqual(inBox, ['lin', 'qiao']);
  assert.equal(boxProjections, units.length);

  // Quality presets only govern pixelRatio and render cadence, never picking/selection outcomes.
  assert.deepEqual(Object.keys(QUALITY_PRESETS), ['low', 'medium', 'high']);
  assert.equal(normalizeQuality('LOW'), 'low');
  assert.equal(normalizeQuality('unknown', 'medium'), 'medium');
  for (const key of Object.keys(QUALITY_PRESETS)) {
    const picked = findClosestProjected(units, { x: 110, y: 103 }, 16, u => projectedCoords[u.id]);
    assert.equal(picked?.id, 'qiao', `quality ${key} must produce identical selection`);
  }
});

test('replaceRuntime preserves pause state and redraws loaded world without advancing ticks', () => {
  const rt1 = createRuntime(stubMap, createWorld('world-1'));
  let draws = 0;
  const coord = createRtsCoordinator({
    runtime: rt1,
    draw: () => { draws++; },
    renderUi: () => {},
    selection: new Set(['lin']),
    perfNow: () => 0,
  });

  coord.step(0);
  coord.setPaused(true);
  coord.step(50);

  const loadedWorld = createWorld('world-2');
  loadedWorld.units[0].x = 50;
  const rt2 = createRuntime(stubMap, loadedWorld);
  coord.replaceRuntime(rt2, { preservePaused: true });

  const afterLoad = coord.step(100);
  assert.equal(coord.isPaused(), true);
  assert.equal(afterLoad.steps, 0);
  assert.equal(afterLoad.drew, true);
  assert.equal(afterLoad.updatedUi, true);
  assert.equal(rt2.snapshot().tick, 0);
  assert.equal(draws, 2);
});

test('diagnostics exposes sanitized QA metrics without private fields', () => {
  const real = createRuntime(stubMap, createWorld('test-diag'));
  const coord = createRtsCoordinator({
    runtime: real,
    draw: () => ({ calls: 12, triangles: 400, geometries: 8, textures: 1, pixelRatio: 1, modelMode: 'fallback' }),
    renderUi: () => {},
    selection: new Set(['lin']),
    perfNow: () => 0,
  });

  coord.step(0);
  coord.recordQueryProjections(3);
  const diag = coord.getDiagnostics();

  assert.equal(diag.simTicks, 0);
  assert.equal(diag.renders, 1);
  assert.equal(diag.drawCalls, 12);
  assert.equal(diag.triangles, 400);
  assert.equal(diag.projectionCalls, 3);
  assert.equal(diag.lastQueryProjections, 3);

  for (const forbidden of ['userAgent', 'vendor', 'renderer', 'storage', 'url', 'save', 'localStorage']) {
    assert.equal(Object.hasOwn(diag, forbidden), false);
  }
});
