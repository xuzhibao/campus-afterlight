import { fieldReport } from './team-log.js';
import catalog from '../../../public/ember-campus/data/blueprints.json' with {type:'json'};
import { immutable } from './world-state.js';
import { navigationFor, observedBarriers } from './obstacles.js';
import { engineerAssignment, demolitionRefund } from './engineering.js';
import { LINK_RANGE, linkable, refreshPowerGraph, beaconOutput } from './power-graph.js';
import { canObserve } from './fog-of-war.js';
import { tiledFootFree, tiledLineClear } from '../tiled-campus.js';

export { engineerAssignment, demolitionRefund, eta as constructionEta };
export const BLUEPRINTS = immutable(catalog);
const {standards,chassis,triggers,effects,deliveries,engineerRange,retrofitRange,retrofitTicks,buildTicks} = BLUEPRINTS;
const widestFoot = Math.max(...Object.values(chassis).map(base=>base.footprint));
const own = (obj,key) => Object.hasOwn(obj,key) ? obj[key] : undefined;
const fail = (code,message,missing) => missing === undefined ? {ok:false,code,message} : {ok:false,code,message,missing};
const distance = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
// Pixel anchors use 0.2 m increments. A 36 × 48 px offset can subtract
// to 12.000000000000046 m at the R277 origin, exactly on the reach boundary.
const inReach = (a,b,radius) => distance(a,b)<=radius+1e-10;
const visibleLine = (nav,a,b) => tiledLineClear(nav,[a.x,a.z],[b.x,b.z]);

export function findBlueprint(faction,id) {
  return own(standards,id) ?? own(faction.customBlueprints,id);
}

// Both the workbench and installed structures read the same four-part spec.
// Keep the shot multiplier separate from the change in attack interval.
export function blueprintStats(spec) {
  const base = chassis[spec.chassis], trigger = triggers[spec.trigger];
  const effect = effects[spec.effect], delivery = deliveries[spec.delivery];
  const damage = effect.damage*trigger.strengthPercent/100;
  const cooldownTicks = effect.cooldownTicks + delivery.extraTicks;
  return {
    kind:spec.chassis, trigger:spec.trigger, effect:spec.effect, delivery:spec.delivery,
    hp:base.hp, footprint:base.footprint, power:base.power*trigger.powerPercent/100,
    scrapCost:base.scrapCost + trigger.scrapCost + delivery.scrapCost,
    emberCoreCost:base.emberCoreCost + delivery.emberCoreCost,
    damage, cooldownTicks, range:effect.range + delivery.rangeDelta, maxTargets:delivery.maxTargets,
    dps:damage*20/cooldownTicks, description:trigger.description+' · '+delivery.description
  };
}

export function retrofitCost(before,after) {
  const a = blueprintStats(before), b = blueprintStats(after);
  return {scrap:Math.max(0,b.scrapCost-a.scrapCost),emberCore:Math.max(0,b.emberCoreCost-a.emberCoreCost)};
}

const text = value => typeof value === 'string' && value.trim().length > 0;
const only = (input,keys) => Object.keys(input).every(key=>keys.includes(key));

export function readBlueprintPayload(type,input) {
  if (!text(input.blueprintId)) return null;
  if (type==='BUILD_BLUEPRINT') {
    const {blueprintId,pos,rotation,engineerId} = input;
    if (!only(input,['blueprintId','pos','rotation','engineerId']) ||
        !Number.isFinite(pos?.x) || !Number.isFinite(pos?.z) || !Number.isFinite(rotation) ||
        (engineerId!==undefined && !text(engineerId))) return null;
    return {blueprintId,pos:{x:pos.x,z:pos.z},rotation,...(engineerId ? {engineerId} : {})};
  }
  if (type==='MODIFY_BLUEPRINT_SLOT') {
    const {blueprintId,slot,moduleId,targetStructureId,saveAs} = input;
    if (!only(input,['blueprintId','slot','moduleId','targetStructureId','saveAs']) ||
        !['trigger','delivery','effect'].includes(slot) || !text(moduleId) ||
        (targetStructureId !== undefined && (!text(targetStructureId) || saveAs!==undefined)) ||
        (targetStructureId === undefined && !text(saveAs))) return null;
    return {blueprintId,slot,moduleId,...(targetStructureId ? {targetStructureId} : {saveAs:saveAs.trim()})};
  }
  return null;
}

