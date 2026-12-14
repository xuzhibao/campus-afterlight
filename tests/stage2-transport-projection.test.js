import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Scene} from 'three';
import {CommandQueue} from '../src/ember/core/command-queue.js';
import {MapLoader} from '../src/ember/core/map-loader.js';
import {SimEngine,FIXED_DT} from '../src/ember/core/sim-engine.js';
import {addUnit} from '../src/ember/render/actors.js';
import {convoyStatus} from '../src/ember/ui/convoy.js';
import {overhead,unitReadouts} from '../src/ember/ui/field-geometry.js';
import {CameraRig} from '../src/ember/camera-rig.js';

const read = file => JSON.parse(readFileSync(new URL('../public/'+file,import.meta.url)));
const data = 'ember-campus/data/';
const config = read(data+'maps/r277_south.json'), factions = read(data+'factions.json');
const world = read(config.source.manifest), buildings = read(config.source.buildings);
const events = read(data+'events.json'), seats = Object.keys(factions.factions);
for (const seat of seats) {
  test(seat+' cargo, the dispatch key and the ledger agree from first claim to actual handoff',()=>{
    const map = MapLoader.load(config,world,buildings,{playerFactionId:seat,factions,events});
    const sim = new SimEngine({map,seed:1,localRival:true});
    assert.ok(sim.queue instanceof CommandQueue);
    const post = map.spawns.find(s=>s.factionId===seat).zoneId;
    const worker = seat+'-engineer', carrier = seat+'-logistics';
    const other = seats.find(s=>s!==seat);
    const dispatch = (f,ids) => convoyStatus(f,seat,f.map.zones[post],ids);
    const scene = new Scene(), marks = new Scene();
    let prev = sim.snapshot(seat), loaded = 0, paid = 0;
    const model = addUnit(scene,marks,prev.entities.units[carrier]);
    const parcel = scene.getObjectByName('sealed-cache');
    assert.equal(dispatch(prev,[carrier]).assist,false);
    assert.equal(dispatch(prev,[worker]).text,'');
    assert.ok(sim.queue.enqueue({type:'UNIT_ORDER',seq:1,tick:1,factionId:seat,actorId:worker,
      payload:{order:'capture',unitIds:[worker],targetId:post}}).ok);
    for (let tick=1;tick<=400;tick++) {
      sim.step(FIXED_DT);
      const frame = sim.snapshot(seat);
      const zone = frame.map.zones[post], cart = frame.entities.units[carrier];
      const {cargo,lastDelivery} = cart.transport;
      const row = dispatch(frame,[worker]);
      assert.equal(dispatch(frame,[carrier]).assist,zone.ownerFactionId===seat);
      assert.equal(row.assist,false);
      model.project(prev.entities.units[carrier],cart,1,tick,false,false);
      assert.equal(parcel.visible,Boolean(cargo));
      if (cargo) {
        loaded ||= tick;
        assert.match(row.text,/在途.*建材12.*补给1/);
        assert.equal(frame.factions[seat].resources.scrap,180);
        const foe = sim.snapshot(other);
        assert.equal(convoyStatus(foe,other,foe.map.zones[post],[]).text,'');
        assert.equal(foe.map.zones[post].supplyCache,undefined);
      }
      if (lastDelivery) {
        paid = tick;
        assert.match(row.text,/入库.*建材\+12.*上限\+1/);
        assert.equal(frame.factions[seat].resources.scrap,192);
        assert.equal(frame.factions[seat].resources.rationsCap,13);
        break;
      }
      prev=frame;
    }
    assert.ok(paid>loaded && loaded>0);
    for (let i=0;i<120;i++) sim.step(FIXED_DT);
    assert.equal(dispatch(sim.snapshot(seat),[worker]).text,'');
    assert.match(dispatch(sim.snapshot(seat),[carrier]).text,/补盾/);
    model.remove();
    assert.equal(scene.children.length+marks.children.length,0);
  });
}

