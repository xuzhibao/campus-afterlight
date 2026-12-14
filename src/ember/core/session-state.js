import {CommandQueue} from './command-queue.js';
import {BLUEPRINTS,blueprintStats,retrofitCost,constructionEta} from './blueprint-system.js';
import {TEAM_LOG_LIMIT,readTeamChat} from './team-log.js';
import {teamRequest} from './team-orders.js';
import {updateFog,factionView} from './fog-of-war.js';
import {rivalOrder,rivalTurn} from './local-rival.js';
import {refreshPowerGraph,DISCONNECT_TICKS} from './power-graph.js';
import {updateEvents} from './campaign-events.js';
import {navigationFor} from './obstacles.js';
import {tiledFootFree} from '../tiled-campus.js';

const record=v=>v!==null && typeof v==='object' && !Array.isArray(v);
const point=p=>Number.isFinite(p?.x) && Number.isFinite(p.z);
const count=n=>Number.isSafeInteger(n) && n>=0;
const amount=n=>Number.isFinite(n) && n>=0;
const share=n=>amount(n) && n<=1;
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const keys=(a,b)=>record(a) && equal(Object.keys(a).sort(),Object.keys(b).sort());
const matches=(item,model,except=[])=>record(item) &&
  Object.entries(model).every(([k,v])=>except.includes(k) || equal(v,item[k]));
function check(condition) {
  if(!condition) throw new RangeError('会话状态不符');
}

function commands({meta,factions,entities}) {
  const {pending,lastSeq}=meta.commands;
  check(record(lastSeq) && Array.isArray(pending));
  for(const [id,n] of Object.entries(lastSeq)) check(Object.hasOwn(factions,id) && count(n));
  // A queued order can have an older sequence than a pause already settled.
  // Re-parse into an empty reservation book rather than cancelling that order.
  const book={pending:[],lastSeq:Object.create(null)};
  const seal={};
  const queue=new CommandQueue({factions,meta:{...meta,commands:book}},undefined,seal);
  for(const cmd of pending) {
    if(meta.humanSeats) check(cmd.tick===meta.tick+1 && entities.units[cmd.actorId]?.factionId===cmd.factionId &&
      (cmd.type!=='SET_PAUSED' || cmd.factionId===meta.hostFactionId));
    check(Object.hasOwn(factions,cmd.factionId) && queue.enqueue(cmd,seal).ok);
    check(equal(cmd,book.pending.at(-1)));
  }
  meta.commands.lastSeq=Object.assign(Object.create(null),lastSeq);
}

// A paused rival can reserve only its own decision for the next tick.
// The rival cannot receive orders from a host-authored file.
function checkRival(state,nav) {
  const {meta,factions}=state;
  const id=Object.keys(factions).find(key=>factions[key].type==='local_ai');
  check(id);
  const pending=meta.commands.pending.filter(cmd=>cmd.factionId===id);
  const intent=meta.paused && rivalTurn(meta.tick) && rivalOrder(factionView(state,nav,id));
  const book={pending:[],lastSeq:Object.create(null)};
  if(intent) new CommandQueue({factions,meta:{tick:meta.tick,hostFactionId:meta.hostFactionId,commands:book}}).enqueue(intent);
  check(equal(book.pending,pending));
}

function blueprint(spec) {
  check(record(spec) && typeof spec.name==='string' && spec.name.length>0 &&
    Array.from(spec.name).length<=24 && !/[\x00-\x1f<>]/u.test(spec.name) &&
    Object.hasOwn(BLUEPRINTS.chassis,spec.chassis) && Object.hasOwn(BLUEPRINTS.triggers,spec.trigger) &&
    Object.hasOwn(BLUEPRINTS.deliveries,spec.delivery) &&
    Object.values(BLUEPRINTS.standards).some(s=>s.chassis===spec.chassis && s.effect===spec.effect));
  return blueprintStats(spec);
}

