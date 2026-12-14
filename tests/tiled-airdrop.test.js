import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {prepareTiledWorld,worldFromPixel,tiledLineClear,tiledFootFree,seedTiledActors} from '../src/ember/tiled-campus.js';
import {CameraRig} from '../src/ember/camera-rig.js';
import {createInitialPzState,createMcpBridge,lootAirdropCrate,triggerCampusMetaEvent} from '../src/ember/pz-survival.js';
import {tiledAirdrops,dropTarget,AIRDROP_REACH} from '../src/ember/tiled-airdrop.js';

const read=file=>JSON.parse(readFileSync(new URL('../public/ember-campus/tiled-r277/'+file,import.meta.url)));
const world=prepareTiledWorld(read('r277-world.json'),read('buildings.json'),read('game-bindings.json'));
const {nav}=world,station=world.point(352);
const feet=(u,v)=>{const [x,z]=worldFromPixel(u,v);return {x,z};};
const at=(s,...px)=>Object.assign(s.player,feet(...px));
const scene=()=>({
 mapId:world.manifest.id,player:{...feet(1960,1415),health:86,stamina:78},
 pz:seedTiledActors(createInitialPzState(world.buildings),world),logs:[],
 bag:[{type:'medkit',qty:1},{type:'battery',qty:2},{type:'scrap',qty:6}],
});
const visible=s=>tiledAirdrops(s,nav,true);
function deputy(s){
 return createMcpBridge({
  getState:()=>s,getRpg:()=>({zone:'campus'}),getLayout:()=>world,
  getVisibleDrops:()=>visible(s),
  moveTo:()=>assert.fail('a contact read cannot issue a walk'),
  triggerEvent:kind=>triggerCampusMetaEvent(s,kind),
  lootAirdrop:id=>lootAirdropCrate(s,id,(type,qty)=>{
   const row=s.bag.find(x=>x.type===type);
   if(row)row.qty+=qty;else s.bag.push({type,qty});
   return true;
  })
 });
}
const intel=bridge=>{
 const {timestamp,...obs}=bridge.observe();
 return obs;
};

