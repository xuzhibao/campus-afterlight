import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MapLoader} from '../src/ember/core/map-loader.js';
import {CommandQueue} from '../src/ember/core/command-queue.js';
import {SimEngine,FIXED_DT} from '../src/ember/core/sim-engine.js';
import {worldFromPixel} from '../src/ember/tiled-campus.js';

const read=key=>JSON.parse(readFileSync(new URL('../public/'+key,import.meta.url)));
const data='ember-campus/data/', cfg=read(data+'maps/r277_south.json');
const iron='ironhearth', band='freeband';
const map=MapLoader.load(cfg,read(cfg.source.manifest),read(cfg.source.buildings),{
  factions:read(data+'factions.json'), events:read(data+'events.json'),playerFactionId:iron
});
function patrol() {
  const sim=new SimEngine({map,seed:2042});
  assert.ok(sim.queue instanceof CommandQueue);
  let seq=0,tick=0;
  const log=(id=iron)=>sim.snapshot(id).factions[id].eventLog;
  const send=(payload,type='SEND_TEAM_CHAT',factionId=iron)=>sim.queue.enqueue({
    tick:tick+1,seq:++seq,factionId,actorId:factionId+'-hero',type,payload
  });
  function step(count=1){
    let result;
    for(let i=0;i<count;i++)result=sim.step(FIXED_DT);
    tick=result.tick;
    return result.results;
  }
  return {log,send,step,sim};
}
test('the last 40 team transmissions are ordered in the simulation, private and held during pause',()=>{
  const {log,send,step,sim}=patrol();
  for(const payload of [{text:'  '},{text:'x'.repeat(241)},{text:'A\x00B'},
    {text:'越区',targetAgentId:band},{text:'越区',factionId:band},{text:'电报',kind:'order'}])
    assert.equal(send(payload).code,'BAD_COMMAND');
  const signal={text:' 接通巡查线 ',targetAgentId:'adjutant'};
  assert.ok(send(signal).ok);
  signal.text='改写';
  assert.ok(send({paused:true},'SET_PAUSED').ok);
  assert.deepEqual(log(),[]);
  step(9);
  assert.equal(sim.snapshot().meta.tick,0);
  assert.deepEqual(log(),[]);
  assert.ok(send({paused:false},'SET_PAUSED').ok);
  step();
  assert.equal(log()[0].text,'接通巡查线');
  assert.equal(log()[0].kind,'player');
  assert.equal(log()[0].tick,1);
  assert.ok(send({text:'只在西翼'},'SEND_TEAM_CHAT',band).ok);
  for(let i=0;i<42;i++) assert.ok(send({text:'值勤 '+i}).ok);
  assert.ok(step().every(r=>r.ok));
  assert.deepEqual(log().map(x=>x.text),Array.from({length:40},(_,i)=>'值勤 '+(i+2)));
  assert.deepEqual(log(band).map(x=>x.text),['只在西翼']);
  assert.deepEqual(Object.keys(sim.snapshot(iron).factions),[iron]);
  assert.throws(()=>{log()[0].text='改写';},TypeError);
});

test('the journal distinguishes accepting a site from commissioning it and uses only friendly coordinates',()=>{
  const {log,send,step}=patrol();
  const [x,z]=worldFromPixel(1488,1520);
  assert.ok(send({blueprintId:'turret',pos:{x,z},rotation:0},'BUILD_BLUEPRINT').ok);
  assert.ok(send({unitIds:[iron+'-vanguard'],order:'capture',targetId:'south-gate'},'UNIT_ORDER').ok);
  assert.ok(send({unitIds:[iron+'-hero'],order:'attack_move',targetId:band+'-hero'},'UNIT_ORDER').ok);
  const [started,taking,hidden]=step();
  assert.ok(started.ok && taking.ok);
  assert.equal(hidden.code,'NO_TARGET');
  const [a,b,c]=log();
  assert.deepEqual([a.kind,b.kind,c.kind],['order','order','alert']);
  assert.deepEqual(a.pos,{x,z});
  assert.deepEqual(b.pos,{x,z});
  assert.equal(c.pos,undefined);
  assert.equal(c.code,hidden.code);
  assert.equal(c.text,hidden.message);
  assert.doesNotMatch(JSON.stringify(log()),/freeband/);
  assert.deepEqual(log(band),[]);
  step(58);
  assert.equal(log().length,3);
  step();
  assert.equal(log().at(-1).type,'COMMISSIONED');
  assert.equal(log().at(-1).tick,60);
  step(120);
  assert.equal(log().at(-1).type,'ZONE_CAPTURED');
  assert.deepEqual(log().at(-1).pos,{x,z});
  assert.deepEqual(log(band),[]);
});
