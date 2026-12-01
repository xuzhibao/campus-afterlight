export const SIM_STEP_SECONDS = 0.05;
export const MAX_FRAME_DT_SECONDS = 0.25;
export const DEFAULT_UI_INTERVAL_MS = 160;
const STEP_EPSILON = 1e-9;

export const QUALITY_PRESETS = Object.freeze({
  low: Object.freeze({ id: 'low', maxPixelRatio: 0.75, minRenderIntervalMs: 100 }),
  medium: Object.freeze({ id: 'medium', maxPixelRatio: 1.0, minRenderIntervalMs: 50 }),
  high: Object.freeze({ id: 'high', maxPixelRatio: 1.5, minRenderIntervalMs: 0 }),
});

export function normalizeQuality(value, fallback = 'high') {
  if (typeof value === 'string') {
    const key = value.trim().toLowerCase();
    if (Object.hasOwn(QUALITY_PRESETS, key)) return key;
  }
  return Object.hasOwn(QUALITY_PRESETS, fallback) ? fallback : 'high';
}

export function findClosestProjected(items, pointer, maxDistance, projectFn) {
  let best;
  let bestDist = Infinity;
  for (const item of items) {
    const screenPos = projectFn(item);
    const dist = Math.hypot(screenPos.x - pointer.x, screenPos.y - pointer.y);
    if (dist <= maxDistance && dist < bestDist) {
      bestDist = dist;
      best = item;
    }
  }
  return best;
}

export function selectInBox(items, a, b, projectFn) {
  const minX = Math.min(a.x, b.x);
  const maxX = Math.max(a.x, b.x);
  const minY = Math.min(a.y, b.y);
  const maxY = Math.max(a.y, b.y);
  const ids = [];
  for (const item of items) {
    const p = projectFn(item);
    if (p.x >= minX && p.x <= maxX && p.y >= minY && p.y <= maxY) {
      ids.push(item.id);
    }
  }
  return ids;
}

export function buildSceneSignature(observation, selection, viewRevision, quality, sceneRevision) {
  let key = `${viewRevision}|${quality}|${sceneRevision}`;
  const units = observation.units ?? [];
  for (let i = 0; i < units.length; i++) {
    const u = units[i];
    key += `|u:${u.id},${u.x},${u.z},${u.hp === 0 ? 1 : 0},${selection.has(u.id) ? 1 : 0}`;
  }
  const sites = observation.sites ?? [];
  for (let i = 0; i < sites.length; i++) {
    const s = sites[i];
    key += `|s:${s.id},${s.x},${s.z},${s.seen ? 1 : 0}`;
  }
  const foes = observation.encounter?.foes ?? [];
  for (let i = 0; i < foes.length; i++) {
    const f = foes[i];
    key += `|f:${f.id},${f.x},${f.z}`;
  }
  return key;
}

export function buildUiSignature(observation, selection, focus, drill) {
  const clockMinutes = Math.floor(observation.gameMinutes ?? 0) % 1440;
  const sites = observation.sites ?? [];
  const dining = sites.find(site => site.id === 'dining');
  const dorm = sites.find(site => site.id === 'dorm');
  const diningSeen = dining?.seen ? 1 : 0;
  const filterId = 'campus.quest.filter_core';
  const objectiveStock = `${dining?.items?.[filterId] ?? 0}:${dorm?.items?.[filterId] ?? 0}:${dorm?.items?.water ?? 0}:${observation.recovery?.[filterId] ?? 0}`;
  const recoveryCount = Object.keys(observation.recovery || {}).length;
  const encounterWon = observation.encounter?.won ? 1 : 0;
  const foeCount = observation.encounter?.foes?.length ?? 0;
  let key = `${clockMinutes}|${observation.paused ? 1 : 0}|${observation.purifier ? 1 : 0}|${diningSeen}|${objectiveStock}|${recoveryCount}|${drill ? 1 : 0}|${encounterWon}|${foeCount}|${focus}`;
  const units = observation.units ?? [];
  for (let i = 0; i < units.length; i++) {
    const u = units[i];
    const cargoEntries = Object.entries(u.cargo || {}).sort(([a], [b]) => a.localeCompare(b));
    let cargoKey = '';
    for (let j = 0; j < cargoEntries.length; j++) {
      cargoKey += `${cargoEntries[j][0]}:${cargoEntries[j][1]},`;
    }
    key += `|u:${u.id},${selection.has(u.id) ? 1 : 0},${u.hp ?? ''},${u.current ?? ''},${u.last ?? ''},${u.queued ?? 0},${cargoKey}`;
  }
  const log = observation.log ?? [];
  const start = Math.max(0, log.length - 5);
  for (let i = start; i < log.length; i++) {
    key += `|l:${log[i].tick}:${log[i].text}`;
  }
  const scan = observation.scan;
  if (scan) {
    key += `|scan:${scan.profile ?? ''}`;
    for (let i = 0; i < units.length; i++) {
      const id = units[i].id;
      const su = scan.units instanceof Map ? scan.units.get(id) : scan.units?.[id];
      if (su) {
        key += `|su:${id},${su.heat ?? ''},${su.los ? 1 : 0},${su.warned ? 1 : 0},${su.slowed ? 1 : 0}`;
      }
    }
  }
  return key;
}