// The archive contains only raw journal lines and queue reservations. A
// display claim must always be reconstructed from these, never imported.
function journal({meta,entities},id,{eventLog:log}) {
  check(Array.isArray(log) && log.length<=TEAM_LOG_LIMIT);
  const sequences=new Set(meta.commands.pending.filter(c=>c.factionId===id).map(c=>c.seq));
  const claims=new Map();
  for(const e of log) {
    check(count(e.tick) && e.tick>0 && e.tick<=meta.tick && count(e.seq) &&
      ['player','report','alert','order'].includes(e.kind) && typeof e.type==='string' &&
      readTeamChat(e) && (!e.pos || point(e.pos)) && !('dispatch' in e || 'reply' in e));
    if(e.seq) {
      check(e.seq<=meta.commands.lastSeq[id] && !sequences.has(e.seq));
      sequences.add(e.seq);
    } else check(['COMMISSIONED','ZONE_CAPTURED'].includes(e.type));
    if('caretaker' in e) check(meta.humanSeats && e.caretaker===true && !e.requestSeq &&
      ['UNIT_ORDER','HERO_CONTROL','BUILD_BLUEPRINT'].includes(e.type) && ['order','alert'].includes(e.kind));
    if('superseded' in e) check(e.superseded===true && teamRequest(e));
    if(!('requestSeq' in e)) {
      check(!('spent' in e || 'alert' in e));
      continue;
    }
    const {requestSeq}=e,source=log.find(entry=>entry.seq===requestSeq),prior=claims.get(requestSeq);
    check((meta.humanSeats || id===meta.hostFactionId) && count(requestSeq) && requestSeq>0 && requestSeq<e.seq &&
      ['BUILD_BLUEPRINT','UNIT_ORDER','SEND_TEAM_CHAT'].includes(e.type));
    // A full, rolling log may have dropped its oldest player message. Such
    // a receipt can be read but no longer authorizes a new transmission.
    if(source) check(teamRequest(source) && source.tick<e.tick && !!source.superseded===(e.code==='CANCELLED'));
    else check(log.length===TEAM_LOG_LIMIT);
    if(prior) check(prior.type!=='SEND_TEAM_CHAT' && e.type==='SEND_TEAM_CHAT' &&
      prior.seq<e.seq && prior.tick<e.tick);
    claims.set(requestSeq,e);
    if(e.code) {
      check(e.kind==='alert' && !('spent' in e || 'structureId' in e));
    } else if(e.type==='SEND_TEAM_CHAT') {
      check(e.targetAgentId==='player' && e.kind===(e.alert?'alert':'report'));
    } else {
      check(e.kind==='order' && point(e.pos));
      if(e.type!=='BUILD_BLUEPRINT') continue;
      check(e.structureId===id+'-built-'+e.seq && keys(e.spent,{scrap:0,emberCore:0}) &&
        count(e.spent.scrap) && count(e.spent.emberCore));
      const site=entities.structures[e.structureId];
      if(site) check(site.factionId===id && e.pos.x===site.x && e.pos.z===site.z);
      if(site?.construction) check(e.spent.scrap===site.scrapCost &&
        e.spent.emberCore===blueprintStats(site.blueprint).emberCoreCost);
    }
  }
}

function team(state,id,side,map) {
  const base=map.factions[id],{resources,fogGrid}=side;
  const {meta}=state;
  if(meta.humanSeats) {
    const p=side.presence;
    check(side.type==='human' && keys(p,{online:0,generation:0,offlineTick:0,caretakerBuilds:0}) &&
      typeof p.online==='boolean' && count(p.generation) && [0,1].includes(p.caretakerBuilds) &&
      (!meta.started || p.generation>0));
    if(!p.generation) check(!p.online && p.offlineTick===null && p.caretakerBuilds===0);
    else if(p.online) check(p.offlineTick===null);
    else check(count(p.offlineTick) && p.offlineTick<=meta.tick);
  } else check(!('presence' in side) && side.type===base.type);
  check(matches(side,base,['resources','customBlueprints','affinity','type']) &&
    ['hero','macro'].includes(side.controlMode) && record(side.affinity) && record(side.customBlueprints));
  for(const [key,spec] of Object.entries(side.customBlueprints)) {
    check(key===spec.id && !Object.hasOwn(BLUEPRINTS.standards,key));
    blueprint(spec);
  }
  check(['powerProduced','powerUsed','scrap','rationsUsed','rationsCap','emberCore'].every(k=>amount(resources[k])) &&
    count(resources.emberCore) && count(resources.rationsUsed) && count(resources.rationsCap) &&
    resources.rationsUsed<=resources.rationsCap);
  check(Array.isArray(fogGrid) && fogGrid.length===map.nav.width*map.nav.height &&
    fogGrid.every(n=>n===0||n===1||n===2));
  side.fogGrid=Uint8Array.from(fogGrid);
  check(record(side.barrierMemory) && record(side.lastSeenStructures) &&
    Object.keys(state.map.barriers).every(key=>Object.hasOwn(side.barrierMemory,key)));
  for(const [key,b] of Object.entries(side.barrierMemory)) {
    const {lastSeenTick,...site}=b;
    check(equal(site,map.barriers[key]) && Number.isSafeInteger(lastSeenTick) &&
      lastSeenTick>=-1 && lastSeenTick<=state.meta.tick);
  }
  for(const [key,b] of Object.entries(side.lastSeenStructures)) {
    check(key===b.id && point(b) && b.factionId!==id && Object.hasOwn(state.factions,b.factionId) &&
      b.hp>0 && count(b.lastSeenTick) && b.lastSeenTick<=state.meta.tick &&
      (!b.construction || (keys(b.construction,{progress:0}) && [0,.25,.5,.75].includes(b.construction.progress))) &&
      Object.keys(b).every(k=>['id','kind','x','z','hp','maxHp','shield','factionId','powered','lastSeenTick','construction'].includes(k)));
  }
  check(!('pendingAdjutantSeq' in side));
  journal(state,id,side);
  if(side.care) check(count(side.care.used) && share(side.care.progress));
}

