# Campus RTS Native GLB Presentation & QA Guide

## Architecture Summary

The RTS client splits authoritative simulation from presentation across `src/ember/rts/coordinator.js`, `src/ember/rts/hud.js`, `src/ember/rts/scene.js`, and `src/ember/rts/entry.js`:

- **Authoritative 20 Hz simulation (`STEP_SECONDS = 0.05`, clamp `0.25s`):** Driven purely from frame timestamps, visibility state, and pause state. Camera pan/zoom, viewport resizes, render cadence throttling, and rendering quality changes never alter simulation stepping.
- **Dirty-driven presentation:** `runtime.observe()` is skipped on sub-tick, paused, and hidden frames when no presentation check is required. WebGL redraws are skipped when the visual signature (unit positions/down-state/selection, site visibility, visible foes, view/camera/quality, model mode) has not changed.
- **Adaptive render cadence:** Continuous simulation motion respects a per-quality minimum render interval plus an adaptive cooldown scaled to recent WebGL frame duration (`lastRenderMs * 1.25`, capped at `350ms`) so heavy software-WebGL frames leave main-thread headroom for input and 20 Hz stepping. Discrete user interactions (selection, pan/zoom, quality change, model load, tab restore) render urgently.
- **Static GLB optimization:** Once the native campus GLB finishes loading, static campus scene nodes freeze `matrixAutoUpdate = false` with `frustumCulled = true` and shadows disabled. Original campus GLB remains the primary map; the lightweight blockout remains only as the pre-load / error fallback.
- **Stable keyed DOM & single-projection picking:** Crew buttons, order buttons, and log rows reuse stable DOM elements and diff values before writing. Pointer clicks, box drags, and right-click commands sync viewport once per query and project each candidate entity once.

## Quality Settings & Diagnostics

- **Quality presets (`?quality=low|medium|high`):**
  - `low`: `maxPixelRatio: 0.75`, `minRenderIntervalMs: 100`, WebGL antialias disabled when explicitly requested.
  - `medium`: `maxPixelRatio: 1.0`, `minRenderIntervalMs: 50`.
  - `high`: `maxPixelRatio: 1.5`, `minRenderIntervalMs: 0`.
  - When no `quality` query param is set, software WebGL renderers default to `low` pixelRatio/cadence automatically and hardware GPUs default to `high`.
  - Screen/world picking uses CSS viewport dimensions and the orthographic camera frustum, so selection outcomes are identical across quality settings.
- **QA diagnostics (no permanent debug overlay by default):**
  - Read-only console handle: `window.__campusRts.getDiagnostics()` returns `simTicks`, `rafFrames`, `observeCalls`, `renders`, `skippedRenders`, `throttledRenders`, `uiUpdates`, `skippedUiUpdates`, `lastRenderMs`, `avgRenderMs`, `maxRenderMs`, `renderCadenceHz`, `drawCalls`, `triangles`, `geometries`, `textures`, `pixelRatio`, `quality`, `modelMode`, `modelLoadMs`, `paused`, `hidden`, `projectionCalls`, `lastQueryProjections`. No private data or raw GPU vendor strings are exposed.
  - Runtime quality toggle for QA: `window.__campusRts.setQuality('low' | 'medium' | 'high')`.
  - Opt-in live overlay: append `?debug=1` to `campus-rts.html`.

## Manual Browser QA Steps

1. **Native campus mount & idle behavior (software WebGL and hardware WebGL):**
   - Open `campus-rts.html` (and optionally `campus-rts.html?debug=1` for live counters).
   - Confirm `#map-status` transitions from loading to `原始校园模型已载入` and `window.__campusRts.getDiagnostics().modelMode === 'native'`.
   - Wait 3–5 seconds without moving units or camera: verify `simTicks` continues advancing at 20 Hz while `renders` stops increasing (`skippedRenders` increases, `renderCadenceHz` drops to `0`).
2. **Full peaceful logistics flow on native campus:**
   - Click `搜索食堂` (or right-click dining site) and measure responsiveness through search, haul (`运回滤芯`), install (`安装净水器`), and purify (`净水一份`).
   - Record `lastRenderMs`, `avgRenderMs`, `drawCalls`, `triangles`, and `throttledRenders` from `window.__campusRts.getDiagnostics()`.
3. **Pause responsiveness:**
   - Press `Space` or click `暂停`. Verify `simTicks` freezes.
   - Click different crew members, drag a selection box, zoom with wheel, and pan with arrow keys. Confirm selection rings, HUD selection state, and camera respond immediately while `simTicks` stays frozen.
   - Queue a command while paused (`暂停中，命令已排队。`), then resume and verify the command dispatches cleanly with no catch-up burst.
4. **Hidden-tab freeze & no background catch-up:**
   - Note `simTicks`, switch to another browser tab for 10+ seconds, then switch back.
   - Confirm `simTicks` did not jump forward during the hidden interval and resumes smoothly at 20 Hz.
5. **Quality invariance of selection:**
   - Pause the game, select a unit at a known screen point under `window.__campusRts.setQuality('high')`, then switch to `'low'` and `'medium'` and repeat the same click/box select.
   - Confirm identical selection outcomes and `lastQueryProjections === 3` for a 3-unit click/box query.
6. **Fallback & encounter parity:**
   - Verify offline/missing-GLB fallback still displays the coordinate blockout (`原始模型未载入，当前使用原坐标建筑示意`) and completes the logistics flow.
   - Open `campus-rts.html?encounter=1` and verify drill mode isolation and right-click / `近战一击` targeting remain intact.
   - Verify legacy RPG entry (`./index.html`) and RTS save/load (`存档` / `读档`) remain untouched.

## Trade-offs

- **Adaptive render throttling on slow GPUs:** Under software WebGL where rendering 542 native GLB primitives takes hundreds of milliseconds, visual motion intentionally steps at a lower render cadence (up to ~350ms cooldown between continuous motion frames) rather than saturating the main thread. Authoritative 20 Hz simulation and discrete input responsiveness take priority over continuous visual frame rate.
- **No geometry decimation or fallback substitution in this batch:** The native 39 MB / 542-primitive GLB is rendered intact; draw-call count per rendered frame stays governed by the source asset until an explicit asset-pipeline optimization batch merges static materials/meshes.
- **No simulation runtime modifications:** `src/game/sim/campus-rts.js` is untouched, so periodic `runtime.observe()` checks during active simulation ticks still allocate an observation snapshot when presentation checks are due; sub-tick, paused, hidden, and throttled frames skip `observe()` entirely.

## Verification against the original asset

The original 39,471,100-byte campus GLB was checked against the tracked Git blob and not modified. A real Chromium/WebGL run on the new presentation layer completed selection, a paused Search command, physical pickup, mid-haul save/reload, delivery, installation, and water production on the original campus, with isolated saves and no page errors. Node: 467 passed (including 7 coordinator tests). Vite built all three entries while preserving an existing output sentinel.

For a 5-second idle check in software WebGL at 1200×730 and **DPR 1**, the prior branch had 22 sampled rAF intervals, p95 966.7 ms. The new branch with explicit High / pixel ratio 1 had 298 samples, p95 16.7 ms, and only 3 total scene renders including initial load. Its last actual draw took 198.6 ms and issued 535 draw calls. The reduction comes from avoiding unnecessary work, not from reducing the original asset. The p95 is an idle browser-callback measurement, not moving-scene GPU time or proof of the target-device budget. One short run per condition is not a hardware performance claim.

The optional original-GLB drill also passed health loss, attack, isolated drill save, reload, and defeat in Chromium.
