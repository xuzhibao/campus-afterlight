import test from 'node:test';
import assert from 'node:assert/strict';
import {folioWatch} from '../src/ember/folio-pulse.js';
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
 const wound=step();assert.equal(wound.signal,'bleed');assert.equal(wound.text,'右臂流血 · HP86');
 assert.equal(wound.action,'伤情 C');assert.ok(core.hp<86);
 pz.parts.rightArm.bandaged=true;
 assert.equal(step().signal,'watch');
 Object.assign(pz.zombies[0],{x:61,z:375,attackCooldown:0});
 const hit=step();assert.equal(hit.signal,'hit');assert.ok(core.hp<85);
 assert.ok(hit.text.startsWith('受击 HP'+Math.ceil(core.hp)));
 assert.equal(hit.action,'回身');
});