function units(state,map,nav) {
  const {units}=state.entities;
  check(keys(units,map.units));
  for(const [id,u] of Object.entries(units)) {
    const base=map.units[id];
    check(matches(u,base,['x','z','hp','energy','shield','transport']) && point(u) &&
      tiledFootFree(nav,u.x,u.z) && amount(u.hp) && u.hp<=(base.maxHp??base.hp) &&
      amount(u.shield??0) && (u.maxShield===undefined || u.shield<=u.maxShield));
    check(Array.isArray(u.path) && u.path.every(p=>Array.isArray(p) && p.length===2 &&
      p.every(Number.isFinite) && tiledFootFree(nav,...p)) && Array.isArray(u.orders));
    let points=0;
    for(const job of u.orders) {
      check(['move','capture','follow','repair','attack_move','retreat'].includes(job.order) &&
        count(job.points) && count(job.slot));
      points+=job.points;
    }
    if(u.orders.length) check(points===u.path.length);
    if(u.kind==='hero') {
      check(point(u.aimPos) && point(u.moveVec) && Math.hypot(u.moveVec.x,u.moveVec.z)<=1+1e-10 &&
        ['Q','E','R','Shift'].every(k=>count(u.cooldowns[k])) &&
        (u.maxEnergy===undefined || (amount(u.energy) && u.energy<=u.maxEnergy)));
      if(u.pendingPulse) check(point(u.pendingPulse.aim) && count(u.pendingPulse.remainingTicks) && amount(u.pendingPulse.strength));
    }
    if(base.transport) {
      const t=u.transport;
      check(matches(t,base.transport) && typeof t.auto==='boolean' && count(t.cooldownTicks) &&
        amount(t.charge) && t.charge<=t.capacity && ['idle','rendezvous','escort','pickup','return','stranded'].includes(t.phase));
      if(t.cargo) {
        const source=map.zones[t.cargo.zoneId];
        check(source?.supplyCache && matches(t.cargo,source.supplyCache) && !state.map.zones[source.id].supplyCache);
      }
    } else check(!u.transport);
    if(u.clearance) check(u.kind==='engineer' && map.barriers[u.clearance.barrierId] &&
      count(u.clearance.remainingTicks) && u.clearance.remainingTicks<=u.clearance.totalTicks);
  }
  check(Array.isArray(state.entities.projectiles) && !state.entities.projectiles.length);
  check(Array.isArray(state.entities.effects) && state.entities.effects.every(e=>point(e) && point(e.from) &&
    Object.hasOwn(state.factions,e.factionId) && count(e.remainingTicks) && e.remainingTicks<=e.totalTicks));
}

