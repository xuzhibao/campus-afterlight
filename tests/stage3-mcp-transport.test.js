import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {createInterface} from 'node:readline';
import {once} from 'node:events';
import {fileURLToPath} from 'node:url';
import {setTimeout as wait} from 'node:timers/promises';
import {MapLoader} from '../src/ember/core/map-loader.js';
import {SimEngine,FIXED_DT} from '../src/ember/core/sim-engine.js';
import {worldFromPixel} from '../src/ember/tiled-campus.js';
import {installMCP,connectMCP} from '../src/ember/bridge/mcp-channel.js';

const read=file=>JSON.parse(readFileSync(new URL('../public/'+file,import.meta.url)));
const dir='ember-campus/data/', config=read(dir+'maps/r277_south.json');
const manifest=read(config.source.manifest), buildings=read(config.source.buildings);
const factions=read(dir+'factions.json'), events=read(dir+'events.json');
const methods=['allocate_beacon','build_blueprint','dispatch_squad','modify_blueprint_slot','send_team_chat','set_hero_stance'];
const uris=id=>['blueprints','event-log','tactical-state'].map(name=>'ember://'+name+'/'+id);
const json=result=>JSON.parse(result.contents[0].text);
const latest='2026-07-28', previous='2025-11-25';
const protocol='io.modelcontextprotocol/';
const meta={[protocol+'protocolVersion']:latest,[protocol+'clientCapabilities']:{}};

for(const seat of ['ironhearth','freeband']) test(seat+' MessageChannel and human orders reach the same live world without delegation of identity',async t=>{
  const map=MapLoader.load(config,manifest,buildings,{factions,events,playerFactionId:seat});
  const sim=new SimEngine({map,seed:1,localRival:true});
  const {port1,port2}=new MessageChannel();
  const client=connectMCP(port2,installMCP(sim,port1,seat));
  t.after(client.close);
  const discovery=await client.ready;
  assert.equal(discovery.resultType,'complete');
  assert.ok(discovery.supportedVersions.includes(latest));
  assert.deepEqual(discovery.capabilities,{tools:{},resources:{}});
  assert.ok(discovery._meta[protocol+'serverInfo'].name);
  const {request}=client;
  const [resources,tools]=await Promise.all([request('resources/list'),request('tools/list')]);
  assert.deepEqual(resources.resources.map(r=>r.uri).sort(),uris(seat));
  assert.deepEqual(tools.tools.map(t=>t.name).sort(),methods);
  const enemy=seat==='ironhearth'?'freeband':'ironhearth';
  for(const uri of uris(seat)) {
    const view=await request('resources/read',{uri});
    assert.equal(view.ttlMs,0);
    assert.equal(view.cacheScope,'private');
    assert.equal(view.contents[0].uri,uri);
    assert.equal(view.contents[0].mimeType,'application/json');
    assert.ok(!JSON.stringify(json(view)).includes(enemy+'-hero'));
  }
  for(const uri of uris(enemy)) await assert.rejects(request('resources/read',{uri}),{code:-32602});
  const call=(name,args)=>request('tools/call',{name,arguments:args});
  await assert.rejects(call('SET_PAUSED',{paused:true}),{code:-32602});
  const spoof=await call('send_team_chat',{text:'越席联络',actorId:enemy+'-hero',factionId:enemy,seq:1,tick:1});
  assert.equal(spoof.isError,true);
  assert.equal(spoof.structuredContent.ok,false);
  const human=sim.submit(seat,'SEND_TEAM_CHAT',{text:'中继就位'},seat+'-hero');
  assert.ok(human.ok);
  const [x,z]=worldFromPixel(...(seat==='ironhearth'?[1488,1520]:[1184,912]));
  const build=await call('build_blueprint',{blueprintId:'relay',pos:{x,z},rotation:0});
  assert.equal(build.isError,false);
  assert.deepEqual(JSON.parse(build.content[0].text),build.structuredContent);
  assert.equal(build.structuredContent.seq,human.seq+1);
  const balance=()=>sim.snapshot(seat).factions[seat].resources.scrap;
  assert.equal(balance(),180);
  const settled=sim.step(FIXED_DT).results.filter(r=>r.factionId===seat);
  assert.deepEqual(settled.map(r=>r.seq),[human.seq,build.structuredContent.seq]);
  assert.ok(settled.every(r=>r.ok));
  const site=()=>sim.snapshot(seat).entities.structures[settled[1].structureId];
  assert.ok(site().construction);
  assert.equal(balance(),160);
  for(let n=1;n<60;n++) sim.step(FIXED_DT);
  assert.ok(site().powered && !site().construction);
  const state=json(await request('resources/read',{uri:uris(seat)[2]}));
  assert.equal(state.entities.structures[site().id].powered,true);
  const late=call('send_team_chat',{text:'终止值班'});
  client.close();
  await assert.rejects(late,{code:'CLOSED'});
  await assert.rejects(request('tools/list'),{code:'CLOSED'});
  assert.ok(!sim.step(FIXED_DT).results.some(r=>r.factionId===seat));
});

