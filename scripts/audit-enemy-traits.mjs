import {syncWorldResources} from '../src/rpg-carry.js';
import fs from 'node:fs';
import {MudGame} from '../src/mud-engine.js';
import {GameSimulation} from '../src/simulation.js';
import {createExpansionMap} from '../src/expansion-maps.js';
import {ITEMS} from '../src/mud-data.js';
import {applyEnemyTrait,hitProfile,ENEMY_TRAITS} from '../src/rpg-enemy-traits.js';
const profiles=['steelblade','arcblade','railrifle'],rows=[];
const benchmark=Object.fromEntries(['armored','volatile','insulated'].map((trait,i)=>{const enemy={name:'bench'};applyEnemyTrait(enemy,3,i);return [trait,Object.fromEntries(profiles.map(id=>[id,Math.round(100*hitProfile(enemy,'melee',{damageType:ITEMS[id].damageType,armorPenetration:ITEMS[id].armorPenetration},0).multiplier)]))];}));
function role(seed,focus,weapon,zone){
 const g=new MudGame({now:100000,seed});Object.assign(g.state,{level:8,maxHp:148,hp:148,maxEnergy:128,energy:128,credits:250,reputation:60,specialization:focus});
 for(const s of Object.values(g.state.skills)){s.level=6;s.xpNext=250;}
 Object.assign(g.state.inventory,{scrap:80,circuit:10,medkit:12,ration:20});Object.assign(g.state.facilities,{medical:2,workshop:2,grid:2,purifier:2});g.state.story.claimed=g.getObjectives().map(o=>o.id);
 for(const [slot,baseId]of [['weapon',weapon],['armor','armor']]){const gear={uid:'gear-audit-'+slot,baseId,quality:'rare',affixes:[],enhance:1,durability:100,maxDurability:100};g.state.gearBag.push(gear);if(!g.equipGear(gear.uid).ok)throw new Error('equip');}
 const q=g.configureExpedition({zone,depth:3,mode:'elite',retreatHp:.3});if(!q.ok)throw new Error(q.message);g.state.roomId=zone==='reactor'?'tower':'gate';if(!g.startActivity('patrol').ok)throw new Error('patrol');return new MudGame({save:g.exportSave(100000),now:100000});
}
for(const zone of ['outskirts','reactor'])for(const focus of ['survival','combat','engineering'])for(const weapon of profiles)for(const seed of [31,83]){
 const g=role(seed,focus,weapon,zone),simulation=new GameSimulation({...createExpansionMap(zone).data,zoneId:zone,mode:'field',bounds:42,seed});simulation.start();simulation.state.auto=true;simulation._waveAt=Infinity;simulation._spawn=3;simulation.consumeEvents();
 const row={zone,focus,weapon,seed,seconds:0,kills:0,elites:0,trapCount:0,trapSpent:0,blocked:0,blasts:0,traits:[],stop:'window-end'},traits=new Set(),before={scrap:g.state.inventory.scrap,medkit:g.state.inventory.medkit,credits:g.state.credits};
 for(let t=0;t<180;t+=.1){
  g.advance(.1,{externalCombat:true});simulation.applyCombatStats(g.getCombatStats());simulation.setFieldPolicy(g.state.expedition);simulation.state.maxHp=g.state.maxHp;simulation.state.hp=g.state.hp;simulation.state.resources=g.state.inventory.scrap||0;simulation.update(.1);simulation.state.resources=syncWorldResources(g,simulation.state.resources);g.applyWorldHealth(simulation.state.hp);
  if(g.state.hp<g.state.maxHp*.45&&(g.state.inventory.medkit||0)>0)g.use('medkit');
  let retreat=false;for(const e of simulation.consumeEvents()){
   if(e.trait)traits.add(e.trait);
   if(e.type==='kill'){row.kills++;if(e.elite||e.boss)row.elites++;g.rewardWorldKill({type:e.enemyType,zone,eventId:e.sessionId+':'+e.sequence,elite:e.elite,boss:e.boss});}
   if(e.type==='objective')g.recordObjective({...e,zone,eventId:e.sessionId+':'+e.sequence});
   if(e.type==='trapPlaced'){row.trapCount++;row.trapSpent+=simulation.stats.trapCost;}
   if(e.type==='hit')row.blocked+=e.absorbed||0;
   if(e.kind==='blast'&&e.phase==='strike')row.blasts++;
   if(e.type==='retreat'&&e.reason==='arrived')retreat=true;
  }
  row.seconds=Math.round((t+.1)*10)/10;if(simulation.state.phase==='dead'||retreat){row.stop=retreat?'safe-retreat':'rescue';break;}
 }
 Object.assign(row,{hp:Math.round(g.state.hp),scrapNet:(g.state.inventory.scrap||0)-before.scrap,medkitNet:(g.state.inventory.medkit||0)-before.medkit,creditsNet:g.state.credits-before.credits,traits:[...traits],blocked:Math.round(row.blocked)});rows.push(row);
}
if(benchmark.armored.steelblade!==60||benchmark.armored.railrifle!==76||benchmark.insulated.arcblade!==62)throw new Error('damage benchmark labels do not match production mechanics');
const result={fixture:'explicit prepared level-8 roles; not fresh progression or retention evidence',windowSeconds:180,depth:3,benchmark,rows};fs.mkdirSync('output/enemy-traits',{recursive:true});fs.writeFileSync('output/enemy-traits/audit.json',JSON.stringify(result,null,2));
const report=['# 深层敌人机制与自动战斗样本','','准备角色：8级（正式读档归一化生命/经验）、三技能6级、设施2级、精良强化1武器和护甲、80废料、12急救包、20口粮。真实游戏规则与两张实际地图，深度3、精英策略，三分钟窗口，每组两个种子。装备与进度是显式测试准备；不代表自然成长速度或三天/七天留存。','','## 同一100点基础伤害的规则比较','','| 词缀 | 合金长刃 / 物理 | 电弧刃 / 能量 | 投射器 / 16%穿透物理 |','| --- | ---: | ---: | ---: |',...Object.entries(benchmark).map(([id,r])=>'| '+ENEMY_TRAITS[id].name+' | '+profiles.map(p=>r[p]).join(' | ')+' |'),'','此表不叠加装备攻击、品质或暴击；完整地图样本使用各武器实际数值。陷阱短路/破甲后的伤害回到100，爆炸不受这两种防护削减。','','## 实际自动战斗样本','','| 地图 | 专精 | 武器 | 种子 | 有效秒 | 击杀 / 精英 | 陷阱耗废料 | 净废料 | 急救包变化 | 结局 |','| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |',...rows.map(r=>'| '+[r.zone,r.focus,ITEMS[r.weapon].name,r.seed,r.seconds,r.kills+' / '+r.elites,r.trapSpent,r.scrapNet,r.medkitNet,r.stop].join(' | ')+' |'),'','规则覆盖：物理/能量减伤、防护穿透、陷阱破防、短时控制抗性、死亡爆炸友伤和破障。自动行为使用同一寻路、预警回避、治疗、陷阱、炮台和资源账本。离线模型不重放这些物理操作，沿用安全结算规则。','','结论只能针对这36组准备角色样本；不同装备、初始补给、深度和更长挂机窗口仍需继续校准。原始计数、减伤量、遭遇词缀与爆炸次数在本机 output/enemy-traits/audit.json。'];
if(process.argv.includes('--write-report'))fs.writeFileSync('docs/combat-current.md',report.join(String.fromCharCode(10))+String.fromCharCode(10));
console.log(JSON.stringify({samples:rows.length,stops:Object.fromEntries([...new Set(rows.map(r=>r.stop))].map(s=>[s,rows.filter(r=>r.stop===s).length])),traits:[...new Set(rows.flatMap(r=>r.traits))],blasts:rows.reduce((n,r)=>n+r.blasts,0),trapsSpent:rows.reduce((n,r)=>n+r.trapSpent,0),benchmark}));
