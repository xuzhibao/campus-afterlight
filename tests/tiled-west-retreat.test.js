import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {prepareTiledWorld,TILED_ID,worldFromPixel,tiledNavClass,tiledLineClear,WALK} from '../src/ember/tiled-campus.js';
import {WEST_EXITS,westWalkPin,measureWestWalk,westWalkChoices,bindWestWalk} from '../src/ember/tiled-west-retreat.js';
import {watchKey} from '../src/ember/west-watch-panel.js';

const {nav,manifest}=prepareTiledWorld(JSON.parse(readFileSync(new URL('../public/ember-campus/tiled-r277/r277-world.json',import.meta.url))));
const relay=worldFromPixel(386,2858),stand=worldFromPixel(438,2704);
const ctx={outdoor:true,hp:74,busy:false};
const player=([x,z])=>({x,z,meters:77.58});
const survivor=(at=relay)=>({
 mapId:TILED_ID,player:player(at),pz:{parts:{leftArm:{wound:'scratch',bandaged:true}}},
 aidCache:{site:'west-stand-aid',state:'issued'},fieldNote:{site:'west-relay-255',state:'recorded'},
 bag:[{type:'bandage',qty:4},{type:'medkit',qty:2}],
});
// The original grid path at the relay has one west-stand turn. A straight
// segment clips BLOCK at the relay even though both endpoints stand on WALK.
const trace=(x,z,u,v)=>tiledLineClear(nav,[x,z],[u,v],true)?[[u,v]]:[worldFromPixel(400,2544),[u,v]];
const get=(s,c={})=>westWalkChoices(s,nav,trace,{...ctx,...c});

test('West watch feet: two short orders and two real WALK routes to the T junction',()=>{
 const obj=id=>manifest.authoredObjects.find(o=>o.id===id);
 assert.deepEqual(obj(218).footOpaquePx,[454.5,2418]);
 assert.deepEqual(obj(219).footOpaquePx,[409,2417]);
 for(const {point} of Object.values(WEST_EXITS))assert.equal(tiledNavClass(nav,...point),WALK);
 for(const [at,d1,d2,t1,t2] of [[relay,19.799,93.286,4,15],[stand,19.142,62.995,3,10]]){
  const s=survivor(at),before=structuredClone(s);
  const {near,far}=get(s);
  assert.ok(Math.abs(near.metres-d1)<.001);assert.equal(near.seconds,t1);
  assert.ok(Math.abs(far.metres-d2)<.001);assert.equal(far.seconds,t2);
  assert.deepEqual(far.point,worldFromPixel(336,2406));
  assert.deepEqual(s,before);
 }
});

test('Orders do not shorten across terrain, snap to an adjacent tile, or return to passed waypoints',()=>{
 const {fork,ditch}=WEST_EXITS;
 assert.equal(measureWestWalk(nav,relay,fork,[fork.point]),null);
 assert.equal(measureWestWalk(nav,stand,fork,null),null);
 assert.equal(measureWestWalk(nav,stand,fork,[worldFromPixel(337,2406)]),null);
 assert.equal(measureWestWalk(nav,stand,fork,[worldFromPixel(336,2064),fork.point]),null);
 assert.equal(get(survivor(ditch.point)).near,null);
 assert.ok(get(survivor(ditch.point)).far);
 assert.equal(get(survivor(fork.point)),null);
 const slow={...nav,grid:nav.grid.slice()};slow.grid[84*88+13]=1;
 assert.equal(measureWestWalk(slow,stand,fork,[fork.point]),null);
});

