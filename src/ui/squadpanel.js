// Campus-only controls exposing the actual survivor roster and map orders.
import { fieldStateLabel, fieldWorld, issueFieldOrder } from '../campus/field.js';
import { createDistrictPanel } from './districtpanel.js';
import { createEvacuationPanel } from './evacuationpanel.js';

function node(tag, contents) {
  const el = document.createElement(tag);
  if (contents != null) el.textContent = contents;
  return el;
}

export function createSquadPanel(root, { state, grid, input, placement, fieldView, iso, toast }) {
  const panel = node('details');
  panel.className = 'squad-panel';
  panel.open = true;
  panel.append(node('summary', '外勤队员'));
  const roster = node('div');
  roster.className = 'squad-roster';
  const controls = node('div');
  const status = node('p');
  const actions = node('div');
  actions.className = 'squad-actions';
  controls.append(status, actions);
  panel.append(roster, controls);
  root.append(panel);
  let selectedId = null;
  let targeting = false;
  let prevRoster = '';
  let prevStatus = '';

  function button(label, handler) {
    const el = node('button', label);
    el.type = 'button';
    el.className = 'hud-btn';
    el.addEventListener('click', handler);
    return el;
  }

  function select(id) {
    selectedId = id;
    targeting = false;
    panel.open = true;
    update();
  }

  function setTargeting(on) {
    targeting = on;
    update();
  }

  function order(kind, destination) {
    const result = issueFieldOrder(state, grid, selectedId, kind, destination);
    if (!result.ok) {
      toast(result.why, 'warn');
      return;
    }
    setTargeting(false);
  }

  const guardButton = button('前往驻守', () => {
    placement.cancel();
    setTargeting(!targeting);
  });
  const backButton = button('返回避难所', () => {
    placement.cancel();
    order('return');
  });
  const locateButton = button('定位', () => {
    const s = state.survivors.find((entry) => entry.id === selectedId);
    if (s?.field) {
      const p = fieldWorld(s.field);
      iso.focus(p.x, p.z);
    }
  });
  actions.append(guardButton, backButton, locateButton);
  const evacuation = createEvacuationPanel(panel, {
    state, grid, iso, placement, toast,
    getSelectedId: () => selectedId, cancelTargeting: () => setTargeting(false),
  });

  const district = createDistrictPanel(panel,{state,grid,iso,placement,toast,getSelectedId:()=>selectedId, cancelTargeting:()=>setTargeting(false)});

  function update() {
    if (placement.mode() !== 'idle' || state.gameOver) targeting = false;
    const survivors = state.survivors;
    if (selectedId != null && !survivors.some((s) => s.id === selectedId)) {
      selectedId = null;
      targeting = false;
    }
    const sig = survivors.map((s) => `${s.id}:${!!s.field}:${s.id === selectedId}`).join(',');
    if (prevRoster !== sig) {
      prevRoster = sig;
      const buttons = survivors.map((s) => {
        const label = s.field ? `#${s.id} 外勤` : `#${s.id}`;
        const b = button(label, () => select(s.id));
        b.setAttribute('aria-pressed', String(s.id === selectedId));
        b.classList.toggle('active', s.id === selectedId);
        return b;
      });
      roster.replaceChildren(...buttons);
    }
    const selected = survivors.find((s) => s.id === selectedId);
    const hauling = selected?.id != null && state.district?.haul?.id===selected.id;
    const fieldLabel = hauling?'南街搜集':selected?fieldStateLabel(selected):'';
    const detail = !selected ? '选一名队员下令。外勤不会计入生产与避难所守备。'
      : targeting ? `#${selected.id}：点击地面设置驻守点。`
        : `#${selected.id} · ${fieldLabel} · 生命 ${Math.ceil(selected.fieldHp ?? 100)}`;
    if (prevStatus !== detail) {
      status.textContent = detail;
      prevStatus = detail;
    }
    guardButton.disabled = !selected || hauling || !!state.gameOver;
    backButton.disabled = !selected?.field || hauling || !!state.gameOver;
    locateButton.disabled = !selected?.field;
    guardButton.setAttribute('aria-pressed', String(targeting));
    guardButton.classList.toggle('active', targeting);
    evacuation.update();
    district?.update();
  }

  input.on('click', (payload, event) => {
    if (state.gameOver || placement.mode() !== 'idle' || !payload?.inBounds) return;
    if (targeting) {
      event.preventDefault();
      order('guard', { x: payload.tileX, z: payload.tileZ });
      return;
    }
    const id = fieldView.pick(payload);
    if (id !== null) {
      event.preventDefault();
      select(id);
    }
  });
  input.on('keydown', (key) => {
    if (key === 'escape' && targeting) setTargeting(false);
  });

  update();
  return { update, selectedId: () => selectedId };
}
