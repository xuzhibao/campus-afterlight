import {applyEnemyTrait,ENEMY_TRAITS} from './rpg-enemy-traits.js';
import { EXPEDITION_MODES, expeditionEnemyDamage } from './rpg-systems.js';
// Field mechanics have no renderer dependency. Offline dispatch deliberately does
// not call this controller: suspend saves its cursor; resume starts at safe arrival.
const TIMER_PROPERTIES = ['_melee','_ranged','_smash','_interact','_spawn','_waveAt','_lastHurt','_flowTimer','_autoTimer','_upgradeTimer','_autoLootTimer'];
const TIMER_KEY_SET = new Set(TIMER_PROPERTIES);
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const inside = (p, r) => Math.abs(p.x - r.x) <= r.w / 2 && Math.abs(p.z - r.z) <= r.d / 2;

export class FieldSystems {
  constructor(simulation, mechanics = {}) { this.game = simulation; this.rules = mechanics; }
  reset() {
    this.game.state.field = {
      noise: 0, contamination: 0, electricWarning: false, electricActive: false,
      hazardPhase: 'idle', depth: 1, retreatHp: .3, retreating: false,
      objectives: Object.fromEntries((this.rules.terminals || []).map(t => [t.id, false])),
      boss: { status: 'locked', id: null, name: this.rules.boss?.name || '异常体', hp: 0, maxHp: 0 },
      explosions: [], eliteCount: 0, nextEliteAt: 45, noiseSpawnAt: 0, warnings: [], turretCooldown: 0, turrets: [],
    };
  }
  mode() { return EXPEDITION_MODES.find(m => m.id === this.game.state.field.expeditionMode) || EXPEDITION_MODES[1]; }
  enemyDamageMultiplier() { return expeditionEnemyDamage(this.mode().id); }
  policy({ depth, retreatHp, expeditionMode, mode } = {}) {
    const f = this.game.state.field;
    if (Number.isFinite(depth)) f.depth = clamp(Math.round(depth), 1, 5);
    if (Number.isFinite(retreatHp)) f.retreatHp = clamp(retreatHp, .15, .8);
    const selected = expeditionMode ?? mode;
    if (EXPEDITION_MODES.some(m => m.id === selected) && f.expeditionMode !== selected) {
      f.expeditionMode = selected;
      f.nextEliteAt = this.game.state.time + this.mode().eliteInterval;
    }
  }
  noise(amount) { const f = this.game.state.field; f.noise = clamp(f.noise + amount * (this.game.stats.noiseMultiplier ?? 1), 0, 100); }
  tick(dt) {
    const g = this.game, s = g.state, f = s.field;
    this.updateExplosions();if(s.phase!=='playing')return;
    f.noise = Math.max(0, f.noise - dt * 1.4);
    f.turretCooldown = Math.max(0, f.turretCooldown - dt);
    f.warnings = f.warnings.filter(w => w.until > s.time);
    const nearSpawn = distance(s.player, g._initial.spawn) < 5;
    if (this.rules.kind === 'wasteland') {
      const polluted = !nearSpawn && (this.rules.hazards || []).some(h => inside(s.player, h));
      const purified = Object.entries(f.objectives).some(([id, done]) => done && id.endsWith('purifier'));
      const resistance = clamp(g.stats.contaminationResistance || 0, 0, .95);
      f.contamination = clamp(f.contamination + dt * (polluted && !purified ? (2.4 + f.depth * .35) * (1 - resistance) : -2), 0, 100);
      if (f.contamination > 30) g._damagePlayer(dt * (.5 + f.contamination / 80), false);
      if (f.noise > 45 && s.time >= f.noiseSpawnAt) {
        f.noiseSpawnAt = s.time + 18; g._spawnWave(2 + Math.floor(f.depth / 2));
        g._event('mechanic', { kind: 'noise', phase: 'attracted', amount: f.noise });
      }
    }
    if (this.rules.kind === 'facility') {
      const period = this.rules.pulsePeriod || 14, phaseTime = s.time % period;
      const phase = phaseTime >= period - 2 ? 'active' : phaseTime >= period - 5 ? 'warning' : 'idle';
      f.electricWarning = phase === 'warning'; f.electricActive = phase === 'active';
      if (phase !== f.hazardPhase) { f.hazardPhase = phase; g._event('mechanic', { kind: 'electric', phase, duration: phase === 'warning' ? 3 : 2 }); }
      if (phase === 'active' && !nearSpawn && (this.rules.hazards || []).some(h => !f.objectives[h.disabledBy] && inside(s.player, h))) {
        g._damagePlayer(dt * (8 + f.depth * 2) * (1 - clamp(g.stats.contaminationResistance || 0, 0, .8)), false,'energy');
      }
    }
    // Retreat is gameplay: current supplies must last, depth increases incoming threats.
    if (!f.retreating && (s.hp / s.maxHp <= f.retreatHp || (s.auto && s.hunger < 12 && s.resources < 5))) {
      f.retreating = true; g.cancelDestination();
      g._event('retreat', { reason: s.hp / s.maxHp <= f.retreatHp ? 'health' : 'supplies' });
    }
    if (f.retreating && distance(s.player, g._initial.spawn) < 2.5) {
      s.auto = false; g.cancelDestination();
      if (!f.retreatComplete) { f.retreatComplete = true; g._event('retreat', { reason: 'arrived', safe: true }); }
    }
    if (!nearSpawn && !f.retreating && s.time >= f.nextEliteAt) { f.nextEliteAt = s.time + this.mode().eliteInterval; this.spawn('elite'); }
    const objectives = Object.values(f.objectives);
    if (f.boss.status === 'locked' && objectives.length && objectives.every(Boolean)) {
      f.boss.status = 'ready'; g._event('boss', { phase: 'ready', name: f.boss.name });
    }
    if (f.boss.status === 'ready' && !f.retreating) this.spawn('boss');
    this.updateSpecialAttacks(dt); this.updateTurrets(dt);
  }
  interact() {
    const g = this.game, f = g.state.field;
    const terminal = (this.rules.terminals || []).filter(t => !f.objectives[t.id] && distance(t, g.state.player) <= 4.5 && g._lineFree(g.state.player, t, .05)).sort((a, b) => distance(a, g.state.player) - distance(b, g.state.player))[0];
    if (!terminal) return false;
    if (terminal.requiresDestroyed && !g.destructibles.some(d => d.id === terminal.requiresDestroyed && d.destroyed)) return false;
    const cost = Math.max(0, (terminal.cost || 0) - (g.stats.focus === 'engineering' ? 1 : 0));
    if (g.state.resources < cost) { g._event('mechanic', { kind: 'terminal', phase: 'insufficient', name: terminal.name, cost }); return true; }
    g.state.resources -= cost; f.objectives[terminal.id] = true;
    if (terminal.removeObstacleIds) g.obstacles = g.obstacles.filter(o => !terminal.removeObstacleIds.includes(o.id));
    g._buildGrid(); g._flowTimer = 0; g._autoTimer = 0;
    g._event('objective', { id: terminal.id, name: terminal.name, status: 'complete', rewardKey: `${g.zoneId}:${terminal.id}`, cost });
    g._effect('heal', terminal.x, terminal.z, 1); return true;
  }
  spawn(rank) {
    const g = this.game, f = g.state.field, boss = rank === 'boss';
    let position = this.rules.boss?.spawn;
    if (!boss || !position || !g._free(position.x, position.z, 1)) {
      position = null;
      for (let n = 0; n < 40; n++) {
        const a = g._random() * Math.PI * 2, radius = 15 + g._random() * 10;
        const p = { x: g.state.player.x + Math.sin(a) * radius, z: g.state.player.z + Math.cos(a) * radius };
        if (g._free(p.x, p.z, 1) && distance(p, g._initial.spawn) > 9) { position = p; break; }
      }
    }
    if (!position) return false;
    const hp = (boss ? 280 : 105) * (1 + (f.depth - 1) * .2);
    const enemy = { id: ++g._id, ...position, type: boss ? 'brute' : 'runner', elite: !boss, boss,
      name: boss ? f.boss.name : this.rules.eliteName || '异常精英', hp, maxHp: hp,
      radius: boss ? .95 : .7, speed: boss ? 2.6 : 4.1, damage: (boss ? 16 : 10) * (1 + (f.depth - 1) * .12),
      cooldown: 1, abilityCooldown: 3, hitFlash: 0, telegraph: null };
    applyEnemyTrait(enemy,f.depth,f.eliteCount,boss,g.zoneId);
    g.state.enemies.push(enemy);
    if (boss) { Object.assign(f.boss, { status: 'alive', id: enemy.id, hp, maxHp: hp }); g._event('boss', { phase: 'spawn', name: enemy.name, enemyId: enemy.id, trait:enemy.trait }); }
    else { f.eliteCount++; g._event('mechanic', { kind: 'elite', phase: 'spawn', name: enemy.name, enemyId: enemy.id, trait:enemy.trait }); }
    return true;
  }
  updateSpecialAttacks(dt) {
    const g = this.game, s = g.state, f = s.field;
    for (const e of s.enemies) {
      if (e.hp <= 0 || !(e.elite || e.boss)) continue;
      if (e.boss) { f.boss.hp = e.hp; f.boss.maxHp = e.maxHp; }
      e.abilityCooldown = Math.max(0, (e.abilityCooldown || 0) - dt);
      if (e.telegraph) {
        if (s.time < e.telegraph.until) continue;
        const target = e.telegraph;
        if (distance(s.player, target) < target.radius && g._lineFree(e, target, .1)) g._damagePlayer(e.damage * (e.boss ? 1.65 : 1.3),true,this.rules.kind==='facility'?'energy':'physical');
        g._effect('enemyAttack', target.x, target.z, .7, { radius: target.radius });
        g._event('mechanic', { kind: this.rules.kind === 'facility' ? 'shock' : 'charge', phase: 'strike', x: target.x, z: target.z, radius: target.radius, enemyId: e.id });
        if(['armored','insulated'].includes(e.trait))e.exposedUntil=Math.max(e.exposedUntil||0,s.time+4);
        e.telegraph = null; e.abilityCooldown = e.boss ? 5 : 7;
      } else if (e.abilityCooldown <= 0 && distance(e, s.player) < 15 && distance(s.player, g._initial.spawn) > 5) {
        const warning = { x: s.player.x, z: s.player.z, radius: e.boss ? 4.5 : 2.8, until: s.time + (e.boss ? 1.8 : 1.3), enemyId: e.id };
        e.telegraph = warning; f.warnings.push(warning);
        g._event('mechanic', { kind: this.rules.kind === 'facility' ? 'shock' : 'charge', phase: 'warning', ...warning });
      }
    }
  }
  updateExplosions(){
    const g=this.game,s=g.state,f=s.field,ready=f.explosions.filter(b=>b.until<=s.time);
    f.explosions=f.explosions.filter(b=>b.until>s.time);
    for(const b of ready){
      if(distance(s.player,b)<=b.radius&&g._lineFree(b,s.player,.1))g._damagePlayer(b.damage);
      for(const e of s.enemies.slice())if(e.hp>0&&distance(e,b)<=b.radius&&g._lineFree(b,e,.1))g._hitEnemy(e,b.damage*2,'blast');
      for(const prop of g.destructibles)if(!prop.destroyed&&distance(prop,b)<=b.radius&&g._lineFree(b,prop,.1,prop.id)){prop.hp-=90;g._destroyDestructible(prop);}
      g._effect('enemyAttack',b.x,b.z,.7,{radius:b.radius});g._event('mechanic',{kind:'blast',phase:'strike',...b});
    }
  }
  killed(enemy) {
    const g = this.game, f = g.state.field;
    if(enemy.trait==='volatile'){
      const b={enemyId:'blast-'+enemy.id,x:enemy.x,z:enemy.z,radius:3.6,until:g.state.time+1.3,damage:enemy.damage*1.5};
      f.explosions.push(b);f.warnings.push({...b});g._event('mechanic',{kind:'blast',phase:'warning',...b});
    }
    if (enemy.boss) { Object.assign(f.boss, { status: 'defeated', hp: 0 }); g._event('boss', { phase: 'defeated', name: enemy.name, enemyId: enemy.id, rewardKey: `${g.zoneId}:boss` }); }
  }
  placeTurret() {
    const g = this.game, s = g.state, f = s.field, cost = g.stats.turretCost ?? 7;
    if (s.phase !== 'playing' || g.stats.focus !== 'engineering' || f.turretCooldown > 0 || f.turrets.length >= 2 || s.resources < cost) return false;
    s.resources -= cost; f.turretCooldown = 15;
    const turret = { id: ++g._id, x: s.player.x, z: s.player.z, ttl: 40, cooldown: 0 };
    f.turrets.push(turret); g._event('turretPlaced', { ...turret, cost }); return true;
  }
  updateTurrets(dt) {
    const g = this.game, f = g.state.field;
    f.turrets = f.turrets.filter(t => {
      t.ttl -= dt; t.cooldown -= dt;
      if (t.ttl <= 0) return false;
      const enemy = g.state.enemies.filter(e => e.hp > 0 && distance(e, t) < 17 && g._lineFree(t, e, .1)).sort((a, b) => distance(a, t) - distance(b, t))[0];
      if (enemy && t.cooldown <= 0) { t.cooldown = g.stats.turretInterval || .9; g._hitEnemy(enemy, g.stats.turretDamage || 18, 'turret'); g._event('turretAttack', { x: t.x, z: t.z, targetX: enemy.x, targetZ: enemy.z, targetId: enemy.id }); }
      return true;
    });
  }
  autoTarget() {
    const g = this.game, s = g.state, f = s.field;
    if (f.retreating) return g._initial.spawn;
    if(g.stats.focus==='survival'&&(s.hp<s.maxHp*.7||s.hunger<45||s.resources<8)) {
      const supplies=g.lootSites.filter(t=>t.availableAt<=s.time&&(!t.requiresDestroyed||g.destructibles.some(d=>d.id===t.requiresDestroyed&&d.destroyed)))
        .sort((a,b)=>Number(b.kind==='medical'&&s.hp<s.maxHp*.7)-Number(a.kind==='medical'&&s.hp<s.maxHp*.7)||distance(a,s.player)-distance(b,s.player));
      if(supplies[0])return supplies[0];
    }
    if ((f.expeditionMode === 'containment' || g.stats.focus === 'engineering') && s.enemies.filter(e => distance(e, s.player) < 8).length < 2) {
      const target = (this.rules.terminals || []).find(t => !f.objectives[t.id] && (!t.requiresDestroyed || g.destructibles.some(d => d.id === t.requiresDestroyed && d.destroyed)) && s.resources >= (t.cost || 0));
      if (target) return target;
    }
    if (g.stats.focus === 'combat' && !f.retreating) return s.enemies.filter(e => e.hp > 0 && !e.telegraph).sort((a, b) => Number(b.boss || b.elite) - Number(a.boss || a.elite) || distance(a, s.player) - distance(b, s.player))[0] || null;
    return null;
  }
  avoidHazard() {
    const g=this.game,s=g.state,f=s.field;
    const hazards=(this.rules.hazards||[]).filter(h=>!f.objectives[h.disabledBy]);
    if(this.rules.kind==='wasteland'&&Object.entries(f.objectives).some(([id,done])=>done&&id.endsWith('purifier')))return null;
    if(!(f.electricWarning||f.electricActive||f.contamination>25||g.stats.focus==='survival'))return null;
    if(!hazards.some(h=>inside(s.player,h)))return null;
    let best=null,score=Infinity;
    for(let radius=3;radius<=14;radius+=3)for(let i=0;i<16;i++){
      const angle=i*Math.PI/8,target={x:s.player.x+Math.sin(angle)*radius,z:s.player.z+Math.cos(angle)*radius};
      if(hazards.some(h=>inside(target,h))||!g._lineFree(s.player,target,.85))continue;
      const risk=radius+g.state.enemies.filter(e=>distance(e,target)<6).length*5;
      if(risk<score){best=target;score=risk;}
    }
    return best?{x:best.x-s.player.x,z:best.z-s.player.z}:null;
  }
  resumeSafely() {
    const g = this.game, s = g.state, f = s.field;
    // A lethal field run can be snapshotted while still in the 'dead' phase
    // (the snapshot is exported before the clinic revival runs). Safely resuming
    // it must hand back a live, playable run instead of an immediate repeat
    // evacuation, so clear the dead phase and restore the rescue health floor.
    if (s.phase === 'dead') s.phase = 'playing';
    if (s.hp <= 0) s.hp = Math.max(1, Math.ceil(s.maxHp * 0.5));
    s.enemies = []; s.effects = []; s.drops = []; s.traps = []; s.player = { ...g._initial.spawn, angle: 0 };
    s.dashTime = 0; s.dashCritUntil = 0; s.hunger = Math.max(s.hunger, 60); f.warnings = []; f.explosions=[]; f.turrets = [];
    f.noise = 0; f.contamination = 0; f.electricActive = false; f.electricWarning = false;
    f.retreating = false; f.retreatComplete = false; f.nextEliteAt = s.time + 45;
    if (f.boss.status === 'alive') { f.boss.status = 'ready'; f.boss.id = null; }
    g.cancelDestination(); g._spawn = 5; g._waveAt = Infinity; g._lastHurt = s.time;
  }
}

