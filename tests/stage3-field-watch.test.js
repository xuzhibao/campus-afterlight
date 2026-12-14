import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MapLoader} from '../src/ember/core/map-loader.js';
import {SimEngine,FIXED_DT} from '../src/ember/core/sim-engine.js';
import {sessionStore,FIELD_ARCHIVE,FIELD_WATCH} from '../src/ember/bridge/session-store.js';
import {fieldHost} from '../src/ember/bridge/field-host.js';
import {worldFromPixel} from '../src/ember/tiled-campus.js';

const read=path=>JSON.parse(readFileSync(new URL('../public/'+path,import.meta.url)));
const data='ember-campus/data/',config=read(data+'maps/r277_south.json');
const world=read(config.source.manifest),buildings=read(config.source.buildings);
const factions=read(data+'factions.json'),events=read(data+'events.json');
const map=playerFactionId=>MapLoader.load(config,world,buildings,{factions,events,playerFactionId});
const open=id=>new SimEngine({map:map(id),seed:3,localRival:true});
const advance=(engine,n)=>{for(let i=0;i<n;i++) engine.step(FIXED_DT);};
const memory=()=>{
  const cells=new Map();
  return {cells,getItem:k=>cells.get(k)??null,setItem:(k,v)=>cells.set(k,v),removeItem:k=>cells.delete(k)};
};

for(const [id,px,pz] of [['ironhearth',1488,1520],['freeband',1184,912]]) {
  test(id+' fresh paid site is frozen once on departure, unchanged in page cache and after cold return',()=>{
    const store=memory(),shelf=sessionStore(store,map),game=open(id);
    const host=fieldHost(shelf,game);
    const [x,z]=worldFromPixel(px,pz);
    const job=game.submit(id,'BUILD_BLUEPRINT',{blueprintId:'turret',pos:{x,z},rotation:0});
    assert.ok(job.ok);
    const site=id+'-built-'+job.seq;
    advance(game,23);
    assert.equal(store.cells.size,0);
    assert.ok(host.leave().ok);
    const archived=store.getItem(FIELD_WATCH);
    assert.equal(archived,game.exportSession());
    assert.equal(store.getItem(FIELD_ARCHIVE),null);
    assert.equal(shelf.watch().tick,23);
    assert.equal(shelf.watch().paused,true);
    const other=sessionStore(store,map), resumed=other.resumeWatch();
    assert.ok(resumed.ok);
    for(const sim of [game,resumed.engine]) {
      advance(sim,400);
      assert.equal(sim.exportSession(),archived);
      const field=()=>sim.snapshot(id);
      const block=()=>field().entities.structures[site];
      assert.equal(field().factions[id].resources.scrap,140);
      assert.equal(block().construction.remainingTicks,37);
      assert.ok(sim.submit(id,'SET_PAUSED',{paused:false}).ok);
      advance(sim,36);
      assert.equal(block().construction.remainingTicks,1);
      advance(sim,1);
      assert.equal(block().powered,true);
      const {resources,eventLog}=field().factions[id];
      assert.deepEqual([resources.scrap,resources.powerUsed],[140,35]);
      assert.equal(eventLog.filter(e=>e.type==='COMMISSIONED').length,1);
    }
    assert.equal(game.exportSession(),resumed.engine.exportSession());
    assert.ok(other.leave(resumed.engine).ok);
    assert.equal(other.watch().tick,60);
    assert.equal(shelf.leave(game).code,'ARCHIVE_CHANGED');
    assert.equal(store.getItem(FIELD_WATCH),resumed.engine.exportSession());
  });
}

test('first return never replaces a signed archive, its backup, or a different match with the same seed',()=>{
  const store=memory(), first=sessionStore(store,map);
  const original=open('ironhearth');
  advance(original,13);
  assert.ok(first.save(original).ok);
  assert.ok(original.submit('ironhearth','SET_PAUSED',{paused:false}).ok);
  advance(original,10);
  assert.ok(first.save(original).ok);
  const sealed=store.getItem(FIELD_ARCHIVE);
  const watch=sessionStore(store,map), a=open('ironhearth');
  advance(a,18);
  assert.ok(watch.leave(a).ok);
  const raw=store.getItem(FIELD_WATCH);
  for(const id of ['ironhearth','freeband']) {
    const b=open(id);
    advance(b,19);
    const other=sessionStore(store,map);
    assert.equal(other.leave(b).code,'WATCH_OCCUPIED');
    assert.equal(store.getItem(FIELD_ARCHIVE),sealed);
    assert.equal(store.getItem(FIELD_WATCH),raw);
    assert.equal(other.watch().tick,18);
  }
  const bound=sessionStore(store,map);
  const manual=bound.resume().engine;
  assert.ok(manual.submit('ironhearth','SET_PAUSED',{paused:false}).ok);
  advance(manual,6);
  assert.ok(bound.leave(manual).ok);
  assert.equal(bound.read().tick,29);
  assert.equal(bound.previous().tick,13);
  assert.equal(store.getItem(FIELD_WATCH),raw);
});

