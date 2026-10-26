import {hitProfile,controlDuration} from './rpg-enemy-traits.js';
import { FieldSystems, fieldSnapshot, restoreFieldSnapshot } from './field-session.js';
// Deterministic, renderer-independent campus survival simulation.
// All positions are metres on the X/Z ground plane. update() accepts seconds.
const LIMIT = 95;
const GRID = 48;
const CELL = 4;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const UPGRADES = [
  { id: 'power', name: '加固消防斧', icon: '⚒', description: '近战伤害 +30%，破坏伤害 +25%' },
  { id: 'tempo', name: '战斗节奏', icon: '⚡', description: '近战与远程攻击速度 +18%' },
  { id: 'throw', name: '精准投掷', icon: '◎', description: '远程伤害 +35%，射程 +3 米' },
  { id: 'vitality', name: '体能训练', icon: '♥', description: '最大生命 +25，并立即恢复 35 生命' },
  { id: 'stride', name: '田径健将', icon: '➜', description: '移动速度 +10%，体力恢复 +20%' },
  { id: 'magnet', name: '物资整理', icon: '◇', description: '拾取范围 +2 米，搜刮额外获得 2 材料' },
  { id: 'sustain', name: '野外急救', icon: '✚', description: '脱战恢复 +0.5 生命/秒，治疗效果 +15' },
  { id: 'sweep', name: '横扫千军', icon: '↻', description: '近战范围 +0.7 米，每次额外命中一个敌人' },
  { id: 'engineer', name: '陷阱改装', icon: '⌁', description: '陷阱伤害 +40%，减速延长 1 秒，制作冷却 -15%' },
  { id: 'evasion', name: '灵巧步伐', icon: '➜', description: '闪避冷却 -20%，体力消耗 -15%' },
];

export class GameSimulation {
  constructor({ obstacles = [], destructibles = [], lootSites = [], spawn = { x: 0, z: 12 }, seed = 20261002, mode = 'survival', bounds = 95, zoneId = 'outskirts', sessionId, mechanics = {} } = {}) {
    this.mode = mode;
    this.zoneId = zoneId; this.sessionId = sessionId || `field-${zoneId}-${seed.toString(36)}`;
    this.fieldSystems = mode === 'field' ? new FieldSystems(this, mechanics) : null;
    this.bounds = Number.isFinite(bounds) ? clamp(bounds,15,95) : 95;
    this._initial = {
      obstacles: obstacles.map(o => ({ ...o })),
      destructibles: destructibles.map(d => ({ ...d })),
      lootSites: lootSites.map(l => ({ ...l })),
      spawn: { x: clamp(Number.isFinite(spawn.x) ? spawn.x : 0, -94, 94),
        z: clamp(Number.isFinite(spawn.z) ? spawn.z : 12, -94, 94) },
    };
    this.seed = seed >>> 0 || 1;
    this.restart();
  }

  restart() {
    this._rng = this.seed;
    this._id = 0;
    this._events = [];
    this._sequence = 0;
    this.obstacles = this._initial.obstacles.map(o => ({ ...o }));
    this.destructibles = this._initial.destructibles.map(d => ({
      ...d, hp: d.hp ?? 45, maxHp: d.hp ?? 45, destroyed: false,
    }));
    this.lootSites = this._initial.lootSites.map(l => ({ ...l, availableAt: 0, looted: false }));
    this.stats = { damage: 19, attackInterval: 0.62, rangeDamage: 13, rangeInterval: 1.65,
      range: 18, meleeRange: 4.4, moveSpeed: 6.5, staminaRegen: 16,
      magnet: 3.2, lootBonus: 0, regen: 0.7, heal: 45, cleave: 2, smashDamage: 25,
      dashCost: 22, dashInterval: 3, trapMultiplier: 1, trapSlow: 4, trapInterval: 8, trapCost: 4, critChance: 0, critMultiplier: 1.65, dashCritBonus: 0, dashCritWindow: 0, armorPenetration: 0, energyResistance:0, damageType:'physical' };
    this.ranks = {};
    this.damageReduction = 0;
    this.state = {
      phase: 'ready', time: 0, wave: 1, kills: 0, level: 1, xp: 0, xpNext: 24,
      hp: 100, maxHp: 100, stamina: 100, hunger: 100, resources: 6,
      lootCount: 0, destroyed: 0, auto: false, explored: 0,
      dashCooldown: 0, dashTime: 0, dashCritUntil: 0, trapCooldown: 0, traps: [],
      missions: { explore: false, salvage: false }, nextWaveIn: 25,
      player: { ...this._initial.spawn, angle: 0 }, enemies: [], effects: [], drops: [], upgrades: [],
    };
    this._melee = 0; this._ranged = 0; this._smash = 0; this._interact = 0;
    this._spawn = 5; this._waveAt = 25; this._lastHurt = -20;
    this._flowTimer = 0; this._autoTimer = 0; this._autoPath = [];
    this._upgradeTimer = 0; this._autoLootTimer = 0;
    this._visited = new Set(); this._dashDirection = { x: 0, z: 1 }; this._warnedWave = 0;
    this._destination = null; this._destinationPath = [];
    this.fieldSystems?.reset();
    this._buildGrid();
    // A custom map may have a building over the default spawn.
    if (!this._free(this.state.player.x, this.state.player.z, 0.8)) {
      const cell = this._nearestCell(this.state.player.x, this.state.player.z);
      if (cell >= 0) Object.assign(this.state.player, this._cellPosition(cell));
    }
    return this.state;
  }

