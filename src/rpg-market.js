import {quotePackChange} from './rpg-carry.js';
import {ITEMS} from './mud-data.js';
import {storageRows,PACK} from './rpg-storage.js';
import {gearSalePrice} from './rpg-loot.js';
export const MARKET_PERIOD=15*60*1000;
export const MARKET_RULES={scrap:80,circuit:20,ration:16,medkit:12,baton:3,shockbaton:2,armor:3,access:3};
export const MARKET_ORDERS=[
 {id:'parts',name:'维护耗材',cost:{scrap:8,circuit:1},credits:24,trust:2},
 {id:'provisions',name:'补给补充',cost:{ration:3,scrap:3},credits:14,trust:2},
];
const integer=(v,base=0,max=1e6)=>Number.isFinite(v)?Math.max(0,Math.min(max,Math.floor(v))):base;
const failure=reason=>({ok:false,reason,message:reason});
export function marketRank(trust){return trust>=24?{name:'合作伙伴',target:null,bonus:8}:trust>=8?{name:'后勤熟人',target:24,bonus:4}:{name:'初次合作',target:8,bonus:0};}
function capacity(m,id){return MARKET_RULES[id]+(['medkit','ration'].includes(id)?marketRank(m.trust).bonus:0);}
export function createMarket(now){const m={nextAt:now+MARKET_PERIOD,cash:400,trust:0,stock:{},bought:{},pressure:{},delivered:{},purchases:0,sales:0};for(const id of Object.keys(MARKET_RULES)){m.stock[id]=capacity(m,id);m.bought[id]=0;}return m;}
export function restoreMarket(value,now){
 const m=createMarket(now);if(!value||typeof value!=='object'||Array.isArray(value))return m;
 m.trust=integer(value.trust,0,1000);m.cash=integer(value.cash,400,2000);m.purchases=integer(value.purchases);m.sales=integer(value.sales);
 m.nextAt=Number.isFinite(value.nextAt)?Math.max(0,Math.min(now+MARKET_PERIOD,value.nextAt)):m.nextAt;
 for(const id of Object.keys(MARKET_RULES)){m.stock[id]=integer(value.stock?.[id],capacity(m,id),capacity(m,id));m.bought[id]=integer(value.bought?.[id],0,capacity(m,id));}
 for(const id of Object.keys(ITEMS))if(Object.hasOwn(value.pressure||{},id)&&Number.isFinite(value.pressure[id]))m.pressure[id]=Math.max(-8,Math.min(8,Math.floor(value.pressure[id])));
 for(const o of MARKET_ORDERS)if(value.delivered?.[o.id]===true)m.delivered[o.id]=true;
 return m;
}
function marketAt(g){
 const m=structuredClone(g.state.market||createMarket(g._time));
 if(g._time>=m.nextAt){const periods=1+Math.floor((g._time-m.nextAt)/MARKET_PERIOD);m.nextAt+=periods*MARKET_PERIOD;m.cash=Math.max(m.cash,400);m.delivered={};for(const id of Object.keys(MARKET_RULES)){m.stock[id]=capacity(m,id);m.bought[id]=0;}for(const id of Object.keys(m.pressure)){const p=m.pressure[id];m.pressure[id]=Math.sign(p)*Math.max(0,Math.abs(p)-periods*3);}}
 return m;
}
export function refreshMarket(g){if(!g.state.market||g._time>=g.state.market.nextAt)g.state.market=marketAt(g);}
function retailBase(g,m,id){const base=ITEMS[id]?.price||0;const logistics=g.state.community.settled.includes('logistics');const discounted=logistics?(id==='medkit'?18:id==='ration'?11:base):base;return Math.max(1,discounted-(m.trust>=24?1:0));}
function pressure(m,id,delta){m.pressure[id]=Math.max(-8,Math.min(8,(m.pressure[id]||0)+delta));}
function buyPrice(g,m,id){return Math.max(1,Math.ceil(retailBase(g,m,id)*(1+(m.pressure[id]||0)*.04)));}
function sellPrice(m,row){const base=row.gear?gearSalePrice(row.gear):Math.max(1,Math.floor((ITEMS[row.itemId].price||(row.itemId==='core'?25:8))*.3));return Math.max(1,Math.floor(base*(1+(m.pressure[row.itemId]||0)*.04)));}
export function shopUnitPrice(g,id){return Object.hasOwn(MARKET_RULES,id)?buyPrice(g,marketAt(g),id):0;}

