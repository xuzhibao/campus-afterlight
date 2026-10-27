import {gearStats} from '../src/rpg-loot.js';
import {ITEMS} from '../src/mud-data.js';
// Rule-sample logistics. Uses the real transfer ledger; it does not grant items.
import {ensureStorage,storageRows,transferItems,PACK} from '../src/rpg-storage.js';
export function prepareCostAtDepot(actor,cost={}){
 const g=actor.game,s=g.state,depot=ensureStorage(g).containers.find(c=>c.id==='campus-depot'),ctx={zone:'campus',position:{x:depot.x,z:depot.z}},kept={};
 const preferred=new Set((actor.keepGear||[]).map(id=>s.gearBag.filter(r=>r.baseId===id).sort((a,b)=>{const value=r=>{const t=gearStats(r,ITEMS);return(t.attack||0)+(t.defense||0);};return value(b)-value(a);})[0]?.uid).filter(Boolean));
 for(const r of storageRows(g,PACK).filter(r=>r.gear&&!r.equipped&&!preferred.has(r.gear.uid))){actor.go('canteen');const q=g.getGearActionQuote('sell',r.gear.uid);if(q.ok)actor.must(g.sellItem(r.gear.uid));else actor.must(g.salvageGear(r.gear.uid));}
 const stash=storageRows(g,PACK).filter(r=>!r.equipped&&!(r.gear&&preferred.has(r.gear.uid))).map(r=>{const keep=r.gear?0:Math.max(cost[r.itemId]||0,['ration','medkit'].includes(r.itemId)?Math.min(r.qty,10):r.itemId==='repairkit'?Math.min(r.qty,2):r.itemId==='access'?Math.min(r.qty,1):0);kept[r.itemId]=keep;return {key:r.key,qty:r.gear?1:Math.max(0,r.qty-keep)};}).filter(r=>r.qty);
 if(stash.length){actor.go('canteen');actor.must(transferItems(g,{from:PACK,to:depot.id,entries:stash},ctx));}
 const take=Object.entries(cost).filter(([id])=>id!=='credits').map(([id,n])=>({key:'stack:'+id,qty:Math.max(0,Math.min(n-(s.inventory[id]||0),depot.items[id]||0))})).filter(r=>r.qty);
 if(take.length){actor.go('canteen');actor.must(transferItems(g,{from:depot.id,to:PACK,entries:take},ctx));}
}
