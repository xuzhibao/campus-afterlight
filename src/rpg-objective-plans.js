import { FIELD_OBJECTIVES } from './rpg-field-objectives.js';

export function objectivePlan(game, id, { zone = 'campus', field, snapshots = {} } = {}) {
  const objective = game.getObjectives().find(o => o.id === id);
  if (!objective?.unlocked || objective.claimed) return { ok: false, purpose: '', steps: [] };
  if (objective.canClaim) return { ok: true, purpose: '条件已达成，领取目标奖励后开放下一阶段。', steps: [{ key: 'claim', kind: 'claim', target: id, label: '完成目标并解锁后续' }] };
  const s = game.state, steps = [], add = (key, kind, label, extra = {}) => steps.push({ key, kind, label, ...extra });
  const missing = cost => Object.fromEntries(Object.entries(cost || {}).map(([key, n]) => [key, Math.max(0, n - (key === 'credits' ? s.credits : s.inventory[key] || 0))]).filter(([, n]) => n > 0));
  const gather = () => add('gather', 'activity', '前往实验中心搜集材料', { roomId: 'lab', target: 'scavenge' });
  const facility = (id, level) => {
    const status = game.getFacilityStatus(id);
    add('facility:' + id, 'facility', `升级${status.name}至 ${status.level + 1} 级`, { target: id, cost: status.cost, missing: missing(status.cost), current: status.level, required: level, reason: status.reason });
  };
  const stateFor = id => zone === id && field ? field : snapshots[id]?.state?.field;
  const repair = (id, newProgress = false) => {
    const definition = FIELD_OBJECTIVES[id], state = stateFor(id);
    for (const terminal of definition.terminals.filter(t => !state?.objectives?.[t.id] && (!newProgress || !s.journal.objectiveKeys.includes('objective:' + id + ':' + id + ':' + t.id)))) {
      const cost = { scrap: Math.max(0, terminal.cost - (s.specialization === 'engineering' ? 1 : 0)) };
      add('terminal:' + terminal.id, 'terminal', '修复' + terminal.name, { zone: id, target: terminal.id, point: { x: terminal.x, z: terminal.z }, cost, missing: missing(cost) });
    }
  };
  let purpose = objective.description;
  if (id === 'ch1-supply') {
    purpose = '先为避难所建立储备。完成这五轮后恢复训练，再去危险区。';
    add('supply', 'activity', '前往避难所持续搜刮', { roomId: 'shelter', target: 'scavenge' });
  } else if (id === 'ch1-train') {
    purpose = '恢复基础生存能力；四轮训练后可免费选择首个专精。';
    add('train', 'train', '前往校医院训练生存学', { roomId: 'clinic', target: 'survival' });
  } else if (id === 'ch1-patrol' || id === 'ch3-elites') {
    purpose = id === 'ch1-patrol' ? '先在废墟建立战斗经验；生命不足时可撤回医院，成长保留。' : '追踪真实精英，取得进入核心区域所需的威胁记录与材料。';
    add('hunt', 'zone', id === 'ch1-patrol' ? '进入废墟常规清剿' : '前往废墟追踪精英', { zone: 'outskirts', mode: id === 'ch1-patrol' ? 'patrol' : 'elite' });
    if (!s.specialization && game.getUnlocks().services.specialization) add('build', 'panel', '选择免费的首个专精', { target: 'skills' });
  } else if (id === 'ch2-workshop') {
    purpose = '工坊是装备改造与稀有材料加工的基础，先完成首次修复。'; facility('workshop', 1);
  } else if (id === 'ch2-build') {
    purpose = '制造三件物品验证生产线。防护、武器和门禁卡会用于后续远征；已有装备也可选择其他配方。';
    const recipe = !s.inventory.armor ? 'armor' : !s.inventory.shockbaton ? 'shockbaton' : 'access';
    const quote = game.getCraftQuote(recipe);
    add('craft:' + recipe, 'craft', '前往工坊制造' + ({ armor: '防护背心', shockbaton: '电击棍', access: '门禁卡' })[recipe], { target: recipe, cost: quote.cost, missing: missing(quote.cost), reason: quote.reason });
    add('recipes', 'panel', '查看其他制造配方', { target: 'craft' });
  } else if (id === 'ch2-grid') {
    purpose = '电网与医疗站共同支持深入远征，完成后开放地下回声设施。';
    for (const id of ['grid', 'medical']) if (s.facilities[id] < 1) facility(id, 1);
  } else if (id === 'ch3-core') {
    purpose = '首领不会凭空出现：先修复同一区域的两处设施，再击败核心守卫。';
    repair('outskirts');
    if (!steps.length) add('boss', 'boss', '前往撤离区首领位置', { zone: 'outskirts', point: { ...FIELD_OBJECTIVES.outskirts.boss.spawn } });
  } else if (id === 'ch3-echo') {
    purpose = '完成一次隔离副本，取得校园净化网络所需的数据。先整备生命和装备，失败可再次准备。';
    add('dungeon', 'dungeon', '查看隔离副本与整备条件');
    if (!s.inventory.access) {
      const quote = game.getCraftQuote('access'); add('ticket', 'craft', '前往工坊制作门禁卡', { target: 'access', cost: quote.cost, missing: missing(quote.cost) });
    }
  } else if (id === 'ch4-purify' || id === 'ch4-grid') {
    purpose = '将战斗回收物投入永久设施，逐步恢复校园供能和净化。';
    for (const id of (objective.id === 'ch4-purify' ? ['purifier'] : ['medical', 'workshop', 'grid'])) if (s.facilities[id] < 3) facility(id, 3);
  } else if (id === 'ch4-repair') {
    purpose = '最后核对整座校园的恢复条件；地图设施修复发生在危险区，不能只在工坊升级。';
    const world = game.getUnlocks().worldRepair;
    for (const requirement of world.requirements.filter(r => r.current < r.target)) {
      if (['medical', 'workshop', 'grid', 'purifier'].includes(requirement.id)) facility(requirement.id, requirement.target);
      else if (requirement.id === 'objectives') {
        for (const map of ['outskirts', 'reactor'].filter(id => game.getUnlocks().zones.includes(id))) { repair(map, true); if (steps.some(s => s.kind === 'terminal')) break; }
      } else if (requirement.id === 'bosses') { repair('outskirts'); if (!steps.some(s => s.kind === 'terminal')) add('boss', 'boss', '隔离撤离区首领', { zone: 'outskirts', point: { ...FIELD_OBJECTIVES.outskirts.boss.spawn } }); }
      else if (requirement.id === 'dungeons') add('dungeon', 'dungeon', '完成一次隔离副本');
      else if (requirement.id === 'reputation') add('reputation', 'panel', '领取或接取校园悬赏补充声望', { target: 'quests' });
    }
  }
  if (steps.some(s => Object.keys(s.missing || {}).length)) gather();
  if (steps.some(step => ['zone','terminal','boss'].includes(step.kind)) && (s.hp < s.maxHp * .5 || s.risk.injuryUntil > game._time)) steps.unshift({ key: 'recover', kind: 'activity', roomId: 'clinic', target: 'recover', label: '先前往校医院休整' });
  return { ok: true, purpose, steps: steps.filter((step, index) => steps.findIndex(s => s.key === step.key) === index) };
}
