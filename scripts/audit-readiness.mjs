import fs from 'node:fs';
import assert from 'node:assert/strict';
import {Campaign} from './audit-campaign.mjs';
import {MudGame} from '../src/mud-engine.js';
import {encodePortableSave} from '../src/rpg-save.js';
const rows=[];fs.mkdirSync('output/readiness',{recursive:true});
for(const build of ['survival','combat','engineering']){
 const actor=new Campaign(31,build),intro=actor.run();assert.equal(intro.completed,true);let g=actor.game;
 const q=g.getRescueQuote('machinists','supplied'),missing=Object.fromEntries(['ration','medkit'].map(id=>[id,Math.max(0,q.cost[id]-(g.state.inventory[id]||0))]));
 const {ration,medkit,...materials}=q.cost;materials.credits+=2*(missing.medkit*g.getShopPrice('medkit')+missing.ration*g.getShopPrice('ration'));actor.fund(materials);
 if(missing.ration||missing.medkit){actor.go('canteen');assert.equal(g.buySupplies(missing).ok,true);}
 actor.go('shelter');g.stop();assert.equal(g.startRescue('machinists','supplied').ok,true);let save=g.exportSave(g._time);g=new MudGame({save,now:g._time+q.duration*1000});actor.game=g;assert.ok(g.state.community.settled.includes('machinists'));
 actor.fund({scrap:150,circuit:30});actor.go('workshop');for(let n=0;n<3;n++)assert.equal(g.craft('repairkit',5).ok,true);
 assert.equal(g.configureExpedition({zone:'reactor',depth:3,mode:'patrol',autoSupply:true}).ok,true);
 if(build==='survival'){g.state.name='远征维护验证';fs.writeFileSync('output/readiness/ready.json',encodePortableSave({...g.exportSave(Date.now()),zoneId:'campus'}));}
 for(const enabled of [false,true]){
  const source=new MudGame({save:g.exportSave(g._time),now:g._time});assert.equal(source.setAutoMaintenance(enabled).ok,true);const before=structuredClone(source.state);
  for(const o of source.getOfflineComparison({seconds:28800}).options){
   assert.equal(o.ok,true);const s=source.exportSave(source._time);s.roomId='gate';s.activity={id:'patrol',progress:0,duration:source.getPatrolDuration(o.id)};if(s.expedition.mode!==o.id)s.risk.safeRecovery=false;s.expedition.mode=o.id;
   const actual=new MudGame({save:s,now:source._time+28800000});assert.deepEqual(o.gains,actual.getOfflineReport().gains);assert.equal(actual.state.total.deaths,0);assert.ok(actual.state.hp>0);
   const used=Math.max(0,-(o.gains.items.repairkit||0));assert.ok(used>=0&&used<=15);if(enabled)assert.ok(used>0);else assert.equal(used,0);
   rows.push({build,mode:o.id,name:o.name,autoMaintenance:enabled,credits:o.netAfterRepair.credits,scrap:o.netAfterRepair.items.scrap||0,circuit:o.netAfterRepair.items.circuit||0,rareGear:o.gains.rareGear||0,prototypeDrops:o.gains.prototypeDrops||0,shards:o.gains.items.coreShard||0,repairkits:used,broken:o.maintenance.broken,purchases:o.supplySpent,recovery:o.actions.recovery,combat:o.actions.combat});
  }assert.deepEqual(source.state,before);
 }
}
fs.writeFileSync('output/readiness/current.json',JSON.stringify(rows,null,2));console.log(JSON.stringify({samples:rows.length,matched:rows.length,maximumKits:Math.max(...rows.map(r=>r.repairkits)),brokenWithMaintenance:rows.filter(r=>r.autoMaintenance).map(r=>r.broken)}));
if(process.argv.includes('--write-report'))fs.writeFileSync('docs/readiness-current.md',`# 高压巡逻与有限维护物资

运行 npm run audit:readiness -- --write-report。三个专精各从正式新档完成主线、真实付费接纳工程协助组，再搜刮/采购并制造15包维修物资。以同一批装备、补给和库存，对照自动维护关闭/开启，四种地下深度3策略各模拟八小时；每项另用正式离线存档结算核对。库存不是赠送，未开启维护者保留所备物资。

| 专精 | 策略 | 自动维护 | 配给预算净变 | 废料预算净变 | 元件净变 | 原型掉落 | 精良以上掉落 | 碎片 | 维修包消耗 | 结束破损件数 |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
${rows.map(r=>`| ${r.build} | ${r.name} | ${r.autoMaintenance?'开':'关'} | ${r.credits} | ${r.scrap} | ${r.circuit} | ${r.prototypeDrops} | ${r.rareGear} | ${r.shards} | ${r.repairkits} | ${r.broken} |`).join(String.fromCharCode(10))}

前置接引的补给采购按当前单价两倍预留真实筹资预算，成交支付逐件动态价。预算口径与方案对照页一致，预留回城修满的报价。消耗已制作的维修包不会再次扣原料，每包的机会成本为10废料+2元件；不能把剩余库存当成免费维护或忽略其消耗。精良以上为本窗口实际掉落记录，含自动分解的物品，不能再折算一次材料收入。所有样本无离线死亡，自动维护不创造物资。

交火后自然回复等待：稳健/常规6秒，精英12秒，攻坚24秒；在安全回收期间，距上次实际交火足够久即可正常恢复。实时战斗仍按实际受击和六秒脱战规则。样本不含主城三维步行和阅读，不证明长期平衡、真人D7或七天内容量。
`);