function structures(state) { return Object.values(state.entities.structures); }

function engineers(state,factionId,pos,engineerId) {
  return Object.values(state.entities.units).filter(u => u.kind==='engineer' && u.hp>0 && !u.clearance &&
    u.factionId===factionId && (!engineerId || u.id===engineerId) && !u.escortWith && !engineerAssignment(state,u.id))
    .sort((a,b)=>distance(a,pos)-distance(b,pos));
}

// Work orders reserve the positive difference, without touching the ledger
// before completion. Changing assignment or demolishing releases it in full.
export function materialGaps(state,factionId,{scrap:requiredScrap=0,emberCore:requiredCores=0}) {
  const resources = state.factions[factionId].resources;
  let scrap = resources.scrap, emberCore = resources.emberCore;
  for (const b of structures(state)) if (b.factionId===factionId && b.retrofit) {
    scrap -= b.retrofit.cost.scrap;
    emberCore -= b.retrofit.cost.emberCore;
  }
  return {...(scrap<requiredScrap ? {scrap:requiredScrap-scrap} : {}),
    ...(emberCore<requiredCores ? {emberCore:requiredCores-emberCore} : {})};
}

export function affordable(state,factionId,cost) {
  const {scrap,emberCore}=materialGaps(state,factionId,cost);
  if (scrap) return fail('NO_SCRAP','建材缺 '+scrap+'，请回收旧工事。',{scrap});
  if (emberCore) return fail('NO_CORE','余烬核缺 '+emberCore+'，请改用单体直射。',{emberCore});
  return null;
}

function spend(resources,cost) {
  resources.scrap -= cost.scrap;
  resources.emberCore -= cost.emberCore;
}

function feeder(state,nav,site) {
  return state.map.powerGraph.nodes.filter(n=>n.connected && linkable(nav,n,site))
    .sort((a,b)=>distance(a,site)-distance(b,site))[0];
}

function workRate(state,id) {
  const {buildRate}=beaconOutput(state,id);
  return state.factions[id].powerRate*buildRate;
}

const eta=(work,rate)=>Math.ceil(work/rate-1e-10);

export function previewBuild(state,factionId,blueprintId,pos,nav,engineerId) {
  const faction = own(state.factions,factionId);
  const spec = faction && findBlueprint(faction,blueprintId);
  if (!spec) return fail('NO_BLUEPRINT','本队没有此图纸，请重选蓝图。');
  const stats = blueprintStats(spec);
  const cost = {scrap:stats.scrapCost,emberCore:stats.emberCoreCost};
  const shortage = affordable(state,factionId,cost);
  if (shortage) return shortage;
  const surveyed=faction.barrierMemory ? observedBarriers(faction.barrierMemory) : state.map.barriers;
  nav=navigationFor(nav.survey??nav,surveyed);
  const {x,z} = pos, half = stats.footprint/2;
  if (!tiledFootFree(nav,x,z) || ![-half,half].every(dx=>[-half,half].every(dz=>
      tiledFootFree(nav,x+dx,z+dz) && tiledLineClear(nav,[x,z],[x+dx,z+dz])))) {
    return fail('BLOCKED','地面受阻，请在空地落桩。');
  }
  // Survey a fixed clearance margin *before* checking occupied space. Its
  // size depends on the catalogue, never on an opponent's hidden footprint.
  const extent = half + widestFoot/2;
  if (![-extent,0,extent].every(dx=>[-extent,0,extent].every(dz=>
      canObserve(state,nav,factionId,{x:x+dx,z:z+dz})))) {
    return fail('NO_SIGHT','工位边缘在视野外，请派班组靠近。');
  }
  for (const b of structures(state)) {
    const margin = half + (own(chassis,b.kind)?.footprint ?? 2)/2;
    if (Math.abs(x-b.x)<margin && Math.abs(z-b.z)<margin &&
        (b.factionId===factionId || canObserve(state,nav,factionId,b))) {
      return fail('OCCUPIED','工位已占用，请移至空地。');
    }
  }
  const site = {x,z,factionId};
  const node=feeder(state,nav,site);
  if (!node) return fail('NO_LINK','通电节点超出 '+LINK_RANGE+' 米或线路受阻，请先铺设中继。');
  const worker=engineers(state,factionId,pos,engineerId).find(u=>!u.orders.length && !u.path.length &&
    inReach(u,pos,engineerRange) && visibleLine(nav,u,pos));
  if (!worker) return fail('NO_ENGINEER','工程班组忙碌或超出 '+engineerRange+' 米，请调至工位附近。');
  const rate=workRate(state,factionId);
  return {ok:true,link:{id:node.id,x:node.x,z:node.z},engineerId:worker.id,cost,
    rate,totalTicks:buildTicks,remainingTicks:eta(buildTicks,rate)};
}

