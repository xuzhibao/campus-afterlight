// Boot flow: reads the URL params (?seed=N / #N, ?new=1, ?autostart=1),
// creates the engine and the screens, loads the GLB assets behind the title
// screen, then hands everything to startGame. main.js is the thin entry that
// imports boot() and calls it with its startGame. Nothing runs at import
// time here, so the module stays importable outside the browser.

import { createEngine } from './core/engine.js';
import { loadAll } from './assets/loader.js';
import { createScreens } from './ui/screens.js';
import { readRecord } from './persistence.js';
import { DISTRICT_MODE } from './campus/district-map.js';
import { loadCampus } from './campus/map.js';

// Seed from ?seed=N or #N, or null when a random one should be rolled.
export function parseSeed(params) {
  const raw =
    params.get('seed') ??
    (window.location.hash ? window.location.hash.slice(1) : null);
  if (raw === null || raw === '') return null;
  const n = Number.parseInt(raw, 10);
  return Number.isNaN(n) ? null : n;
}

export function randomSeed() {
  return Math.floor(Math.random() * 2 ** 31);
}

// Small centered status line used while assets load (and for load errors).
export function showMessage(text) {
  const el = document.createElement('div');
  el.textContent = text;
  el.style.cssText =
    'position:fixed;inset:0;display:flex;align-items:center;justify-content:center;' +
    'color:#cfd8e3;font:16px/1.4 system-ui,sans-serif;pointer-events:none;z-index:200;';
  document.body.appendChild(el);
  return el;
}

export function boot({ startGame }) {
  const params = new URLSearchParams(window.location.search);
  const mapMode = params.get('map') === 'original' ? 'original' : params.get('district') === '1' ? DISTRICT_MODE : 'campus';
  const engine = createEngine(document.getElementById('game'), { crispCampus: mapMode !== 'original' });
  const screens = createScreens(document.getElementById('ui'));

  // Settle the combined load immediately, including failures before Start.
  const pending = Promise.all([loadAll(), mapMode !== 'original' ? loadCampus({district:mapMode===DISTRICT_MODE}) : null])
    .then(([assets, campus]) => ({ assets, campus }), error => ({ error }));

  const begin = () => {
    const loading = showMessage('正在加载场景…');
    pending
      .then(({ assets, campus, error }) => {
        if (error) throw error;
        startGame({ engine, screens, assets, params, campus, mapMode });
        loading.remove();
      })
      .catch((err) => {
        console.error(err);
        loading.textContent = '未能启动游戏，请刷新后重试。';
      });
  };

  // ?autostart=1 skips the title screen (headless tests); the title screen
  // lets the assets finish loading in the background meanwhile.
  if (params.has('autostart')) begin();
  else screens.showTitle(begin, readRecord(mapMode), mapMode !== 'original');
}
