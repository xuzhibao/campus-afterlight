import {prepareCostAtDepot} from './audit-depot.mjs';
import {depotItems} from '../src/rpg-carry.js';
import fs from 'node:fs';
import { Campaign } from './audit-campaign.mjs';
import { MudGame } from '../src/mud-engine.js';
import { PROTOTYPE_SETS } from '../src/rpg-prototypes.js';
import { gearStats, qualityRank } from '../src/rpg-loot.js';
import { ITEMS } from '../src/mud-data.js';

const resources=g=>Object.fromEntries(['credits','scrap','circuit','core','coreShard'].map(id=>[id,id==='credits'?g.state.credits:(g.state.inventory[id]||0)+(depotItems(g)[id]||0)]));
function run(build,target){
 const actor=new Campaign(31,build),intro=actor.run();if(!intro.completed)throw new Error(intro.blocker);
 let g=actor.game;const set=PROTOTYPE_SETS.find(s=>s.id===target),days=[];actor.keepGear=set.items;
 const requireOk=result=>{if(!result.ok)throw new Error(result.message);};
 function workshop(){actor.game=g;actor.go('workshop');}
 function afford(cost){
  workshop();const coreNeed=Math.max(0,(cost.core||0)-resources(g).core);prepareCostAtDepot(actor,{...cost,coreShard:coreNeed*6,scrap:(cost.scrap||0)+coreNeed*12,circuit:(cost.circuit||0)+coreNeed*3});workshop();
  while((g.state.inventory.core||0)<(cost.core||0)&&g.state.inventory.coreShard>=6&&g.state.inventory.circuit>=3&&g.state.inventory.scrap>=12)requireOk(g.craft('core'));
  const other=Object.fromEntries(Object.entries(cost).filter(([id])=>id!=='core'));
  actor.fund(other,{keep:{core:cost.core||0}});g=actor.game;workshop();return (g.state.inventory.core||0)>=(cost.core||0);
 }
 function room(){
  while(g.state.gearBag.length>=g.state.loot.capacity){
   const spare=g.state.gearBag.filter(x=>!Object.values(g.state.equippedGear).includes(x.uid)&&!set.items.includes(x.baseId)).sort((a,b)=>qualityRank(a.quality)-qualityRank(b.quality))[0];
   if(!spare)return false;requireOk(g.salvageGear(spare.uid));
  }return true;
 }
 function equip(){for(const id of set.items){const best=g.state.gearBag.filter(x=>x.baseId===id).sort((a,b)=>{const v=x=>{const s=gearStats(x,ITEMS);return(s.attack||0)+(s.defense||0);};return v(b)-v(a);})[0];if(best)requireOk(g.equipGear(best.uid));}}
 workshop();const selection=g.getResearchQuote('select',target);if(!afford(selection.cost))throw new Error('cannot fund first research');requireOk(g.selectResearch(target));
 for(let day=1;day<=7;day++){
  const before=resources(g),progressBefore=g.state.research.progress[target],claimsBefore=g.state.research.claims[target];let spentRecords=0;
  actor.game=g;actor.go('tower');requireOk(g.configureExpedition({zone:'reactor',depth:3,mode:'elite',autoSupply:true}));requireOk(g.startActivity('patrol'));
  const save=g.exportSave(g._time),now=save.savedAt+24*3600000;
  g=new MudGame({save,now});const offline=g.getOfflineReport();workshop();
  const count=day===1?2:1;
  for(let n=0;n<count&&g.state.research.progress[target]>=20;n++){
   if(!room())break;const quote=g.getResearchQuote('claim',target);
   if(!afford(quote.cost))break;const ready=g.getResearchQuote('claim',target);if(!ready.ok)break;requireOk(g.claimResearch(target));spentRecords+=ready.required;
  }
  equip();let repairSpent=0;
  for(const uid of Object.values(g.state.equippedGear).filter(Boolean)){
   const quote=g.getGearActionQuote('repair',uid);if(!Object.keys(quote.cost||{}).length||!afford(quote.cost))continue;const ready=g.getGearActionQuote('repair',uid);if(!ready.ok)continue;const credit=g.state.credits;requireOk(g.repairGear(uid));repairSpent+=credit-g.state.credits;
  }
  const lowest=Object.values(g.state.equippedGear).map(uid=>g.state.gearBag.find(x=>x.uid===uid)).filter(x=>x&&set.items.includes(x.baseId)).sort((a,b)=>a.enhance-b.enhance)[0];
  if(lowest){const q=g.getGearActionQuote('enhance',lowest.uid);if(q.cost&&afford(q.cost)&&g.getGearActionQuote('enhance',lowest.uid).ok)requireOk(g.enhanceGear(lowest.uid));}
  const after=resources(g),project=g.getResearchStatus().projects.find(s=>s.id===target);
  days.push({day,offlineSeconds:offline.seconds,earnedRecords:g.state.research.progress[target]-progressBefore+spentRecords,claims:g.state.research.claims[target]-claimsBefore,bank:g.state.research.progress[target],owned:project.parts.filter(p=>p.owned).length,active:project.active,repairSpent,net:Object.fromEntries(Object.keys(before).map(k=>[k,after[k]-before[k]])),deaths:g.state.total.deaths,level:g.state.level});
 }
 const project=g.getResearchStatus().projects.find(p=>p.id===target);
 if(!project.active){fs.mkdirSync('output/research',{recursive:true});fs.writeFileSync('output/research/failed-'+target+'.json',JSON.stringify({days,resources:resources(g),project,gear:g.state.gearBag.filter(x=>set.items.includes(x.baseId))},null,2));throw new Error('research did not produce an equipped working pair: '+target);}
 return {build,target,mainlineSeconds:intro.final.seconds,days,final:{resources:resources(g),project,gear:g.state.gearBag.filter(x=>set.items.includes(x.baseId))}};
}
const runs=[run('survival','fieldkit'),run('combat','assault'),run('engineering','relay')];
fs.mkdirSync('output/research',{recursive:true});fs.writeFileSync('output/research/current.json',JSON.stringify(runs,null,2));
console.log(JSON.stringify(runs.map(r=>({build:r.build,target:r.target,days:r.days.length,owned:r.final.project.parts.filter(p=>p.owned).length,active:r.final.project.active,bank:r.final.project.progress}))));
if(process.argv.includes('--write-report')){
 const names=Object.fromEntries(PROTOTYPE_SETS.map(s=>[s.id,s.name]));
 const rows=runs.flatMap(r=>r.days.map(d=>`| ${names[r.target]} | ${d.day} | ${d.earnedRecords} | ${d.claims} | ${d.bank} | ${d.owned}/2 | ${d.repairSpent} | ${d.net.credits} | ${d.net.core} | ${d.deaths} |`));
 fs.writeFileSync('docs/research-current.md',`# 原型研究与七次回归规则样本

运行 npm run audit:research -- --write-report。三个角色各从正式新档完成四章主线，再选定一条研究路线。没有注入研究记录、套装或后期资源。每天模拟24小时后返回，按正式规则只结算其中八小时；共七次。深层巡逻使用真实离线结算，并启用已解锁的自动补给。

第一次回归最多交付两次样品，之后每次最多一次，这是脚本选择，不是系统每日上限。背包满时真实分解未装备的普通路线物品；成本准备时保留每个目标部件的最优一件，闲置装备按商人预算真实回收或分解，再通过正式容器账本寄存材料、取回已有原料，材料净值包含寄存仓；资源不足时调用正式搜刮或碎片核心加工。保持目标套装，调用真实维修，并尝试强化一件。主城步行和阅读时间不计，离线没有伪造三维炮台或闪避。研究不要求连续登录。

| 路线 | 回归 | 获得记录 | 本次交付 | 剩余记录 | 当前持有 | 维修配给 | 配给净变化 | 核心净变化 | 累计重伤 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
${rows.join('\n')}

这些是规则与资源走势，不是真人D7或七天内容完成证明。八小时期间实例装备可能损坏并暂停套装效果，回归后按实际库存维修。三种路线适合不同操作节奏；突击离线仅折算常驻暴击，工程离线不获得不存在的炮台输出。长期收支、最高品质追求和真人回归选择仍需持续校准。
`);
}
