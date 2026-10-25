import fs from 'node:fs';
import {MudGame} from '../src/mud-engine.js';
import {GameSimulation} from '../src/simulation.js';
import {createExpansionMap} from '../src/expansion-maps.js';
import {EXPEDITION_MODES} from '../src/rpg-systems.js';

function role(seed,specialization='survival'){
 const g=new MudGame({now:100000,seed});Object.assign(g.state,{level:5,maxHp:124,hp:124,maxEnergy:116,energy:116,xpNext:128,roomId:'gate',credits:150,reputation:20,specialization});
 for(const skill of Object.values(g.state.skills)){skill.level=5;skill.xpNext=200;}
 Object.assign(g.state.inventory,{scrap:35,circuit:8,medkit:6,ration:10,access:2});Object.assign(g.state.facilities,{medical:1,workshop:1,grid:1});
 g.state.story.claimed=g.getObjectives().filter(o=>o.chapter<=2).map(o=>o.id);return g;
}
function capture(g){return {credits:g.state.credits,kills:g.state.total.kills,medkit:g.state.inventory.medkit||0,ration:g.state.inventory.ration||0,scrap:g.state.inventory.scrap||0,circuit:g.state.inventory.circuit||0,gear:g.state.gearBag.length,access:g.state.inventory.access||0,core:g.state.inventory.core||0,deaths:g.state.total.deaths||0};}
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
  sim.update(.1);g.state.inventory.scrap=sim.state.resources;g.applyWorldHealth(sim.state.hp);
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
const previews=EXPEDITION_MODES.map(m=>{const g=role(31);g.configureExpedition({zone:'outskirts',mode:m.id});return g.getExpeditionPreview();});
const results={fixture:'Lv5, skills5, survival, medical/workshop/grid1, medkit6/ration10, credits150',previews,live:[31,41,51].flatMap(seed=>[live({seed}),live({seed,manual:true})]),offline:EXPEDITION_MODES.map(m=>offline(m.id)),dungeon:[dungeon(true),dungeon(false)],longOffline:['survival','combat','engineering'].flatMap(build=>EXPEDITION_MODES.flatMap(m=>[31,41,51].map(seed=>offline(m.id,seed,8*3600,build))))};
fs.mkdirSync('output/economy',{recursive:true});fs.writeFileSync('output/economy/current.json',JSON.stringify(results,null,2));
console.log(JSON.stringify({live:results.live.map(({kind,seed,net,stopped})=>({kind,seed,net,stopped})),offline:results.offline.map(({mode,net,fallback})=>({mode,net,fallback})),dungeon:results.dungeon},null,2));

if(process.argv.includes('--write-report')){
 const mean=(rows,key)=>rows.reduce((n,r)=>n+r.net[key],0)/rows.length;
 const table=(label,window,net)=>`| ${label} | ${window} | ${net.credits.toFixed(1)} | ${net.kills.toFixed(1)} | ${net.scrap.toFixed(1)} | ${net.medkit.toFixed(1)} | ${net.ration.toFixed(1)} | ${net.core.toFixed(1)} |`;
 const avg=rows=>Object.fromEntries(Object.keys(rows[0].net).map(k=>[k,mean(rows,k)]));
 const names=Object.fromEntries(EXPEDITION_MODES.map(m=>[m.id,m.name]));
 const builds={survival:'生存',combat:'近战',engineering:'工程'};
 const rows=[table('在线挂机，三种子均值','10 分钟',avg(results.live.filter(r=>r.kind==='online-auto'))),table('脚本主动干预，三种子均值','10 分钟',avg(results.live.filter(r=>r.kind==='scripted-intervention'))),...results.offline.map(r=>table('离线 · '+names[r.mode],'60 分钟',r.net)),...results.dungeon.map(r=>table(r.first?'副本首通含本周奖励':'副本同周重复','5 分钟',r.net))];
 const longRows=Object.entries(builds).flatMap(([build,name])=>EXPEDITION_MODES.map(m=>{const samples=results.longOffline.filter(r=>r.specialization===build&&r.mode===m.id);return `| ${name} · ${m.name} | ${mean(samples,'credits').toFixed(1)} | ${mean(samples,'kills').toFixed(1)} | ${(samples.reduce((n,r)=>n+r.report.actions.recovery,0)/samples.length).toFixed(1)} | ${(samples.reduce((n,r)=>n+r.report.actions.rest,0)/samples.length).toFixed(1)} | ${samples.reduce((n,r)=>n+r.net.deaths,0)} |`;}));
 const report=`# 当前规则的实际经济样本

运行 \`npm run audit:economy\` 生成忽略目录 \`output/economy/current.json\`；增加 \`-- --write-report\` 同时更新本报告。

统一测试角色：五级、生命 124/124、体力 116/116、三技能五级，医疗/工坊/电网一级，配给 150、急救包 6、口粮 10。短窗口使用生存专精；在线与主动干预测试 31/41/51 三个种子，每局真实模拟十分钟。脚本使用机关、闪避和陷阱，不能代表真人水平。离线使用真实存档加载结算。副本为五分钟、30 击杀、通关的奖励账目，不是实际通关证明。

| 模式 | 窗口 | 配给净变化 | 击杀 | 废料净变化 | 急救包净变化 | 口粮净变化 | 核心净变化 |
|---|---:|---:|---:|---:|---:|---:|---:|
${rows.join('\n')}

## 八小时离线窗口

三种专精、四种模式、每组 31/41/51 三种子，共 36 组。表中收益与行动轮次为三种子均值；死亡为三次总计。物品栏容量、过滤及满包回收按真实规则参与结算。没有自动采购，初始补给不足时会有体力休息或安全回收。

| 专精与模式 | 配给净变化 | 击杀 | 安全回收轮次 | 体力休息轮次 | 死亡 |
|---|---:|---:|---:|---:|---:|
${longRows.join('\n')}

## 规则与边界

离线不再因急救包数量为零永久停战。生命接近撤退线或重伤时回收，等待恢复至安全范围后继续；自然恢复使用角色实际回复属性，受到伤害后有六秒延迟。急救、口粮和已解锁的自动采购继续构成消耗；采购费用计入净收入。

55%–75% 是单次战利品折算，不能解释成在线每小时收益比例。在线包含真实移动、刷怪、机关和精英，抽象离线按策略周期进行。远征弹窗现在使用实际离线引擎试算当前状态的一小时净收入、补给变化和避险轮次，不用名义倍率作承诺。试算不会改变真实存档、随机数或库存。

本轮修复前，生存专精常规清剿一小时为 349 配给并耗尽 6 个药包；本轮使用五级满状态的样本为 ${results.offline.find(r=>r.mode==='patrol').net.credits} 配给，药包净变化 ${results.offline.find(r=>r.mode==='patrol').net.medkit}。改善来源是自然恢复和可恢复的安全回收，不是提高单次奖励倍率。

高阶离线核心供给、长期装备消耗、不同模式在线风险与实际副本机会成本仍需继续校准。表中的八小时收益包括升级和掉落的动态影响，不能线性外推七天。没有真人留存、D1/D7 或全流程通关结论。
`;
 fs.writeFileSync('docs/economy-current.md',report);
}
