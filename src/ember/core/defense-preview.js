import {findBlueprint,blueprintStats,materialGaps,previewBuild} from './blueprint-system.js';
import {forecastLoad} from './load-forecast.js';

// A player may deliberately overload the grid. An autonomous work order
// needs room after all paid sites are commissioned, not just an idle feeder.
export function defenseBudget(frame,id,blueprintId) {
  const spec=findBlueprint(frame.factions[id],blueprintId);
  if(!spec) return {ok:false,code:'NO_BLUEPRINT',message:'本队没有此图纸，请重选蓝图。'};
  const stats=blueprintStats(spec),forecast=forecastLoad(frame,id,spec);
  const cost={scrap:stats.scrapCost,emberCore:stats.emberCoreCost};
  const missing=materialGaps(frame,id,cost);
  if(forecast.powerRate<1) missing.power=forecast.powerUsed-forecast.powerProduced;
  const {scrap,emberCore,power}=missing;
  const code=scrap?'NO_SCRAP':emberCore?'NO_CORE':power?'NO_POWER':null;
  if(!code) return {ok:true,cost,stats,forecast};
  const gaps=[scrap && '建材缺 '+scrap,emberCore && '余烬核缺 '+emberCore,power && '电力缺 '+power];
  const action=scrap?'请回收旧工事。':emberCore?'请改用单体直射。':'请接管配电枢纽或调高工业算力。';
  return {ok:false,code,missing,cost,stats,forecast,message:gaps.filter(Boolean).join('、')+'，'+action};
}

// This entry point accepts only the resource pair for one seat and match.
// A stale survey can never substitute a hidden opponent's live occupancy.
export function previewDefense(tactical,blueprints,blueprintId,pos,engineerId) {
  const {factionId:id,matchId}=tactical;
  if(!matchId || matchId!==blueprints.matchId || id!==blueprints.factionId ||
     !Object.hasOwn(tactical.factions,id) || Object.keys(tactical.factions).length!==1) {
    return {ok:false,code:'SCOPE_MISMATCH',message:'布防频道不符，请重新接入本队。'};
  }
  const side={...tactical.factions[id],customBlueprints:blueprints.customBlueprints};
  const frame={...tactical,factions:{[id]:side}};
  const budget=defenseBudget(frame,id,blueprintId);
  if(!budget.ok) return budget;
  const quote=previewBuild(frame,id,blueprintId,pos,tactical.map.survey,engineerId);
  return quote.ok ? {...quote,forecast:budget.forecast,stats:budget.stats} : quote;
}
