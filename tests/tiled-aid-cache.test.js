import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {WEST_STAND_AID,aidCacheIssued,aidCacheVisit,takeAidCache} from '../src/ember/tiled-aid-cache.js';
import {prepareTiledWorld,worldFromPixel,tiledNavClass,tiledLineClear} from '../src/ember/tiled-campus.js';
import {TILED_STAND_AID_ART,TILED_STAND_AID_PARTS} from '../src/ember/tiled-look-stand-aid.js';
const read=name=>JSON.parse(readFileSync(new URL('../public/ember-campus/tiled-r277/'+name,import.meta.url),'utf8'));
const world=prepareTiledWorld(read('r277-world.json'),read('buildings.json'),read('game-bindings.json'));
const [x,z]=worldFromPixel(...WEST_STAND_AID.approachPx),site={x,z};
const allowed={outdoor:true,walkable:true,canCarry:true};
const makeItem=type=>({id:'fresh',type,qty:1,dur:100,equipped:false});
const player=()=>({mapId:'ember-campus-r277',player:{x,z,health:40},bag:[{id:'prior',type:'scrap',qty:8}]});
const take=(s,context=allowed,commit=()=>true)=>takeAidCache(s,site,context,{makeItem,commit});

test('aid contact uses original WALK neighboring unchanged blocked terrace and never crosses to B crate',()=>{
 assert.equal(tiledNavClass(world.nav,x,z),0);
 const foot=worldFromPixel(...WEST_STAND_AID.footPx);
 assert.equal(tiledNavClass(world.nav,...foot),2);
 assert.equal(tiledLineClear(world.nav,[x,z],foot),false);
 assert.deepEqual(world.point(355).pixel,[368,3248]);
 const original=world.manifest.authoredObjects.find(p=>p.id===474);
 assert.deepEqual([original.name,original.layerId,original.asset.gid,original.footOpaquePx],['器材箱 B',23,14959,[515,2703]]);
 assert.equal(tiledLineClear(world.nav,[x,z],worldFromPixel(...original.footOpaquePx)),false);
});
test('valid claim commits exactly one usable inventory item and receipt, no instant healing or unlock',()=>{
 const s=player();let writes=0;
 assert.equal(take(s,allowed,()=>{writes++;assert.deepEqual(s.aidCache,{site:'west-stand-aid',state:'issued'});assert.deepEqual(s.bag.at(-1),makeItem('medkit'));return true;}),'issued');
 assert.equal(aidCacheIssued(s),true);
 assert.equal(s.player.health,40);
 assert.equal(s.gridService,undefined);
 assert.equal(s.fieldNote,undefined);
 assert.equal(s.bag.length,2);
 assert.equal(writes,1);
 assert.equal(take(s,allowed,()=>{writes++;return true;}),'already-issued');
 assert.equal(writes,1);
 assert.equal(take(JSON.parse(JSON.stringify(s))),'already-issued');
});
test('claim increments only one existing compatible medkit row and remains issued after spending it',()=>{
 const s=player(),old=makeItem('medkit');s.bag.push(old);
 assert.equal(take(s),'issued');
 assert.equal(s.bag.length,2);assert.equal(s.bag.at(-1).qty,2);assert.equal(old.qty,1);
 s.bag.pop();
 assert.equal(take(s),'already-issued');assert.equal(s.bag.length,1);
});
test('rejected range, LOS, wrong map and full pack never write or issue',()=>{
 const s=player(),before=JSON.stringify(s),never=()=>{throw Error('unexpected write');};
 for(const [ctx,result] of [
  [{...allowed,canCarry:false},'pack-unavailable'],[{...allowed,outdoor:false},'out-of-reach'],[{...allowed,walkable:false},'out-of-reach']
 ])assert.equal(take(s,ctx,never),result);
 assert.equal(JSON.stringify(s),before);
 assert.equal(take({...s,mapId:'legacy'},allowed,never),'out-of-reach');
 assert.equal(take({...s,player:{x:x+3.21,z}},allowed,never),'out-of-reach');
 assert.equal(aidCacheVisit(s,site,{...allowed,canCarry:false}).phase,'full');
});
test('local save denial rolls back bag identity, row quantities and receipt',()=>{
 const s=player();s.bag.push(makeItem('medkit'));
 const bag=s.bag,before=JSON.stringify(s);
 assert.equal(take(s,allowed,()=>false),'save-unavailable');
 assert.equal(take(s,allowed,()=>{throw Error('blocked');}),'save-unavailable');
 assert.equal(s.bag,bag);assert.equal(JSON.stringify(s),before);
});

test('new tin geometry remains inside one known existing blocked pocket',()=>{
 assert.deepEqual(TILED_STAND_AID_ART.footPx,WEST_STAND_AID.footPx);
 assert.deepEqual(TILED_STAND_AID_ART.approachPx,WEST_STAND_AID.approachPx);
 assert.ok(TILED_STAND_AID_PARTS.length>10);
 for(const part of TILED_STAND_AID_PARTS){
  const [x,y,r,b]=part.boxPx;
  for(const px of [x,r])for(const py of [y,b])assert.equal(tiledNavClass(world.nav,...worldFromPixel(px,py)),2);
 }
});
test('portable R277 import preserves a valid receipt and rejects foreign or altered records',async()=>{
 const {parseCampusImport}=await import('../src/ember/import-candidate.js');
 const {MudGame}=await import('../src/mud-engine.js');
 const s={...player(),version:3,containers:[],logs:[],options:{},layouts:{},player:{x,z,health:40,stamina:75,food:80,water:80,infection:0}};
 const native=new MudGame({seed:7,now:123456});
 native.state.inventory={scrap:8};
 s.rpg=native.exportSave(123456);
 const encode=state=>JSON.stringify({format:'ember-campus-session',version:1,createdAt:123456,state});
 assert.equal(parseCampusImport(encode(s)).ok,true);
 assert.equal(take(s,allowed,()=>{native.state.inventory.medkit=1;s.rpg=native.exportSave(123456);return true;}),'issued');
 const portable=parseCampusImport(encode(s));
 assert.equal(portable.ok,true);assert.equal(portable.ready,true);
 assert.deepEqual(portable.candidate.state.aidCache,s.aidCache);assert.equal(portable.candidate.state.rpg.inventory.medkit,1);
 for(const bad of [{...s,mapId:'legacy'},{...s,aidCache:{site:'east-distribution',state:'issued'}},{...s,aidCache:{site:s.aidCache.site,state:'ready'}}])
  assert.equal(parseCampusImport(encode(bad)).error?.code,'invalid_aid_cache');
});