function launch(t) {
  const child=spawn(process.execPath,[fileURLToPath(new URL('../scripts/mcp-stdio.mjs',import.meta.url)),'freeband']);
  const lines=createInterface({input:child.stdout})[Symbol.asyncIterator]();
  const ended=once(child,'exit');
  t.after(async()=>{ child.stdin.end(); assert.deepEqual(await ended,[0,null]); });
  const write=msg=>child.stdin.write((typeof msg==='string'?msg:JSON.stringify(msg))+'\n');
  async function exchange(msg) {
    write(msg);
    const line=await lines.next();
    assert.ok(!line.done);
    const reply=JSON.parse(line.value);
    assert.equal(reply.jsonrpc,'2.0');
    if (msg.id!==undefined) assert.equal(reply.id,msg.id);
    return reply;
  }
  return {write,exchange};
}

test('A real stdio subprocess answers current requests inline and keeps version, framing and seat constraints per call',{timeout:10000},async t=>{
  const {exchange,write}=launch(t);
  let id=0;
  const rpc=(method,params={})=>exchange({jsonrpc:'2.0',id:++id,method,params:{_meta:meta,...params}});
  const first=await rpc('tools/list');
  assert.deepEqual(first.result.tools.map(t=>t.name).sort(),methods);
  assert.equal(first.result.resultType,'complete');
  assert.equal((await exchange('{')).error.code,-32700);
  assert.equal((await rpc('server/discover')).result.cacheScope,'private');
  const mismatch=await rpc('tools/list',{_meta:{...meta,[protocol+'protocolVersion']:'1900-01-01'}});
  assert.equal(mismatch.error.code,-32022);
  assert.ok(mismatch.error.data.supported.includes(latest));
  assert.equal((await rpc('tools/list',{_meta:{[protocol+'protocolVersion']:latest}})).error.code,-32602);
  assert.equal((await rpc('resources/read',{uri:uris('ironhearth')[2]})).error.code,-32602);
  assert.equal((await rpc('state/dump')).error.code,-32601);
  const params={name:'send_team_chat',arguments:{text:'转交夜班副本'}};
  assert.equal((await rpc('tools/call',{...params,factionId:'ironhearth'})).error.code,-32602);
  assert.equal((await rpc('tools/call',{...params,_meta:{...meta,'campus.afterlight/expiresAt':1}})).error.code,-32602);
  write({jsonrpc:'2.0',method:'tools/call',params:{...params,_meta:meta}});
  const {result}=await rpc('tools/call',{name:params.name,arguments:{text:'转交夜班'}});
  assert.ok(!result.isError && result.structuredContent.ok);
  const uri=uris('freeband')[1];
  let entries;
  for(let n=0;n<30;n++) {
    await wait(25);
    entries=json((await rpc('resources/read',{uri})).result).entries;
    if(entries.some(e=>e.text==='转交夜班')) break;
  }
  assert.equal(entries.filter(e=>e.text.includes('转交夜班')).length,1);
});

test('A 2025-11-25 client initializes, acknowledges and reads without modern metadata',{timeout:10000},async t=>{
  const {exchange,write}=launch(t);
  let id=0;
  const rpc=(method,params={})=>exchange({jsonrpc:'2.0',id:'legacy-'+ ++id,method,params});
  const hello=await rpc('initialize',{protocolVersion:previous,clientInfo:{name:'ember-campus',version:'1.0.0'},capabilities:{}});
  assert.equal(hello.result.protocolVersion,previous);
  assert.equal(hello.result.resultType,undefined);
  assert.ok((await rpc('tools/list')).error);
  write({jsonrpc:'2.0',method:'notifications/initialized'});
  assert.deepEqual((await rpc('resources/list')).result.resources.map(r=>r.uri).sort(),uris('freeband'));
  assert.equal((await rpc('resources/read',{uri:uris('ironhearth')[0]})).error.code,-32002);
  assert.equal((await rpc('tools/call',{name:'send_team_chat',arguments:{text:'收到'}})).result.isError,false);
});
