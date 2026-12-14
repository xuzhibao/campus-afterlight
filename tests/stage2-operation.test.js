import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MapLoader } from '../src/ember/core/map-loader.js';
import { SimEngine, FIXED_DT } from '../src/ember/core/sim-engine.js';
import { CommandQueue } from '../src/ember/core/command-queue.js';
import { WALK, worldFromPixel, tiledNavClass, tiledFootFree, tiledLineClear } from '../src/ember/tiled-campus.js';

const read = key => JSON.parse(readFileSync(new URL('../public/' + key, import.meta.url)));
const config = read('ember-campus/data/maps/r277_south.json');
const manifest = read(config.source.manifest), volumes = read(config.source.buildings);
const factions = read('ember-campus/data/factions.json'), events = read('ember-campus/data/events.json');
const load = (playerFactionId, data = {factions,events}) =>
  MapLoader.load(config, manifest, volumes, {...data,playerFactionId});
const iron = 'ironhearth', band = 'freeband', eventId = 'evening-study', corridor = 'teaching-corridor';

function opening(side, map = load(side)) {
  const sim = new SimEngine({map,seed:2042});
  assert.ok(sim.queue instanceof CommandQueue);
  let seq = 0, tick = 0;
  const view = id => sim.snapshot(id);
  function send(factionId, type, payload, actorId = map.factions[factionId].heroEntityId) {
    return sim.queue.enqueue({seq:++seq,tick:tick+1,factionId,actorId,type,payload});
  }
  function step(count=1) {
    let results;
    for (let i=0; i<count; i++) {
      const frame = sim.step(FIXED_DT);
      assert.equal(frame.tick,++tick);
      results = frame.results;
    }
    return results;
  }
  function order(factionId, order, targetId) {
    const unitIds = [map.factions[factionId].heroEntityId];
    assert.ok(send(factionId,'UNIT_ORDER',{order,unitIds,...(targetId ? {targetId} : {})}).ok);
    assert.ok(step()[0].ok);
  }
  function choose(factionId, choiceId) {
    assert.ok(send(factionId,'RESOLVE_EVENT',{eventId,choiceId}).ok);
  }
  return {map,view,send,step,order,choose};
}

test('R277 opens only the three authored districts, keeping all six original landmarks and both rosters distinct', () => {
  const sites = [
    ['south-gate', 1331, [1488,1520]],
    [corridor, 1449, [1040,1296]],
    ['distribution', 1465, [1104,912]]
  ];
  for (const [side,other,name] of [[iron,band,'周砺'],[band,iron,'林弦']]) {
    const {map,view,send,step} = opening(side);
    assert.deepEqual(map.nav.grid,manifest.navigation.cells);
    assert.deepEqual(map.landmarks.map(({id,name,pixel})=>[id,name,pixel]),
      manifest.tacticalPoints.map(({id,name,pixel})=>[id,name,pixel]));
    assert.deepEqual(Object.keys(map.zones),sites.map(([id])=>id));
    for (const [id,sourceId,pixel] of sites) {
      const z = map.zones[id];
      const source = manifest.authoredObjects.find(o=>o.id===sourceId);
      assert.equal(z.sourceObjectId,source.id);
      assert.equal(z.sourceName,source.name);
      assert.equal(source.sceneRole,'surface');
      assert.deepEqual([z.x,z.z],worldFromPixel(...pixel));
      assert.equal(tiledNavClass(map.nav,z.x,z.z),WALK);
      assert.equal(z.captureTicks,60);
    }
    assert.equal(map.zones[corridor].node.name,'图书馆广播接入节点');
    assert.equal(map.events[0].nodeId,map.zones[corridor].node.id);
    assert.equal(Object.keys(map.units).length,8);
    for (const u of [...Object.values(map.units),...Object.values(map.structures)])
      assert.ok(tiledFootFree(map.nav,u.x,u.z),u.id);
    const state = view(side), human = state.factions[side];
    assert.equal(human.type,'human');
    assert.equal(state.beacon.ownerFactionId,side);
    assert.equal(state.entities.units[human.heroEntityId].name,name);
    assert.equal(human.diplomacy[other],'hostile');
    assert.deepEqual(Object.values(state.entities.units).map(u=>u.kind),['hero','vanguard','engineer','logistics']);
    assert.equal(human.resources.powerProduced,80);
    assert.equal(human.resources.powerUsed,10);
    assert.equal(state.map.powerGraph.edges.length,1);
    assert.ok(send(side,'UNIT_ORDER',{unitIds:[map.factions[other].heroEntityId],order:'capture',targetId:corridor}).ok);
    assert.equal(step()[0].code,'NOT_OWNER');
  }
});

