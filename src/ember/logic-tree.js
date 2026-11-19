// 余烬校园 · 游戏逻辑树 v1 核心引擎（事件总线 + A1-A6 行动状态机 + M5 金样模拟与平衡表）
// 遵循总纲：L1 的每个动作 → A 行动系统 → W8 噪音 → C 僵尸反应 → P4 伤病 → L2 返程 → B 基地 / L5 世界

export class GameEventBus {
  constructor() {
    this._listeners = new Map();
    this.history = [];
    this.maxHistory = 120;
  }

  on(type, fn) {
    if (!this._listeners.has(type)) this._listeners.set(type, new Set());
    this._listeners.get(type).add(fn);
    return () => this._listeners.get(type)?.delete(fn);
  }

  emit(type, payload = {}) {
    const evt = { type, at: Date.now(), ...payload };
    this.history.push(evt);
    if (this.history.length > this.maxHistory) this.history.shift();
    const set = this._listeners.get(type);
    if (set) {
      for (const fn of set) {
        try { fn(evt); } catch {}
      }
    }
    return evt;
  }

  count(type) {
    return this.history.filter(e => e.type === type).length;
  }

  clear() {
    this.history.length = 0;
  }
}

// A1/A6 统一动作注册表（所有动作均有真实时长、声半径、体力消耗、可中断与进度保留规则）
export const ACTIVITY_DEFS = {
  search: {
    id: 'search',
    label: '搜刮容器',
    noiseLabel: '翻找声',
    duration: 8.5,
    noiseRadius: 8.5,
    noiseInterval: 2.4,
    interruptible: true,
    canResume: true,
    activityLevel: 'light',
    staminaPerSec: 0.6,
  },
  unlock: {
    id: 'unlock',
    label: '撬锁',
    noiseLabel: '撬锁声',
    duration: 10.0,
    noiseRadius: 12.0,
    noiseInterval: 2.2,
    interruptible: true,
    canResume: true,
    activityLevel: 'medium',
    staminaPerSec: 1.4,
  },
  bandage: {
    id: 'bandage',
    label: '包扎止血',
    noiseLabel: '包扎声',
    duration: 6.0,
    noiseRadius: 3.5,
    noiseInterval: 3.0,
    interruptible: true,
    canResume: true,
    activityLevel: 'light',
    staminaPerSec: 0.4,
  },
  craft: {
    id: 'craft',
    label: '手工制作',
    noiseLabel: '制作声',
    duration: 10.0,
    noiseRadius: 10.0,
    noiseInterval: 2.8,
    interruptible: true,
    canResume: true,
    activityLevel: 'medium',
    staminaPerSec: 1.1,
  },
  barricade: {
    id: 'barricade',
    label: '钉装防暴木板',
    noiseLabel: '敲击声',
    duration: 12.0,
    noiseRadius: 20.0,
    noiseInterval: 2.5,
    interruptible: true,
    canResume: true,
    activityLevel: 'heavy',
    staminaPerSec: 2.0,
  },
  sleep: {
    id: 'sleep',
    label: '安全屋休整睡眠',
    noiseLabel: '呼吸声',
    duration: 15.0,
    noiseRadius: 1.5,
    noiseInterval: 6.0,
    interruptible: true,
    canResume: true,
    activityLevel: 'rest',
    staminaPerSec: -4.5,
    clockMinutesPerSec: 12.0,
  },
};

// 统计已实际完成搜刮的物资容器数量（排除地面掉落与后勤寄存仓，不按背包拾取计数）
export function countSearchedContainers(containers = []) {
  return (containers || []).filter(
    c => c && !c.ground && c.id !== 'rpg-depot' && c.coreId !== 'campus-depot' && c.type !== 'depot' && c.searched === true
  ).length;
}

// A2/A3 行动状态机：Idle → Queued → Running → Interrupted(Resuming) → Finished / Cancelled
export class ActivityRunner {
  constructor(bus = new GameEventBus()) {
    this.bus = bus;
    this.current = null;
    this.backlog = new Map(); // targetKey -> savedFrac (0..0.95)
    this.stats = { started: 0, completed: 0, interrupted: 0, cancelled: 0 };
  }

