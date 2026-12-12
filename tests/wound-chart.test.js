import {test} from 'node:test';
import assert from 'node:assert/strict';
import {
 createInitialPzState, computeMoodles, bandagePart, disinfectOrSplintPart
} from '../src/ember/pz-survival.js';
import {triage, chartMarkup, chartDock} from '../src/ember/wound-chart.js';

const fresh = ()=>({pz:createInitialPzState([]),player:{food:68,water:75}});
const blood = state=>computeMoodles(state).find(m=>m.id==='bleeding');
const card = (state,opts={})=>chartMarkup({
 name:'守夜人', ...state, core:{energy:80,maxEnergy:100},
 health:{hp:86,maxHp:100},supply:{type:'medkit'},...opts
});

test('the first watch starts with one dressed scratch, not an open wound at 86 HP',()=>{
 const state = fresh();
 assert.equal(blood(state),undefined);
 const {report,urgent,rows} = triage(state.pz.parts);
 assert.equal(report,'左臂已包扎 · 无出血');
 assert.equal(urgent,false);assert.equal(rows.length,6);
 assert.ok(rows.every(row=>!row.needsWrap && !row.canClean && !row.canSplint));
 const sheet=card(state);
 assert.match(sheet,/86 \/ 100/);assert.match(sheet,/\[5\] 急救包 · 恢复生命/);
 assert.doesNotMatch(sheet,/流血中|data-state="open"/);
 assert.doesNotMatch(sheet,/data-bandage-part|data-disinfect-part|data-splint-part/);
});

test('C first site, injury list and field report agree before and after treatment',()=>{
 const state=fresh(),parts=state.pz.parts;
 Object.assign(parts.rightLeg,{wound:'laceration',hp:62});
 Object.assign(parts.torso,{wound:'scratch',hp:72});
 const sites=()=>triage(parts).rows.filter(r=>r.bleeding).map(r=>r.id);
 assert.deepEqual(sites(),blood(state).sites.map(s=>s.id));
 assert.equal(triage(parts).report,'躯干、右腿流血中 · 先包扎');
 const urgent=card(state,{dressing:{type:'bandage'}});
 assert.match(urgent,/包扎用量 · 绷带 ×1/);
 assert.match(urgent,/data-bandage-part="torso"/);
 assert.doesNotMatch(urgent,/id="treat"/);
 let stock=2;
 const use=()=>{stock--;return {ok:true};};
 assert.equal(bandagePart(state,sites()[0],use).ok,true);
 assert.deepEqual(sites(),['rightLeg']);assert.equal(stock,1);
 assert.equal(bandagePart(state,'torso',use).ok,false);assert.equal(stock,1);
 assert.equal(bandagePart(state,'rightLeg',use).ok,true);
 assert.equal(stock,0);assert.equal(blood(state),undefined);
 assert.equal(triage(parts).report,'躯干、左臂、右腿已包扎 · 无出血');
});

test('a dirty dressing needs changing; a splint alone still leaves a bleeding site',()=>{
 const state=fresh(),parts=state.pz.parts;
 Object.assign(parts.leftArm,{dirtyBandage:true});
 const dirty=triage(parts);
 assert.equal(dirty.report,'左臂绷带已脏 · 请换药');assert.equal(dirty.urgent,false);
 assert.ok(dirty.rows.find(r=>r.id==='leftArm').needsWrap);
 Object.assign(parts.rightArm,{wound:'fracture',hp:47});
 assert.ok(triage(parts).rows.find(r=>r.id==='rightArm').canSplint);
 assert.equal(disinfectOrSplintPart(state,'rightArm','splint',()=>({ok:true})).ok,true);
 assert.equal(blood(state).sites[0].id,'rightArm');
 assert.match(card(state),/arm right wounded/);
 assert.equal(triage(parts).report,'右臂流血中 · 先包扎');
});

test('recovery hint follows carried supplies, inventory locks and the active health pool',()=>{
 const state=fresh();
 assert.match(card(state,{supply:{type:'bandage'}}),/\[4\] 绷带 · 恢复生命/);
 assert.match(card(state,{supply:null}),/id="treat" disabled>随身药品已用完/);
 assert.match(card(state,{locked:true}),/id="treat" disabled/);
 assert.match(card(state,{health:{hp:90,maxHp:90}}),/id="treat" disabled/);
 const run=card(state,{dungeon:true,health:{hp:23,maxHp:65}});
 assert.match(run,/23 \/ 65/);assert.match(run,/\[H\] 现场急救/);assert.doesNotMatch(run,/id="treat"/);
});

test('care slips share the 854 gap, leave room for both keys and swap sides on drag',()=>{
 assert.deepEqual(chartDock(418,428,854,280),{left:286,width:124});
 for(const screen of [632,720,800,854,1000,1001,1152,1280,1366,1920]){
  const chest=screen<=1000?280:422;
  for(const page of [352,Math.min(428,screen-280),screen-280]){
   for(let x=0;x<=screen-page;x+=4){
    const {left,width}=chartDock(x,page,screen,chest);
    assert.ok(width>=124 && width<=296);
    assert.ok(left>=8 && left+width<=screen-8);
    assert.ok(left+width<=x-8 || left>=x+page+8);
    if(x-chest>=140 || screen-x-page>=140)assert.ok(left>=chest+8);
   }
  }
 }
});
