import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CameraRig} from '../src/ember/camera-rig.js';
import {foldCallout,placeTiledCallouts,worldHoverBox,HOVER_GAP} from '../src/ember/tiled-callouts.js';
import {worldFromPixel,prepareTiledWorld,wireTiledServices,seedTiledActors} from '../src/ember/tiled-campus.js';
import {createInitialPzState} from '../src/ember/pz-survival.js';
import {WEST_RELAY_NOTE} from '../src/ember/tiled-field-note.js';
import {WEST_STAND_AID} from '../src/ember/tiled-aid-cache.js';
import {EAST_LAMP} from '../src/ember/tiled-east-watch.js';
import {lampHeadBounds} from '../src/ember/tiled-grid-inspect.js';

const data=file=>JSON.parse(readFileSync(new URL('../public/ember-campus/tiled-r277/'+file,import.meta.url)));
const world=prepareTiledWorld(data('r277-world.json'),data('buildings.json'),data('game-bindings.json'));
const {shelter}=wireTiledServices(world,{shelter:{},clinic:{},stadium:{},library:{},workshop:{},canteen:{}},
 {},{'campus-locker':{},'campus-workshop':{}});
const {vehicles}=seedTiledActors(createInitialPzState(world.buildings),world);
const ambulance=vehicles.find(v=>v.id==='veh-ambulance');
const start=[world.start.x,world.start.z];
const screen={width:854,height:480};
const hud=[
 {left:12,top:246,right:280,bottom:450},
 {left:76,right:254,top:74,bottom:195},
 {left:596,right:844,top:122,bottom:326.2},
];
const clear=(a,b)=>a.right+4<=b.left||a.left>=b.right+4||a.bottom+4<=b.top||a.top>=b.bottom+4;
function camera([x,z],zoom=86,view=screen){
 const rig=new CameraRig({clientWidth:view.width,clientHeight:view.height});
 rig.target=[x,4,z];rig.height=zoom;rig.follow=true;rig.setAnglePreset('dimetric');
 return rig;
}
function project(rig,[x,z],height){return rig.project([x,height,z]);}
function survivor(rig,at){
 return {...project(rig,at,6.35),kind:'survivor',rank:5,width:18,height:12,folded:true};
}
function head(rig,at){
 const foot=project(rig,at,3.25),top=project(rig,at,5.85);
 const r=Math.max(5,rig.canvas.clientHeight/rig.height);
 return {left:foot.x-r,right:foot.x+r,top:top.y-r,bottom:foot.y+r};
}

test('the first watch has one full caption; the relay and survivor share no pixels at any quarter-turn',()=>{
 const rig=camera(start);
 for(let i=0;i<4;i++){
  const hero=survivor(rig,start);
  const site={...project(rig,worldFromPixel(...WEST_RELAY_NOTE.footPx),8.9),rank:6,width:80.016,height:25.391};
  const npc={...project(rig,[shelter.x,shelter.z],7.8),rank:3,kind:'service',width:44.28125,height:19,aside:true};
  const van={...project(rig,[ambulance.x,ambulance.z],6.3),rank:2,kind:'vehicle',width:26,height:20};
  const tags=[npc,van,hero,site],anchors=tags.map(t=>[t,t.x,t.y]);
  const obstacles=[...hud,head(rig,start)];
  for(const tag of tags)assert.equal(foldCallout(tag,tags,true,false),tag!==site);
  placeTiledCallouts(tags,[...obstacles],screen);
  for(const [t,x,y] of anchors)assert.deepEqual([t.x,t.y],[x,y]);
  for(const t of tags.filter(t=>t.slot)){
   assert.ok(obstacles.every(r=>clear(t.slot.box,r)));
   obstacles.push(t.slot.box);
  }
  assert.ok(site.slot&&hero.slot&&van.slot);
  assert.equal(hero.slot.dx,0);
  assert.ok(hero.slot.dy>=-12&&hero.slot.dy<=0);
  if(i===0){
   assert.ok(Math.abs(site.x-487.384)<.01&&Math.abs(site.y-216.513)<.01);
   assert.equal(site.slot.dx,0);assert.equal(site.slot.dy,0);
   assert.ok(npc.slot.box.right+4<=hero.slot.box.left);
   assert.equal(van.slot.dx,0);assert.equal(van.slot.dy,0);
  }
  if(i===1){
   assert.ok(site.slot.box.bottom+4<=hero.slot.box.top);
   assert.equal(npc.slot,null);
  }
  rig.turnDimetric();
 }
});

