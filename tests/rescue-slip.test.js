import {test} from 'node:test';
import assert from 'node:assert/strict';
import {resolveCampusKnockout} from '../src/ember/campus-recovery.js';
import {BODY_PARTS,createInitialPzState,computeMoodles} from '../src/ember/pz-survival.js';
import {rescueSlip} from '../src/ember/wound-chart.js';

const camp={x:10,z:30,name:'西侧指挥所'};
function incident(ids=[],trauma=0,reverse=false){
 const pz=createInitialPzState([]);
 pz.knockoutPending={attacker:'失血过多'};pz.permanentTrauma=trauma;
 for(const id of ids)Object.assign(pz.parts[id],{hp:27,wound:'scratch',bandaged:false});
 if(reverse)pz.parts=Object.fromEntries(Object.entries(pz.parts).reverse());
 const state={pz,bag:[{type:'medkit',qty:2}],player:{x:6,z:4,health:0}};
 const core={hp:0,maxHp:trauma===2?81:trauma?90:100};
 const result=resolveCampusKnockout(state,core,{camp,now:20});
 return {result,state,core};
}

test('aid with no open site never claims the starting left arm; a single site is named and closed',()=>{
 for(const ids of [[],['rightArm']]){
  const {result,state,core}=incident(ids);
  const {markup,next}=rescueSlip(state.pz,result.treatedPart,core,state.bag[0]);
  assert.equal(result.treatedPart,ids[0]??null);assert.equal(next,undefined);
  assert.match(markup,ids.length?/救援队已包扎右臂/:/送抵时无需包扎/);
  assert.match(markup,/目前无出血/);assert.doesNotMatch(markup,/左臂|继续失血|请尽快包扎/);
  assert.equal(state.pz.parts.leftArm.bandaged,true);
 }
});

test('the real four-site collapse leaves three open, costs one kit and never pays twice on load',()=>{
 const {result,state,core}=incident(['head','torso','leftLeg','rightLeg']);
 const before=structuredClone({state,core});
 const {markup,next}=rescueSlip(state.pz,result.treatedPart,core,state.bag[0]);
 assert.match(markup,/生命 31\/90/);assert.match(markup,/永久创伤 1\/3/);
 assert.match(markup,/救援队已包扎头部/);assert.match(markup,/仍有 3 处流血：躯干、左腿、右腿/);
 assert.equal(next.id,'torso');assert.equal(state.bag[0].qty,1);
 assert.deepEqual({state,core},before);
 const restored=JSON.parse(JSON.stringify(before));
 assert.equal(resolveCampusKnockout(restored.state,restored.core,{camp,now:40}),null);
 assert.deepEqual(restored,before);assert.equal('treatedPart' in restored.state.pz,false);
});

test('all 64 open-site sets in either save order: aid follows the save, C follows the current chart and HUD',()=>{
 for(const reverse of [false,true])for(let mask=0;mask<64;mask++){
  const affected=BODY_PARTS.filter((_,i)=>mask&(1<<i));
  const {result,state,core}=incident(affected.map(b=>b.id),1,reverse);
  const expected=affected.at(reverse?-1:0);
  assert.equal(result.treatedPart,expected?.id??null);
  const {markup,next}=rescueSlip(state.pz,result.treatedPart,core,null);
  assert.match(markup,/生命 30\/81/);assert.match(markup,/永久创伤 2\/3/);
  if(expected)assert.ok(markup.includes('救援队已包扎'+expected.short));
  const remaining=affected.filter(b=>b!==expected);
  const hud=computeMoodles(state).find(x=>x.id==='bleeding');
  assert.equal(next?.id,remaining[0]?.id);assert.equal(next?.id,hud?.sites[0].id);
  assert.equal(hud?.sites.length??0,remaining.length);
  if(remaining.length){
   assert.ok(markup.includes('仍有 '+remaining.length+' 处流血：'+remaining.map(b=>b.short).join('、')));
   assert.match(markup,/需找绷带或急救包/);
  }else assert.match(markup,/目前无出血/);
 }
});

test('the third collapse is a closed record: no aid, no item loss, no site handed off',()=>{
 const {result,state,core}=incident(['head','leftLeg'],2);
 assert.deepEqual(result,{terminal:true,attacker:'失血过多'});
 assert.equal(state.bag[0].qty,2);assert.equal(state.pz.parts.head.bandaged,false);
 assert.deepEqual([core.hp,core.maxHp,state.pz.permanentTrauma],[0,81,3]);
});