function build(state,nav,{factionId,seq,payload}) {
  const {blueprintId,pos,rotation,engineerId} = payload;
  const preview = previewBuild(state,factionId,blueprintId,pos,nav,engineerId);
  if (!preview.ok) return preview;
  const faction = state.factions[factionId], spec = findBlueprint(faction,blueprintId);
  const stats = blueprintStats(spec);
  const id = factionId+'-built-'+seq;
  if (Object.hasOwn(state.entities.structures,id)) return fail('DUPLICATE','该工位已有登记，请重选落点。');
  spend(faction.resources,preview.cost);
  state.entities.structures[id] = {
    id,factionId,kind:stats.kind,...pos,rotation,hp:stats.hp,maxHp:stats.hp,scrapCost:stats.scrapCost,
    blueprintId,blueprint:{...spec},powered:false,cooldownTicks:0,
    construction:{engineerId:preview.engineerId,totalTicks:buildTicks,progress:0,
      rate:preview.rate,remainingTicks:preview.remainingTicks,stalled:null,linkId:preview.link.id}
  };
  return {ok:true,structureId:id,blueprintId,spent:preview.cost,engineerId:preview.engineerId,
    totalTicks:buildTicks,rate:preview.rate,remainingTicks:preview.remainingTicks};
}

// Uncommissioned sites reserve their real footprint but are not grid nodes.
// A cancellation returns only paid scrap; hostile destruction returns nothing.
export function cancelConstruction(state,site) {
  const refund=demolitionRefund(site);
  delete state.entities.structures[site.id];
  state.factions[site.factionId].resources.scrap+=refund;
  return refund;
}

// All crews earn work against the same pre-handover grid. Waiting sites keep
// their material and progress. A new reachable feeder resumes the existing job.
export function tickConstruction(state,nav) {
  const ready=[];
  for (const site of structures(state)) {
    const job=site.construction;
    if (!job) continue;
    const worker=state.entities.units[job.engineerId];
    const link=feeder(state,nav,site);
    const present=worker?.hp>0 && worker.factionId===site.factionId &&
      inReach(worker,site,engineerRange) && visibleLine(nav,worker,site);
    job.linkId=link?.id??null;
    job.stalled=!present ? 'NO_ENGINEER' : !link ? 'NO_LINK' : null;
    if (job.stalled) {
      job.rate=0;
      job.remainingTicks=null;
      continue;
    }
    job.rate=workRate(state,site.factionId);
    // Carry fractions of a work tick between power changes. Quantising work
    // avoids a spurious 101st step when adding 0.6 one hundred times.
    const done=Math.round((job.progress*job.totalTicks+job.rate)*1e6)/1e6;
    if (done>=job.totalTicks) ready.push(site);
    else {
      job.progress=done/job.totalTicks;
      job.remainingTicks=eta(job.totalTicks-done,job.rate);
    }
  }
  if (!ready.length) return;
  for (const site of ready) {
    const {id,factionId,x,z}=site;
    delete site.construction;
    fieldReport(state,factionId,'COMMISSIONED',site.blueprint.name+'已竣工',site);
    // The site has no shield. A hit may have written zero before commissioning.
    delete site.shield;
    state.map.powerGraph.nodes.push({id,structureId:id,factionId,x,z,
      load:blueprintStats(site.blueprint).power,production:0,root:false});
  }
  refreshPowerGraph(state,nav);
}

function saveVariant(faction,source,after,name) {
  if (Array.from(name).length>24 || /[\x00-\x1f<>]/u.test(name)) {
    return fail('BAD_NAME','图纸名称限 24 字，请调整呼号。');
  }
  const variants = faction.customBlueprints;
  const existing = [...Object.values(standards),...Object.values(variants)].find(v=>v.name===name);
  if (existing && (existing.id!==source.id || Object.hasOwn(standards,existing.id))) {
    return fail('NAME_TAKEN','图纸名称已登记，请另取呼号。');
  }
  const id = existing?.id ?? 'custom-'+(Object.keys(variants).length+1);
  const custom = {...after,id,name};
  variants[id] = custom;
  return {ok:true,blueprintId:id,custom:{...custom}};
}