test('Freeband can bring its injured guard back after the patrol leaves, with both readouts kept apart',()=>{
  const seat = 'freeband', guard = seat+'-vanguard', truck = seat+'-logistics';
  const map = MapLoader.load(config,world,buildings,{playerFactionId:seat,factions,events});
  const sim = new SimEngine({map,seed:1,localRival:true});
  const radio = Object.values(map.zones).find(z=>z.node);
  const send = (seq,tick,id) => sim.queue.enqueue({seq,tick,factionId:seat,actorId:id,type:'UNIT_ORDER',
    payload:{unitIds:[id],order:'capture',targetId:radio.id,queue:false}});
  const rig = new CameraRig({clientWidth:720,clientHeight:405});
  rig.target=[radio.x,3.25,radio.z];
  rig.height=42;
  rig.setAnglePreset('dimetric');
  let sent=false, escort=false, receipt=false, injuredHp;
  for (let tick=1;tick<=2200;tick++) {
    if (tick===201) assert.ok(send(1,tick,guard).ok);
    sim.step(FIXED_DT);
    const frame=sim.snapshot(seat);
    const row=convoyStatus(frame,seat,frame.map.zones[radio.id],[truck]);
    if (!sent && row.assist) {
      assert.equal(frame.map.zones[radio.id].ownerFactionId,seat);
      injuredHp=frame.entities.units[guard].hp;
      assert.ok(send(2,tick+1,truck).ok);
      sent=true;
    }
    const {units}=frame.entities;
    const carrier=units[truck];
    if (carrier.transport.phase==='escort') {
      const bars=unitReadouts(rig,units);
      const a=bars.find(b=>b.unit.id===guard), b=bars.find(b=>b.unit.id===truck);
      assert.ok(Math.abs(a.y-b.y)>=14);
      assert.equal(carrier.escortWith,guard);
      assert.match(row.text,/护送.*护卫/);
      escort=true;
    }
    if (carrier.transport.lastEscort) {
      assert.match(row.text,/护卫.*返站/);
      const patient=units[guard];
      assert.equal(carrier.transport.lastEscort.unitId,guard);
      assert.equal(patient.hp,injuredHp);
      assert.deepEqual([patient.x,patient.z],[carrier.x,carrier.z]);
      assert.equal(patient.escortWith,undefined);
      assert.equal(carrier.escortWith,undefined);
      assert.equal(carrier.transport.phase,'idle');
      for (const [clientWidth,clientHeight] of [[720,405],[854,480],[1280,720],[1920,1080]]) {
        const view=new CameraRig({clientWidth,clientHeight});
        view.target=[patient.x,3.25,patient.z];
        for (const height of [18,42,84]) {
          view.height=height;
          view.setAnglePreset('dimetric');
          for (let i=0;i<5;i++) {
            if (i===4) view.setAnglePreset('north');
            const bars=unitReadouts(view,units);
            const ward=bars.find(b=>b.unit.id===guard), driver=bars.find(b=>b.unit.id===truck);
            assert.equal(ward.unit.hp,injuredHp);
            assert.equal(driver.unit.hp,carrier.hp);
            assert.equal(driver.x,ward.x);
            assert.ok(ward.y-driver.y>=15,'the full carrier must not conceal the injured guard');
            if (height===18 && i===4) assert.equal(ward.y-driver.y,15);
            view.turnDimetric();
          }
        }
      }
      receipt=true;
      break;
    }
  }
  assert.ok(sent&&escort&&receipt);
  const next=sim.snapshot(seat).meta.tick+1;
  assert.ok(sim.enqueue({seq:3,tick:next,factionId:seat,actorId:truck,type:'UNIT_ORDER',
    payload:{unitIds:[truck],order:'move',targetPos:{x:radio.x,z:radio.z}}}).ok);
  for (let i=0;i<50;i++) sim.step(FIXED_DT);
  const units=sim.snapshot(seat).entities.units;
  rig.target=[units[guard].x,3.25,units[guard].z];
  rig.height=18;
  rig.setAnglePreset('north');
  const bars=unitReadouts(rig,units);
  for (const id of [guard,truck]) {
    const expected=overhead(rig,units[id],2.3);
    assert.equal(bars.find(b=>b.unit.id===id).y,Math.round(expected.y)-5);
  }
});

