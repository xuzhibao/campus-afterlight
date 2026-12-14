import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MapLoader} from '../src/ember/core/map-loader.js';
import {SimEngine,FIXED_DT} from '../src/ember/core/sim-engine.js';
import {CommandQueue} from '../src/ember/core/command-queue.js';
import {beaconOutput} from '../src/ember/core/power-graph.js';
import {worldFromPixel} from '../src/ember/tiled-campus.js';
import {commandPort} from '../src/ember/ui/orders.js';
import {slideAllocation,beaconPanel,towerReadout,careReadout} from '../src/ember/ui/beacon.js';

const data = 'ember-campus/data/';
const read = path=>JSON.parse(readFileSync(new URL('../public/'+path,import.meta.url)));
const config = read(data+'maps/r277_south.json');
const manifest = read(config.source.manifest), buildings = read(config.source.buildings);
const factions = read(data+'factions.json'), events = read(data+'events.json');
const origin = {ironhearth:[1488,1520],freeband:[1184,912]};

function deploy(factionId) {
  const map = MapLoader.load(config,manifest,buildings,{factions,events,playerFactionId:factionId});
  const sim = new SimEngine({map,seed:1,localRival:true});
  assert.ok(sim.queue instanceof CommandQueue);
  const read = ()=>sim.snapshot(factionId);
  const port = commandPort(read,factionId,c=>sim.submit(factionId,c.type,c.payload,c.actorId),message=>assert.fail(message));
  function issue(type,payload) {
    assert.ok(port.request(type,payload).ok);
  }
  function step(n=1) {
    for (let i=0;i<n;i++) {
      const update = sim.step(FIXED_DT);
      const receipts = update.results.filter(r=>r.factionId===factionId);
      assert.ok(receipts.every(r=>r.ok),JSON.stringify(receipts));
      port.receive(receipts);
    }
    return read();
  }
  return {read,issue,step,sim};
}

for (const id of Object.keys(origin)) {
  test(id+': the three-tower field slip stays live while a private beacon draft is edited',()=>{
    const {read,issue,step,sim} = deploy(id);
    const [u,v] = origin[id];
    for (let i=0;i<3;i++) {
      const [x,z] = worldFromPixel(u,v+16*i);
      issue('BUILD_BLUEPRINT',{blueprintId:'turret',rotation:0,pos:{x,z}});
      step(60);
    }
    const before = read();
    const old = before.beacon.alloc;
    let draft = slideAllocation(old,'lifeSupport',10);
    assert.deepEqual(draft,{lifeSupport:10,overdrive:60,beacon:30});
    draft = slideAllocation(draft,'overdrive',70);
    assert.deepEqual(draft,{lifeSupport:10,overdrive:70,beacon:20});
    const slip = beaconPanel(before,id,draft);
    assert.equal(slip.changed,true);
    assert.equal(slip.proposed.highDrive,true);
    assert.deepEqual(slip.applied,beaconOutput(before,id));
    assert.deepEqual(slip.proposed,beaconOutput(before,id,draft));
    assert.match(slip.live,/85\/80.*60%/);
    assert.match(slip.draft,/拟调.*60%.*\+20.*\+10.*×1\.1/);
    assert.deepEqual(before.beacon.alloc,{lifeSupport:40,overdrive:30,beacon:30});
    issue('ALLOCATE_BEACON',draft);
    assert.deepEqual(read(),before);
    const after = step(), actual = beaconPanel(after,id);
    assert.equal(actual.draft,'');
    assert.equal(actual.changed,false);
    assert.match(actual.live,/85\/100.*100%.*60%/);
    assert.match(actual.industry,/3.*30.*×1\.1/);
    assert.equal(actual.remain,30);
    const towers=Object.values(after.entities.structures).filter(s=>s.factionId===id && s.kind==='turret');
    assert.equal(towers.length,3);
    for (const tower of towers) assert.match(towerReadout(tower),/工业盾 10.*×1\.1/);
    const rival = Object.keys(origin).find(name=>name!==id);
    assert.equal(beaconPanel(sim.snapshot(rival),rival),null);

    issue('SET_PAUSED',{paused:true});
    assert.equal(beaconPanel(step(50),id).remain,30);
    issue('SET_PAUSED',{paused:false});
    assert.equal(beaconPanel(step(599),id).remain,1);
    assert.equal(beaconPanel(step(),id).remain,0);
    issue('ALLOCATE_BEACON',{lifeSupport:20,overdrive:60,beacon:20});
    const reset=beaconPanel(step(),id);
    assert.equal(reset.applied.lowLife,false);
    assert.equal(reset.applied.highDrive,false);
    assert.match(reset.live,/85\/80.*60%.*100%/);
    assert.match(reset.industry,/3.*0.*×1$/);
  });
}

