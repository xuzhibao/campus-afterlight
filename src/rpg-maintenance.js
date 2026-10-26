// A quote only: reserve the full return-to-workshop repair bill without spending it.
export function maintenanceBudget(game){
 const s=game.state,cost={},gear=[];
 for(const uid of new Set(Object.values(s.equippedGear).filter(Boolean))){
  const g=s.gearBag.find(g=>g.uid===uid);if(!g||g.durability>=g.maxDurability)continue;
  const q=game.getGearActionQuote('repair',uid);
  for(const [id,n] of Object.entries(q.cost||{}))cost[id]=(cost[id]||0)+n;
  gear.push({uid,baseId:g.baseId,durability:g.durability,maxDurability:g.maxDurability,cost:{...q.cost}});
 }
 const missing=Object.fromEntries(Object.entries(cost).map(([id,n])=>[id,Math.max(0,n-(id==='credits'?s.credits:s.inventory[id]||0))]).filter(([,n])=>n));
 return {cost,gear,broken:gear.filter(g=>g.durability<=0).length,missing,affordable:Object.keys(missing).length===0};
}
export function reserveMaintenance(gains,budget){
 const result={credits:gains.credits-(budget.cost.credits||0),items:{...gains.items}};
 for(const [id,n] of Object.entries(budget.cost))if(id!=='credits')result.items[id]=(result.items[id]||0)-n;
 return result;
}
