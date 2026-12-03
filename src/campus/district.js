import { districtTiming } from './district-timing.js';
import { fieldPerimeter, fieldRoute, fieldRouteVia, issueFieldOrder, STRIDE } from './field.js';
import { SITE_DEFS, SCAVENGE_DAY_SECONDS, SCAVENGE_NIGHT_SECONDS, CARRY_LOAD, districtCargo, validateManifest } from './district-stock.js';
import { CONFIG, pushEvent } from '../sim/state.js';
import { BUILDING_DEFS } from '../buildings/definitions.js';
import { effectiveCaps } from '../sim/economy.js';

export const RESOURCE_NAMES = {food:'食物',water:'水',metal:'金属',wood:'木材',fuel:'燃料'};
export const manifestText = goods => Object.entries(goods).filter(([,n])=>n>0).map(([k,n])=>RESOURCE_NAMES[k]+' '+n).join('、');
const sum = m => Object.values(m).reduce((p,q)=>p+q,0);
const same = (a,b) => a?.x===b?.x && a?.z===b?.z;
const fail = why => ({ok:false,why});
const ok = {ok:true};
const hq = state => state.buildings.find(b=>b.defId==='hq' && b.hp>0);
const pawn = (state,id) => state.survivors.find(p=>p.id===id);
function initial() {
  return {stock:Object.fromEntries(Object.entries(SITE_DEFS).map(([id,site])=>[id,{...site}])), haul:null, deliveries:0, last:null};
}

const northVia=(site,routeId)=>routeId==='north'?site.northVia:null;
export const districtRouteNames={fast:'最短路线',north:'绕北街'};

export function districtEstimate(state,grid,id,siteId,routeId='fast') {
  const site=Object.hasOwn(grid.district.locations,siteId) && grid.district.locations[siteId], s=pawn(state,id);
  if (!site || !s || state.evacuation?.carrierId===id || state.evacuation?.escortId===id) return null;
  const workplace=state.buildings.find(b=>b.id===s.buildingId);
  const start=s.field?[s.field.next??s.field]:fieldPerimeter(grid,workplace??hq(state));
  const ends=fieldPerimeter(grid,hq(state));
  function min(routes) {
    const lengths=routes.filter(Boolean).map(t=>t.length-1);
    return lengths.length ? Math.min(...lengths) : Infinity;
  }
  const out=min(start.map(p=>fieldRouteVia(grid,p,site.point,northVia(site,routeId)))), back=min(ends.map(p=>fieldRoute(grid,site.point,p)));
  if (!Number.isFinite(out+back)) return null;
  return {outward:out, back};
}

export function districtRouteTiming(state,route) {
  return route && districtTiming({
    phase:state.phase,timeInPhase:state.timeInPhase,
    outwardSeconds:route.outward/STRIDE,returnSeconds:route.back/STRIDE,
    dayLength:CONFIG.dayLength,nightLength:CONFIG.nightLength,
    daySearchSeconds:SCAVENGE_DAY_SECONDS,nightSearchSeconds:SCAVENGE_NIGHT_SECONDS,
  });
}

export function beginDistrictHaul(state,grid,id,siteId,{duskRecall=false,routeId='fast',target=null}={}) {
  if (!grid.district || state.gameOver) return fail('当前无法外出搜集。');
  if (duskRecall && state.phase!=='day') return fail('已经入夜，不能执行日间外勤。');
  state.district ??= initial();
  const data=state.district;
  if (data.haul) return fail('已有一趟搜集任务。');
  if (!pawn(state,id)) return fail('请先选择外勤队员。');
  if (state.evacuation?.carrierId===id || state.evacuation?.escortId===id) return fail('请另选未参与撤离的队员。');
  const site=Object.hasOwn(grid.district.locations,siteId) && grid.district.locations[siteId];
  if (!site || !sum(data.stock[siteId])) return fail('该地点的补给已搜尽。');
  if (target !== null && (typeof target !== 'string' || !Object.hasOwn(SITE_DEFS[siteId], target) || !sum(districtCargo(data.stock[siteId], target)))) return fail('指定的物资已搜尽，请更换目标。');
  if(routeId!=='fast' && !northVia(site,routeId)) return fail('这个地点没有指定路线。');
  const plan=issueFieldOrder(state,grid,id,'guard',site.point,'district',{via:northVia(site,routeId)});
  if (!plan.ok) return plan;
  data.haul={id,siteId,phase:'out',progress:0,cargo:{},returnWait:0,duskRecall:duskRecall===true,routeId,target};
  pushEvent(state,'field','队员 #'+id+' 已出发前往'+site.name+(routeId==='north'?'，绕北街去，回程走最短路线。':'。'));
  return ok;
}

export function abandonDistrictHaul(state,grid,{atDusk=false}={}) {
  const h=state.district?.haul;
  if (!h || h.phase!=='out') return fail('现在没有可提前结束的搜集。');
  const plan=issueFieldOrder(state,grid,h.id,'return',null,'district');
  if (plan.ok) {
    state.district.haul=null;
    state.district.last=atDusk?'入夜撤回，队员正在回营；现场补给未动。':'已放弃本趟搜集，队员正在回营；现场补给未动。';
    if(atDusk) pushEvent(state,'field',state.district.last);
  }
  return plan;
}