test('advancing any one channel keeps all available compute and previews only the surveyed warnings',()=>{
  const {read} = deploy('ironhearth');
  const frame=read();
  for (let a=0;a<=100;a+=10) for (let b=0;b<=100-a;b+=10) {
    const plan={lifeSupport:a,overdrive:b,beacon:100-a-b};
    const {proposed}=beaconPanel(frame,'ironhearth',plan);
    assert.equal(proposed.lowLife,a<20);
    assert.equal(proposed.highDrive,b>60);
    assert.equal(proposed.highSignal,plan.beacon>40);
    for(const channel of Object.keys(plan)) for(let value=0;value<=100;value+=10) {
      const next=slideAllocation(Object.freeze(plan),channel,value);
      assert.equal(next[channel],value);
      assert.equal(Object.values(next).reduce((n,x)=>n+x,0),100);
      assert.ok(Object.values(next).every(n=>n>=0 && n%10===0));
    }
  }
});

for (const [lifeSupport,firstTreatment] of [[40,100],[10,167]]) {
  test('home-station receipt follows the actual escort, treatment and population at life '+lifeSupport,()=>{
    const id='freeband', soldier=id+'-vanguard';
    const {read,issue,step}=deploy(id);
    const capture=actor=>issue('UNIT_ORDER',{
      unitIds:[actor],order:'capture',targetId:'teaching-corridor',queue:false
    });
    if (lifeSupport===10) issue('ALLOCATE_BEACON',{lifeSupport,overdrive:60,beacon:30});
    step(200);
    capture(soldier);
    step(700);
    capture(id+'-logistics');
    step(689);
    const before=read(), patient=before.entities.units[soldier];
    assert.equal(Math.ceil(patient.hp),23);
    assert.ok(patient.escortWith);
    assert.equal(before.factions[id].care.unitId,null);
    assert.equal(careReadout(before,id,patient).field,'');
    const admit=step();
    assert.equal(admit.factions[id].care.unitId,soldier);
    assert.equal(admit.factions[id].care.progress,0);
    const last=step(firstTreatment-1);
    assert.equal(last.entities.units[soldier].hp,patient.hp);
    assert.equal(last.factions[id].care.used,0);
    assert.match(careReadout(last,id,patient).line,/护卫小队.*99%.*已用 0/);
    const paid=step(), issued=paid.factions[id].care;
    assert.equal(paid.entities.units[soldier].hp,patient.hp+10);
    assert.equal(issued.used,1);
    assert.equal(issued.lastCare.beforeHp,patient.hp);
    assert.equal(issued.lastCare.afterHp,paid.entities.units[soldier].hp);
    assert.equal(paid.factions[id].resources.rationsCap,12);
    assert.equal(paid.factions[id].resources.rationsUsed,4);
    const slip=careReadout(paid,id,paid.entities.units[soldier]);
    assert.match(slip.field,/23→33/);
    assert.match(slip.line,/已用 1 份.*23→33/);
    assert.equal(careReadout(paid,id,paid.entities.units[id+'-hero']).field,'');
  });
}
