import fs from 'node:fs';
import {Campaign} from './audit-campaign.mjs';
import {MudGame} from '../src/mud-engine.js';
import {encodePortableSave} from '../src/rpg-save.js';
const plans=[['survival',[['medics','quiet'],['logistics','supplied'],['machinists','quiet']]],['combat',[['machinists','supplied'],['medics','supplied'],['logistics','quiet']]],['engineering',[['logistics','quiet'],['machinists','quiet'],['medics','supplied']]]];
fs.mkdirSync('output/community',{recursive:true});
const runs=[];
for(const [build,plan] of plans){
 const actor=new Campaign(31,build),intro=actor.run();if(!intro.completed)throw Error(intro.blocker);let g=actor.game;const missions=[];
 const must=result=>{if(!result.ok)throw Error(result.message||result.reason);};
 for(const [id,route] of plan){
  let q=g.getRescueQuote(id,route);const missing=Object.fromEntries(['medkit','ration'].map(k=>[k,Math.max(0,q.cost[k]-(g.state.inventory[k]||0))]));
  const {medkit,ration,...materials}=q.cost;materials.credits+=2*(missing.medkit*g.getShopPrice('medkit')+missing.ration*g.getShopPrice('ration'));
  actor.game=g;actor.fund(materials);g=actor.game;
  if(missing.medkit||missing.ration){actor.go('canteen');must(g.buySupplies(missing));}
  actor.go('shelter');g.stop();q=g.getRescueQuote(id,route);
  if(build==='survival'&&!missions.length){g.state.name='校园接引界面验证';fs.writeFileSync('output/community/before.json',encodePortableSave({...g.exportSave(Date.now()),zoneId:'campus'}));}
  const credits=g.state.credits;must(g.startRescue(id,route));const save=g.exportSave(g._time);g=new MudGame({save,now:save.savedAt+q.duration*1000});actor.game=g;
  if(!g.state.community.settled.includes(id))throw Error('rescue did not settle');
  missions.push({id,route,minutes:q.duration/60,people:g.getCommunityStatus().people,paid:credits-g.state.credits,arrival:g.getOfflineReport().gains.residents});
 }
 must(g.setAutoMedicine(true));actor.go('workshop');actor.fund({scrap:20,circuit:4});actor.go('workshop');must(g.craft('repairkit'));must(g.craft('repairkit'));
 actor.go('tower');must(g.configureExpedition({zone:'reactor',depth:3,mode:'patrol',autoSupply:true}));must(g.startActivity('patrol'));
 const start=g.exportSave(g._time);g=new MudGame({save:start,now:start.savedAt+3600000});actor.game=g;const report=g.getOfflineReport();actor.go('workshop');must(g.use('repairkit'));
 if(g.getCommunityStatus().people!==7||!g.state.community.settled.includes('logistics')||g.state.total.deaths)throw Error('community outcome invalid');
 runs.push({build,mainlineMinutes:Math.round(intro.final.seconds/60),missions,people:g.getCommunityStatus().people,prices:{medkit:g.getShopPrice('medkit'),ration:g.getShopPrice('ration')},patrol:{seconds:report.seconds,kills:report.gains.kills,medkitNet:report.gains.items.medkit||0,creditsNet:report.gains.credits},repairkits:g.state.inventory.repairkit||0,deaths:g.state.total.deaths});
 if(build==='survival'){g.state.name='校园安置服务验证';fs.writeFileSync('output/community/settled.json',encodePortableSave({...g.exportSave(Date.now()),zoneId:'campus'}));}
}
fs.writeFileSync('output/community/current.json',JSON.stringify(runs,null,2));
console.log(JSON.stringify(runs.map(r=>({build:r.build,people:r.people,missions:r.missions.length,prices:r.prices,repairkits:r.repairkits,deaths:r.deaths}))));
if(process.argv.includes('--write-report'))fs.writeFileSync('docs/community-current.md',`# 校园接引规则样本

运行 npm run audit:community -- --write-report。三个角色分别从正式新档完成主线，按不同顺序接引全部三个协助组。缺少资源时真实搜刮或采购；采购前按当前单价的两倍预留预算以覆盖批量需求涨价，实际成交仍支付正式报价。没有注入人口、解锁、补给或装备。每次离线到达预计返校时刻，检验自动安置；之后真实制作两个维修包，进行一小时离线巡逻，再使用一个包。

| 专精 | 主线规则分钟 | 接引方案分钟 | 安置人数 | 结余维修包 | 急救包/口粮采购价 | 累计重伤 |
|---|---:|---|---:|---:|---|---:|
${runs.map(r=>`| ${r.build} | ${r.mainlineMinutes} | ${r.missions.map(m=>m.minutes).join(' + ')} | ${r.people} | ${r.repairkits} | ${r.prices.medkit} / ${r.prices.ration} | ${r.deaths} |`).join('\n')}

接引等待时间来自正式规则，模拟跳到对应返校时刻，并非真实在线等待；不包含三维主城步行与阅读。人口、服务、配方、采购、巡逻和维修调用正式规则。样本只证明这些路径可达，不证明真人七天内容量、D7或长期经济平衡。
`);
