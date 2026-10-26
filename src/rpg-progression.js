export const STORY_OBJECTIVES = [
  { id: 'ch1-supply', chapter: 1, name: '建立补给线', description: '完成五次搜刮，为避难所建立物资储备。', goal: 'scavenges', target: 5, requires: [], reward: { credits: 20, reputation: 4 } },
  { id: 'ch1-train', chapter: 1, name: '恢复训练', description: '完成四轮技能训练。', goal: 'trained', target: 4, requires: ['ch1-supply'], reward: { xp: 25, reputation: 4 } },
  { id: 'ch1-patrol', chapter: 1, name: '调查污染边界', description: '击败十个感染体，记录外部威胁。', goal: 'kills', target: 10, requires: ['ch1-train'], reward: { credits: 35, reputation: 6, items: { circuit: 2 } } },
  { id: 'ch2-workshop', chapter: 2, name: '重启工坊', description: '将改装工坊升级至一级。', goal: 'facility:workshop', target: 1, requires: ['ch1-patrol'], reward: { reputation: 6, items: { scrap: 8 } } },
  { id: 'ch2-build', chapter: 2, name: '生产防护', description: '完成三次制造。', goal: 'crafted', target: 3, requires: ['ch2-workshop'], reward: { credits: 40, reputation: 5 } },
  { id: 'ch2-grid', chapter: 2, name: '恢复电网', description: '升级电网和医疗站各一级。', goal: 'infrastructure', target: 2, requires: ['ch2-build'], reward: { xp: 55, reputation: 10, items: { access: 1 } } },
  { id: 'ch3-elites', chapter: 3, name: '深入异常区域', description: '击败六个精英单位。', goal: 'elites', target: 6, requires: ['ch2-grid'], reward: { credits: 70, reputation: 8, items: { core: 1 } } },
  { id: 'ch3-core', chapter: 3, name: '封锁污染核心', description: '击败一个地区首领。', goal: 'bosses', target: 1, requires: ['ch3-elites'], reward: { credits: 85, reputation: 10, items: { core: 2 } } },
  { id: 'ch3-echo', chapter: 3, name: '回声隔离', description: '通关一次运动场地下副本。', goal: 'dungeons', target: 1, requires: ['ch3-core'], reward: { xp: 100, reputation: 10 } },
  { id: 'ch4-purify', chapter: 4, name: '启动净化网络', description: '净化系统升级至三级。', goal: 'facility:purifier', target: 3, requires: ['ch3-echo'], reward: { reputation: 12, items: { core: 2 } } },
  { id: 'ch4-grid', chapter: 4, name: '稳定供能', description: '医疗、工坊、电网均达到三级。', goal: 'stableInfrastructure', target: 3, requires: ['ch4-purify'], reward: { credits: 150, reputation: 12 } },
  { id: 'ch4-repair', chapter: 4, name: '完成校园修复', description: '达成设施、声望与核心隔离条件，修复校园网络。', goal: 'worldRepair', target: 1, requires: ['ch4-grid'], reward: { credits: 250, reputation: 15, items: { core: 3 } } },
];
export const STORY_CHOICES = [
  { id: 'mutual-aid', name: '优先互助', description: '提交 20 废料，为避难所扩建共享储备。', cost: { scrap: 20 }, reward: { reputation: 10, items: { medkit: 2 } } },
  { id: 'research', name: '保留研究数据', description: '提交 5 元件，恢复科研档案。', cost: { circuit: 5 }, reward: { reputation: 10, items: { core: 1 } } },
];

export function worldRepairRequirements(s) {
  return [
    { id: 'medical', name: '医疗站三级', current: s.facilities.medical, target: 3 },
    { id: 'workshop', name: '工坊三级', current: s.facilities.workshop, target: 3 },
    { id: 'grid', name: '电网三级', current: s.facilities.grid, target: 3 },
    { id: 'purifier', name: '净化系统三级', current: s.facilities.purifier, target: 3 },
    { id: 'reputation', name: '校园声望 60', current: s.reputation, target: 60 },
    { id: 'bosses', name: '地区核心隔离', current: s.total.bosses || 0, target: 1 },
    { id: 'dungeons', name: '回声副本通关', current: s.total.dungeons, target: 1 },
    { id: 'objectives', name: '地图设施修复', current: s.total.objectives || 0, target: 3 },
  ];
}

export function objectiveProgress(s, goal) {
  if (goal.startsWith('facility:')) return s.facilities[goal.split(':')[1]] || 0;
  if (goal === 'infrastructure') return Number(s.facilities.grid >= 1) + Number(s.facilities.medical >= 1);
  if (goal === 'stableInfrastructure') return ['medical', 'workshop', 'grid'].filter(id => s.facilities[id] >= 3).length;
  if (goal === 'worldRepair') return Number(worldRepairRequirements(s).every(r => r.current >= r.target));
  return s.total[goal] || 0;
}

export function getObjectives(s) {
  return STORY_OBJECTIVES.map(o => { const progress = Math.min(o.target, objectiveProgress(s, o.goal)); const claimed = s.story.claimed.includes(o.id); const unlocked = o.requires.every(id => s.story.claimed.includes(id)); return { ...o, progress, claimed, unlocked, complete: progress >= o.target, canClaim: !claimed && unlocked && progress >= o.target }; });
}

export function getUnlocks(s) {
  const requirements = worldRepairRequirements(s);
  return { zones: ['campus', 'outskirts', ...(s.level >= 3 ? ['reactor'] : [])], chapters: [1, ...(s.story.claimed.includes('ch1-patrol') ? [2] : []), ...(s.story.claimed.includes('ch2-grid') ? [3] : []), ...(s.story.claimed.includes('ch3-echo') ? [4] : [])],
    services: { community: s.story.claimed.includes('ch4-repair'), shop: true, crafting: true, specialization: true, repair: true, enhance: s.facilities.workshop >= 1, reforge: s.facilities.workshop >= 2 && s.reputation >= 20, dispatch: s.facilities.grid >= 1 && s.reputation >= 10, autoSupply: s.facilities.grid >= 1 && s.reputation >= 15 },
    worldRepair: { ready: requirements.every(r => r.current >= r.target), completed: s.story.claimed.includes('ch4-repair'), requirements } };
}
