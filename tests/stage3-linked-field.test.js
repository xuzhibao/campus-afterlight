import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MapLoader} from '../src/ember/core/map-loader.js';
import {worldFromPixel} from '../src/ember/tiled-campus.js';
import {createRoomHost} from '../src/ember/bridge/room-host.js';
import {connectRoom} from '../src/ember/bridge/room-client.js';
import {commandPort} from '../src/ember/ui/orders.js';

const read=path=>JSON.parse(readFileSync(new URL('../public/'+path,import.meta.url)));
const dir='ember-campus/data/',cfg=read(dir+'maps/r277_south.json');
const manifest=read(cfg.source.manifest),buildings=read(cfg.source.buildings);
const factions=read(dir+'factions.json'),events=read(dir+'events.json');
const loadMap=playerFactionId=>MapLoader.load(cfg,manifest,buildings,{factions,events,playerFactionId});

for(const seat of ['ironhearth','freeband']) test(seat+' orders await private channel receipts and never invent a charge or another seat’s reply',async t=>{
  const files=new Map(),store={read:id=>structuredClone(files.get(id)),write:(id,v)=>files.set(id,structuredClone(v))};
  const host=createRoomHost({loadMap,store});
  const clients=[];
  t.after(async()=>{for(const c of clients) await c.close(); await host.close();});
  async function enter(auth) {
    const {port1,port2}=new MessageChannel();
    host.attach(port1);
    const line=connectRoom(port2,auth);
    clients.push(line);
    const welcome=await line.ready;
    const {factionId:id}=welcome;
    const replies=[],radio=[];
    let frame=welcome.frame;
    const desk=commandPort(()=>frame,id,({type,payload,actorId})=>line.send({type,payload,actorId}),text=>radio.push(text));
    line.subscribe(next=>{
      frame=next.frame;
      assert.deepEqual(Object.keys(frame.factions),[id]);
      desk.receive(next.results);
    });
    const request=(type,payload)=>desk.request(type,payload,r=>replies.push(r));
    function at(tick) {
      if(frame.meta.tick===tick) return Promise.resolve();
      return new Promise(resolve=>{
        const stop=line.subscribe(next=>{if(next.frame.meta.tick===tick) {stop();resolve();}});
      });
    }
    return {request,replies,radio,welcome,at,frame:()=>frame,close:line.close};
  }
  const first=await enter({factionId:seat});
  const second=await enter({ticket:first.welcome.invite});
  for(const player of [first,second]){
    const id=player.welcome.factionId;
    const [x,z]=worldFromPixel(...(id==='ironhearth'?[1488,1520]:[1184,912]));
    const approval=await player.request('BUILD_BLUEPRINT',{blueprintId:'turret',pos:{x,z},rotation:0});
    assert.ok(approval.ok);
    assert.equal(player.replies.length,0);
    assert.equal(player.frame().factions[id].resources.scrap,180);
  }
  host.step();
  for(const player of [first,second]){
    await player.at(1);
    const id=player.welcome.factionId;
    assert.equal(player.replies.length,1);
    assert.equal(player.replies[0].structureId,id+'-built-1');
    assert.equal(player.frame().factions[id].resources.scrap,140);
  }
  assert.equal((await second.request('SET_PAUSED',{paused:true})).ok,false);
  assert.equal(second.radio.length,1);
  assert.equal(first.radio.length,0);
  assert.equal(second.replies.length,2);
  const gone=await first.close();
  assert.equal(gone.frozen,false);
  for(let n=1;n<60;n++) host.step();
  await second.at(60);
  const back=await enter({ticket:first.welcome.ticket});
  const scene=back.frame();
  assert.equal(scene.factions[seat].resources.scrap,140);
  assert.ok(scene.entities.structures[seat+'-built-1'].powered);
  assert.equal(back.replies.length,0);
  const crew=seat+'-vanguard';
  assert.ok((await back.request('UNIT_ORDER',{unitIds:[crew],order:'capture',targetId:'teaching-corridor'})).ok);
  host.step();
  await back.at(61);
  assert.equal(back.frame().entities.units[crew].orders[0].targetId,'teaching-corridor');
  assert.equal(back.replies.length,1);
});
