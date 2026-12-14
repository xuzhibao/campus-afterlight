import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MapLoader} from '../src/ember/core/map-loader.js';
import {CommandQueue} from '../src/ember/core/command-queue.js';
import {SimEngine,FIXED_DT} from '../src/ember/core/sim-engine.js';
import {installMCP,connectMCP} from '../src/ember/bridge/mcp-channel.js';
import {createDutyController} from '../src/ember/bridge/duty-controller.js';
import {commandPort} from '../src/ember/ui/orders.js';
import {defenseDesk,defenseTicket} from '../src/ember/ui/defense-desk.js';

const read=path=>JSON.parse(readFileSync(new URL('../public/'+path,import.meta.url)));
const folder='ember-campus/data/', config=read(folder+'maps/r277_south.json');
const world=read(config.source.manifest), buildings=read(config.source.buildings);
const factions=read(folder+'factions.json'), events=read(folder+'events.json');
const loadMap=playerFactionId=>MapLoader.load(config,world,buildings,{factions,events,playerFactionId});
const task='主站旁建一座守路炮塔';

function field(t,seat,engine=new SimEngine({map:loadMap(seat),seed:1,localRival:true})) {
  assert.ok(engine.queue instanceof CommandQueue);
  const snapshot=()=>engine.snapshot(seat);
  const connections=[];
  function connect(mode) {
    const {port1,port2}=new MessageChannel();
    connections.push(mode);
    return connectMCP(port2,installMCP(engine,port1,seat));
  }
  const client=createDutyController({connect,factionId:seat,matchId:snapshot().meta.matchId});
  t.after(()=>client.close());
  const desk=defenseDesk({client,factionId:seat,frame:snapshot,
    submit:({type,payload,actorId})=>engine.submit(seat,type,payload,actorId)});
  const radio=[];
  const port=commandPort(snapshot,seat,desk.submit,text=>radio.push(text));
  const side=()=>snapshot().factions[seat];
  const post=(text,task=false)=>port.request('SEND_TEAM_CHAT',task ? {text,targetAgentId:'adjutant'} : {text});
  const project=()=>{
    const {results}=engine.step(FIXED_DT);
    const own=results.filter(result=>result.factionId===seat);
    port.receive(own);
    return desk.settle(own);
  };
  const ticket=()=>defenseTicket(snapshot(),seat);
  return {engine,snapshot,project,post,ticket,side,client,connections,desk,port,radio};
}

for(const seat of ['ironhearth','freeband']) {
  test(seat+' field: normal traffic is inert; only an explicit fresh request earns a work order and a commissioned readout',async t=>{
    const f=field(t,seat);
    await f.client.ready;
    f.post(task);
    assert.equal(f.project(),undefined);
    assert.equal(f.side().eventLog[0].targetAgentId,undefined);
    assert.equal(f.ticket(),null);
    assert.equal(f.engine.queue.size,0);
    const order=f.post(task,true);
    assert.ok(order.ok);
    assert.equal(f.desk.queued(),order.seq);
    const turn=f.project();
    assert.ok(turn instanceof Promise);
    await turn;
    assert.equal(f.side().resources.scrap,180);
    assert.equal(f.ticket().stage,'queued');
    f.project();
    assert.equal(f.side().resources.scrap,140);
    assert.equal(f.ticket().stage,'building');
    const queued=f.side().eventLog.find(e=>e.seq===order.seq);
    const site=()=>f.snapshot().entities.structures[queued.dispatch.structureId];
    assert.equal(queued.dispatch.status,'accepted');
    assert.equal(queued.dispatch.spent.scrap,40);
    assert.equal(site().construction.totalTicks,60);
    assert.equal(f.side().resources.powerUsed,10);
    for(let i=0;i<60;i++) f.project();
    assert.equal(f.ticket().stage,'online');
    assert.equal(f.side().resources.powerUsed,35);
    assert.equal(site().powered,true);
    assert.equal(f.side().resources.scrap,140);
    assert.equal(f.desk.settle([]),undefined);
    assert.equal(f.engine.queue.size,0);
    assert.deepEqual(f.connections,['primary']);
  });
}

