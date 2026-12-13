import {gridRestored} from './tiled-grid-service.js';
import {westWatchLinked} from './tiled-west-watch.js';

// The receipt belongs to the lamp, not the cabinet or the public station pin.
// Walk onto the original paver south of the pole; check sight to the pole itself.
export const EAST_LAMP=Object.freeze({
 id:627,layer:54,gid:15087,footPx:Object.freeze([2303,988]),
 paverPx:Object.freeze([2303,1000]),reach:2.8,deskReach:3.2
});
const stamp=pz=>({day:pz.dayNumber,minute:Math.floor(pz.clockMinutes)%1440});
const validTime=t=>Number.isSafeInteger(t?.day)&&t.day>0&&Number.isInteger(t.minute)&&t.minute>=0&&t.minute<1440;
const sameTime=(a,b)=>a.day===b.day&&a.minute===b.minute;
const hasCell=row=>row.type==='battery'&&!row.equipped&&!row.coreGear&&Number.isSafeInteger(row.qty)&&row.qty>0;

export function eastReceipt(state){
 const r=state?.eastWatch;
 if(!gridRestored(state)||r?.lamp!==EAST_LAMP.id||!validTime(r))return null;
 if(r.stage==='sighted'&&r.via===undefined&&r.filed===undefined)return r;
 if(r.stage==='filed'&&validTime(r.filed)&&(r.filed.day>r.day||r.filed.day===r.day&&r.filed.minute>=r.minute)&&
    (r.via==='hand'||r.via==='radio'&&westWatchLinked(state)))return r;
 return null;
}

// Two independent writes: seeing the live lamp leaves a slip; handing it in
// or transmitting it closes that same slip. Ordinary saves only carry it on.
export function keepEastReceipt(next,current,action){
 const from=eastReceipt(current),to=eastReceipt(next);
 if(action==='sign')return !from&&gridRestored(current)&&to?.stage==='sighted';
 if(!from)return !action&&!to;
 if(!to||!sameTime(from,to))return false;
 if(action==='hand'||action==='radio')return from.stage==='sighted'&&to.stage==='filed'&&to.via===action;
 return from.stage===to.stage&&from.via===to.via&&(from.stage==='sighted'||sameTime(from.filed,to.filed));
}

export function eastVisit(state,{atLamp,atDesk,locked=false}){
 if(!gridRestored(state))return null;
 const record=eastReceipt(state),stage=record?.stage??'fed';
 const here=atLamp?'lamp':atDesk?'desk':'';
 const action=stage==='fed'&&atLamp?'sign':stage==='sighted'&&atDesk?'hand':'';
 const radio=stage==='sighted'&&atLamp&&!locked&&westWatchLinked(state)&&state.bag.some(hasCell);
 return {stage,here,action,radio,record};
}

export function signEastWatch(state,action,context,commit){
 const visit=eastVisit(state,context),pz=state.pz;
 if(!visit||!context.active||!pz||pz.fallenSurvivor||pz.knockoutPending||pz.drivingVehicleId||
    !(action==='radio'?visit.radio:action&&visit.action===action))return 'unavailable';
 const old=state.eastWatch,bag=state.bag,previous=state.rpg;
 if(action==='radio'){
  const i=bag.findIndex(hasCell),cell=bag[i];
  state.bag=bag.slice();
  if(cell.qty===1)state.bag.splice(i,1);else state.bag[i]={...cell,qty:cell.qty-1};
 }
 state.eastWatch=action==='sign'
  ?{lamp:EAST_LAMP.id,stage:'sighted',...stamp(pz)}
  :{...old,stage:'filed',via:action,filed:stamp(pz)};
 let saved=false;
 try{
  saved=!!eastReceipt(state)&&commit({eastAction:action});
  return saved?action:'not-saved';
 }finally{
  if(!saved){
   state.bag=bag;
   if(previous===undefined)delete state.rpg;else state.rpg=previous;
   if(old===undefined)delete state.eastWatch;else state.eastWatch=old;
  }
 }
}

const clock=minute=>String(Math.floor(minute/60)).padStart(2,'0')+':'+String(minute%60).padStart(2,'0');
export function eastEntry(r){
 if(r.stage==='sighted')return clock(r.minute)+' 验灯 · 纸单在手';
 return clock(r.filed.minute)+(r.via==='hand'?' 周衡工坊收单':' 西台收报 · 电池 −1');
}
export function eastOrder(visit){
 const {stage,here,radio,record}=visit;
 if(stage==='fed')return here==='lamp'
  ?{status:'到灯下了',title:'看清灯罩里的光',detail:'按 [E] 在回单上记下验灯时间。'}
  :{status:'供电恢复',title:'检修步道的路灯已亮',detail:'东区应急电站 · 到灯下按 [E] 验灯。',walk:'走到灯下'};
 if(stage==='filed')return {status:'已签收',title:'检修步道 · 灯下回单',detail:eastEntry(record)+' · [B] 查阅'};
 if(here==='desk')return {status:'纸单在手',title:'周衡工坊 · 收件处',detail:'按 [E] 递上验灯回单。'};
 return {status:clock(record.minute)+' 验灯',title:'把回单送到周衡工坊',
   detail:radio?'走回工坊，或用一节电池回电西台。':'沿检修步道返回，交纸单不耗电池。',walk:'送纸单'};
}
