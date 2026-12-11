import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const root=new URL(process.argv[2]??'http://127.0.0.1:4173/');
assert.ok(['127.0.0.1','localhost','[::1]'].includes(root.hostname)&&!root.search,'Use the local, ordinary production entry');
const dir=resolve(process.argv[3]??'output/r277-supply-slip');
const [width,height]=(process.argv[4]??'854x480').split('x').map(Number);
assert.ok(width&&height);
await mkdir(dir,{recursive:true});
const lib=await import(process.env.PLAYWRIGHT_MODULE?pathToFileURL(resolve(process.env.PLAYWRIGHT_MODULE)).href:'playwright');
const browser=await (lib.chromium??lib.default.chromium).launch({
 executablePath:process.env.CHROMIUM_PATH,headless:true,args:process.env.EMBER_SWIFTSHADER?
 ['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']:[]
});
const key='ember-campus-r277-v1',aid='[data-aid-goal]',routeOnly=process.env.EMBER_SUPPLY_ROUTE_ONLY==='1';
const report={viewport:[width,height],mode:routeOnly?'receipt':'full',states:{},activations:[],errors:[]},responses=new Set();
const save=()=>writeFile(resolve(dir,'run.json'),JSON.stringify(report,null,2)+'\n');
let ctx;

async function click(p,selector){
 const loc=p.locator(selector);await loc.waitFor({state:'visible',timeout:30000});
 const b=await loc.boundingBox();assert.ok(b,selector);
 const x=b.x+b.width/2,y=b.y+b.height/2;
 const hit=await loc.evaluate((el,[x,y])=>el.contains(document.elementFromPoint(x,y)),[x,y]);
 assert.ok(hit,'Native center hit: '+selector);
 await p.mouse.click(x,y);
}
async function snapshot(p,label,queue=false,folded=false){
 const state=await p.evaluate(({aid,queue,folded})=>{
  const targets=[aid,'[data-aid-status]','#tut-skip-btn'];
  if(queue)targets.push('#collapseq',...(!folded?['#pauseq','#stopq']:[]));
  const items=Object.fromEntries(targets.map(selector=>{
   const el=document.querySelector(selector),r=el.getBoundingClientRect(),samples=selector===aid?[9,10]:[1,1],hits=[];
   for(let i=1;i<=samples[0];i++)for(let j=1;j<=samples[1];j++){
    const hit=document.elementFromPoint(r.x+i*r.width/(samples[0]+1),r.y+j*r.height/(samples[1]+1));
    if(!r.width||!r.height||!el.contains(hit))hits.push(hit?.id||hit?.tagName||null);
   }
   return [selector,{rect:[r.x,r.y,r.width,r.height],n:samples[0]*samples[1],covered:hits}];
  }));
  const q=document.querySelector('#queue'),r=q.getBoundingClientRect();
  return {items,queue:{visible:!q.classList.contains('hidden'),folded:q.classList.contains('collapsed'),rect:[r.x,r.y,r.width,r.height],
   label:document.querySelector('#qname').textContent,next:document.querySelector('#qnext').textContent}};
 },{aid,queue,folded});
 report.states[label]=state;await save();
 assert.equal(state.queue.visible,queue,label);
 if(queue){
  assert.equal(state.queue.folded,folded,label);
  const [x,y,w,h]=state.queue.rect;
  if(width>=720&&width<=1000&&height<=560&&width>height){assert.equal(x,292,label);assert.equal(w,Math.min(260,width-592),label);}
  if(width>1000){assert.equal(w,296,label);assert.equal(width-x-w,18,label);}
  assert.equal(height-y-h,34,label);
 }
 for(const [selector,item] of Object.entries(state.items))assert.deepEqual(item.covered,[],label+': '+selector+' hit coverage');
}
const disk=p=>p.evaluate(k=>{
 const s=JSON.parse(localStorage.getItem(k));
 return {position:[s.player.x,s.player.z],metres:s.player.meters,aid:s.aidCache??null,
  medkit:s.bag.filter(x=>x.type==='medkit').reduce((n,x)=>n+x.qty,0),
  nativeMedkit:s.rpg.inventory.medkit??0,dodges:s.logs.filter(x=>/战术翻滚.*体力/.test(x.text)).length};
},key);
const label=(p,pattern)=>p.waitForFunction(pattern=>new RegExp(pattern).test(document.querySelector('#qname').textContent),pattern,{timeout:30000});
const pending=(p,n)=>p.waitForFunction(n=>document.querySelector('#qnext').textContent.startsWith('后续 '+n+' 项'),n,{timeout:25000});
const active=p=>p.locator(aid).evaluate(el=>el===document.activeElement);

