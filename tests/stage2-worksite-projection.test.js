import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Group,Matrix4,Vector3} from 'three';
import {MapLoader} from '../src/ember/core/map-loader.js';
import {CommandQueue} from '../src/ember/core/command-queue.js';
import {SimEngine,FIXED_DT} from '../src/ember/core/sim-engine.js';
import {BLUEPRINTS,blueprintStats,previewBuild} from '../src/ember/core/blueprint-system.js';
import {CameraRig} from '../src/ember/camera-rig.js';
import {worldFromPixel} from '../src/ember/tiled-campus.js';
import {createStructures} from '../src/ember/render/battlefield.js';
import {commandPort} from '../src/ember/ui/orders.js';
import {workOrders,siteStatus,buildQuote} from '../src/ember/ui/worksite.js';
import {screen,overhead,unitReadouts,zoneAnchor,hitTarget,sitePlates} from '../src/ember/ui/field-geometry.js';

const read = path=>JSON.parse(readFileSync(new URL('../public/'+path,import.meta.url)));
const dir='ember-campus/data/', config=read(dir+'maps/r277_south.json');
const manifest=read(config.source.manifest), buildings=read(config.source.buildings);
const factions=read(dir+'factions.json'), events=read(dir+'events.json'), {sun}=read(dir+'maps/'+config.sceneGeometry);
const seats={ironhearth:[1488,1520,1504],freeband:[1184,912,960]};
const pixel=(u,v)=>{const [x,z]=worldFromPixel(u,v);return {x,z};};

function start(id,localRival=true) {
  const map=MapLoader.load(config,manifest,buildings,{factions,events,playerFactionId:id});
  const sim=new SimEngine({map,seed:1,localRival});
  assert.ok(sim.queue instanceof CommandQueue);
  const own=new Group(), enemy=new Group(), memory=new Group();
  const layer=createStructures(site=>site.factionId===id ? own : enemy,memory,sun);
  let frame=sim.snapshot(id), picked;
  const view=()=>frame;
  const messages=[];
  const radio=message=>messages.push(message);
  const port=commandPort(view,id,c=>sim.submit(id,c.type,c.payload,c.actorId),radio);
  const orders=workOrders(port.request,radio);
  const post=(kind,at)=>orders.place(kind,at,key=>{picked=key;});
  const item=()=>frame.entities.structures[picked];
  const funds=()=>frame.factions[id].resources;
  const slip=(key=picked)=>siteStatus(frame,id,[key]);
  function advance(n=1) {
    for (let i=0;i<n;i++) {
      const {results}=sim.step(FIXED_DT);
      assert.ok(results.every(r=>r.ok),JSON.stringify(results));
      frame=sim.snapshot(id);
      port.receive(results);
      layer.sync(frame);
    }
  }
  layer.sync(frame);
  return {map,sim,view,messages,own,orders,post,item,funds,slip,advance,send:port.request};
}

function checkPicks(frame,site,worker) {
  const structures=Object.values(frame.entities.structures);
  for (const [clientWidth,clientHeight,top,bottom] of [[720,405,42,311],[854,480,42,364],[1280,720,46,584],[1920,1080,54,908]]) {
    const rig=new CameraRig({clientWidth,clientHeight});
    rig.target=[worker.x,3.25,worker.z];
    rig.height=42;
    rig.setAnglePreset('dimetric');
    for (let i=0;i<5;i++) {
      if (i===4) rig.setAnglePreset('north');
      for (const h of [0,.8,1.6]) {
        const {x,y}=screen(rig,site,h);
        assert.equal(hitTarget(rig,frame,{x:Math.round(x),y:Math.round(y)}).structure?.id,site.id);
      }
      const bars=unitReadouts(rig,frame.entities.units,structures);
      const rails=bars.concat({x:screen(rig,site).x-20,y:overhead(rig,site,2.5).y,foot:screen(rig,site).y});
      const labels=Object.values(frame.map.zones).map(z=>{
        const width=(z.node?.name ?? z.name).length*12+12;
        return {...zoneAnchor(rig,z,width,rails,top),width};
      });
      const [plate]=sitePlates(rig,structures,bars,labels,top,bottom);
      if (!site.construction) assert.equal(plate,undefined);
      else {
        assert.ok(plate,site.id+' '+clientWidth+' '+i);
        const {x,y}=plate;
        assert.ok(y-18>=top+4 && y+6<=bottom-4);
        for (const b of bars) assert.ok(x+40<=b.x-13 || x-40>=b.x+41 || y+10<=b.y-7 || y-22>=b.foot);
        for (const z of labels) assert.ok(x+40<=z.x-z.width/2 || x-40>=z.x+z.width/2 || y+10<=z.y-18 || y-22>=z.y+1);
      }
      rig.turnDimetric();
    }
  }
}