function sites(state,map,nav) {
  const {structures,units}=state.entities;
  const busy=new Set(),nodes=new Map(),installed=new Map(map.powerGraph.nodes.map(n=>[n.id,n]));
  check(record(structures) && Array.isArray(state.map.powerGraph.nodes));
  for(const n of state.map.powerGraph.nodes) {
    const parent=n.zoneId?state.map.zones[n.zoneId]:structures[n.structureId];
    check(!nodes.has(n.id) && parent && !parent.construction && n.x===parent.x && n.z===parent.z &&
      typeof n.root==='boolean' && amount(n.production) && amount(n.load));
    if(n.zoneId) check(n.id==='zone:'+n.zoneId && n.root && !n.load && n.production===parent.production &&
      n.factionId===parent.ownerFactionId);
    else {
      const baseline=installed.get(n.id);
      check(n.id===n.structureId && n.factionId===parent.factionId &&
        n.root===(baseline?.root??false) && n.home===baseline?.home);
      if(!n.root) check(n.production===0);
      if(!parent.blueprint) check(n.load===baseline.load);
    }
    nodes.set(n.id,n);
  }
  for(const [key,b] of Object.entries(structures)) {
    const original=map.structures[key],node=nodes.get(key);
    check(b.id===key && Object.hasOwn(state.factions,b.factionId) && point(b) && amount(b.scrapCost??0) &&
      Number.isFinite(b.hp) && b.hp>0 && b.hp<=(b.maxHp??original?.hp) && amount(b.shield??0) &&
      count(b.holdTicks??0) && (b.holdTicks??0)<=DISCONNECT_TICKS);
    if(original) check(matches(b,original,['hp','shield','scrapCost','blueprint','powered']) &&
      !b.construction && !!node===installed.has(key));
    else check(key.startsWith(b.factionId+'-built-') && tiledFootFree(nav,b.x,b.z) && b.blueprint);
    if(b.blueprint) {
      const stats=blueprint(b.blueprint);
      check(b.blueprintId===b.blueprint.id && stats.kind===b.kind &&
        stats.scrapCost===b.scrapCost && stats.hp===b.maxHp &&
        (b.construction ? !node : node?.load===stats.power));
    }
    const job=b.construction??b.retrofit;
    if(!job) continue;
    const engineer=units[job.engineerId];
    check(engineer?.kind==='engineer' && engineer.factionId===b.factionId && !busy.has(engineer.id));
    busy.add(engineer.id);
    if(b.construction) check(!b.powered && !b.retrofit && !node &&
      share(job.progress) && job.progress<1 && job.totalTicks===BLUEPRINTS.buildTicks &&
      (job.stalled ? ['NO_LINK','NO_ENGINEER'].includes(job.stalled) && job.rate===0 && job.remainingTicks===null :
        job.rate>0 && count(job.remainingTicks) && job.remainingTicks>0 &&
        job.remainingTicks===constructionEta((1-job.progress)*job.totalTicks,job.rate) &&
        nodes.get(job.linkId)?.connected && nodes.get(job.linkId).factionId===b.factionId));
    else {
      blueprint(job.blueprint);
      check(job.totalTicks===BLUEPRINTS.retrofitTicks && count(job.remainingTicks) &&
        job.remainingTicks<=job.totalTicks && equal(job.cost,retrofitCost(b.blueprint,job.blueprint)));
    }
  }
}

// Every recovered or spent box has exactly one source: ground, vehicle or
// population capacity. Paid pads and their crews cannot mint material by
// moving through a file. Losses and demolition may reduce this upper bound.
function ledger(state,map) {
  const cargo=new Set();
  for(const unit of Object.values(state.entities.units)) {
    const box=unit.transport?.cargo;
    if(!box) continue;
    check(!cargo.has(box.zoneId));
    cargo.add(box.zoneId);
  }
  let scrap=0,cores=0,rations=0;
  for(const [id,side] of Object.entries(state.factions)) {
    const start=map.factions[id].resources??{},now=side.resources;
    scrap+=(start.scrap??0)-now.scrap;
    cores+=(start.emberCore??0)-now.emberCore;
    rations+=(start.rationsCap??0)-now.rationsCap;
    check(now.rationsUsed===(start.rationsUsed??0));
  }
  for(const b of Object.values(map.structures)) scrap+=b.scrapCost??0;
  for(const b of Object.values(state.entities.structures)) scrap-=b.scrapCost??0;
  for(const b of Object.values(map.barriers??{})) if(!state.map.barriers[b.id]) scrap+=b.salvageScrap;
  for(const zone of Object.values(map.zones??{})) {
    if(!zone.supplyCache || state.map.zones[zone.id].supplyCache || cargo.has(zone.id)) continue;
    scrap+=zone.supplyCache.scrap;
    rations+=zone.supplyCache.rations;
  }
  const production=new Map();
  for(const [id,choice] of Object.entries(state.campaign.choicesMade)) {
    const event=map.events.find(e=>e.id===id);
    const effects=event.choices.find(c=>c.id===choice).effects;
    scrap+=effects.scrap??0;
    cores+=effects.emberCore??0;
    const owner=state.campaign.choiceOwners[id];
    production.set(owner,(production.get(owner)??0)+effects.production);
  }
  for(const root of state.map.powerGraph.nodes.filter(n=>n.home)) {
    const base=map.powerGraph.nodes.find(n=>n.id===root.id);
    check(root.production===base.production+(production.get(root.factionId)??0));
  }
  check(rations===0 && scrap>=-1e-8 && cores>=0);
}

