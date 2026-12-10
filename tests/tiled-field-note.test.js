import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {WEST_RELAY_NOTE,fieldNoteRecorded,fieldNoteVisit,recordFieldNote} from '../src/ember/tiled-field-note.js';
import {restoreDistribution,EAST_DISTRIBUTION} from '../src/ember/tiled-grid-service.js';
import {prepareTiledWorld,worldFromPixel,tiledNavClass,tiledLineClear} from '../src/ember/tiled-campus.js';
const read=name=>JSON.parse(readFileSync(new URL('../public/ember-campus/tiled-r277/'+name,import.meta.url),'utf8'));
const world=prepareTiledWorld(read('r277-world.json'),read('buildings.json'),read('game-bindings.json'));
const [x,z]=worldFromPixel(...WEST_RELAY_NOTE.approachPx),site={x,z};
const west={mapId:EAST_DISTRIBUTION.mapId,player:{x,z}},allowed={outdoor:true,walkable:true};

test('west relay art and short adjacent approach use existing native object and route',()=>{
 const src=world.manifest.authoredObjects.find(p=>p.id===WEST_RELAY_NOTE.objectId);
 const sprite=read('sprites.json').sprites.find(p=>p.id===WEST_RELAY_NOTE.objectId);
 assert.deepEqual([src.name,src.layerId,src.asset.gid,src.visible],['relay',4,14492,true]);
 assert.deepEqual(sprite.footPx,WEST_RELAY_NOTE.footPx);
 assert.equal(tiledNavClass(world.nav,x,z),0);
 assert.ok(tiledLineClear(world.nav,[world.start.x,world.start.z],[x,z]));
 assert.ok(Math.hypot(world.start.x-x,world.start.z-z)<13);
});
test('optional note reads locally, is idempotent and survives the same world save',()=>{
 assert.equal(fieldNoteVisit(west,site,allowed).phase,'near');
 assert.equal(recordFieldNote({...west,player:{x:x+3,z}},site,allowed).result,'out-of-reach');
 assert.equal(recordFieldNote(west,site,{outdoor:false,walkable:true}).changed,false);
 assert.equal(recordFieldNote(west,site,{outdoor:true,walkable:false}).changed,false);
 const receipt=recordFieldNote(west,site,allowed);
 assert.deepEqual(receipt.record,{site:'west-relay-255',state:'recorded'});
 assert.equal(west.fieldNote,undefined);
 const reloaded=JSON.parse(JSON.stringify({...west,fieldNote:receipt.record}));
 assert.ok(fieldNoteRecorded(reloaded));
 assert.deepEqual(recordFieldNote(reloaded,site,allowed),{changed:false,result:'already-recorded'});
 assert.equal(fieldNoteRecorded({...reloaded,mapId:'legacy'}),false);
 assert.equal(reloaded.gridService,undefined);
});
test('east restore accepts its own local reach before or after optional inspection',()=>{
 const [x,z]=worldFromPixel(...EAST_DISTRIBUTION.approachPx);
 const here={...west,player:{x,z}};
 const note=recordFieldNote(west,site,allowed).record;
 assert.deepEqual(restoreDistribution(here,{x,z},allowed),restoreDistribution({...here,fieldNote:note},{x,z},allowed));
 const restored={...west,gridService:restoreDistribution(here,{x,z},allowed).record};
 assert.equal(recordFieldNote(restored,site,allowed).changed,true);
});
