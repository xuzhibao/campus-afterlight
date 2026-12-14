import {FIXED_DT} from '../core/sim-engine.js';
import {beaconOutput} from '../core/power-graph.js';

export const channels = [
  ['lifeSupport','维生力场','lowLife'],
  ['overdrive','工业超载','highDrive'],
  ['beacon','广域信标','highSignal']
];

// The paper slip is disposable. Moving a knob transfers points clockwise
// without mutating a live allocation or settling a bonus.
export function slideAllocation(current,id,value) {
  const next = {...current};
  const index = channels.findIndex(([name])=>name===id);
  let change = value-next[id];
  next[id] = value;
  for (let n=1;n<channels.length;n++) {
    const other = channels[(index+n)%channels.length][0];
    const balance = Math.max(0,next[other]-change);
    change -= next[other]-balance;
    next[other] = balance;
  }
  return next;
}

const percent = ratio=>Math.round(ratio*100)+'%';
const amount = n=>Number(n.toFixed(2));

export function towerReadout(tower) {
  return '总盾 '+amount(tower.shield ?? 0)+' · 工业盾 '+amount(tower.industrialShield ?? 0)+
    ' · 工业×'+(tower.industrialRate ?? 1);
}

// An escort and a dose are distinct. Only the station's own receipt may say
// a patient recovered health, and no medicine is drawn from the squad cap.
export function careReadout(frame,id,selected) {
  const {care} = frame.factions[id];
  if (!frame.beacon.policy) return {line:'',field:'',help:''};
  const {careRange,hpPerCare} = frame.beacon.policy.lifeSupport;
  const help = '护卫或工程班组在通电主站 '+careRange+' 米内停步，每份补给恢复至多 '+hpPerCare+' 点生命。';
  const {units} = frame.entities;
  const patient = units[care?.unitId], last = care?.lastCare;
  const receipt = last && Math.ceil(last.beforeHp)+'→'+Math.ceil(last.afterHp);
  const progress = Math.floor((care?.progress ?? 0)*100)+'%';
  const activity = patient ? patient.name+' '+progress :
    care?.depotId===null ? '主站离线' : last ? '主站待命' : '护卫、工程停驻主站 '+careRange+'m 内';
  const line = '救护　'+activity+' · 已用 '+(care?.used ?? 0)+' 份'+
    (last ? ' · 上次 '+units[last.unitId].name+' '+receipt : '');
  const recent = last && (frame.meta.tick-last.tick)*FIXED_DT<3 && last.unitId===selected?.id;
  let field = '';
  if (selected && (selected.id===patient?.id || recent)) {
    const hp = recent ? '上次救护 '+receipt : '生命 '+Math.ceil(selected.hp)+'/'+selected.maxHp;
    field = hp+(selected.id===patient?.id ? ' · 救护 '+progress : '');
  }
  return {line,field,help};
}

export function beaconPanel(frame,id,plan=frame.beacon.alloc) {
  const state = frame.beacon;
  if (state.ownerFactionId!==id || !state.alloc) return null;
  const {resources,powerRate,care} = frame.factions[id];
  const changed = channels.some(([key])=>plan[key]!==state.alloc[key]);
  const applied = beaconOutput(frame,id);
  const proposed = changed ? beaconOutput(frame,id,plan) : applied;
  const towers = frame.map.powerGraph.nodes.filter(n=>n.connected && n.factionId===id)
    .map(n=>frame.entities.structures[n.structureId]).filter(s=>s?.kind==='turret');
  const held = towers.reduce((sum,tower)=>sum+(tower.industrialShield ?? 0),0);
  const remain = Math.ceil(state.cooldownTicks*FIXED_DT);
  const supply = ratio=>care?.depotId===null ? '停运' : percent(ratio);
  const live = '实况　电力 '+resources.powerUsed+'/'+resources.powerProduced+
    ' · 电网效能 '+(applied.online ? percent(powerRate) : '离线')+' · 救护补给 '+supply(care.rate);
  const industry = '增容 +'+applied.bonusPower+' · 联网塔 '+towers.length+
    (towers.length ? ' · 工业盾余 '+amount(held)+' · 工业射速×'+applied.turretRate : ' · 塔位空闲')+
    ' · 工业工速×'+applied.buildRate;
  const draft = changed ? '拟调　补给 '+supply(proposed.careRate)+' · 增容 +'+proposed.bonusPower+
    ' · 每塔盾额 +'+proposed.turretShield+' · 塔速×'+proposed.turretRate+' · 工业工速×'+proposed.buildRate : '';
  return {applied,proposed,changed,remain,live,industry,draft};
}