  start(kind, targetKey, overrides = {}) {
    const def = ACTIVITY_DEFS[kind];
    if (!def) throw new Error(`Unknown activity kind: ${kind}`);
    const backlogSaved = def.canResume ? (this.backlog.get(targetKey) || 0) : 0;
    const saved = def.canResume ? Math.max(backlogSaved, Math.min(0.95, overrides.initialProgress || 0)) : 0;
    const duration = Math.max(1, overrides.duration ?? def.duration);
    this.current = {
      kind,
      targetKey,
      label: overrides.label || def.label,
      noiseLabel: overrides.noiseLabel || def.noiseLabel || (def.label + '声响'),
      state: 'Running',
      duration,
      elapsed: duration * saved,
      noiseRadius: overrides.noiseRadius ?? def.noiseRadius,
      noiseInterval: overrides.noiseInterval ?? def.noiseInterval,
      lastNoiseAt: duration * saved,
      interruptible: overrides.interruptible ?? def.interruptible,
      canResume: overrides.canResume ?? def.canResume,
      staminaPerSec: overrides.staminaPerSec ?? def.staminaPerSec,
      clockMinutesPerSec: overrides.clockMinutesPerSec ?? def.clockMinutesPerSec ?? 0,
      onComplete: overrides.onComplete || null,
      onCancel: overrides.onCancel || null,
    };
    this.stats.started += 1;
    this.bus.emit('ProgressEvent', { kind, targetKey, state: 'Running', progress: saved });
    return this.current;
  }

  tick(dt, context = {}) {
    const act = this.current;
    if (!act || act.state !== 'Running') return { status: 'idle' };

    // A3 威胁打断检查（例如丧尸逼近至 3.2m 内或玩家刚受击）
    if (act.interruptible && context.threat) {
      return this.interrupt(context.threat);
    }

    act.elapsed += dt;

    // 消耗或恢复体力
    if (context.player && Number.isFinite(act.staminaPerSec)) {
      context.player.stamina = Math.max(0, Math.min(100, (context.player.stamina ?? 100) - act.staminaPerSec * dt));
    }

    // 推进游戏时钟（如安全屋睡眠，遇袭中断后仅保留已推进时间）
    if (act.clockMinutesPerSec && context.pz) {
      const deltaMin = act.clockMinutesPerSec * dt;
      context.pz.clockMinutes = (context.pz.clockMinutes ?? 1000) + deltaMin;
      while (context.pz.clockMinutes >= 1440) {
        context.pz.clockMinutes -= 1440;
        context.pz.dayNumber = (context.pz.dayNumber || 7) + 1;
      }
      this.bus.emit('TimeEvent', {
        deltaMinutes: deltaMin,
        clockMinutes: context.pz.clockMinutes,
        dayNumber: context.pz.dayNumber,
        source: act.kind,
      });
    }

    // A4 周期性发出 W8 噪音事件
    if (act.elapsed - act.lastNoiseAt >= act.noiseInterval) {
      act.lastNoiseAt = act.elapsed;
      this.bus.emit('NoiseEvent', {
        x: context.player?.x ?? 0,
        z: context.player?.z ?? 0,
        radius: act.noiseRadius,
        label: act.noiseLabel,
        source: act.kind,
      });
    }

    if (act.elapsed >= act.duration) {
      act.state = 'Finished';
      this.backlog.delete(act.targetKey);
      this.current = null;
      this.stats.completed += 1;
      const result = act.onComplete ? act.onComplete() : { ok: true };
      this.bus.emit('ProgressEvent', { kind: act.kind, targetKey: act.targetKey, state: 'Finished', progress: 1 });
      return { status: 'finished', activity: act, result };
    }

    return { status: 'running', progress: Math.min(1, act.elapsed / act.duration) };
  }

  interrupt(reason = '威胁逼近') {
    const act = this.current;
    if (!act) return { status: 'idle' };
    const frac = Math.max(0, Math.min(0.95, act.elapsed / Math.max(1, act.duration)));
    act.state = 'Interrupted';
    if (act.canResume && frac > 0.02) {
      this.backlog.set(act.targetKey, frac);
    }
    this.current = null;
    this.stats.interrupted += 1;
    this.bus.emit('ThreatEvent', { kind: act.kind, targetKey: act.targetKey, reason, savedProgress: frac });
    return { status: 'interrupted', reason, savedProgress: frac, activity: act };
  }

  cancel() {
    const act = this.current;
    if (!act) return { status: 'idle' };
    act.state = 'Cancelled';
    if (act.onCancel) act.onCancel();
    this.current = null;
    this.stats.cancelled += 1;
    return { status: 'cancelled', activity: act };
  }

