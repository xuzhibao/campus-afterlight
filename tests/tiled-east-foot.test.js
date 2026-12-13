import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {prepareTiledWorld,tiledNavClass,tiledLineClear,tiledDoorReachable,worldFromPixel,WALK,SLOW,BLOCKED} from '../src/ember/tiled-campus.js';
import {tiledFootPlace,teachingWallNotice} from '../src/ember/tiled-place-name.js';

const read=name=>JSON.parse(readFileSync(new URL('../public/ember-campus/tiled-r277/'+name+'.json',import.meta.url)));
const world=prepareTiledWorld(read('r277-world'),read('buildings'),read('game-bindings'));
const foot=(u,v)=>{const [x,z]=worldFromPixel(u,v);return {x,z}};
const place=(u,v)=>tiledFootPlace(world,foot(u,v));
const label='东沿步道';
const gallery='东展廊西侧';
const shoulder='东展廊西肩';
const treeWalk='东展廊树径';

test('the west shoulder joins the recess at the real turn in both directions',()=>{
 const route=[[2096,1616],[2096,1552],[2064,1552],[2064,1456]];
 for(const path of [route,[...route].reverse()]){
  for(let i=1;i<path.length;i++){
   const [a,b]=[path[i-1],path[i]];
   assert.ok(tiledLineClear(world.nav,worldFromPixel(...a),worldFromPixel(...b),true));
   const steps=Math.hypot(a[0]-b[0],a[1]-b[1])*4;
   for(let k=0;k<=steps;k++){
    const [u,v]=a.map((x,j)=>x+(b[j]-x)*k/steps),p=foot(u,v);
    const name=u<2088?shoulder:gallery;
    assert.equal(tiledFootPlace(world,p),name);
    assert.equal(tiledFootPlace(world,{...p,mode:'full',target:world.point(352)}),name);
    assert.equal(teachingWallNotice(world,p),undefined);
   }
  }
 }
});

test('the shoulder follows the straight exhibition wall, both ends of the old car and the short row 48 elbow',()=>{
 const hits=[],recess=[],trail=[],trees=[];
 const {width,height,grid}=world.nav;
 assert.equal(width*height,10560);
 for(let j=0;j<height;j++)for(let i=0;i<width;i++){
  const name=place(32*i+16,32*j+16);
  if(name===shoulder)hits.push([i,j,grid[j*width+i]]);
  if(name===gallery)recess.push([i,j]);
  if(name===treeWalk)trees.push([i,j,grid[j*width+i]]);
  if(name===label)trail.push([i,j]);
 }
 const hall=world.manifest.buildings.find(b=>b.id==='east-exhibition');
 const straight=hall.boundedCells.filter(([j,i])=>i===65&&j<48).map(([j])=>j);
 assert.deepEqual(straight,Array.from({length:12},(_,k)=>36+k));
 const expected=straight.flatMap(j=>(j===43||j===45?[63,64]:[64]).map(i=>[i,j,WALK]));
 assert.deepEqual(hits,[...expected,[64,48,WALK]]);
 assert.deepEqual(trees,[
  ...[42,43,44].flatMap(j=>[[61,j,SLOW],[62,j,WALK]]),
  [60,45,WALK],[61,45,SLOW],[62,45,WALK],
  [60,46,SLOW],[61,46,SLOW],[62,46,WALK],[63,46,WALK],
 ]);
 assert.deepEqual(recess,[48,49,50,51].map(j=>[65,j]));
 assert.deepEqual(trail,Array.from({length:46},(_,k)=>[85,k+34]));
 assert.equal(grid[44*width+63],BLOCKED); // #113
 assert.equal(place(2075,1462),shoulder); // #118
 for(const px of [[2048,1152],[2016,1376],[2047.99,1456],[2064,1407.99],[2022,1471.99],[2048,1408],[2079.99,1535.99],[2080,1536],[2087.99,1567.99]])
  assert.equal(place(...px),shoulder);
 for(const px of [[2064,1151.99],[2015.99,1456],[2032,1375.99],[2032,1472],[2032,1424],[2080,1535.99],[2088,1536],[2064,1568],[2052,1665]])
  assert.notEqual(place(...px),shoulder);
 for(const [i,j] of [[64,45],[64,43],[63,45],[63,43]])for(const kind of [BLOCKED,SLOW]){
  const nav={...world.nav,grid:grid.slice()};nav.grid[j*width+i]=kind;
  assert.equal(tiledFootPlace({...world,nav},foot(32*i+16,32*j+16)),world.point(352).name);
 }
});

