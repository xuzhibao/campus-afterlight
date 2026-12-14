import {BLUEPRINTS,findBlueprint,blueprintStats,retrofitCost} from '../core/blueprint-system.js';
import {FIXED_DT} from '../core/sim-engine.js';
import {get,element,key,stamp,write,pressed,disable,visible,quantity} from './primitives.js';
import {draftForSlot} from './blueprint-draft.js';
import './workshop.css';

const slots = {
  trigger:['触发器',BLUEPRINTS.triggers],
  effect:['核心效应',BLUEPRINTS.effects],
  delivery:['传导形态',BLUEPRINTS.deliveries]
};
const measures = [
  ['电力负载','power',-1],['建材','scrapCost',-1],['余烬核','emberCoreCost',-1],
  ['射程','range',1,'m'],['单次威力','damage',1],['每秒威力','dps',1],
  ['冷却','cooldownTicks',-1,'s',FIXED_DT],['联动目标','maxTargets',1]
];

export function workshop({faction,entities,request,bind,radio,close}) {
  const panel = get('blueprint-workshop'), save = get('blueprint-save'), equip = get('blueprint-bind');
  const status = get('workshop-state'), name = get('blueprint-name'), list = get('blueprint-list');
  let sourceId, targetId, slot, moduleId;
  const target = () => entities().structures[targetId];
  const source = () => target()?.blueprint ?? findBlueprint(faction(),sourceId);

  // Only the active uncommitted module selection lives here. All costs and
  // rates come from the same functions the queue runs when it accepts a job.
  function compare() {
    const before = source(), after = draftForSlot(before,slot,moduleId);
    for (const item of get('slot-switch').children) {
      const kind = item.dataset.slot;
      write(item.querySelector('span'),slots[kind][1][after[kind]].name);
    }
    const start = blueprintStats(before), next = blueprintStats(after);
    const changes = measures.map(([label,id,direction,suffix='',scale=1]) => {
      const a = start[id]*scale, b = next[id]*scale;
      const row = element('tr');
      row.dataset.stat = id;
      row.append(element('th',label),element('td',quantity(a)+suffix),element('td','→'),
        element('td',quantity(b)+suffix, a===b ? '' : (b-a)*direction>0 ? 'gain' : 'cost'));
      return row;
    });
    get('blueprint-preview').replaceChildren(...changes);
    write(get('synergy'),next.description);
    const changed = moduleId !== before[slot];
    const reason = slot==='effect' ? '核心效应已铆定，请改选触发器或传导形态。' :
      !changed ? '请选择另一块模块。' : !targetId && !name.value.trim() ? '请填写图纸名称。' : '';
    disable(save,reason,targetId ? '派遣工程班组到场作业' : '将改装图纸登记到本队');
    disable(equip,changed ? '请先保存图纸，再装入指令格。' : '', '绑定到同底座的快捷键');
    const cost = retrofitCost(before,after);
    write(status,reason || (targetId ? '补料 '+cost.scrap+' 建材 · '+cost.emberCore+' 核' :
      '只登记图纸，落地时扣料。'));
  }

  function selectSlot(nextSlot) {
    const before = source();
    slot = nextSlot;
    moduleId = before[slot];
    for (const button of get('slot-switch').children) pressed(button,button.dataset.slot===slot);
    const variants = Object.entries(slots[slot][1]).filter(([id]) => slot!=='effect' || id===moduleId);
    const items = variants.map(([id,part]) => {
      const action = key(part.name,() => {
        moduleId = id;
        for (const item of get('module-list').children) pressed(item,item===action);
        compare();
      });
      action.dataset.module = id;
      pressed(action,id===moduleId);
      if (slot==='effect') disable(action,'核心效应与底座铆定。');
      return action;
    });
    get('module-list').replaceChildren(...items);
    compare();
  }

  function showBlueprint(id) {
    sourceId = id;
    const before = source();
    const custom = faction().customBlueprints;
    const catalog = targetId ? [before] : [...Object.values(BLUEPRINTS.standards),...Object.values(custom)];
    list.replaceChildren(...catalog.map(spec => {
      const item = key(spec.name,() => showBlueprint(spec.id));
      item.prepend(stamp(spec.chassis));
      item.dataset.blueprint = spec.id;
      const hotkey = element('kbd', {turret:'Q',relay:'E',cover:'R'}[spec.chassis]);
      item.append(hotkey);
      pressed(item,spec.id===sourceId);
      return item;
    }));
    get('chassis').replaceChildren(stamp(before.chassis),element('strong',before.name),
      element('small','底座 · '+BLUEPRINTS.chassis[before.chassis].name+' · 锁定'));
    get('slot-switch').replaceChildren(...Object.entries(slots).map(([kind,[label,options]],index) => {
      const item = key(label,() => selectSlot(kind));
      item.dataset.slot = kind;
      item.prepend(element('b','S'+(index+1)));
      item.append(element('span',options[before[kind]].name));
      if (kind==='effect') item.title = '核心效应已铆定，只读';
      return item;
    }));
    name.value = custom[id] ? before.name : before.name+'·'+(Object.keys(custom).length+1);
    selectSlot('trigger');
  }
  function open(structureId) {
    targetId = structureId;
    visible(panel,true);
    visible(name.parentElement,!targetId);
    visible(equip,!targetId);
    write(get('workshop-mode'),targetId ? '前线改装 · 到场作业 4 秒' : '选择模块后逐槽保存');
    write(save,targetId ? '现场改装' : '保存图纸');
    showBlueprint(targetId ? target().blueprint?.id ?? target().kind : 'turret');
    get('blueprint-open').setAttribute('aria-expanded','true');
  }
  panel.querySelector('[data-close]').onclick = close;
  name.oninput = compare;
  equip.onclick = () => {
    const spec = source();
    bind(spec.chassis,spec.id);
    radio(spec.name+'已装入指令格。');
    close();
  };
  save.onclick = () => {
    const payload = {blueprintId:sourceId,slot,moduleId};
    if (targetId) payload.targetStructureId = targetId;
    else payload.saveAs = name.value.trim();
    request('MODIFY_BLUEPRINT_SLOT',payload,result => {
      if (!result.ok) return write(status,result.message);
      if (result.custom) {
        showBlueprint(result.custom.id);
        write(status,'图纸已登记，可继续改装或装入指令格。');
      } else {
        close();
        radio('工程班组已接单，到场后开始改装。');
      }
    });
  };
  return {open, panel};
}
