// Against the ordinary R277 production entry. Use a new isolated Chromium context on each run.
// node scripts/smoke-tiled-archive-handoff.mjs http://127.0.0.1:4173/ output/r277-handoff.json
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {pathToFileURL} from 'node:url';
const url=new URL(process.argv[2]??'http://127.0.0.1:4173/');
assert.ok(['localhost','127.0.0.1','[::1]'].includes(url.hostname)&&!url.search);
const out=resolve(process.argv[3]??'output/r277-archive-handoff.json'),key='ember-campus-r277-v1';
const pw=await import(process.env.PLAYWRIGHT_MODULE?pathToFileURL(resolve(process.env.PLAYWRIGHT_MODULE)).href:'playwright');
const browser=await (pw.chromium??pw.default.chromium).launch({headless:true,executablePath:process.env.CHROMIUM_PATH,
 args:process.env.EMBER_SWIFTSHADER?['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']:[]});
const ctx=await browser.newContext({viewport:{width:854,height:480},locale:'zh-CN'}),steps=[],errors=[];
const watch=async(p,predicate,arg)=>p.waitForFunction(predicate,arg,{timeout:180000});
const boot=p=>watch(p,()=>document.querySelector('#loading')?.classList.contains('hidden'));
const live=p=>watch(p,()=>document.querySelector('#loading')?.classList.contains('hidden')&&document.querySelector('#start-screen')?.classList.contains('hidden'));
async function page(){
 const p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(90000);
 await p.goto(url.href,{waitUntil:'domcontentloaded'});await boot(p);
 assert.equal(await p.evaluate(()=>typeof window.EMBER),'undefined');return p;
}
async function snapshot(p,action){
 const s=await p.evaluate(k=>{const r=JSON.parse(localStorage.getItem(k));return !r?null:{epoch:r.campusEpoch,feet:[r.player.x,r.player.z],meters:r.player.meters,hp:[r.rpg.hp,r.rpg.maxHp],slip:r.fieldNote?.state??null,aid:r.aidCache?.state??null,kits:r.bag.filter(i=>i.type==='medkit').reduce((n,i)=>n+i.qty,0)}},key);
 steps.push({action,snapshot:s});return s;
}
async function sign(p){await p.locator('#world').focus();await p.keyboard.press('e');}
const phase=(p,id,value,stopped=false)=>watch(p,({id,value,stopped})=>document.getElementById(id)?.dataset.phase===value&&(!stopped||document.querySelector('#queue')?.classList.contains('hidden')),{id,value,stopped});
async function save(p,action){
 if(!await p.locator('#pm-save').isVisible()){await p.locator('#world').focus();await p.keyboard.press('Escape');}
 await p.locator('#pm-save').click();return snapshot(p,action);
}
try{
 const old=await page();
 assert.equal(await snapshot(old,'title with no record'),null);
 await old.locator('#btn-newgame').click();await live(old);const birth=await save(old,'new survivor in the western command post');assert.equal(birth.meters,0);
 const newest=await page();assert.ok(await newest.locator('#btn-continue').isVisible());assert.deepEqual(await snapshot(newest,'second title still parked'),birth);
 await old.bringToFront();await old.keyboard.press('Escape');await old.locator('[data-field-note-goal]').click();await phase(old,'field-note','near',true);
 const walked=await save(old,'first survivor walks to the unread relay slip');assert.ok(walked.meters>10);assert.equal(walked.slip,null);
 await newest.bringToFront();await newest.locator('#btn-continue').click();await live(newest);await phase(newest,'field-note','near');
 const adopted=await snapshot(newest,'parked title takes the latest feet before touching the slip');
 assert.notEqual(adopted.epoch,walked.epoch);assert.deepEqual({...adopted,epoch:walked.epoch},walked);
 await sign(newest);await phase(newest,'field-note','recorded');const signed=await save(newest,'second survivor signs relay before taking any aid');
 await old.bringToFront();await old.locator('#archive-reread').waitFor({state:'visible'});await old.waitForTimeout(3000);
 assert.deepEqual(await snapshot(old,'other window held beyond a delayed save'),signed);
 await newest.bringToFront();await newest.keyboard.press('Escape');await newest.locator('[data-aid-goal]').click();await phase(newest,'aid-stop','near',true);
 await sign(newest);await phase(newest,'aid-stop','issued');const issued=await save(newest,'one kit issued');assert.equal(issued.slip,'recorded');assert.equal(issued.kits,birth.kits+1);
 await old.bringToFront();await old.locator('#archive-reread').click();await boot(old);
 assert.ok(await old.locator('#btn-continue').isVisible());assert.deepEqual(await snapshot(old,'re-read returns to title without taking the archive'),issued);
 await old.close({runBeforeUnload:true});await newest.bringToFront();assert.deepEqual(await snapshot(newest,'older page closes'),issued);
 await newest.reload({waitUntil:'domcontentloaded'});await boot(newest);await newest.locator('#btn-continue').click();await live(newest);await phase(newest,'aid-stop','issued');
 const reopened=await snapshot(newest,'reopened aid site before another action');
 assert.deepEqual({...reopened,epoch:issued.epoch},issued);assert.notEqual(reopened.epoch,issued.epoch);
 await sign(newest);const final=await save(newest,'inspect the emptied cache during live play');
 // Enemies may hit a moving or unpaused survivor. The cache cannot pay twice.
 assert.deepEqual({...final,hp:reopened.hp},reopened);assert.deepEqual(errors,[]);
}finally{
 await mkdir(dirname(out),{recursive:true});await writeFile(out,JSON.stringify({steps,errors},null,2)+'\n');await ctx.close();await browser.close();
}