// Quotes are snapshots. All quantities, prices and limits are rechecked on commit.
export function quoteMarketTrade(g,request={}){
 if(!request||typeof request!=='object'||Array.isArray(request))return failure('交易请求无效。');const {direction,entries,maxCost,minReturn}=request;if(g.state.pendingDungeon)return failure('副本进行中，交易已锁定。');
 if(!['buy','sell'].includes(direction)||!Array.isArray(entries)||!entries.length||entries.length>100)return failure('交易请求无效。');
 if(maxCost!==undefined&&(!Number.isInteger(maxCost)||maxCost<0)||minReturn!==undefined&&(!Number.isInteger(minReturn)||minReturn<0))return failure('报价限制无效。');
 const normalized=new Map();for(const e of entries){if(!e||typeof e.key!=='string'||!Number.isInteger(e.qty)||e.qty<1||e.qty>500)return failure('每笔数量须为1至500的整数。');const key=direction==='buy'?'stack:'+e.key.replace(/^stack:/,''):e.key;normalized.set(key,(normalized.get(key)||0)+e.qty);}
 if([...normalized.values()].reduce((a,b)=>a+b,0)>500)return failure('单笔交易最多500件。');
 const m=marketAt(g),rows=storageRows(g,PACK),moves=[];let total=0;
 for(const [key,qty] of normalized){
  const id=direction==='buy'?key.replace(/^stack:/,''):rows.find(r=>r.key===key)?.itemId;
  if(!id||!Object.hasOwn(ITEMS,id))return failure('物品不存在或已变化。');
  const row=direction==='sell'?rows.find(r=>r.key===key):{key:'stack:'+id,itemId:id,name:ITEMS[id].name,qty};
  if(direction==='buy'){
   if(!Object.hasOwn(MARKET_RULES,id))return failure('交易员没有这件货品。');
   const available=Math.min(m.stock[id],capacity(m,id)-m.bought[id]);if(qty>available)return failure('本轮'+ITEMS[id].name+'仅可再购'+available+'件。');
   if((g.state.inventory[id]||0)+qty>1e6)return failure('背包堆叠已达上限。');
  }else{if(!row||qty>row.qty||row.gear&&qty!==1)return failure('出售数量超过持有数量。');if(row.equipped&&(row.gear||row.qty-qty<1))return failure('请保留或先卸下已装备物品。');}
  let value=0;for(let i=0;i<qty;i++){
   value+=direction==='buy'?buyPrice(g,m,id):sellPrice(m,row);pressure(m,id,direction==='buy'?1:-1);
   if(Object.hasOwn(MARKET_RULES,id)){if(direction==='buy'){m.stock[id]--;m.bought[id]++;}else m.stock[id]=Math.min(capacity(m,id),m.stock[id]+1);}
  }
  moves.push({...row,qty,value});total+=value;
 }
 if(direction==='buy'){
  const carry=quotePackChange(g,{add:Object.fromEntries(moves.map(r=>[r.itemId,r.qty]))});if(!carry.ok)return carry;
  if(total>g.state.credits)return failure('配给点不足。');if(maxCost!==undefined&&total>maxCost)return failure('报价已上涨，请重新确认。');m.cash=Math.min(2000,m.cash+total);m.purchases+=moves.reduce((n,r)=>n+r.qty,0);
 }else{
  if(total>m.cash)return failure('交易员收购预算不足，请减少数量或等待补货。');if(g.state.credits+total>1e6)return failure('配给点已达上限。');if(minReturn!==undefined&&total<minReturn)return failure('收购报价已下降，请重新确认。');m.cash-=total;m.sales+=moves.reduce((n,r)=>n+r.qty,0);
 }
 return {ok:true,total,moves,market:m,direction};
}
export function commitMarketTrade(g,request){
 const q=quoteMarketTrade(g,request);if(!q.ok)return q;
 for(const r of q.moves){if(q.direction==='buy'){g._add(r.itemId,r.qty);if(['ration','medkit'].includes(r.itemId)){g.state.supply.spent+=r.value;g.state.supply.purchased+=r.qty;}}else if(r.gear)g.state.gearBag=g.state.gearBag.filter(x=>x.uid!==r.gear.uid);else g._remove(r.itemId,r.qty);}
 g.state.credits+=q.direction==='buy'?-q.total:q.total;g.state.market=q.market;
 return {ok:true,total:q.total,message:(q.direction==='buy'?'购买完成，支出':'回收完成，获得')+' '+q.total+' 配给点。'};
}
// Filtered drops have not entered the pack. Their sale uses the same merchant budget.
export function sellFilteredGear(g,gear){if(g.state.pendingDungeon||!gear||!Object.hasOwn(ITEMS,gear.baseId)||!ITEMS[gear.baseId].slot)return failure('当前装备无法自动回收。');const m=marketAt(g),row={itemId:gear.baseId,gear},value=sellPrice(m,row);if(m.cash<value||g.state.credits+value>1e6)return failure('后勤收购预算不足。');m.cash-=value;m.sales++;pressure(m,gear.baseId,-1);g.state.market=m;g.state.credits+=value;return {ok:true,total:value};}
export function quoteMarketOrder(g,id){
 const o=MARKET_ORDERS.find(o=>o.id===id);if(!o)return failure('没有这份交付委托。');if(g.state.pendingDungeon)return failure('副本进行中，无法交付。');const m=marketAt(g);
 if(m.delivered[id])return failure('本轮已经交付，补货后可再次合作。');if(m.cash<o.credits)return failure('交易员收购预算不足。');if(g.state.credits+o.credits>1e6)return failure('配给点已达上限。');
 const missing=Object.entries(o.cost).filter(([id,n])=>(g.state.inventory[id]||0)<n).map(([id,n])=>ITEMS[id].name+'缺'+(n-(g.state.inventory[id]||0)));if(missing.length)return failure(missing.join('、'));
 return {ok:true,order:structuredClone(o),market:m};
}
export function commitMarketOrder(g,id){const q=quoteMarketOrder(g,id);if(!q.ok)return q;const {order:o,market:m}=q,old=Object.fromEntries(Object.keys(MARKET_RULES).map(id=>[id,capacity(m,id)]));
 for(const [id,n]of Object.entries(o.cost)){g._remove(id,n);pressure(m,id,-n);if(Object.hasOwn(MARKET_RULES,id))m.stock[id]=Math.min(capacity(m,id),m.stock[id]+n);}
 m.cash-=o.credits;m.trust=Math.min(1000,m.trust+o.trust);m.delivered[id]=true;for(const id of Object.keys(MARKET_RULES))m.stock[id]+=capacity(m,id)-old[id];g.state.credits+=o.credits;g.state.reputation=Math.min(10000,g.state.reputation+1);g.state.market=m;
 return {ok:true,message:o.name+'交付完成，配给 +'+o.credits+'，阿禾信任 +'+o.trust+'，校园声望 +1。'};
}
export function marketView(g){const m=marketAt(g);return {cash:m.cash,trust:m.trust,rank:marketRank(m.trust),nextAt:m.nextAt,remaining:Math.max(0,Math.ceil((m.nextAt-g._time)/1000)),
 offers:Object.keys(MARKET_RULES).map(id=>({id,name:ITEMS[id].name,stock:m.stock[id],remaining:Math.max(0,capacity(m,id)-m.bought[id]),price:buyPrice(g,m,id)})),
 sales:storageRows(g,PACK),orders:MARKET_ORDERS.map(o=>({...structuredClone(o),done:!!m.delivered[o.id],quote:quoteMarketOrder(g,o.id)}))};}