test('registration rejects detached radio terminals, invalid formations and duplicate choice identifiers', () => {
  const probes = [
    (m,f,e)=>e.events[0].nodeId='maintenance-gate',
    (m,f,e)=>e.events[0].zoneId='distribution',
    (m,f,e)=>e.events[0].choices[1].id=e.events[0].choices[0].id,
    (m,f,e)=>e.events[0].choices[0].effects.affinity='unknown',
    (m,f,e)=>e.events[0].choices[0].effects.scrap=-1,
    m=>m.zones[1].sourceObjectId=1072,
    m=>m.mvp.spawns[0].formation.hero=[336,2864],
    m=>m.mvp.spawns[0].factionId=m.mvp.spawns[1].factionId,
    m=>m.mvp.zoneIds[0]='dormitories',
    (m,f)=>delete f.factions.freeband.units.hero.skills.R
  ];
  for (const edit of probes) {
    const [m,f,e] = structuredClone([config,factions,events]);
    edit(m,f,e);
    assert.throws(()=>MapLoader.load(m,manifest,volumes,{factions:f,events:e}),/地图登记不符/);
  }
});

// Wait for real path traversal, then inspect the exact last pre-claim tick.
// No teleportation, external clock, direct zone edits or pre-armed event.
function reachTerminal(game, side) {
  const {map,view,step,order} = game;
  order(side,'capture',corridor);
  const hero = view(side).entities.units[map.factions[side].heroEntityId];
  let from = [hero.x,hero.z];
  for (const p of hero.path) {
    assert.ok(tiledLineClear(map.nav,from,p));
    from = p;
  }
  assert.deepEqual(from,[map.zones[corridor].x,map.zones[corridor].z]);
  for (let i=0; i<100; i++) {
    const z = view().map.zones[corridor];
    if (z.capturingFactionId === side) {
      step(z.captureTicks - z.captureElapsed - 1);
      assert.equal(view().map.zones[corridor].captureProgress,59/60);
      assert.deepEqual(view().campaign.activeEvents,[]);
      return;
    }
    step(10);
  }
  assert.fail('班组未能抵达广播接入点');
}

for (const [side,other,pick,expected] of [
  [iron,band,'publish',['余烬核 +1','主站供电 −20','自由频带倾向 +1']],
  [band,iron,'maintain',['建材 +30','主站供电 +20','铸火联合倾向 +1']]
]) {
  test(side + ': ownership activates a private, one-shot decision with exactly the announced consequences', () => {
    const game = opening(side);
    const {view,send,step,choose} = game;
    const before = view(side).factions[side].resources;
    assert.equal(send(side,'RESOLVE_EVENT',{eventId,choiceId:pick,scrap:1234}).code,'BAD_COMMAND');
    reachTerminal(game,side);
    choose(side,pick);
    assert.equal(step()[0].code,'EVENT_INACTIVE');
    const activated = view(side);
    assert.equal(activated.map.zones[corridor].ownerFactionId,side);
    assert.deepEqual(activated.factions[side].resources,before);
    const [event] = activated.campaign.activeEvents;
    assert.equal(event.title,'没有结束的晚自习');
    assert.deepEqual(event.choices.find(c=>c.id===pick).tags,expected);
    assert.deepEqual(view(other).campaign.activeEvents,[]);
    choose(other,pick);
    choose(side,'unknown');
    assert.deepEqual(step().map(r=>r.code),['EVENT_INACTIVE','INVALID_CHOICE']);
    assert.deepEqual(view(side).campaign.choicesMade,{});
    choose(side,pick);
    choose(side,pick==='publish'?'maintain':'publish');
    const [accepted,rejected] = step();
    assert.ok(accepted.ok);
    assert.deepEqual(accepted.tags,expected);
    assert.equal(rejected.code,'EVENT_RESOLVED');
    step(20);
    const after = view(side), f = after.factions[side];
    assert.deepEqual(after.campaign.choicesMade,{[eventId]:pick});
    assert.deepEqual(after.campaign.activeEvents,[]);
    assert.equal(f.resources.emberCore-before.emberCore,pick==='publish'?1:0);
    assert.equal(f.resources.scrap-before.scrap,pick==='maintain'?30:0);
    const delta = pick==='publish'?-20:20;
    assert.equal(f.resources.powerProduced-before.powerProduced,delta);
    assert.equal(after.map.powerGraph.nodes.find(n=>n.home).production,80+delta);
    assert.deepEqual(f.affinity,{[other]:1});
    assert.deepEqual(view(other).campaign.choicesMade,{});
    assert.equal(view(other).campaign.choiceOwners,undefined);
    choose(other,pick);
    assert.equal(step()[0].code,'EVENT_INACTIVE');
    assert.deepEqual(view(side).factions[side].resources,f.resources);
  });
}

