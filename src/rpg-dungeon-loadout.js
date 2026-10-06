export function dungeonRunFor(game,token,now=Date.now()){
 return {token,startedAt:now,combatStats:game.getCombatStats(),hp:game.state.hp};
}
export function applyDungeonLoadout(simulation,run){
 if(!run?.token||!run.combatStats)return false;
 const stats=run.combatStats;simulation.applyCombatStats(stats);
 const hp=Number.isFinite(stats.maxHp)?Math.max(20,Math.min(1000,stats.maxHp)):100;
 simulation.state.maxHp=hp;simulation.state.hp=Math.min(hp,Math.max(1,Number.isFinite(run.hp)?run.hp:hp));
 return true;
}
