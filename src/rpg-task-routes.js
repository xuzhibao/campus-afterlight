// Task actions share the normal reward ledger; routes never create rewards directly.
import {QUESTS, ROOMS} from './mud-data.js';
import {CONTRACTS, periodKey} from './rpg-contracts.js';

export const TASK_KINDS = [
  ['questAccept', '接取校园委托'], ['questClaim', '交还校园委托'],
  ['contractAccept', '接取当期悬赏'], ['contractClaim', '交还当期悬赏'],
];
export const isTaskKind = kind => TASK_KINDS.some(([id]) => id === kind);
export const isContractKind = kind => kind === 'contractAccept' || kind === 'contractClaim';
export function taskDefinition(step) {
  return (isContractKind(step.kind) ? CONTRACTS : QUESTS).find(q => q.id === step.arg);
}
export function taskRoom(step) {
  return isContractKind(step.kind) ? 'shelter' : ROOMS.find(r => r.tasks.includes(step.arg))?.id;
}
export function bindTaskPeriod(g, step) {
  if (!step || typeof step !== 'object') return step;
  const q = taskDefinition(step);
  return isContractKind(step.kind) && q ? {...step, periodKey: periodKey(q.period, g._time)} : step;
}
function taskState(g, step) {
  const q = taskDefinition(step);
  if (!q) return null;
  if (!isContractKind(step.kind)) return g.state.quests[q.id];
  const p = g.state.contracts[q.id];
  return p?.periodKey === periodKey(q.period, g._time) ? p : {accepted: false, claimed: false, progress: 0};
}
export function taskQuote(g, step) {
  const q = taskDefinition(step), p = taskState(g, step);
  const fail = message => ({ok: false, message, reason: message});
  if (!q || !p) return fail('委托不存在。');
  if (isContractKind(step.kind) && step.periodKey !== periodKey(q.period, g._time))
    return fail('悬赏周期已刷新，旧路线已暂停。请跳过该步，并为当前周期重新加入路线。');
  if (g.state.roomId !== taskRoom(step)) return fail('尚未抵达委托发布者。');
  const claim = step.kind.endsWith('Claim');
  if (p.claimed) return {ok: true, satisfied: true, message: '该委托已经领奖，本步不会重复发奖。'};
  if (!claim && p.accepted) return {ok: true, satisfied: true, message: '该委托已接取，继续后续行动。'};
  if (claim && !p.accepted) return fail('尚未接取这项委托，请先接取后再执行目标。');
  if (claim && p.progress < q.target) return fail(`委托进度 ${p.progress || 0}/${q.target}，目标尚未完成。`);
  return {ok: true, message: claim ? '可以领取委托奖励。' : '可以接取委托。'};
}
export function performTask(g, step) {
  const q = taskQuote(g, step);
  if (!q.ok || q.satisfied) return q;
  const methods = {questAccept: 'acceptQuest', questClaim: 'claimQuest', contractAccept: 'acceptContract', contractClaim: 'claimContract'};
  return g[methods[step.kind]](step.arg);
}
const ROUTES = [
  {id: 'supplies', name: '补给线', contract: 'daily-supply', action: 'scavenge', arg: 'shelter', note: '避难所搜刮；仅接取后发生的搜刮计入进度'},
  {id: 'patrol', name: '清剿线', contract: 'daily-patrol', action: 'patrol', arg: 'outskirts', note: '校外真实击杀；补给与撤退规则照常生效'},
  {id: 'maker', name: '生产线', contract: 'daily-maker', action: 'craft', arg: 'medkit', note: '制作急救包；每份消耗3废料和1口粮，不足时暂停'},
];
export function taskRoutes(g) {
  return ROUTES.map(route => {
    const steps = [], objectives = [];
    for (const [kind, id] of [['quest', route.id], ['contract', route.contract]]) {
      const step = bindTaskPeriod(g, {kind: kind + 'Accept', arg: id, count: 1});
      const q = taskDefinition(step), p = taskState(g, step);
      if (p?.claimed) continue;
      if (!p?.accepted) steps.push(step);
      objectives.push({step, remaining: Math.max(0, q.target - (p?.accepted ? p.progress || 0 : 0))});
    }
    const count = Math.max(0, ...objectives.map(o => o.remaining));
    if (count) steps.push({kind: route.action, arg: route.arg, count});
    for (const o of objectives) steps.push({...o.step, kind: o.step.kind.replace('Accept', 'Claim')});
    const queued = objectives.some(o => g.state.schedule.steps.some((s, i) => i >= g.state.schedule.index && isTaskKind(s.kind) && isContractKind(s.kind) === isContractKind(o.step.kind) && s.arg === o.step.arg && (!isContractKind(s.kind) || s.periodKey === o.step.periodKey)));
    return {id: route.id, name: route.name, steps, description: route.note + `；当前需${count}${route.action === 'patrol' ? '次击杀' : route.action === 'craft' ? '份制作' : '轮搜刮'}，${steps.length}步`, reason: !steps.length ? '校园委托及当期悬赏均已领奖。' : queued ? '该委托已在未完成排程中，请调整原路线。' : ''};
  });
}

export function expiredTaskReason(g) {
  const s = g.state.schedule;
  const index = s.steps.findIndex((step, i) => i >= s.index && isContractKind(step.kind)
    && step.periodKey !== periodKey(taskDefinition(step).period, g._time));
  return index < 0 ? '' : `第${index + 1}步悬赏周期已刷新。请移除或跳过过期步骤，再加入当期路线。`;
}
