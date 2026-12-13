import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {CameraRig,V3,mapLayerVisible} from '../src/ember/renderer.js';
import {worldFromPixel,pixelFromWorld,prepareTiledWorld,tiledNavClass,BLOCKED,WALK} from '../src/ember/tiled-campus.js';
import {makeEastBanners} from '../src/ember/tiled-look-east-banners.js';
import {makeEastExhibits} from '../src/ember/tiled-look-east-exhibits.js';
import {makeGalleryPicker} from '../src/ember/tiled-gallery-pick.js';
import {resolveGroundPick} from '../src/ember/world-ground-pick.js';
import {buildingWalkTarget} from '../src/ember/tiled-south-approach.js';
import {frameTiledBuilding} from '../src/ember/tiled-building-register.js';
import {tiledBuildingOrders} from '../src/ember/tiled-building-orders.js';

const read=id=>JSON.parse(readFileSync(new URL('../public/ember-campus/tiled-r277/'+id+'.json',import.meta.url)));
const manifest=read('r277-world'),world=prepareTiledWorld(manifest,read('buildings'),read('game-bindings'));
const {pages,sprites}=read('sprites');
const atlas=Object.fromEntries(pages.map(({file,size:[width,height]})=>[file,{width,height}]));
const fixtures=items=>[makeEastExhibits,makeEastBanners].flatMap(build=>build(worldFromPixel,manifest.art.northReference,items,atlas).fixtures);
const records=fixtures(sprites),gallery=makeGalleryPicker(records);
const app=readFileSync(new URL('../src/ember/app.js',import.meta.url),'utf8');
const input=app.slice(app.indexOf('function moveTo('),app.indexOf('\nfunction fieldInput('))+
  app.slice(app.indexOf('function focusBuilding('),app.indexOf('\nfunction fieldTargets('))+
  app.slice(app.indexOf('function pickWorld('),app.indexOf('\nfunction keyDown('));
const noop=()=>{};
const point=(u,v,y=3.25)=>{const [x,z]=worldFromPixel(u,v);return [x,y,z];};
function scene(){
  const canvas={clientWidth:1366,clientHeight:650,focus:noop,setPointerCapture:noop,addEventListener:noop};
  const rig=new CameraRig(canvas);
  Object.assign(rig,{target:point(2336,1581,3.75),height:65,yaw:4*Math.PI/180,pitch:31*Math.PI/180});
  rig.update();
  const ui={keys:new Set(),queue:{current:{kind:'move',x:5,z:8},jobs:[{kind:'open'}]},mark:[5,3.3,8],path:[[5,8]]};
  const orders=[],menus=[],notes=[],state={player:{...world.start}},containers=[];
  const ctx={ui,state,model:{tiledLook:{gallery}},ready:true,rig,V3,field:null,LAYOUT:world,tiledWorld:world,
    nav:world.nav,tiledNavClass,BLOCKED,pixelFromWorld,mapLayerVisible,resolveGroundPick,tiledBuildingOrders,
    inspection:{begin:noop},updateInspectionInjury:noop,syncViewButtons:noop,frameTiledBuilding,
    buildingWalkTarget,buildingName:b=>b.name,rpg:{visibleContainers:()=>containers},SERVICE_POINTS:{},
    MAP_EDGE_PORTALS:[],fieldTargets:()=>[],performance:{now:()=>42},$:()=>canvas,closeMenu:noop,hideTooltip:noop,
    stopActions:()=>{ui.queue.current=null;ui.path=[];},enqueue:job=>orders.push(job),notify:s=>notes.push(s),
    TXT:{ground:'地面物品',move:'步行前往',mark:'标记位置'},showMenu:(x,y,name,list)=>menus.push({name,list})};
  runInNewContext(input+'\nsetupWorld();',ctx);
  function click(x,y,button){
    const e={pointerId:1,clientX:x,clientY:y,button,preventDefault:noop};
    canvas.onpointerdown(e);
    if(button===2)canvas.oncontextmenu(e);
    canvas.onpointerup(e);
  }
  function project(...px){
    const p=rig.project(point(...px));return [Math.round(p.x),Math.round(p.y)];
  }
  return {ctx,rig,click,project,orders,notes,menus,containers,route:()=>JSON.stringify([ui.path,ui.queue,ui.mark])};
}

test('all nine recorded canvas presses inspect without replacing an active walk, its next job or its marker',()=>{
  const {ctx,click,menus,notes,orders,route}=scene(),before=route();
  for(const [id,x,y] of [[576,363,317],[577,570,329],[578,803,327],[579,989,343],[580,473,318],[581,908,332],
                           [705,362,245],[706,567,253],[707,795,259]]){
    const hit=ctx.pickWorld(x,y);
    assert.equal(hit.kind,'exhibit',String(id));assert.equal(hit.obj.id,id);
    for(let n=0;n<2;n++){
      click(x,y,2);
      const {name,list}=menus.pop();
      assert.equal(name,hit.obj.name);assert.equal(list.length,1);assert.equal(list[0].name,'查看展具');
      assert.equal(route(),before);assert.equal(notes.length,0);
      list[0].run();click(x,y,0);
      assert.equal(notes.length,2);assert.equal(notes[0],notes[1]);assert.ok(notes[0].includes(hit.obj.note));notes.length=0;
      assert.equal(route(),before);assert.equal(orders.length,0);
    }
  }
});