test('public #352 seen from the east tree: a full and an already opened #07 give the same remote frame input and deputy reply',()=>{
 const a=scene(),b=structuredClone(a);
 b.pz.airdrops[0].looted=true;
 const prior=structuredClone([a,b]),left=deputy(a),right=deputy(b),box=a.pz.airdrops[0];
 assert.deepEqual(station.pixel,[2032,944]);
 assert.equal(station.name,'东区应急电站');
 assert.equal(box.id,'drop-1');assert.match(box.name,/#07$/);
 assert.equal(a.pz.metaEvent.kind,'none');
 assert.equal(Math.hypot(a.player.x-box.x,a.player.z-box.z).toFixed(2),'110.11');
 const camera=new CameraRig({clientWidth:1280,clientHeight:720});
 camera.target=[station.x,5,station.z];camera.height=105;
 for(const view of ['north','dimetric','turn','turn','turn']){
  if(view==='turn')camera.turnDimetric();else camera.setAnglePreset(view);
  const {x,y}=camera.project([box.x,7.2,box.z]);
  assert.ok(x>0&&x<1280&&y>0&&y<720);
  assert.deepEqual(visible(a),[]);assert.deepEqual(visible(b),[]);
  assert.deepEqual(intel(left),intel(right));
 }
 const probe=left.act('loot_airdrop',{dropId:box.id});
 assert.equal(probe.ok,false);
 assert.deepEqual(probe,right.act('loot_airdrop',{dropId:box.id}));
 assert.deepEqual(probe,left.act('loot_airdrop',{dropId:'no-such-id'}));
 assert.deepEqual([a,b],prior);
});

test('the real station reveals a sealed contact at 29 m; a closer wall and a farther open lane both cut it off',()=>{
 const s=scene(),box=s.pz.airdrops[0],dest=[box.x,box.z];
 at(s,...station.pixel);
 const live=visible(s);
 assert.equal(Math.hypot(box.x-s.player.x,box.z-s.player.z).toFixed(2),'29.00');
 assert.deepEqual(live,[{id:box.id,name:box.name,x:box.x,z:box.z,near:false}]);
 assert.equal(dropTarget(live),null);
 assert.deepEqual(deputy(s).observe().airdrops,live);
 assert.equal(deputy(s).act('loot_airdrop',{dropId:box.id}).ok,false);
 assert.equal(box.looted,false);
 for(const [x,y,clear] of [[2096,880,false],[1712,976,true]]){
  at(s,x,y);
  const from=[s.player.x,s.player.z];
  assert.ok(tiledFootFree(nav,...from));
  assert.equal(tiledLineClear(nav,from,dest),clear);
  assert.equal(Math.hypot(box.x-from[0],box.z-from[1])>45,clear);
  assert.deepEqual(visible(s),[]);
 }
});

test('only the outdoor actor can use the latch; the closest crate gets E, without silently retargeting a stale ID',()=>{
 const s=scene(),box=s.pz.airdrops[0];
 Object.assign(s.player,{x:box.x+AIRDROP_REACH,z:box.z});
 assert.equal(dropTarget(visible(s))?.id,box.id);
 assert.deepEqual(tiledAirdrops(s,nav,false),[]);
 s.player.x+=.001;
 assert.equal(dropTarget(visible(s)),null);
 at(s,1904,880);
 s.pz.drivingVehicleId='veh-ambulance';
 assert.equal(dropTarget(visible(s)),null);
 s.pz.drivingVehicleId=null;
 const nearer={...box,id:'other',name:'补给箱',...feet(1903,880)};
 s.pz.airdrops.push(nearer);
 const view=visible(s);
 assert.equal(dropTarget(view).id,nearer.id);
 assert.equal(dropTarget(view,box.id).id,box.id);
 assert.equal(dropTarget(view,'gone'),null);
 nearer.looted=true;
 assert.equal(dropTarget(visible(s),nearer.id),null);
 assert.equal(dropTarget(visible(s)).id,box.id);
});

test('stepping back keeps the last observation frozen until rescouting; actual take opens #07 once with its original contents',()=>{
 const a=scene(),b=structuredClone(a),left=deputy(a),right=deputy(b);
 for(const s of [a,b])at(s,1904,880);
 const old=intel(left).airdrops;
 assert.equal(old[0].near,true);assert.ok(!('items' in old[0]));
 for(const s of [a,b])at(s,1960,1415);
 b.pz.airdrops[0].looted=true;
 assert.deepEqual(intel(left),intel(right));
 assert.deepEqual(intel(left).airdrops,[]);
 for(const s of [a,b])at(s,1904,880);
 assert.deepEqual(intel(left).airdrops,old);
 assert.deepEqual(intel(right).airdrops,[]);
 const result=left.act('loot_airdrop');
 assert.deepEqual(result.gained,['medkit:1','food:3','battery:2','scrap:4']);
 assert.deepEqual(Object.fromEntries(a.bag.map(i=>[i.type,i.qty])),{medkit:2,food:3,battery:4,scrap:10});
 const after=structuredClone(a);
 assert.deepEqual(intel(left).airdrops,[]);
 assert.equal(left.act('loot_airdrop',{dropId:'drop-1'}).ok,false);
 assert.deepEqual(a,after);
 assert.deepEqual(visible(JSON.parse(JSON.stringify(a))),[]);
 assert.equal(a.player.health,86);assert.equal(a.gridService,undefined);assert.equal(a.eastWatch,undefined);
});

test('a real landing reports its callsign and position for 40 seconds, with no remote availability or inventory oracle',()=>{
 const a=scene();at(a,1904,880);
 const reply=deputy(a).act('trigger_meta_event',{kind:'airdrop'}),drop=a.pz.airdrops.at(-1);
 assert.deepEqual(Object.keys(reply),['ok','message']);
 assert.ok(reply.message.includes(drop.name)&&reply.message.includes('('+drop.x+', '+drop.z+')'));
 at(a,1960,1415);
 const b=structuredClone(a);b.pz.airdrops.at(-1).looted=true;
 const observed=intel(deputy(a)),report=observed.environment.metaEvent;
 assert.equal(report.timer,40);assert.ok(report.label.includes(drop.name));
 assert.deepEqual(observed,intel(deputy(b)));
 assert.deepEqual(observed.airdrops,[]);
 assert.equal(deputy(a).act('loot_airdrop',{dropId:drop.id}).ok,false);
});