// Validate a detached candidate, never a faction projection or an existing
// match. Restore typed fog and derive navigation from surviving barriers first.
export function validateSessionState(state,map,localRival) {
  const {beacon,campaign,factions}=state, {zones,barriers}=state.map;
  check(keys(factions,map.factions) && keys(zones,map.zones??{}) && record(barriers) &&
    equal(state.map.surfaces,map.surfaces??[]) &&
    Object.keys(map.factions).find(id=>map.factions[id].type==='human')===state.meta.hostFactionId);
  for(const [id,b] of Object.entries(barriers)) check(equal(b,map.barriers?.[id]));
  for(const [id,z] of Object.entries(zones)) {
    check(matches(z,map.zones[id],['ownerFactionId','captureProgress','powered','supplyCache']) &&
      share(z.captureProgress) && (!z.ownerFactionId || Object.hasOwn(factions,z.ownerFactionId)) &&
      (!z.supplyCache || equal(z.supplyCache,map.zones[id].supplyCache)));
  }
  const channels=['lifeSupport','overdrive','beacon'];
  check((!map.beacon || matches(beacon,map.beacon,['alloc','cooldownTicks'])) &&
    count(beacon.cooldownTicks) && beacon.cooldownTicks<=600 &&
    channels.every(k=>count(beacon.alloc[k]) && beacon.alloc[k]%10===0) &&
    channels.reduce((sum,k)=>sum+beacon.alloc[k],0)===beacon.totalCompute);
  if(state.meta.humanSeats) check(!localRival && Object.keys(factions).length===2 &&
    (state.meta.started || (!state.meta.tick && Object.values(factions).some(s=>!s.presence.online))));
  commands(state);
  for(const [id,side] of Object.entries(factions)) team(state,id,side,map);
  const nav=navigationFor(map.nav,barriers);
  units(state,map,nav);
  sites(state,map,nav);
  check(campaign.act===1 && campaign.endingState===null && keys(campaign.choicesMade,campaign.choiceOwners));
  for(const [id,choice] of Object.entries(campaign.choicesMade)) {
    check(Object.hasOwn(factions,campaign.choiceOwners[id]) &&
      map.events.some(e=>e.id===id && e.choices.some(c=>c.id===choice)));
  }
  ledger(state,map);
  if(localRival) checkRival(state,nav);
  // Independently apply the same graph, sight and event rules to a private
  // copy. A modified grid or an extra powered root cannot become live.
  const checkWorld=structuredClone(state);
  refreshPowerGraph(checkWorld,nav);
  updateEvents(checkWorld,map.events);
  // A current sighting must be reproducible from live observers; only
  // older shroud records are permitted to survive without fresh contact.
  for(const faction of Object.values(checkWorld.factions)) {
    for(const b of Object.values(faction.lastSeenStructures)) {
      if(b.lastSeenTick===state.meta.tick) delete faction.lastSeenStructures[b.id];
    }
    for(const b of Object.values(faction.barrierMemory)) {
      if(b.lastSeenTick===state.meta.tick) b.lastSeenTick=-1;
    }
  }
  updateFog(checkWorld,nav);
  check(equal(state.map,checkWorld.map) && equal(state.entities,checkWorld.entities) &&
    equal(state.campaign,checkWorld.campaign) && equal(state.factions,checkWorld.factions));
}