for (const [id,[u,v,tail]] of Object.entries(seats)) {
  test(id+': settled pads retain selection and clear the scaffold, their meter and their crew assignment together',()=>{
    const {map,view,sim,post,item,slip,funds,advance,own}=start(id);
    const worker=id+'-engineer', spec=BLUEPRINTS.standards.turret;
    for (const [i,row] of [v,v+16,v+32,tail].entries()) {
      const target=pixel(u,row);
      const quote=previewBuild(view(),id,spec.id,target,map.nav);
      assert.match(buildQuote(spec,blueprintStats(spec),quote),i===3 ? /40.*25.*5s/ : /40.*25.*3s/);
      post('turret',target);
      post('turret',target);
      assert.equal(sim.queue.size,1);
      assert.equal(funds().scrap,180-40*i);
      advance();
      const key=item().id, model=own.getObjectByName(key);
      const n=quote.remainingTicks;
      assert.ok(model.children[0].isInstancedMesh);
      assert.equal(slip().rate,i===3 ? '欠电×0.6' : '额定×1');
      assert.equal(slip().progress,i===3 ? '0.6/60' : '1/60');
      assert.deepEqual(slip(worker),slip());
      assert.equal(funds().scrap,140-40*i);
      assert.equal(funds().powerUsed,10+i*25);
      checkPicks(view(),item(),view().entities.units[worker]);
      advance(n-7);
      assert.equal(slip().eta,'余0.3s');
      assert.equal(own.getObjectByName(key),model);
      advance(6);
      assert.equal(item().id,key);
      assert.equal(model.parent,null);
      assert.equal(model.children.length,0);
      assert.equal(own.children.filter(m=>m.name===key).length,1);
      assert.notEqual(own.getObjectByName(key),model);
      assert.equal(funds().powerUsed,35+i*25);
      assert.equal(slip(),null);
      assert.equal(slip(worker),null);
      checkPicks(view(),item(),view().entities.units[worker]);
    }
  });

  test(id+': paused cancellation reserves one UI command and returns the exact half unit only on resumption',()=>{
    const {sim,own,post,orders,view,item,funds,advance,send,messages,slip}=start(id);
    send('ALLOCATE_BEACON',{lifeSupport:20,overdrive:70,beacon:10});
    post('cover',pixel(u,v));
    advance(20);
    const frame=own.getObjectByName(item().id);
    assert.equal(slip().progress,'24/60');
    assert.equal(slip().rate,'工业×1.2');
    assert.equal(slip().refund,22.5);
    const survey=view();
    send('SET_PAUSED',{paused:true}); advance();
    const key=item().id;
    orders.remove(item()); orders.remove(item());
    assert.equal(orders.pending(key),true);
    assert.equal(sim.queue.size,1);
    advance(65);
    assert.equal(item().construction.progress,survey.entities.structures[key].construction.progress);
    assert.equal(own.getObjectByName(key),frame);
    assert.equal(funds().scrap,150);
    send('SET_PAUSED',{paused:false}); advance();
    assert.equal(orders.pending(key),false);
    assert.equal(own.getObjectByName(key),undefined);
    assert.equal(frame.parent,null);
    assert.equal(item(),undefined);
    assert.equal(funds().scrap,172.5);
    assert.equal(messages.filter(line=>line.includes('22.5')).length,1);
    post('relay',pixel(u,v));advance();
    assert.notEqual(item().id,key);
    send('UNIT_ORDER',{unitIds:[id+'-engineer'],order:'move',targetPos:pixel(u,v+16)});
    advance();
    assert.equal(funds().scrap,167.5);
    assert.match(messages.at(-1),/改派.*15/);
  });
}

test('the offline crew ticket holds its exact work and makes no promise of delivery',()=>{
  const {send,post,advance,slip,orders,item}=start('ironhearth');
  post('relay',pixel(1466,1482));advance(13);
  const before=slip();
  send('DEMOLISH_STRUCTURE',{structureId:'ironhearth-relay'});advance(120);
  assert.equal(slip().progress,before.progress);
  assert.equal(slip().duty,'停工');
  assert.equal(slip().rate,'断链×0');
  assert.equal(slip().eta,'');
  assert.equal(slip().refund,15);
  orders.remove(item());advance();
  assert.equal(slip(),null);
});