test('an unresolved relay transfers to its new controller; an offline home cannot redirect power to the central hub', () => {
  const game = opening(iron);
  const {view,step,order,choose,send} = game;
  reachTerminal(game,iron);
  step();
  assert.equal(view(iron).campaign.activeEvents.length,1);
  order(iron,'retreat');
  step(500);
  order(band,'capture','distribution');
  step(150);
  assert.equal(view(band).map.zones.distribution.ownerFactionId,band);
  assert.equal(view(band).factions[band].resources.powerProduced,160);
  assert.ok(send(band,'DEMOLISH_STRUCTURE',{structureId:'freeband-supply'}).ok);
  assert.ok(step()[0].ok);
  reachTerminal(game,band);
  choose(iron,'publish');
  assert.equal(step()[0].code,'EVENT_INACTIVE');
  assert.deepEqual(view(iron).campaign.activeEvents,[]);
  const [event] = view(band).campaign.activeEvents;
  assert.equal(event.factionId,band);
  assert.equal(event.choices[1].tags[1],'主站离线，供电不变');
  choose(band,'maintain');
  assert.ok(step()[0].ok);
  const end = view(band);
  assert.equal(end.factions[band].resources.powerProduced,80);
  assert.equal(end.map.powerGraph.nodes.find(n=>n.zoneId==='distribution').production,80);
  assert.deepEqual(end.campaign.choicesMade,{[eventId]:'maintain'});
});

test('R277 two-seat engagement: Zhou Li marches from the south gate, Lin Xian reaches beyond direct range via the west relay',()=>{
  function play() {
    const {send,step,map,view}=opening(band);
    const targetId=map.factions[iron].heroEntityId;
    const singerId=map.factions[band].heroEntityId;
    const [x,z]=worldFromPixel(1235,815);
    const targetPos={x,z};
    const start=view(iron).entities.units[targetId];
    assert.equal(view(band).entities.units[targetId],undefined);
    assert.ok(send(iron,'UNIT_ORDER',{order:'move',unitIds:[targetId],targetPos}).ok);
    assert.ok(send(band,'HERO_CONTROL',{moveVec:{x:0,z:0}}).ok);
    assert.deepEqual(step().map(r=>r.ok),[true,true]);
    const path=view(iron).entities.units[targetId].path;
    let from=[start.x,start.z],length=0;
    for (const to of path) {
      assert.ok(tiledLineClear(map.nav,from,to));
      length+=Math.hypot(to[0]-from[0],to[1]-from[1]);from=to;
    }
    assert.deepEqual(from,[x,z]);
    step(Math.ceil(length/(start.speed*FIXED_DT))-1);
    const before=view(band),victim=before.entities.units[targetId],caster=before.entities.units[singerId];
    const relay=Object.values(before.entities.structures).find(b=>b.kind==='relay');
    assert.deepEqual([victim.x,victim.z],[x,z]);
    assert.ok(victim.shield<start.shield);
    assert.ok(relay.powered);
    assert.ok(Math.hypot(x-caster.x,z-caster.z)>caster.skills.R.range);
    assert.ok(Math.hypot(x-relay.x,z-relay.z)<=caster.skills.R.range);
    assert.ok(send(band,'HERO_CONTROL',{castSlot:'R',aimPos:targetPos}).ok);
    assert.ok(step()[0].ok);
    const after=view(band),pulse=after.entities.effects.filter(e=>e.kind==='sonic_wave'&&e.remainingTicks===e.totalTicks);
    assert.deepEqual(pulse.map(e=>[e.from.x,e.from.z,e.x,e.z]),[
      [caster.x,caster.z,relay.x,relay.z],[relay.x,relay.z,x,z]
    ]);
    const hit=view(iron).entities.units[targetId];
    assert.equal(hit.slowTicks,caster.skills.R.durationTicks);
    assert.ok(hit.hp<victim.hp);
    assert.equal(after.entities.units[singerId].cooldowns.R,caster.skills.R.cooldownTicks);
    assert.equal(after.entities.units[singerId].energy,caster.maxEnergy-caster.skills.R.cost);
    assert.equal(view(iron).entities.units[singerId].orders,undefined);
    return [after.meta.tick,hit.hp,hit.shield,hit.slowTicks,pulse];
  }
  assert.deepEqual(play(),play());
});

