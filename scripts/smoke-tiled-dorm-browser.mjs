import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const root=new URL(process.argv[2]??'http://127.0.0.1:4173/');
assert.ok(['127.0.0.1','localhost','[::1]'].includes(root.hostname));
const dir=resolve(process.argv[3]??'output/r277-dorm-browser');
await mkdir(dir,{recursive:true});
const pw=await import(process.env.PLAYWRIGHT_MODULE?pathToFileURL(resolve(process.env.PLAYWRIGHT_MODULE)).href:'playwright');
const browser=await (pw.chromium??pw.default.chromium).launch({headless:true,executablePath:process.env.CHROMIUM_PATH,args:process.env.EMBER_SWIFTSHADER?
 ['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']:[]});
const key='ember-campus-r277-v1',legacy='ember-campus-project-v1',entry=new URL('?debug=1&autostart=1',root);
const world=(x,z)=>[-253.25+x*.2,-263.2+z*.2],start=world(336,2896),apron=world(1384,3520),dining=world(528,3664);
const earned={site:'dorm-08-study',state:'searched'},settings={viewport:{width:1160,height:690},locale:'zh-CN'};
const errors=[],chunks=[],result={scope:'Actual ordinary title walk start and isolated prior-save fixtures for native approach, room movement, E, save/reentry and existing canteen regression.'};
const shot=(p,id)=>p.screenshot({path:resolve(dir,id+'.png'),timeout:90000});
const disk=p=>p.evaluate(({key,legacy})=>{
 const s=JSON.parse(localStorage.getItem(key));
 const bag={};
 for(const i of s.bag)bag[i.type]=(bag[i.type]??0)+i.qty;
 return {player:[s.player.x,s.player.z],rpg:s.rpg?.worldPlayer?Object.values(s.rpg.worldPlayer).slice(0,2):null,bag,rpgBag:s.rpg?.inventory,
  meters:s.player.meters,old:localStorage.getItem(legacy),study:s.dormStudy??null,
  aid:s.aidCache??null,grid:s.gridService??null,note:s.fieldNote??null};
},{key,legacy});
async function visit(ctx,url){
 const p=await ctx.newPage();
 p.on('pageerror',e=>errors.push(e.message));
 p.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
 p.on('response',e=>{const path=new URL(e.url()).pathname;if(/\/assets\/main-[^/]+\.js$/.test(path))chunks.push(path);});
 await load(p,url);return p;
}
async function load(p,url){
 await p.goto(url.href,{waitUntil:'domcontentloaded',timeout:90000});
 await p.waitForFunction(()=>!!document.querySelector('#loading.hidden'),null,{timeout:160000});
}
async function button(p,selector){
 const l=p.locator(selector);await l.waitFor({state:'visible',timeout:25000});
 await l.scrollIntoViewIfNeeded();
 const b=await l.boundingBox();assert.ok(b);
 const hit=await l.evaluate(e=>{const r=e.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return hit===e||e.contains(hit);});
 assert.ok(hit,'Native button '+selector);
 await p.mouse.click(b.x+b.width/2,b.y+b.height/2);
}
async function setup(base,at){
 const ctx=await browser.newContext(settings);
 await ctx.addInitScript(({key,legacy,base,at})=>{
  if(sessionStorage.getItem('fixture'))return;
  sessionStorage.setItem('fixture','yes');
  localStorage.setItem(legacy,'legacy-original-unmodified');
  localStorage.setItem(key,JSON.stringify({...base,player:{...base.player,x:at[0],z:at[1]},
   options:{...base.options,resScale:.5,shadows:false},rpg:{...base.rpg,worldPlayer:{x:at[0],z:at[1]}}}));
 },{base,key,legacy,at});
 return ctx;
}
const near=(p,name)=>p.locator('#edge-prompt:not(.hidden)[data-dorm-phase='+name+']').waitFor({state:'visible'});
const state=p=>p.evaluate(()=>({
 outer:[EMBER.state.player.x,EMBER.state.player.z],meters:EMBER.state.player.meters,
 inside:EMBER.ui.indoor?.buildingId??null,floor:EMBER.ui.indoor?.floor,angle:EMBER.rig.yaw,
 returnPoint:EMBER.ui.outdoorReturnPos,props:(EMBER.ui.indoor?.props??[]).map(i=>i.id),name:document.querySelector('#location').innerText,
}));
const eps=(a,b,e=.18)=>Math.hypot(a[0]-b[0],a[1]-b[1])<e;
async function walkBesideCloset(p){
 await button(p,'[data-angle="north"]');await p.locator('#world').focus();
 await p.keyboard.down('a');
 try{await p.waitForFunction(()=>{const G=EMBER,pr=G.ui.indoor.props.find(x=>x.id==='study-wardrobe');
  return Math.hypot(G.state.player.x-pr.x,G.state.player.z-pr.z)<2.40;},null,{timeout:35000});}
 finally{await p.keyboard.up('a');}
}
async function lookUpInCompactLandscape(p){
 // Register the test camera to the door; this checks the chrome hit region
 // independently of individual screen-space orbit deltas and the QA toolbar.
 await p.setViewportSize({width:854,height:480});
 await p.evaluate(()=>{
  const {state,rig}=EMBER;
  Object.assign(rig,{target:[state.player.x,4,state.player.z],follow:false,yaw:Math.PI/4,pitch:Math.PI/9,height:38});
  rig.update();EMBER.refresh();
 });
 const key='#dorm-look-up';
 await p.locator(key).waitFor({state:'visible',timeout:20000});
 const pose=()=>p.evaluate(()=>({pos:[EMBER.state.player.x,EMBER.state.player.z],yaw:EMBER.rig.yaw,height:EMBER.rig.height,pitch:EMBER.rig.pitch}));
 const before=await pose();
 const targets=await p.locator(key).evaluate(btn=>{
  const r=btn.getBoundingClientRect();
  return [[.5,.5],[.2,.25],[.8,.25],[.2,.75],[.8,.75]].map(([x,y])=>{
   const t=document.elementFromPoint(r.left+x*r.width,r.top+y*r.height);
   return t===btn||btn.contains(t);
  });
 });
 assert.deepEqual(targets,[true,true,true,true,true]);
 await button(p,key);await p.locator(key).waitFor({state:'detached',timeout:15000});
 const after=await pose();assert.deepEqual(after.pos,before.pos);
 assert.equal(after.yaw,before.yaw);assert.equal(after.height,before.height);assert.ok(after.pitch>before.pitch);
 await p.setViewportSize(settings.viewport);
 return {width:854,height:480,hit:targets,before,after};
}
let ctx;
try{
 ctx=await browser.newContext(settings);let p=await visit(ctx,root);
 await button(p,'#btn-newgame');const base=await p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
 assert.ok(eps((await disk(p)).player,start));assert.equal(await p.evaluate(()=>typeof window.EMBER),'undefined');
 await p.locator('#world').focus();await p.keyboard.press('b');
 await p.locator('[data-enter-b="dorm-08"]').waitFor({state:'visible'});
 assert.match(await p.locator('[data-enter-b="dorm-08"]').innerText(),/前往门口/);
 await button(p,'[data-enter-b="dorm-08"]');
 await p.waitForFunction(()=>document.querySelector('#qname').textContent.includes('08')&&document.querySelector('#qname').textContent.includes('门口'));
 await p.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).player.meters>4,key,{timeout:85000});
 assert.match(await p.locator('#location').innerText(),/R277/);
 result.ordinary={afterWalk:await disk(p),queue:await p.locator('#qname').innerText()};
 assert.ok(!eps(result.ordinary.afterWalk.player,start,3));await ctx.close();ctx=null;
 console.log('ordinary route started');

 ctx=await setup(base,apron);p=await visit(ctx,entry);
 await p.waitForFunction(()=>window.EMBER?.ready===true,null,{timeout:160000});
 await p.locator('#world').focus();await p.keyboard.press('e');assert.equal((await state(p)).inside,null);
 assert.equal((await disk(p)).study,null);
 await button(p,'[data-angle="north"]');await p.locator('#world').focus();await p.keyboard.down('w');
 try{await p.waitForFunction(()=>EMBER.state.player.z<437.05,null,{timeout:25000});}finally{await p.keyboard.up('w');}
 await near(p,'enter');const threshold=await state(p);
 result.compactSouthArcade=await lookUpInCompactLandscape(p);
 await button(p,'[data-angle="dimetric"]');await near(p,'enter');await p.locator('#world').focus();
 await shot(p,'01-dorm-08-south-door');await p.keyboard.press('e');
 await p.locator('#dorm-study-card[data-phase=available]').waitFor({state:'visible'});
 const inside=await state(p);assert.equal(inside.inside,'dorm-08');assert.equal(inside.floor,1);
 assert.ok(eps(inside.returnPoint?Object.values(inside.returnPoint):[],threshold.outer));
 assert.deepEqual(inside.props.sort(),['indoor-exit','study-wardrobe']);
 await p.keyboard.press('b');assert.equal(await p.locator('[data-win="buildings"] [data-enter-b]').count(),0);
 const cross=await p.evaluate(()=>EMBER.enterBuildingInterior('dining-01'));assert.equal(cross.ok,false);
 await p.keyboard.press('Escape');await p.locator('#world').focus();
 await walkBesideCloset(p);await near(p,'search');
 await shot(p,'02-dorm-study-search');const before=await disk(p);
 await p.keyboard.press('e');await p.locator('#dorm-study-card[data-phase=searched]').waitFor({state:'visible'});
 const after=await disk(p);assert.deepEqual(after.study,earned);
 assert.equal(after.bag.book,(before.bag.book??0)+1);assert.equal(after.bag.bandage,(before.bag.bandage??0)+2);
 assert.ok(eps(after.player,threshold.outer));assert.ok(eps(after.rpg,threshold.outer));
 assert.equal(after.old,'legacy-original-unmodified');assert.equal(after.aid,null);assert.equal(after.grid,null);
 await p.keyboard.press('e');assert.deepEqual((await disk(p)).bag,after.bag);
 await p.locator('#world').focus();await p.keyboard.press('m');
 await p.locator('#map-exit-btn[data-dorm-walk]').waitFor({state:'visible'});
 assert.equal(await p.evaluate(()=>document.activeElement.id),'map-exit-btn');
 await shot(p,'02b-dorm-floorplan');const departure=await state(p);
 await p.keyboard.press('Space');await near(p,'exit');
 await p.waitForFunction(()=>EMBER.ui.path.length===0,null,{timeout:35000});
 const arrived=await state(p);assert.equal(arrived.inside,'dorm-08');assert.ok(arrived.meters>departure.meters+1);
 await p.keyboard.press('e');
 await p.waitForFunction(()=>!EMBER.ui.indoor);
 const outside=await state(p);assert.ok(eps(outside.outer,threshold.outer));assert.match(outside.name,/宿舍.?08|08.?宿舍/);
 await shot(p,'03-return-same-approach');
 await load(p,entry);await p.waitForFunction(()=>window.EMBER?.ready===true,null,{timeout:160000});await near(p,'enter');
 assert.deepEqual((await disk(p)).study,earned);assert.ok(eps((await state(p)).outer,threshold.outer));
 await p.locator('#world').focus();await p.keyboard.press('e');
 await p.locator('#dorm-study-card[data-phase=searched]').waitFor({state:'visible'});
 await walkBesideCloset(p);await p.keyboard.press('e');assert.deepEqual((await disk(p)).bag,after.bag);
 result.dorm={threshold,inside,before,after,outside,reopened:await disk(p)};await ctx.close();ctx=null;
 console.log('dorm enters/searches/exits/reloads');

 ctx=await setup(base,dining);p=await visit(ctx,entry);await p.waitForFunction(()=>window.EMBER?.ready===true,null,{timeout:160000});
 await p.locator('#world').focus();await p.keyboard.press('e');
 await p.waitForFunction(()=>EMBER.ui.indoor?.buildingId==='dining-01');
 await p.keyboard.press('b');assert.equal(await p.locator('[data-win="buildings"] [data-enter-b="dorm-08"]').count(),0);
 assert.equal((await p.evaluate(()=>EMBER.enterBuildingInterior('dorm-08'))).ok,false);
 await p.keyboard.press('Escape');await p.locator('#world').focus();
 await p.keyboard.press('m');await p.locator('#map-exit-btn').waitFor({state:'visible'});
 assert.equal(await p.locator('#map-exit-btn').getAttribute('data-dorm-walk'),null);
 await button(p,'#map-exit-btn');await p.waitForFunction(()=>!EMBER.ui.indoor);
 const food=await state(p);assert.ok(eps(food.outer,dining));assert.match(food.name,/食堂/);
 result.canteen=food;assert.deepEqual(errors,[]);const used=[...new Set(chunks)];assert.equal(used.length,1);result.entry=used[0];
 await writeFile(resolve(dir,'dorm-browser-smoke.json'),JSON.stringify(result,null,2)+'\n');console.log(used[0]);
}finally{await ctx?.close();await browser.close();}