test('the south-field crew keeps both meter rows off the real scaffold through every bearing and course',()=>{
  const {post,advance,own,item,view}=start('ironhearth');
  for (const row of [1520,1536,1552]) {
    post('turret',pixel(1488,row));advance(60);
  }
  post('turret',pixel(1488,1504));
  for (const ticks of [5,22,25,24]) {
    advance(ticks);
    const site=item(), model=own.getObjectByName(site.id);
    model.updateMatrixWorld(true);
    const parts=model.children[0];
    const vertices=[], matrix=new Matrix4();
    for (let i=0;i<parts.count;i++) {
      parts.getMatrixAt(i,matrix);
      for (const x of [-.5,.5]) for (const y of [-.5,.5]) for (const z of [-.5,.5]) {
        vertices.push(new Vector3(x,y,z).applyMatrix4(matrix).applyMatrix4(parts.matrixWorld).toArray());
      }
    }
    for (const [clientWidth,clientHeight] of [[854,480],[720,405],[1280,720],[1920,1080]]) {
      const rig=new CameraRig({clientWidth,clientHeight});
      rig.target=[site.x,3.25,site.z];
      rig.height=42;rig.setAnglePreset('dimetric');
      for(let i=0;i<5;i++) {
        if (i===4) rig.setAnglePreset('north');
        const points=vertices.map(v=>rig.project(v)), {units,structures}=view().entities;
        const xs=points.map(v=>v.x), ys=points.map(v=>v.y);
        const left=Math.min(...xs), right=Math.max(...xs), top=Math.min(...ys), bottom=Math.max(...ys);
        for (const b of unitReadouts(rig,units,Object.values(structures))) {
          assert.ok(b.x+41<=left-3 || b.x-1>=right+3 || b.y+6<=top-3 || b.y-7>=bottom+3,
            clientWidth+' / '+i+' / '+b.unit.id+' crosses the frame');
        }
        rig.turnDimetric();
      }
    }
  }
});

test('a departing observer keeps a fixed silhouette and cannot target, time or cash out a hidden site',()=>{
  const {sim,post,item,advance}=start('ironhearth',false);
  const seat='freeband',actorId=seat+'-hero';
  const scout=new Group(), live=new Group(), memory=new Group();
  const layer=createStructures(b=>b.factionId===seat ? scout : live,memory,sun);
  const observe=()=>{
    const frame=sim.snapshot(seat);
    layer.sync(frame);
    return frame;
  };
  let seq=0;
  function order(type,payload) {
    const tick=sim.snapshot(seat).meta.tick+1;
    assert.ok(sim.enqueue({seq:++seq,tick,type,factionId:seat,actorId,payload}).ok);
  }
  const at=pixel(1572,1520), pad=pixel(1488,1520);
  order('UNIT_ORDER',{unitIds:[actorId],order:'move',targetPos:at});
  advance(686);
  order('HERO_CONTROL',{moveVec:{x:0,z:0}});
  post('turret',pad);advance();
  const key=item().id;
  const visible=observe();
  assert.deepEqual(Object.keys(visible.entities.structures[key].construction),['progress']);
  assert.equal(siteStatus(visible,seat,[key]),null);
  const body=live.getObjectByName(key);
  assert.ok(body.children[0].isInstancedMesh);
  const rig=new CameraRig({clientWidth:854,clientHeight:480});
  rig.target=[pad.x,3.25,pad.z];
  rig.height=42;
  rig.setAnglePreset('north');
  const focus=screen(rig,pad);
  assert.equal(hitTarget(rig,visible,focus).structure.id,key);
  order('HERO_CONTROL',{castSlot:'R',aimPos:pad,audioMod:{band:'high',rms:1,beat:true}});
  advance();
  order('HERO_CONTROL',{castSlot:'Shift',aimPos:pixel(1602,1520)});
  advance();
  const past=observe();
  assert.equal(live.getObjectByName(key),undefined);
  assert.equal(memory.getObjectByName(key),body);
  assert.equal(hitTarget(rig,past,focus).structure,undefined);
  advance(64);
  assert.ok(item().powered);
  const unseen=observe();
  assert.deepEqual(unseen.entities.structures[key],past.entities.structures[key]);
  assert.equal(memory.getObjectByName(key),body);
  order('HERO_CONTROL',{castSlot:'Shift',aimPos:at});advance();
  const now=observe();
  assert.equal(body.parent,null);
  assert.equal(body.children.length,0);
  assert.ok(live.getObjectByName(key));
  assert.equal(hitTarget(rig,now,focus).structure.id,key);
});
