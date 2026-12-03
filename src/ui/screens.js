// Fullscreen title, defeat, optional campus victory, and confirmations.
// Only one screen is visible at a time; the overlay sits above the rest of the UI
// (z-index) and re-enables pointer events. No DOM access at import time.

const TITLE = '最后的避难所';

const INSTRUCTIONS = [
  ['WASD', '移动镜头'],
  ['鼠标滚轮', '缩放镜头'],
  ['Q / E', '旋转镜头'],
  ['鼠标左键', '建造'],
  ['R', '旋转建筑'],
  ['Esc', '取消'],
];

function h(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

/**
 * Creates the screen manager inside `root` (the #ui overlay div).
 *
 * @param {HTMLElement} root
 * @returns {{
 *   showTitle: (onStart?: () => void, record?: number, campus?: boolean) => void,
 *   showDefeat: (stats?: object, onRestart?: () => void) => void,
 *   showVictory: (stats?: object, onRestart?: () => void) => void,
 *   showConfirm: (opts?: object, onConfirm?: () => void, onCancel?: () => void) => void,
 *   hide: () => void,
 * }}
 * `stats` accepts English or Italian keys: days/giorni, kills/uccisioni,
 * survivors/sopravvissuti; an optional `record` (best nights survived) is
 * shown next to the run score. `record` in showTitle adds a best-run line
 * when greater than zero.
 */
export function createScreens(root) {
  let overlay = null;

  /** Removes the current screen, if any. */
  function hide() {
    if (overlay) {
      overlay.remove();
      overlay = null;
    }
  }

  function open() {
    hide();
    overlay = h('div', 'screen-overlay');
    root.appendChild(overlay);
    return overlay;
  }

  // Button that hides the screen and then fires the handler.
  function makeButton(label, onClick) {
    const btn = h('button', 'screen-btn', label);
    btn.type = 'button';
    btn.addEventListener('click', () => {
      hide();
      onClick?.();
    });
    return btn;
  }

  function statsGrid(stats = {}) {
    const days = stats.days ?? stats.giorni ?? 0;
    const kills = stats.kills ?? stats.uccisioni ?? 0;
    const survivors = stats.survivors ?? stats.sopravvissuti ?? 0;
    const rows = [
      ['天数', days],
      ['击倒', kills],
      ['幸存者', survivors],
    ];
    if (stats.reputation != null) rows.push(['声望', stats.reputation]);
    const grid = h('div', 'screen-stats');
    for (const [label, value] of rows) {
      const stat = h('div', 'screen-stat');
      stat.append(
        h('span', 'screen-stat-label', label),
        h('span', 'screen-stat-value', String(value))
      );
      grid.appendChild(stat);
    }
    return grid;
  }

  /** Title screen: name, tagline, controls, objective and start button. */
  function showTitle(onStart, record = 0, campus = false) {
    const o = open();
    const panel = h('div', 'screen-panel');
    panel.append(
      h('h1', 'screen-title', campus ? '余烬校园' : TITLE),
      h(
        'p',
        'screen-subtitle',
        campus ? '校园各处都已停摆。白天整备，夜里守住避难所。'
          : '城市已经沦陷。建造避难所，抵挡夜间的尸群。'
      )
    );
    const box = h('div', 'screen-instructions');
    for (const [key, action] of INSTRUCTIONS) {
      const row = h('div', 'screen-instruction');
      row.append(h('span', 'screen-key', key), h('span', null, action));
      box.appendChild(row);
    }
    panel.appendChild(box);
    panel.appendChild(
      h('p', 'screen-goal', campus ? '目标：尽可能生存，也可在队员面板选择撤离。' : '目标：尽可能生存下去。')
    );
    if (record > 0) {
      panel.appendChild(
        h('p', 'screen-record', `最长生存：${record} 个夜晚`)
      );
    }
    panel.appendChild(makeButton(campus ? '开始游戏' : '开始游戏', onStart));
    o.appendChild(panel);
  }

  function endScreen({ title, subtitle, titleClass, debrief = [], restartLabel = '再玩一局' }, stats, onRestart) {
    const o = open();
    const panel = h('div', 'screen-panel');
    panel.append(
      h('h1', `screen-title ${titleClass}`, title),
      h('p', 'screen-subtitle', subtitle),
      statsGrid(stats),
      ...debrief.map(line => h('p', 'screen-subtitle screen-debrief', line)),
      makeButton(restartLabel, onRestart)
    );
    o.appendChild(panel);
  }

  /** Defeat screen: nights survived as the run score, plus a restart button. */
  function showDefeat(stats, onRestart) {
    const days = stats?.days ?? stats?.giorni ?? 1;
    const nights = Math.max(0, days - 1); // the night you die on is not survived
    const record = stats?.record ?? null;
    const score =
      record != null
        ? `撑过 ${nights} 个夜晚，最高纪录 ${record} 个夜晚。`
        : `撑过 ${nights} 个夜晚。`;
    endScreen(
      {
        title: '避难所失守',
        subtitle: `${score}`,
        titleClass: 'screen-title--defeat',
      },
      stats,
      onRestart
    );
  }


  function showVictory(stats, onRestart) {
    const mission = stats?.evacuation;
    const debrief = [];
    if (mission?.signalDay > 0) debrief.push('第 ' + mission.signalDay + ' 夜收到救援回复');
    if (mission?.carrierId && mission?.escortId) {
      debrief.push('运输员 #' + mission.carrierId + '  ·  护送员 #' + mission.escortId);
    }
    endScreen({
      debrief,
      title: '外勤队成功撤离',
      subtitle: '运输员和护送队员携补给抵达，已登上北侧救援车辆。',
      titleClass: 'screen-title--evacuated',
      restartLabel: '开始新的一局',
    }, stats, onRestart);
  }

  /**
   * Confirmation dialog: title, message and confirm/cancel buttons. Both
   * buttons close the overlay and then fire their handler. `opts` accepts
   * title, message, confirmLabel and cancelLabel.
   */
  function showConfirm(
    { title, message, confirmLabel = '确认', cancelLabel = '取消' } = {},
    onConfirm,
    onCancel
  ) {
    const o = open();
    const panel = h('div', 'screen-panel');
    panel.append(
      h('h1', 'screen-title', title),
      h('p', 'screen-subtitle', message),
      makeButton(confirmLabel, onConfirm),
      makeButton(cancelLabel, onCancel)
    );
    o.appendChild(panel);
  }

  return { showTitle, showDefeat, showVictory, showConfirm, hide };
}
