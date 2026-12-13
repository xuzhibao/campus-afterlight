import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {build} from 'vite';
import {prepareTiledWorld} from '../src/ember/tiled-campus.js';
import {createIndoorScene,ALL_SCENES_ATLAS} from '../src/ember/pz-interiors.js';
import {watchFront} from '../src/ember/watch-front.js';
import {NORTH_KEY} from '../src/ember/north-watch.js';

// Compile the real mode switch and factories. Each import has a lexical URL
// only: no saved slot, target page, browser or storage backend is opened.
async function compileEdition(mode) {
 const entry='edition-probe';
 const {output}=await build({
  mode,configFile:false,publicDir:false,logLevel:'silent',
  plugins:[{
   name:entry,
   resolveId:id=>id===entry?'\0'+entry:null,
   load:id=>id==='\0'+entry?`
    export {IS_NORTH_WATCH, IS_TILED_CAMPUS, CAMPUS_SAVE_KEY} from '/src/ember/persistence.js';
    export {watchFront} from '/src/ember/watch-front.js';
    export {createIndoorScene, ALL_SCENES_ATLAS, MAP_EDGE_PORTALS, OUTDOOR_LANDMARKS} from '/src/ember/pz-interiors.js';
   `:null,
  }],
  build:{write:false,minify:false,rollupOptions:{
   input:entry,preserveEntrySignatures:'strict',external:[/^three(?:\/|$)/],
   output:{format:'es',inlineDynamicImports:true,paths:id=>import.meta.resolve(id)},
  }},
 });
 const {code}=output.find(file=>file.isEntry);
 return query=>{
  const body='const window={location:{search:'+JSON.stringify(query)+'}};\n'+code;
  return import('data:text/javascript;base64,'+Buffer.from(body).toString('base64'));
 };
}
const play=await compileEdition('campus-play');
const legacyQuery='?campus=legacy&debug=1';
const west=await play(legacyQuery);
const screen={site:'西侧指挥所',classes:[],day:7,legacyFound:true};

test('campus-play: archive parameters leave the two R277 stations and slots independent',async()=>{
 const north=await play(legacyQuery+'&watch=north');
 for(const edition of [west,north])assert.equal(edition.IS_TILED_CAMPUS,true);
 assert.equal(west.IS_NORTH_WATCH,false);
 assert.equal(west.CAMPUS_SAVE_KEY,'ember-campus-r277-v1');
 assert.equal(north.IS_NORTH_WATCH,true);
 assert.equal(north.CAMPUS_SAVE_KEY,NORTH_KEY);
 assert.notEqual(west.CAMPUS_SAVE_KEY,north.CAMPUS_SAVE_KEY);
 assert.match(west.watchFront(screen),/孤岛残响/);
 assert.doesNotMatch(west.watchFront(screen),/btn-legacy-campus/);
 assert.match(north.watchFront({...screen,north:true}),/北楼归灯/);
 assert.deepEqual(west.ALL_SCENES_ATLAS.map(s=>s.id),['south_camp']);
 assert.deepEqual(west.MAP_EDGE_PORTALS,[]);
 assert.deepEqual(west.OUTDOOR_LANDMARKS,[]);
});

test('campus-play: both authored interiors retain props, exits, geometry, spawn and collisions',()=>{
 const read=name=>JSON.parse(readFileSync('public/ember-campus/tiled-r277/'+name+'.json'));
 const world=prepareTiledWorld(read('r277-world'),read('buildings'),read('game-bindings'));
 const rooms=world.buildings.filter(b=>b.playableInterior);
 assert.deepEqual(rooms.map(b=>b.id).sort(),['dining-01','dorm-08']);
 for(const b of rooms){
  const args=[b,1,null,0,null,b.interiorMode];
  const scene=west.createIndoorScene(...args);
  assert.ok(scene.props.some(p=>p.kind==='exit'));
  assert.ok(scene.props.some(p=>p.id===(b.id==='dorm-08'?'study-wardrobe':'cafeteria-freezer')));
  assert.deepEqual(scene,createIndoorScene(...args));
  assert.equal(west.createIndoorScene(b,1,null,0,null,'workshop'),null);
 }
 for(const b of world.buildings.filter(b=>!b.playableInterior)){
  assert.equal(west.createIndoorScene(b,1,null,0,null,'auto'),null);
 }
});

test('ordinary production keeps its original archive entrance, workshop and portals',async()=>{
 const normal=await compileEdition('production');
 const archive=await normal(legacyQuery);
 assert.equal(archive.CAMPUS_SAVE_KEY,'ember-campus-project-v1');
 assert.equal(archive.IS_TILED_CAMPUS,false);
 assert.equal(archive.watchFront(screen),watchFront(screen));
 assert.match(archive.watchFront(screen),/btn-legacy-campus/);
 assert.deepEqual(archive.ALL_SCENES_ATLAS,ALL_SCENES_ATLAS);
 assert.ok(archive.MAP_EDGE_PORTALS.length);
 assert.ok(archive.OUTDOOR_LANDMARKS.length);
 const old=archive.ALL_SCENES_ATLAS.find(s=>s.id==='indoor_workshop');
 const workshop=archive.createIndoorScene({id:old.buildingId,x:0,z:0},1,null,0,null,old.roomMode);
 assert.ok(workshop.props.some(p=>p.id==='workshop-pap'));
});