  _random() {
    let x = this._rng; x ^= x << 13; x ^= x >>> 17; x ^= x << 5;
    this._rng = x >>> 0;
    return this._rng / 4294967296;
  }
  _event(type, data = {}) {
    this._events.push({ type, ...data, ...(this.mode === 'field' ? { sessionId: this.sessionId, sequence: ++this._sequence } : {}) });
    if (this.fieldSystems && ['attack','smash','trapPlaced','turretAttack'].includes(type)) this.fieldSystems.noise(type === 'smash' ? 8 : type === 'attack' ? 2.5 : 4);
  }
  consumeEvents() { const result = this._events; this._events = []; return result; }
  applyCombatStats(stats = {}) {
    for (const key of Object.keys(this.stats)) if (Number.isFinite(stats[key])) this.stats[key] = stats[key];
    for (const key of ['turretDamage','turretInterval','turretCost','contaminationResistance','noiseMultiplier','armorPenetration']) if (Number.isFinite(stats[key])) this.stats[key] = stats[key];
    if(['physical','energy'].includes(stats.damageType))this.stats.damageType=stats.damageType;
    if (['survival','engineering','combat','balanced'].includes(stats.focus)) this.stats.focus = stats.focus;
    if (Number.isFinite(stats.damageReduction)) this.damageReduction = clamp(stats.damageReduction,0,.75);
    this.fieldSystems?.policy(stats); return this.stats;
  }
  setFieldPolicy(policy) { this.fieldSystems?.policy(policy); }
  placeTurret() { return this.fieldSystems?.placeTurret() || false; }
  exportSnapshot() { return fieldSnapshot(this); }
  restoreSnapshot(snapshot, options) { return restoreFieldSnapshot(this, snapshot, options); }
  resumeSafely() { this.fieldSystems?.resumeSafely(); return this.state; }
  applyMapEventEffects(effects = {}, effectId = null) {
    if(!this.fieldSystems)return false;
    const f=this.state.field;
    f.appliedStoryEffects||=[];if(effectId&&f.appliedStoryEffects.includes(effectId))return false;
    if(effectId)f.appliedStoryEffects.push(effectId);if(f.appliedStoryEffects.length>128)f.appliedStoryEffects.shift();
    if(Number.isFinite(effects.noise))f.noise=clamp(f.noise+effects.noise,0,100);
    const exposure=effects.exposure??effects.contamination;
    if(Number.isFinite(exposure))f.contamination=clamp(f.contamination+exposure,0,100);
    if(Number.isFinite(effects.heal))this.state.hp=clamp(this.state.hp+effects.heal,0,this.state.maxHp);
    const targets=new Set((effects.unlockTargetIds||[]).filter(id=>typeof id==='string'));
    for(const prop of this.destructibles)if(targets.has(prop.id)){prop.destroyed=true;prop.hp=0;}
    for(const id of Object.keys(f.objectives))if(targets.has(id))f.objectives[id]=true;
    this.obstacles=this.obstacles.filter(o=>!targets.has(o.id)&&!targets.has(o.destructibleId));
    if(targets.size){this._buildGrid();this._flowTimer=0;this._autoTimer=0;}
    this._event('mechanic',{kind:'choice',phase:'applied',noise:f.noise,contamination:f.contamination});return true;
  }
  _phase(phase) { this.state.phase = phase; this._event('phase', { phase }); }

  start() {
    if (this.state.phase !== 'ready') return false;
    this._phase('playing'); if (this.mode !== 'town') this._spawnWave(4); return true;
  }
  toggleAuto() {
    this.state.auto = !this.state.auto; this._autoTimer = 0;
    this._event('auto', { auto: this.state.auto }); return this.state.auto;
  }
  setDestination(target) {
    if (!Number.isFinite(target?.x) || !Number.isFinite(target?.z)) return false;
    const cell = this._nearestCell(target.x,target.z);
    if (cell < 0) return false;
    const destination = this._free(target.x,target.z,.85) ? {x:target.x,z:target.z} : this._cellPosition(cell);
    const path = this._findPath(this.state.player,destination);
    if (!path.length && distance(this.state.player,destination)>1.5) return false;
    this._destination=destination;this._destinationPath=path;return true;
  }
  cancelDestination() {this._destination=null;this._destinationPath=[];}
  _destinationDirection() {
    const p=this.state.player;
    while(this._destinationPath.length&&distance(p,this._destinationPath[0])<1.1)this._destinationPath.shift();
    const next=this._destinationPath[0];if(!next){this.cancelDestination();return{x:0,z:0};}
    return{x:next.x-p.x,z:next.z-p.z};
  }
  togglePause() {
    if (this.state.phase === 'playing') this._phase('paused');
    else if (this.state.phase === 'paused') this._phase('playing');
    return this.state.phase;
  }

