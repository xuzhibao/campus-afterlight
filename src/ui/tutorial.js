// First-run tutorial: a small non-blocking hint card anchored above the
// bottom build menu. It walks a brand-new colony through the first day —
// camera, first beds, food & water, worker assignment, night prep — purely
// by watching state deltas and the drained events (read-only: nothing here
// touches the sim, and the game never pauses). Shown once ever: the
// 'cbs-tutorial-seen' localStorage flag is written when the last step is
// reached or the player skips, so a later ?new=1 run does not show it again.
// No DOM access at import time — everything is built inside
// createTutorial().

import { BUILDING_DEFS } from '../buildings/definitions.js';

const SEEN_KEY = 'cbs-tutorial-seen';
const CAMERA_STEP_SECONDS = 8; // step 1 also closes on the first camera input
const GOODBYE_SECONDS = 6; // how long the closing 'Good luck!' card stays up

/** True once the tutorial has been completed or skipped on this browser. */
export function tutorialSeen(campus = false) {
  try {
    return localStorage.getItem(campus ? SEEN_KEY + '-campus' : SEEN_KEY) === '1';
  } catch {
    // Storage unavailable: don't nag every session — treat it as seen.
    return true;
  }
}

function markTutorialSeen(campus = false) {
  try {
    localStorage.setItem(campus ? SEEN_KEY + '-campus' : SEEN_KEY, '1');
  } catch {
    // Storage unavailable: the flag just won't persist.
  }
}

function h(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

/**
 * Creates the tutorial card inside `root` (the #ui overlay div).
 *
 * @param {HTMLElement} root
 * @returns {{
 *   update: (dt: number, state: object, cameraInput?: boolean) => void,
 *   onEvents: (events: Array<object>) => void,
 *   el: HTMLElement,
 * }}
 * update(dt, state, cameraInput) is meant to be called once per frame with
 * real (unscaled) dt; cameraInput tells whether the player panned/rotated/
 * zoomed the camera this frame. onEvents receives the events drained from
 * state.events (see drainEvents in main.js).
 */
export function createTutorial(root, { campus = false } = {}) {
  // Building names follow BUILDING_DEFS, so the card always matches the
  // build menu labels.
  const defName = (id, fallback) => BUILDING_DEFS[id]?.name ?? fallback;

  const steps = campus ? [
    '这里是校园避难所。用 WASD 平移、滚轮缩放、Q / E 旋转。准备好了再开工，也可以按顶部暂停键慢慢看。',
    '先安置床位。在「居住」选帐篷，点击一块绿色地面建造。按 Esc 取消放置。',
    '粮食和水在持续消耗。打开「生存补给」，建菜园和水井。红色预览表示不能建造；水井尽量靠近水源。',
    '有建筑不等于有产出。点顶部工人按钮，或点一座建筑，再点「+」派工。看看顶部的粮食和水是不是还在净减少。',
    '入夜前请准备防线。用木栅栏挡住来路；有电再建瞭望塔。不要把自己堵在避难所里。',
    '现在可以见机行动：外勤面板能让队员驻守或返回，也能开启可选的撤离任务。不撤离就继续生存。',
  ] : [
    `👋 Welcome! This is your colony. Move the camera with WASD, zoom with the mouse wheel, rotate with Q / E.`,
    `Your survivors need beds: build a ${defName('tent', 'Tent')} or a ${defName('house', 'House')} from the menu below.`,
    `Now secure the supplies: build a food source (like a ${defName('garden', 'Garden')} or a ${defName('farm', 'Farm')}) and a ${defName('well', 'Well')}.`,
    `Buildings only work with staff: open the 👷 panel in the top bar, or select a building and use +/−, to assign workers.`,
    `At night the zombies come. Raise walls (${defName('palisade', 'Palisade')}) and a ${defName('tower', 'Watch Tower')} — and keep the grid powered (${defName('solar', 'Solar Panel')}, ${defName('wind', 'Wind Turbine')}, ${defName('generator', 'Generator')}).`,
    `🍀 Good luck! Survive as many nights as you can.`,
  ];

  let index = 0;
  let stepTime = 0;
  let done = false;
  let sawBuild = false; // upstream tutorial advances on any first build

  const rootEl = h('div', campus ? 'tutorial tutorial--campus' : 'tutorial');
  const card = h('div', 'tutorial-card');
  const stepEl = h('div', 'tutorial-step');
  const textEl = h('div', 'tutorial-text');
  const skipBtn = h('button', 'tutorial-skip', campus ? '跳过教学' : 'Skip tutorial');
  skipBtn.type = 'button';
  card.append(stepEl, textEl, skipBtn);
  rootEl.appendChild(card);
  root.appendChild(rootEl);

  function render() {
    stepEl.textContent = campus ? `上手 ${index + 1} / ${steps.length}` : `Step ${index + 1} / ${steps.length}`;
    textEl.textContent = steps[index];
  }

  function dismiss(persist) {
    done = true;
    rootEl.remove();
    if (persist) markTutorialSeen(campus);
  }

  skipBtn.addEventListener('click', () => dismiss(true));

  const hasFoodSource = (state) =>
    state.buildings.some((b) => (BUILDING_DEFS[b.defId]?.produces?.food ?? 0) > 0);
  const hasWell = (state) => state.buildings.some((b) => b.defId === 'well');

  function stepComplete(state, cameraInput) {
    switch (index) {
      case 0: // welcome + camera: a few seconds or the first camera input
        return cameraInput || stepTime >= CAMERA_STEP_SECONDS;
      case 1: // first building placed
        return campus
          ? state.buildings.some((b) => ['tent', 'shack', 'house'].includes(b.defId))
          : sawBuild;
      case 2: // a food source and a well standing
        return hasFoodSource(state) && hasWell(state);
      case 3: // any building staffed
        return state.buildings.some((b) => b.workers.length > 0);
      case 4: // the first night has started
        return state.phase === 'night';
      default: // closing card: a few seconds, then it goes away by itself
        return stepTime >= GOODBYE_SECONDS;
    }
  }

  /** Advances the step machine; called once per frame with real dt. */
  function update(dt, state, cameraInput = false) {
    if (done) return;
    if (state.gameOver) {
      dismiss(false); // run over: no flag, the next fresh game shows it again
      return;
    }
    stepTime += dt;
    if (!stepComplete(state, cameraInput)) return;
    if (index === steps.length - 1) {
      dismiss(false); // the flag was written when the closing card appeared
      return;
    }
    index += 1;
    stepTime = 0;
    render();
    if (index === steps.length - 1) markTutorialSeen(campus); // tutorial completed
  }

  /** Observes the events drained from state.events (see main.js). */
  function onEvents(events) {
    if (done) return;
    for (const e of events) {
      if (e.type === 'build') sawBuild = true;
    }
  }

  render();
  return { update, onEvents, el: rootEl };
}