test('folding follows projection with a release band, not moved boxes; marked targets and danger retain text',()=>{
 const hero={x:400,y:200,kind:'survivor',rank:5};
 const npc={x:550,y:220,kind:'service',rank:3};
 const tags=[hero,npc];
 assert.equal(foldCallout(hero,[hero],false,false),false);
 assert.equal(foldCallout(hero,[hero],true,false),true);
 assert.equal(foldCallout(npc,tags,false,false),true);
 npc.x=560;
 assert.equal(foldCallout(npc,tags,false,false),false);
 assert.equal(foldCallout(npc,tags,false,true),true);
 npc.x=570;
 assert.equal(foldCallout(npc,tags,false,true),false);
 for(const extra of [{rank:6},{rank:4},{kind:'service',active:true},{kind:'vehicle',active:true}]){
  assert.equal(foldCallout({x:401,y:200,...extra},tags,true,true),false);
 }
});

test('on approach, the action stays above the chevron through wheel zoom, with a live threat and a hover panel',()=>{
 for(const [site,y,width] of [[WEST_RELAY_NOTE,8.9,104.016],[WEST_STAND_AID,6.6,110]]){
  const at=worldFromPixel(...site.approachPx);
  for(const zoom of [55,86,115]){
   const rig=camera(at,zoom);
   for(let t=0;t<4;t++){
    const hero=survivor(rig,at);
    const action={...project(rig,worldFromPixel(...site.footPx),y),rank:6,width,height:25.391};
    const threat={rank:4,x:460.606,y:256.981,width:138,height:21.219};
    const hover={left:431,right:577,top:265,bottom:311};
    const obstacles=[...hud,head(rig,at),hover];
    placeTiledCallouts([threat,action,hero],[...obstacles],screen);
    assert.ok(action.slot&&hero.slot&&threat.slot);
    assert.ok(action.slot.box.bottom+4<=hero.slot.box.top);
    assert.ok(clear(threat.slot.box,hero.slot.box)&&clear(threat.slot.box,action.slot.box));
    for(const tag of [threat,hero,action])assert.ok(obstacles.every(r=>clear(tag.slot.box,r)));
    rig.turnDimetric();
   }
  }
 }
});

test('a constrained lane gives the instruction priority even if the head marker must yield',()=>{
 const site={rank:6,x:100,y:26,width:80,height:20};
 const hero={rank:5,x:100,y:26,kind:'survivor',folded:true,width:18,height:12};
 placeTiledCallouts([hero,site],[],screen);
 assert.ok(site.slot);
 assert.equal(hero.slot,null);
});

test('the folded head marker clears all five faces of the live east lamp at three scales and four angles',()=>{
 const at=worldFromPixel(...EAST_LAMP.paverPx);
 for(const view of [screen,{width:1366,height:768}]){
  for(const zoom of [55,86,115]){
   const rig=camera(at,zoom,view);
   for(let i=0;i<4;i++){
    const hero=survivor(rig,at);
    const lamp=lampHeadBounds(pt=>rig.project(pt),worldFromPixel);
    const body=head(rig,at);
    placeTiledCallouts([hero],[lamp,body],view);
    assert.ok(hero.slot&&clear(hero.slot.box,lamp)&&clear(hero.slot.box,body));
    rig.turnDimetric();
   }
  }
 }
});

test('held hover over the ambulance clears the survivor and HUD; Lin Che keeps his natural slip',()=>{
 const rig=camera(start);
 const obstacles=[...hud,head(rig,start)];
 const car={left:324+HOVER_GAP,top:185+HOVER_GAP,width:171.140625,height:47.328125};
 const service={left:417+HOVER_GAP,top:240+HOVER_GAP,width:121.453125,height:47.328125};
 const above=worldHoverBox(car,obstacles,screen);
 assert.equal(above.bottom,185-HOVER_GAP);assert.equal(above.left,car.left);
 assert.ok(obstacles.every(o=>clear(above,o)));
 assert.deepEqual(worldHoverBox(car,obstacles,screen),above);
 const below=worldHoverBox(service,obstacles,screen);
 assert.equal(below.left,service.left);assert.equal(below.top,service.top);
 const nearEdge=worldHoverBox({...car,left:700},obstacles,screen);
 assert.ok(nearEdge.right<=screen.width-4);
 const west=worldHoverBox({...car,left:700,top:400},obstacles,screen);
 assert.equal(west.right,700-2*HOVER_GAP);
 assert.ok(obstacles.every(o=>clear(west,o)));
});