test('an explicitly posted carrier reports a real shield transfer without claiming an evacuation',()=>{
  const seat='ironhearth', guard=seat+'-vanguard', truck=seat+'-logistics';
  const map=MapLoader.load(config,world,buildings,{playerFactionId:seat,factions,events});
  const sim=new SimEngine({map,seed:1,localRival:true});
  const zone=Object.values(map.zones).find(z=>z.node);
  const post=(seq,tick,actorId,order,targetId)=>sim.queue.enqueue({seq,tick,factionId:seat,actorId,type:'UNIT_ORDER',
    payload:{order,unitIds:[actorId],targetId,queue:false}});
  for (let tick=1;tick<=1450;tick++) {
    if (tick===201) assert.ok(post(1,tick,guard,'capture',zone.id).ok);
    if (tick===901) assert.ok(post(2,tick,truck,'follow',guard).ok);
    sim.step(FIXED_DT);
    const frame=sim.snapshot(seat);
    const support=frame.entities.units[truck].transport;
    if (support.lastShield) {
      const row=convoyStatus(frame,seat,frame.map.zones[zone.id],[truck]);
      assert.match(row.text,/护卫.*补盾\+10/);
      assert.match(row.detail,/30\/40/);
      assert.equal(support.auto,false);
      assert.equal(frame.entities.units[guard].shield,10);
      assert.equal(support.lastEscort,undefined);
      return;
    }
  }
  assert.fail('运输班组未向护卫补盾');
});

test('intercepted return freight is reported only to its owner and never appears as a delivery',()=>{
  const seat='ironhearth', other='freeband';
  const map=MapLoader.load(config,world,buildings,{playerFactionId:seat,factions,events});
  const sim=new SimEngine({map,seed:1});
  const radio=Object.values(map.zones).find(z=>z.node);
  const post=map.spawns.find(s=>s.factionId===seat).zoneId;
  const depot=map.powerGraph.nodes.find(n=>n.factionId===seat && n.home);
  let seq=0;
  function order(side,kinds,goal) {
    const unitIds=kinds.map(k=>side+'-'+k);
    const payload=typeof goal==='string' ? {order:'capture',targetId:goal} : {order:'move',targetPos:goal};
    assert.ok(sim.enqueue({seq:++seq,tick:sim.snapshot(side).meta.tick+1,factionId:side,actorId:unitIds[0],
      type:'UNIT_ORDER',payload:{unitIds,...payload}}).ok);
  }
  order(seat,['logistics'],radio);
  order(seat,['vanguard'],radio.id);
  order(seat,['engineer'],post);
  order(other,['hero'],map.zones[post]);
  for (let tick=1;tick<=2000;tick++) {
    if (tick===434) {
      order(seat,['engineer','hero'],depot);
      order(seat,['logistics'],radio.id);
      order(other,['hero'],post);
    }
    assert.ok(sim.step(FIXED_DT).results.every(r=>r.ok));
    const frame=sim.snapshot(other), cart=frame.entities.units[other+'-logistics'];
    if (cart.hp>0) continue;
    assert.equal(cart.transport.cargo.zoneId,post);
    assert.equal(frame.factions[other].resources.scrap,180);
    const row=convoyStatus(frame,other,frame.map.zones[post],[]);
    assert.equal(row.text,'押运中断 · 未入库');
    assert.equal(row.assist,false);
    const viewer=sim.snapshot(seat);
    assert.notEqual(convoyStatus(viewer,seat,viewer.map.zones[post],[]).text,row.text);
    return;
  }
  assert.fail('返程途中未遭截停');
});
