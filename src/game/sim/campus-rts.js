import { OPPONENT_ID, setupEncounter, coordinateEncounter, validEncounter } from './rts-encounter.js';

export const STEP_SECONDS = .05;
export const SCHEMA = 1;
const TIP_LIMIT = 8;
const FILTER = 'campus.quest.filter_core';
const installInputs = { [FILTER]: 1, scrap: 2, cloth: 2 };
const sum = (store, key) => store[key] || 0;
const add = (store, key, delta) => {
  const amount = sum(store, key) + delta;
  if (!Number.isSafeInteger(amount) || amount < 0) throw Error('Inventory conservation violation');
  if (amount === 0) delete store[key];
  else store[key] = amount;
};
const itemLabels = Object.freeze({ [FILTER]:'净水滤芯', scrap:'零件', cloth:'布料', dirty_water:'污水', water:'净水' });
const actions = new Set(['Move','Search','Haul','Build','Purify','Recover','Hold','Stop','Cancel','Attack']);
const validItem = id => Object.hasOwn(itemLabels,id);
const crew = [
  { id:'lin', name:'林遥', role:'侦察', x:102,z:370, speed:22 },
  { id:'qiao', name:'乔木', role:'搬运', x:108,z:372, speed:19 },
  { id:'yu', name:'余白', role:'后勤', x:114,z:370, speed:18 },
];

export const SCANNER = Object.freeze({ x: 70, z: 330 });
const SCAN_PROFILES = new Set(['calm', 'busy']);
const SCAN_WARN_HEAT = 48;
const SCAN_SLOW_HEAT = 105;
const SCAN_MAX_HEAT = 150;
const SCAN_COOL_STEP = 3;
const SCAN_SLOW_FACTOR = 0.55;

export function createWorld(worldId = 'campus-rts-m1', {drill=false,routeMode=false,pressure=null}={}) {
  if (pressure !== null && (!SCAN_PROFILES.has(pressure) || routeMode !== true || drill)) throw Error('Invalid pressure mode');
  return {
    schemaVersion:SCHEMA, worldId, tick:0, nextSequence:1, appliedSequence:0, pending:[],
    ...(drill?{encounter:setupEncounter(crew.map(u=>u.id))}:{}),
    ...(routeMode?{routeMode:true}:{}),
    ...(pressure?{scan:{profile:pressure,units:Object.fromEntries(crew.map(u=>[u.id,{heat:0}]))}}:{}),
    units:crew.map(unit => ({...unit, cargo:{}, queue:[], current:null, held:false, last:'待命'})),
    sites:{
      dorm:{id:'dorm',name:'宿舍净水工位',x:108,z:370,stock:{scrap:2,cloth:2,dirty_water:2},seen:true,lastSeenStock:{scrap:2,cloth:2,dirty_water:2}},
      dining:{id:'dining',name:'食堂储物箱',x:-148,z:474,stock:{[FILTER]:1,dirty_water:2},seen:false,lastSeenStock:null},
    },
    tool:{id:'dorm-wrench-01',station:'dorm',ownerTaskId:null},
    ledgers:{}, workbenchRecovery:{}, purifier:false, installedAtTick:null, log:[],
  };
}
const isInt = n => Number.isSafeInteger(n) && n >= 0;
const point = p => p && Number.isFinite(p.x) && Number.isFinite(p.z);
const record = v => !!v && Object.getPrototypeOf(v) === Object.prototype;
const store = v => record(v) && Object.entries(v).every(([k,n]) => validItem(k) && isInt(n) && n > 0);
const siteId = id => id === 'dorm' || id === 'dining';
const ROUTE_IDS = new Set(['quick', 'covered']);
const COVERED_WP = Object.freeze({ x: -26, z: 486 });
const BAD_ROUTE_KEYS = ['waypoint', 'waypoints', 'via', 'path', 'points', 'route'];
const hasRouteId = target => Object.hasOwn(target, 'routeId') && target.routeId !== undefined;
const validTargetRoute = (type, target) => {
  if (BAD_ROUTE_KEYS.some(k => Object.hasOwn(target, k))) return false;
  const keys = Object.keys(target);
  if (type === 'Search') return keys.every(k => k === 'site' || k === 'routeId') && (!hasRouteId(target) || (target.site === 'dining' && ROUTE_IDS.has(target.routeId)));
  if (type === 'Haul') return keys.every(k => k === 'from' || k === 'to' || k === 'item' || k === 'maxQuantity' || k === 'routeId') && (!hasRouteId(target) || ROUTE_IDS.has(target.routeId));
  return !hasRouteId(target);
};
const useCoveredWaypoint = (u, dest) => {
  const ug = Math.hypot(dest.x - u.x, dest.z - u.z), uw = Math.hypot(COVERED_WP.x - u.x, COVERED_WP.z - u.z), wg = Math.hypot(dest.x - COVERED_WP.x, dest.z - COVERED_WP.z);
  return uw > 1 && ug > wg && ug > uw && (COVERED_WP.x - u.x) * (dest.x - COVERED_WP.x) + (COVERED_WP.z - u.z) * (dest.z - COVERED_WP.z) > 0;
};
const validCmd = c => record(c) && actions.has(c.type) && Array.isArray(c.unitIds) && c.unitIds.length > 0 && c.unitIds.every(x => typeof x === 'string') && record(c.target) && typeof c.queue === 'boolean' &&
  !BAD_ROUTE_KEYS.some(k => Object.hasOwn(c, k)) && validTargetRoute(c.type, c.target) &&
  (c.type === 'Move' ? point(c.target) : c.type === 'Search' ? siteId(c.target.site) :
    c.type === 'Haul' ? c.target.from === 'dining' && c.target.to === 'dorm' && c.target.item === FILTER && c.target.maxQuantity === 1 :
    c.type === 'Cancel' ? typeof c.target.taskId === 'string' : c.type==='Attack' ? !c.queue && c.target.actorId===OPPONENT_ID : true);
