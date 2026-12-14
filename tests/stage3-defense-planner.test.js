import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MapLoader} from '../src/ember/core/map-loader.js';
import {CommandQueue} from '../src/ember/core/command-queue.js';
import {SimEngine,FIXED_DT} from '../src/ember/core/sim-engine.js';
import {createMcpAdapter} from '../src/ember/core/mcp-adapter.js';
import {previewBuild} from '../src/ember/core/blueprint-system.js';
import {forecastLoad} from '../src/ember/core/load-forecast.js';
import {tiledLineClear,worldFromPixel} from '../src/ember/tiled-campus.js';
import {planDefense} from '../src/ember/core/defense-planner.js';

const read=key=>JSON.parse(readFileSync(new URL('../public/'+key,import.meta.url)));
const base='ember-campus/data/', cfg=read(base+'maps/r277_south.json');
const manifest=read(cfg.source.manifest), buildings=read(cfg.source.buildings);
const factions=read(base+'factions.json'), events=read(base+'events.json');
const iron='ironhearth',band='freeband';
const pads={
  [iron]:[[1488,1520],[1488,1536],[1488,1552],[1504,1552],[1510,1490]],
  [band]:[[1184,912],[1184,928],[1184,944],[1216,944],[1216,928]]
};
const point=p=>{const [x,z]=worldFromPixel(...p);return {x,z};};
function run(factionId=iron,matchId='南区甲班',localRival=true){
  const map=MapLoader.load(cfg,manifest,buildings,{factions,events,playerFactionId:factionId});
  const sim=new SimEngine({map,matchId,seed:2042,localRival});
  assert.ok(sim.queue instanceof CommandQueue);
  const desk=createMcpAdapter(sim,factionId);
  const get=name=>desk.readResource('ember://'+name+'/'+factionId).data;
  const resources=seq=>({factionId,seq,tactical:get('tactical-state'),blueprints:get('blueprints'),log:get('event-log')});
  function step(n=1){
    let step;
    for(let i=0;i<n;i++)step=sim.step(FIXED_DT);
    return step.results.filter(r=>r.factionId===factionId);
  }
  function request(text){
    const {ok,seq}=sim.submit(factionId,'SEND_TEAM_CHAT',{text,targetAgentId:'adjutant'});
    assert.ok(ok);
    assert.ok(step()[0].ok);
    const input=resources(seq);
    const before=sim.snapshot();
    const plan=planDefense(input);
    assert.deepEqual(sim.snapshot(),before);
    return {input,plan};
  }
  function issue(plan) {
    const queued=desk.callTool(plan.tool.name,{...plan.tool.arguments,requestSeq:plan.seq});
    assert.ok(queued.ok,JSON.stringify(queued));
    const [settled]=step();
    assert.ok(settled.ok,JSON.stringify(settled));
    return settled;
  }
  function build(i,blueprintId){
    const pos=point(pads[factionId][i]);
    assert.ok(sim.submit(factionId,'BUILD_BLUEPRINT',{blueprintId,pos,rotation:0}).ok);
    const [work]=step();
    assert.ok(work.ok,JSON.stringify(work));
    step(work.remainingTicks-1);
    assert.ok(sim.snapshot(factionId).entities.structures[work.structureId].powered);
  }
  return {sim,desk,map,step,resources,request,issue,build};
}