export function tickDistrict(state,grid,dt) {
  if (!grid.district || state.gameOver) return;
  state.district ??= initial();
  const d=state.district, h=d.haul;
  if (!h) return;
  const s=pawn(state,h.id);
  if (!s) {
    d.last=h.phase==='out'?'队员遇难，未取得补给。':'队员遇难，携带的补给遗失。';
    d.haul=null;
    pushEvent(state,'field',d.last);
    return;
  }
  const site=grid.district.locations[h.siteId];
  if (h.phase==='out') {
    const f=s.field;
    if (!f || f.order!=='guard' || !same(f.destination,site.point)) {
      d.haul=null;
      d.last='外勤命令已改变，本趟未取得补给。';
      pushEvent(state,'field',d.last);
      return;
    }
    if (h.duskRecall && state.phase==='night') {
      if(h.returnWait<=0){
        if(!abandonDistrictHaul(state,grid,{atDusk:true}).ok) h.returnWait=1;
      }else h.returnWait=Math.max(0,h.returnWait-dt);
      return; // Never collect after dark when recall could not yet find a route.
    }
    if (f.blocked || f.via || f.next || f.path.length || !same(f,site.point)) return;
    const sec=state.phase==='night'?SCAVENGE_NIGHT_SECONDS:SCAVENGE_DAY_SECONDS;
    h.progress=Math.min(1,h.progress+dt/sec);
    if (h.progress<1) return;
    h.cargo=districtCargo(d.stock[h.siteId],h.target);
    for(const [key,n] of Object.entries(h.cargo)) d.stock[h.siteId][key]-=n;
    h.phase='waiting';
    pushEvent(state,'field','找到'+manifestText(h.cargo)+'，带回避难所才会入库。');
  }
  if(h.phase==='waiting') {
    h.returnWait=Math.max(0,h.returnWait-dt);
    if(h.returnWait>0) return;
    const plan=issueFieldOrder(state,grid,h.id,'return',null,'district');
    if(!plan.ok){h.returnWait=1;return;}
    h.phase='back';
  }
  if(h.phase==='back' && !s.field) {
    const caps=effectiveCaps(state,BUILDING_DEFS), received={};
    let excess=0;
    for(const [key,n] of Object.entries(h.cargo)) {
      const room=Math.max(0,Math.floor((caps[key]??0)-(state.resources[key]??0)+1e-6));
      const accept=Math.min(room,n);
      if(accept>0){state.resources[key]+=accept;received[key]=accept;}
      excess+=n-accept;
    }
    d.deliveries++;
    d.haul=null;
    d.last='第 '+d.deliveries+' 趟外勤已返回：'+(manifestText(received)||'无')+' 入库。'+(excess?'仓满，'+excess+' 件未收。':'');
    pushEvent(state,'field',d.last);
  }
}

export function districtReport(state) {
  return state.district ?? initial();
}

export function districtDayRemaining(state) {
  return state.phase==='day'?Math.max(0,Math.ceil(CONFIG.dayLength-state.timeInPhase)):0;
}

export function serializeDistrict(state) {
  const d=state.district;
  return d?{stock:d.stock,haul:d.haul,deliveries:d.deliveries,last:d.last}:null;
}

export function restoreDistrict(state,grid,saved) {
  if(!grid.district) return;
  const d=initial();
  state.district=d;
  if(!saved) return;
  for(const [id,seed] of Object.entries(SITE_DEFS)) {
    const prior=saved.stock?.[id];
    if(!prior||!Object.values(seed).length) continue;
    for(const [k,cap] of Object.entries(seed)){
      const n=prior[k];
      if(Number.isSafeInteger(n)&&n>=0&&n<=cap)d.stock[id][k]=n;
    }
  }
  if(Number.isSafeInteger(saved.deliveries)&&saved.deliveries>=0) d.deliveries=saved.deliveries;
  if(typeof saved.last==='string') d.last=saved.last.slice(0,180);
  const h=saved.haul;
  if(!h || !Object.hasOwn(SITE_DEFS,h.siteId) || !['out','waiting','back'].includes(h.phase)) return;
  const f=pawn(state,h.id)?.field;
  if(!f || (h.phase==='back'?f.order!=='return':(f.order!=='guard'||!same(f.destination,grid.district.locations[h.siteId].point)))) return;
  const cargo=validateManifest(h.cargo);
  if(sum(cargo)>CARRY_LOAD || Object.entries(cargo).some(([k,n])=>!Object.hasOwn(SITE_DEFS[h.siteId],k)||n+d.stock[h.siteId][k]>SITE_DEFS[h.siteId][k])) return;
  const target=typeof h.target==='string' && Object.hasOwn(SITE_DEFS[h.siteId],h.target) ? h.target : null;
  if (target!==null && (h.phase==='out' ? !sum(districtCargo(d.stock[h.siteId],target)) : Object.keys(cargo).some(k=>k!==target))) return;
  d.haul={id:h.id,siteId:h.siteId,target,phase:h.phase,progress:Number.isFinite(h.progress)?Math.min(1,Math.max(0,h.progress)):0,cargo,returnWait:0,duskRecall:h.duskRecall===true,routeId:h.routeId==='north'&&grid.district.locations[h.siteId].northVia?'north':'fast'};
}
