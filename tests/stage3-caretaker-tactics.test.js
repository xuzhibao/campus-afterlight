import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MapLoader} from '../src/ember/core/map-loader.js';
import {SimEngine,FIXED_DT} from '../src/ember/core/sim-engine.js';
import {CommandQueue} from '../src/ember/core/command-queue.js';
import {caretakerPlan,caretakerTurn} from '../src/ember/core/caretaker-tactics.js';

const read=key=>JSON.parse(readFileSync(new URL('../public/'+key,import.meta.url)));
const base='ember-campus/data/', cfg=read(base+'maps/r277_south.json');
const manifest=read(cfg.source.manifest), buildings=read(cfg.source.buildings);
const factions=read(base+'factions.json'), events=read(base+'events.json');
const iron='ironhearth',band='freeband';
const campus=playerFactionId=>MapLoader.load(cfg,manifest,buildings,{factions,events,playerFactionId});
const steps=(sim,n=1)=>{let last; for(let i=0;i<n;i++) last=sim.step(FIXED_DT); return last;};

for(const [id,other] of [[iron,band],[band,iron]]){
  test(id+': local play has no unattended seat and a full-world frame never qualifies as a field survey',()=>{
    const sim=new SimEngine({map:campus(id),seed:2042});
    assert.ok(sim.queue instanceof CommandQueue);
    const survey=sim.survey();
    const unit=id+'-vanguard';
    const start=sim.snapshot(id);
    assert.equal(caretakerPlan(start,id,survey),null);
    assert.equal(caretakerPlan(start,other,survey),null);
    assert.equal(caretakerPlan(sim.snapshot(),id,survey),null);
    steps(sim,120);
    assert.deepEqual(sim.snapshot(id).entities.units[unit],start.entities.units[unit]);
    assert.equal(sim.queue.size,0);
    assert.equal(sim.snapshot(id).factions[id].resources.scrap,180);
  });
}

test('the local field planner uses the 20 Hz clock at one decision per two seconds',()=>{
  const due=[];
  for(let tick=-1;tick<=121;tick++) if(caretakerTurn(tick)) due.push(tick);
  assert.deepEqual(due,[0,40,80,120]);
});
