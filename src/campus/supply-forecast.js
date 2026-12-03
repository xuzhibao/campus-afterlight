import { CONFIG } from '../sim/state.js';
import { supplyNeeds } from '../sim/survivors.js';

export const SUPPLY_WINDOW=CONFIG.dayLength+CONFIG.nightLength;
const EPS=1e-8;
// Constant building balance over this short forecast; eating/drinking is
// discrete. Several survivors can need a drink at the same time. We don't
// change simulation stocks, time, staffing, consumption or save data.
export function firstMissedSupply({stock,cap,backgroundNet,meters,needs,horizon=2*SUPPLY_WINDOW}) {
  if(![stock,cap,backgroundNet,horizon,needs?.gain,needs?.threshold,needs?.restored].every(Number.isFinite)||
    horizon<=0||cap<0||needs.gain<0||needs.restored<=0)return null;
  let inventory=Math.min(cap,Math.max(0,stock)),last=0;
  const slope=backgroundNet/CONFIG.dayLength;
  const events=[];
  for(const v of meters){
    if(!Number.isFinite(v))continue;
    let meter=Math.min(100,Math.max(0,v)),elapsed=0;
    while(true){
      const until=meter>needs.threshold?0:needs.gain>0?(needs.threshold-meter)/needs.gain:Infinity;
      elapsed+=until;
      if(elapsed>horizon+EPS)break;
      // A survivor gets at most one ration per simulation tick. If several
      // would be needed immediately, use one per 1/60 simulated second.
      events.push(elapsed);
      meter=Math.max(0,Math.max(meter,needs.threshold)-needs.restored);
      if(meter>needs.threshold)elapsed+=1/60;
    }
  }
  events.sort((a,b)=>a-b);
  for(const t of events){
    inventory=Math.min(cap,Math.max(0,inventory+(t-last)*slope));
    if(inventory<1-EPS)return Math.max(0,t);
    inventory=Math.max(0,inventory-1);last=t;
  }
  return null;
}

export function campusSupplyForecast(state,balance,caps,mods,timeLeft) {
  const dawn=(state.phase==='day'?CONFIG.nightLength:0)+Math.max(0,timeLeft);
  return Object.fromEntries(['food','water'].map(key=>{
    const needs=supplyNeeds(key,mods);
    const seconds=firstMissedSupply({
      stock:state.resources[key],cap:caps[key],backgroundNet:balance[key].backgroundNet,
      meters:state.survivors.map(p=>p[needs.meter]??0),needs,
    });
    return [key,{seconds,urgent:seconds!==null&&seconds<=dawn+.05}];
  }));
}
