import test from 'node:test';
import assert from 'node:assert/strict';
import {folioWatch,receiptWatchCue,firstBleedingSite} from '../src/ember/folio-pulse.js';
import {createInitialPzState, tickPzCampus} from '../src/ember/pz-survival.js';

const fresh=()=>({hp:86,pz:{clockMinutes:1002.2,parts:{leftArm:{wound:'scratch',bandaged:true}}}});
test('watch shows a real clock, not a saved hit, unseen enemies or generic HP loss',()=>{
 const book=folioWatch(), next=fresh();
 const view=book.read(next);
 assert.equal(view.text,'16:42 · 仍会遇袭');
 next.pz.zombies=[{name:'未侦察',x:200,z:300}];
 next.pz.lastDamageAt=999;next.pz.lastHitAmount=4;
 assert.deepEqual(book.read({...next,hp:70}),view);
 next.pz.clockMinutes+=1;
 assert.equal(book.read(next).text,'16:43 · 仍会遇袭');
});
test('contacts renew on the active reader only, freeze under receipts, clear on closure and KO',()=>{
 const book=folioWatch(),map=folioWatch(),next=fresh();
 assert.equal(book.read({...next,hp:79,contact:true}).text,'受击 HP79');
 assert.equal(map.read(next).signal,'watch');
 assert.equal(book.read({...next,dt:3}).signal,'hit');
 assert.equal(book.read({...next,dt:10,paused:true}).signal,'held');
 assert.equal(book.read({...next,dt:.8}).signal,'hit');
 assert.equal(book.read({...next,dt:.4}).signal,'watch');
 assert.equal(book.read({...next,remote:true}).action,'回身 U');
 book.read({...next,contact:true});book.close();
 assert.equal(book.read(next).signal,'watch');
 book.read({...next,contact:true});
 assert.equal(book.read({...next,hp:0}),null);
 assert.equal(book.read(next).signal,'watch');
});
test('open injury and real contact remain distinct on the live physiology tick',()=>{
 const pz=createInitialPzState([]),state={player:{x:61,z:375,health:86},pz,bag:[]};
 const core={hp:86,maxHp:100,energy:90,maxEnergy:100},rpg={game:{state:core,getCombatStats:()=>({damageReduction:.15})}};
 const watch=folioWatch();
 const step=()=>{const contact=tickPzCampus(state,rpg,.12,false,()=>true);return watch.read({pz,hp:core.hp,contact,dt:.12});};
 for(const z of pz.zombies){z.x=10000;z.z=10000;}
 pz.parts.rightArm.wound='scratch';pz.parts.rightArm.bandaged=false;
 const wound=step();assert.equal(wound.signal,'bleed');assert.equal(wound.text,'右臂流血 · HP86 · 缺药');
 assert.equal(wound.action,'伤情 C');assert.ok(core.hp<86);
 pz.parts.rightArm.bandaged=true;
 assert.equal(step().signal,'watch');
 Object.assign(pz.zombies[0],{x:61,z:375,attackCooldown:0});
 const hit=step();assert.equal(hit.signal,'hit');assert.ok(core.hp<85);
 assert.ok(hit.text.startsWith('受击 HP'+Math.ceil(core.hp)));
 assert.equal(hit.action,'回身');
});
test('a direct wrap uses the C order, one site at a time, without replacing the return key',()=>{
 const pz=createInitialPzState([]),watch=folioWatch();
 const input={pz,hp:72,dressing:{type:'bandage',qty:2}};
 assert.equal(watch.read(input).wrap,undefined);
 Object.assign(pz.parts.rightLeg,{wound:'scratch',bandaged:false});
 Object.assign(pz.parts.torso,{wound:'laceration',bandaged:false});
 const hit=watch.read({...input,contact:true,remote:true});
 assert.equal(hit.action,'回身 U');assert.ok(hit.text.includes('2处流血'));
 assert.deepEqual(hit.wrap,{part:'torso',site:'躯干',item:'绷带'});
 assert.equal(pz.parts.torso.bandaged,false);assert.equal(input.dressing.qty,2);
 pz.parts.torso.bandaged=true;
 const second=watch.read({...input,dt:5,dressing:{type:'medkit',qty:1}});
 assert.equal(second.action,'伤情 C');
 assert.deepEqual(second.wrap,{part:'rightLeg',site:'右腿',item:'急救包'});
});
test('empty, locked or busy hands cannot start another treatment',()=>{
 const pz=createInitialPzState([]),watch=folioWatch();
 Object.assign(pz.parts.rightArm,{wound:'scratch',bandaged:false});
 const input={pz,hp:81,dressing:{type:'bandage',qty:1}};
 for(const extra of [{dressing:null},{dressing:{type:'medkit',qty:0}},{locked:true},{wrapping:true},{paused:true}]){
  const view=watch.read({...input,...extra});
  assert.ok(!view.wrap);
  if('dressing' in extra)assert.match(view.text,/缺药/);
 }
 pz.parts.rightArm.bandaged=true;pz.parts.rightArm.dirtyBandage=true;
 assert.equal(watch.read(input).signal,'watch');
});
test('a reopened receipt reports the live survivor, only suggesting available recovery',()=>{
 const state={pz:createInitialPzState([]),bag:[{type:'medkit',qty:1},{type:'bandage',qty:2}]};
 const core={hp:61,maxHp:100,cooldowns:{heal:0}};
 const cue=()=>receiptWatchCue(state,core,false);
 assert.match(cue(),/HP 61\/100 · \[5\] 急救包恢复生命/);
 assert.doesNotMatch(receiptWatchCue(state,core,true),/\[5\]/);
 core.cooldowns.heal=2;assert.doesNotMatch(cue(),/\[5\]/);core.cooldowns.heal=0;
 state.bag[0].qty=0;assert.match(cue(),/\[4\]/);
 Object.assign(state.pz.parts.rightLeg,{wound:'scratch',bandaged:false});
 assert.match(cue(),/右腿流血 · 先撤到安全处，按 \[C\] 包扎/);
 assert.doesNotMatch(cue(),/\[[45]\]/);
 state.bag=[];assert.match(cue(),/寻找绷带/);
 state.pz.parts.rightLeg.bandaged=true;core.hp=100;
 assert.equal(cue(),'合上回执，时间继续 · HP 100/100');
});

test('C reads the current wound at the folio tick, before the chest refresh and after dressing',()=>{
 const pz=createInitialPzState([]),watch=folioWatch();
 const view=()=>watch.read({pz,hp:65,contact:true,dressing:{type:'bandage',qty:2}});
 assert.equal(firstBleedingSite(pz),undefined);
 Object.assign(pz.parts.rightLeg,{wound:'scratch',bandaged:false});
 assert.equal(firstBleedingSite(pz),'rightLeg');
 Object.assign(pz.parts.torso,{wound:'scratch',bandaged:false});
 assert.equal(firstBleedingSite(pz),view().wrap.part);
 assert.equal(firstBleedingSite(pz),'torso');
 pz.parts.torso.bandaged=true;
 assert.equal(firstBleedingSite(pz),'rightLeg');
 pz.parts.rightLeg.bandaged=true;
 assert.equal(firstBleedingSite(pz),undefined);
 assert.equal(view().wrap,null);
});
