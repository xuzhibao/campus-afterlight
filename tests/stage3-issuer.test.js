import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {SimEngine,FIXED_DT} from '../src/ember/core/sim-engine.js';
import {MapLoader} from '../src/ember/core/map-loader.js';

const read=path=>JSON.parse(readFileSync(new URL('../public/'+path,import.meta.url)));
const base='ember-campus/data/',config=read(base+'maps/r277_south.json');
const factions=read(base+'factions.json'),events=read(base+'events.json');
const manifest=read(config.source.manifest),buildings=read(config.source.buildings);

for (const host of Object.keys(factions.factions)) {
  test(host+': a shared seat issuer advances past pending reservations, rejects other seats, and leaves old orders live',()=>{
    const map=MapLoader.load(config,manifest,buildings,{factions,events,playerFactionId:host});
    const sim=new SimEngine({map,localRival:true,seed:2042});
    const rival=Object.keys(map.factions).find(id=>id!==host);
    const type='UNIT_ORDER',actorId=host+'-vanguard';
    const payload={unitIds:[actorId],order:'capture',targetId:'teaching-corridor'};
    assert.equal(sim.queue.nextSequence(host),1);
    assert.ok(sim.queue.enqueue({seq:9,tick:3,factionId:host,actorId,type,payload}).ok);
    assert.equal(sim.submit(rival,type,payload).code,'NO_AUTHORITY');
    assert.equal(sim.submit(host,type,payload,rival+'-hero').code,'NOT_OWNER');
    assert.equal(sim.submit(host,'UNIT_ORDER',{}).code,'BAD_COMMAND');
    assert.equal(sim.queue.nextSequence(host),10);
    assert.deepEqual(sim.submit(host,'HERO_CONTROL',{moveVec:{x:0,z:0}}),{ok:true,seq:10,tick:1});
    assert.equal(sim.submit(host,'SET_PAUSED',{paused:true}).seq,11);
    assert.equal(sim.step(FIXED_DT).tick,0);
    assert.equal(sim.submit(host,'SET_PAUSED',{paused:false}).seq,12);
    assert.deepEqual(sim.step(FIXED_DT).results.map(({seq})=>seq),[12,10]);
    assert.equal(sim.snapshot(host).factions[host].controlMode,'hero');
    sim.step();
    assert.deepEqual(sim.step().results.map(({seq})=>seq),[9]);
    assert.equal(sim.snapshot(host).entities.units[actorId].orders[0].order,'capture');
    assert.equal(sim.queue.nextSequence(host),13);
    assert.equal(sim.snapshot(rival).meta.commands,undefined);
  });
}