test('the operator can override the pending request before the first tool packet, without interrupting a commissioned job',async t=>{
  const f=field(t,'ironhearth');
  await f.client.ready;
  f.post(task,true);
  const turn=f.project();
  const engineer=Object.values(f.snapshot().entities.units).find(u=>u.kind==='engineer');
  const order=f.port.request('UNIT_ORDER',{unitIds:[engineer.id],order:'capture',targetId:'south-gate'});
  assert.ok(order.ok);
  await turn;
  for(let i=0;i<5;i++) f.project();
  assert.equal(f.side().resources.scrap,180);
  assert.ok(!f.side().eventLog.some(e=>e.type==='BUILD_BLUEPRINT'));
  assert.equal(f.engine.queue.size,0);
});

test('a paused order wakes once on resume, a reopened log cannot issue the same order again',async t=>{
  const a=field(t,'freeband');
  await a.client.ready;
  a.port.request('SET_PAUSED',{paused:true});
  a.project();
  a.post(task,true);
  assert.equal(a.project(),undefined);
  assert.equal(a.side().eventLog.length,0);
  const revive=original=>{
    const resumed=SimEngine.importSession(original.engine.freezeSession(),{map:loadMap('freeband'),localRival:true});
    assert.ok(resumed.ok);
    return field(t,'freeband',resumed.engine);
  };
  const b=revive(a);
  await b.client.ready;
  b.port.request('SET_PAUSED',{paused:false});
  await b.project();
  b.project();
  assert.equal(b.side().resources.scrap,140);
  const c=revive(b);
  await c.client.ready;
  c.port.request('SET_PAUSED',{paused:false});
  for(let i=0;i<62;i++) assert.equal(c.project(),undefined);
  assert.equal(c.side().resources.scrap,140);
  assert.equal(c.ticket().stage,'online');
  assert.equal(c.side().eventLog.filter(e=>e.type==='BUILD_BLUEPRINT').length,1);
});

test('a duty switch keeps the real site and refuses a further 25 points when the grid has only 10 left',async t=>{
  const f=field(t,'ironhearth');
  await f.client.ready;
  async function order(text) {
    const sent=f.post(text,true);
    assert.ok(sent.ok);
    const result=await f.project();
    assert.equal(f.ticket().stage,'queued');
    f.project();
    return result;
  }
  assert.equal((await order(task)).mode,'primary');
  await f.client.disconnect();
  assert.equal(f.client.state().mode,'local');
  assert.equal(f.ticket().stage,'building');
  for(let i=0;i<60;i++) f.project();
  for(const ask of [task,'麻烦在主站旁架设一个中继桩']) {
    const result=await order(ask);
    assert.equal(result.mode,'local');
    assert.equal(result.code,'QUEUED');
    for(let i=0;i<60;i++) f.project();
    assert.equal(f.ticket().stage,'online');
  }
  const {resources}=f.side();
  assert.deepEqual([resources.powerUsed,resources.powerProduced,resources.scrap],[70,80,80]);
  const denied=await order(task);
  assert.equal(denied.code,'NO_POWER');
  assert.equal(f.ticket().stage,'alert');
  assert.equal(f.side().eventLog.at(-1).kind,'alert');
  assert.match(f.side().eventLog.at(-1).text,/缺 15 点.*配电枢纽/);
  assert.deepEqual(f.side().resources,resources);
  await f.client.reconnect();
  assert.deepEqual(f.connections,['primary','local','primary']);
  assert.equal(f.engine.queue.size,0);
  assert.equal(f.side().eventLog.filter(e=>e.type==='BUILD_BLUEPRINT').length,3);
});
