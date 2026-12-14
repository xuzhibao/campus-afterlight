import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MapLoader} from '../src/ember/core/map-loader.js';
import {SimEngine,FIXED_DT} from '../src/ember/core/sim-engine.js';
import {connectMCP,installMCP} from '../src/ember/bridge/mcp-channel.js';
import {createDutyController} from '../src/ember/bridge/duty-controller.js';
import {defenseDesk} from '../src/ember/ui/defense-desk.js';
import {commandPort} from '../src/ember/ui/orders.js';

const json=path=>JSON.parse(readFileSync(new URL('../public/'+path,import.meta.url)));
const data='ember-campus/data/',config=json(data+'maps/r277_south.json');
const world=json(config.source.manifest),buildings=json(config.source.buildings);
const factions=json(data+'factions.json'),events=json(data+'events.json');

function station(t,sim,id) {
  const frame=()=>sim.snapshot(id);
  const connect=()=>{
    const {port1,port2}=new MessageChannel();
    return connectMCP(port2,installMCP(sim,port1,id));
  };
  const client=createDutyController({connect,factionId:id,matchId:frame().meta.matchId});
  t.after(client.close);
  const submit=({type,payload,actorId})=>sim.submit(id,type,payload,actorId);
  const desk=defenseDesk({client,factionId:id,frame,submit}),messages=[];
  const port=commandPort(frame,id,desk.submit,note=>messages.push(note));
  function step() {
    const own=sim.step(FIXED_DT).results.filter(row=>row.factionId===id);
    port.receive(own);
    return desk.settle(own);
  }
  return {frame,step,request:port.request,ready:client.ready,queued:desk.queued};
}

for(const id of ['freeband','ironhearth']) test(id+': a held patrol supersedes only earlier radio requests, including after a reload',async t=>{
  const map=MapLoader.load(config,world,buildings,{factions,events,playerFactionId:id});
  for(const playerLast of [true,false]) {
    const sim=new SimEngine({map,seed:1054,localRival:true});
    const live=station(t,sim,id),guard=id+'-vanguard';
    await live.ready;
    assert.ok(live.request('SET_PAUSED',{paused:true}).ok);
    await live.step();
    const ask=()=>live.request('SEND_TEAM_CHAT',{targetAgentId:'adjutant',text:'副官，在主站旁建一座守路炮塔'});
    const patrol=()=>live.request('UNIT_ORDER',{unitIds:[guard],order:'capture',targetId:'teaching-corridor'});
    const actions=playerLast?[ask(),patrol()]:[patrol(),ask()];
    assert.ok(actions.every(entry=>entry.ok));
    const request=actions[playerLast?0:1];
    await live.step();
    const held=sim.freezeSession();
    const restored=SimEngine.importSession(held,{map,localRival:true});
    assert.ok(restored.ok,restored.code);
    assert.equal(restored.engine.exportSession(),held);
    const copy=station(t,restored.engine,id);
    await copy.ready;
    for(const desk of [live,copy]) {
      assert.equal(desk.queued(),request.seq);
      assert.equal(desk.frame().meta.commands,undefined);
      assert.ok(desk.request('SET_PAUSED',{paused:false}).ok);
      await desk.step();
      assert.equal(desk.queued(),undefined);
      for(let i=0;i<60;i++) await desk.step();
      const {entities,factions}=desk.frame();
      assert.equal(entities.units[guard].orders[0].targetId,'teaching-corridor');
      assert.equal(factions[id].resources.scrap,playerLast?180:140);
      const towers=Object.values(entities.structures).filter(b=>b.kind==='turret' && b.powered);
      assert.equal(towers.length,playerLast?0:1);
    }
    assert.equal(sim.exportSession(),restored.engine.exportSession());
  }
});
