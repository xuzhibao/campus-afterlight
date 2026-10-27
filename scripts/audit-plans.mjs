import {depotItems} from '../src/rpg-carry.js';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {Campaign} from './audit-campaign.mjs';
import {MudGame} from '../src/mud-engine.js';
import {maintenanceBudget} from '../src/rpg-maintenance.js';
const rows=[];
for(const build of ['survival','combat','engineering']){
 const actor=new Campaign(31,build),intro=actor.run();assert.equal(intro.completed,true);actor.go('tower');const g=actor.game;
 assert.equal(g.configureExpedition({zone:'reactor',depth:3,autoSupply:true}).ok,true);const before=structuredClone(g.state);
 for(const seconds of [3600,28800])for(const o of g.getOfflineComparison({seconds}).options){
  assert.equal(o.ok,true);const save=g.exportSave(g._time);save.roomId='gate';save.activity={id:'patrol',progress:0,duration:g.getPatrolDuration(o.id)};
  if(o.id!==save.expedition.mode)save.risk.safeRecovery=false;save.expedition.mode=o.id;
  const actual=new MudGame({save,now:g._time+seconds*1000});assert.deepEqual(o.gains,actual.getOfflineReport().gains);assert.deepEqual(o.maintenance,maintenanceBudget(actual));
  if(o.maintenance.affordable){actual.state.roomId='workshop';for(const gear of o.maintenance.gear)assert.equal(actual.repairGear(gear.uid).ok,true);assert.equal(actual.state.credits-before.credits,o.netAfterRepair.credits);assert.equal((actual.state.inventory.scrap||0)+(depotItems(actual).scrap||0)-(before.inventory.scrap||0)-(before.storage.containers.find(c=>c.id==='campus-depot')?.items.scrap||0),o.netAfterRepair.items.scrap||0);}
  rows.push({build,mode:o.name,modeId:o.id,hours:seconds/3600,credits:o.gains.credits,purchases:o.supplySpent,repair:o.maintenance.cost,netCredits:o.netAfterRepair.credits,netScrap:o.netAfterRepair.items.scrap||0,broken:o.maintenance.broken,missing:o.maintenance.missing,paidRepair:o.maintenance.affordable,kills:o.gains.kills,hp:o.finalHp,circuit:o.netAfterRepair.items.circuit||0,shards:o.gains.items.coreShard||0,core:o.gains.items.core||0,gear:o.gains.gear,rareGear:o.gains.rareGear||0,prototypeDrops:o.gains.prototypeDrops||0,research:Object.values(o.gains.research||{}).reduce((a,b)=>a+b,0),combat:o.actions.combat,recovery:o.actions.recovery});
 }assert.deepEqual(g.state,before);
}
fs.mkdirSync('output/plans',{recursive:true});fs.writeFileSync('output/plans/current.json',JSON.stringify(rows,null,2));
console.log(JSON.stringify({samples:rows.length,actualSettlementMatches:rows.length,paidRepairs:rows.filter(r=>r.paidRepair).length,shortfall:rows.filter(r=>!r.paidRepair).length}));
if(process.argv.includes('--write-report'))fs.writeFileSync('docs/plans-current.md',`# 同角色离线整备预算

运行 npm run audit:plans -- --write-report。三个专精各从正式新档完成主线，再以同一角色进入地下深度3、开启已解锁自动补给，独立比较四种策略的一小时及八小时结算。资源净变化含随身与寄存仓；维修可支付性只看实际携行物资，寄存原料需先取回。保留主线结束时的实际装备、磨损、资源及随机数，不注入后期资产。每项试算另用正式离线存档结算核对；能付清维修者，实际逐件修至满耐久再核对净变化。

| 专精 | 策略 | 小时 | 配给结算净变 | 自动采购支出* | 修满预留配给 | 预留后配给净变 | 预留后废料净变 | 维修可付清 |
|---|---|---:|---:|---:|---:|---:|---:|---|
${rows.map(r=>`| ${r.build} | ${r.mode} | ${r.hours} | ${r.credits} | ${r.purchases} | ${r.repair.credits||0} | ${r.netCredits} | ${r.netScrap} | ${r.paidRepair?'是':'否'} |`).join(String.fromCharCode(10))}

*自动采购已计入配给结算净变，不能再减一次。修满预留包括出发前已有磨损；界面只报价、不自动扣费。缺少维修材料时仍展示预算差额，但不承诺可以立即修理。新装备不折算现金，售出/分解由玩家选择。以上是离线规则样本，不代表实时手动或自动战斗的每小时收益，也不证明真人七天内容和长期平衡。
`);
