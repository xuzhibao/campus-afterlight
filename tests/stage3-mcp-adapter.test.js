import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MapLoader} from '../src/ember/core/map-loader.js';
import {CommandQueue} from '../src/ember/core/command-queue.js';
import {SimEngine,FIXED_DT} from '../src/ember/core/sim-engine.js';
import {blueprintStats} from '../src/ember/core/blueprint-system.js';
import {createMcpAdapter} from '../src/ember/core/mcp-adapter.js';
import {worldFromPixel} from '../src/ember/tiled-campus.js';

const read=key=>JSON.parse(readFileSync(new URL('../public/'+key,import.meta.url)));
const data='ember-campus/data/', cfg=read(data+'maps/r277_south.json');
const manifest=read(cfg.source.manifest), buildings=read(cfg.source.buildings);
const factions=read(data+'factions.json'), events=read(data+'events.json');
const seats={ironhearth:[1488,1520],freeband:[1184,912]};
const point=p=>{const [x,z]=worldFromPixel(...p);return {x,z};};
function field(id,localRival=true) {
  const map=MapLoader.load(cfg,manifest,buildings,{factions,events,playerFactionId:id});
  const engine=new SimEngine({map,seed:2042,localRival});
  assert.ok(engine.queue instanceof CommandQueue);
  const desk=createMcpAdapter(engine,id);
  const get=name=>desk.readResource('ember://'+name+'/'+id).data;
  const call=desk.callTool;
  const other=Object.keys(seats).find(k=>k!==id);
  const view=()=>get('tactical-state');
  const log=()=>get('event-log').entries;
  function step(n=1) {
    let out;
    for(let j=0;j<n;j++) out=engine.step(FIXED_DT);
    return out.results.filter(r=>r.factionId===id);
  }
  return {engine,desk,call,get,view,log,step,other};
}

