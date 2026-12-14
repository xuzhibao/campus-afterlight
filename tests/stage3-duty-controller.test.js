import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {worldFromPixel} from '../src/ember/tiled-campus.js';
import {MapLoader} from '../src/ember/core/map-loader.js';
import {SimEngine,FIXED_DT} from '../src/ember/core/sim-engine.js';
import {installMCP,connectMCP} from '../src/ember/bridge/mcp-channel.js';
import {createDutyController} from '../src/ember/bridge/duty-controller.js';

const read=file=>JSON.parse(readFileSync(new URL('../public/'+file,import.meta.url)));
const dir='ember-campus/data/', config=read(dir+'maps/r277_south.json');
const manifest=read(config.source.manifest), buildings=read(config.source.buildings);
const factions=read(dir+'factions.json'), events=read(dir+'events.json');
const tower='在主站旁建一座守路炮塔', defend='派护卫去守南门';

// Both endpoints and the engine are real. A physical relay may hold exactly
// one unmodified response frame, without generating a single game response.
async function field(t,hold,seat='ironhearth',matchId) {
  const map=MapLoader.load(config,manifest,buildings,{factions,events,playerFactionId:seat});
  const sim=new SimEngine({map,seed:1,localRival:true});
  const frame=()=>sim.snapshot(seat), log=()=>frame().factions[seat].eventLog;
  const scrap=()=>frame().factions[seat].resources.scrap;
  const step=(n=1)=>{for(let i=0;i<n;i++) sim.step(FIXED_DT);};
  const chat=text=>{
    const result=sim.submit(seat,'SEND_TEAM_CHAT',{text,targetAgentId:'adjutant'});
    assert.ok(result.ok);
    step();
    assert.equal(log().at(-1).seq,result.seq);
    return result.seq;
  };
  const sent=[], transitions=[];
  let parked,release,withheld=false;
  const held=new Promise(resolve=>{parked=resolve;});
  function connect(mode) {
    const front=new MessageChannel(), back=new MessageChannel(), decode=new TextDecoder();
    const stop=installMCP(sim,back.port1,seat);
    let holdId;
    front.port1.onmessage=({data})=>{
      const {method,id,params}=JSON.parse(decode.decode(data));
      sent.push({mode,method,params});
      if (!withheld && mode==='primary' && method===hold) {
        holdId=id;
        withheld=true;
      }
      back.port2.postMessage(data);
    };
    back.port2.onmessage=({data})=>{
      if (JSON.parse(decode.decode(data)).id===holdId) {
        release=()=>front.port1.postMessage(data);
        parked();
      } else front.port1.postMessage(data);
    };
    t.after(()=>{front.port1.close();back.port2.close();stop();});
    return connectMCP(front.port2);
  }
  const controller=createDutyController({connect,factionId:seat,matchId:matchId??frame().meta.matchId,
    onChange:s=>transitions.push(s)});
  t.after(controller.close);
  await controller.ready;
  const writes=()=>sent.filter(r=>r.method==='tools/call');
  return {sim,controller,chat,step,frame,log,scrap,writes,sent,held,release:()=>release(),transitions};
}

for(const faction of Object.keys(factions.factions)) test(faction+' primary reads the three scoped resources; field and radio share a single paid construction',async t=>{
  const {sim,controller,chat,step,log,scrap,writes,sent,frame}=await field(t,null,faction);
  const seq=chat(tower);
  const result=await controller.turn(seq);
  assert.equal(result.code,'QUEUED');
  assert.equal(result.mode,'primary');
  assert.equal(result.receipt.seq,seq+1);
  assert.equal(sim.queue.size,1);
  assert.equal(scrap(),180);
  const reads=sent.filter(r=>r.method==='resources/read').map(r=>r.params.uri);
  for(const name of ['tactical-state','blueprints','event-log']) assert.ok(reads.includes('ember://'+name+'/'+faction));
  assert.equal(writes().length,1);
  assert.equal(writes()[0].params.arguments.requestSeq,seq);
  assert.equal(log()[0].dispatch.status,'pending');
  step();
  const {dispatch}=log()[0];
  assert.equal(dispatch.status,'accepted');
  assert.equal(scrap(),140);
  step(59);
  assert.equal(frame().entities.structures[dispatch.structureId].powered,true);
  assert.equal((await controller.turn(seq)).code,'ALREADY_HANDLED');
  assert.equal(writes().length,1);
});

