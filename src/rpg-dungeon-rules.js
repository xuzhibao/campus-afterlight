export const DUNGEON_RULES = Object.freeze({ duration: 300, winWear: 5, minuteWear: 1, rescueExtraWear: 12, rescueFeeCap: 25 });

export function dungeonOutcome(state, token) {
  return { token, won: state.phase === 'won', outcome: state.phase === 'won' ? 'won' : state.phase === 'dead' ? 'defeat' : 'retreat', hp: state.hp, kills: state.kills, time: state.time };
}
export function dungeonWear({ won, time }) {
  return won ? DUNGEON_RULES.winWear : Math.min(DUNGEON_RULES.winWear, Math.ceil(Math.max(0, time) / 60) * DUNGEON_RULES.minuteWear);
}
export function validateDungeonReport(report) {
  if (!report || !['won', 'defeat', 'retreat'].includes(report.outcome) || typeof report.token !== 'string') return null;
  for (const key of ['seconds', 'kills', 'hp', 'maxHp', 'wear', 'rescueFee', 'credits', 'coreShard', 'core', 'settledAt']) if (!Number.isFinite(report[key]) || report[key] < 0) return null;
  return { token: report.token.slice(0, 100), outcome: report.outcome, seconds: Math.min(300, report.seconds), kills: Math.min(150, Math.floor(report.kills)), hp: Math.min(1000, report.hp), maxHp: Math.min(1000, report.maxHp), wear: Math.min(100, report.wear), rescueFee: Math.min(25, report.rescueFee), credits: Math.min(1000, report.credits), coreShard: Math.min(2, report.coreShard), core: Math.min(1, report.core), researchPoints: Number.isFinite(report.researchPoints) ? Math.max(0, Math.min(3, report.researchPoints)) : 0, first: report.first === true, weekly: report.weekly === true, settledAt: report.settledAt };
}