const commandId = (worldId, seq) => JSON.stringify([worldId,'player',seq]);
function commandSequence(id, w) {
  if (typeof id !== 'string') return null;
  try {
    const [wid, issuer, seq] = JSON.parse(id);
    return wid === w.worldId && issuer === 'player' && isInt(seq) && seq > 0 && seq <= w.appliedSequence && id === commandId(w.worldId,seq) ? seq : null;
  } catch {return null;}
}
const sameStock = (a,b) => Object.keys(a).length === Object.keys(b).length && Object.entries(a).every(([k,n])=>b[k]===n);
function validTask(t,u,w,queued) {
  if (!record(t) || !commandSequence(t.commandId,w) || t.id!==JSON.stringify([t.commandId,u.id]) ||
      !['Move','Search','Haul','Build','Purify','Recover'].includes(t.type) ||
      !validCmd({type:t.type,target:t.target,queue:true,unitIds:[u.id]}) || (!w.routeMode && hasRouteId(t.target)) ||
      !isInt(t.remaining) || !Array.isArray(t.path) || t.path.some(p=>!point(p)) ||
      !isInt(t.reserved) || !isInt(t.carrying) || !store(t.wip)) return false;
  if (queued ? t.phase!=='start' : !['approach','work','pickup','deliver'].includes(t.phase)) return false;
  if (t.type==='Haul') {
    if (!Object.hasOwn(w.ledgers,t.commandId) || Object.keys(t.wip).length || t.remaining) return false;
    if (queued) return !t.reserved && !t.carrying && !t.path.length;
    if (t.phase==='pickup') return t.reserved===1 && !t.carrying;
    return t.phase==='deliver' && !t.reserved && t.carrying===1 && sum(u.cargo,FILTER)>=t.carrying;
  }
  if (t.reserved || t.carrying) return false;
  if (t.phase==='work'){
    if(t.type!=='Build' && t.type!=='Purify')return false;
    return !t.path.length && t.remaining>0 && t.remaining<=(t.type==='Build'?60:30) &&
      w.tool.ownerTaskId===t.id && sameStock(t.wip,t.type==='Build'?installInputs:{dirty_water:1});
  }
  return !Object.keys(t.wip).length && t.remaining===0 && (queued?!t.path.length:t.phase==='approach');
}
const validScan = s => {
  if (!record(s)) return false;
  const keys = Object.keys(s);
  if (keys.length !== 2 || !SCAN_PROFILES.has(s.profile) || !record(s.units)) return false;
  const uKeys = Object.keys(s.units);
  return uKeys.length === crew.length && crew.every(u => {
    const e = Object.hasOwn(s.units, u.id) ? s.units[u.id] : null;
    return record(e) && Object.keys(e).length === 1 && Object.hasOwn(e, 'heat') && isInt(e.heat) && e.heat <= SCAN_MAX_HEAT;
  });
};
export function validWorld(w) {
  if (!record(w) || w.schemaVersion!==SCHEMA || typeof w.worldId!=='string' || !w.worldId.length ||
      !isInt(w.tick) || !isInt(w.nextSequence) || !isInt(w.appliedSequence) || w.nextSequence<=w.appliedSequence ||
      !Array.isArray(w.pending) || !w.pending.every(c => validCmd(c) && isInt(c.sequence) && c.sequence>w.appliedSequence && c.sequence<w.nextSequence && c.commandId===commandId(w.worldId,c.sequence)) ||
      !Array.isArray(w.units) || w.units.length!==crew.length || !record(w.sites) || !validEncounter(w.encounter,crew.map(u=>u.id),w.tick) ||
      (w.routeMode !== undefined && typeof w.routeMode !== 'boolean') ||
      (Object.hasOwn(w, 'scan') && (w.routeMode !== true || !!w.encounter || !validScan(w.scan))) ||
      (!w.encounter && w.pending.some(c=>c.type==='Attack')) ||
      (!w.routeMode && w.pending.some(c=>hasRouteId(c.target))) ||
      !record(w.tool) || w.tool.id!=='dorm-wrench-01' || w.tool.station!=='dorm' ||
      !record(w.ledgers) || !Object.entries(w.ledgers).every(([k,l]) => commandSequence(k,w) && record(l) && [l.max,l.reserved,l.picked,l.delivered].every(isInt) && l.max===1 && l.reserved+l.picked<=l.max && l.delivered<=l.picked) ||
      !store(w.workbenchRecovery) || typeof w.purifier!=='boolean' || (w.purifier ? !isInt(w.installedAtTick) || w.installedAtTick>w.tick : w.installedAtTick!==null) ||
      !Array.isArray(w.log) || w.log.length>TIP_LIMIT || !w.log.every(e => record(e) && isInt(e.tick) && typeof e.text==='string')) return false;
  if (!['dorm','dining'].every(id=>{const s=w.sites[id];return record(s) && s.id===id && point(s) && store(s.stock) && typeof s.seen==='boolean' && (s.seen?store(s.lastSeenStock):s.lastSeenStock===null);})) return false;
  if (!crew.every((expected,i)=>{
    const u=w.units[i];
    return u?.id===expected.id && u.name===expected.name && u.role===expected.role && u.speed===expected.speed &&
      point(u) && store(u.cargo) && typeof u.last==='string' && typeof u.held==='boolean' &&
      Array.isArray(u.queue) && (!w.encounter || w.encounter.crew[u.id]>0 || (!u.current && !u.queue.length && !u.held)) && u.queue.every(t=>validTask(t,u,w,true)) && (u.current===null || validTask(u.current,u,w,false));
  })) return false;
  if (w.tool.ownerTaskId!==null && !w.units.some(u=>u.current?.id===w.tool.ownerTaskId && u.current.phase==='work')) return false;
  const jobs=w.units.flatMap(u=>[u.current,...u.queue].filter(Boolean));
  if (new Set(jobs.map(t=>t.id)).size!==jobs.length) return false;
  if (Object.entries(w.ledgers).some(([k,l])=>{
    const tasks=jobs.filter(t=>t.commandId===k&&t.type==='Haul');
    return !tasks.length || tasks.reduce((n,t)=>n+t.reserved,0)!==l.reserved || tasks.reduce((n,t)=>n+t.carrying,0)+l.delivered>l.picked;
  })) return false;
  const physical=sum(w.sites.dorm.stock,FILTER)+sum(w.sites.dining.stock,FILTER)+sum(w.workbenchRecovery,FILTER)+w.units.reduce((n,u)=>n+sum(u.cargo,FILTER)+sum(u.current?.wip||{},FILTER),0);
  return physical===(w.purifier?0:1);
}

