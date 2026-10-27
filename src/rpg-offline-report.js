// Read-only history: restoring a report never applies any of its gains.
import {ITEMS} from './mud-data.js';
import {COMMUNITY_GROUPS} from './rpg-community.js';
const number=(v,min=0,max=1e9)=>Number.isFinite(v)?Math.max(min,Math.min(max,v)):0;
const integer=(v,min=0,max=1e9)=>Math.floor(number(v,min,max));
const text=(v,max=600)=>typeof v==='string'?v.slice(0,max):'';
const itemMap=v=>Object.fromEntries(Object.keys(ITEMS).filter(id=>Number.isFinite(v?.[id])).map(id=>[id,integer(v[id],-1e9)]));
export function restoreOfflineReport(v){
 if(!v||typeof v!=='object'||!Number.isFinite(v.seconds)||v.seconds<1||!v.gains||typeof v.gains!=='object')return null;
 const gains=Object.fromEntries(Object.entries(v.gains).filter(([id,n])=>/^[a-zA-Z][a-zA-Z0-9]{0,40}$/.test(id)&&Number.isFinite(n)).map(([id,n])=>[id,integer(n,-1e9)]));
 for(const id of ['items','carriedItems','depotItems','uncollectedItems'])gains[id]=itemMap(v.gains[id]);
 gains.residents=[...new Set((Array.isArray(v.gains.residents)?v.gains.residents:[]).filter(id=>COMMUNITY_GROUPS.some(g=>g.id===id)))];gains.research=Object.fromEntries(['fieldkit','assault','relay'].filter(id=>Number.isFinite(v.gains.research?.[id])).map(id=>[id,integer(v.gains.research[id])]));
 return {seconds:number(v.seconds,1,28800),cycles:integer(v.cycles),actions:Object.fromEntries(['combat','recovery','rest'].map(id=>[id,integer(v.actions?.[id])])),supplySpent:integer(v.supplySpent),efficiency:number(v.efficiency,0,1),safeRecovery:v.safeRecovery===true,fallbackReason:text(v.fallbackReason),supplyBlockedReason:text(v.supplyBlockedReason,300)||null,summary:text(v.summary,1200),reason:text(v.reason),gains};
}
