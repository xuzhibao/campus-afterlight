import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MapLoader} from '../src/ember/core/map-loader.js';
import {CommandQueue} from '../src/ember/core/command-queue.js';
import {SimEngine,FIXED_DT} from '../src/ember/core/sim-engine.js';
import {BLUEPRINTS,blueprintStats,previewBuild} from '../src/ember/core/blueprint-system.js';
import {buildQuote} from '../src/ember/ui/worksite.js';
import {forecastLoad} from '../src/ember/core/load-forecast.js';
import {worldFromPixel} from '../src/ember/tiled-campus.js';

const read=path=>JSON.parse(readFileSync(new URL('../public/'+path,import.meta.url)));
const root='ember-campus/data/', config=read(root+'maps/r277_south.json');
const manifest=read(config.source.manifest), buildings=read(config.source.buildings);
const factions=read(root+'factions.json'), events=read(root+'events.json');
const points={ironhearth:[1488,1520,1504],freeband:[1184,912,960]};
const pad=(u,v)=>{const [x,z]=worldFromPixel(u,v);return {x,z};};

for(const [id,[u,v,last]] of Object.entries(points)) {
  test(id+' field: 85/100 forecast becomes 110/100 once and only at handover',()=>{
    const map=MapLoader.load(config,manifest,buildings,{factions,events,playerFactionId:id});
    const sim=new SimEngine({map,seed:1,localRival:true});
    assert.ok(sim.queue instanceof CommandQueue);
    const view=()=>sim.snapshot(id), ledger=()=>view().factions[id].resources;
    let seq=0;
    function send(type,payload) {
      assert.ok(sim.queue.enqueue({factionId:id,actorId:id+'-engineer',type,payload,seq:++seq,tick:view().meta.tick+1}).ok);
    }
    function steps(n) {
      for(let i=0;i<n;i++) {
        const {results}=sim.step(FIXED_DT);
        assert.ok(results.every(r=>r.ok),JSON.stringify(results));
      }
    }
    const build=row=>send('BUILD_BLUEPRINT',{blueprintId:'turret',pos:pad(u,row),rotation:0});
    for(const row of [v,v+16,v+32]) { build(row);steps(60); }
    send('ALLOCATE_BEACON',{lifeSupport:20,overdrive:70,beacon:10});steps(1);
    const before=view(), r=ledger();
    assert.deepEqual([r.powerUsed,r.powerProduced,r.scrap],[85,100,60]);
    const quote=previewBuild(before,id,'turret',pad(u,last),map.nav);
    assert.ok(quote.ok);
    const plan=forecastLoad(before,id,BLUEPRINTS.standards.turret);
    assert.deepEqual(plan,{present:85,pending:0,added:25,powerUsed:110,powerProduced:100,powerRate:.6});
    const spec=BLUEPRINTS.standards.turret;
    assert.match(buildQuote(spec,blueprintStats(spec),quote,plan),/25.*2.5s · 完工 110\/100 · 后续欠电/);
    assert.deepEqual(view(),before);
    build(last);
    assert.deepEqual(ledger(),r);
    steps(49);
    assert.deepEqual(forecastLoad(view(),id),{...plan,pending:25,added:0});
    assert.equal(forecastLoad(view(),id,BLUEPRINTS.standards.relay).powerUsed,120);
    assert.deepEqual([ledger().powerUsed,ledger().scrap],[85,20]);
    const rival=Object.keys(points).find(k=>k!==id);
    assert.equal(forecastLoad(sim.snapshot(rival),rival).pending,0);
    assert.equal(forecastLoad(sim.snapshot(rival),id),null);
    steps(1);
    assert.deepEqual([ledger().powerUsed,ledger().powerProduced,view().factions[id].powerRate],
      [plan.powerUsed,plan.powerProduced,plan.powerRate]);
    assert.equal(forecastLoad(view(),id).pending,0);
    assert.equal(ledger().scrap,20);
  });
}
