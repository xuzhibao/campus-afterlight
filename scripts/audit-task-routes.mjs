import fs from 'node:fs';
import assert from 'node:assert/strict';
import {MudGame} from '../src/mud-engine.js';
const NOW=Date.UTC(2026,9,27,10), rows=[];
function verify(g, name, expected='done') {
 assert.equal(g.state.schedule.status,expected,name);
 assert.ok(g.state.hp>0);assert.equal(g.state.total.deaths,0);
 assert.ok(g.getCarryStatus().weight<=g.getCarryStatus().capacity+1e-8);
 const again=new MudGame({save:g.exportSave(g._time),now:g._time});
 assert.equal(again.state.credits,g.state.credits);assert.deepEqual(again.state.inventory,Object.fromEntries(Object.entries(g.state.inventory).filter(([,n])=>n>0)));
 rows.push({name,status:g.state.schedule.status,steps:g.state.schedule.completed,scavenges:g.state.total.scavenges,kills:g.state.total.kills,crafted:g.state.total.crafted,credits:g.state.credits,waiting:g.getCarryStatus().waiting,reason:g.state.schedule.reason});
}
for(const id of ['supplies','maker','patrol']){
 const g=new MudGame({now:NOW,seed:31});
 if(id==='maker')Object.assign(g.state.inventory,{scrap:12,ration:4});
 if(id==='patrol'){Object.assign(g.state,{level:5,hp:124,maxHp:124});Object.assign(g.state.inventory,{shockbaton:1,armor:1,medkit:6,ration:6});g.equip('shockbaton');g.equip('armor');}
 assert.equal(g.addTaskRoute(id).ok,true);assert.equal(g.startSchedule().ok,true);
 const next=new MudGame({save:g.exportSave(g._time),now:NOW+28800000});
 verify(next,id==='supplies'?'fresh-supply':id==='maker'?'prepared-production':'prepared-patrol');
 assert.equal(next.state.quests[id].claimed,true);
 assert.equal(next.state.contracts['daily-'+(id==='supplies'?'supply':id)].claimed,true);
}
{
 const g=new MudGame({now:Date.UTC(2026,9,27,23,59,25),seed:31});g.addTaskRoute('supplies');g.startSchedule();g.advance(28800,{offline:true});verify(g,'midnight-expiry','paused');assert.equal(g.state.quests.supplies.claimed,false);assert.match(g.state.schedule.reason,/周期已刷新/);
}
{
 const g=new MudGame({now:NOW,seed:31});g.state.inventory.scrap=0;g.addTaskRoute('maker');g.startSchedule();g.advance(28800,{offline:true});verify(g,'missing-material','paused');assert.equal(g.state.total.crafted,0);assert.equal(g.state.quests.maker.claimed,false);
}
{
 let g=new MudGame({now:NOW,seed:31});
 for(let day=0;day<7;day++){
  if(day)g=new MudGame({save:g.exportSave(g._time),now:NOW+day*86400000});
  g.stopSchedule();assert.equal(g.addTaskRoute('supplies').ok,true);g.startSchedule();g.advance(600,{offline:true});assert.equal(g.state.schedule.status,'done');
 }
 verify(g,'seven-fixed-UTC-day-resets');assert.equal(g.state.total.scavenges,84);assert.equal(g.state.schedule.completed,23);
 assert.equal(g.claimQuest('supplies').ok,false);assert.equal(g.claimContract('daily-supply').ok,false);
}
fs.mkdirSync('output/task-routes-20261027',{recursive:true});fs.writeFileSync('output/task-routes-20261027/audit.json',JSON.stringify(rows,null,2));
if(process.argv.includes('--write-report'))fs.writeFileSync('docs/task-routes-current.md',[
 '# 委托路线规则样本','','固定种子31；正式存档和规则接口。补给例为新角色；生产例显式准备12废料/4口粮；清剿例显式准备5级、武器护甲和补给。前三例为八小时离线读档，非自然成长或真人留存。七日例每天仅执行一次有限路线，用于验证UTC刷新及防重复，不代表七天内容量或D7。','',
 '| 场景 | 状态 | 累计完成步骤 | 搜刮 | 击杀 | 制作 | 配给余额 | 寄存待领 |','| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |',
 ...rows.map(r=>'| '+[r.name,r.status,r.steps,r.scavenges,r.kills,r.crafted,r.credits,r.waiting].join(' | ')+' |'),'','午夜跨期暂停后续旧悬赏及路线工作；材料不足保留已接任务，未伪造制作或奖励。全例生命大于0、无离线死亡、背包未超重；立即重载不重发物品或配给。七日共84轮搜刮，校园补给委托仅领奖一次，当期悬赏每期一次。余额增长仍需长期经济调节，仓储与任务自动化不是资源消耗池。','',
 '路线不自动重复，不自动补齐制作原料；日常/周常采用原有固定UTC日/周一边界。原始数据：本机output/task-routes-20261027/audit.json。',''
 ].join('\n'));
console.log(JSON.stringify({samples:rows.length,statuses:rows.map(r=>r.status),sevenDay:rows.at(-1)}));
