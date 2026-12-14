import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MapLoader } from '../src/ember/core/map-loader.js';
import { SimEngine, FIXED_DT } from '../src/ember/core/sim-engine.js';
import { CommandQueue } from '../src/ember/core/command-queue.js';
import { blueprintStats, previewBuild } from '../src/ember/core/blueprint-system.js';
import { worldFromPixel } from '../src/ember/tiled-campus.js';

const read = file=>JSON.parse(readFileSync(new URL('../public/'+file,import.meta.url)));
const config=read('ember-campus/data/maps/r277_south.json');
const manifest=read(config.source.manifest), buildings=read(config.source.buildings);
const factionId='ironhearth', actorId='crew-01';
const point = (px,py) => { const [x,z]=worldFromPixel(px,py); return {x,z}; };
const move = targetPos=>({unitIds:[actorId],order:'move',targetPos});
const build = (blueprintId,pos=point(328,2824))=>({blueprintId,pos,rotation:0});
const switchSlot = (blueprintId,targetStructureId,slot='trigger',moduleId='sonic')=>
  ({blueprintId,targetStructureId,slot,moduleId});
const save = (blueprintId,slot,moduleId,saveAs='北廊值守')=>({blueprintId,slot,moduleId,saveAs});

// Same R277 post, buildings, blocked wall and relay as the Stage 1 fixture.
// Supply only the starting stock needed by each case. Travel to the bench via
// the live queue: the generator looks close but the wall forces a five-leg trip.
function match(scrap=180,emberCore=3) {
  const opening = structuredClone(config);
  Object.assign(opening.factions[factionId].resources,{scrap,emberCore});
  const map=MapLoader.load(opening,manifest,buildings);
  const sim=new SimEngine({map,seed:2042});
  assert.ok(sim.queue instanceof CommandQueue);
  let seq=0, tick=0;
  const view=()=>sim.snapshot(factionId);
  const stock=()=>view().factions[factionId].resources;
  const at=id=>view().entities.structures[id];
  const send=(type,payload)=>{
    const cmd={seq:++seq,tick:tick+1,actorId,factionId,type,payload};
    assert.equal(sim.queue.enqueue(cmd).ok,true);
    return cmd;
  };
  function step(n=1) {
    let result;
    for(let i=0;i<n;i++) { result=sim.step(FIXED_DT); tick=result.tick; }
    return result.results;
  }
  function run(type,payload) {
    send(type,payload);
    return step()[0];
  }
  const preview=(id,pos)=>previewBuild(view(),factionId,id,pos,map.nav);
  assert.equal(run('UNIT_ORDER',move(point(328,2836))).ok,true);
  step(189);
  assert.deepEqual(view().entities.units[actorId].path,[]);
  return {sim,view,stock,at,send,run,step,preview};
}

test('R277 plans are faction-owned; naming, chaining and revising cannot rewrite an installed kit',()=>{
  function play(){
    const {view,at,stock,run}=match();
    const first=run('MODIFY_BLUEPRINT_SLOT',save('turret','trigger','sonic'));
    assert.equal(first.ok,true);
    const id=first.custom.id;
    const second=run('MODIFY_BLUEPRINT_SLOT',save(id,'delivery','chain'));
    assert.equal(second.custom.id,id);
    assert.equal(second.custom.trigger,'sonic');
    assert.equal(second.custom.delivery,'chain');
    assert.equal(first.custom.delivery,'direct');
    assert.equal(stock().scrap,180);
    assert.equal(stock().emberCore,3);
    assert.equal(run('MODIFY_BLUEPRINT_SLOT',save('relay','trigger','sonic')).code,'NAME_TAKEN');
    assert.equal(run('MODIFY_BLUEPRINT_SLOT',save('turret','effect','sonic')).code,'LOCKED_SLOT');
    assert.equal(run('MODIFY_BLUEPRINT_SLOT',save('cover','delivery','sonic')).code,'NO_MODULE');
    const placed=run('BUILD_BLUEPRINT',build(id));
    assert.equal(placed.ok,true);
    assert.deepEqual(placed.spent,{scrap:52,emberCore:1});
    assert.equal(stock().scrap,128);
    assert.equal(stock().emberCore,2);
    assert.equal(stock().powerUsed,30);
    assert.equal(run('MODIFY_BLUEPRINT_SLOT',save(id,'trigger','auto')).ok,true);
    assert.equal(view().factions[factionId].customBlueprints[id].trigger,'auto');
    assert.equal(at(placed.structureId).blueprint.trigger,'sonic');
    assert.equal(at(placed.structureId).blueprint.delivery,'chain');
    assert.equal(run('MODIFY_BLUEPRINT_SLOT',switchSlot('cover',placed.structureId)).code,'NO_BLUEPRINT');
    assert.equal(run('MODIFY_BLUEPRINT_SLOT',switchSlot(id,placed.structureId)).code,'NO_CHANGE');
    return view();
  }
  assert.deepEqual(play(),play());
});

