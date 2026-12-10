import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const root=new URL(process.argv[2]??'http://127.0.0.1:4173/');
assert.ok(['127.0.0.1','localhost','[::1]'].includes(root.hostname),'Use local production');
const dir=resolve(process.argv[3]??'output/r277-field-note-browser');
await mkdir(dir,{recursive:true});
const lib=await import(process.env.PLAYWRIGHT_MODULE?pathToFileURL(resolve(process.env.PLAYWRIGHT_MODULE)).href:'playwright');
const browser=await (lib.chromium??lib.default.chromium).launch({executablePath:process.env.CHROMIUM_PATH,headless:true,args:process.env.EMBER_SWIFTSHADER?
 ['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']:[]});
const key='ember-campus-r277-v1',legacy='ember-campus-project-v1',sentinel='previous-legacy-unchanged';
const native=(x,z)=>[-253.25+x*.2,-263.2+z*.2],spawn=native(336,2896),relay=native(386,2858),east=native(2032,916);
const entry=new URL('?debug=1&autostart=1',root);
const result={scope:'Actual production cold walk with no position injection, followed by an isolated validated east contact fixture; native key/button actions.'};
const errors=[],network=[];
const ready=async p=>{
 p.on('pageerror',e=>errors.push(e.message));
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 p.on('response',r=>network.push(new URL(r.url()).pathname));
 await p.goto(entry.href,{waitUntil:'domcontentloaded',timeout:90000});
 await p.waitForFunction(()=>window.EMBER?.ready===true,{},{timeout:150000});
 if(process.env.EMBER_SWIFTSHADER)await p.evaluate(()=>{EMBER.renderer.resScale=.5;EMBER.renderer.shadows=false;});
};
const state=p=>p.evaluate(({key,legacy})=>{
 const {state,renderer}=EMBER,disk=JSON.parse(localStorage.getItem(key)),canvas=document.querySelector('[data-win=map] .mapcanvas');
 let gold=0;
 if(canvas){
  const a=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
  for(let i=0;i<a.length;i+=4)if(a[i]===234&&a[i+1]===211&&a[i+2]===150)gold++;
 }
 return {hero:[state.player.x,state.player.z],metres:state.player.meters,phase:document.querySelector('#field-note')?.dataset.phase,
  gridPhase:document.querySelector('#grid-task')?.dataset.phase,mark:document.querySelector('[data-patrol-trace]')?.dataset.patrolTrace??null,
  gold,record:disk.fieldNote??null,grid:disk.gridService??null,renderedGrid:!!renderer.gridRestored,old:localStorage.getItem(legacy),
  noteRecords:state.logs.filter(x=>x.text.startsWith('巡检路线已记录')).length};
},{key,legacy});
const near=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])<.22;
let west,external;
try{
 west=await browser.newContext({viewport:{width:1160,height:690},locale:'zh-CN'});
 let p=await west.newPage();await ready(p);
 await p.locator('#field-note[data-phase=unread]').waitFor({state:'visible'});
 const original=await p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
 assert.deepEqual((await state(p)).hero,spawn);
 await p.locator('#world').focus();await p.keyboard.press('m');
 await p.locator('[data-win=map] .mapcanvas').waitFor({state:'visible'});
 const before=await state(p);assert.equal(before.mark,null);assert.equal(before.record,null);
 await p.keyboard.press('Escape');
 await p.keyboard.press('e');assert.equal((await state(p)).record,null);
 await p.locator('[data-field-note-goal]').click();
 await p.waitForFunction(()=>document.querySelector('#qname').textContent.includes('西侧旧中继'));
 await p.waitForFunction(([x,z])=>Math.hypot(EMBER.state.player.x-x,EMBER.state.player.z-z)<.18,relay,{timeout:100000});
 await p.locator('#field-note[data-phase=near]').waitFor({state:'visible'});
 const at=await state(p);assert.ok(near(at.hero,relay)&&at.metres>12);
 assert.equal(at.record,null);assert.equal(at.grid,null);
 await p.screenshot({path:resolve(dir,'01-relay-readable.png'),timeout:90000});
 await p.locator('#world').focus();await p.keyboard.press('e');
 await p.locator('#field-note[data-phase=recorded]').waitFor({state:'visible'});
 const after=await state(p);
 assert.deepEqual(after.hero,at.hero);assert.equal(after.grid,null);
 assert.deepEqual(after.record,{site:'west-relay-255',state:'recorded'});assert.equal(after.noteRecords,1);
 await p.keyboard.press('e');
 assert.equal((await state(p)).noteRecords,1);
 assert.match(await p.locator('[data-grid-goal]').innerText(),/继续前往东站/);
 await p.locator('[data-field-note-map]').click();
 await p.locator('[data-patrol-trace=recorded]').waitFor({state:'visible'});
 const traced=await state(p);assert.equal(traced.mark,'recorded');assert.ok(traced.gold>before.gold+18,JSON.stringify({before:before.gold,after:traced.gold}));
 assert.deepEqual(traced.hero,at.hero);assert.equal(traced.grid,null);
 assert.equal(await p.locator('[data-tactical-point]').count(),6);
 await p.screenshot({path:resolve(dir,'02-recorded-patrol-map.png'),timeout:90000});
 await p.reload({waitUntil:'domcontentloaded',timeout:90000});
 await p.waitForFunction(()=>window.EMBER?.ready===true,{},{timeout:150000});
 await p.locator('#field-note[data-phase=recorded]').waitFor({state:'visible'});
 await p.locator('#world').focus();await p.keyboard.press('m');
 await p.locator('[data-patrol-trace=recorded]').waitFor({state:'visible'});
 const reopened=await state(p);assert.deepEqual(reopened.record,after.record);assert.deepEqual(reopened.hero,at.hero);
 assert.equal(reopened.gold,traced.gold);assert.equal(reopened.grid,null);
 result.west={before,at,after,traced,reopened};
 await west.close();west=null;
 external=await browser.newContext({viewport:{width:1160,height:690},locale:'zh-CN'});
 await external.addInitScript(({key,legacy,sentinel,save,east})=>{
  if(sessionStorage.getItem('seeded-note-check'))return;
  sessionStorage.setItem('seeded-note-check','yes');
  localStorage.setItem(legacy,sentinel);
  localStorage.setItem(key,JSON.stringify({...save,player:{...save.player,x:east[0],z:east[1]}}));
 },{key,legacy,sentinel,save:original,east});
 p=await external.newPage();await ready(p);
 await p.locator('#grid-task[data-phase=near]').waitFor({state:'visible'});
 assert.equal((await state(p)).record,null);
 await p.locator('#world').focus();await p.keyboard.press('e');
 await p.locator('#grid-task[data-phase=restored]').waitFor({state:'visible'});
 const direct=await state(p);
 assert.equal(direct.record,null);assert.equal(direct.old,sentinel);
 assert.deepEqual(direct.grid,{site:'east-distribution',state:'restored'});
 assert.equal(direct.renderedGrid,true);
 result.eastWithoutNote=direct;
 assert.deepEqual(errors,[]);
 const entries=[...new Set(network.filter(x=>/\/assets\/main-[^/]+\.js$/.test(x)))];
 assert.equal(entries.length,1);result.entry=entries[0];
 assert.ok(!network.some(x=>x.endsWith('ember-campus-rebuilt.glb')));
 result.result='PASS';
}catch(e){result.failure=e.stack;process.exitCode=1;}
finally{
 result.errors=errors;
 await writeFile(resolve(dir,'field-note-browser-smoke.json'),JSON.stringify(result,null,2)+'\n');
 console.log(JSON.stringify(result,null,2));
 if(west)await west.close();if(external)await external.close();await browser.close();
}
