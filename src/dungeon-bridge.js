import { DungeonSession } from './rpg-dungeon-session.js';
import { RUN_KEY, readJSON } from './mud-storage.js';

export function createDungeonBridge({ notify = () => {} } = {}) {
  const enabled = new URLSearchParams(location.search).get('expedition') === '1';
  const run = enabled ? readJSON(localStorage, RUN_KEY) : null;
  if (!run?.token) return { enabled: false, prepare() { return true; }, update() {}, returnToTown() {} };
  const session = new DungeonSession({ storage: localStorage, run, onError: notify });
  let simulation = null, autoPaused = false;
  const back = document.createElement('button');
  back.textContent = '撤离并返回主城'; back.className = 'secondary';
  back.style.cssText = 'position:absolute;top:90px;left:50%;transform:translateX(-50%);z-index:24;background:#22342cee;padding:10px 16px;min-height:44px';
  const returnToTown = () => { if (session.obsolete || session.settle(simulation?.state)) location.assign('/'); };
  back.onclick = returnToTown; document.getElementById('app').appendChild(back);
  if (session.result) location.replace('/');
  addEventListener('pagehide', () => session.checkpoint(simulation, true));
  document.addEventListener('visibilitychange', () => {
    if (!simulation || session.result) return;
    if (document.hidden) {
      if (simulation.state.phase === 'playing') { simulation.togglePause(); autoPaused = true; }
      session.checkpoint(simulation, true);
    } else if (autoPaused && simulation.state.phase === 'paused') { simulation.togglePause(); autoPaused = false; }
  });
  return {
    enabled: true, returnToTown,
    prepare(next) { const ok = session.prepare(next); if (ok) simulation = next; return ok; },
    update(next) {
      if (!simulation) return;
      session.update(next);
      if (['paused', 'upgrade'].includes(next.state.phase)) {
        const content = document.getElementById('dialog-content');
        if (content && !content.querySelector('[data-rpg-exit]')) {
          const exit = document.createElement('button'); exit.dataset.rpgExit = 'true'; exit.className = 'secondary';
          exit.textContent = '撤离并返回主城'; exit.onclick = returnToTown; content.appendChild(exit);
        }
      }
      if (!['won', 'dead'].includes(next.state.phase)) return;
      const retry = document.getElementById('retry'); if (retry) { retry.textContent = '返回校园整备'; retry.onclick = returnToTown; }
      const content = document.getElementById('dialog-content');
      if (content && !content.querySelector('[data-rpg-return]')) {
        const note = document.createElement('p'); note.dataset.rpgReturn = 'true'; note.className = 'rpg-note';
        note.textContent = next.state.phase === 'dead' ? '本次重伤将产生救援与装备损耗；返回校医院整备。' : '当前生命和装备损耗会带回校园；下次挑战需要新门票。'; content.appendChild(note);
      }
    },
  };
}