for(const blueprintId of ['turret','relay','cover']) {
  test('R277 '+blueprintId+': 79/80 ticks, both field slots, pause, one payment and one recovery',()=>{
    const {sim,view,stock,at,send,step,run,preview}=match();
    const offer=preview(blueprintId,point(328,2824));
    assert.equal(offer.ok,true);
    const cmd=send('BUILD_BLUEPRINT',build(blueprintId));
    assert.equal(sim.queue.enqueue(cmd).code,'DUPLICATE');
    send('BUILD_BLUEPRINT',build(blueprintId));
    assert.equal(stock().scrap,180);
    const [placed,overlap]=step();
    const id=placed.structureId;
    assert.deepEqual(placed.spent,offer.cost);
    assert.equal(overlap.code,'OCCUPIED');
    const rated=blueprintStats(at(id).blueprint);
    assert.equal(stock().scrap,180-rated.scrapCost);
    assert.equal(stock().powerUsed,10+rated.power);
    assert.equal(at(id).maxHp,rated.hp);
    assert.equal(at(id).powered,true);
    send('MODIFY_BLUEPRINT_SLOT',switchSlot(blueprintId,id));
    send('MODIFY_BLUEPRINT_SLOT',switchSlot(blueprintId,id));
    const [accepted,repeat]=step();
    assert.equal(accepted.ok,true);
    assert.equal(repeat.code,'IN_PROGRESS');
    step(78);
    assert.equal(at(id).retrofit.remainingTicks,1);
    assert.equal(at(id).blueprint.trigger,'auto');
    assert.equal(stock().scrap,180-rated.scrapCost);
    const tick=view().meta.tick;
    assert.ok(run('SET_PAUSED',{paused:true}).ok);
    step(20);
    assert.equal(view().meta.tick,tick);
    assert.equal(at(id).retrofit.remainingTicks,1);
    assert.ok(run('SET_PAUSED',{paused:false}).ok);
    assert.equal(at(id).retrofit,undefined);
    assert.equal(at(id).blueprint.trigger,'sonic');
    assert.equal(stock().powerUsed,10+rated.power*.8);
    assert.equal(stock().scrap,176-rated.scrapCost);
    assert.ok(run('MODIFY_BLUEPRINT_SLOT',switchSlot(blueprintId,id,'delivery','chain')).ok);
    step(78);
    assert.equal(at(id).blueprint.delivery,'direct');
    assert.equal(stock().emberCore,3);
    step();
    assert.equal(at(id).blueprint.delivery,'chain');
    assert.equal(stock().emberCore,2);
    const paid=rated.scrapCost+12;
    assert.equal(stock().scrap,180-paid);
    send('DEMOLISH_STRUCTURE',{structureId:id});
    send('DEMOLISH_STRUCTURE',{structureId:id});
    const [reclaim,duplicate]=step();
    assert.equal(reclaim.refund,paid*.75);
    assert.equal(duplicate.ok,false);
    assert.equal(stock().scrap,180-paid*.25);
    assert.equal(stock().powerUsed,10);
    assert.equal(stock().emberCore,2);
    assert.equal(at(id),undefined);
  });
}

test('R277 remote engineer: travel is not work, reassignment voids the reservation, demolition cannot settle it',()=>{
  const {stock,at,run,step,preview}=match(59,1);
  const remote=run('BUILD_BLUEPRINT',build('turret',point(328,2796)));
  assert.equal(remote.ok,true);
  const id=remote.structureId;
  const request=switchSlot('turret',id,'delivery','chain');
  assert.ok(run('MODIFY_BLUEPRINT_SLOT',request).ok);
  step(10);
  assert.equal(at(id).retrofit.approaching,true);
  assert.equal(at(id).retrofit.remainingTicks,80);
  assert.equal(stock().scrap,19);
  assert.equal(stock().emberCore,1);
  assert.equal(preview('relay',point(312,2830)).missing.scrap,9);
  assert.ok(run('UNIT_ORDER',move(point(328,2836))).ok);
  assert.equal(at(id).retrofit,undefined);
  step(100);
  assert.equal(at(id).blueprint.delivery,'direct');
  assert.equal(stock().scrap,19);
  assert.equal(preview('relay',point(312,2830)).missing.scrap,1);
  assert.ok(run('MODIFY_BLUEPRINT_SLOT',request).ok);
  step(19);
  assert.equal(at(id).retrofit.approaching,false);
  assert.equal(at(id).retrofit.remainingTicks,80);
  step(79);
  assert.equal(at(id).retrofit.remainingTicks,1);
  assert.equal(run('DEMOLISH_STRUCTURE',{structureId:id}).refund,30);
  step(5);
  assert.equal(stock().scrap,49);
  assert.equal(stock().emberCore,1);
  assert.equal(stock().powerUsed,10);
});

test('R277 preview and command reject the same wall, missing materials, missing core and broken wire',()=>{
  const {stock,run,preview}=match(40,0);
  const wall=point(336,2864);
  assert.equal(preview('turret',wall).code,'BLOCKED');
  assert.equal(run('BUILD_BLUEPRINT',build('turret',wall)).code,'BLOCKED');
  const variant=run('MODIFY_BLUEPRINT_SLOT',save('relay','delivery','chain'));
  assert.equal(variant.ok,true);
  assert.deepEqual(run('BUILD_BLUEPRINT',build(variant.custom.id)).missing,{emberCore:1});
  assert.equal(stock().scrap,40);
  assert.equal(run('BUILD_BLUEPRINT',build('relay')).spent.scrap,20);
  assert.deepEqual(run('BUILD_BLUEPRINT',build('turret',point(312,2830))).missing,{scrap:20});
  assert.equal(stock().scrap,20);
  assert.ok(run('DEMOLISH_STRUCTURE',{structureId:'supply'}).ok);
  assert.equal(preview('relay',point(312,2830)).code,'NO_LINK');
  assert.equal(run('BUILD_BLUEPRINT',build('relay',point(312,2830))).code,'NO_LINK');
  assert.equal(stock().scrap,20);
});