export function createRtsCoordinator({
  runtime: initialRuntime,
  draw,
  renderUi,
  selection = new Set(),
  focus: initialFocus = 'lin',
  drill = false,
  quality: initialQuality = 'high',
  hidden: initialHidden = false,
  modelMode: initialModelMode = 'fallback',
  uiIntervalMs = DEFAULT_UI_INTERVAL_MS,
  renderCooldownMultiplier = 1.25,
  maxRenderCooldownMs = 350,
  perfNow = () => (typeof performance !== 'undefined' ? performance.now() : Date.now()),
  onQualityChange = null,
}) {
  let runtime = initialRuntime;
  let focus = initialFocus;
  let quality = normalizeQuality(initialQuality, 'high');
  let hidden = Boolean(initialHidden);
  let lastNowMs = null;
  let lastStepNowMs = null;
  let simAccumulator = 0;

  let cachedObservation = null;
  let observationStale = true;
  let pendingSceneCheck = true;
  let pendingUiCheck = true;
  let sceneDirty = true;
  let uiDirty = true;
  let urgentRender = true;
  let viewRevision = 0;
  let sceneRevision = 0;
  let lastDrawnVisualKey = null;
  let lastUiKey = null;
  let lastUiMs = -Infinity;
  let nextRenderAllowedMs = -Infinity;

  let simTicks = 0;
  let simStepsLastFrame = 0;
  let rafFrames = 0;
  let observeCalls = 0;
  let renders = 0;
  let skippedRenders = 0;
  let throttledRenders = 0;
  let uiUpdates = 0;
  let skippedUiUpdates = 0;
  let lastRenderMs = 0;
  let maxRenderMs = 0;
  const recentRenderMs = [];
  const recentRenderTimestamps = [];
  let lastDrawCalls = 0;
  let lastTriangles = 0;
  let geometries = 0;
  let textures = 0;
  let pixelRatio = QUALITY_PRESETS[quality].maxPixelRatio;
  let modelMode = initialModelMode;
  let modelLoadMs = null;
  let projectionCalls = 0;
  let lastQueryProjections = 0;

  function getObservation() {
    if (observationStale || !cachedObservation) {
      cachedObservation = runtime.observe();
      observeCalls++;
      observationStale = false;
    }
    return cachedObservation;
  }

  let paused = Boolean(getObservation().paused);

  function setHidden(nextHidden) {
    const next = Boolean(nextHidden);
    if (next === hidden) return;
    hidden = next;
    lastNowMs = null;
    simAccumulator = 0;
    if (!hidden) {
      lastDrawnVisualKey = null;
      sceneDirty = true;
      uiDirty = true;
      urgentRender = true;
      pendingSceneCheck = true;
      pendingUiCheck = true;
    }
  }

  function setPaused(nextPaused) {
    const next = Boolean(nextPaused);
    runtime.setPaused(next);
    paused = next;
    lastNowMs = null;
    simAccumulator = 0;
    observationStale = true;
    uiDirty = true;
    pendingUiCheck = true;
  }

  function togglePaused() {
    setPaused(!paused);
    return paused;
  }

  function setSelection(ids, extend = false) {
    if (!extend) selection.clear();
    for (const id of ids) {
      if (selection.has(id)) selection.delete(id);
      else selection.add(id);
    }
    if (ids.length) focus = ids[0];
    sceneDirty = true;
    uiDirty = true;
    urgentRender = true;
    pendingSceneCheck = true;
    pendingUiCheck = true;
    return { selection, focus };
  }

  function markViewDirty() {
    viewRevision++;
    sceneDirty = true;
    urgentRender = true;
    pendingSceneCheck = true;
  }

  function markSceneDirty(urgent = true, modelInfo = null) {
    if (modelInfo && typeof modelInfo === 'object') {
      if (typeof modelInfo.modelMode === 'string') modelMode = modelInfo.modelMode;
      if (Number.isFinite(modelInfo.modelLoadMs)) modelLoadMs = modelInfo.modelLoadMs;
    }
    sceneRevision++;
    sceneDirty = true;
    pendingSceneCheck = true;
    if (urgent) urgentRender = true;
  }

  function markUiDirty() {
    uiDirty = true;
    pendingUiCheck = true;
  }

  function setQuality(nextQuality) {
    const normalized = normalizeQuality(nextQuality, quality);
    if (normalized === quality) return quality;
    quality = normalized;
    pixelRatio = QUALITY_PRESETS[quality].maxPixelRatio;
    viewRevision++;
    sceneDirty = true;
    urgentRender = true;
    pendingSceneCheck = true;
    onQualityChange?.(quality);
    return quality;
  }

  function submitCommand(command) {
    const result = runtime.submit(command);
    if (result?.accepted) {
      uiDirty = true;
      pendingUiCheck = true;
    }
    return result;
  }

  function replaceRuntime(nextRuntime, { preservePaused = true } = {}) {
    const nextPaused = preservePaused ? (paused || hidden) : false;
    runtime = nextRuntime;
    runtime.setPaused(nextPaused);
    paused = nextPaused;
    lastNowMs = null;
    simAccumulator = 0;
    cachedObservation = null;
    observationStale = true;
    lastDrawnVisualKey = null;
    lastUiKey = null;
    sceneDirty = true;
    uiDirty = true;
    urgentRender = true;
    pendingSceneCheck = true;
    pendingUiCheck = true;
  }

  function snapshot() {
    return runtime.snapshot();
  }

  function recordQueryProjections(count) {
    if (!Number.isFinite(count) || count < 0) return;
    projectionCalls += count;
    lastQueryProjections = count;
  }

  function step(nowMs) {
    rafFrames++;
    lastStepNowMs = nowMs;

    // 1. Authoritative 20 Hz simulation phase (isolated from presentation/camera/quality).
    let steps = 0;
    if (hidden || paused) {
      lastNowMs = null;
      simAccumulator = 0;
    } else {
      if (lastNowMs !== null) {
        const dtSeconds = Math.max(0, (nowMs - lastNowMs) / 1000);
        simAccumulator += Math.min(dtSeconds, MAX_FRAME_DT_SECONDS);
        while (simAccumulator + STEP_EPSILON >= SIM_STEP_SECONDS) {
          simAccumulator = Math.max(0, simAccumulator - SIM_STEP_SECONDS);
          runtime.advance(SIM_STEP_SECONDS);
          steps++;
        }
      }
      lastNowMs = nowMs;
    }
    simTicks += steps;
    simStepsLastFrame = steps;
    if (steps > 0) {
      observationStale = true;
      pendingSceneCheck = true;
      pendingUiCheck = true;
    }

    // 2. Hidden tab suppresses observation cloning, WebGL drawing, and DOM updates.
    if (hidden) {
      skippedRenders++;
      skippedUiUpdates++;
      return { steps, drew: false, updatedUi: false, observed: false };
    }

    // 3. Decide whether presentation work needs to inspect state this frame.
    const canRenderContinuous = nowMs >= nextRenderAllowedMs;
    const wantRenderCheck = sceneDirty || urgentRender || (pendingSceneCheck && canRenderContinuous);
    const wantUiCheck = uiDirty || (pendingUiCheck && (nowMs - lastUiMs >= uiIntervalMs));

    if (!wantRenderCheck && !wantUiCheck) {
      if (pendingSceneCheck && !canRenderContinuous) throttledRenders++;
      skippedRenders++;
      skippedUiUpdates++;
      return { steps, drew: false, updatedUi: false, observed: false };
    }

    const beforeObserve = observeCalls;
    const obs = getObservation();
    const observed = observeCalls > beforeObserve;

    // 4. 3D scene presentation phase.
    let drew = false;
    if (wantRenderCheck) {
      const visualKey = buildSceneSignature(obs, selection, viewRevision, quality, sceneRevision);
      const visualChanged = visualKey !== lastDrawnVisualKey;
      if (visualChanged) {
        if (urgentRender || canRenderContinuous) {
          const t0 = perfNow();
          const stats = draw(obs, selection);
          const t1 = perfNow();
          const renderMs = Math.max(0, t1 - t0);
          lastDrawnVisualKey = visualKey;
          sceneDirty = false;
          urgentRender = false;
          pendingSceneCheck = false;
          drew = true;
          renders++;
          lastRenderMs = renderMs;
          if (renderMs > maxRenderMs) maxRenderMs = renderMs;
          recentRenderMs.push(renderMs);
          if (recentRenderMs.length > 20) recentRenderMs.shift();
          recentRenderTimestamps.push(nowMs);
          while (recentRenderTimestamps.length > 0 && nowMs - recentRenderTimestamps[0] > 1000) {
            recentRenderTimestamps.shift();
          }
          if (stats && typeof stats === 'object') {
            if (Number.isFinite(stats.calls)) lastDrawCalls = stats.calls;
            if (Number.isFinite(stats.triangles)) lastTriangles = stats.triangles;
            if (Number.isFinite(stats.geometries)) geometries = stats.geometries;
            if (Number.isFinite(stats.textures)) textures = stats.textures;
            if (Number.isFinite(stats.pixelRatio)) pixelRatio = stats.pixelRatio;
            if (typeof stats.modelMode === 'string') modelMode = stats.modelMode;
          }
          const preset = QUALITY_PRESETS[quality];
          const adaptiveCooldown = Math.min(
            maxRenderCooldownMs,
            Math.max(preset.minRenderIntervalMs, renderMs * renderCooldownMultiplier),
          );
          nextRenderAllowedMs = nowMs + renderMs + adaptiveCooldown;
        } else {
          throttledRenders++;
          skippedRenders++;
        }
      } else {
        sceneDirty = false;
        urgentRender = false;
        pendingSceneCheck = false;
        skippedRenders++;
      }
    } else {
      if (pendingSceneCheck && !canRenderContinuous) throttledRenders++;
      skippedRenders++;
    }

    // 5. DOM HUD presentation phase.
    let updatedUi = false;
    if (wantUiCheck) {
      const uiKey = buildUiSignature(obs, selection, focus, drill);
      if (uiKey !== lastUiKey) {
        renderUi(obs, selection, focus);
        lastUiKey = uiKey;
        updatedUi = true;
        uiUpdates++;
      } else {
        skippedUiUpdates++;
      }
      lastUiMs = nowMs;
      uiDirty = false;
      pendingUiCheck = false;
    } else {
      skippedUiUpdates++;
    }

    return { steps, drew, updatedUi, observed };
  }

  function getDiagnostics() {
    let avgRenderMs = 0;
    if (recentRenderMs.length) {
      let total = 0;
      for (let i = 0; i < recentRenderMs.length; i++) total += recentRenderMs[i];
      avgRenderMs = Math.round((total / recentRenderMs.length) * 100) / 100;
    }
    let renderCadenceHz = 0;
    if (lastStepNowMs !== null) {
      for (let i = recentRenderTimestamps.length - 1; i >= 0; i--) {
        const age = lastStepNowMs - recentRenderTimestamps[i];
        if (age >= 0 && age <= 1000) renderCadenceHz++;
        else if (age > 1000) break;
      }
    }
    return {
      simTicks,
      simStepsLastFrame,
      rafFrames,
      observeCalls,
      renders,
      skippedRenders,
      throttledRenders,
      uiUpdates,
      skippedUiUpdates,
      lastRenderMs: Math.round(lastRenderMs * 100) / 100,
      avgRenderMs,
      maxRenderMs: Math.round(maxRenderMs * 100) / 100,
      renderCadenceHz,
      drawCalls: lastDrawCalls,
      triangles: lastTriangles,
      geometries,
      textures,
      pixelRatio,
      quality,
      modelMode,
      modelLoadMs,
      paused,
      hidden,
      projectionCalls,
      lastQueryProjections,
    };
  }

  return {
    step,
    getObservation,
    isPaused: () => paused,
    isHidden: () => hidden,
    getQuality: () => quality,
    getFocus: () => focus,
    setHidden,
    setPaused,
    togglePaused,
    setSelection,
    markViewDirty,
    markSceneDirty,
    markUiDirty,
    setQuality,
    submitCommand,
    replaceRuntime,
    snapshot,
    recordQueryProjections,
    getDiagnostics,
  };
}