  update(dt, input = {}) {
    if (!Number.isFinite(dt) || dt <= 0) return this.state;
    // Discard browser suspension gaps; physics substeps prevent tunnelling.
    dt = Math.min(dt, 1);
    if (this.state.phase === 'upgrade') {
      this._upgradeTimer += dt;
      if (this.state.auto && this._upgradeTimer + 1e-8 >= 7) {
        const preferred = this.state.hp < this.state.maxHp * 0.6
          ? this.state.upgrades.find(u => u.id === 'vitality') : null;
        this.chooseUpgrade((preferred || this.state.upgrades[0]).id);
      }
      return this.state;
    }
    if (this.state.phase !== 'playing') return this.state;
    for (let remaining = dt; remaining > 0.000001 && this.state.phase === 'playing';) {
      const step = Math.min(remaining, 0.05); this._step(step, input); remaining -= step;
    }
    return this.state;
  }

  _step(dt, input) {
    const s = this.state, p = s.player;
    s.time += dt;
    s.dashCooldown = Math.max(0, s.dashCooldown - dt);
    s.trapCooldown = Math.max(0, s.trapCooldown - dt);
    this._melee -= dt; this._ranged -= dt; this._smash -= dt; this._interact -= dt;
    this._spawn -= dt; this._flowTimer -= dt; this._autoTimer -= dt; this._autoLootTimer -= dt;
    s.hunger = this.mode === 'town' ? 100 : Math.max(0, s.hunger - dt * 0.12);
    if (s.hunger <= 0) this._damagePlayer(dt * 1.7, false);
    else if (s.time - this._lastHurt > 6 && s.hunger > 25) s.hp = Math.min(s.maxHp, s.hp + dt * this.stats.regen);
    if (s.phase === 'dead') return;
    this.fieldSystems?.tick(dt);
    if (s.phase === 'dead') return;

    let dx = Number.isFinite(input.x) ? input.x : 0, dz = Number.isFinite(input.z) ? input.z : 0;
    const manual = Math.hypot(dx, dz) > 0.01;
    if (manual) this.cancelDestination();
    else if (this._destination) ({x:dx,z:dz}=this._destinationDirection());
    else if (s.auto) ({ x: dx, z: dz } = this._autoDirection());
    const length = Math.hypot(dx, dz);
    const dashing = s.dashTime > 0;
    const sprint = Boolean(!dashing && input.sprint && manual && length > 0 && s.stamina > 1);
    if (dashing) {
      this._move(p, this._dashDirection.x * 24 * dt, this._dashDirection.z * 24 * dt, 0.8);
      s.dashTime = Math.max(0, s.dashTime - dt);
    } else if (length > 0.01) {
      dx /= length; dz /= length;
      const speed = this.stats.moveSpeed * (sprint ? 1.6 : 1) * (s.hunger < 15 ? 0.85 : 1) * ((s.field?.contamination || 0) > 60 ? .8 : 1);
      this._move(p, dx * speed * dt, dz * speed * dt, 0.8);
      p.angle = Math.atan2(dx, dz);
    }
    s.stamina = clamp(s.stamina + dt * (sprint ? -24 : this.stats.staminaRegen), 0, 100);
    if (this.mode === 'town') {s.enemies=[];s.effects=s.effects.filter(f=>(f.ttl-=dt)>0);return;}

    if (s.time >= this._waveAt - 5 && this._warnedWave !== s.wave + 1) {
      this._warnedWave = s.wave + 1; this._event('waveWarning', { wave: s.wave + 1 });
    }
    if (s.time >= this._waveAt) {
      s.wave += 1; this._waveAt += 25;
      this._spawnWave(Math.min(16, 4 + s.wave));
      this._event('wave', { wave: s.wave });
    }
    s.nextWaveIn = Math.max(0, this._waveAt - s.time);
    if (this._spawn <= 0) {
      this._spawn = Math.max(2.6, 6 - s.wave * 0.23);
      if (s.enemies.length < 70) this._spawnWave(s.wave >= 5 ? 2 : 1);
    }
    if (this._flowTimer <= 0) { this._flow = this._makeFlow(p); this._flowTimer = 0.8; }
    for (const enemy of s.enemies) {
      if (enemy.hp <= 0) continue;
      enemy.cooldown = Math.max(0, enemy.cooldown - dt);
      enemy.hitFlash = Math.max(0, (enemy.hitFlash || 0) - dt);
      enemy.slow = Math.max(0, (enemy.slow || 0) - dt);
      if (enemy.telegraph) continue;
      let ex = p.x - enemy.x, ez = p.z - enemy.z;
      const dist = Math.hypot(ex, ez);
      if (dist > 1.8) {
        // Shared navigation flow lets pursuers go around campus buildings.
        if (!this._lineFree(enemy, p, enemy.radius)) {
          const next = this._flowDirection(enemy, this._flow);
          if (next) { ex = next.x; ez = next.z; }
        }
        const norm = Math.hypot(ex, ez) || 1;
        this._move(enemy, ex / norm * enemy.speed * (enemy.slow > 0 ? 0.38 : 1) * dt, ez / norm * enemy.speed * (enemy.slow > 0 ? 0.38 : 1) * dt, enemy.radius);
      }
      if (distance(enemy, p) < 2.2 && enemy.cooldown <= 0) {
        enemy.cooldown = 1.25;
        this._damagePlayer(enemy.damage);
        this._effect('enemyAttack', enemy.x, enemy.z, 0.25);
        if (s.phase === 'dead') break;
      }
    }
    if (s.phase === 'dead') return;
    this._updateTraps(dt);
    this._combat();
    this._collectDrops();
    if (s.auto && !manual && this._autoLootTimer <= 0) {
      this._autoLootTimer = 0.7; this.interact();
      if (s.hp < s.maxHp * 0.48 && s.resources >= 5) this.heal();
      const pressure = s.enemies.filter(e => distance(e, p) < 7).length;
      const resistant=s.enemies.some(e=>e.hp>0&&distance(e,p)<5&&this._lineFree(p,e,.1)&&(hitProfile(e,'melee',this.stats,s.time).multiplier<.99||this.stats.focus==='engineering'&&hitProfile(e,'turret',this.stats,s.time).multiplier<.99));
      if (pressure>=3&&s.resources>=8||resistant&&s.resources>=this.stats.trapCost+4)this.placeTrap();
      if (this.mode === 'field' && this.stats.focus === 'engineering' && pressure >= 1) this.placeTurret();
      if (pressure >= 2 && s.hp < s.maxHp * 0.7) this.dash(dx, dz);
      const close = this.destructibles.find(d => !d.destroyed && distance(p, d) < 4.4);
      if (close && this._smash <= 0 && s.enemies.filter(e => distance(e, p) < 7).length < 3) this.smash();
    }
    s.effects = s.effects.filter(f => (f.ttl -= dt) > 0);
    if (s.hp <= 0) { s.hp = 0; this._phase('dead'); }
    else if (this.mode === 'survival' && s.time >= 300) { s.time = 300; this._phase('won'); }
    else if (this.mode === 'survival' && s.xp >= s.xpNext) this._levelUp();
  }

