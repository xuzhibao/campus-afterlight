// Keep attack events actionable instead of showing a fleeting generic toast.
import { getDef } from '../buildings/definitions.js';
import './night-alert.css';

function node(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text) el.textContent = text;
  return el;
}

export function createNightAlert(root, onFocus) {
  const panel = node('section', 'campus-night-alert');
  panel.setAttribute('aria-label', '夜间警报');
  panel.hidden = true;
  const title = node('h2', null, '夜间警报');
  const list = node('div', 'campus-night-list');
  panel.append(title, list);
  root.append(panel);

  const rows = new Map();
  function update(incidents) {
    const visible = incidents.slice(0, 3);
    panel.hidden = visible.length === 0;
    const seen = new Set(visible.map((incident) => incident.id));
    for (const [id, row] of rows) {
      if (seen.has(id)) continue;
      row.button.remove();
      rows.delete(id);
    }
    for (const entry of visible) {
      let row = rows.get(entry.id);
      if (!row) {
        const button = node('button', 'campus-night-incident');
        button.type = 'button';
        const heading = node('strong');
        const detail = node('span', 'campus-night-detail');
        const action = node('span', 'campus-night-action', '定位');
        button.append(heading, detail, action);
        row = { button, heading, detail, entry, snapshot: '' };
        button.addEventListener('click', () => onFocus(row.entry));
        rows.set(entry.id, row);
      }
      row.entry = entry;
      const building = entry.defId === 'hq' ? '避难所' : getDef(entry.defId)?.name ?? entry.defId;
      const status = entry.destroyed ? '已被摧毁' : entry.active ? '遭到攻击' : '刚刚遇袭';
      const directions = entry.directions.join('、');
      const occupants = entry.workers > 0 ? ` · ${entry.workers} 名工作人员` : '';
      const snapshot = `${status}|${directions}|${occupants}|${entry.attackerCount}`;
      if (row.snapshot !== snapshot) {
        row.snapshot = snapshot;
        row.heading.textContent = `${building} · ${status}`;
        row.detail.textContent = `来自${directions} · ${entry.attackerCount} 个敌人${occupants}`;
        row.button.classList.toggle('is-live', entry.active);
      }
    }
    // Keep focused buttons attached, even during reorder; an already focused
    // row does not get its focus stolen by an unrelated attack.
    for (const [index, entry] of visible.entries()) {
      const button = rows.get(entry.id).button;
      const neighbor = list.children[index] ?? null;
      if (neighbor !== button && button !== document.activeElement) list.insertBefore(button, neighbor);
    }
  }

  return { update };
}
