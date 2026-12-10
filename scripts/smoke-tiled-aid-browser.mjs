import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const root=new URL(process.argv[2]??'http://127.0.0.1:4173/');
assert.ok(['127.0.0.1','localhost','[::1]'].includes(root.hostname),'Use a local production build');
const dir=resolve(process.argv[3]??'output/r277-aid-browser');
await mkdir(dir,{recursive:true});
const library=await import(process.env.PLAYWRIGHT_MODULE?pathToFileURL(resolve(process.env.PLAYWRIGHT_MODULE)).href:'playwright');
const browser=await (library.chromium??library.default.chromium).launch({executablePath:process.env.CHROMIUM_PATH,headless:true,args:process.env.EMBER_SWIFTSHADER?
 ['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']:[]});
const key='ember-campus-r277-v1',legacy='ember-campus-project-v1';
const point=(x,z)=>[-253.25+x*.2,-263.2+z*.2],near=point(438,2704),east=point(2032,916);
const phase=p=>p.locator('#aid-stop').getAttribute('data-phase');
const errors=[],network=[];
const report={scope:'Production Chromium with isolated browser contexts. Ordinary title starts a real walk from the western command; designer fixtures set only a local save for full-pack and use regressions.'};

async function open(ctx,url=root){
 const p=await ctx.newPage();
 p.on('pageerror',e=>errors.push(e.message));
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 p.on('response',r=>network.push(new URL(r.url()).pathname));
 await boot(p,url);return p;
}
async function boot(p,url){
 await p.goto(url.href,{waitUntil:'domcontentloaded',timeout:90000});
 await p.locator('#loading').waitFor({state:'hidden',timeout:160000});
}
function read(p){
 return p.evaluate(({key,legacy})=>{
  const disk=JSON.parse(localStorage.getItem(key)),view=document.querySelector('#aid-stop');
  return {xz:[disk.player.x,disk.player.z],med:disk.bag.filter(x=>x.type==='medkit').reduce((a,x)=>a+x.qty,0),
   medNative:disk.rpg.inventory.medkit??0,aid:disk.aidCache??null,hp:disk.player.health,coreHp:disk.rpg.hp,
   action:document.getElementById('qname').textContent,phase:view?.dataset.phase,distance:disk.player.meters,
   grid:disk.gridService??null,old:localStorage.getItem(legacy)};
 },{key,legacy});
}
async function click(p,selector){
 const button=p.locator(selector);await button.waitFor({state:'visible',timeout:25000});
 const b=await button.boundingBox();assert.ok(b,selector);
 const hit=await button.evaluate(el=>{const b=el.getBoundingClientRect(),u=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2);return u===el||el.contains(u);});
 assert.ok(hit,'Native hit: '+selector);await p.mouse.click(b.x+b.width/2,b.y+b.height/2);
}
const shot=(p,name)=>p.screenshot({path:resolve(dir,name+'.png'),timeout:90000});
const makeContext=()=>browser.newContext({viewport:{width:1160,height:690},locale:'zh-CN'});
async function fixture(base,mode){
 const ctx=await makeContext();
 await ctx.addInitScript(({base,key,legacy,near,east,mode})=>{
  if(sessionStorage.getItem('local-qa-seed'))return;
  sessionStorage.setItem('local-qa-seed','1');
  localStorage.setItem(legacy,'legacy-sentinel');
  const at=mode==='east'?east:near;
  const state={...base,player:{...base.player,x:at[0],z:at[1],health:40},
   options:{...base.options,resScale:.55,shadows:false}, bag:base.bag.filter(x=>x.type!=='medkit'),rpg:{...base.rpg,hp:40,inventory:{...base.rpg.inventory}}};
  state.rpg.worldPlayer={x:at[0],z:at[1]};
  delete state.rpg.inventory.medkit;
  if(mode==='full'){state.bag.push({id:'qa-carry-water',type:'water',qty:500,dur:100,equipped:false});state.rpg.inventory.water=500;}
  localStorage.setItem(key,JSON.stringify(state));
 },{base,key,legacy,near,east,mode});
 return ctx;
}
let ctx;
try{
 ctx=await makeContext();let p=await open(ctx);
 await click(p,'[data-sclass=mechanic]');await click(p,'#btn-newgame');
 await p.locator('#aid-stop[data-phase=ready]').waitFor({state:'visible'});
 const base=await p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
 const atStart=await read(p);assert.equal(atStart.aid,null);assert.equal(atStart.med,0);
 await p.locator('#world').focus();await p.keyboard.press('e');assert.equal((await read(p)).aid,null);
 await click(p,'[data-aid-goal]');
 await p.waitForFunction(()=>document.getElementById('qname').textContent.includes('西看台备用补给'));
 await p.locator('#aid-stop[data-phase=near]').waitFor({state:'visible',timeout:130000});
 await p.locator('#queue.hidden').waitFor({state:'attached',timeout:25000});
 const reached=await read(p);assert.equal(reached.aid,null);assert.equal(reached.med,0);
 await shot(p,'01-stand-aid-ready');await p.locator('#world').focus();await p.keyboard.press('e');
 await p.locator('#aid-stop[data-phase=issued]').waitFor({state:'visible'});
 const claimed=await read(p);assert.equal(claimed.med,1);assert.equal(claimed.medNative,1);
 assert.deepEqual(claimed.aid,{site:'west-stand-aid',state:'issued'});assert.equal(claimed.grid,null);
 assert.ok(Math.hypot(claimed.xz[0]-near[0],claimed.xz[1]-near[1])<.25);assert.ok(claimed.distance>45);
 await p.keyboard.press('e');assert.equal((await read(p)).med,1);await shot(p,'02-stand-aid-issued');
 await boot(p,root);await click(p,'#btn-continue');
 await p.locator('#aid-stop[data-phase=issued]').waitFor({state:'visible'});
 const reopened=await read(p);assert.deepEqual(reopened.xz,claimed.xz);assert.deepEqual(reopened.aid,claimed.aid);assert.equal(reopened.med,1);
 await click(p,'[data-grid-goal]');
 await p.waitForFunction(()=>document.getElementById('qname').textContent.includes('东站旧配电柜')&&parseFloat(document.getElementById('qdetail').textContent.replace('距离',''))>480);
 report.ordinary={atStart,reached,claimed,reopened,nextAction:(await read(p)).action};await ctx.close();ctx=null;

 const diagnostic=new URL('?debug=1&autostart=1',root);
 ctx=await fixture(base,'full');p=await open(ctx,diagnostic);
 await p.locator('#aid-stop[data-phase=full]').waitFor({state:'visible'});
 await p.locator('#world').focus();await p.keyboard.press('e');
 const full=await read(p);assert.equal(full.med,0);assert.equal(full.aid,null);
 assert.match(await p.locator('[data-aid-status]').innerText(),/无余量/);
 await ctx.close();ctx=null;

 ctx=await fixture(base,'use');p=await open(ctx,diagnostic);
 await p.locator('#aid-stop[data-phase=near]').waitFor({state:'visible'});
 await p.locator('#world').focus();
 await p.evaluate(k=>{
  const set=Storage.prototype.setItem;
  Storage.prototype.setItem=function(key,payload){
   if(key===k&&JSON.parse(payload)?.aidCache)throw new Error('qa-simulated-write-block');
   return set.call(this,key,payload);
  };
  window.restoreStorageForTest=()=>{Storage.prototype.setItem=set;delete window.restoreStorageForTest;};
 },key);
 await p.keyboard.press('e');assert.equal(await phase(p),'near');assert.equal((await read(p)).med,0);
 assert.equal(await p.evaluate(()=>EMBER.state.bag.filter(x=>x.type==='medkit').length),0);
 await p.evaluate(()=>window.restoreStorageForTest());
 await p.keyboard.press('e');await p.locator('#aid-stop[data-phase=issued]').waitFor({state:'visible'});
 const unspent=await read(p);assert.equal(unspent.med,1);assert.equal(unspent.coreHp,40);
 await p.keyboard.press('5');
 await p.waitForFunction(()=>EMBER.state.bag.every(i=>i.type!=='medkit')&&EMBER.rpg.game.state.hp>40);
 await p.keyboard.press('Escape');await click(p,'#pm-save');await click(p,'#pm-resume');
 const spent=await read(p);assert.equal(spent.med,0);assert.equal(spent.medNative,0);
 assert.ok(spent.coreHp>40);assert.ok(spent.hp>unspent.hp);assert.equal(spent.old,'legacy-sentinel');
 assert.deepEqual(spent.aid,unspent.aid);await p.keyboard.press('e');assert.equal((await read(p)).med,0);
 await shot(p,'03-native-medkit-spent');report.design={full,unspent,spent};await ctx.close();ctx=null;

 ctx=await fixture(base,'east');p=await open(ctx,diagnostic);
 await p.locator('#grid-task[data-phase=near]').waitFor({state:'visible'});
 await p.locator('#world').focus();await p.keyboard.press('e');
 await p.locator('#grid-task[data-phase=restored]').waitFor({state:'visible'});
 const direct=await read(p);assert.equal(direct.aid,null);assert.equal(direct.old,'legacy-sentinel');
 assert.deepEqual(direct.grid,{site:'east-distribution',state:'restored'});report.directEast=direct;
 assert.deepEqual(errors,[]);
 const entries=[...new Set(network.filter(x=>/\/assets\/main-[^/]+\.js$/.test(x)))];assert.equal(entries.length,1);
 report.entry=entries[0];report.oldGLBLoaded=network.some(x=>x.includes('ember-campus-rebuilt.glb'));assert.equal(report.oldGLBLoaded,false);
 await writeFile(resolve(dir,'stand-aid-browser-smoke.json'),JSON.stringify(report,null,2)+'\n');console.log(report.entry,report.ordinary.claimed.distance,report.design.spent.coreHp);
} finally {await ctx?.close();await browser.close();}