  _damagePlayer(amount, hit = true, damageType='physical') {
    if (hit && this.state.dashTime > 0) return;
    if (hit) amount *= (this.fieldSystems?.enemyDamageMultiplier() ?? 1) * (1 - clamp(this.damageReduction || 0,0,.75));
    if(damageType==='energy')amount*=1-clamp(this.stats.energyResistance||0,0,.6);
    this.state.hp = Math.max(0, this.state.hp - amount);
    if (hit) { this._lastHurt = this.state.time; this._event('hurt', { amount, damageType, ...this.state.player }); }
    if (this.state.hp <= 0 && this.state.phase === 'playing') this._phase('dead');
  }
  _effect(type, x, z, ttl, extras = {}) {
    this.state.effects.push({ id: ++this._id, type, x, z, ttl, maxTtl: ttl, ...extras });
  }

  _spawnWave(count) {
    const s = this.state;
    for (let n = 0; n < count; n++) {
      if (s.enemies.length >= 70) break;
      let position = null;
      for (let attempt = 0; attempt < 40; attempt++) {
        const angle = this._random() * Math.PI * 2, radius = 30 + this._random() * 18;
        const x = clamp(s.player.x + Math.sin(angle) * radius, -93, 93);
        const z = clamp(s.player.z + Math.cos(angle) * radius, -93, 93);
        if (this._free(x, z, 0.8) && Math.hypot(x - s.player.x, z - s.player.z) > 20) { position = { x, z }; break; }
      }
      if (!position) continue;
      const roll = this._random();
      const type = s.wave >= 3 && roll < 0.17 ? 'brute' : s.wave >= 2 && roll < 0.35 ? 'runner' : 'zombie';
      const depth = this.state.field?.depth || 1;
      const hp = ((type === 'brute' ? 64 : type === 'runner' ? 23 : 30) + s.wave * 2.5) * (1 + (depth - 1) * .18);
      s.enemies.push({ id: ++this._id, ...position, type, hp, maxHp: hp,
        radius: type === 'brute' ? 0.95 : 0.68,
        speed: (type === 'runner' ? 5.7 : type === 'brute' ? 2.7 : 3.4) + Math.min(0.8, s.wave * 0.045),
        damage: (type === 'brute' ? 13 : 6 + s.wave * 0.3) * (1 + (depth - 1) * .12), cooldown: 0.4, hitFlash: 0 });
    }
  }