function modify(state,nav,{factionId,payload},route) {
  const {blueprintId,slot,moduleId,targetStructureId,saveAs} = payload;
  if (slot==='effect') return fail('LOCKED_SLOT','核心效应已铆定，请调整触发器或传导形态。');
  if (!Object.hasOwn(slot==='trigger' ? triggers : deliveries,moduleId)) {
    return fail('NO_MODULE','模块与插槽不符，请重选模块。');
  }
  const faction = state.factions[factionId];
  const target = targetStructureId && own(state.entities.structures,targetStructureId);
  if (targetStructureId && (target?.factionId!==factionId || !(target.hp>0))) {
    return fail('NOT_OWNER','工事不受调度，请选己方设施。');
  }
  if (target?.construction) return fail('IN_PROGRESS','工事尚未接通，请等候班组完工。');
  if (target?.retrofit) return fail('IN_PROGRESS','工程班组正在作业，请等候交接。');
  const source = target?.blueprint ?? findBlueprint(faction,blueprintId);
  if (!source || source.id!==blueprintId ||
      (target && (target.kind!==source.chassis || (target.blueprintId ?? target.kind)!==blueprintId))) {
    return fail('NO_BLUEPRINT','图纸与工事不符，请重选蓝图。');
  }
  if (source[slot]===moduleId) return fail('NO_CHANGE','模块已经装配，请重选模块。');
  const after = {...source,[slot]:moduleId};
  if (!target) return saveVariant(faction,source,after,saveAs);
  const cost = retrofitCost(source,after);
  const shortage = affordable(state,factionId,cost);
  if (shortage) return shortage;
  for (const worker of engineers(state,factionId,target)) {
    const close = inReach(worker,target,retrofitRange) && visibleLine(nav,worker,target);
    const path = close ? [] : route(nav,[worker.x,worker.z],[target.x,target.z]);
    if (!path) continue;
    worker.orders=[];
    worker.path=path;
    target.retrofit = {engineerId:worker.id,remainingTicks:retrofitTicks,totalTicks:retrofitTicks,
      approaching:!close,blueprint:after,cost};
    return {ok:true,structureId:target.id,engineerId:worker.id,remainingTicks:retrofitTicks,cost};
  }
  return fail('NO_ENGINEER','工程班组忙碌或通路受阻，请调派其他班组。');
}

export function executeBlueprint(state,nav,cmd,route) {
  return cmd.type==='BUILD_BLUEPRINT' ? build(state,nav,cmd) : modify(state,nav,cmd,route);
}

export function cancelRetrofit(state,unitId) {
  for (const target of structures(state)) {
    if (target.retrofit?.engineerId!==unitId) continue;
    const worker=state.entities.units[unitId];
    if (worker && target.retrofit.approaching) worker.path=[];
    delete target.retrofit;
  }
}

export function tickBlueprints(state,nav) {
  let changed = false;
  for (const target of structures(state)) {
    const job = target.retrofit;
    if (!job) continue;
    const worker = state.entities.units[job.engineerId];
    if (!(worker?.hp>0) || worker.factionId!==target.factionId || !(target.hp>0)) {
      delete target.retrofit;
      continue;
    }
    const close = inReach(worker,target,retrofitRange) && visibleLine(nav,worker,target);
    if (job.approaching && worker.path.length && !close) continue;
    if (!close) {
      delete target.retrofit;
      continue;
    }
    if (job.approaching) {
      worker.path=[];
      job.approaching=false;
      continue;
    }
    if (--job.remainingTicks>0) continue;
    const resources = state.factions[target.factionId].resources;
    const node = state.map.powerGraph.nodes.find(n=>n.structureId===target.id);
    delete target.retrofit;
    if (!node || resources.scrap<job.cost.scrap || resources.emberCore<job.cost.emberCore) continue;
    const stats = blueprintStats(job.blueprint);
    spend(resources,job.cost);
    target.blueprint = job.blueprint;
    target.blueprintId = job.blueprint.id;
    target.scrapCost = stats.scrapCost;
    node.load = stats.power;
    changed = true;
  }
  if (changed) refreshPowerGraph(state,nav);
}
