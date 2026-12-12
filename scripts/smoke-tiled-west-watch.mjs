// A real clean campus save from the public game entry; the only readback is
// the player's own on-disk receipts and the live HUD in this disposable context.
import {strict as assert} from 'node:assert';
import {resolve} from 'node:path';
import {mkdir,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
const url=new URL(process.argv[2]||'http://127.0.0.1:4321/');
assert.ok(['127.0.0.1','localhost','[::1]'].includes(url.hostname)&&url.pathname==='/'&&!url.search);
const out=resolve(process.argv[3]||'output/west-watch'),key='ember-campus-r277-v1';
await mkdir(out,{recursive:true});
const pw=await import(process.env.PLAYWRIGHT_MODULE?pathToFileURL(resolve(process.env.PLAYWRIGHT_MODULE)).href:'playwright');
const browser=await (pw.chromium??pw.default.chromium).launch({headless:true,executablePath:process.env.CHROMIUM_PATH,
 args:process.env.EMBER_SWIFTSHADER?['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']:[]});
const ctx=await browser.newContext({viewport:{width:854,height:480},deviceScaleFactor:1,locale:'zh-CN'}),p=await ctx.newPage(),steps=[],errors=[],requested=[];
p.setDefaultTimeout(170000);
p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(/\/assets\/main-.*\.js$|\.glb$/.test(r.url()))requested.push(r.url());});
const read=()=>p.evaluate(k=>{const s=JSON.parse(localStorage.getItem(k));return s&&{m:s.player.meters,health:s.rpg.hp,feet:[s.player.x,s.player.z],
 note:s.fieldNote,kit:s.aidCache,meds:s.bag.filter(r=>r.type==='medkit').reduce((a,r)=>a+r.qty,0),job:s.relayDispatch,watch:s.westWatch,power:s.gridService}},key);
const checkpoint=async(label,image=false)=>{const step={label,state:await read(),hud:await p.locator('#quest-tracker').innerText()};steps.push(step);console.log(JSON.stringify(step));if(image)await p.screenshot({path:resolve(out,label+'.png')});return step.state;};
const interact=async()=>{await p.locator('#world').focus();await p.keyboard.press('e');};
const move=async(btn,place)=>{
 assert.ok(await p.locator('#grid-task button:visible').first().evaluate((el,selector)=>el.matches(selector),btn));
 await p.locator(btn).click();await p.waitForFunction(place=>{
 const here=document.querySelector('.patrol-place')?.textContent;
 return here===place&&document.querySelector('#queue')?.classList.contains('hidden')&&document.querySelector('.patrol-order');
 },place);};
const connect='[data-echo-connect]',done='#echo-sheet[data-stage=receipt]';
try{
 await p.goto(url.href,{waitUntil:'domcontentloaded'});
 await p.locator('#loading.hidden').waitFor({state:'attached'});
 assert.equal(await read(),null);assert.equal(await p.evaluate(()=>typeof window.EMBER),'undefined');
 await p.locator('#btn-newgame').click();
 await p.locator('#grid-task[data-west-phase=slip]').waitFor({state:'visible'});
 await checkpoint('00-start',true);
 if(process.env.EMBER_SWIFTSHADER){
  await p.locator('#world').focus();await p.keyboard.press('o');await p.locator('#opt-resscale').selectOption('0.5');await p.keyboard.press('Escape');
 }
 await move('[data-field-note-goal]','西侧旧中继');await interact();
 await p.locator('#grid-task[data-west-phase=tin]').waitFor({state:'visible'});
 const sign=await checkpoint('01-paper');
 assert.equal(sign.note.state,'recorded');assert.ok(sign.m>10&&sign.m<15);
 await move('[data-aid-goal]','田径场西看台');await interact();
 await p.locator('#grid-task[data-west-phase=tune]').waitFor({state:'visible'});
 const kit=await checkpoint('02-stand',true);
 assert.equal(kit.kit.state,'issued');assert.equal(kit.meds,2);
 await move('[data-field-note-goal]','西侧旧中继');await interact();
 await p.locator('#echo-sheet[data-stage=dial]').waitFor({state:'visible'});
 await p.locator('[data-tone="2"]').click();assert.equal(await p.locator(connect).isDisabled(),true);
 await p.keyboard.press('Escape');assert.equal((await read()).watch,undefined);
 await interact();await p.locator('[data-echo-listen]').click();
 for(const [i,n] of [1,3,2].entries()){
  await p.keyboard.press(String(n));
  assert.equal(await p.locator('.echo-wave.on-air').count(),i+1);
 }
 await checkpoint('03-tune',true);
 await p.locator(connect).click();await p.locator(done).waitFor({state:'visible'});
 const linked=await checkpoint('04-receipt',true);
 assert.equal(linked.watch.state,'linked');assert.equal(linked.job.tick,0);assert.equal(linked.power,undefined);
 assert.equal(linked.meds,2);assert.ok(linked.m>70&&linked.m<85);
 await p.locator('[data-echo-replay]').click();
 for(const n of [1,3,2])await p.locator('[data-tone="'+n+'"]').click();
 await p.locator(connect).click();await p.locator(done).waitFor({state:'visible'});
 assert.deepEqual(await read(),linked);
 await p.locator('[data-echo-continue]').click();await p.locator('[data-echo-read]').waitFor({state:'visible'});
 await p.locator('#world').focus();await p.keyboard.press('m');
 await p.locator('[data-relay-report]:not([data-phase=waiting])').waitFor({state:'visible'});await p.keyboard.press('Escape');
 await p.locator('#world').focus();await p.keyboard.press('Escape');await p.locator('#pm-save').click();
 const before=await read();assert.ok(before.job.tick>0);
 await p.reload({waitUntil:'domcontentloaded'});await p.locator('#btn-continue').click();
 await p.locator('[data-echo-read]').click();await p.locator(done).waitFor({state:'visible'});
 const again=await checkpoint('05-reload',true);
 assert.deepEqual(again.watch,linked.watch);assert.equal(again.meds,2);assert.ok(again.job.tick>=before.job.tick);assert.deepEqual(again.feet,linked.feet);
 await p.keyboard.press('Escape');assert.equal(await p.locator('#grid-task button:visible').first().getAttribute('data-grid-goal'),'');
 await p.keyboard.press('b');await p.locator('[data-register-receipt=watch]').waitFor({state:'attached'});
 assert.equal(await p.locator('[data-register-receipt=watch]').count(),1);
 assert.deepEqual(errors,[]);assert.ok(!requested.some(r=>r.endsWith('.glb')));
}finally{
 await p.screenshot({path:resolve(out,'last.png')}).catch(()=>{});
 await writeFile(resolve(out,'route.json'),JSON.stringify({requested,steps,errors},null,2));
 await ctx.close();await browser.close();
}
