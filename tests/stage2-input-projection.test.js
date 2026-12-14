import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MapLoader} from '../src/ember/core/map-loader.js';
import {SimEngine,FIXED_DT} from '../src/ember/core/sim-engine.js';
import {CommandQueue} from '../src/ember/core/command-queue.js';
import {movement,commandPort} from '../src/ember/ui/orders.js';
import {BLUEPRINTS,blueprintStats} from '../src/ember/core/blueprint-system.js';
import {draftForSlot} from '../src/ember/ui/blueprint-draft.js';
import {screen,overhead,unitReadouts,zoneAnchor,contactMarks} from '../src/ember/ui/field-geometry.js';
import {CameraRig} from '../src/ember/camera-rig.js';
import {worldFromPixel} from '../src/ember/tiled-campus.js';

const base = new URL('../public/ember-campus/',import.meta.url);
const read = path => JSON.parse(readFileSync(new URL(path,base)));
const config = read('data/maps/r277_south.json');
const data = [config,read('tiled-r277/r277-world.json'),read('tiled-r277/buildings.json')];

for (const factionId of ['ironhearth','freeband']) {
  test(factionId+' input port dispatches an actual order, switches hero and retains the field route',()=>{
    const map = MapLoader.load(...data,{factions:read('data/factions.json'),
      events:read('data/events.json'),playerFactionId:factionId});
    const sim = new SimEngine({map,seed:2042});
    assert.ok(sim.queue instanceof CommandQueue);
    let frame = sim.snapshot(factionId);
    const outcomes = [];
    const port = commandPort(()=>frame,factionId,c=>sim.submit(factionId,c.type,c.payload,c.actorId),msg=>assert.fail(msg));
    function step() {
      const {results} = sim.step(FIXED_DT);
      frame = sim.snapshot(factionId);
      port.receive(results);
    }
    const id = frame.factions[factionId].heroEntityId;
    const vanguard = Object.values(frame.entities.units).find(u=>u.kind==='vanguard'&&u.factionId===factionId);
    const crew = () => frame.entities.units[vanguard.id];
    const hero = () => frame.entities.units[id];
    const original = hero();
    const zone = Object.values(frame.map.zones).find(z=>z.node);
    port.request('UNIT_ORDER',{unitIds:[vanguard.id],order:'capture',targetId:zone.id},r=>outcomes.push(r));
    step();
    const assigned = crew();
    assert.ok(assigned.path.length>0);
    const rig = new CameraRig({clientWidth:1280,clientHeight:720});
    rig.setAnglePreset('north');
    const keys = new Set(['KeyD']);
    port.request('HERO_CONTROL',{moveVec:movement(keys,rig)},r=>outcomes.push(r));
    assert.equal(frame.factions[factionId].controlMode,'macro');
    for (let i=0;i<5;i++) step();
    assert.equal(frame.factions[factionId].controlMode,'hero');
    assert.ok(hero().x>original.x);
    assert.notDeepEqual([crew().x,crew().z],[assigned.x,assigned.z]);
    const stopped = hero().x;
    keys.clear();
    port.request('HERO_CONTROL',{moveVec:movement(keys,rig)});
    step();
    assert.equal(hero().x,stopped);
    port.request('HERO_CONTROL',{},r=>outcomes.push(r));
    step();
    assert.equal(frame.factions[factionId].controlMode,'macro');
    assert.equal(crew().orders[0].targetId,zone.id);
    assert.deepEqual(outcomes.map(r=>r.seq),[1,2,4]);
    assert.ok(Object.isFrozen(frame.entities.units));
  });
}

test('all four diagonal bearings share screen-right and ground-forward with the camera',()=>{
  const rig = new CameraRig({clientWidth:720,clientHeight:405});
  const [x,z] = worldFromPixel(1456,1552);
  rig.target = [x,3.25,z];
  rig.setAnglePreset('dimetric');
  for (let i=0;i<4;i++) {
    const d = movement(new Set(['KeyD']),rig);
    const w = movement(new Set(['KeyW']),rig);
    const p = rig.project(rig.target), r = rig.project([x+d.x,3.25,z+d.z]), u = rig.project([x+w.x,3.25,z+w.z]);
    assert.ok(r.x>p.x && Math.abs(r.y-p.y)<.001);
    assert.ok(u.y<p.y && Math.abs(u.x-p.x)<.001);
    const diagonal = movement(new Set(['ArrowUp','ArrowRight']),rig);
    assert.ok(Math.abs(Math.hypot(diagonal.x,diagonal.z)-1)<1e-7);
    rig.turnDimetric();
  }
});

test('bench shows the exact ledger before committing either socket, leaving effect and source untouched',()=>{
  for (const source of Object.values(BLUEPRINTS.standards)) {
    const before = blueprintStats(source);
    const sonic = draftForSlot(source,'trigger','sonic');
    const chain = draftForSlot(sonic,'delivery','chain');
    const a = blueprintStats(sonic), b = blueprintStats(chain);
    assert.equal(a.power,before.power*80/100);
    assert.equal(a.damage,before.damage*135/100);
    assert.equal(a.scrapCost,before.scrapCost+4);
    assert.equal(b.power,a.power);
    assert.equal(b.scrapCost,a.scrapCost+8);
    assert.equal(b.emberCoreCost,a.emberCoreCost+1);
    assert.equal(b.maxTargets,3);
    assert.equal(b.cooldownTicks,a.cooldownTicks+10);
    assert.equal(b.range,a.range-1);
    assert.equal(draftForSlot(chain,'effect','other'),chain);
    assert.deepEqual(blueprintStats(source),before);
  }
});

