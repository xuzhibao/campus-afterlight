import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {prepareTiledWorld,tiledNavClass,worldFromPixel,WALK,SLOW,BLOCKED} from '../src/ember/tiled-campus.js';
import {tiledFootPlace,teachingWallNotice} from '../src/ember/tiled-place-name.js';

const read=name=>JSON.parse(readFileSync(new URL('../public/ember-campus/tiled-r277/'+name+'.json',import.meta.url)));
const world=prepareTiledWorld(read('r277-world'),read('buildings'),read('game-bindings'));
const foot=(u,v)=>{const [x,z]=worldFromPixel(u,v);return {x,z}};
const place=(u,v)=>tiledFootPlace(world,foot(u,v));
const label='东沿步道';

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