test('nearby walk and roof orders, nearer actors, empty ground and off-map play keep their old priorities',()=>{
  const {ctx,click,project,orders,menus,containers}=scene();
  for(const px of [[2096,1552],[2096,1584],[2736,1552]]){
    const [x,y]=project(...px),hit=ctx.pickWorld(x,y);
    assert.equal(hit.kind,'ground');assert.equal(tiledNavClass(world.nav,hit.pos[0],hit.pos[2]),WALK);
    click(x,y,0);click(x,y,2);
    const menu=menus.pop();assert.equal(menu.list[0].name,'步行前往');menu.list[0].run();
    assert.equal(orders.length,2);assert.deepEqual(orders[0],orders[1]);
    assert.equal(orders[0].name,'步行前往 / 选定路点');assert.equal(orders[0].eastLeg,undefined);
    assert.deepEqual([orders[0].x,orders[0].z],[hit.pos[0],hit.pos[2]]);orders.length=0;
  }
  click(841,109,2);
  const roof=menus.pop();assert.equal(roof.name,'东长楼与展廊');assert.equal(roof.list.length,1);
  assert.equal(roof.list[0].name,'查看楼体');assert.equal(orders.length,0);
  assert.equal(ctx.pickWorld(823,245).kind,'ground');
  assert.equal(ctx.pickWorld(...project(2310,1552)).kind,'ground');
  const [x,,z]=point(2387,1509);containers.push({x,z});
  assert.equal(ctx.pickWorld(...project(2387,1509,4)).kind,'container');
  containers.length=0;ctx.field={active:true};assert.equal(ctx.pickWorld(795,259).kind,'ground');
  ctx.field=null;ctx.tiledWorld=null;assert.equal(ctx.pickWorld(795,259).kind,'ground');
});

test('raised faces use their actual double-sided triangles; near depth, native gaps and north ink remain distinct',()=>{
  assert.equal(records.length,9);
  const {rig,project}=scene();
  for(const {sprite:{id,footPx:[x,z],pixelRect:[l,t,w]}} of records){
    const high=id>=705?5.45:id>=580?4.3:4.8;
    rig.target=point(x,z,high);rig.height=28;
    for(const yaw of [45,135,225,315])for(const pitch of [20,30]){
      rig.yaw=yaw*Math.PI/180;rig.pitch=pitch*Math.PI/180;rig.update();
      const g=rig.ground(...project(x,z+(id>=705?1:0),high));
      const o=V3.add(g,V3.scale(rig.back,1800)),d=V3.scale(rig.back,-1);
      assert.equal(gallery.pick(o,d)?.id,id,id+' '+yaw+' '+pitch);
      assert.equal(gallery.pick(o,d,1600),undefined);
    }
    assert.equal(gallery.foot(x,z,true)?.id,id);
    assert.equal(gallery.foot(x,z,false)?.id,id);
    assert.equal(gallery.foot(l+w/2,t+9,false)?.id,id);
    if(id>=705)assert.equal(gallery.foot(l+37,t+15,false),undefined);
  }
  assert.equal(gallery.foot(2370,1477,true),undefined);
  assert.equal(gallery.foot(2390,1509,true),undefined);
  assert.equal(gallery.foot(2135,1524,false),undefined);
  assert.equal(gallery.foot(2175,1570,false),undefined);
  assert.equal(fixtures(sprites.map(p=>({...p,sourceLayerId:-1}))).length,0);
  assert.deepEqual([...world.nav.grid],manifest.navigation.cells);
});

test('primary tap on the closed north exhibition roof frames it just like the one menu action',()=>{
  const hall=world.getBuilding('r277-visual-east-exhibition-north-hall-1');
  assert.equal(tiledNavClass(world.nav,hall.entrance[0],hall.entrance[2]),BLOCKED);
  const frames=[];
  for(const button of [0,2]){
    const {ctx,click,rig,route,menus,orders}=scene(),before=route();
    assert.equal(ctx.pickWorld(841,109).obj,hall);
    click(841,109,button);
    if(button===2)menus.pop().list[0].run();
    assert.equal(orders.length,0);assert.equal(route(),before);
    assert.deepEqual(rig.target,[hall.x,3.25+hall.h/2,hall.z]);
    frames.push([rig.target,rig.height,rig.follow]);
  }
  assert.deepEqual(frames[0],frames[1]);
});