  _combat() {
    const s = this.state, p = s.player;
    const nearby = s.enemies.filter(e => e.hp > 0).sort((a, b) => distance(a, p) - distance(b, p));
    if (this._melee <= 0) {
      const targets = nearby.filter(e => distance(e, p) <= this.stats.meleeRange && this._lineFree(p, e, 0.1)).slice(0, this.stats.cleave);
      if (targets.length) {
        this._melee = this.stats.attackInterval;
        const angle = Math.atan2(targets[0].x - p.x, targets[0].z - p.z);
        p.angle = angle; this._effect('slash', p.x, p.z, 0.24, { angle, radius: this.stats.meleeRange });
        this._event('attack', { ...p, kind: 'melee', targetId: targets[0].id });
        for (const e of targets) this._hitEnemy(e, this.stats.damage, 'melee');
      }
    }
    if (this._ranged <= 0) {
      const target = nearby.find(e => e.hp > 0 && distance(e, p) <= this.stats.range && this._lineFree(p, e, 0.1));
      if (target) {
        this._ranged = this.stats.rangeInterval;
        this._effect('projectile', p.x, p.z, 0.2, { targetX: target.x, targetZ: target.z });
        this._event('attack', { ...p, kind: 'ranged', targetId: target.id, targetX: target.x, targetZ: target.z });
        this._hitEnemy(target, this.stats.rangeDamage, 'ranged');
      }
    }
    s.enemies = s.enemies.filter(e => e.hp > 0);
  }
  _hitEnemy(enemy, damage, kind) {
    if (enemy.hp <= 0) return;
    const chance = clamp(this.stats.critChance + (this.state.time < (this.state.dashCritUntil || 0) ? this.stats.dashCritBonus : 0), 0, .8);
    const critical = kind === 'melee' && chance > 0 && this._random() < chance;
    if (critical) damage *= this.stats.critMultiplier;
    if(kind==='trap'&&(enemy.armor>0||enemy.energyResistance>0))enemy.exposedUntil=Math.max(enemy.exposedUntil||0,this.state.time+6);
    const profile=hitProfile(enemy,kind,this.stats,this.state.time),raw=damage;damage*=profile.multiplier;const absorbed=raw-damage;
    enemy.hp -= damage; enemy.hitFlash = 0.18;
    this._event('hit', { x: enemy.x, z: enemy.z, amount: damage, targetId: enemy.id, kind, critical, absorbed, damageType:profile.type });
    this._effect('hit', enemy.x, enemy.z, 0.25);
    if (enemy.hp <= 0) {
      this.state.kills++;
      this.state.drops.push({ id: ++this._id, x: enemy.x, z: enemy.z, type: 'xp', value: enemy.type === 'brute' ? 16 : 8 });
      if (this._random() < 0.18) this.state.drops.push({ id: ++this._id, x: enemy.x + 0.6, z: enemy.z, type: 'resource', value: 1 });
      this._event('kill', { x: enemy.x, z: enemy.z, enemyId: enemy.id, enemyType: enemy.type, elite: Boolean(enemy.elite), boss: Boolean(enemy.boss), name: enemy.name });
      this.fieldSystems?.killed(enemy);
    } else if (this.mode === 'field' && this.stats.focus === 'combat' && kind === 'melee') {
      enemy.slow = Math.max(enemy.slow || 0, controlDuration(enemy,.35));
      const norm = distance(enemy,this.state.player) || 1;
      this._move(enemy,(enemy.x-this.state.player.x)/norm*controlDuration(enemy,.45),(enemy.z-this.state.player.z)/norm*controlDuration(enemy,.45),enemy.radius);
    }
  }
  _collectDrops() {
    const p = this.state.player;
    this.state.drops = this.state.drops.filter(drop => {
      const d = distance(drop, p);
      if (d > this.stats.magnet || !this._lineFree(drop, p, 0.05)) return true;
      if (drop.type === 'xp') this.state.xp += drop.value;
      else this.state.resources += drop.value;
      this._event('pickup', { ...drop }); return false;
    });
  }

