import {syncWorldResources,depotItems} from '../src/rpg-carry.js';
import fs from 'node:fs';
import {MudGame} from '../src/mud-engine.js';
import {GameSimulation} from '../src/simulation.js';
import {createExpansionMap} from '../src/expansion-maps.js';
import {EXPEDITION_MODES} from '../src/rpg-systems.js';
import {createWorldData} from '../src/world-data.js';
import {dungeonRunFor,applyDungeonLoadout} from '../src/rpg-dungeon-loadout.js';
import {dungeonOutcome} from '../src/rpg-dungeon-rules.js';

function role(seed,specialization='survival'){
 const g=new MudGame({now:100000,seed});Object.assign(g.state,{level:5,maxHp:124,hp:124,maxEnergy:116,energy:116,xpNext:128,roomId:'gate',credits:150,reputation:20,specialization});
 for(const skill of Object.values(g.state.skills)){skill.level=5;skill.xpNext=200;}
 Object.assign(g.state.inventory,{scrap:35,circuit:8,medkit:6,ration:10,access:2});Object.assign(g.state.facilities,{medical:1,workshop:1,grid:1});
 g.state.story.claimed=g.getObjectives().filter(o=>o.chapter<=2).map(o=>o.id);return g;
}
function capture(g){return {credits:g.state.credits,kills:g.state.total.kills,medkit:(g.state.inventory.medkit||0)+(depotItems(g).medkit||0),ration:(g.state.inventory.ration||0)+(depotItems(g).ration||0),scrap:(g.state.inventory.scrap||0)+(depotItems(g).scrap||0),circuit:(g.state.inventory.circuit||0)+(depotItems(g).circuit||0),gear:g.state.gearBag.length,access:(g.state.inventory.access||0)+(depotItems(g).access||0),core:(g.state.inventory.core||0)+(depotItems(g).core||0),coreShard:(g.state.inventory.coreShard||0)+(depotItems(g).coreShard||0),deaths:g.state.total.deaths||0};}
function diff(g,b){const a=capture(g);return Object.fromEntries(Object.keys(a).map(k=>[k,a[k]-b[k]]));}
function live({seed,manual=false,mode='patrol',seconds=600}){
 const g=role(seed);g.configureExpedition({zone:'outskirts',mode});g.startActivity('patrol');
 const sim=new GameSimulation({...createExpansionMap('outskirts').data,mode:'field',bounds:42,seed});sim.start();sim.state.auto=true;sim._waveAt=Infinity;sim._spawn=3;sim.consumeEvents();
 const before=capture(g);let stopped=null;
 for(let t=0;t<seconds;t+=.1){
  g.advance(.1,{externalCombat:true});sim.applyCombatStats(g.getCombatStats());sim.setFieldPolicy(g.state.expedition);sim.state.maxHp=g.state.maxHp;sim.state.hp=g.state.hp;sim.state.resources=g.state.inventory.scrap||0;
  if(manual){
   const terminal=sim.fieldSystems.rules.terminals.find(o=>!sim.state.field.objectives[o.id]);
   if(terminal&&t%5<.1)sim.setDestination(terminal);
   if(terminal&&Math.hypot(terminal.x-sim.state.player.x,terminal.z-sim.state.player.z)<4.5)sim.interact();
   const warning=sim.state.field.warnings.find(w=>Math.hypot((w.x||0)-sim.state.player.x,(w.z||0)-sim.state.player.z)<5);
   if(warning)sim.dash(sim.state.player.x-warning.x,sim.state.player.z-warning.z);
   if(sim.state.enemies.length>=3&&sim.state.resources>=4)sim.placeTrap();
  }
  sim.update(.1);sim.state.resources=syncWorldResources(g,sim.state.resources);g.applyWorldHealth(sim.state.hp);
  if(g.state.expedition.autoHeal&&g.state.hp<g.state.maxHp*.45&&(g.state.inventory.medkit||0)>0)g.use('medkit');
  let retreated=false;
  for(const event of sim.consumeEvents()){
   const eventId=event.sessionId+':'+event.sequence;
   if(event.type==='kill')g.rewardWorldKill({type:event.enemyType,zone:'outskirts',eventId,elite:event.elite,boss:event.boss});
   if(event.type==='objective')g.recordObjective({...event,zone:'outskirts',eventId});
   if(event.type==='retreat'&&event.reason==='arrived')retreated=true;
  }
  if(sim.state.phase==='dead'||retreated){stopped={at:Math.round(t),reason:retreated?'safe retreat':'rescue'};break;}
 }
 return {kind:manual?'scripted-intervention':'online-auto',seed,mode,windowSeconds:seconds,net:diff(g,before),stopped};
}
function offline(mode,seed=31,seconds=3600,specialization='survival'){const g=role(seed,specialization);g.configureExpedition({zone:'outskirts',mode});g.startActivity('patrol');const before=capture(g),saved=g.exportSave(100000),next=new MudGame({save:saved,now:100000+seconds*1000});return {kind:'offline',mode,seed,specialization,windowSeconds:seconds,net:diff(next,before),fallback:next.state.risk.safeRecovery,finalHp:next.state.hp,report:next.getOfflineReport()};}
function dungeon(first){const g=role(31);g.state.roomId='stadium';g.state.journal.firstDungeon=!first;if(!first)g.state.journal.claimedDungeonWeeks.push('w0');const before=capture(g),p=g.prepareDungeon();if(!p.ok)throw new Error(p.message);const result=g.resolveDungeon({token:p.token,won:true,kills:30,time:300});return {kind:first?'dungeon-first':'dungeon-repeat',windowSeconds:300,net:diff(g,before),first:result.first,weekly:result.weekly};}
function actualDungeon(seed,specialization,equipped=false){
 const g=role(seed,specialization);g.state.roomId='stadium';const first=seed===31&&!equipped;
 if(equipped)for(const [slot,baseId] of [['weapon','shockbaton'],['armor','armor']]){const gear={uid:'gear-audit-'+slot,baseId,quality:'rare',affixes:[],enhance:0,durability:100,maxDurability:100};g.state.gearBag.push(gear);g.equipGear(gear.uid);}
 if(!first){g.state.journal.firstDungeon=true;g.state.journal.claimedDungeonWeeks.push('w0');}
 const before=capture(g),entry=g.prepareDungeon();if(!entry.ok)throw new Error(entry.message);
 const meta=JSON.parse(fs.readFileSync(new URL('../public/assets/campus-meta.json',import.meta.url),'utf8'));
 const sim=new GameSimulation({...createWorldData(meta),seed});applyDungeonLoadout(sim,dungeonRunFor(g,entry.token));sim.start();sim.toggleAuto();
 let wallSeconds=0;
 for(;wallSeconds<480&&['playing','upgrade'].includes(sim.state.phase);wallSeconds+=.1){g.advance(.1);sim.update(.1);sim.consumeEvents();}
 const won=sim.state.phase==='won';g.resolveDungeon(dungeonOutcome(sim.state,entry.token));
 const report=g.getDungeonReport(),beforeRepair=capture(g);
 if(equipped){g.state.roomId='workshop';for(const uid of Object.values(g.state.equippedGear))if(uid){const q=g.getGearActionQuote('repair',uid);if(q.ok)g.repairGear(uid);}}
 const repair={credits:beforeRepair.credits-g.state.credits,scrap:beforeRepair.scrap-(g.state.inventory.scrap||0)};
 return {seed,specialization,equipped,first,won,report,repair,phase:sim.state.phase,wallSeconds:Math.round(wallSeconds),playSeconds:Math.round(sim.state.time),kills:sim.state.kills,net:diff(g,before)};
}
const liveSamples=EXPEDITION_MODES.flatMap(({id:mode})=>[31,41,51].flatMap(seed=>[live({seed,mode}),live({seed,mode,manual:true})]));
const previews=EXPEDITION_MODES.map(m=>{const g=role(31);g.configureExpedition({zone:'outskirts',mode:m.id});return g.getExpeditionPreview();});
const results={fixture:'Lv5, skills5, survival, medical/workshop/grid1, medkit6/ration10, credits150',previews,live:liveSamples.filter(r=>r.mode==='patrol'),liveModes:liveSamples,offline:EXPEDITION_MODES.map(m=>offline(m.id)),dungeon:[dungeon(true),dungeon(false)],dungeonLive:['survival','combat','engineering'].flatMap(build=>[31,41,51].map(seed=>actualDungeon(seed,build))),dungeonGeared:['survival','combat','engineering'].map(build=>actualDungeon(31,build,true)),longOffline:['survival','combat','engineering'].flatMap(build=>EXPEDITION_MODES.flatMap(m=>[31,41,51].map(seed=>offline(m.id,seed,8*3600,build))))};
fs.mkdirSync('output/economy',{recursive:true});fs.writeFileSync('output/economy/current.json',JSON.stringify(results,null,2));
console.log(JSON.stringify({file:'output/economy/current.json',liveSamples:results.liveModes.length,offlineLongSamples:results.longOffline.length,dungeonActualSamples:results.dungeonLive.length,dungeonWins:results.dungeonLive.filter(r=>r.won).length,dungeonGearedSamples:results.dungeonGeared.length},null,2));