export function createRuntime(map, world = createWorld()) {
  if (!validWorld(world)) throw Error('Invalid campus RTS save');
  let paused = false, accumulator = 0;
  const encounter=world.encounter?coordinateEncounter(world.encounter,map,world.units):null;
  const scanLos=world.scan?Object.fromEntries(world.units.map(u=>[u.id,Boolean(map.lineOfSight(SCANNER,{x:u.x,z:u.z}))])):null;
  const message = text => {world.log.push({tick:world.tick,text}); if (world.log.length>TIP_LIMIT) world.log.shift();};
  const inspect = site => {site.seen=true;site.lastSeenStock={...site.stock};};
  const activeLedgers = () => new Set(world.units.flatMap(u=>[u.current,...u.queue]).filter(Boolean).map(t=>t.commandId));
  function submit(req={}) {
    if (!record(req) || BAD_ROUTE_KEYS.some(k => Object.hasOwn(req, k))) return { accepted:false, reason:'INVALID_COMMAND' };
    const {unitIds,type,target={},queue=false}=req;
    const seq = world.nextSequence;
    const c = {unitIds,type,target,queue,sequence:seq,commandId:commandId(world.worldId,seq)};
    if (!validCmd(c)) return { accepted:false, reason:'INVALID_COMMAND' };
    if ((type==='Attack' && !encounter) || (hasRouteId(c.target) && !world.routeMode)) return { accepted:false, reason:'MODE_DISABLED' };
    world.pending.push(structuredClone(c));
    world.nextSequence++;
    return { accepted:true, commandId:c.commandId };
  }
  function stop(u, reason, clear = true) {
    const t = u.current;
    if (t) {
      const ledger = world.ledgers[t.commandId];
      if (t.reserved && ledger) ledger.reserved -= t.reserved;
      // An interrupted worker retains carried items; WIP stays physically at the workbench.
      for (const [id,n] of Object.entries(t.wip)) add(world.workbenchRecovery,id,n);
      if (world.tool.ownerTaskId === t.id) world.tool.ownerTaskId=null;
    }
    u.current=null; if (clear) u.queue=[];
    u.last=reason;
  }
  function dispatch(c) {
    if (c.sequence <= world.appliedSequence || c.commandId !== commandId(world.worldId,c.sequence)) return;
    world.appliedSequence=c.sequence;
    if (c.type==='Haul') world.ledgers[c.commandId]={max:c.target.maxQuantity,reserved:0,picked:0,delivered:0};
    const executed=new Set();
    for (const id of [...c.unitIds].sort()) {
      if (executed.has(id)) continue;
      executed.add(id);
      const unit=world.units.find(u=>u.id===id);
      if (!unit) {message('命令部分拒绝：未知队员 '+id);continue;}
      if (encounter && !encounter.alive(id)){message(unit.name+'已倒地，不能执行命令');continue;}
      if(c.type==='Attack'){
        const denial=encounter.strike(id,c.target.actorId,world.tick);
        message(unit.name+'：'+(denial||'准备近战'));
        continue;
      }
      if (c.type==='Cancel') {
        if (unit.current?.id===c.target.taskId) stop(unit,'已取消',false);
        else unit.queue=unit.queue.filter(t=>t.id!==c.target.taskId);
        continue;
      }
      if (c.type==='Stop' || c.type==='Hold') {encounter?.interrupt(id);stop(unit,c.type==='Hold'?'留守':'已停止');unit.held=c.type==='Hold';continue;}
      if (!c.queue){encounter?.interrupt(id);stop(unit,'订单替换');}
      unit.held=false;
      unit.queue.push({id:JSON.stringify([c.commandId,id]),commandId:c.commandId,type:c.type,target:c.target,phase:'start',path:[],reserved:0,carrying:0,remaining:0,wip:{}});
    }
  }
  function route(u,t,destination,phase) {
    if (t.type!=='Move' && Math.hypot(u.x-destination.x,u.z-destination.z)<.001) { t.path=[];t.phase=phase;return true; }
    const covered = world.routeMode && t.target.routeId==='covered' && ((t.type==='Search' && t.target.site==='dining') || t.type==='Haul');
    if (covered && useCoveredWaypoint(u,destination)) {
      const first=map.route(u,COVERED_WP);
      if (first.status!=='complete') { fail(u,'目标无完整可行路线');return false; }
      const second=map.route(COVERED_WP,destination);
      if (second.status!=='complete') { fail(u,'目标无完整可行路线');return false; }
      const tail=second.path.length && first.path.length && Math.hypot(first.path[first.path.length-1].x-second.path[0].x,first.path[first.path.length-1].z-second.path[0].z)<.001 ? second.path.slice(1) : second.path;
      t.path=[...first.path,...tail];t.phase=phase;
      return true;
    }
    const r=map.route(u,destination);
    if (r.status!=='complete') { fail(u,'目标无完整可行路线');return false; }
    t.path=r.path;t.phase=phase;
    return true;
  }
  function fail(u, reason) {message(u.name+'：'+reason);stop(u,reason,false);}
  function done(u, text) {stop(u,text,false);message(u.name+'：'+text);}
  function start(u,t) {
    const {type,target}=t;
    if (type==='Move') return route(u,t,target,'approach');
    if (type==='Search') return route(u,t,world.sites[target.site],'approach');
    if (type==='Haul') {
      const source=world.sites[target.from], ledger=world.ledgers[t.commandId];
      if (!source.seen) return fail(u,'先搜索物资来源');
      if (!source.stock || !ledger) return fail(u,'订单状态不完整');
      const carried = Math.min(sum(u.cargo,target.item),ledger.max-ledger.reserved-ledger.picked);
      if (t.target.from==='dining' && carried>0) {
        ledger.picked+=carried; t.carrying=carried;
        return route(u,t,world.sites[target.to],'deliver');
      }
      const other=world.units.map(u=>u.current).filter(job=>job?.type==='Haul' && job.target.from===target.from && job.target.item===target.item).reduce((s,job)=>s+job.reserved,0);
      const n=Math.min(sum(source.stock,target.item)-other,ledger.max-ledger.reserved-ledger.picked,2);
      if(n<=0)return fail(u,'没有可预留的物资');
      ledger.reserved+=n;t.reserved=n;
      return route(u,t,source,'pickup');
    }
    if (type==='Build' && world.purifier) return fail(u,'净水设施已安装');
    if (type==='Purify' && !world.purifier) return fail(u,'先安装净水设施');
    return route(u,t,world.sites.dorm,'approach');
  }
  function move(u,t) {
    let budget=u.speed*STEP_SECONDS*(world.scan&&world.scan.units[u.id].heat>=SCAN_SLOW_HEAT?SCAN_SLOW_FACTOR:1);
    while(budget>0 && t.path.length) {
      const p=t.path[0],d=Math.hypot(p.x-u.x,p.z-u.z);
      if(d<=budget) {u.x=p.x;u.z=p.z;budget-=d;t.path.shift();}
      else {u.x+=(p.x-u.x)*budget/d;u.z+=(p.z-u.z)*budget/d;break;}
    }
  }
  function finish(u,t) {
    const {type,target}=t;
    if(type==='Move')return done(u,'抵达');
    if(type==='Search') {inspect(world.sites[target.site]);return done(u,'搜索完成');}
    if(type==='Haul'){
      const ledger=world.ledgers[t.commandId], k=target.item;
      if(t.phase==='pickup'){
        const source=world.sites[target.from], n=t.reserved;
        if(sum(source.stock,k)<n) return fail(u,'取货时物资不足');
        add(source.stock,k,-n);add(u.cargo,k,n);inspect(source);
        ledger.reserved-=n;ledger.picked+=n;t.reserved=0;t.carrying=n;
        return route(u,t,world.sites[target.to],'deliver');
      }
      const dest=world.sites[target.to], n=t.carrying;
      add(u.cargo,k,-n);add(dest.stock,k,n);inspect(dest);ledger.delivered+=n;
      return done(u,'卸货：'+itemLabels[k]+' ×'+n);
    }
    if(type==='Recover'){
      const entries=Object.entries(world.workbenchRecovery);
      if(!entries.length)return fail(u,'工作台没有剩料');
      for (const [k,n] of entries) {add(world.workbenchRecovery,k,-n);add(world.sites.dorm.stock,k,n);}
      inspect(world.sites.dorm);return done(u,'工作台剩料已搬入宿舍库存');
    }
    if(t.phase==='approach'){
      const stock=world.sites.dorm.stock;
      if(type==='Build' && world.purifier) return fail(u,'净水设施已安装');
      if(world.tool.ownerTaskId) return fail(u,'工位或扳手正在使用');
      const inputs=type==='Build'?installInputs:{dirty_water:1};
      if(Object.entries(inputs).some(([k,n])=>sum(stock,k)<n))return fail(u,'宿舍实存材料不足');
      world.tool.ownerTaskId=t.id;
      for(const [k,n] of Object.entries(inputs)){add(stock,k,-n);add(t.wip,k,n);}
      inspect(world.sites.dorm);t.remaining=type==='Build'?60:30;t.phase='work';return;
    }
    if(--t.remaining>0) return;
    t.wip={};
    if(type==='Build'){
      world.purifier=true;world.installedAtTick=world.tick;
      return done(u,'净水设施安装完成，可继续沙盒');
    }
    add(world.sites.dorm.stock,'water',1);inspect(world.sites.dorm);return done(u,'净水 ×1 已入库');
  }
  function settleScan() {
    const seen = world.units.map(u => Boolean(map.lineOfSight(SCANNER, { x: u.x, z: u.z })));
    const gain = world.scan.profile === 'busy' ? 1 : (world.tick % 3 === 0 ? 1 : 0);
    world.units.forEach((u, i) => {
      const los = seen[i];
      scanLos[u.id] = los;
      const entry = world.scan.units[u.id];
      const prev = entry.heat;
      const next = los ? Math.min(SCAN_MAX_HEAT, prev + gain) : Math.max(0, prev - SCAN_COOL_STEP);
      entry.heat = next;
      if (prev < SCAN_SLOW_HEAT && next >= SCAN_SLOW_HEAT) message(u.name + '：扫描过热，移速降至55%');
      else if (prev < SCAN_WARN_HEAT && next >= SCAN_WARN_HEAT) message(u.name + '：进入扫描警戒');
    });
  }
  function tick() {
    if (paused) return;
    world.tick++;
    const pending = world.pending.splice(0).sort((a,b)=>a.sequence-b.sequence);
    for (const c of pending) dispatch(c);
    for (const u of world.units) {
      if(!u.current && u.queue.length){u.current=u.queue.shift();u.last='执行 '+u.current.type;start(u,u.current);}
      else if(u.current?.type==='Haul' && u.current.phase==='deliver' && !u.current.path.length){
        const dest=world.sites[u.current.target.to];
        if(Math.hypot(u.x-dest.x,u.z-dest.z)>=.001) route(u,u.current,dest,'deliver');
      }
    }
    // Every action below reads one shared state after all movement, never an earlier unit's damage.
    encounter?.moveFoe(STEP_SECONDS);
    for (const u of world.units) if(u.current) move(u,u.current);
    if(encounter){
      const result=encounter.settle(world.tick);
      const name=id=>world.units.find(u=>u.id===id)?.name??'训练感染者';
      for(const a of result.actions)message(name(a.actorId)+' → '+name(a.targetId)+'：'+a.amount);
      for(const id of result.fallen){
        const u=world.units.find(u=>u.id===id);
        if(u){stop(u,'已倒地');u.held=false;message(u.name+'已倒地，其他队员可继续');}
        else message('训练感染者已击倒');
      }
    }
    if(world.scan) settleScan();
    for (const u of world.units) if(u.current && !u.current.path.length) finish(u,u.current);
    const live=activeLedgers();
    for(const k of Object.keys(world.ledgers)) if(!live.has(k))delete world.ledgers[k];
  }
  function advance(seconds) {
    if(paused || !Number.isFinite(seconds) || seconds<0) return;
    accumulator+=Math.min(seconds,.25);
    while(accumulator+1e-9>=STEP_SECONDS){tick();accumulator=Math.max(0,accumulator-STEP_SECONDS);}
  }
  function observeScan() {
    let exposedCount = 0, warnedCount = 0, slowedCount = 0, maxUnitHeat = 0;
    const units = {};
    for (const u of world.units) {
      const heat = world.scan.units[u.id].heat, los = scanLos[u.id];
      const warned = heat >= SCAN_WARN_HEAT, slowed = heat >= SCAN_SLOW_HEAT;
      if (los) exposedCount++;
      if (warned) warnedCount++;
      if (slowed) slowedCount++;
      if (heat > maxUnitHeat) maxUnitHeat = heat;
      units[u.id] = { heat, los, warned, slowed };
    }
    return {
      profile: world.scan.profile,
      scanner: { x: SCANNER.x, z: SCANNER.z },
      warnAt: SCAN_WARN_HEAT, slowAt: SCAN_SLOW_HEAT, maxHeat: SCAN_MAX_HEAT,
      exposedCount, warnedCount, slowedCount, maxUnitHeat, units,
    };
  }
  function observe() {
    return {
      tick:world.tick, gameMinutes:960+world.tick/200, paused, purifier:world.purifier, recovery:{...world.workbenchRecovery},
      ...(encounter?{encounter:encounter.observe()}:{}),
      ...(world.scan?{scan:observeScan()}:{}),
      units:world.units.map(u=>({id:u.id,name:u.name,role:u.role,x:u.x,z:u.z,...(encounter?{hp:world.encounter.crew[u.id]}:{}),...(world.scan?{heat:world.scan.units[u.id].heat,los:scanLos[u.id],slowed:world.scan.units[u.id].heat>=SCAN_SLOW_HEAT}:{}),held:u.held,last:u.last,cargo:{...u.cargo},current:u.current?.type??null,queued:u.queue.length})),
      sites:Object.values(world.sites).map(s=>({id:s.id,name:s.name,x:s.x,z:s.z,seen:s.seen,items:s.seen?{...s.lastSeenStock}:null})),
      log:structuredClone(world.log),
    };
  }
  return {submit,advance,tick,observe,snapshot:()=>structuredClone(world),setPaused(value){paused=Boolean(value);accumulator=0;}};
}
export {itemLabels};
