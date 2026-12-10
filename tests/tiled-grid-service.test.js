import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {EAST_DISTRIBUTION,EAST_GRID_RECEIPT,eastGridWorkOrder,gridRestored,distributionVisit,restoreDistribution} from '../src/ember/tiled-grid-service.js';
import {TILED_DISTRIBUTION_POWER,TILED_DISTRIBUTION_PARTS,TILED_DISTRIBUTION_LIGHTS} from '../src/ember/tiled-look-distribution.js';
import {prepareTiledWorld,worldFromPixel,tiledNavClass,tiledLineClear,buildTiledModel} from '../src/ember/tiled-campus.js';
import {makeBox,mapLayerVisible} from '../src/ember/renderer.js';

const read=name=>JSON.parse(readFileSync(new URL('../public/ember-campus/tiled-r277/'+name,import.meta.url),'utf8'));
const world=prepareTiledWorld(read('r277-world.json'),read('buildings.json'),read('game-bindings.json'));
const [x,z]=worldFromPixel(...EAST_DISTRIBUTION.approachPx),site={x,z};
const action={outdoor:true,walkable:true};
const save=(player={x,z})=>({mapId:world.manifest.id,player,bag:[{type:'battery',qty:2}]});

test('public #352 anchor and playable contact are two original connected walk cells',()=>{
 const source=world.point(352);
 assert.equal(source.name,'东区应急电站');
 assert.deepEqual(source.pixel,EAST_DISTRIBUTION.pinPx);
 assert.deepEqual(TILED_DISTRIBUTION_POWER.switchPx,EAST_DISTRIBUTION.approachPx);
 assert.equal(tiledNavClass(world.nav,x,z),0);
 assert.equal(tiledNavClass(world.nav,source.x,source.z),0);
 assert.ok(tiledLineClear(world.nav,[source.x,source.z],[x,z]));
 assert.ok(Math.hypot(source.x-x,source.z-z)>EAST_DISTRIBUTION.reach);
});
test('distance, outdoor context and actual walk access gate a single immutable save result',()=>{
 const original=save();
 assert.equal(distributionVisit(original,site,action).phase,'near');
 assert.equal(restoreDistribution(save({x:x+3.21,z}),site,action).result,'out-of-reach');
 assert.equal(restoreDistribution(original,site,{outdoor:false,walkable:true}).changed,false);
 assert.equal(restoreDistribution(original,site,{outdoor:true,walkable:false}).changed,false);
 assert.equal(restoreDistribution({...original,mapId:'old-world'},site,action).changed,false);
 const proposed=restoreDistribution(original,site,action);
 assert.equal(proposed.changed,true);
 assert.equal(original.gridService,undefined);
 assert.deepEqual(proposed.record,{site:'east-distribution',state:'restored'});
 const persisted=JSON.parse(JSON.stringify({...original,gridService:proposed.record}));
 assert.equal(gridRestored(persisted),true);
 assert.deepEqual(persisted.bag,original.bag);
 assert.deepEqual(restoreDistribution(persisted,site,action),{changed:false,result:'already-restored'});
 assert.equal(gridRestored({...persisted,gridService:{...persisted.gridService,site:'station-legend'}}),false);
 assert.equal(distributionVisit({...persisted,player:{x:x+400,z}},site,action).phase,'restored');
});
test('active geometry is independent from the immutable north art and ground collision',()=>{
 const model=buildTiledModel(world,{},makeBox);
 const light=model.groups.filter(g=>g.tiledSignal==='east-distribution');
 assert.equal(light.reduce((n,g)=>n+g.idx.length/36,0),TILED_DISTRIBUTION_LIGHTS.length);
 assert.equal(model.distributionParts,TILED_DISTRIBUTION_PARTS.length);
 assert.ok(light.every(g=>g.tiledView==='angled'&&!mapLayerVisible(g,{pitch:Math.PI/2})));
 assert.equal(model.tiledLook.gridReceiver.length,4);
 const lamps=TILED_DISTRIBUTION_LIGHTS.filter(p=>p.role==='walk-receiver');
 assert.equal(lamps.length,5);
 assert.ok(lamps.every(p=>p.boxPx[0]>=2301&&p.boxPx[2]<=2312));
 assert.equal(TILED_DISTRIBUTION_LIGHTS.filter(p=>p.role==='r25-recessed-cable').length,21);
});

test('the east station work order names its real walk lamp before the trip and only reports it lit after restoration',()=>{
 const off=save({x:x+520.7,z}),offVisit=distributionVisit(off,site,{outdoor:true,walkable:false});
 const nearVisit=distributionVisit(save(),site,action),repaired=restoreDistribution(save(),site,action);
 const onVisit=distributionVisit({...save(),gridService:repaired.record},site,action);
 const far=eastGridWorkOrder(offVisit),near=eastGridWorkOrder(nearVisit),on=eastGridWorkOrder(onVisit);
 assert.equal(TILED_DISTRIBUTION_POWER.receiver.sourceLampObjectId,627);
 assert.match(TILED_DISTRIBUTION_POWER.receiver.name,/检修步道/);
 for(const order of [far,near,on]){
  assert.match(order.title,/检修步道的路灯/);
  assert.match(order.detail,/东区应急电站/);
 }
 assert.equal(EAST_DISTRIBUTION.name,'东站旧配电柜');
 assert.match(far.title,/^点亮/);assert.match(far.detail,/接通旧配电柜.*521 米$/);
 assert.equal(near.title,far.title);assert.match(near.detail,/\[E\] 送电/);
 assert.match(on.title,/已亮$/);assert.match(on.detail,/配电柜已送电/);
 assert.match(EAST_GRID_RECEIPT,/检修步道的路灯亮了/);
});