try {
 ctx=await browser.newContext({viewport:{width,height},locale:'zh-CN'});
 const p=await ctx.newPage();
 p.on('pageerror',e=>report.errors.push(e.message));p.on('response',r=>responses.add(new URL(r.url()).pathname));
 await p.addInitScript(()=>{
  window.supplySlipInputAudit={initialKeys:Object.keys(localStorage),aidClicks:[],worldPointers:0};
  document.addEventListener('click',e=>{if(e.target.closest?.('[data-aid-goal]'))supplySlipInputAudit.aidClicks.push({detail:e.detail,trusted:e.isTrusted});},true);
  document.addEventListener('pointerdown',e=>{if(e.target.id==='world')supplySlipInputAudit.worldPointers++;},true);
 });
 await p.goto(root.href,{waitUntil:'domcontentloaded',timeout:90000});
 await p.locator('#loading').waitFor({state:'hidden',timeout:180000});
 assert.deepEqual(await p.evaluate(()=>window.supplySlipInputAudit.initialKeys),[],'Fresh isolated context at navigation');
 for(const selector of ['[data-sclass=medic]','#btn-newgame']){
  await p.locator(selector).scrollIntoViewIfNeeded();await click(p,selector);
 }
 await p.locator('#aid-stop[data-phase=ready]').waitFor({state:'visible',timeout:30000});
 if(process.env.EMBER_SWIFTSHADER){
  await p.locator('#world').focus();await p.keyboard.press('o');
  await p.locator('#opt-resscale').selectOption('0.5');
  await p.keyboard.press('Escape');
  report.drawScale=.5;
 }
 report.start=await disk(p);assert.equal(report.start.medkit,1);assert.equal(report.start.aid,null);
 await snapshot(p,'idle');
 await p.locator('#world').focus();await p.keyboard.press('e');await label(p,'搜刮.*储物柜');
 await snapshot(p,'searching',true);
 if(routeOnly){
  await click(p,aid);await label(p,'西看台备用补给');
  report.activations.push({method:'mouse',order:await p.locator('#qname').textContent()});await save();
 }else{
  await click(p,'#pauseq');
  for(const [key,n] of [['2',1],['4',2]]){
   await p.keyboard.press(key);await pending(p,n);await click(p,'#pauseq');
   await snapshot(p,'pending-'+n,true);
  }
  await click(p,'#collapseq');await snapshot(p,'folded',true,true);
  assert.equal(await p.locator('#collapseq').evaluate(el=>el===document.activeElement),true);
  await p.keyboard.press('Space');
  await snapshot(p,'unfolded-by-space',true);
  for(const method of ['mouse','Space','Enter']){
   if(method==='mouse')await click(p,aid);
   else{
    await p.locator(aid).waitFor({state:'visible',timeout:30000});
    await p.locator('[data-grid-goal]').focus();
    let tabs=0;
    while(tabs<4&&!await active(p)){await p.keyboard.press('Tab');tabs++;}
    report.lastFocus=await p.evaluate(()=>({id:document.activeElement.id,attributes:document.activeElement.getAttributeNames()}));
    assert.equal(await active(p),true,'Tab reached the actual aid button');await p.keyboard.press(method);
   }
   await label(p,'西看台备用补给');
   report.activations.push({method,order:await p.locator('#qname').textContent()});await save();
   if(method!=='Enter'){
    await p.waitForFunction(()=>document.querySelector('#qdetail').textContent.includes('距离'),null,{timeout:30000});
    await p.keyboard.press('Escape');
    await p.locator('#queue').waitFor({state:'hidden',timeout:30000});
   }
  }
 }
 await p.locator('#aid-stop[data-phase=near]').waitFor({state:'visible',timeout:240000});
 await p.locator('#queue').waitFor({state:'hidden',timeout:30000});
 assert.match(await p.locator('[data-aid-status]').innerText(),/\[E\] 领取急救包/);
 await p.locator('#world').focus();await p.keyboard.press('e');
 await p.locator('#aid-stop[data-phase=issued]').waitFor({state:'visible',timeout:30000});
 report.claimed=await disk(p);
 assert.deepEqual(report.claimed.aid,{site:'west-stand-aid',state:'issued'});
 assert.equal(report.claimed.medkit,2);assert.equal(report.claimed.nativeMedkit,2);assert.equal(report.claimed.dodges,0);
 const [x,z]=report.claimed.position;
 assert.ok(Math.hypot(x-(-253.25+438*.2),z-(-263.2+2704*.2))<.25);
 assert.ok(report.claimed.metres>45&&report.claimed.metres<49);
 await p.keyboard.press('e');assert.equal((await disk(p)).medkit,2);
 report.inputs=await p.evaluate(()=>window.supplySlipInputAudit);
 assert.deepEqual(report.inputs,{initialKeys:[],aidClicks:(routeOnly?[1]:[1,0,0]).map(detail=>({detail,trusted:true})),worldPointers:0});
 assert.deepEqual(report.errors,[]);
 report.entries=[...responses].filter(path=>/\/assets\/main-[^/]+\.js$/.test(path));
 assert.equal(report.entries.length,1);assert.ok(![...responses].some(path=>path.includes('ember-campus-rebuilt.glb')));
 report.result='PASS';
}catch(error){
 report.failure=error.stack;process.exitCode=1;
}finally{
 await save();console.log(JSON.stringify({viewport:report.viewport,result:report.result,metres:report.claimed?.metres,failure:report.failure}));
 await ctx?.close();await browser.close();
}
