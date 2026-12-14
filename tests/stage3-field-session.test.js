import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {SimEngine,FIXED_DT} from '../src/ember/core/sim-engine.js';
import {MapLoader} from '../src/ember/core/map-loader.js';
import {sessionInfo} from '../src/ember/core/persistence.js';
import {sessionStore,FIELD_ARCHIVE} from '../src/ember/bridge/session-store.js';
import {commandPort} from '../src/ember/ui/orders.js';
import {terminalLink} from '../src/ember/ui/terminal-link.js';
import {connectMCP,installMCP} from '../src/ember/bridge/mcp-channel.js';
import {worldFromPixel} from '../src/ember/tiled-campus.js';

const read=path=>JSON.parse(readFileSync(new URL('../public/'+path,import.meta.url)));
const folder='ember-campus/data/', cfg=read(folder+'maps/r277_south.json');
const world=read(cfg.source.manifest), buildings=read(cfg.source.buildings);
const factions=read(folder+'factions.json'),events=read(folder+'events.json');
const loadMap=playerFactionId=>MapLoader.load(cfg,world,buildings,{factions,events,playerFactionId});
const start=id=>new SimEngine({map:loadMap(id),seed:1,localRival:true});
const advance=(engine,n)=>{for(let i=0;i<n;i++) engine.step(FIXED_DT);};
const fire='ironhearth',wave='freeband';

function isolated() {
  const cells=new Map();
  return {cells,getItem:key=>cells.get(key)??null,setItem:(key,value)=>cells.set(key,value)};
}

for(const seat of [fire,wave]) test(seat+' manual terminal reads three live resources and records only settled radio traffic',async t=>{
  const engine=start(seat), {port1,port2}=new MessageChannel();
  const client=connectMCP(port2,installMCP(engine,port1,seat));
  t.after(client.close);
  const link=terminalLink(client,seat);
  await link.ready;
  const before=engine.snapshot(seat);
  const zone=Object.values(before.map.zones).find(z=>z.node);
  const yard=Object.values(before.entities.units).find(u=>u.kind==='vanguard' && u.factionId===seat);
  const issue=await link.dispatch(zone.id);
  const report=await link.inventory();
  assert.deepEqual([issue.ok,report.ok,issue.seq,report.seq],[true,true,1,2]);
  const queued=engine.snapshot(seat);
  assert.deepEqual(queued.factions[seat].eventLog,[]);
  assert.equal(queued.entities.units[yard.id].path.length,0);
  advance(engine,1);
  const frame=engine.snapshot(seat);
  assert.ok(frame.entities.units[yard.id].path.length>0);
  const [order,receipt]=frame.factions[seat].eventLog;
  assert.deepEqual([order.kind,order.pos,receipt.kind],['order',{x:zone.x,z:zone.z},'report']);
  assert.match(receipt.text,/物资盘点.*电力 10\/80.*建材 180.*图纸 3.*战报 0/);
});

test('unsealed matches never write; explicit freeze, interleaved radio and queued HUD orders survive offline resume',async t=>{
  const memory=isolated(), shelf=sessionStore(memory,loadMap);
  const game=start(fire);
  assert.equal(shelf.read(),null);
  advance(game,17);
  shelf.freeze(game);
  assert.equal(memory.cells.size,0);
  assert.equal(game.snapshot(fire).meta.paused,false);
  assert.equal(shelf.save(game).tick,17);
  assert.deepEqual([...memory.cells.keys()],[FIELD_ARCHIVE]);
  assert.ok(game.snapshot(fire).meta.paused);
  assert.equal(shelf.previous(),null);
  game.submit(fire,'SEND_TEAM_CHAT',{text:'南翼待命'});
  shelf.freeze(game);
  const resumed=sessionStore(memory,loadMap).resume();
  assert.ok(resumed.ok);
  const {engine}=resumed;
  assert.equal(engine.exportSession(),game.exportSession());
  const {port1,port2}=new MessageChannel();
  const client=connectMCP(port2,installMCP(engine,port1,fire));
  t.after(client.close);
  const remote=await client.request('tools/call',{name:'send_team_chat',arguments:{text:'工地有电'}});
  assert.ok(remote.structuredContent.ok);
  const receipt=[];
  const port=commandPort(()=>engine.snapshot(fire),fire,
    ({factionId,type,payload,actorId})=>engine.submit(factionId,type,payload,actorId),message=>assert.fail(message));
  const resume=port.request('SET_PAUSED',{paused:false},r=>receipt.push(r.seq));
  assert.equal(resume.seq,remote.structuredContent.seq+1);
  port.receive(engine.step(FIXED_DT).results);
  assert.deepEqual(receipt,[resume.seq]);
  const frame=engine.snapshot(fire);
  assert.equal(frame.meta.tick,18);
  assert.deepEqual(frame.factions[fire].eventLog.map(x=>x.text),['南翼待命','工地有电']);
});

