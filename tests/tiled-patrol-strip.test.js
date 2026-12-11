import {test} from 'node:test';
import assert from 'node:assert/strict';
import {patrolAction,patrolStrip} from '../src/ember/tiled-patrol-strip.js';
test('walking marker has a map key and no idle use key',()=>{
 const s=patrolStrip('宿舍东步道 · 04区号');
 assert.match(s,/04区号/);assert.match(s,/<kbd>M<\/kbd> 战术图/);assert.doesNotMatch(s,/<kbd>E<\/kbd>|R277|tabindex|button/);
});
test('field hints follow the reachable order and vanish once it is signed, spent or blocked',()=>{
 const near={near:true,phase:'near'},away={near:false,phase:'ready'};
 assert.equal(patrolAction(near,away,away,null),'接通馈线');
 assert.equal(patrolAction(away,near,away,null),'抄巡检条');
 assert.equal(patrolAction(away,away,near,null),'领急救包');
 assert.equal(patrolAction({near:true,phase:'restored'},near,near,{}),'');
 assert.equal(patrolAction(away,{near:true,phase:'recorded'},near,{}),'');
 for(const phase of ['full','issued'])assert.equal(patrolAction(away,away,{near:true,phase},{}),'');
 assert.equal(patrolAction(away,away,away,{}),'推门');
 assert.equal(patrolAction(away,away,away,null),'');
 assert.match(patrolStrip('西侧指挥所','抄巡检条'),/<kbd>E<\/kbd> 抄巡检条/);
});