if(process.argv.includes('--write-report')){
 const mean=(rows,key)=>rows.reduce((n,r)=>n+r.net[key],0)/rows.length;
 const avg=rows=>Object.fromEntries(Object.keys(rows[0].net).map(k=>[k,mean(rows,k)]));
 const names=Object.fromEntries(EXPEDITION_MODES.map(m=>[m.id,m.name]));
 const builds={survival:'生存',combat:'近战',engineering:'工程'};
 const table=(label,window,net)=>`| ${label} | ${window} | ${net.credits.toFixed(1)} | ${net.kills.toFixed(1)} | ${net.scrap.toFixed(1)} | ${net.medkit.toFixed(1)} | ${net.coreShard.toFixed(1)} | ${net.core.toFixed(1)} |`;
 const short=[table('在线常规，三种子均值','10 分钟',avg(results.live.filter(r=>r.kind==='online-auto'))),table('主动常规，三种子均值','10 分钟',avg(results.live.filter(r=>r.kind==='scripted-intervention'))),...results.offline.map(r=>table('离线 · '+names[r.mode],'60 分钟',r.net)),...results.dungeon.map(r=>table(r.first?'副本首通账目夹具':'副本重复账目夹具','5 分钟',r.net))];
 const modeRows=EXPEDITION_MODES.flatMap(({id})=>['online-auto','scripted-intervention'].map(kind=>{const rows=results.liveModes.filter(r=>r.mode===id&&r.kind===kind);return `| ${names[id]} · ${kind==='online-auto'?'自动':'脚本操作'} | ${mean(rows,'credits').toFixed(1)} | ${mean(rows,'kills').toFixed(1)} | ${mean(rows,'medkit').toFixed(1)} | ${mean(rows,'coreShard').toFixed(1)} | ${rows.filter(r=>r.stopped).length}/3 |`;}));
 const longRows=Object.entries(builds).flatMap(([build,name])=>EXPEDITION_MODES.map(m=>{const rows=results.longOffline.filter(r=>r.specialization===build&&r.mode===m.id);return `| ${name} · ${m.name} | ${mean(rows,'credits').toFixed(1)} | ${mean(rows,'kills').toFixed(1)} | ${mean(rows,'coreShard').toFixed(1)} | ${(rows.reduce((n,r)=>n+r.report.actions.recovery,0)/rows.length).toFixed(1)} | ${rows.reduce((n,r)=>n+r.net.deaths,0)} |`;}));
 const dungeonRows=results.dungeonLive.map(r=>`| ${builds[r.specialization]} / ${r.seed} | ${r.first?'首通':'同周重复'} | ${r.won?'通关':'失败'} | ${r.playSeconds} / ${r.wallSeconds} | ${r.kills} | ${r.net.credits} | ${r.net.access} | ${r.net.coreShard} | ${r.net.core} |`);
 const gearedRows=results.dungeonGeared.map(r=>`| ${builds[r.specialization]} | ${r.won?'通关':'失败'} | ${r.wallSeconds} | ${r.report.hp.toFixed(1)}/${r.report.maxHp} | ${r.report.wear} | ${r.report.rescueFee} | ${r.repair.credits} / ${r.repair.scrap} | ${r.net.credits} | ${r.net.scrap} |`);
 const report=`# 当前规则的实际经济样本

运行 \`npm run audit:economy\` 生成 \`output/economy/current.json\`；增加 \`-- --write-report\` 同时更新本文。统一角色：五级、生命124/124、体力116/116、三技能五级，医疗/工坊/电网一级，配给150、急救包6、口粮10，基础警棍，没有实例装备。固定种子31/41/51，随机数与正式引擎相同。没有自动采购。物资净收益包括随身和真实后勤寄存，只有随身物资可以现场使用；多余材料需返校取回。手动行为使用机关、闪避和陷阱脚本，不代表真人水平。

## 基础窗口

| 模式 | 窗口 | 配给净变化 | 击杀 | 废料净变化 | 急救包净变化 | 碎片净变化 | 完整核心净变化 |
|---|---:|---:|---:|---:|---:|---:|---:|
${short.join('\n')}

副本账目夹具单独验证首通/重复奖励；实际胜负与时间见下方独立实战表。账目夹具没有被当作实际通关。

## 四种远征策略的在线实战

每种策略测试三个种子，各自动/脚本操作十分钟，共24组。提前救援或撤回后停止出击，剩余窗口没有虚构收入。表中收益为十分钟预算的均值；停止列为三次中实际提前结束次数。

| 模式与操作 | 配给净变化 | 击杀 | 急救包净变化 | 碎片净变化 | 提前结束 |
|---|---:|---:|---:|---:|---:|
${modeRows.join('\n')}

## 三专精八小时离线

每组31/41/51三个种子，共36组。收益、轮次为均值，死亡为三次总计。背包容量、满包回收、污染、升级、补给与安全回收参与实际结算，不按一小时结果乘八。

| 专精与模式 | 配给净变化 | 击杀 | 碎片净变化 | 安全回收轮次 | 死亡 |
|---|---:|---:|---:|---:|---:|
${longRows.join('\n')}

## 真实校园地图副本

使用正式校园碰撞、物资点和可破坏物，应用实际主城载装后启动五分钟生存模式，使用游戏自带自动移动、攻击、升级、补给与闪避。三个专精各三个种子，共9局。规则时间暂停于升级选择，经过时间包含自动升级等待；每局最多480秒，只有正式状态won才发通关奖励。种子31按首通结算，41/51按已领本周奖励的重复结算。失败不发碎片，门票仍消耗。

| 专精 / 种子 | 奖励档位 | 实际结果 | 规则秒 / 经过秒 | 击杀 | 配给净变化 | 门票净变化 | 碎片净变化 | 核心净变化 |
|---|---|---|---:|---:|---:|---:|---:|---:|
${dungeonRows.join('\n')}

## 实例装备与实际维修

另外三个样本使用稀有脉冲电击棍与防护背心、种子31，按本周重复挑战结算。返回生命、实例装备损耗、救援费均由正式结算记录取得，随后在工坊调用真实维修扣费；净收入包含维修费用，不计主城步行和医疗等待时间。失败用医院救援结算，已经不等同于主动撤离。

| 专精 | 实际结果 | 经过秒 | 返回生命 | 每件最高损耗 | 救援费 | 维修配给 / 废料 | 最终配给净变化 | 最终废料净变化 |
|---|---|---:|---:|---:|---:|---:|---:|---:|
${gearedRows.join('\n')}

## 收益与资源规则

远征模式现在同时影响实际敌袭伤害和精英频率。常规伤害为基准，回收/常规/精英/攻坚分别为0.5625/1/1.625/2.25倍；在线精英间隔90/60/45/30秒。精英/攻坚的收益加成仅发给真实精英或首领，普通敌人保持标准奖励。离线每轮遭遇精英概率0/5%/25%/40%，不会把每轮普通巡逻都算成精英。

精英18%概率回收一片隔离碎片，离线还乘单次效率；首领保证两个完整核心。一级工坊可将6碎片+3元件+12废料凝聚为1核心。副本每次通关保证2碎片，首通、剧情、每周额外奖励另计；三次重复通关可凑一份核心材料，但仍需元件、废料与门票。旧完整核心不转换、不扣除。

55%–75%仅为单次战利品折算，不能解释为每小时收益比例。当前状态的一小时净收益由真实离线试算展示。离线生命不足时暂时回收、自然恢复后继续，不会死亡。高模式更高理论收益并非稳定收益承诺，需结合提前撤回、材料价值和补给成本选择。

这些样本仍不足以证明七天经济或真人留存。实例装备对成功率的影响、长窗口在线重整补给、低端设备操作和完整主线节奏需要继续测量；副本内部消耗材料仍由局内供给；主城的实例装备耐久、实际生命和死亡救援已计入。没有把基础警棍当作有耐久的实例装备，也没有虚构维修费用。
`;
 fs.writeFileSync('docs/economy-current.md',report);
}