test('Only the local survivor, their recent hit, open wound or west slips can offer a walk',()=>{
 const s=survivor();delete s.aidCache;
 assert.equal(get(s),null);
 assert.ok(get(s,{contact:true}).near);
 s.pz.parts.leftArm.bandaged=false;
 const a=get(s);assert.ok(a.far);
 Object.defineProperty(s.pz,'zombies',{get:()=>assert.fail('hidden patrols are private')});
 assert.deepEqual(get(s),a);
 for(const p of [{outdoor:false},{busy:true},{hp:0}])assert.equal(get(s,p),null);
 for(const p of [{knockoutPending:{}},{fallenSurvivor:{}},{drivingVehicleId:'campus'}])assert.equal(get({...s,pz:{...s.pz,...p}}),null);
 assert.equal(get({...s,mapId:'legacy'}),null);
 for(const px of [[336,2896],[373,2830],[448,2704],[698,2560],[337,2390]])assert.equal(get(survivor(worldFromPixel(...px))),null);
});

test('The selected short retreat keeps the same order on its pin, route card and queue',()=>{
 const nodes=new Map([['[data-west-hop]',{}],['[data-west-retreat]',{}]]);
 const strip={querySelector:key=>nodes.get(key)};
 const host={querySelector:()=>strip,lastElementChild:strip};
 for(const button of nodes.values())button.setAttribute=()=>{};
 for(const [from,name] of [[relay,'看台草沟'],[stand,'B区北沿']]){
  const routes=get(survivor(from)),queued=[];
  bindWestWalk(host,routes,(kind,place)=>{
   assert.equal(routes[kind].name,place);
   queued.push(routes[kind].order);
  });
  for(const button of nodes.values()){assert.equal(button.hidden,false);button.onclick();}
  assert.deepEqual(queued,['短撤 · '+name,'北撤 · A区岔口']);
  assert.deepEqual([...nodes.values()].map(b=>b.title.split('　')[0]),queued);
 }
});

test('Only a named withdrawal receives the march strip and its arrival call',()=>{
 assert.equal(westWalkPin(null),undefined);
 for(const pin of Object.values(WEST_EXITS)){
  const [x,z]=pin.point;
  const walk={kind:'move',x,z,name:'步行前往 / '+pin.order};
  assert.equal(westWalkPin(walk),pin);
  for(const other of [{name:'步行前往 / 选定路点'},{x:x+.01},{z:z+.01},{kind:'activity'},{open:'supply'}])
   assert.equal(westWalkPin({...walk,...other}),undefined);
 }
});

test('The two west order slips show the queued distance and seconds on a separate line',()=>{
 const nodes=new Map([['[data-west-hop]',{}],['[data-west-retreat]',{}]]);
 const strip={querySelector:key=>nodes.get(key)};
 const host={querySelector:()=>strip,lastElementChild:strip};
 for(const button of nodes.values())button.setAttribute=(key,value)=>button[key]=value;
 for(const [from,eta] of [[relay,['20 米 / 4 秒','93 米 / 15 秒']],[stand,['19 米 / 3 秒','63 米 / 10 秒']]]){
  const routes=get(survivor(from));
  bindWestWalk(host,routes,()=>assert.fail('reading an order must not start a walk'));
  for(const [i,b] of [...nodes.values()].entries()){
   const route=i?routes.far:routes.near;
   assert.equal(b.innerHTML,'<b>'+route.order+'</b><small>'+eta[i]+'</small>');
   assert.equal(b['aria-label'],b.title);
   assert.ok(b.title.startsWith(route.order+'　'+eta[i]));
  }
 }
});

test('Receipt Tab in both directions skips a passed short stop and locked tone keys',()=>{
 const ownerDocument={};
 const key=()=>({focus(){ownerDocument.activeElement=this;}});
 const [near,far,replay,resume]=[key(),key(),key(),key()];
 const dialog={ownerDocument,querySelectorAll:()=>[near,far,replay,resume]};
 const tab=(start,goal,shiftKey=false)=>{
  start.focus();
  let trapped=false;
  watchKey({code:'Tab',shiftKey,preventDefault(){trapped=true;}},dialog);
  assert.ok(trapped);assert.equal(ownerDocument.activeElement,goal);
 };
 tab(resume,near);tab(near,far);tab(far,near,true);
 near.hidden=!get(survivor(WEST_EXITS.ditch.point)).near;
 tab(resume,far);tab(far,resume,true);
 replay.disabled=true;
 tab(far,resume);tab(resume,far,true);
});
