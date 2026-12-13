import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {worldFromPixel,prepareTiledWorld,buildTiledModel,tiledNavClass,WALK} from '../src/ember/tiled-campus.js';
import {OBSERVATORY_IDS} from '../src/ember/tiled-look-observatory.js';
import {CameraRig,makeBox,mapLayerVisible,V3} from '../src/ember/renderer.js';

const read=f=>JSON.parse(readFileSync(new URL('../public/ember-campus/tiled-r277/'+f+'.json',import.meta.url)));
const world=prepareTiledWorld(read('r277-world'),read('buildings'),read('game-bindings'));
const [main,east,south]=OBSERVATORY_IDS.map(id=>world.getBuilding(id));
const original=world.nav.grid.slice(),art=world.manifest.art.northReference;
const roof=buildTiledModel(world,{[art]:{}},makeBox).tiledLook.raised;
const rig=new CameraRig({clientWidth:1366,clientHeight:650});
rig.target=[south.entrance[0],4,south.entrance[2]];rig.height=86;
const cup=[582.3,993.2,26.4];
function ray([u,v,y],deg,pitch=30,round=false){
 const [x,z]=worldFromPixel(u,v);
 rig.pitch=pitch*Math.PI/180;rig.yaw=deg*Math.PI/180;rig.update();
 const p=rig.project([x,y,z]);
 const g=rig.ground(round?Math.round(p.x):p.x,round?Math.round(p.y):p.y);
 const o=V3.add(g,V3.scale(rig.back,1800)),d=V3.scale(rig.back,-1);
 return {g,hit:limit=>roof.pick(o,d,limit)};
}

test('south wind cups beat empty ground but never claim air beside the instrument or a closer target',()=>{
 for(const deg of [135,225]){
  const {hit,g}=ray(cup,deg,30,true);
  const zAtRoof=g[2]+(south.h+5-g[1])*rig.back[2]/rig.back[1];
  assert.ok(zAtRoof>south.bounds[3]);
  if(deg===135)assert.equal(tiledNavClass(world.nav,g[0],g[2]),WALK);
  assert.equal(hit(),south);assert.equal(hit(1600),undefined);
  assert.equal(ray([590,1006,26.4],deg,30,true).hit(),undefined);
 }
 assert.deepEqual(world.nav.grid,original);
});

test('raised equipment picks its own closed wing from four directions, and stays out of the north plan',()=>{
 for(const deg of [45,135,225,315])for(const pitch of [30,.35*180/Math.PI]){
  for(const [p,owner] of [[cup,south],[[321,582,24],main],[[550,669,17.89],east]]){
   assert.equal(ray(p,deg,pitch).hit(),owner);
   assert.equal(owner.playableInterior,false);
   assert.equal(mapLayerVisible(roof,rig),true);
  }
 }
 rig.setAnglePreset('north');assert.equal(mapLayerVisible(roof,rig),false);
});
