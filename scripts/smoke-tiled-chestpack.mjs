// Fresh ordinary game; exercise native controls with real pointer and keyboard events.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const url=new URL(process.argv[2]??'http://127.0.0.1:4173/');
assert.ok(['localhost','127.0.0.1','[::1]'].includes(url.hostname)&&url.pathname==='/'&&!url.search);
const out=resolve(process.argv[3]??'output/r277-chestpack');
await mkdir(out,{recursive:true});
const lib=await import(process.env.PLAYWRIGHT_MODULE?pathToFileURL(resolve(process.env.PLAYWRIGHT_MODULE)).href:'playwright');
const browser=await (lib.chromium??lib.default.chromium).launch({executablePath:process.env.CHROMIUM_PATH,headless:true,
 args:process.env.EMBER_SWIFTSHADER?['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']:[]});
const ids=['pz-stance-btn','pz-flash-btn','pz-swing-btn','pz-fire-btn','pz-shout-btn'];
const results=[],errors=[],entries=new Set();
const report=()=>writeFile(resolve(out,'report.json'),JSON.stringify({results,errors,entries:[...entries]},null,2)+'\n');
const settle=p=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
const snapshot=p=>p.evaluate(()=>{const pack=document.getElementById('bottomhud'),row=document.getElementById('pzactions');
 const box=e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height];};
 return {pack:box(pack),row:box(row),hotbar:box(document.getElementById('hotbar')),buttons:[...row.querySelectorAll('button')].map(e=>{
  const r=e.getBoundingClientRect(),has=(x,y)=>e.contains(document.elementFromPoint(x,y)),text=document.createRange();
  text.selectNodeContents(e.querySelector('span'));
  const inside=b=>b.left>=r.left-.1&&b.right<=r.right+.1&&b.top>=r.top-.1&&b.bottom<=r.bottom+.1;
  let total=0,hit=0;for(let y=r.top+3;y<=r.bottom-2;y+=5)for(let x=r.left+3;x<=r.right-2;x+=5){total++;if(has(x,y))hit++;}
  return {id:e.id,bounds:box(e),text:e.innerText,hit,total,center:has(r.x+r.width/2,r.y+r.height/2),
    contentFits:[...text.getClientRects(),e.querySelector('svg').getBoundingClientRect(),e.querySelector('kbd').getBoundingClientRect()].every(inside)};
 })};});
