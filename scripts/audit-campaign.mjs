import {prepareCostAtDepot} from './audit-depot.mjs';
import {syncWorldResources} from '../src/rpg-carry.js';
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
import { MudGame } from '../src/mud-engine.js';
import { ROOMS, ITEMS } from '../src/mud-data.js';
import { GameSimulation } from '../src/simulation.js';
import { createExpansionMap } from '../src/expansion-maps.js';
import { createWorldData } from '../src/world-data.js';
import { gearStats } from '../src/rpg-loot.js';
import { applyDungeonLoadout, dungeonRunFor } from '../src/rpg-dungeon-loadout.js';
import { dungeonOutcome } from '../src/rpg-dungeon-rules.js';

const START = 1_000_000, LIMIT = 4 * 3600;
const campus = createWorldData(JSON.parse(fs.readFileSync(new URL('../public/assets/campus-meta.json', import.meta.url), 'utf8')));
export class Campaign {
  constructor(seed, build) {
    this.game = new MudGame({ now: START, seed }); this.seed = seed; this.build = build;
    this.elapsed = 0; this.zone = 'campus'; this.fields = {}; this.definitions = {}; this.milestones = []; this.dungeons = []; this.roundTrips = 0; this.operations = 0; this.samples = {};
  }
  tick(seconds, options) {
    this.game.advance(seconds, options); this.elapsed += seconds;
    if (this.elapsed > LIMIT) throw new Error('four-hour simulation budget exceeded');
    for (const [label, seconds] of [['10min', 600], ['1h', 3600]]) if (this.elapsed >= seconds && !this.samples[label]) this.samples[label] = this.summary();
  }
  summary() { const s = this.game.state; return { seconds: Math.round(this.elapsed), level: s.level, credits: s.credits, inventory: { ...s.inventory }, hp: s.hp, facilities: { ...s.facilities }, claimed: [...s.story.claimed], deaths: s.total.deaths }; }
  context() { return { zone: this.zone, field: this.fields[this.zone]?.state.field, snapshots: Object.fromEntries(Object.entries(this.fields).map(([zone, sim]) => [zone, { state: { field: sim.state.field } }])) }; }
  go(target) {
    if (this.zone !== 'campus') { this.game.stop(); this.zone = 'campus'; }
    const from = this.game.state.roomId, queue = [[from]], seen = new Set([from]);
    while (queue.length) {
      const path = queue.shift(), here = path.at(-1);
      if (here === target) { for (const id of path.slice(1)) this.must(this.game.move(id)); return; }
      for (const next of ROOMS.find(r => r.id === here).exits) if (!seen.has(next)) { seen.add(next); queue.push([...path, next]); }
    }
    throw new Error('no room route to ' + target);
  }
  must(result) { if (!result?.ok) throw new Error(result?.message || result?.reason || 'action failed'); return result; }
  fund(cost,{keep={}}={}) {
    this.equipBest();prepareCostAtDepot(this,{...cost,...keep});
    const enough = () => Object.entries(cost || {}).every(([id, n]) => (id === 'credits' ? this.game.state.credits : this.game.state.inventory[id] || 0) >= n);
    if (enough()) return;
    this.go('lab'); this.must(this.game.startActivity('scavenge'));
    while (!enough()){this.tick(12);if(!enough()&&this.game.getCarryStatus().free<.5){this.game.stop();prepareCostAtDepot(this,{...cost,...keep});if(!enough()){this.go('lab');this.must(this.game.startActivity('scavenge'));}}}
    this.game.stop();
  }
  recover() {
    this.go('clinic'); this.must(this.game.startActivity('recover'));
    while (this.game.state.hp < this.game.state.maxHp || this.game.state.risk.injuryUntil > this.game._time) this.tick(6);
    this.game.stop();
  }
  equipBest() {
    const s = this.game.state;
    for (const [slot, value] of [['weapon', 'attack'], ['armor', 'defense']]) {
      const current = s.gearBag.find(g => g.uid === s.equippedGear[slot]);
      const baseline = current ? gearStats(current, ITEMS)[value] || 0 : ITEMS[s.equipment[slot]]?.[value] || 0;
      const best = s.gearBag.filter(g => ITEMS[g.baseId].slot === slot).sort((a, b) => (gearStats(b, ITEMS)[value] || 0) - (gearStats(a, ITEMS)[value] || 0))[0];
      if (best && (gearStats(best, ITEMS)[value] || 0) > baseline) this.must(this.game.equipGear(best.uid));
    }
  }
  repair() {
    const uids = Object.values(this.game.state.equippedGear).filter(Boolean);
    if (!uids.some(uid => this.game.state.gearBag.find(g => g.uid === uid).durability < 95)) return;
    this.go('workshop');
    for (const uid of uids) {
      const quote = this.game.getGearActionQuote('repair', uid);
      if (quote.cost && this.game.state.gearBag.find(g => g.uid === uid).durability < 100) { this.fund(quote.cost); this.go('workshop'); this.must(this.game.repairGear(uid)); }
    }
  }
  field(step, goal) {
    const entering = this.zone !== step.zone;
    if (entering) { this.recover(); this.equipBest(); this.repair(); this.go(step.zone === 'reactor' ? 'tower' : 'gate'); }
    this.must(this.game.configureExpedition({ zone: step.zone, mode: step.mode || this.game.state.expedition.mode }));
    this.zone = step.zone; this.must(this.game.startActivity('patrol'));
    let sim = this.fields[this.zone];
    if (!sim) { this.definitions[this.zone] ||= createExpansionMap(this.zone).data; sim = new GameSimulation({ ...this.definitions[this.zone], zoneId: this.zone, mode: 'field', bounds: 42, seed: this.seed }); sim.state.wave = this.zone === 'reactor' ? 5 : 1; sim.start(); sim._waveAt = Infinity; sim._spawn = 3; sim.consumeEvents(); this.fields[this.zone] = sim; }
    else if (entering) sim.resumeSafely();
    sim.state.auto = true;
    if (step.point && !sim.setDestination(step.point)) throw new Error('unreachable objective: ' + step.key);
    const complete = () => this.game.getObjectives().find(o => o.id === goal).complete || step.kind === 'terminal' && sim.state.field.objectives[step.target];
    for (let t = 0; t < 600 && !complete(); t += .1) {
      this.tick(.1, { externalCombat: true }); sim.applyCombatStats(this.game.getCombatStats()); sim.setFieldPolicy(this.game.state.expedition);
      sim.state.maxHp = this.game.state.maxHp; sim.state.hp = this.game.state.hp; sim.state.resources = this.game.state.inventory.scrap || 0;
      sim.update(.1); sim.state.resources=syncWorldResources(this.game,sim.state.resources);
      const health = this.game.applyWorldHealth(sim.state.hp); let retreat = false;
      if (this.game.state.hp < this.game.state.maxHp * .45 && this.game.state.inventory.medkit) this.game.use('medkit');
      for (const event of sim.consumeEvents()) {
        const eventId = event.sessionId + ':' + event.sequence;
        if (event.type === 'kill') this.game.rewardWorldKill({ zone: this.zone, type: event.enemyType, eventId, elite: event.elite, boss: event.boss });
        if (event.type === 'objective') this.game.recordObjective({ ...event, zone: this.zone, eventId });
        if (event.type === 'retreat' && event.reason === 'arrived') retreat = true;
      }
      if (health.revived || retreat || sim.state.phase === 'dead') { this.zone = 'campus'; break; }
    }
    this.equipBest();
  }
  dungeon() {
    this.recover(); this.repair();
    if (!this.game.state.inventory.access) { this.fund(this.game.getCraftQuote('access').cost); this.go('workshop'); this.must(this.game.craft('access')); }
    while (this.game.state.cooldowns.dungeon > 0) this.tick(Math.min(6, this.game.state.cooldowns.dungeon));
    this.go('stadium'); const entry = this.must(this.game.prepareDungeon());
    const sim = new GameSimulation({ ...campus, seed: this.seed + this.dungeons.length });
    applyDungeonLoadout(sim, dungeonRunFor(this.game, entry.token)); sim.start(); sim.toggleAuto();
    for (let t = 0; t < 480 && ['playing', 'upgrade'].includes(sim.state.phase); t += .1) { this.tick(.1); sim.update(.1); sim.consumeEvents(); }
    this.must(this.game.resolveDungeon(dungeonOutcome(sim.state, entry.token))); this.dungeons.push(this.game.getDungeonReport()); this.equipBest();
  }
  roundTrip() {
    const world = Object.fromEntries(Object.entries(this.fields).map(([zone, sim]) => [zone, JSON.parse(JSON.stringify(sim.exportSnapshot()))]));
    const s = { ...this.game.exportSave(START + this.elapsed * 1000), fieldSnapshots: world }, g = new MudGame({ save: s, now: START + this.elapsed * 1000 });
    for (const [zone, snapshot] of Object.entries(world)) {
      const restored = new GameSimulation({ ...this.definitions[zone], zoneId: zone, mode: 'field', bounds: 42, seed: this.seed });
      if (!restored.restoreSnapshot(snapshot) || JSON.stringify(restored.state.field.objectives) !== JSON.stringify(snapshot.state.field.objectives) || restored._rng !== snapshot.rng) throw new Error('map progress changed during save round trip');
      this.fields[zone] = restored;
    }
    if (JSON.stringify(g.state.story.claimed) !== JSON.stringify(s.story.claimed) || g.state.credits !== s.credits || g.state.rng !== s.rng) throw new Error('save round trip changed progression');
    this.game = g; this.roundTrips++;
  }
  run() {
    let blocker = null, lastGoal = null, attempts = {};
    try {
      for (; this.operations < 300; this.operations++) {
        const current = this.game.getObjectives().find(o => o.unlocked && !o.claimed); if (!current) break;
        lastGoal = current.id;
        if (current.canClaim) { this.must(this.game.claimObjective(current.id)); this.milestones.push({ id: current.id, name: current.name, seconds: Math.round(this.elapsed) }); this.roundTrip(); continue; }
        if (!this.game.state.specialization && this.game.getUnlocks().services.specialization) this.must(this.game.chooseSpecialization(this.build));
        const plan = this.game.getObjectivePlan(current.id, this.context());
        const step = plan.steps.find(s => !['panel', 'claim'].includes(s.kind)); if (!step) throw new Error('no executable objective step');
        if (++attempts[current.id] > 30) throw new Error('no completion after 30 objective actions');
        this.fund(step.cost);
        if (step.kind === 'activity') { this.go(step.roomId); this.must(this.game.startActivity(step.target)); this.tick(12); }
        else if (step.kind === 'train') { this.go(step.roomId); this.must(this.game.train(step.target)); this.tick(8); }
        else if (step.kind === 'facility') { this.go('workshop'); this.must(this.game.upgradeFacility(step.target)); }
        else if (step.kind === 'craft') { this.go('workshop'); this.must(this.game.craft(step.target)); if (ITEMS[step.target]?.slot) this.must(this.game.equip(step.target)); }
        else if (['terminal', 'boss', 'zone'].includes(step.kind)) this.field(step, current.id);
        else if (step.kind === 'dungeon') this.dungeon();
      }
      if (!this.game.getUnlocks().worldRepair.completed) throw new Error('campaign did not reach campus repair');
    } catch (error) { blocker = error.message; }
    return { seed: this.seed, build: this.build, completed: this.game.getUnlocks().worldRepair.completed, blocker, lastGoal, operations: this.operations, milestones: this.milestones, dungeons: this.dungeons, roundTrips: this.roundTrips, samples: this.samples, final: this.summary() };
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
const seedArg = process.argv.find(a => a.startsWith('--seed=')), buildArg = process.argv.find(a => a.startsWith('--build='));
const seeds = seedArg ? [Number(seedArg.split('=')[1])] : [31, 41, 51], builds = buildArg ? [buildArg.split('=')[1]] : ['survival', 'engineering', 'combat'];
const runs = [];
for (const build of builds) for (const seed of seeds) { const result = new Campaign(seed, build).run(); runs.push(result); console.log(JSON.stringify({ seed, build, completed: result.completed, minutes: Math.round(result.final.seconds / 60), claimed: result.milestones.length, lastGoal: result.lastGoal, blocker: result.blocker })); }
fs.mkdirSync('output/campaign', { recursive: true }); fs.writeFileSync('output/campaign/current.json', JSON.stringify(runs, null, 2));
if (process.argv.includes('--write-report')) {
  const rows = runs.map(r => `| ${r.build} / ${r.seed} | ${r.completed ? '完成' : '未完成'} | ${(r.final.seconds / 60).toFixed(1)} | ${r.milestones.length}/12 | ${r.dungeons.filter(d => d.outcome === 'won').length}/${r.dungeons.length} | ${r.final.deaths} | ${r.blocker || '无'} |`);
  const phaseRows = runs.map(r => { const phase = key => { const sample=r.samples[key]; if(!sample)return '未到该窗口'; const next=r.milestones.find(m=>!sample.claimed.includes(m.id)); return '已领 '+sample.claimed.length+' 个目标 / '+(next?.name||'主线完成'); }; return `| ${r.build} / ${r.seed} | ${phase('10min')} | ${phase('1h')} |`; });
  fs.writeFileSync('docs/campaign-current.md', `# 新角色主线规则实测

运行 npm run audit:campaign -- --write-report。角色从正式新档创建；没有注入等级、装备、资金、击杀、设施、首领或通关。使用正式行动、房间移动、物资消耗、地图战斗、机关、首领与校园副本。每个目标领取后保存并立即重载角色及正式地图快照，验证机关、进度和随机数。存档往返不替脚本清空敌人、传回安全点或回复生命。

| 专精 / 种子 | 结果 | 规则分钟 | 目标 | 副本胜/尝试 | 重伤 | 阻断 |
|---|---|---:|---:|---:|---:|---|
${rows.join('\n')}

## 首次越过十分钟与一小时的状态\n\n| 专精 / 种子 | 十分钟窗口 | 一小时窗口 |\n|---|---|---|\n${phaseRows.join('\n')}\n\n策略会搜集缺少的材料、选择指定首个专精、装备当前攻击/防御更高的掉落、维修、回医院，并按任务引导直接前往机关和首领。它是规则可达性测试，不能代表无攻略真人。主城只计算逻辑房间切换，没有计入3D步行、阅读和人工决策时间；危险区与副本使用真实位置、碰撞、伤害、寻路和敌人。规则时间不等于真人通关时间，更不证明七天内容或留存。十分钟/一小时首次越过窗口的状态保存在output/campaign/current.json，不为凑满窗口伪造未实际发生的行动。
`);
}
if (runs.some(r => !r.completed)) process.exitCode = 1;

}
