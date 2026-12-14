import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Group} from 'three';
import {MapLoader} from '../src/ember/core/map-loader.js';
import {CommandQueue} from '../src/ember/core/command-queue.js';
import {SimEngine,FIXED_DT} from '../src/ember/core/sim-engine.js';
import {CameraRig} from '../src/ember/camera-rig.js';
import {worldFromPixel} from '../src/ember/tiled-campus.js';
import {commandPort} from '../src/ember/ui/orders.js';
import {barrierAt,clearanceStatus,dispatchClearance} from '../src/ember/ui/clearance.js';
import {createFieldProps} from '../src/ember/render/battlefield.js';

const read = file=>JSON.parse(readFileSync(new URL('../public/'+file,import.meta.url)));
const data = 'ember-campus/data/';
const config = read(data+'maps/r277_south.json');
const world = read(config.source.manifest), buildings = read(config.source.buildings);
const factions = read(data+'factions.json'), events = read(data+'events.json');
const {sun} = read(data+'maps/'+config.sceneGeometry);
const point = (u,v)=>{const [x,z] = worldFromPixel(u,v);return {x,z};};
const coords = p=>[p.x,p.z];

function deployment(seat,localRival=true) {
  const map = MapLoader.load(config,world,buildings,{factions,events,playerFactionId:seat});
  const sim = new SimEngine({map,seed:1,localRival});
  assert.ok(sim.queue instanceof CommandQueue);
  const worker=seat+'-engineer', guard=seat+'-vanguard';
  const [site] = Object.values(map.barriers);
  const group = new Group(), props = createFieldProps(group,map.nav.cell,sun);
  const issued=[], messages=[];
  const radio = line=>messages.push(line);
  let frame = sim.snapshot(seat);
  const current = ()=>frame;
  const port=commandPort(current,seat,command=>{
    const {factionId,type,payload,actorId}=command;
    const result=sim.submit(factionId,type,payload,actorId);
    issued.push({...command,seq:result.seq,tick:result.tick});
    return result;
  },radio);
  const card = (ids=[worker])=>clearanceStatus(frame,seat,ids);
  const clear = (ids,shift=false)=>dispatchClearance(card(ids),shift,port.request,radio);
  const route = pos=>port.request('UNIT_ORDER',{order:'move',unitIds:[worker],targetPos:pos,queue:false});
  function step(n=1) {
    for(let i=0;i<n;i++) {
      const result=sim.step(FIXED_DT);
      assert.ok(result.results.every(r=>r.ok),JSON.stringify(result));
      frame=sim.snapshot(seat);
      port.receive(result.results);
      props.sync(frame);
    }
  }
  props.sync(frame);
  return {seat,map,site,worker,guard,group,issued,messages,port,current,route,card,clear,step};
}

for (const seat of Object.keys(factions.factions)) {
  test(seat+' patrol exposes the actual closure, only an engineer can dispatch and the same pixel reopens',()=>{
    const {map,site,worker,guard,group,issued,messages,port,current,route,card,clear,step}=deployment(seat);
    const crew=()=>current().entities.units[worker];
    const stock=()=>current().factions[seat].resources.scrap;
    assert.equal(group.children.length,0);
    assert.equal(card(),null);
    assert.equal(barrierAt(current(),map.nav,site),undefined);
    port.request('UNIT_ORDER',{order:'capture',unitIds:[guard],targetId:site.zoneId,queue:false});
    step(369);
    const station=point(1040,1232);
    route(station);
    step(700);
    assert.deepEqual(coords(crew()),coords(station));
    assert.equal(group.children.length,1);
    assert.equal(card().site.id,site.id);
    assert.equal(card().reason,'');
    const commands=issued.length;
    clear([guard]);
    assert.match(messages.at(-1),/工程/);
    clear([worker],true);
    assert.match(messages.at(-1),/Shift/);
    assert.equal(issued.length,commands);
    for (const [clientWidth,clientHeight] of [[720,405],[854,480],[1280,720],[1920,1080]]) {
      const rig=new CameraRig({clientWidth,clientHeight});
      rig.height=42;
      rig.target=[site.x,3.25,site.z];
      rig.setAnglePreset('dimetric');
      for (let i=0;i<5;i++) {
        if (i===4) rig.setAnglePreset('north');
        for (const [u,v,match] of [[1072,1232,true],[1056,1216,true],[1087,1247,true],
          [1055,1232,false],[1088,1232,false],[1072,1215,false],[1072,1248,false]]) {
          const p=point(u,v), screen=rig.project([p.x,3.25,p.z]);
          const [x,,z]=rig.ground(screen.x,screen.y);
          assert.equal(Boolean(barrierAt(current(),map.nav,{x,z})),match);
        }
        rig.turnDimetric();
      }
    }
    const object=group.children[0];
    let disposed=false;
    object.traverse(o=>o.geometry?.addEventListener('dispose',()=>{disposed=true;}));
    clear([guard,worker]);
    assert.deepEqual(issued.at(-1),{seq:commands+1,tick:current().meta.tick+1,factionId:seat,
      actorId:worker,type:'DEMOLISH_STRUCTURE',payload:{structureId:site.id}});
    assert.equal(stock(),180);
    step();
    for(let n=0;n<100 && crew().clearance?.approaching;n++) step();
    assert.ok(crew().clearance);
    const left=crew().clearance.remainingTicks;
    assert.ok(left>1 && left<=site.clearTicks);
    step(left-1);
    assert.equal(crew().clearance.remainingTicks,1);
    assert.equal(stock(),180);
    assert.ok(card().reason);
    assert.equal(group.children[0],object);
    step();
    assert.equal(stock(),180+site.salvageScrap);
    assert.equal(crew().lastClearance.tick,current().meta.tick);
    assert.equal(card(),null);
    assert.equal(group.children.length,0);
    assert.ok(disposed);
    assert.equal(barrierAt(current(),map.nav,site),undefined);
    route({x:site.x,z:site.z});
    step(75);
    assert.deepEqual(coords(crew()),coords(site));
    assert.equal(stock(),180+site.salvageScrap);
  });
}

test('lost sight leaves a dim field prop without a usable command or a live hit region',()=>{
  const {map,site,current,route,group,worker,card,step}=deployment('ironhearth',false);
  const {x,z}=current().entities.units[worker];
  route(point(1040,1232));
  step(690);
  const model=group.children[0];
  assert.ok(model && card());
  route({x,z});
  step(690);
  assert.equal(group.children[0],model);
  assert.ok(current().map.barriers[site.id].lastSeenTick<current().meta.tick);
  assert.equal(card(),null);
  assert.equal(barrierAt(current(),map.nav,site),undefined);
  route(point(1040,1232));
  step(690);
  assert.equal(group.children[0],model);
  assert.equal(card().site.id,site.id);
});
