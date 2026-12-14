import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MapLoader} from '../src/ember/core/map-loader.js';
import {route} from '../src/ember/core/unit-orders.js';
import {WALK, BLOCKED, tiledLineClear, worldFromPixel} from '../src/ember/tiled-campus.js';

const read = path => JSON.parse(readFileSync(new URL('../public/'+path,import.meta.url)));
const config = read('ember-campus/data/maps/r277_south.json');
const manifest = read(config.source.manifest);
const buildings = read(config.source.buildings);
const factions = read('ember-campus/data/factions.json');
const events = read('ember-campus/data/events.json');
const load = (data=config,playerFactionId='ironhearth') =>
  MapLoader.load(data,manifest,buildings,{factions,events,playerFactionId});

test('the new courtyard blockade is neutral and uses a single native WALK tile, separate from both old props',()=>{
  const survey=MapLoader.load(config,manifest,buildings);
  assert.deepEqual(survey.barriers,{});
  for(const factionId of Object.keys(factions.factions)) {
    const map=load(config,factionId);
    const block=map.barriers['courtyard-blockade'];
    assert.deepEqual(Object.keys(map.barriers),[block.id]);
    assert.equal(block.kind,'barricade');
    assert.equal(block.zoneId,'teaching-corridor');
    assert.deepEqual(block.cell,[33,38]);
    assert.deepEqual(block.pixel,[1072,1232]);
    assert.deepEqual([block.x,block.z],worldFromPixel(...block.pixel));
    assert.deepEqual([block.clearTicks,block.workRange,block.salvageScrap],[60,5,12]);
    assert.equal(block.factionId,undefined);
    assert.equal(block.sourceObjectId,undefined);
    assert.equal(map.structures[block.id],undefined);
    assert.ok(Object.isFrozen(block) && Object.isFrozen(block.cell));
    assert.deepEqual(map.nav.grid,manifest.navigation.cells);
    const i=38*map.nav.width+33;
    assert.deepEqual([map.nav.grid[i],map.nav.grid[i+1]],[WALK,BLOCKED]);
    assert.deepEqual(map.objects.filter(o=>o.kind==='barricade').map(o=>[o.sourceObjectId,o.pixel]),
      [[268,[384.5,2933]],[149,[734.5,1678]]]);
    const westBank=manifest.authoredObjects.find(o=>o.id===1447);
    const [left,top,width,height]=westBank.pixelRect;
    const [x,y]=block.pixel;
    assert.ok(x>=left && x<left+width && y>=top && y<top+height);
  }
});

test('the open survey has a straight 12.8 m inner lane; the adjacent wall remains impassable',()=>{
  const {nav}=load();
  const north=worldFromPixel(1072,1200),south=worldFromPixel(1072,1264);
  assert.equal(tiledLineClear(nav,north,south),true);
  assert.ok(Math.abs(south[1]-north[1]-12.8)<1e-9);
  assert.deepEqual(route(nav,north,south),[south]);
  assert.equal(route(nav,north,worldFromPixel(1104,1232)),null);
});

test('the loader derives cells and rejects duplicate, off-grid, occupied and invalid engineering fixtures',()=>{
  const shifted=structuredClone(config);
  const entry=shifted.mvp.barriers[0];
  Object.assign(entry,{id:'west-passage',pixel:[1072,1200],clearTicks:80,workRange:4,salvageScrap:6});
  const map=load(shifted);
  assert.deepEqual(map.barriers[entry.id].cell,[33,37]);
  assert.equal(map.barriers[entry.id].clearTicks,80);
  entry.pixel[0]=1024;
  assert.equal(map.barriers[entry.id].pixel[0],1072);
  for(const edit of [
    (b,m)=>m.mvp.barriers=null,
    (b,m)=>m.mvp.barriers.push(null),
    (b,m)=>m.mvp.barriers.push({...b,id:'other'}),
    b=>b.id='roadblock-axis',
    b=>b.kind='relay',
    b=>b.factionId='ironhearth',
    b=>b.zoneId='dormitories',
    b=>b.sourceObjectId=149,
    b=>b.pixel=[1071,1232],
    b=>b.pixel=[1104,1232],
    b=>b.pixel=[1040,1296],
    b=>b.pixel=[1392,1552],
    b=>b.pixel=[1552,1520],
    b=>b.pixel=[720,1104],
    b=>b.pixel=[-16,1232],
    b=>b.workRange=NaN,
    b=>b.clearTicks=1.5,
    b=>b.salvageScrap=-1
  ]) {
    const candidate=structuredClone(config);
    edit(candidate.mvp.barriers[0],candidate);
    assert.throws(()=>load(candidate),/地图登记不符/);
  }
});