export function fieldSnapshot(simulation) {
  const g = simulation;
  const timer = value => Number.isFinite(value) ? value : null;
  return { version: 1, zoneId: g.zoneId, sessionId: g.sessionId, sequence: g._sequence, seed: g.seed, rng: g._rng, nextId: g._id,
    originalMapIds:Object.fromEntries(['obstacles','destructibles','lootSites'].map(key=>[key,g._initial[key].map(o=>o.id)])),
    state: structuredClone(g.state), stats: { ...g.stats }, damageReduction: g.damageReduction || 0, ranks: { ...g.ranks },
    obstacles: structuredClone(g.obstacles), destructibles: structuredClone(g.destructibles), lootSites: structuredClone(g.lootSites),
    timers: Object.fromEntries(TIMER_PROPERTIES.map(key => [key, timer(g[key])])),
    visited: [...g._visited], dashDirection: { ...g._dashDirection }, warnedWave: g._warnedWave,
    destination: g._destination ? { ...g._destination } : null, destinationPath: structuredClone(g._destinationPath), autoPath: structuredClone(g._autoPath),
    flow: g._flow ? Array.from(g._flow) : null, pendingEvents: structuredClone(g._events),
  };
}

export function restoreFieldSnapshot(g, snapshot, { safeResume = false } = {}) {
  if (!snapshot || snapshot.version !== 1 || snapshot.zoneId !== g.zoneId || !snapshot.state?.player || !Array.isArray(snapshot.destructibles) || !Array.isArray(snapshot.lootSites)) return false;
  if (![snapshot.state.player.x, snapshot.state.player.z, snapshot.state.hp, snapshot.state.time].every(Number.isFinite)) return false;
  for(const key of ['obstacles','destructibles','lootSites'])if(!Array.isArray(snapshot[key])||snapshot[key].length>20000||!snapshot[key].every(o=>o&&typeof o.id==='string'&&Number.isFinite(o.x)&&Number.isFinite(o.z)))return false;
  for(const key of ['enemies','effects','drops','traps'])if(!Array.isArray(snapshot.state[key]))return false;
  for(const value of Object.values(snapshot.stats||{}))if(typeof value==='number'?!Number.isFinite(value):typeof value!=='string')return false;
  if(snapshot.timers!=null&&(typeof snapshot.timers!=='object'||Array.isArray(snapshot.timers)))return false;
  for(const [key,value] of Object.entries(snapshot.timers||{}))if(!TIMER_KEY_SET.has(key)||(value!==null&&!Number.isFinite(value)))return false;
  if(snapshot.flow!=null&&(!Array.isArray(snapshot.flow)||snapshot.flow.length!==(g._grid?.length??2304)))return false;
  if(snapshot.visited!==undefined&&!Array.isArray(snapshot.visited))return false;
  if(g.mode==='field'&&(!snapshot.state.field?.boss||!snapshot.state.field?.objectives||!Array.isArray(snapshot.state.field.warnings)||!Array.isArray(snapshot.state.field.turrets)))return false;
  for(const e of snapshot.state.enemies){if(!e||e.trait!==undefined&&!Object.hasOwn(ENEMY_TRAITS,e.trait))return false;for(const key of ['armor','energyResistance','controlResistance'])if(e[key]!==undefined&&(!Number.isFinite(e[key])||e[key]<0||e[key]>.95))return false;if(e.exposedUntil!==undefined&&!Number.isFinite(e.exposedUntil))return false;}
  const blasts=snapshot.state.field?.explosions;
  if(blasts!==undefined&&(!Array.isArray(blasts)||blasts.length>100||blasts.some(b=>!b||!['x','z','radius','until','damage'].every(k=>Number.isFinite(b[k]))||b.radius<=0||b.radius>8||b.damage<0||b.damage>1000||typeof b.enemyId!=='string')))return false;
  g.state = structuredClone(snapshot.state); g.stats = { ...g.stats, ...snapshot.stats }; g.ranks = { ...snapshot.ranks };
  if(g.state.field)g.state.field.explosions??=[];
  g.sessionId = String(snapshot.sessionId || g.sessionId); g._sequence = Math.max(0, Math.floor(snapshot.sequence || 0));
  g.seed = snapshot.seed >>> 0 || 1; g._rng = snapshot.rng >>> 0 || 1; g._id = Math.max(0, Math.floor(snapshot.nextId || 0));
  g.damageReduction = snapshot.damageReduction || 0;
  // Merge new content into old saves while keeping destroyed props and consumed loot.
  const merge=(fresh,saved)=>{const byId=new Map(saved.map(o=>[o.id,o]));return [...fresh.map(o=>structuredClone(byId.get(o.id)||o)),...saved.filter(o=>!fresh.some(f=>f.id===o.id)).map(o=>structuredClone(o))];};
  const known=new Set(snapshot.originalMapIds?.obstacles||snapshot.obstacles.map(o=>o.id));
  for(const terminal of g.fieldSystems?.rules.terminals||[])if(snapshot.state.field?.objectives?.[terminal.id])for(const id of terminal.removeObstacleIds||[])known.add(id);
  g.obstacles=[...structuredClone(snapshot.obstacles),...g._initial.obstacles.filter(o=>!known.has(o.id)).map(o=>({...o}))];
  g.destructibles=merge(g._initial.destructibles,snapshot.destructibles);g.lootSites=merge(g._initial.lootSites,snapshot.lootSites);
  for (const [key, value] of Object.entries(snapshot.timers || {})) if (TIMER_KEY_SET.has(key)) g[key] = value === null ? Infinity : value;
  g._visited = new Set(snapshot.visited || []); g._dashDirection = { ...snapshot.dashDirection }; g._warnedWave = snapshot.warnedWave || 0;
  g._destination = snapshot.destination; g._destinationPath = structuredClone(snapshot.destinationPath || []); g._autoPath = structuredClone(snapshot.autoPath || []);
  g._events = structuredClone(snapshot.pendingEvents || []); g._buildGrid(); g._flow = snapshot.flow ? new Int16Array(snapshot.flow) : g._makeFlow(g.state.player);
  if (safeResume) g.resumeSafely();
  return true;
}