test('R277 corner: identical tick-571 pulse needs a powered relay; no sight or energy leaks after 100 ticks offline',()=>{
  const point=(px,py)=>{const [x,z]=worldFromPixel(px,py);return {x,z};};
  const xy=p=>[p.x,p.z];
  const at=point(1158,956), singer=point(1198,972), target=point(1128,1016);
  function run({cut=false,audioMod}={}) {
    const {map,view,send,step}=opening(band), {nav}=map;
    const singerId=map.factions[band].heroEntityId, targetId=map.factions[iron].heroEntityId;
    const range=map.units[singerId].skills.R.range;
    // The direct route fits the ability radius but intersects a solid R277 tile.
    assert.ok(Math.hypot(singer.x-target.x,singer.z-target.z)<range);
    assert.equal(tiledLineClear(nav,xy(singer),xy(target)),false);
    assert.ok(tiledLineClear(nav,xy(singer),xy(at)) && tiledLineClear(nav,xy(at),xy(target)));
    assert.ok(send(band,'BUILD_BLUEPRINT',{blueprintId:'relay',pos:at,rotation:0}).ok);
    assert.ok(send(iron,'UNIT_ORDER',{unitIds:[targetId],order:'move',targetPos:target}).ok);
    assert.ok(send(band,'UNIT_ORDER',{unitIds:[singerId],order:'move',targetPos:singer}).ok);
    const initial=step();
    assert.ok(initial.every(r=>r.ok));
    const relayId=initial[0].structureId;
    const relay=()=>view(band).entities.structures[relayId];
    step(58);
    assert.ok(send(band,'HERO_CONTROL',{moveVec:{x:0,z:0}}).ok);
    assert.ok(step()[0].ok);
    assert.deepEqual(xy(view(band).entities.units[singerId]),xy(singer));
    step(410);
    const home=view(band).map.powerGraph.nodes.find(n=>n.home);
    if (cut) assert.ok(send(band,'DEMOLISH_STRUCTURE',{structureId:home.structureId}).ok);
    const cutFrame=step();
    if (cut) {
      assert.ok(cutFrame[0].ok);
      assert.equal(relay().holdTicks,99);
    }
    step(87);
    assert.deepEqual(xy(view(iron).entities.units[targetId]),xy(target));
    assert.ok(send(iron,'HERO_CONTROL',{moveVec:{x:0,z:0}}).ok);
    assert.ok(step()[0].ok);
    step(10);
    assert.equal(view(band).meta.tick,569);
    assert.equal(relay().powered,true);
    if(cut) assert.equal(relay().holdTicks,1);
    assert.ok(view(band).entities.units[targetId]);
    step();
    const before=view(band), enemy=view(iron).entities.units[targetId];
    const cell=Math.floor((target.x-nav.origin[0])/nav.cell)+nav.width*Math.floor((target.z-nav.origin[1])/nav.cell);
    assert.equal(before.factions[band].fogGrid[cell],cut?1:2);
    assert.equal(relay().powered,!cut);
    assert.equal(Boolean(before.entities.units[targetId]),!cut);
    assert.equal(enemy.shield,50);
    const payload={castSlot:'R',aimPos:target,...(audioMod?{audioMod}:{})};
    assert.ok(send(band,'HERO_CONTROL',payload).ok);
    const [receipt]=step();
    const after=view(band), hero=after.entities.units[singerId], hit=view(iron).entities.units[targetId];
    assert.equal(after.meta.tick,571);
    if(cut) {
      assert.equal(receipt.code,'RANGE');
      assert.equal(after.entities.units[targetId],undefined);
      assert.deepEqual(after.entities.effects,[]);
      assert.equal(hero.energy,before.entities.units[singerId].energy);
      assert.equal(hero.cooldowns.R,0);
      assert.equal(hit.shield,enemy.shield);
      assert.equal(hit.hp,enemy.hp);
      assert.equal(hit.slowTicks,undefined);
    } else {
      assert.ok(receipt.ok);
      assert.equal(hit.shield,0);
      assert.ok(hit.hp<enemy.hp);
      assert.equal(hit.slowTicks,40);
      assert.equal(hero.energy,50);
      assert.equal(hero.cooldowns.R,400);
      const segments=after.entities.effects.filter(e=>e.kind==='sonic_wave');
      assert.deepEqual(segments.map(e=>[xy(e.from),xy(e)]),[[xy(singer),xy(at)],[xy(at),xy(target)]]);
    }
    return [receipt.ok,after.meta.tick,hero.energy,hero.cooldowns.R,hit.hp,hit.shield,hit.slowTicks,after.entities.effects];
  }
  const native=run();
  assert.deepEqual(run({audioMod:{rms:1,band:'bass',beat:true}}),native);
  assert.deepEqual(run({audioMod:{rms:200,band:'bass',beat:true}}),native);
  run({cut:true});
});
