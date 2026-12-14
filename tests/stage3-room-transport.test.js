import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MapLoader} from '../src/ember/core/map-loader.js';
import {worldFromPixel} from '../src/ember/tiled-campus.js';
import {createRoomHost} from '../src/ember/bridge/room-host.js';
import {connectRoom} from '../src/ember/bridge/room-client.js';

const read=path=>JSON.parse(readFileSync(new URL('../public/'+path,import.meta.url)));
const dir='ember-campus/data/',config=read(dir+'maps/r277_south.json');
const manifest=read(config.source.manifest), buildings=read(config.source.buildings);
const factions=read(dir+'factions.json'),events=read(dir+'events.json');
const loadMap=playerFactionId=>MapLoader.load(config,manifest,buildings,{factions,events,playerFactionId});
const pair=['ironhearth','freeband'];
function lab(t) {
  const records=new Map();
  const store={read:id=>structuredClone(records.get(id)),write:(id,data)=>records.set(id,structuredClone(data))};
  let host;
  function boot() {
    host=createRoomHost({loadMap,store});
    const context=host;
    t.after(()=>context.close());
    return context;
  }
  function seat(auth) {
    const {port1,port2}=new MessageChannel();
    host.attach(port1);
    const client=connectRoom(port2,auth);
    t.after(()=>client.close());
    return client;
  }
  return {boot,seat,records,store};
}
function frameAt(client,tick) {
  return new Promise(resolve=>{
    const stop=client.subscribe(data=>{
      if(data.frame.meta.tick===tick) { stop();resolve(data); }
    });
  });
}
function project(id) {
  const [x,z]=worldFromPixel(...(id==='ironhearth'?[1488,1520]:[1184,912]));
  return {type:'BUILD_BLUEPRINT',payload:{blueprintId:'turret',rotation:0,pos:{x,z}}};
}
for(const factionId of pair) test(factionId+' and a separately authenticated guest can each leave, recover and resume the exact frozen board',{timeout:8000},async t=>{
  const {seat,boot,records}=lab(t);
  const host=boot(),other=pair.find(id=>id!==factionId);
  const a=seat({factionId}),one=await a.ready;
  assert.equal(one.frame.meta.started,false);
  assert.equal(one.nav.grid.length,10560);
  assert.equal(one.nav.barriers,undefined);
  const b=seat({ticket:one.invite}),two=await b.ready;
  assert.equal(two.roomId,one.roomId);
  assert.equal(two.factionId,other);
  assert.equal(two.invite,undefined);
  assert.deepEqual(Object.keys(two.frame.factions),[other]);
  assert.equal(two.frame.meta.commands,undefined);
  assert.equal((await b.invite()).ok,false);
  await assert.rejects(seat({ticket:one.invite}).ready,{code:'BAD_TICKET'});
  await assert.rejects(seat({ticket:two.ticket}).ready,{code:'SEAT_OCCUPIED'});
  assert.equal((await b.send({...project(other),factionId})).ok,false);
  assert.equal((await b.send({...project(other),actorId:factionId+'-hero'})).ok,false);
  assert.equal((await b.send({type:'SET_PAUSED',payload:{paused:true}})).ok,false);
  const response=await Promise.all([a.send(project(factionId)),b.send(project(other))]);
  assert.deepEqual(response.map(r=>r.seq),[1,1]);
  const pairFrames=Promise.all([frameAt(a,1),frameAt(b,1)]);
  host.step();
  for(const {frame,results} of await pairFrames) {
    const [id]=Object.keys(frame.factions);
    assert.equal(frame.factions[id].resources.scrap,140);
    assert.equal(results.length,1);
    assert.equal(results[0].factionId,id);
    assert.equal(results[0].structureId,id+'-built-1');
    assert.equal(Object.keys(frame.entities.structures).some(k=>k.startsWith(pair.find(n=>n!==id)+'-built-')),false);
  }
  assert.equal((await a.close()).frozen,false);
  assert.equal((await a.send(project(factionId))).ok,false);
  const running=frameAt(b,60);
  for(let n=1;n<60;n++) host.step();
  const {frame}=await running;
  assert.deepEqual(frame.meta.onlineSeats,[other]);
  assert.equal(frame.entities.structures[other+'-built-1'].powered,true);
  assert.equal((await b.close()).frozen,true);
  await host.close();
  const record=records.get(one.roomId);
  assert.equal(record.tick,60);
  assert.equal(record.online,0);
  assert.equal(record.frozen,true);
  for(const secret of [one.invite,one.ticket,two.ticket]) assert.ok(!JSON.stringify(record).includes(secret));
  const fresh=boot();
  const back=seat({ticket:two.ticket}),welcome=await back.ready;
  assert.equal(welcome.frame.meta.tick,60);
  assert.notEqual(welcome.ticket,two.ticket);
  assert.equal(welcome.factionId,other);
  await assert.rejects(seat({ticket:two.ticket}).ready,{code:'BAD_TICKET'});
  const owner=seat({ticket:one.ticket}),rejoin=await owner.ready;
  assert.equal(rejoin.frame.factions[factionId].resources.scrap,140);
  assert.equal(rejoin.frame.entities.structures[factionId+'-built-1'].powered,true);
  const later=frameAt(back,61);
  fresh.step();
  assert.equal((await later).frame.meta.tick,61);
  assert.equal((await back.close()).frozen,false);
  assert.equal((await owner.close()).frozen,true);
});
test('Replacement invitations expire independently, do not displace a live guest and cannot select another faction',{timeout:5000},async t=>{
  const {seat,boot}=lab(t);boot();
  const player=seat({factionId:'ironhearth'}),a=await player.ready;
  const invite=await player.invite();
  assert.ok(invite.ok);
  await assert.rejects(seat({ticket:a.invite}).ready,{code:'BAD_TICKET'});
  await assert.rejects(seat({ticket:invite.invite,factionId:'ironhearth'}).ready);
  const first=seat({ticket:invite.invite}),b=await first.ready;
  assert.equal((await player.invite()).ok,false);
  await first.close();
  const replacement=await player.invite();
  const contenders=[seat({ticket:replacement.invite}),seat({ticket:b.ticket})];
  const ready=await Promise.allSettled(contenders.map(client=>client.ready));
  assert.equal(ready.filter(r=>r.status==='fulfilled').length,1);
  assert.equal(ready.find(r=>r.status==='fulfilled').value.factionId,'freeband');
  await Promise.all(contenders.map(client=>client.close()));
  await player.close();
});
for(const factionId of pair) test(factionId+' remains frozen until guest admission is durable; denied rotation retains the old pass',{timeout:8000},async t=>{
  const {boot,seat,records,store}=lab(t);
  const host=boot(),a=seat({factionId}),one=await a.ready;
  const first=records.get(one.roomId),write=store.write;
  const refuse=async()=>{throw new DOMException('No room in the journal','QuotaExceededError');};
  store.write=refuse;
  await assert.rejects(seat({ticket:one.invite}).ready,{code:'ROOM_STORE'});
  for(let i=0;i<44;i++) host.step();
  store.write=write;
  await host.checkpoint();
  assert.deepEqual(records.get(one.roomId),first);
  const b=seat({ticket:one.invite}),two=await b.ready;
  assert.equal(two.frame.meta.tick,0);
  assert.equal(two.frame.meta.started,true);
  const firstTick=frameAt(a,1);
  host.step();
  assert.equal((await firstTick).frame.meta.tick,1);
  assert.equal((await b.close()).frozen,false);
  assert.equal((await b.disconnected).code,'CLOSED');
  const absent=records.get(one.roomId);
  store.write=refuse;
  await assert.rejects(seat({ticket:two.ticket}).ready,{code:'ROOM_STORE'});
  store.write=write;
  await host.checkpoint();
  assert.deepEqual(records.get(one.roomId),absent);
  const back=seat({ticket:two.ticket}),readmitted=await back.ready;
  assert.equal(readmitted.frame.meta.tick,1);
  assert.notEqual(readmitted.ticket,two.ticket);
  await back.close();
  await a.close();
});

test('Closed authority reports a lost link; a delayed final checkpoint keeps the released seats frozen',{timeout:6000},async t=>{
  const {boot,seat,records,store}=lab(t);
  const host=boot(),a=seat({factionId:'ironhearth'}),one=await a.ready;
  const b=seat({ticket:one.invite}),two=await b.ready;
  const next=frameAt(a,1);
  host.step();
  await next;
  const write=store.write;
  store.write=async()=>{throw new DOMException('No room in the journal','QuotaExceededError');};
  assert.equal((await a.close()).code,'ROOM_STORE');
  assert.equal((await a.disconnected).code,'ROOM_STORE');
  assert.equal((await b.close()).code,'ROOM_STORE');
  for(let i=0;i<44;i++) host.step();
  store.write=write;
  await host.checkpoint();
  const record=records.get(one.roomId);
  assert.equal(record.tick,1);
  assert.equal(record.frozen,true);
  assert.equal(record.online,0);
  const c=seat({ticket:two.ticket});
  assert.equal((await c.ready).frame.meta.tick,1);
  await host.close();
  assert.equal((await c.disconnected).code,'NO_CHANNEL');
  assert.equal((await c.send(project('freeband'))).code,'CLOSED');
});
