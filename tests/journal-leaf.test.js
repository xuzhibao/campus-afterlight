import test from 'node:test';
import assert from 'node:assert/strict';
import {journalDesk,journalPlacement,journalKey} from '../src/ember/journal-leaf.js';
import {folioWatch} from '../src/ember/folio-pulse.js';

test('J leaves the west-shift wound tag and HP exposed and keeps the original desk at full height',()=>{
 const preferred=Object.freeze({...journalDesk});
 const pocket=journalPlacement(preferred,720,405,{right:280,top:171});
 assert.deepEqual(pocket,{x:288,y:62,w:424,beside:true});
 assert.equal(pocket.y+preferred.h,397);
 const wide=journalPlacement(preferred,1920,1080,{right:422,top:800});
 assert.deepEqual(wide,{x:100,y:200,w:430,beside:false});
 assert.deepEqual(preferred,journalDesk);
});

test('J stays in view after restoring, resizing and dragging past either corner, including a folded header',()=>{
 for(const [width,height,rail] of [[640,360,280],[720,405,280],[854,480,280],[1024,576,422],[1366,768,422],[1920,1080,422]]){
  for(const h of [36,175,335,height-16])for(const w of [300,430,1900]){
   for(const x of [-80,100,360,1840])for(const y of [-80,200,940]){
    const rig={right:rail,top:height-296};
    const page=journalPlacement({x,y,w,h},width,height,rig);
    assert.ok(page.x>=8&&page.w>=300&&page.x+page.w<=width-8);
    assert.ok(page.y>=8&&page.y+h<=height-8);
    assert.ok(page.x>=rig.right+8||page.y+h<=rig.top-8);
   }
  }
 }
});

test('J keeps current HP and pressure separate from recorded injuries, including a simultaneous wound and pursuit',()=>{
 const book=folioWatch({journal:true});
 const pz={parts:{leftArm:{wound:'none'}},zombies:[],lastDamageAt:99};
 const read=(extra={})=>book.read({pz,hp:79.01,...extra});
 assert.deepEqual(read(),{signal:'watch',text:'HP80 · 仍会遇袭'});
 pz.zombies.push({state:'chase',hp:3},{state:'alert',hp:0},{state:'idle',hp:3});
 assert.deepEqual(read(),{signal:'approach',text:'HP80 · 逼近 1 只'});
 pz.parts.leftArm.wound='scratch';
 const hit=read({contact:true,hp:70});
 assert.equal(hit.signal,'hit');assert.equal(hit.action,'回身');
 assert.equal(hit.text,'受击 HP70 · 左臂流血 · 缺药 · 逼近 1 只');
 const bleed=read({dt:4.2,hp:68,dressing:{type:'bandage',qty:1}});
 assert.equal(bleed.text,'左臂流血 · HP68 · 逼近 1 只');
 assert.equal(bleed.wrap.part,'leftArm');assert.equal(bleed.action,'伤情 C');
 pz.parts.leftArm.bandaged=true;pz.zombies=[];
 assert.equal(read({hp:88}).text,'HP88 · 仍会遇袭');
 book.close();assert.equal(read().signal,'watch');
});

test('J cycles keyboard focus through visible keys and the leaf while leaving movement and other windows alone',()=>{
 let focus,blocked=0;
 const stop=(visible=true)=>({getClientRects:()=>visible?[{}]:[],focus(){focus=this;},closest:()=>null});
 const fold=stop(),close=stop(),leaf=stop(),hidden=stop(false);
 const children=[hidden,fold,close,leaf];
 const book={querySelectorAll:()=>children,contains:e=>children.includes(e)};
 const send=(target,code,shiftKey)=>journalKey({target,code,shiftKey,preventDefault(){blocked++;}},book);
 assert.equal(send(leaf,'Tab'),true);assert.equal(focus,fold);
 assert.equal(send(fold,'Tab',true),true);assert.equal(focus,leaf);
 assert.equal(send(leaf,'Space'),true);
 assert.equal(send(leaf,'KeyW'),false);
 assert.equal(send(stop(),'Tab'),false);
 assert.equal(blocked,2);
});