test('only explicit sealing promotes the linked watch; quota failure preserves its archive and live clock',()=>{
  const store=memory(), first=sessionStore(store,map);
  assert.ok(first.leave(open('ironhearth')).ok);
  const previous=store.getItem(FIELD_WATCH);
  const shelf=sessionStore(store,map), host=shelf.resumeWatch();
  assert.ok(host.ok);
  const game=host.engine;
  assert.ok(game.submit('ironhearth','SET_PAUSED',{paused:false}).ok);
  advance(game,33);
  const running=game.exportSession(), storeIt=store.setItem;
  store.setItem=()=>{throw new Error('quota');};
  assert.equal(shelf.save(game).ok,false);
  assert.equal(shelf.leave(game).ok,false);
  assert.equal(game.exportSession(),running);
  assert.equal(store.getItem(FIELD_WATCH),previous);
  assert.equal(store.getItem(FIELD_ARCHIVE),null);
  store.setItem=storeIt;
  assert.ok(shelf.save(game).ok);
  assert.equal(shelf.watch(),null);
  assert.equal(shelf.read().tick,33);
  assert.ok(shelf.leave(game).ok);
  assert.equal(shelf.watch(),null);
});

test('an unreadable watch does not mask a valid manual archive or get replaced by new traffic',()=>{
  const store=memory(), shelf=sessionStore(store,map);
  assert.ok(shelf.save(open('freeband')).ok);
  const sealed=store.getItem(FIELD_ARCHIVE);
  store.setItem(FIELD_WATCH,'{');
  const fresh=sessionStore(store,map);
  assert.equal(fresh.watch().ok,false);
  assert.equal(fresh.resumeWatch().ok,false);
  assert.equal(fresh.leave(open('ironhearth')).code,'WATCH_OCCUPIED');
  assert.ok(fresh.resume().ok);
  assert.equal(store.getItem(FIELD_ARCHIVE),sealed);
  assert.equal(store.getItem(FIELD_WATCH),'{');
});

for(const [seat,other,px,pz] of [['freeband','ironhearth',1184,912],['ironhearth','freeband',1488,1520]]) {
  test(seat+' cross-import commits the live watch, incoming game and preceding manual archive in one write',()=>{
    const store=memory(), archive=()=>sessionStore(store,map);
    const manual=open(other),watch=open(seat),newcomer=open(other);
    advance(manual,14);
    assert.ok(archive().save(manual).ok);
    const first=manual.exportSession();
    advance(watch,200);
    assert.ok(archive().leave(watch).ok);
    const shelf=archive(), live=shelf.resumeWatch().engine;
    const [x,z]=worldFromPixel(px,pz);
    assert.ok(live.submit(seat,'SET_PAUSED',{paused:false}).ok);
    assert.ok(live.submit(seat,'BUILD_BLUEPRINT',{blueprintId:'turret',rotation:0,pos:{x,z}}).ok);
    advance(live,60);
    advance(newcomer,13);
    const fresh=live.exportSession(), incoming=newcomer.exportSession();
    const before=[...store.cells];
    const write=store.setItem;
    store.setItem=()=>{throw new Error('quota');};
    assert.equal(shelf.restore(incoming,live).ok,false);
    assert.deepEqual([...store.cells],before);
    assert.equal(live.exportSession(),fresh);
    store.setItem=write;
    assert.equal(shelf.restore(incoming.slice(0,-1),live).ok,false);
    assert.deepEqual([...store.cells],before);

    const writes=[];
    store.setItem=(key,value)=>{writes.push(key);write(key,value);};
    assert.ok(shelf.restore(incoming,live).ok);
    assert.deepEqual(writes,[FIELD_ARCHIVE]);
    assert.equal(archive().read().tick,13);
    assert.equal(archive().watch(),null);
    assert.equal(archive().backup(),fresh);
    assert.equal(archive().retained().tick,14);
    assert.equal(archive().retained().kind,'manual');
    const base=[...store.cells];
    for(const takeFirst of [true,false]) {
      const replay=memory();
      for(const [key,value] of base) replay.setItem(key,value);
      const desk=sessionStore(replay,map);
      const sim=desk.resume().engine;
      if(takeFirst) {
        assert.ok(desk.restoreRetained(sim).ok);
        assert.equal(desk.current(),first);
        assert.equal(desk.previous().tick,13);
        assert.equal(desk.retained().tick,260);
        assert.equal(desk.retained().kind,'backup');
      } else {
        const next=desk.restore(desk.backup(),sim);
        assert.ok(next.ok);
        const frame=next.engine.snapshot(seat);
        assert.equal(frame.meta.tick,260);
        assert.equal(frame.factions[seat].resources.scrap,140);
        assert.equal(Object.values(frame.entities.structures).filter(s=>s.kind==='turret' && s.powered).length,1);
        assert.equal(desk.previous().tick,13);
        assert.equal(desk.retained().tick,14);
      }
    }
  });
}