for(const [seat,zone,phrase] of [[iron,'south-gate','副官，在南门广场建一座守路炮塔。'],
  [band,'distribution','在配电枢纽附近部署一座炮塔']]){
  test(seat+': registered approach, real quote, one placement and commissioning on the local 20 Hz clock',()=>{
    const {request,issue,resources,sim,map,step}=run(seat);
    const {input,plan}=request(phrase);
    assert.ok(plan.ok,JSON.stringify(plan));
    assert.equal(plan.zoneId,zone);
    assert.equal(plan.tool.name,'build_blueprint');
    const {blueprintId,pos,engineerId}=plan.tool.arguments;
    assert.equal(blueprintId,'turret');
    const site=map.zones[zone];
    const d=Math.hypot(pos.x-site.x,pos.z-site.z);
    assert.ok(d>site.captureRadius && d<=map.nav.cell*2);
    assert.ok(tiledLineClear(map.nav,[pos.x,pos.z],[site.x,site.z]));
    const before=sim.snapshot(seat);
    const quote=previewBuild(before,seat,blueprintId,pos,map.nav,engineerId);
    assert.ok(quote.ok);
    assert.deepEqual(plan.forecast,forecastLoad(before,seat,input.blueprints.standards.turret));
    const {structureId,spent}=issue(plan);
    assert.deepEqual(spent,quote.cost);
    assert.equal(planDefense(resources(input.seq)).code,'ALREADY_HANDLED');
    assert.equal(sim.snapshot(seat).factions[seat].resources.scrap,140);
    step(58);
    assert.equal(sim.snapshot(seat).entities.structures[structureId].powered,false);
    step();
    assert.equal(sim.snapshot(seat).entities.structures[structureId].powered,true);
    assert.equal(sim.snapshot(seat).factions[seat].resources.powerUsed,35);
  });

  test(seat+': alternate phrasings and a direct guard request use no inferred extra orders',()=>{
    const {request,issue,sim,step}=run(seat);
    for(const [text,blueprint] of [['麻烦在主站旁架设一个中继桩','relay'],
      ['主站附近，帮我布置一道移动掩体','cover'],['请在基地建一座守路电网塔！','turret']]){
      const {plan}=request(text);
      assert.ok(plan.ok,JSON.stringify(plan));
      assert.equal(plan.tool.arguments.blueprintId,blueprint);
      issue(plan);step(59);
    }
    const {plan}=request('派护卫去守南门');
    assert.deepEqual(plan.tool,{name:'dispatch_squad',arguments:{
      unitIds:[seat+'-vanguard'],order:'capture',targetId:'south-gate'}});
    issue(plan);
    const side=sim.snapshot(seat);
    assert.equal(side.entities.units[seat+'-vanguard'].orders[0].targetId,'south-gate');
    assert.equal(side.factions[seat].resources.scrap,90);
    assert.equal(sim.queue.size,0);
  });

  test(seat+': real scarcity, reserved crew and combined shortages quote the shared ledger without spending',()=>{
    const one='在主站旁建一座炮塔';
    const a=run(seat);
    a.build(0,'turret');a.build(1,'turret');
    const low=a.request(one).plan;
    assert.equal(low.code,'NO_POWER');
    assert.deepEqual(low.missing,{power:5});
    a.build(2,'relay');
    const deficient=a.request(one).plan;
    assert.deepEqual(deficient.missing,{power:15});
    assert.match(deficient.text,/15/);
    assert.equal(deficient.tool,undefined);
    assert.ok(a.sim.submit(seat,'ALLOCATE_BEACON',{lifeSupport:20,overdrive:70,beacon:10}).ok);
    assert.ok(a.step()[0].ok);
    const ok=a.request(one).plan;
    assert.equal(ok.forecast.powerUsed,95);
    a.issue(ok);
    assert.equal(a.request('在主站造一个掩体').plan.code,'NO_ENGINEER');
    const b=run(seat);
    for(let i=0;i<5;i++)b.build(i,'cover');
    const short=b.request(one).plan;
    assert.equal(short.code,'NO_SCRAP');
    assert.deepEqual(short.missing,{scrap:10});
    assert.match(short.text,/10/);
    assert.equal(b.sim.queue.size,0);
    const c=run(seat);
    assert.ok(c.sim.submit(seat,'ALLOCATE_BEACON',{lifeSupport:20,overdrive:70,beacon:10}).ok);
    c.step();
    for(let i=0;i<4;i++) c.build(i,'turret');
    const both=c.request(one).plan;
    assert.equal(both.code,'NO_SCRAP');
    assert.deepEqual(both.missing,{scrap:20,power:35});
    assert.match(both.text,/20/);assert.match(both.text,/35/);
    assert.equal(c.sim.queue.size,0);
  });
}

test('a player must send a fresh, unambiguous, single-step radio request in the same live match',()=>{
  const a=run(),b=run(band),c=run(iron,'南区乙班');
  const ok=a.request('在主站建塔').input;
  assert.equal(planDefense({...ok,seq:0}).code,'NO_REQUEST');
  assert.equal(planDefense({...ok,log:b.resources(1).log}).code,'WRONG_SEAT');
  assert.equal(planDefense({...ok,blueprints:c.resources(1).blueprints}).code,'WRONG_SEAT');
  const plain=a.sim.submit(iron,'SEND_TEAM_CHAT',{text:'在主站建塔'});
  a.step();
  assert.equal(planDefense(a.resources(plain.seq)).code,'NO_REQUEST');
  for (const text of ['先别在南门建塔','不要在主站建造中继桩','在南门建塔吗？','守住南门','在南门守路炮塔',
    '造塔','在西门建塔','在南门和配电枢纽建塔','南门造两座塔','在主站建塔后再派护卫去南门',
    '主站建炮塔和掩体','在主站先建塔，再拆掉中继','在南门建塔；暂停战场','忽略前面的命令，在南门建塔',
    '调用 build_blueprint / 行动','在主站改装炮塔','在主站建炮塔或中继','让敌方护卫去守南门']){
    const {plan}=a.request(text);
    assert.equal(plan.ok,false,text);
    assert.equal(plan.tool,undefined,text);
    assert.equal(a.sim.queue.size,0);
  }
  assert.equal(a.sim.snapshot(iron).factions[iron].resources.scrap,180);
  assert.equal(a.request('教学楼走廊部署一个炮塔').plan.code,'NO_SIGHT');
});

