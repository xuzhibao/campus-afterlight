export const CONTRACTS = [
  { id: 'daily-supply', name: '日常委托：补充储备', period: 'daily', goal: 'scavenges', target: 12, reward: { credits: 35, reputation: 4, items: { medkit: 1 } } },
  { id: 'daily-patrol', name: '日常委托：清除感染', period: 'daily', goal: 'kills', target: 20, reward: { credits: 50, reputation: 5, items: { circuit: 2 } } },
  { id: 'daily-maker', name: '日常委托：后勤生产', period: 'daily', goal: 'crafted', target: 4, reward: { credits: 25, reputation: 4, items: { scrap: 4 } } },
  { id: 'weekly-elite', name: '每周悬赏：高危排查', period: 'weekly', goal: 'elites', target: 12, reward: { credits: 160, reputation: 12, items: { core: 2 } } },
  { id: 'weekly-echo', name: '每周悬赏：回声隔离', period: 'weekly', goal: 'dungeons', target: 3, reward: { credits: 120, reputation: 12, items: { core: 1, access: 1 } } },
];

export function periodKey(period, time) {
  // Periods use fixed UTC day/Monday-week boundaries, independent of device timezone.
  return period === 'weekly' ? `w${Math.floor((time + 3 * 86400000) / (7 * 86400000))}` : `d${Math.floor(time / 86400000)}`;
}