for(const id of Object.keys(seats)){
  test(id+': a bound tactical desk has three exact resource URIs and no ambient command interface',()=>{
    const {desk,engine,view,other,call}=field(id);
    for(const invalid of [undefined,'',other,'__proto__']) assert.throws(()=>createMcpAdapter(engine,invalid));
    assert.deepEqual(desk.resources.map(r=>r.uri),
      ['tactical-state','blueprints','event-log'].map(key=>'ember://'+key+'/'+id));
    assert.deepEqual(desk.tools.map(t=>t.name),['dispatch_squad','build_blueprint','modify_blueprint_slot',
      'allocate_beacon','set_hero_stance','send_team_chat']);
    assert.ok(desk.tools.every(t=>t.inputSchema.type==='object' && t.inputSchema.additionalProperties===false));
    const prefix='ember://tactical-state/';
    const missing=desk.readResource(prefix+'unknown');
    assert.equal(missing.code,'NOT_FOUND');
    for(const suffix of [other,id+'/',id+'?all',id+'/../'+other,'__proto__'])
      assert.deepEqual(desk.readResource(prefix+suffix),missing);
    const before=view();
    assert.equal(before.meta.commands,undefined);
    assert.deepEqual(Object.keys(before.factions),[id]);
    assert.equal(before.factions[id].fogGrid.length,10560);
    assert.deepEqual(before.entities.units,engine.snapshot(id).entities.units);
    assert.deepEqual(before.entities.structures,engine.snapshot(id).entities.structures);
    assert.throws(()=>{before.factions[id].resources.scrap=900;},TypeError);
    for(const name of ['SET_PAUSED','DEMOLISH_STRUCTURE','execute','constructor','__proto__'])
      assert.equal(call(name,{}).code,'NO_TOOL');
    for(const [name,body] of [
      ['allocate_beacon',{lifeSupport:20,overdrive:70,beacon:10,seq:1}],
      ['dispatch_squad',{unitIds:[id+'-hero'],order:'retreat',actorId:other+'-hero'}],
      ['modify_blueprint_slot',{blueprintId:'relay',slot:'trigger',moduleId:'sonic',saveAs:'转角',tick:300}],
      ['build_blueprint',{blueprintId:'turret',rotation:0,pos:{x:1,z:2,free:true}}],
      ['send_team_chat',{text:'跨线',targetAgentId:other}],
      ['set_hero_stance',{stance:'macro',type:'SET_PAUSED'}],
      ['send_team_chat',{text:'转交',factionId:other}],['send_team_chat',null]
    ]) assert.equal(call(name,body).code,'BAD_COMMAND');
    assert.equal(engine.queue.size,0);
    assert.deepEqual(view(),before);
  });

  test(id+': officer, player and six tools share the command queue, price sheet and worksite clock',()=>{
    const {engine,call,get,view,step,log}=field(id);
    const pos=point(seats[id]);
    const initial=get('blueprints');
    assert.deepEqual(initial.standards.turret.stats,blueprintStats(initial.standards.turret));
    assert.deepEqual(initial.customBlueprints,{});
    assert.ok(initial.modules.triggers.sonic);
    const player=engine.submit(id,'SEND_TEAM_CHAT',{text:'先点验建材',targetAgentId:'adjutant'});
    const officer=call('send_team_chat',{text:'建材 180，主站供电 80。'});
    const order=call('dispatch_squad',{unitIds:[id+'-vanguard'],order:'capture',targetId:'teaching-corridor'});
    const plan=call('allocate_beacon',{lifeSupport:20,overdrive:70,beacon:10});
    const hold=call('set_hero_stance',{stance:'hold'});
    const modify=call('modify_blueprint_slot',{blueprintId:'turret',slot:'trigger',moduleId:'sonic',saveAs:'侧廊回声'});
    const receipts=[player,officer,order,plan,hold,modify];
    assert.deepEqual(receipts,receipts.map((_,i)=>({ok:true,seq:i+1,tick:1})));
    assert.equal(engine.queue.size,6);
    assert.deepEqual(log(),[]);
    assert.equal(view().beacon.alloc.overdrive,30);
    assert.deepEqual(get('blueprints'),initial);
    const results=step();
    assert.ok(results.every(r=>r.ok));
    assert.deepEqual(log().map(e=>e.kind),['player','report','order','order','order','order']);
    assert.equal(view().factions[id].controlMode,'hero');
    assert.equal(view().beacon.alloc.overdrive,70);
    assert.equal(view().entities.units[id+'-vanguard'].orders[0].targetId,'teaching-corridor');
    const variant=results.at(-1).blueprintId;
    const card=get('blueprints').customBlueprints[variant];
    assert.deepEqual(card.stats,blueprintStats(card));
    assert.deepEqual([card.stats.power,card.stats.scrapCost],[20,44]);
    assert.ok(call('set_hero_stance',{stance:'macro'}).ok);
    assert.ok(call('allocate_beacon',{lifeSupport:40,overdrive:30,beacon:30}).ok);
    const site=call('build_blueprint',{blueprintId:variant,pos,rotation:0,engineerId:id+'-engineer'});
    assert.deepEqual(site,{ok:true,seq:9,tick:2});
    assert.equal(view().factions[id].resources.scrap,180);
    const [macro,denied,build]=step();
    assert.ok(macro.ok && build.ok);
    assert.equal(denied.code,'COOLDOWN');
    assert.equal(log().at(-2).missing.ticks,599);
    assert.deepEqual(log().at(-1).pos,pos);
    assert.equal(view().factions[id].controlMode,'macro');
    assert.equal(view().factions[id].resources.scrap,136);
    assert.equal(view().entities.structures[build.structureId].construction.remainingTicks,49);
    step(48);
    assert.equal(view().factions[id].resources.powerUsed,10);
    step();
    assert.equal(view().factions[id].resources.powerUsed,30);
    assert.equal(log().at(-1).type,'COMMISSIONED');
    assert.equal(log().at(-1).tick,51);
  });

  test(id+': unobserved construction, radio traffic and an enemy variant are indistinguishable to all three reads',()=>{
    function play(change){
      const {engine,desk,other,call,step}=field(id,false);
      if(change) {
        const foreign=[
          ['SEND_TEAM_CHAT',{text:'北站密令'}],
          ['MODIFY_BLUEPRINT_SLOT',{blueprintId:'relay',slot:'delivery',moduleId:'chain',saveAs:'北站中继'}],
          ['BUILD_BLUEPRINT',{blueprintId:'relay',pos:point(seats[other]),rotation:0}]
        ];
        for(const [i,[type,payload]] of foreign.entries()){
          assert.ok(engine.queue.enqueue({seq:i+1,tick:1,factionId:other,actorId:other+'-hero',type,payload}).ok);
        }
      }
      assert.ok(call('dispatch_squad',{unitIds:[id+'-vanguard'],order:'attack_move',targetId:other+'-built-3'}).ok);
      assert.equal(step()[0].code,'NO_TARGET');
      step(59);
      assert.equal(engine.snapshot(other).factions[other].resources.scrap,change?160:180);
      const reads=desk.resources.map(r=>desk.readResource(r.uri));
      assert.doesNotMatch(JSON.stringify(reads),/北站密令|北站中继/);
      return reads;
    }
    assert.deepEqual(play(false),play(true));
  });
}