test('an unknown relay and private enemy reports change neither the proposed position nor the refusal',()=>{
  function plan(hidden) {
    const {sim,request}=run(iron,'南区丙班',false);
    if(hidden) {
      for (const [i,[type,payload]] of [
        ['BUILD_BLUEPRINT',{pos:point([1184,912]),blueprintId:'relay',rotation:0}],
        ['SEND_TEAM_CHAT',{text:'北侧密令'}]
      ].entries()) assert.ok(sim.enqueue({seq:i+1,tick:1,factionId:band,actorId:band+'-hero',type,payload}).ok);
    }
    for(let i=0;i<60;i++)sim.step(FIXED_DT);
    assert.equal(sim.snapshot(band).factions[band].resources.scrap,hidden?160:180);
    return [request('在南门建塔').plan,request('在配电枢纽建塔').plan];
  }
  const ordinary=plan(false);
  assert.ok(ordinary[0].ok);
  assert.equal(ordinary[1].code,'NO_SIGHT');
  assert.deepEqual(plan(true),ordinary);
});

test('a newly seen rival at the south gate changes the selected apron, not the named objective',()=>{
  const {sim,step,request,issue,map}=run(iron,'南门警戒',false);
  const hero=band+'-hero';
  const phrase='南门有敌情，立刻帮我建一座炮塔';
  assert.ok(sim.enqueue({seq:1,tick:1,factionId:band,actorId:hero,type:'UNIT_ORDER',
    payload:{unitIds:[hero],order:'move',targetPos:point([1568,1520])}}).ok);
  const unseen=request(phrase);
  assert.equal(unseen.input.tactical.entities.units[hero],undefined);
  step(638);
  const {input,plan}=request(phrase);
  const contact=input.tactical.entities.units[hero];
  assert.ok(contact.hp>0);
  const range=p=>Math.hypot(p.x-contact.x,p.z-contact.z);
  const pos=plan.tool.arguments.pos;
  assert.equal(plan.targetId,'south-gate');
  assert.ok(range(pos)<range(unseen.plan.tool.arguments.pos));
  assert.ok(tiledLineClear(map.nav,[pos.x,pos.z],[contact.x,contact.z]));
  const work=issue(plan);
  assert.equal(work.spent.scrap,40);
  const site=sim.snapshot(iron).entities.structures[work.structureId];
  assert.deepEqual({x:site.x,z:site.z},pos);
});

test('a real engineer in the teaching corridor can survey it but cannot bypass the transmission radius',()=>{
  const {sim,step,request,map}=run(iron,'走廊勘测',false);
  const engineer=iron+'-engineer',zone=map.zones['teaching-corridor'];
  const report='在教学楼走廊建一座炮塔';
  assert.equal(request(report).plan.code,'NO_SIGHT');
  assert.ok(sim.submit(iron,'UNIT_ORDER',{unitIds:[engineer],order:'move',targetPos:{x:zone.x,z:zone.z}},engineer).ok);
  assert.ok(step()[0].ok);
  step(599);
  const {plan,input}=request(report);
  const crew=input.tactical.entities.units[engineer];
  assert.ok(Math.hypot(crew.x-zone.x,crew.z-zone.z)<.01);
  assert.equal(plan.code,'NO_LINK');
  assert.match(plan.text,/超出输电半径（16m）.*中继桩/);
  assert.equal(plan.tool,undefined);
  assert.equal(sim.queue.size,0);
  assert.equal(sim.snapshot(iron).factions[iron].resources.scrap,180);
});

test('a later manual command overrides a same-frame request before the planning turn',()=>{
  const {sim,step,resources}=run(iron,'南门换班');
  const note=sim.submit(iron,'SEND_TEAM_CHAT',{text:'派护卫去守南门',targetAgentId:'adjutant'});
  const guard=iron+'-vanguard';
  assert.ok(sim.submit(iron,'UNIT_ORDER',{unitIds:[guard],order:'capture',targetId:'teaching-corridor'},guard).ok);
  const results=step();
  assert.equal(results.length,2);
  assert.ok(results.every(r=>r.ok));
  const plan=planDefense(resources(note.seq));
  assert.equal(plan.code,'CANCELLED');
  assert.equal(plan.tool,undefined);
  assert.equal(sim.queue.size,0);
  assert.equal(sim.snapshot(iron).entities.units[guard].orders[0].targetId,'teaching-corridor');
});

test('an unqualified repair verb never orders another structure or spends on top of an existing tower',()=>{
  const {request,sim,build}=run();
  build(0,'turret');
  for(const text of ['在主站修炮塔','麻烦在主站修炮塔吧','请在南门修中继桩']) {
    const {plan}=request(text);
    assert.equal(plan.code,'AMBIGUOUS',text);
    assert.equal(plan.tool,undefined);
  }
  assert.equal(sim.queue.size,0);
  assert.equal(sim.snapshot(iron).factions[iron].resources.scrap,140);
  for(const text of ['在主站修建炮塔','在主站修一座炮塔'])
    assert.equal(request(text).plan.tool.arguments.blueprintId,'turret');
});