test('the old-car shadow and the north bend share the shoulder without a shortcut through the vehicle',()=>{
 const source=id=>world.manifest.authoredObjects.find(o=>o.id===id);
 const shadow=source(113).footOpaquePx;
 assert.deepEqual(shadow,[2044.5,1448]);
 const origin=[2064,1456],north=[2064,1392];
 assert.equal(tiledLineClear(world.nav,worldFromPixel(...shadow),worldFromPixel(...north)),false);
 for(const [a,b] of [[origin,shadow],[shadow,origin],[origin,north],[north,[2032,1392]],[north,[2064,1168]]]){
  assert.ok(tiledLineClear(world.nav,worldFromPixel(...a),worldFromPixel(...b),true));
  const steps=Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])*4);
  for(let k=0;k<=steps;k++){
   const p=foot(...a.map((u,j)=>u+(b[j]-u)*k/steps));
   assert.equal(tiledFootPlace(world,{...p,target:world.point(352)}),shoulder);
   assert.equal(teachingWallNotice(world,p),undefined);
  }
 }
 for(const id of [115,1299,1300,1301])assert.notEqual(place(...source(id).footOpaquePx),shoulder);
});

test('the real tree approach and return cross one verge, including the former shoulder sliver',()=>{
 const origin=[2056,1504],turn=[2000,1456],roots=[1960,1415];
 // The outbound path uses a SLOW centre. The return planner skips that waypoint.
 for(const route of [[origin,turn,[1968,1424],roots],[roots,turn,origin]]){
  const names=[];
  for(let i=1;i<route.length;i++){
   const a=route[i-1],b=route[i];
   assert.ok(tiledLineClear(world.nav,worldFromPixel(...a),worldFromPixel(...b)));
   const steps=Math.ceil(4*Math.hypot(b[0]-a[0],b[1]-a[1]));
   for(let k=0;k<=steps;k++){
    const [u,v]=a.map((x,j)=>x+(b[j]-x)*k/steps),p=foot(u,v);
    const name=tiledFootPlace(world,p);
    assert.equal(name,u<2048?treeWalk:shoulder);
    assert.equal(tiledFootPlace(world,{...p,mode:'full',target:world.point(352)}),name);
    assert.equal(teachingWallNotice(world,p),undefined);
    if(names.at(-1)!==name)names.push(name);
   }
  }
  assert.deepEqual(names,route[0]===origin?[shoulder,treeWalk]:[treeWalk,shoulder]);
 }
});

test('tree feet stop at the stepped wall, road paint and last stone turn',()=>{
 const canopy=world.manifest.canopyInstances.find(o=>o.id==='canopy-component-117');
 assert.deepEqual(canopy.pixelRect,[1920,1307,58,209]);
 assert.deepEqual(canopy.footPx,[1949,1516]);
 for(const px of [[1958.5,1397.5],[1958.5,1423.5],[1957.5,1450.5],[1968,1344],
  [1936,1450],[1920,1451],[2016,1460],[2021.99,1471.99],[2016,1471.99],[2047.99,1472],[1949,1515.99]])
  assert.equal(place(...px),treeWalk);
 for(const id of [115,1299,1300,1301])
  assert.equal(place(...world.manifest.authoredObjects.find(o=>o.id===id).footOpaquePx),treeWalk);
 for(const px of [[2016,1459.99],[2022,1460],[2048,1472],[2044.5,1448]])assert.equal(place(...px),shoulder);
 for(const px of [[1936,1392],[1968,1343.99]])assert.equal(place(...px),'南教学楼 · 东侧');
 for(const px of [[1935.99,1450],[1919.99,1451],[1949,1516],[2032,1424]])assert.notEqual(place(...px),treeWalk);
 const grid=world.nav.grid.slice();
 grid[44*world.nav.width+61]=BLOCKED;
 assert.notEqual(tiledFootPlace({...world,nav:{...world.nav,grid}},foot(1960,1415)),treeWalk);
});

