// One carrying ledger for acquisition, transformations and world resource gains.
// Automatic overflow is owned in a physical campus depot, never a hidden pack stack.
import {ITEMS} from './mud-data.js';
import {itemWeight,packCapacity,ensureStorage} from './rpg-storage.js';
export const DEPOT='campus-depot';
export function packWeight(g){return Object.entries(g.state.inventory).reduce((n,[id,q])=>n+(ITEMS[id]?itemWeight(id)*q:0),0)+g.state.gearBag.reduce((n,r)=>n+itemWeight(r.baseId),0);}
export function carryStatus(g){const weight=packWeight(g),capacity=packCapacity(g),depot=g.state.storage?.containers?.find(c=>c.id===DEPOT);return {weight,capacity,free:Math.max(0,capacity-weight),overloaded:weight>capacity+1e-8,depotItems:{...depot?.items},waiting:Object.values(depot?.items||{}).reduce((a,b)=>a+b,0)+(depot?.gear?.length||0)};}
export function quotePackChange(g,{add={},remove={},gearAdd=[],gearRemove=[]}={}){
 const fail=reason=>({ok:false,reason});let weight=packWeight(g);const current=weight;
 for(const [id,n] of Object.entries(remove)){if(!ITEMS[id]||!Number.isInteger(n)||n<0||(g.state.inventory[id]||0)<n)return fail('物品消耗数量无效。');weight-=itemWeight(id)*n;}
 for(const [id,n] of Object.entries(add)){if(!ITEMS[id]||!Number.isInteger(n)||n<0||(g.state.inventory[id]||0)-(remove[id]||0)+n>1e6)return fail('物品数量无效或堆叠已满。');weight+=itemWeight(id)*n;}
 for(const uid of new Set(gearRemove)){const r=g.state.gearBag.find(r=>r.uid===uid);if(!r)return fail('装备不存在。');weight-=itemWeight(r.baseId);}
 for(const id of gearAdd){if(!ITEMS[id]?.slot)return fail('装备类型无效。');weight+=itemWeight(id);}
 const capacity=packCapacity(g);if(weight>capacity+1e-8&&weight>current+1e-8)return fail('负重不足：完成后 '+weight.toFixed(2)+' / '+capacity.toFixed(1)+' kg，请先寄存或消耗物资。');
 if(g.state.gearBag.length-new Set(gearRemove).size+gearAdd.length>g.state.loot.capacity&&gearAdd.length)return fail('装备背包容量不足。');return {ok:true,weight,capacity};
}
export function depotItems(g){return {...g.state.storage?.containers?.find(c=>c.id===DEPOT)?.items};}
export function receiveItem(g,id,count){
 if(!Object.hasOwn(ITEMS,id)||!Number.isInteger(count)||count<0||count>1e6)return {ok:false,carried:0,stored:0,uncollected:0};
 const c=carryStatus(g),fit=Math.max(0,Math.min(count,1e6-(g.state.inventory[id]||0),Math.floor((c.free+1e-8)/itemWeight(id))));if(fit)g.state.inventory[id]=(g.state.inventory[id]||0)+fit;
 let stored=0;const excess=count-fit;if(excess){const d=ensureStorage(g).containers.find(c=>c.id===DEPOT);stored=Math.max(0,Math.min(excess,1e6-(d.items[id]||0)));if(stored)d.items[id]=(d.items[id]||0)+stored;}
 const uncollected=excess-stored;g.state.carry??={deposited:{},uncollected:{},noticeAt:0};for(const [kind,n]of [['deposited',stored],['uncollected',uncollected]])if(n)g.state.carry[kind][id]=Math.min(1e9,(g.state.carry[kind][id]||0)+n);
 if(excess&&(!g.state.carry.noticeAt||g._time-g.state.carry.noticeAt>=30000||uncollected)){g.log?.(uncollected?'随身负重及寄存堆叠均已满：'+ITEMS[id].name+' ×'+uncollected+'未收取。':'随身负重已满，多余物资已交校园后勤寄存；返校后从寄存仓取用。','info');g.state.carry.noticeAt=g._time;}
 return {ok:!uncollected,carried:fit,stored,uncollected};
}
export function syncWorldResources(g,next){if(!Number.isInteger(next)||next<0)return g.state.inventory.scrap||0;const before=g.state.inventory.scrap||0;if(next>before)receiveItem(g,'scrap',next-before);else if(next<before)g._remove('scrap',before-next);return g.state.inventory.scrap||0;}

export function applyPackChange(g,change){if(change.gearAdd?.length)return {ok:false,reason:'独立装备需要有效实例，不能只提交物品类型。'};const q=quotePackChange(g,change);if(!q.ok)return q;for(const [id,n]of Object.entries(change.remove||{})){g.state.inventory[id]-=n;if(!g.state.inventory[id])delete g.state.inventory[id];}if(change.gearRemove?.length)g.state.gearBag=g.state.gearBag.filter(r=>!change.gearRemove.includes(r.uid));for(const [id,n]of Object.entries(change.add||{}))if(n)g.state.inventory[id]=(g.state.inventory[id]||0)+n;return q;}
