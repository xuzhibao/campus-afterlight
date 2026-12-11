import test from 'node:test';
import assert from 'node:assert/strict';
import {CameraRig} from '../src/ember/camera-rig.js';
import {frameTiledBuilding} from '../src/ember/tiled-building-register.js';
import {buildingWatch,returnKey} from '../src/ember/tiled-inspection-watch.js';
import {createInitialPzState,tickPzCampus} from '../src/ember/pz-survival.js';

const building={x:240,z:420,w:68,d:20,h:15}, west={x:-176.05,z:308.4};
function watchAt(width,height){
 const rig=new CameraRig({clientWidth:width,clientHeight:height});
 rig.setAnglePreset('dimetric');frameTiledBuilding(rig,building);
 const w=buildingWatch();w.begin(rig.target);return {rig,w};
}
test('a missed, healed or previous encounter does not alert a new inspection; repeat hits hold the same framing',()=>{
 for(const [width,height] of [[854,480],[1366,768]])for(let i=0;i<5;i++){
  const {rig,w}=watchAt(width,height);
  if(i===4)rig.setAnglePreset('north');else for(let q=0;q<i;q++)rig.turnDimetric();
  const held=[...rig.target,rig.yaw,rig.pitch,rig.height];
  assert.equal(w.update(rig,west,true),false);
  assert.equal(w.update(rig,west,true,true),true);
  assert.equal(w.update(rig,west,true,false),true);
  assert.equal(w.update(rig,west,true,true),true);
  assert.deepEqual([...rig.target,rig.yaw,rig.pitch,rig.height],held);
  w.begin(rig.target);assert.equal(w.update(rig,west,true),false);
  assert.equal(w.update(rig,building,true,true),false);
  assert.equal(w.update(rig,west,true),false);
 }
});
test('a new pan, tactical target, follow, interior or incapacitation ends the watch before subsequent damage',()=>{
 for(const action of ['pan','map','follow','inside']){
  const {rig,w}=watchAt(854,480);assert.equal(w.update(rig,west,true,true),true);
  if(action==='map')rig.target=[...rig.target];
  if(action==='pan')rig.pan(2,1);
  if(action==='follow')rig.follow=true;
  assert.equal(w.update(rig,west,action!=='inside',true),false,action);
  assert.equal(w.update(rig,west,true,true),false);
 }
});
test('only actual campus contact produces the signal; pre-existing bleeding and satiety loss do not',()=>{
 const pz=createInitialPzState([]),state={player:{x:61,z:375,health:86},pz,bag:[]};
 const core={hp:86,maxHp:100,energy:90,maxEnergy:100},rpg={game:{state:core,getCombatStats:()=>({damageReduction:.15})}};
 const foe=pz.zombies[0];for(const z of pz.zombies){z.x=10000;z.z=10000;}
 pz.parts.leftArm.wound='scratch';pz.parts.leftArm.bandaged=false;assert.equal(tickPzCampus(state,rpg,.12,false,()=>true),false);
 assert.ok(core.hp<86);foe.x=61;foe.z=375;foe.attackCooldown=0;
 const hp=core.hp;assert.equal(tickPzCampus(state,rpg,.12,false,()=>true),true);
 assert.ok(hp-core.hp>=pz.lastHitAmount);assert.ok(pz.lastHitAmount>0);
 assert.equal(tickPzCampus(state,rpg,.12,false,()=>true),false);
});
test('return is one unmodified U outside text entry, composition and other windows',()=>{
 assert.ok(returnKey({code:'KeyU'}));
 for(const attr of ['repeat','altKey','ctrlKey','metaKey','shiftKey','isComposing'])
  assert.ok(!returnKey({code:'KeyU',[attr]:true}),attr);
 assert.ok(!returnKey({code:'KeyU',keyCode:229}));
 assert.ok(!returnKey({code:'KeyU',target:{isContentEditable:true}}));
 assert.ok(!returnKey({code:'KeyU',target:{closest:()=>({})}}));
 assert.ok(!returnKey({code:'KeyB'}));
});
