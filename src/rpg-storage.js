// Persistent container ledger. Quotes never debit; commits recheck the entire batch.
// Keep equipment instances intact and reserve the final worn legacy item.
import {ITEMS} from './mud-data.js';
import {validateGear} from './rpg-loot.js';
export const PACK='pack';
export const STORAGE_SEEDS=[
 {id:'campus-locker',name:'宿舍储物柜',zone:'campus',x:2,z:-37,type:'locker',capacity:45,locked:false,loot:{ration:2,scrap:4,prybar:1}},
 {id:'campus-workshop',name:'车间工具柜',zone:'campus',x:10,z:-32,type:'locker',capacity:80,locked:true,loot:{circuit:3,repairkit:1}},
 {id:'outskirts-cache',name:'废墟补给箱',zone:'outskirts',x:3,z:24,type:'cache',capacity:30,locked:false,loot:{scrap:6,ration:1,medkit:1}},
 {id:'reactor-cache',name:'维护器材柜',zone:'reactor',x:4,z:25,type:'locker',capacity:40,locked:true,loot:{circuit:4,scrap:5}},
 {id:'campus-depot',name:'后勤寄存仓',zone:'campus',x:-8,z:-32,type:'depot',capacity:10000,locked:false,searched:true,loot:{}},
];
const copy=o=>structuredClone(o),zones=['campus','outskirts','reactor'];
const integer=(n,max=1000000)=>Number.isFinite(n)?Math.max(0,Math.min(max,Math.floor(n))):0;
const items=o=>Object.fromEntries(Object.keys(ITEMS).filter(id=>Object.hasOwn(o||{},id)&&integer(o[id])>0).map(id=>[id,integer(o[id])]));
export const createStorage=()=>({sequence:0,containers:[]});
export function restoreStorage(value,bag=[]){
 const state=createStorage(),seen=new Set(bag.map(g=>g.uid)),ids=new Set();state.sequence=integer(value?.sequence);
 for(const c of Array.isArray(value?.containers)?value.containers.slice(0,512):[]){
  if(c?.id==='campus-depot'&&c.zone!=='campus')continue;
  if(!c||typeof c.id!=='string'||c.id.length>90||c.id===PACK||ids.has(c.id)||!zones.includes(c.zone)||![c.x,c.z,c.capacity].every(Number.isFinite)||Math.abs(c.x)>200||Math.abs(c.z)>200)continue;
  ids.add(c.id);const gear=[];for(const raw of Array.isArray(c.gear)?c.gear.slice(0,100):[]){const g=validateGear(raw,ITEMS);if(g&&!seen.has(g.uid)){seen.add(g.uid);gear.push(g);}}
  state.containers.push({id:c.id,name:typeof c.name==='string'?c.name.slice(0,60):'容器',zone:c.zone,x:c.id==='campus-depot'?-8:c.x,z:c.id==='campus-depot'?-32:c.z,type:c.id==='campus-depot'&&c.zone==='campus'?'depot':['locker','cache','ground'].includes(c.type)?c.type:'ground',capacity:Math.max(1,Math.min(10000,c.capacity)),locked:c.locked===true,searched:c.searched===true,marked:c.marked===true,items:items(c.items),gear,loot:items(c.loot)});
 }for(const c of state.containers){const n=/^ground-(\d+)$/.exec(c.id);if(n)state.sequence=Math.max(state.sequence,integer(Number(n[1])));}return state;
}
export function ensureStorage(game){
 const s=game.state;s.storage??=createStorage();
 for(const seed of STORAGE_SEEDS)if(!s.storage.containers.some(c=>c.id===seed.id))s.storage.containers.push({...copy(seed),items:{},gear:[],searched:seed.searched===true,marked:false});
 return s.storage;
}
export const itemWeight=id=>({scrap:.02,circuit:.03,coreShard:.01,core:.08,ration:.3,medkit:.4,repairkit:.6,access:.01,prybar:1.2})[id]??ITEMS[id]?.weight??(ITEMS[id]?.slot==='weapon'?1.5:ITEMS[id]?.slot==='armor'?2.8:.1);
export const itemCategory=id=>ITEMS[id]?.slot==='weapon'?'武器':ITEMS[id]?.slot==='armor'?'防护':ITEMS[id]?.type==='consumable'?'补给':id==='prybar'?'工具':'材料';
export const packCapacity=g=>25+(g.state.skills.survival.level-1)*.5+g.state.facilities.workshop*2;
function source(g,id){if(id===PACK)return {items:g.state.inventory,gear:g.state.gearBag,capacity:packCapacity(g),name:'角色背包'};const c=ensureStorage(g).containers.find(c=>c.id===id);return c?.id==='campus-depot'&&c.type==='depot'?{...c,capacity:Infinity}:c;}
export function storageRows(g,id){
 const c=source(g,id);if(!c)return [];
 return [...Object.entries(c.items).filter(([id,n])=>ITEMS[id]&&n>0).map(([itemId,qty])=>({key:'stack:'+itemId,itemId,qty,name:ITEMS[itemId].name,category:itemCategory(itemId),weight:itemWeight(itemId)*qty,unitWeight:itemWeight(itemId),equipped:id===PACK&&Object.values(g.state.equipment).includes(itemId)&&!Object.values(g.state.equippedGear).some(uid=>g.state.gearBag.find(x=>x.uid===uid)?.baseId===itemId),state:ITEMS[itemId].type==='consumable'?'可使用':''})),
 ...c.gear.map(gear=>({key:'gear:'+gear.uid,itemId:gear.baseId,qty:1,name:ITEMS[gear.baseId]?.name||gear.baseId,category:itemCategory(gear.baseId),weight:itemWeight(gear.baseId),unitWeight:itemWeight(gear.baseId),gear:copy(gear),equipped:id===PACK&&Object.values(g.state.equippedGear).includes(gear.uid),state:Math.ceil(gear.durability)+' / '+gear.maxDurability}))];
}
// Renderers may remap a stored container without rewriting its native save coordinates.
function containerDistance(c,ctx){const p=ctx.containerPositions?.[c.id]||c;return [p.x,p.z,ctx.position?.x,ctx.position?.z].every(Number.isFinite)?Math.hypot(p.x-ctx.position.x,p.z-ctx.position.z):Infinity;}
export function storageView(g,id,ctx){const c=source(g,id);if(!c)return null;const rows=storageRows(g,id),distance=id===PACK?0:containerDistance(c,ctx);return {id,name:c.name,capacity:c.capacity,weight:rows.reduce((n,r)=>n+r.weight,0),rows,distance,near:id===PACK||c.zone===ctx.zone&&distance<=3,locked:c.locked||false,searched:id===PACK||c.searched,type:id===PACK?'pack':c.type,marked:c.marked||false};}
function accessible(g,id,ctx){
 const c=source(g,id);if(!c)return '容器不存在。';if(id===PACK)return '';
 if(c.zone!==ctx.zone||containerDistance(c,ctx)>3)return '距离过远，请走到容器3米内。';
 if(c.locked)return '容器已上锁，需要撬棍。';if(!c.searched)return '请先搜刮这个容器。';return '';
}
export function quoteTransfer(g,request,ctx){
 const {from,to,entries}=request||{};
 const fail=reason=>({ok:false,reason});if(!ctx||!zones.includes(ctx.zone)||![ctx.position?.x,ctx.position?.z].every(Number.isFinite))return fail('世界位置无效。');if(g.state.pendingDungeon)return fail('副本进行中，角色物品已锁定。');if(ctx.inCombat)return fail('附近有敌人，物品转移已中断。');if(from===to)return fail('请选择另一个目标容器。');
 const denied=accessible(g,from,ctx)||accessible(g,to,ctx);if(denied)return fail(denied);
 if(!Array.isArray(entries)||!entries.length||entries.length>500)return fail('请先选择物品。');
 const rows=storageRows(g,from),normalized=new Map();
 for(const e of entries){if(!e||typeof e.key!=='string'||!Number.isInteger(e.qty)||e.qty<=0)return fail('转移数量无效。');normalized.set(e.key,(normalized.get(e.key)||0)+e.qty);}
 const moves=[];
 for(const [key,qty] of normalized){const row=rows.find(r=>r.key===key);if(!row||qty>row.qty)return fail('物品数量已经改变，请重新选择。');if(row.gear&&qty!==1)return fail('独立装备不能拆分。');if(row.equipped&&(row.gear||row.qty-qty<1))return fail('请先卸下已装备物品。');moves.push({...row,qty,weight:row.unitWeight*qty});}
 const dest=source(g,to),weight=storageRows(g,to).reduce((n,r)=>n+r.weight,0)+moves.reduce((n,r)=>n+r.weight,0);
 if(weight>dest.capacity+1e-8)return fail(to===PACK?'负重不足，无法装入角色背包。':'目标容器容量不足。');
 if(to!==PACK&&dest.gear.length+moves.filter(r=>r.gear).length>100)return fail('目标容器最多寄存100件独立装备。');
 if(to===PACK&&g.state.gearBag.length+moves.filter(r=>r.gear).length>g.state.loot.capacity)return fail('装备背包容量不足。');
 if(moves.some(r=>!r.gear&&(dest.items[r.itemId]||0)+r.qty>1000000))return fail('目标堆叠数量已达上限。');
 return {ok:true,moves:copy(moves),weight};
}
export function transferItems(g,request,ctx){
 const q=quoteTransfer(g,request,ctx);if(!q.ok)return q;const a=source(g,request.from),b=source(g,request.to);
 for(const r of q.moves){if(r.gear){const i=a.gear.findIndex(x=>x.uid===r.gear.uid);b.gear.push(a.gear.splice(i,1)[0]);}else{a.items[r.itemId]-=r.qty;if(!a.items[r.itemId])delete a.items[r.itemId];b.items[r.itemId]=(b.items[r.itemId]||0)+r.qty;}}
 return {ok:true,message:'已转移 '+q.moves.length+' 类物品。',moved:q.moves};
}
// allowApproach is a preflight quote only; performContainer always rechecks distance.
export function quoteContainer(g,id,action,ctx,{allowApproach=false}={}){
 const c=source(g,id),fail=reason=>({ok:false,reason});if(!ctx||!zones.includes(ctx.zone)||![ctx.position?.x,ctx.position?.z].every(Number.isFinite))return fail('世界位置无效。');if(!c||id===PACK)return fail('容器不存在。');if(g.state.pendingDungeon)return fail('副本进行中，无法操作容器。');
 if(ctx.inCombat)return fail('附近有敌人，无法安全搜刮。');
 if(c.zone!==ctx.zone||!allowApproach&&containerDistance(c,ctx)>3)return fail('距离过远，请靠近容器。');
 if(action==='unlock'){if(!c.locked)return fail('容器未上锁。');if(!g.state.inventory.prybar)return fail('缺少撬棍。');if(g.state.energy<5)return fail('需要5行动体力。');return {ok:true,duration:4};}
 if(action==='search'){if(c.locked)return fail('容器已上锁，需要撬棍。');if(c.searched)return fail('已经搜刮过，可直接管理物品。');return {ok:true,duration:2};}
 return fail('不支持此操作。');
}
export function performContainer(g,id,action,ctx){const q=quoteContainer(g,id,action,ctx);if(!q.ok)return q;const c=source(g,id);if(action==='unlock'){c.locked=false;g.state.energy-=5;}else{for(const [id,n] of Object.entries(c.loot||{}))c.items[id]=(c.items[id]||0)+n;c.loot={};c.searched=true;}return {ok:true,message:action==='unlock'?'锁已撬开。':'搜刮完成，物资已显示在容器中。'};}
export function groundContainer(g,ctx){const s=ensureStorage(g);let c=s.containers.find(c=>c.type==='ground'&&c.zone===ctx.zone&&Math.hypot(c.x-ctx.position.x,c.z-ctx.position.z)<1.2);if(!c){if(s.containers.length>=256)return null;c={id:'ground-'+(++s.sequence),name:'地面物品',type:'ground',zone:ctx.zone,...ctx.position,capacity:500,searched:true,locked:false,marked:false,items:{},gear:[],loot:{}};s.containers.push(c);}return c;}
export function unequipStoredItem(g,key){if(g.state.pendingDungeon)return {ok:false,reason:'副本进行中，装备已锁定。'};const row=storageRows(g,PACK).find(r=>r.key===key);if(!row?.equipped)return {ok:false,reason:'物品当前未装备。'};const slot=ITEMS[row.itemId].slot;g.state.equippedGear[slot]=null;g.state.equipment[slot]=null;g._syncPatrolDuration();return {ok:true,message:'已卸下'+row.name+'。'};}
