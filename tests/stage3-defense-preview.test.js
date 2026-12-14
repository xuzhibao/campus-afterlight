import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MapLoader} from '../src/ember/core/map-loader.js';
import {SimEngine,FIXED_DT} from '../src/ember/core/sim-engine.js';
import {createMcpAdapter} from '../src/ember/core/mcp-adapter.js';
import {previewDefense} from '../src/ember/core/defense-preview.js';
import {previewBuild,blueprintStats,BLUEPRINTS} from '../src/ember/core/blueprint-system.js';
import {forecastLoad} from '../src/ember/core/load-forecast.js';
import {worldFromPixel} from '../src/ember/tiled-campus.js';

const read=key=>JSON.parse(readFileSync(new URL('../public/'+key,import.meta.url)));
const cfg=read('ember-campus/data/maps/r277_south.json'),survey=read(cfg.source.manifest);
const buildings=read(cfg.source.buildings),factions=read('ember-campus/data/factions.json'),events=read('ember-campus/data/events.json');
const pads={ironhearth:[1488,1520],freeband:[1184,912]};
const at=(id,n=0)=>{const [px,py]=pads[id],[x,z]=worldFromPixel(px,py+n*16);return {x,z};};
function field(id,roster=factions,matchId='本营:21'){
  const map=MapLoader.load(cfg,survey,buildings,{factions:roster,events,playerFactionId:id});
  const sim=new SimEngine({map,matchId,localRival:true,seed:2042}),desk=createMcpAdapter(sim,id);
  const get=kind=>desk.readResource('ember://'+kind+'/'+id).data;
  const quote=(i,blueprintId='turret')=>previewDefense(get('tactical-state'),get('blueprints'),blueprintId,at(id,i));
  function run(n) { for(let i=0;i<n;i++) sim.step(FIXED_DT); }
  return {sim,get,quote,map,run};
}

for (const id of Object.keys(pads)) {
  test(id+': defense appraisal uses the public survey, current contacts and the actual site price, never an enemy overlay',()=>{
    const {sim,get,quote,map,run}=field(id);
    const before=sim.exportSession();
    const tactical=get('tactical-state'), catalog=get('blueprints');
    assert.deepEqual(tactical.map.survey.grid,survey.navigation.cells);
    assert.ok(Object.isFrozen(tactical.map.survey.grid));
    assert.deepEqual(tactical.map.barriers,{});
    assert.equal(tactical.meta.commands,undefined);
    for (const kind of ['tactical-state','blueprints','event-log']) assert.equal(get(kind).matchId,'本营:21');
    const expected=previewBuild(sim.snapshot(id),id,'turret',at(id),map.nav);
    assert.ok(expected.ok);
    const actual=quote(0),spec=BLUEPRINTS.standards.turret;
    assert.deepEqual(actual,{...expected,stats:blueprintStats(spec),forecast:forecastLoad(sim.snapshot(id),id,spec)});
    assert.equal(sim.exportSession(),before);
    assert.equal(previewDefense(tactical,field(id,factions,'他局').get('blueprints'),'turret',at(id)).ok,false);
    const foreign=Object.keys(pads).find(k=>k!==id);
    assert.equal(previewDefense(tactical,field(foreign).get('blueprints'),'turret',at(id)).ok,false);
    assert.equal(previewDefense(tactical,catalog,'turret',at(foreign)).code,'NO_SIGHT');
    for (let n=0;n<2;n++) {
      assert.ok(sim.submit(id,'BUILD_BLUEPRINT',{blueprintId:'turret',pos:at(id,n),rotation:0}).ok);
      run(60);
    }
    const short=quote(2);
    assert.equal(short.code,'NO_POWER');
    assert.deepEqual(short.missing,{power:5});
    assert.equal(short.forecast.powerUsed,85);
    assert.equal(sim.snapshot(id).factions[id].resources.powerUsed,60);
    assert.ok(sim.submit(id,'ALLOCATE_BEACON',{lifeSupport:20,overdrive:70,beacon:10}).ok);
    run(1);
    assert.equal(quote(2).forecast.powerProduced,100);
    assert.equal(quote(2).ok,true);
  });

  test(id+': a missing custom plan or a combined material, core and feeder gap never becomes a debit',()=>{
    const roster=structuredClone(factions);
    Object.assign(roster.factions[id].resources,{scrap:0,emberCore:0});
    const {sim,quote,run}=field(id,roster);
    assert.equal(quote(0,'custom-1').code,'NO_BLUEPRINT');
    assert.ok(sim.submit(id,'MODIFY_BLUEPRINT_SLOT',{blueprintId:'turret',slot:'delivery',moduleId:'chain',saveAs:'绕场'}).ok);
    run(1);
    assert.deepEqual(quote(0,'custom-1').missing,{scrap:48,emberCore:1});
    assert.equal(sim.snapshot(id).factions[id].resources.scrap,0);
    assert.equal(sim.queue.size,0);
  });
}