test('the west exhibition recess follows the actual walking feet in both directions, never the active order',()=>{
 const start=worldFromPixel(2096,1616),end=worldFromPixel(2095.876354212,1551.773799965);
 const station=world.point(352);
 for(const [a,b] of [[start,end],[end,start]]){
  assert.ok(tiledLineClear(world.nav,a,b,true));
  const steps=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.1);
  for(let i=0;i<=steps;i++){
   const p={x:a[0]+(b[0]-a[0])*i/steps,z:a[1]+(b[1]-a[1])*i/steps};
   assert.equal(tiledFootPlace(world,p),gallery);
   assert.equal(tiledFootPlace(world,{...p,target:station,mode:'north'}),gallery);
   assert.equal(teachingWallNotice(world,p),undefined);
   assert.ok(!world.buildings.some(b=>tiledDoorReachable(world.nav,b,p)));
  }
 }
 assert.equal(tiledFootPlace(world,{...station,target:foot(2096,1616)}),station.name);
});

test('the gallery name stops at the trial bed, exhibition stonework and original blocked stands',()=>{
 const source=id=>world.manifest.authoredObjects.find(o=>o.id===id);
 const hall=world.manifest.buildings.find(b=>b.id==='east-exhibition');
 assert.deepEqual(hall.boundedCells.filter(([j])=>j>=47&&j<=51).map(([,i])=>i),[65,66,66,66,66]);
 assert.equal(source(1362).footOpaquePx[1],1660);
 for(const v of [1536,1552,1584,1616,1648,1659.99]){
  for(const u of [2088,2096,2111.99])assert.equal(place(u,v),gallery);
  for(const u of [2087.99,2112])assert.notEqual(place(u,v),gallery);
 }
 for(const v of [1535.99,1660,1680,1712,1744])assert.notEqual(place(2096,v),gallery);
 for(const id of [884,885,576,577,578,579,580,581,705,706,707])
  assert.notEqual(place(...source(id).footOpaquePx),gallery);
 const grid=world.nav.grid.slice();
 grid[50*world.nav.width+65]=BLOCKED;
 assert.notEqual(tiledFootPlace({...world,nav:{...world.nav,grid}},foot(2096,1616)),gallery);
});

test('the two East bank walks keep their own location, not a distant pin, camera or order',()=>{
 for(const [a,b] of [[[2736,1952],[2750.11,2166.17]],[[2736,2304],[2749.57,2517.78]]]){
  for(let step=0;step<=100;step++){
   const p=foot(...a.map((v,i)=>v+(b[i]-v)*step/100));
   assert.equal(tiledFootPlace(world,p),label);
   assert.equal(tiledFootPlace(world,{...p,target:world.point(352),mode:'full'}),label);
   assert.equal(teachingWallNotice(world,p),undefined);
  }
 }
 for(const id of [191,224]){
  const brush=world.manifest.authoredObjects.find(o=>o.id===id);
  assert.equal(place(...brush.footOpaquePx),label);
 }
 for(const pin of world.tactical)assert.equal(place(...pin.pixel),pin.name);
 for(const p of [[2032,916],[2032,944],[2303,1000]])assert.equal(place(...p),'东区应急电站');
});

test('R192 hall to the reed fringe: only the open strip beyond the gallery and meadow is named',()=>{
 const source=id=>world.manifest.authoredObjects.find(o=>o.id===id);
 assert.equal(source(1111).pixelRect[1],1088);
 assert.equal(source(1275).pixelRect[0]+source(1275).pixelRect[2],2724);
 assert.equal(world.manifest.buildings.find(b=>b.id==='east-exhibition').artPixelBounds[2],2725);
 assert.equal(Math.floor(source(603).footOpaquePx[1]/32),80);
 const classes=[];
 for(let row=0;row<120;row++){
  const v=32*row+16;
  if(row>=34&&row<80){
   for(const u of [2725,2736,2751.99])assert.equal(place(u,v),label);
   classes.push(tiledNavClass(world.nav,...worldFromPixel(2736,v)));
  }else assert.notEqual(place(2736,v),label);
  for(const u of [2724.99,2752,2756])assert.notEqual(place(u,v),label);
 }
 assert.deepEqual(classes,[SLOW,...Array(45).fill(WALK)]);
 assert.equal(place(2736,1088),label);
 assert.equal(place(2736,2559.99),label);
 for(const [u,v] of [[2736,1087.99],[2736,2560],[2736,304],[2723,2304],[2754,2078],[2754,2430]])
  assert.notEqual(place(u,v),label);
 const grid=world.nav.grid.slice();
 grid[61*world.nav.width+85]=BLOCKED;
 assert.notEqual(tiledFootPlace({...world,nav:{...world.nav,grid}},foot(2736,1968)),label);
});