test('replacement validates the new seat first; the incumbent archive is recoverable and a stale tab cannot overwrite it',()=>{
  const memory=isolated(), shelf=sessionStore(memory,loadMap);
  const a=start(fire),b=start(wave);
  advance(a,8); advance(b,12);
  assert.ok(shelf.save(a).ok);
  const old=shelf.current();
  const other=sessionStore(memory,loadMap);
  assert.ok(other.resume().ok);
  const imported=shelf.restore(b.exportSession(),a);
  assert.ok(imported.ok);
  assert.equal(imported.engine.snapshot(wave).meta.paused,true);
  assert.deepEqual(shelf.previous(),sessionInfo(old));
  assert.equal(shelf.backup(),old);
  assert.equal(shelf.read().tick,12);
  assert.equal(shelf.read().hostFactionId,wave);
  assert.equal(other.freeze(a).ok,false);
  assert.equal(shelf.read().tick,12);
  const newest=shelf.current();
  const back=shelf.restore(shelf.backup(),imported.engine);
  assert.ok(back.ok);
  assert.deepEqual(back.engine.snapshot(fire),a.snapshot(fire));
  assert.equal(shelf.backup(),newest);
});

test('invalid input and failed writes leave the live match, stored pair and incoming bytes untouched',()=>{
  const memory=isolated();
  const a=start(fire),b=start(wave);
  const shelf=sessionStore(memory,loadMap);
  advance(a,23); advance(b,10);
  const before=a.exportSession(),incoming=b.exportSession();
  assert.equal(shelf.restore(incoming.slice(0,-1),a).ok,false);
  assert.equal(memory.cells.size,0);
  assert.equal(shelf.restore(incoming,a).ok,true);
  assert.equal(shelf.backup(),before);
  const archived=memory.cells.get(FIELD_ARCHIVE);
  assert.equal(shelf.restore('[]',a).ok,false);
  memory.setItem=()=>{throw new Error('quota');};
  assert.equal(shelf.restore(before,b).ok,false);
  assert.equal(memory.cells.get(FIELD_ARCHIVE),archived);
  assert.equal(a.exportSession(),before);
  assert.equal(b.exportSession(),incoming);
});

test('import backs up the live commissioned work, not just the last seal; a full cabinet never pauses the running match',()=>{
  const memory=isolated(), shelf=sessionStore(memory,loadMap);
  const a=start(wave), b=start(fire);
  advance(a,17);
  assert.ok(shelf.save(a).ok);
  const [x,z]=worldFromPixel(1184,912);
  a.submit(wave,'SET_PAUSED',{paused:false});
  a.submit(wave,'BUILD_BLUEPRINT',{blueprintId:'turret',rotation:0,pos:{x,z}});
  advance(a,60); advance(b,13);
  const live=a.exportSession(), sealed=memory.cells.get(FIELD_ARCHIVE);
  const commit=memory.setItem;
  memory.setItem=()=>{throw new DOMException('full','QuotaExceededError');};
  for(const op of [()=>shelf.save(a),()=>shelf.freeze(a),()=>shelf.restore(b.exportSession(),a)]) {
    assert.equal(op().ok,false);
    assert.equal(memory.cells.get(FIELD_ARCHIVE),sealed);
    assert.equal(a.exportSession(),live);
    assert.equal(a.snapshot(wave).meta.paused,false);
  }
  memory.setItem=commit;
  const entered=shelf.restore(b.exportSession(),a);
  assert.ok(entered.ok);
  assert.equal(shelf.backup(),live);
  const returned=shelf.restore(shelf.backup(),entered.engine);
  const view=returned.engine.snapshot(wave);
  assert.equal(view.meta.tick,77);
  assert.equal(view.factions[wave].resources.scrap,140);
  assert.ok(Object.values(view.entities.structures).some(s=>s.kind==='turret' && !s.construction && s.powered));
  memory.setItem=()=>{throw new DOMException('full','QuotaExceededError');};
  assert.equal(shelf.save(a).ok,false);
  assert.equal(a.exportSession(),live);
});