  getSavedProgress(targetKey) {
    return this.backlog.get(targetKey) || 0;
  }
}

// 确定性伪随机数生成器（Mulberry32），用于 M5 固定种子金样运行
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// M5 金样运行：固定种子模拟 30 分钟生存循环，输出可复现平衡表（TTK / 中断率 / 噪音遭遇占比 / 死因）
export function runGoldenSimulation(seed = 20261119, minutes = 30, difficulty = 'standard') {
  const rng = mulberry32(seed);
  const bus = new GameEventBus();
  const runner = new ActivityRunner(bus);
  const dmgMult = difficulty === 'hardcore' ? 1.45 : 1.0;

  const sim = {
    seed,
    difficulty,
    minutes,
    hp: 100,
    stamina: 100,
    hunger: 75,
    thirst: 75,
    day: 7,
    clockMin: 16 * 60 + 40,
    kills: 0,
    looted: 0,
    encounters: 0,
    noiseEncounters: 0,
    deaths: 0,
    deathCauses: [],
    totalKillSeconds: 0,
  };

  let activeZombies = 0;
  bus.on('NoiseEvent', (e) => {
    if (rng() < Math.min(0.85, e.radius / 32)) {
      activeZombies += 1;
      sim.encounters += 1;
      sim.noiseEncounters += 1;
    }
  });

  const totalTicks = minutes * 60; // 1 tick = 1 simulated second
  let boxIdx = 1;
  for (let sec = 0; sec < totalTicks; sec++) {
    sim.clockMin += 1;
    if (sim.clockMin >= 1440) { sim.clockMin -= 1440; sim.day += 1; }
    sim.hunger = Math.max(0, sim.hunger - 0.004 * (difficulty === 'hardcore' ? 1.35 : 1.0));
    sim.thirst = Math.max(0, sim.thirst - 0.006 * (difficulty === 'hardcore' ? 1.35 : 1.0));

    // Start looting if idle and safe
    if (!runner.current && activeZombies === 0) {
      runner.start('search', 'box-' + boxIdx, {
        onComplete: () => { sim.looted += 1; boxIdx += 1; },
      });
    }

    // Random wandering encounter
    if (activeZombies === 0 && rng() < 0.006) {
      activeZombies = 1 + (rng() < 0.25 ? 1 : 0);
      sim.encounters += activeZombies;
    }

    // Tick activity (interrupts if zombie is present)
    if (runner.current) {
      runner.tick(1, {
        player: sim,
        threat: activeZombies > 0 ? '游荡感染体逼近' : null,
      });
    }

    // Resolve combat if zombies present
    if (activeZombies > 0) {
      // Player swings every 1s (avg 24 dmg, zombie 72 HP -> ~3s TTK)
      sim.totalKillSeconds += 1;
      if (rng() < 0.34) {
        activeZombies -= 1;
        sim.kills += 1;
      }
      // Zombie counter-hit
      if (activeZombies > 0 && rng() < 0.28) {
        const hit = Math.round(9 * dmgMult);
        sim.hp = Math.max(0, sim.hp - hit);
        bus.emit('DamageEvent', { target: 'player', amount: hit, source: 'zombie' });
      }
    }

    if (sim.hp <= 0) {
      sim.deaths += 1;
      sim.deathCauses.push(sim.thirst <= 5 ? '脱水衰竭' : '感染体围攻');
      bus.emit('DeathEvent', { cause: sim.deathCauses[sim.deathCauses.length - 1], worldDay: sim.day });
      if (difficulty === 'hardcore') break;
      sim.hp = 35;
      activeZombies = 0;
    }
  }

  const totalActions = Math.max(1, runner.stats.completed + runner.stats.interrupted);
  return {
    ...sim,
    activityStats: { ...runner.stats },
    interruptRate: Math.round((runner.stats.interrupted / totalActions) * 1000) / 1000,
    noiseEncounterShare: sim.encounters ? Math.round((sim.noiseEncounters / sim.encounters) * 1000) / 1000 : 0,
    avgTtkSeconds: sim.kills ? Math.round((sim.totalKillSeconds / sim.kills) * 100) / 100 : 0,
    eventCounts: {
      noise: bus.count('NoiseEvent'),
      damage: bus.count('DamageEvent'),
      threat: bus.count('ThreatEvent'),
      death: bus.count('DeathEvent'),
    },
  };
}
