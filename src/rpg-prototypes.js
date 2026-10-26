export const PROTOTYPE_SETS = [
  { id: 'fieldkit', name: '巡护者', items: ['rescuehook', 'filtercoat'], description: '延续净化巡护的研究，用较低基础火力换取长时间生存。', bonus: '两件：自然恢复 +0.85/秒，药效 +8，污染抗性 +12个百分点，拾取范围 +1。' },
  { id: 'assault', name: '脉冲突击', items: ['pulsespear', 'shockplate'], description: '回收安防脉冲系统，将短暂闪避转化为近战进攻窗口。', bonus: '两件：近战暴击率18%，暴击伤害1.65倍；发动闪避后三秒再加22个百分点。离线只折算常驻暴击带来的巡逻加速。' },
  { id: 'relay', name: '中继工兵', items: ['coilcarbine', 'relayrig'], description: '以分布供能减少工程装备耗材，适合经营战斗阵地。', bonus: '两件：陷阱伤害 +25%、材料成本 -1；炮台间隔 -20%、材料成本 -2。炮台仍需工程专精；离线不虚构炮台攻击。' },
];
export const RESEARCH_COSTS = { select: { credits: 120, circuit: 6, core: 1 }, claim: { credits: 100, scrap: 25, circuit: 5, core: 1 } };
export const RESEARCH_TARGET = 20;
export function prototypeForItem(id) { return PROTOTYPE_SETS.find(set => set.items.includes(id)) || null; }
export function activePrototypeSets(state) {
  const equipped = Object.values(state.equippedGear).map(uid => state.gearBag.find(g => g.uid === uid)).filter(g => g && g.durability > 0);
  return PROTOTYPE_SETS.filter(set => set.items.every(id => equipped.some(g => g.baseId === id)));
}
export function eligibleResearch(state, { zone, elite = false, boss = false, source } = {}) {
  return state.story.claimed.includes('ch4-repair') && (source === 'dungeon' || zone === 'reactor' && state.expedition.depth >= 3 && (elite || boss));
}

export function researchRequirement(claims) { return claims < 2 ? 20 : 40 + (claims - 2) * 20; }
export function researchMinimumQuality(claims) { const next=claims+1; return next % 15 === 0 ? 'legendary' : next % 5 === 0 ? 'epic' : 'rare'; }
export function researchCost(claims) { const tier=1+Math.floor(claims/5); return Object.fromEntries(Object.entries(RESEARCH_COSTS.claim).map(([id,n])=>[id,n*tier])); }