  interact(siteId = null) {
    if (this.state.phase !== 'playing' || this._interact > 0) return false;
    if (!siteId && this.fieldSystems?.interact()) { this._interact = .6; return true; }
    const s = this.state;
    const site = this.nearbyLoot(siteId);
    if (!site) return false;
    this._interact = 0.6; site.availableAt = s.time + 85; site.looted = true;
    const amount = 3 + Math.floor(this._random() * 3) + this.stats.lootBonus;
    s.resources += amount; s.hunger = Math.min(100, s.hunger + 18); s.lootCount++;
    s.xp += 5;
    const kind = site.kind || 'supply';
    if (kind === 'medical') s.hp = Math.min(s.maxHp, s.hp + 22);
    if (kind === 'food') { s.hunger = Math.min(100, s.hunger + 32); s.stamina = Math.min(100, s.stamina + 30); }
    if (kind === 'tools') s.resources += 3;
    this._visited.add(site.id ?? site); s.explored = this._visited.size;
    this._event('loot', { x: site.x, z: site.z, id: site.id, name: site.name, amount: amount + (kind === 'tools' ? 3 : 0), kind });
    this._checkMissions();
    this._effect('loot', site.x, site.z, 0.75); return true;
  }
  nearbyLoot(siteId = null) {
    const s = this.state;
    return this.lootSites.filter(l => (!siteId||l.id===siteId) && (!l.requiresDestroyed || this.destructibles.some(d=>d.id===l.requiresDestroyed&&d.destroyed)) && l.availableAt <= s.time && distance(l, s.player) <= (l.interactRadius ?? 5.5)
      && this._lineFree(s.player, l, 0.05)).sort((a, b) => distance(a, s.player) - distance(b, s.player))[0];
  }
  smash(targetId = null) {
    if (this.state.phase !== 'playing' || this._smash > 0 || this.state.stamina < 10) return false;
    const target = this.destructibles.filter(d => (!targetId||d.id===targetId) && !d.destroyed && distance(d, this.state.player) < (d.smashRadius ?? 5.5))
      .sort((a, b) => distance(a, this.state.player) - distance(b, this.state.player))[0];
    if (!target) return false;
    this._smash = 0.55; this.state.stamina -= 10;
    target.hp -= this.stats.smashDamage;
    this._effect('smash', target.x, target.z, 0.4);
    this._event('smash', { x: target.x, z: target.z, id: target.id, hp: Math.max(0, target.hp) });
    this._destroyDestructible(target);
    return true;
  }
  _destroyDestructible(target){
    if(target.destroyed||target.hp>0)return false;
      target.hp = 0; target.destroyed = true; this.state.destroyed++;
      this.obstacles = this.obstacles.filter(o => o.destructibleId !== target.id && !(o.id !== undefined && o.id === target.id));
      this.state.resources += target.resources ?? 2;
      this.state.xp += 3; this._buildGrid(); this._flowTimer = 0; this._autoTimer = 0;
      this._effect('debris', target.x, target.z, 1.8, { debrisType: target.type });
      this._event('destroy', { x: target.x, z: target.z, id: target.id, objectType: target.type });
      if (target.unlockLootId) this._event('objective', { id: target.id, name: target.name || '清理探索通道', status: 'complete', rewardKey: `${this.zoneId}:${target.id}`, unlockedLootId: target.unlockLootId });
      this._checkMissions();
    return true;

  }
  heal() {
    const s = this.state;
    if (s.phase !== 'playing' || s.resources < 5 || s.hp >= s.maxHp) return false;
    s.resources -= 5; const amount = Math.min(this.stats.heal, s.maxHp - s.hp); s.hp += amount;
    this._event('heal', { ...s.player, amount }); this._effect('heal', s.player.x, s.player.z, 0.9); return true;
  }
  dash(x = -Math.sin(this.state.player.angle), z = -Math.cos(this.state.player.angle)) {
    const s = this.state, length = Math.hypot(x, z);
    if (s.phase !== 'playing' || s.dashCooldown > 0 || s.stamina < this.stats.dashCost || !Number.isFinite(length) || length < 0.01) return false;
    this._dashDirection = { x: x / length, z: z / length };
    s.player.angle = Math.atan2(x, z); s.stamina -= this.stats.dashCost;
    s.dashTime = 0.22; s.dashCooldown = this.stats.dashInterval;
    if (this.stats.dashCritBonus > 0) s.dashCritUntil = s.time + this.stats.dashCritWindow;
    this._event('dash', { ...s.player }); return true;
  }
  placeTrap() {
    const s = this.state;
    if (s.phase !== 'playing' || s.resources < this.stats.trapCost || s.trapCooldown > 0 || s.traps.length >= 3) return false;
    // Place at the player's current, collision-safe ground position.
    s.resources -= this.stats.trapCost; s.trapCooldown = this.stats.trapInterval;
    const trap = { id: ++this._id, x: s.player.x, z: s.player.z, ttl: 35, armedAt: s.time + 0.6 };
    s.traps.push(trap); this._event('trapPlaced', { ...trap }); return true;
  }
  _updateTraps(dt) {
    const s = this.state;
    s.traps = s.traps.filter(trap => {
      trap.ttl -= dt;
      if (trap.ttl <= 0) return false;
      if (s.time < trap.armedAt || !s.enemies.some(e => e.hp > 0 && distance(e, trap) < 2.4 && this._lineFree(e, trap, 0.1))) return true;
      for (const enemy of s.enemies) if (enemy.hp > 0 && distance(enemy, trap) < 5 && this._lineFree(trap, enemy, 0.1)) {
        enemy.slow = Math.max(enemy.slow||0,controlDuration(enemy,this.stats.trapSlow)); this._hitEnemy(enemy, (24 + this.stats.smashDamage * 0.4) * this.stats.trapMultiplier, 'trap');
      }
      this._event('trapTriggered', { x: trap.x, z: trap.z }); return false;
    });
  }
  _checkMissions() {
    const s = this.state;
    if (!s.missions.explore && s.explored >= 3) {
      s.missions.explore = true; s.resources += 6; s.xp += 18;
      s.hp = Math.min(s.maxHp, s.hp + 20);
      this._event('mission', { id: 'explore', name: '探索 3 处不同补给点', reward: '6 材料 · 18 经验 · 恢复 20 生命' });
    }
    if (!s.missions.salvage && s.destroyed >= 2) {
      s.missions.salvage = true; s.resources += 4; s.xp += 12;
      this._event('mission', { id: 'salvage', name: '拆除 2 处障碍', reward: '4 材料 · 12 经验' });
    }
  }
  _levelUp() {
    const s = this.state; s.xp -= s.xpNext; s.level++;
    s.xpNext = Math.round(s.xpNext * 1.35 + 8);
    const pool = UPGRADES.filter(u => (this.ranks[u.id] || 0) < 6);
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(this._random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    s.upgrades = pool.slice(0, 3).map(u => ({ ...u, title: u.name, rank: (this.ranks[u.id] || 0) + 1 }));
    if (!s.upgrades.length) { s.hp = Math.min(s.maxHp, s.hp + 25); return; }
    this._upgradeTimer = 0; this._phase('upgrade'); this._event('levelup', { level: s.level });
  }
  chooseUpgrade(id) {
    const s = this.state;
    if (s.phase !== 'upgrade' || !s.upgrades.some(u => u.id === id)) return false;
    const stats = this.stats; this.ranks[id] = (this.ranks[id] || 0) + 1;
    if (id === 'power') { stats.damage *= 1.3; stats.smashDamage *= 1.25; }
    if (id === 'tempo') { stats.attackInterval /= 1.18; stats.rangeInterval /= 1.18; }
    if (id === 'throw') { stats.rangeDamage *= 1.35; stats.range += 3; }
    if (id === 'vitality') { s.maxHp += 25; s.hp = Math.min(s.maxHp, s.hp + 35); }
    if (id === 'stride') { stats.moveSpeed *= 1.1; stats.staminaRegen *= 1.2; }
    if (id === 'magnet') { stats.magnet += 2; stats.lootBonus += 2; }
    if (id === 'sustain') { stats.regen += 0.5; stats.heal += 15; }
    if (id === 'sweep') { stats.meleeRange += 0.7; stats.cleave++; }
    if (id === 'engineer') { stats.trapMultiplier *= 1.4; stats.trapSlow += 1; stats.trapInterval *= 0.85; }
    if (id === 'evasion') { stats.dashInterval *= 0.8; stats.dashCost *= 0.85; }
    s.upgrades = []; this._event('upgrade', { id, rank: this.ranks[id] }); this._phase('playing'); return true;
  }

  _autoDirection() {
    const s = this.state, p = s.player;
    const fieldTarget = this.fieldSystems?.autoTarget();
    const avoidHazard = this.fieldSystems?.avoidHazard();
    const warned = s.field?.warnings.find(w=>distance(p,w)<w.radius+1);
    if (warned) {
      const a = Math.atan2(p.x-warned.x,p.z-warned.z) || p.angle + Math.PI;
      for(let i=0;i<8;i++){const angle=a+i*Math.PI/4,target={x:p.x+Math.sin(angle)*6,z:p.z+Math.cos(angle)*6};if(this._lineFree(p,target,.85)&&distance(target,warned)>warned.radius+1)return{x:target.x-p.x,z:target.z-p.z};}
    }
    if(avoidHazard&&!s.field?.retreating)return avoidHazard;
    if (fieldTarget && (s.field?.retreating || this.stats.focus || s.field?.expeditionMode==='containment')) {
      if(this.stats.focus==='combat'&&!s.field?.retreating&&fieldTarget.hp>0&&distance(p,fieldTarget)<this.stats.meleeRange*.7)return{x:0,z:0};
      if(this._autoTimer<=0||!this._autoPath.length){this._autoPath=this._findPath(p,fieldTarget);this._autoTimer=.6;}
      while(this._autoPath.length&&distance(p,this._autoPath[0])<1.2)this._autoPath.shift();
      const next=this._autoPath[0];return next?{x:next.x-p.x,z:next.z-p.z}:{x:0,z:0};
    }
    const danger = s.enemies.filter(e => e.hp > 0 && distance(e, p) < 9);
    if (danger.length) {
      // Kite toward open ground, preferring routes that keep every nearby enemy away.
      let best = null, score = -Infinity;
      for (let i = 0; i < 16; i++) {
        const a = i * Math.PI / 8, x = Math.sin(a), z = Math.cos(a);
        const target = { x: p.x + x * 4, z: p.z + z * 4 };
        if (!this._lineFree(p, target, 0.85)) continue;
        const nearest = Math.min(...danger.map(e => distance(e, target)));
        const edge = Math.min(LIMIT - Math.abs(target.x), LIMIT - Math.abs(target.z));
        const value = nearest + Math.min(8, edge) * 0.15;
        if (value > score) { score = value; best = { x, z }; }
      }
      if (best) return best;
    }
    if (this._autoTimer <= 0 || !this._autoPath.length) {
      this._autoTimer = 1.3;
      let target = this.lootSites.filter(l => l.availableAt <= s.time)
        .sort((a, b) => distance(a, p) - distance(b, p))[0];
      const drop = s.drops.filter(d => d.type === 'xp').sort((a, b) => distance(a, p) - distance(b, p))[0];
      if (drop && (!target || distance(drop, p) < distance(target, p) * 0.8)) target = drop;
      if (!target) target = { x: Math.sin(s.time * 0.025) * 35, z: Math.cos(s.time * 0.025) * 35 };
      this._autoPath = this._findPath(p, target);
    }
    while (this._autoPath.length && distance(p, this._autoPath[0]) < 1.3) this._autoPath.shift();
    const next = this._autoPath[0];
    return next ? { x: next.x - p.x, z: next.z - p.z } : { x: 0, z: 0 };
  }

  _rectangles() {
    return [...this.obstacles, ...this.destructibles.filter(d => !d.destroyed && d.collidable !== false && (d.w || d.d || d.radius))
      .map(d => ({ id:d.id,destructibleId:d.id,x: d.x, z: d.z, w: d.w ?? (d.radius ?? 1) * 2, d: d.d ?? (d.radius ?? 1) * 2 }))];
  }
  _free(x, z, radius) {
    if (x - radius < -this.bounds || x + radius > this.bounds || z - radius < -this.bounds || z + radius > this.bounds) return false;
    for (const o of this._collisionRects || []) {
      const nearestX = clamp(x, o.x - o.w / 2, o.x + o.w / 2);
      const nearestZ = clamp(z, o.z - o.d / 2, o.z + o.d / 2);
      if ((x - nearestX) ** 2 + (z - nearestZ) ** 2 < radius ** 2) return false;
    }
    return true;
  }
  _move(entity, dx, dz, radius) {
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.45));
    for (let i = 0; i < steps; i++) {
      const nx = clamp(entity.x + dx / steps, -LIMIT + radius, LIMIT - radius);
      const nz = clamp(entity.z + dz / steps, -LIMIT + radius, LIMIT - radius);
      if (this._free(nx, nz, radius)) { entity.x = nx; entity.z = nz; }
      else {
        if (this._free(nx, entity.z, radius)) entity.x = nx;
        if (this._free(entity.x, nz, radius)) entity.z = nz;
      }
    }
  }
  _lineFree(a, b, radius, ignoredId = null) {
    if (Math.abs(a.x) + radius > this.bounds || Math.abs(a.z) + radius > this.bounds
      || Math.abs(b.x) + radius > this.bounds || Math.abs(b.z) + radius > this.bounds) return false;
    // Slab intersection is continuous: even thin fences block projectiles and paths.
    for (const rect of this._collisionRects) {
      if(ignoredId!==null&&(rect.id===ignoredId||rect.destructibleId===ignoredId))continue;
      let near = 0, far = 1;
      for (const [axis, size] of [['x', 'w'], ['z', 'd']]) {
        const lo = rect[axis] - rect[size] / 2 - radius;
        const hi = rect[axis] + rect[size] / 2 + radius;
        const delta = b[axis] - a[axis];
        if (Math.abs(delta) < 0.00001) {
          if (a[axis] < lo || a[axis] > hi) { near = 2; break; }
        } else {
          let t0 = (lo - a[axis]) / delta, t1 = (hi - a[axis]) / delta;
          if (t0 > t1) [t0, t1] = [t1, t0];
          near = Math.max(near, t0); far = Math.min(far, t1);
          if (near > far) break;
        }
      }
      if (near <= far) return false;
    }
    return true;
  }
  _buildGrid() {
    this._collisionRects = this._rectangles().filter(o => Number.isFinite(o.x) && Number.isFinite(o.z) && o.w > 0 && o.d > 0);
    this._grid = new Uint8Array(GRID * GRID);
    for (let i = 0; i < this._grid.length; i++) { const p = this._cellPosition(i); this._grid[i] = this._free(p.x, p.z, 1.1) ? 1 : 0; }
    this._navNeighbors = null;
    const neighbors = Array.from(this._grid, (_, i) => this._grid[i] ? this._neighbors(i) : []);
    this._navNeighbors = neighbors;
  }
  _cellPosition(i) { return { x: -94 + (i % GRID) * CELL, z: -94 + Math.floor(i / GRID) * CELL }; }
  _nearestCell(x, z) {
    const cx = clamp(Math.round((x + 94) / CELL), 0, GRID - 1), cz = clamp(Math.round((z + 94) / CELL), 0, GRID - 1);
    const direct = cz * GRID + cx; if (this._grid[direct]) return direct;
    let best = -1, bestDistance = Infinity;
    for (let i = 0; i < this._grid.length; i++) if (this._grid[i]) {
      const p = this._cellPosition(i), d = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (d < bestDistance) { best = i; bestDistance = d; }
    }
    return best;
  }
  _neighbors(i) {
    if (this._navNeighbors) return this._navNeighbors[i];
    const x = i % GRID, z = Math.floor(i / GRID), result = [];
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dz) continue;
      const nx = x + dx, nz = z + dz;
      if (nx < 0 || nx >= GRID || nz < 0 || nz >= GRID) continue;
      const next = nz * GRID + nx;
      if (this._grid[next] && (!dx || !dz || (this._grid[z * GRID + nx] && this._grid[nz * GRID + x]))
        && this._lineFree(this._cellPosition(i), this._cellPosition(next), 1.05)) result.push(next);
    }
    return result;
  }
  _makeFlow(target) {
    const goal = this._nearestCell(target.x, target.z), result = new Int16Array(GRID * GRID); result.fill(-1);
    if (goal < 0) return result;
    const queue = [goal]; result[goal] = 0;
    for (let q = 0; q < queue.length; q++) for (const next of this._neighbors(queue[q])) {
      if (result[next] >= 0) continue;
      result[next] = result[queue[q]] + 1; queue.push(next);
    }
    return result;
  }
  _flowDirection(position, flow) {
    const cell = this._nearestCell(position.x, position.z);
    if (cell < 0 || !flow || flow[cell] <= 0) return null;
    let best = cell;
    for (const next of this._neighbors(cell)) if (flow[next] >= 0 && flow[next] < flow[best]) best = next;
    const p = this._cellPosition(best); return { x: p.x - position.x, z: p.z - position.z };
  }
  _findPath(start, target) {
    if (this._lineFree(start, target, 0.9)) return [{ x: target.x, z: target.z }];
    const flow = this._makeFlow(target);
    let cell = this._nearestCell(start.x, start.z), path = [];
    if (cell < 0 || flow[cell] < 0) return path;
    for (let n = 0; n < GRID * 2 && flow[cell] > 0; n++) {
      let best = cell;
      for (const next of this._neighbors(cell)) if (flow[next] >= 0 && flow[next] < flow[best]) best = next;
      if (best === cell) break;
      cell = best; path.push(this._cellPosition(cell));
    }
    if (path.length && this._lineFree(path[path.length - 1], target, 0.9)) path.push({ x: target.x, z: target.z });
    return path;
  }
}