async function save(p){
 await p.locator('#world').focus();await p.keyboard.press('Escape');await p.locator('#pm-save').click();
 const s=await p.evaluate(()=>JSON.parse(localStorage.getItem('ember-campus-r277-v1')));await p.keyboard.press('Escape');
 return {x:s.player.x,z:s.player.z,m:s.player.meters,stance:s.pz.stance,flash:s.pz.flashlightOn,
  med:s.bag.filter(i=>i.type==='medkit').reduce((n,i)=>n+i.qty,0),aid:s.aidCache?.state,relay:s.fieldNote?.state,
  ammo:[s.pz.magAmmo,s.pz.ammo],rolls:s.logs.filter(r=>r.text.includes('战术翻滚')).length};
}
function check(layout){
 assert.deepEqual(layout.buttons.map(b=>b.id),ids);
 const [x,,w]=layout.pack;const [hx,hy,hw,hh]=layout.hotbar;
 for(const b of layout.buttons){assert.ok(b.center&&b.hit===b.total&&b.total>30,b.id+' hit '+b.hit+'/'+b.total);
  assert.ok(b.contentFits,b.id+' text or engraving extends beyond its button');
  assert.ok(b.bounds[0]>=x&&b.bounds[0]+b.bounds[2]<=x+w&&b.bounds[1]>=hy+hh&&hx+hw<=x+w);}
}
let ctx;
try{
 for(const [width,height] of [[854,480],[1366,768]]){
  ctx=await browser.newContext({viewport:{width,height},deviceScaleFactor:.75,locale:'zh-CN'});
  assert.deepEqual((await ctx.storageState()).origins,[]);
  const p=await ctx.newPage(),r={width,height};results.push(r);p.setDefaultTimeout(90000);
  p.on('pageerror',e=>errors.push(e.message));p.on('response',res=>{const f=new URL(res.url()).pathname;if(/\/assets\/main-[^/]+\.(js|css)$|\.glb(?:\.gz)?$/.test(f))entries.add(f);});
  await p.goto(url.href,{waitUntil:'domcontentloaded',timeout:180000});await p.locator('#loading').waitFor({state:'hidden',timeout:180000});await p.locator('#btn-newgame').click();await p.locator('#start-screen').waitFor({state:'hidden'});await settle(p);
  assert.ok(await p.evaluate(()=>!!document.getElementById('world').getContext('webgl2')));r.spawn=await save(p);assert.equal(r.spawn.m,0);
  r.layout=await snapshot(p);await report();check(r.layout);
  await p.locator('#bottomhud').screenshot({path:resolve(out,width+'-chestpack.png')});
  await p.evaluate(()=>{window.chestpackInput={world:0,buttons:[]};
   document.getElementById('world').addEventListener('pointerdown',()=>window.chestpackInput.world++);
   document.getElementById('pzactions').addEventListener('click',e=>{window.chestpackInput.buttons.push([e.target.closest('button').id,e.detail,e.isTrusted]);},true);
  });
  for(const b of r.layout.buttons){const [x,y,w,h]=b.bounds;await p.mouse.click(x+w/2,y+h/2);}
  assert.deepEqual(await p.evaluate(()=>window.chestpackInput.buttons),ids.map(k=>[k,1,true]));
  r.mouse=await save(p);assert.notEqual(r.mouse.stance,r.spawn.stance);assert.notEqual(r.mouse.flash,r.spawn.flash);
  await p.locator('#hotbar button').last().focus();
  for(const [i,id] of ids.entries()){
   await p.keyboard.press('Tab');assert.equal(await p.evaluate(()=>document.activeElement.id),id);
   await p.keyboard.press(i%2?'Enter':'Space');
  }
  r.keyboard=await save(p);assert.equal(r.keyboard.stance,r.spawn.stance);assert.equal(r.keyboard.flash,r.spawn.flash);
  assert.deepEqual([r.keyboard.x,r.keyboard.z,r.keyboard.m,r.keyboard.rolls],[r.spawn.x,r.spawn.z,0,r.spawn.rolls]);
  r.input=await p.evaluate(()=>window.chestpackInput);assert.deepEqual(r.input.buttons.slice(5),ids.map(k=>[k,0,true]));assert.equal(r.input.world,0);
  await report();console.log(width+'×'+height+': five native pointer + five native keyboard activations');
  if(width===854){
   await p.locator('#world').focus();await p.keyboard.press('o');await p.locator('#opt-resscale').selectOption('0.5');await p.locator('[data-option=shadows]').uncheck();await p.keyboard.press('Escape');
   await p.locator('[data-field-note-goal]').click();await p.waitForFunction(()=>document.querySelector('#field-note')?.dataset.phase==='near'&&document.getElementById('queue').classList.contains('hidden'),null,{timeout:180000});
   await p.locator('#world').focus();await p.keyboard.press('e');await p.waitForFunction(()=>document.querySelector('#field-note')?.dataset.phase==='recorded');
   await p.locator('[data-aid-goal]').click();await p.waitForFunction(()=>document.querySelector('#aid-stop')?.dataset.phase==='near'&&document.getElementById('queue').classList.contains('hidden'),null,{timeout:250000});
   await p.locator('#world').focus();await p.keyboard.press('e');await p.waitForFunction(()=>document.querySelector('#aid-stop')?.dataset.phase==='issued');
   r.stand=await save(p);r.standLayout=await snapshot(p);check(r.standLayout);assert.equal(r.stand.med,r.spawn.med+1);assert.equal(r.stand.relay,'recorded');assert.ok(r.stand.m>40);
  }
  await report();await ctx.close();ctx=null;
 }
 assert.deepEqual(errors,[]);assert.ok(![...entries].some(s=>/\.glb(?:\.gz)?$/.test(s)));
}finally{await report();await ctx?.close();await browser.close();}