test('north-up unit and worksite readouts clear projected bodies and the hero double ring through zoom',()=>{
  const map = MapLoader.load(...data,{factions:read('data/factions.json'),events:read('data/events.json')});
  const sim = new SimEngine({map});
  sim.step(FIXED_DT);
  const {units,structures} = sim.snapshot('ironhearth').entities;
  for (const [w,h] of [[720,405],[854,480],[1280,720],[1920,1080]]) {
    const rig = new CameraRig({clientWidth:w,clientHeight:h});
    rig.setAnglePreset('north');
    for (const height of [18,42,96,840]) {
      rig.height=height;
      rig.update();
      for (const actor of [...Object.values(units),...Object.values(structures)]) {
        const ground = screen(rig,actor);
        const head = overhead(rig,actor,2.7);
        const rim = actor.kind==='hero' ? 1.52 : 1.1;
        assert.equal(head.x,ground.x);
        assert.ok(ground.y-head.y>=rim*h/height+2);
        assert.ok(ground.y-head.y>=11.99);
      }
    }
  }
});

for (const factionId of ['ironhearth','freeband']) {
  test(factionId+' simultaneous broadcast contest keeps both map marks and clears the nameplate',()=>{
    const map = MapLoader.load(...data,{factions:read('data/factions.json'),
      events:read('data/events.json'),playerFactionId:factionId});
    const sim = new SimEngine({map,seed:1,localRival:true});
    const id = factionId+'-vanguard';
    const zone = Object.values(map.zones).find(z=>z.node);
    const marks = frame => contactMarks(frame.entities.units,factionId,u=>({
      x:(u.x-map.nav.origin[0])/map.nav.cell*.9, y:(u.z-map.nav.origin[1])/map.nav.cell*.9
    }));
    assert.equal(marks(sim.snapshot(factionId)).hostile.length,0);
    for (let i=1;i<=600;i++) {
      if (i===201) assert.ok(sim.queue.enqueue({seq:1,tick:i,factionId,actorId:id,type:'UNIT_ORDER',
        payload:{unitIds:[id],order:'capture',targetId:zone.id,queue:false}}).ok);
      sim.step(FIXED_DT);
    }
    const frame = sim.snapshot(factionId);
    const {own,hostile} = marks(frame);
    assert.equal(hostile.length,1);
    const contact = hostile[0];
    assert.ok(own.some(p=>Math.abs(p.x-contact.x)<=2 && Math.abs(p.y-contact.y)<=2));
    for (const [clientWidth,clientHeight] of [[720,405],[854,480],[1280,720],[1920,1080]]) {
      const rig = new CameraRig({clientWidth,clientHeight});
      rig.target = [zone.x,3.25,zone.z];
      rig.height = 42;
      rig.setAnglePreset('dimetric');
      for (let angle=0;angle<5;angle++) {
        if (angle===4) rig.setAnglePreset('north');
        const bars = unitReadouts(rig,frame.entities.units);
        const tag = zoneAnchor(rig,zone,120,bars);
        assert.ok(tag.y>18 && tag.x===clientWidth/2);
        for (const {x,y} of bars) {
          assert.ok(x+41<tag.x-60 || x-1>tag.x+60 || y-7>=tag.y+5 || y+1<=tag.y-22);
        }
        rig.turnDimetric();
      }
    }
    for (let t=600;t<1000;t++) sim.step(FIXED_DT);
    assert.equal(marks(sim.snapshot(factionId)).hostile.length,0);
  });
}

test('a close north-up encounter lets the nameplate step sideways before it reaches the short-screen header',()=>{
  const map=MapLoader.load(...data,{factions:read('data/factions.json'),events:read('data/events.json')});
  const sim=new SimEngine({map,seed:1,localRival:true});
  const zone=Object.values(map.zones).find(z=>z.node);
  const id='ironhearth-vanguard';
  const rig=new CameraRig({clientWidth:720,clientHeight:405});
  rig.target=[zone.x,3.25,zone.z];
  rig.height=18;
  rig.setAnglePreset('north');
  let shifted=false;
  for(let tick=1;tick<=760;tick++) {
    if(tick===201)assert.ok(sim.queue.enqueue({seq:1,tick,factionId:'ironhearth',actorId:id,type:'UNIT_ORDER',
      payload:{unitIds:[id],order:'capture',targetId:zone.id}}).ok);
    sim.step(FIXED_DT);
    if(tick<500)continue;
    const bars=unitReadouts(rig,sim.snapshot('ironhearth').entities.units);
    const tag=zoneAnchor(rig,zone,120,bars,42);
    shifted ||= tag.x!==360;
    assert.ok(tag.x-60>=0 && tag.x+60<=720 && tag.y-18>=46,'clear the 42px top rail');
    for (const b of bars) assert.ok(b.x+41<=tag.x-64 || b.x-1>=tag.x+64 || b.y-7>=tag.y+5 || b.y+1<=tag.y-22);
  }
  assert.ok(shifted);
});
