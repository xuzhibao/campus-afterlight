import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MapLoader} from '../src/ember/core/map-loader.js';
import {createRoomHost} from '../src/ember/bridge/room-host.js';
import {connectRoom} from '../src/ember/bridge/room-client.js';

const json=path=>JSON.parse(readFileSync(new URL('../public/'+path,import.meta.url)));
const folder='ember-campus/data/',config=json(folder+'maps/r277_south.json');
const world=json(config.source.manifest),buildings=json(config.source.buildings);
const factions=json(folder+'factions.json'),events=json(folder+'events.json');
const loadMap=playerFactionId=>MapLoader.load(config,world,buildings,{playerFactionId,factions,events});
const sides=['ironhearth','freeband'];

function table(t) {
  const disk=new Map(),ports=[];
  const store={read:id=>structuredClone(disk.get(id)),write:(id,row)=>disk.set(id,structuredClone(row))};
  let host=createRoomHost({loadMap,store});
  t.after(async()=>{
    await host.close();
    for(const port of ports) port.close();
  });
  async function enter(auth) {
    const {port1,port2}=new MessageChannel();
    ports.push(port1,port2);
    host.attach(port1);
    const client=connectRoom(port2,auth);
    const {factionId:id,ticket,invite,frame}=await client.ready;
    const awaiting=new Set();
    let latest=frame;
    client.subscribe(({frame})=>{
      latest=frame;
      for(const check of awaiting) check();
    });
    const until=predicate=>new Promise(resolve=>{
      const check=()=>{
        if(predicate(latest.meta)) { awaiting.delete(check); resolve(); }
      };
      awaiting.add(check);
      check();
    });
    // Drop the actual port without asking the authority to release the seat.
    return {id,ticket,invite,client,until,view:()=>latest,drop:()=>port2.close()};
  }
  async function run(peer,to) {
    const arrived=peer.until(meta=>meta.tick===to);
    for(let i=peer.view().meta.tick;i<to;i++) host.step();
    await arrived;
    assert.deepEqual(Object.keys(peer.view().factions),[peer.id]);
  }
  async function coldStart() {
    await host.close();
    host=createRoomHost({loadMap,store});
  }
  return {enter,run,coldStart};
}
const base=p=>p.view().map.powerGraph.nodes.find(n=>n.home&&n.factionId===p.id);
const guard=p=>p.view().entities.units[p.id+'-vanguard'];
const ledger=p=>p.view().factions[p.id];
const log=(p,type)=>ledger(p).eventLog.filter(e=>e.type===type);
const tower=p=>Object.values(p.view().entities.structures).filter(s=>s.kind==='turret'&&s.factionId===p.id);
async function disconnect(lost,online) {
  await online.until(m=>m.onlineSeats.length===2);
  lost.drop();
  await online.until(m=>m.onlineSeats.length===1);
  assert.deepEqual(online.view().meta.onlineSeats,[online.id]);
}
async function redirect(peer) {
  const ack=await peer.client.send({type:'UNIT_ORDER',payload:{
    unitIds:[peer.id+'-vanguard'],order:'capture',targetId:'teaching-corridor'
  }});
  assert.ok(ack.ok,ack.code);
}

for(const factionId of sides) {
  test(factionId+': a broken host port brings the guard home; the returning player redirects it',{timeout:60000},async t=>{
    const {enter,run}=table(t);
    const host=await enter({factionId}),guest=await enter({ticket:host.invite});
    const {x,z}=base(host);
    assert.notDeepEqual([guard(host).x,guard(host).z],[x,z]);
    await disconnect(host,guest);
    await run(guest,160);
    const returned=await enter({ticket:host.ticket});
    assert.equal(returned.view().meta.tick,160);
    assert.deepEqual([guard(returned).x,guard(returned).z],[x,z]);
    assert.equal(log(returned,'UNIT_ORDER').length,1);
    assert.equal(log(returned,'UNIT_ORDER')[0].caretaker,true);
    assert.equal(ledger(returned).resources.scrap,180);
    await redirect(returned);
    await run(returned,245);
    assert.equal(guard(returned).orders[0].targetId,'teaching-corridor');
    assert.equal(log(returned,'UNIT_ORDER').length,2);
  });

  test(factionId+': a guest loses the port under pressure; the paid site survives a cold room restart',{timeout:60000},async t=>{
    const {enter,run,coldStart}=table(t);
    const host=await enter({factionId}),guest=await enter({ticket:host.invite});
    const {x,z}=base(guest),actorId=host.id+'-hero';
    const order=await host.client.send({type:'UNIT_ORDER',actorId,payload:{
      order:'move',unitIds:[actorId],targetPos:{x,z}
    }});
    assert.ok(order.ok,order.code);
    await run(guest,640);
    assert.ok(guest.view().entities.units[actorId]?.hp>0);
    assert.equal(ledger(guest).resources.scrap,180);
    await disconnect(guest,host);
    await run(host,665);
    assert.equal((await host.client.close()).frozen,true);
    await coldStart();
    const returned=await enter({ticket:guest.ticket});
    assert.equal(returned.view().meta.tick,665);
    assert.equal(ledger(returned).resources.scrap,140);
    assert.equal(log(returned,'BUILD_BLUEPRINT').length,1);
    assert.equal(log(returned,'BUILD_BLUEPRINT')[0].caretaker,true);
    const [built]=tower(returned);
    assert.equal(built.construction.remainingTicks,35);
    await enter({ticket:host.ticket});
    await redirect(returned);
    await run(returned,700);
    assert.deepEqual(tower(returned).map(s=>[s.id,s.powered]),[[built.id,true]]);
    assert.equal(ledger(returned).resources.scrap,140);
    assert.equal(log(returned,'COMMISSIONED').length,1);
    assert.equal(guard(returned).orders[0].targetId,'teaching-corridor');
  });
}
