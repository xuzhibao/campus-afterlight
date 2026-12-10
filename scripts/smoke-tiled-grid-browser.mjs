import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const root=new URL(process.argv[2]??'http://127.0.0.1:4173/');
assert.ok(['127.0.0.1','localhost','[::1]'].includes(root.hostname),'Use a local production preview');
const out=resolve(process.argv[3]??'output/r277-grid-browser');
await mkdir(out,{recursive:true});
const path=process.env.PLAYWRIGHT_MODULE;
const lib=await import(path?pathToFileURL(resolve(path)).href:'playwright');
const browser=await (lib.chromium??lib.default.chromium).launch({executablePath:process.env.CHROMIUM_PATH,headless:true,args:process.env.EMBER_SWIFTSHADER?
 ['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']:[]});
const key='ember-campus-r277-v1', legacy='ember-campus-project-v1',sentinel='existing-legacy-campus-keep';
const pos=(x,z)=>[-253.25+x*.2,-263.2+z*.2];
const spawn=pos(336,2896),pin=pos(2032,944),pad=pos(2032,916);
const live=new URL('?debug=1&autostart=1',root);
const report={engine:null,scope:'Actual production; isolated fresh session, then a separate seeded #352 fixture walks onto the original contact pad; no changed coordinates after its initial load.'};
const browserErrors=[];
const ready=async(p)=>{
 p.on('pageerror',e=>browserErrors.push(e.message));
 p.on('console',m=>{if(m.type()==='error')browserErrors.push(m.text())});
 await p.goto(live.href,{waitUntil:'domcontentloaded',timeout:90000});
 await p.waitForFunction(()=>window.EMBER?.ready===true,{},{timeout:150000});
 if(process.env.EMBER_SWIFTSHADER)await p.evaluate(()=>{EMBER.renderer.resScale=.5;EMBER.renderer.shadows=false;});
};
const read=(p)=>p.evaluate(({key,legacy})=>{
 const e=EMBER,state=e.state,disk=JSON.parse(localStorage.getItem(key)),p=state.player;
 return {hero:[p.x,p.z],metres:p.meters,tag:document.querySelector('#grid-task')?.dataset.phase,
  lights:e.model.distributionLights,enabled:!!e.renderer.gridRestored,status:state.gridService??null,
  saved:disk.gridService??null,legacy:localStorage.getItem(legacy),stock:state.bag.map(x=>[x.type,x.qty]).sort(),
  walk:document.querySelector('#qname')?.textContent??'',logs:state.logs.filter(x=>x.text.includes('检修步道的路灯亮了')).length};
},{key,legacy});
let cold,near;
try{
 cold=await browser.newContext({viewport:{width:1160,height:690},locale:'zh-CN'});
 let p=await cold.newPage();let bundle;
 p.on('response',r=>{const f=new URL(r.url()).pathname;if(/\/assets\/main-[^/]+\.js$/.test(f))bundle=f;});
 await ready(p);report.bundle=bundle;
 report.engine=await p.evaluate(()=>EMBER.renderer.name);
 assert.equal(report.engine,'Offline WebGL 2');
 const fresh=await read(p);assert.deepEqual(fresh.hero,spawn);assert.equal(fresh.status,null);
 await p.locator('#grid-task[data-phase=unpowered]').waitFor({state:'visible'});
 await p.screenshot({path:resolve(out,'01-west-task.png'),timeout:90000});
 const pristine=await p.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
 await p.locator('#world').focus();await p.keyboard.press('e');
 assert.equal((await read(p)).saved,null);
 await p.locator('[data-grid-goal]').click();
 await p.waitForFunction(()=>document.querySelector('#qname').textContent.includes('东站旧配电柜'));
 await p.waitForFunction(()=>EMBER.state.player.meters>0.5,{},{timeout:30000});
 const walking=await read(p);
 assert.match(walking.walk,/步行前往.*东站旧配电柜/);
 assert.ok(Math.hypot(walking.hero[0]-pad[0],walking.hero[1]-pad[1])>400);
 assert.equal(walking.saved,null);
 report.fresh={initial:fresh.hero,traveled:walking.metres,queue:walking.walk};
 await cold.close();cold=null;
 const profile={...pristine,player:{...pristine.player,x:pin[0],z:pin[1]},options:{...pristine.options,shadows:false}};
 near=await browser.newContext({viewport:{width:1160,height:690},locale:'zh-CN'});
 await near.addInitScript(({key,legacy,sentinel,profile})=>{
  if(!sessionStorage.getItem('grid-qa-seeded')){
   localStorage.setItem(key,JSON.stringify(profile));localStorage.setItem(legacy,sentinel);sessionStorage.setItem('grid-qa-seeded','yes');
  }
 },{key,legacy,sentinel,profile});
 p=await near.newPage();await ready(p);
 await p.locator('#grid-task[data-phase=unpowered]').waitFor({state:'visible'});
 assert.deepEqual((await read(p)).hero,pin);
 await p.locator('#world').focus();await p.keyboard.press('e');
 assert.equal((await read(p)).saved,null);
 await p.locator('[data-grid-goal]').click();
 await p.waitForFunction(({x,z})=>Math.hypot(EMBER.state.player.x-x,EMBER.state.player.z-z)<.18,{x:pad[0],z:pad[1]},{timeout:90000});
 await p.locator('#grid-task[data-phase=near]').waitFor({state:'visible'});
 const before=await read(p);assert.equal(before.enabled,false);assert.equal(before.logs,0);assert.ok(before.metres>=5.2);
 const shot=async name=>{
  await p.evaluate(({x,z})=>{
   const {rig}=EMBER;rig.target=[x,5,z];rig.yaw=Math.PI*.25;rig.pitch=Math.PI/6;rig.height=57;rig.follow=false;rig.update();EMBER.refresh();
  },{x:180.2,z:-74});
  await p.waitForTimeout(900);
  await p.screenshot({path:resolve(out,name),timeout:90000});
 };
 await shot('02-district-dark.png');
 await p.locator('#world').focus();await p.keyboard.press('e');
 await p.locator('#grid-task[data-phase=restored]').waitFor({state:'visible'});
 await p.waitForFunction(()=>EMBER.renderer.gridRestored===true);
 const connected=await read(p);
 assert.equal(connected.enabled,true);assert.deepEqual(connected.hero,before.hero);
 assert.deepEqual(connected.saved,{site:'east-distribution',state:'restored'});
 assert.deepEqual(connected.stock,before.stock);assert.equal(connected.logs,1);
 assert.equal(connected.legacy,sentinel);
 report.on=connected;
 await shot('03-district-restored.png');
 await p.keyboard.press('e');await p.keyboard.press('e');
 const again=await read(p);assert.equal(again.logs,1);assert.deepEqual(again.saved,connected.saved);
 assert.deepEqual(again.stock,connected.stock);
 await p.reload({waitUntil:'domcontentloaded',timeout:90000});
 await p.waitForFunction(()=>window.EMBER?.ready===true,{},{timeout:150000});
 await p.locator('#grid-task[data-phase=restored]').waitFor({state:'visible'});
 const after=await read(p);assert.equal(after.enabled,true);assert.deepEqual(after.saved,connected.saved);
 assert.deepEqual(after.hero,before.hero);assert.deepEqual(after.stock,connected.stock);assert.equal(after.legacy,sentinel);
 await shot('04-restored-after-reload.png');
 report.off=before;report.reload=after;
 assert.deepEqual(browserErrors,[]);
 report.result='PASS';
}catch(e){report.failure=e.stack;process.exitCode=1;}
finally{
 report.errors=browserErrors;
 await writeFile(resolve(out,'grid-browser-smoke.json'),JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));
 if(cold)await cold.close();if(near)await near.close();await browser.close();
}