test('A lost read crosses 2 s. Local duty re-surveys, posts the requested patrol and ignores the late primary answer',{timeout:8000},async t=>{
  const {controller,chat,step,frame,held,release,writes,sent,transitions}=await field(t,'resources/read');
  const seq=chat(defend), start=Date.now();
  const pending=controller.turn(seq);
  await held;
  assert.equal(controller.state().busy,true);
  assert.equal((await controller.turn(seq)).code,'BUSY');
  step(40);
  const result=await pending;
  assert.ok(Date.now()-start>=1990);
  assert.equal(result.code,'QUEUED');
  assert.equal(result.mode,'local');
  assert.equal(controller.state().reason,'TIMEOUT');
  assert.ok(transitions.some(s=>s.status==='late'));
  assert.equal(sent.filter(r=>r.method==='resources/read' && r.mode==='local').length,3);
  assert.equal(writes()[0].mode,'local');
  assert.equal(writes()[0].params.name,'dispatch_squad');
  step();
  assert.equal(frame().entities.units['ironhearth-vanguard'].orders[0].targetId,'south-gate');
  await controller.reconnect();
  release();
  await controller.request('resources/list');
  assert.equal(controller.state().status,'live');
  assert.equal(writes().length,1);
});

test('Lost write acknowledgement is reconciled from the journal, never replayed after the crew began',{timeout:8000},async t=>{
  const {controller,chat,step,log,scrap,held,release,writes,frame}=await field(t,'tools/call');
  const seq=chat(tower), pending=controller.turn(seq);
  await held;
  assert.equal(controller.cancel(),false);
  step();
  assert.equal(scrap(),140);
  const result=await pending;
  assert.equal(result.code,'RECOVERED');
  assert.deepEqual(result.dispatch,log()[0].dispatch);
  assert.equal(result.dispatch.status,'accepted');
  release();
  step(59);
  assert.ok(frame().entities.structures[result.dispatch.structureId].powered);
  assert.equal(scrap(),140);
  assert.equal(writes().length,1);
  assert.equal(writes()[0].mode,'primary');
});

test('Explicit disconnection during survey hands the job to local duty once; reconnection never replays history',async t=>{
  const {controller,chat,held,writes,release,scrap,step}=await field(t,'resources/read');
  const pending=controller.turn(chat(tower));
  await held;
  await controller.disconnect();
  assert.equal((await pending).mode,'local');
  release();
  step();
  assert.equal(scrap(),140);
  await controller.reconnect();
  assert.equal(controller.state().status,'live');
  assert.equal(writes().length,1);
});

test('Player intervention withdraws an unsent plan. A closed session cannot be revived by a late frame',async t=>{
  const {controller,chat,step,held,release,writes,scrap}=await field(t,'resources/read');
  const pending=controller.turn(chat(tower));
  await held;
  assert.equal(controller.cancel(),true);
  assert.equal((await pending).code,'CANCELLED');
  controller.close();
  release();
  step(60);
  assert.equal(scrap(),180);
  assert.equal(writes().length,0);
  assert.equal((await controller.turn(1)).code,'CLOSED');
  await assert.rejects(controller.reconnect(),{code:'CLOSED'});
});

test('Local duty reports a real 5-point power shortfall via one bound transmission; no phantom third crew',async t=>{
  const {controller,chat,sim,log,step,scrap,writes}=await field(t);
  for(const row of [1520,1536]) {
    const [x,z]=worldFromPixel(1488,row);
    assert.ok(sim.submit('ironhearth','BUILD_BLUEPRINT',{blueprintId:'turret',pos:{x,z},rotation:0}).ok);
    step(60);
  }
  assert.equal(scrap(),100);
  await controller.disconnect();
  const seq=chat(tower);
  const response=await controller.turn(seq);
  assert.equal(response.code,'NO_POWER');
  assert.deepEqual(response.missing,{power:5});
  assert.ok(response.reply.ok);
  assert.equal(writes()[0].params.name,'send_team_chat');
  step();
  const message=log().at(-1);
  assert.equal(message.requestSeq,seq);
  assert.equal(message.kind,'alert');
  assert.match(message.text,/缺 5/);
  assert.equal(scrap(),100);
  await controller.reconnect();
  assert.equal((await controller.turn(seq)).code,'ALREADY_HANDLED');
  assert.equal(writes().length,1);
});

test('An authentic survey from a different match never becomes an order or a reply',async t=>{
  const {controller,chat,writes}=await field(t,null,'freeband','另一局');
  const seq=chat(tower);
  assert.equal((await controller.turn(seq)).code,'SCOPE_MISMATCH');
  assert.equal(writes().length,0);
});

test('The new duty line stays silent on a patrol order already reclaimed by the commander',async t=>{
  const {controller,sim,chat,writes,log,step,scrap}=await field(t);
  const seq=chat(tower);
  const patrol=sim.submit('ironhearth','UNIT_ORDER',{
    unitIds:['ironhearth-vanguard'],order:'capture',targetId:'teaching-corridor'
  });
  assert.ok(patrol.ok);
  step();
  assert.equal(log()[0].superseded,true);
  await controller.disconnect();
  assert.equal((await controller.turn(seq)).code,'CANCELLED');
  assert.equal(writes().length,0);
  assert.equal(scrap(),180);
});
