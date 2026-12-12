// Playwright, loopback build only. A blank profile creates its own R277 save.
// A second disposable profile starts from that snapshot with two open wounds
// and no nearby interference. All treatment and save inputs are native UI.
import {strict as assert} from 'node:assert';
import {resolve} from 'node:path';
import {mkdir,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
const url=new URL(process.argv[2]||'http://127.0.0.1:4321/');
assert.ok(['127.0.0.1','localhost','[::1]'].includes(url.hostname)&&url.pathname==='/'&&!url.search);
const out=resolve(process.argv[3]||'output/folio-dressing'),key='ember-campus-r277-v1';
await mkdir(out,{recursive:true});
const pw=await import(process.env.PLAYWRIGHT_MODULE?pathToFileURL(resolve(process.env.PLAYWRIGHT_MODULE)).href:'playwright');
const browser=await (pw.chromium??pw.default.chromium).launch({headless:true,executablePath:process.env.CHROMIUM_PATH,
 args:process.env.EMBER_SWIFTSHADER?['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']:[]});
const keypress=async (p,k)=>{await p.locator('#world').focus();await p.keyboard.press(k);};
const proof=[],errors=[];
const record=async (p,id,label)=>{
 const f=p.locator('[data-win="'+id+'"] .folio-pulse:visible');
 await f.waitFor({state:'visible'});
 const info=await f.evaluate(el=>{
  const h=el.parentElement;
  return {sig:el.dataset.signal,signal:el.innerText,h:h.offsetWidth,overflow:h.scrollWidth-h.clientWidth,keys:[...h.querySelectorAll('button')].filter(x=>x.offsetWidth>0).map(x=>{
   const r=x.getBoundingClientRect();return {text:x.textContent,title:x.title,hit:x.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)),width:r.width};
  })};});
 console.log(label,JSON.stringify(info));proof.push({label,...info});
 await p.screenshot({path:resolve(out,label+'.png')});
 assert.equal(info.overflow,0);assert.ok(info.keys.every(x=>x.hit));
};
const load=async (seed,w=854,h=480)=>{
 const ctx=await browser.newContext({viewport:{width:w,height:h},deviceScaleFactor:1,locale:'zh-CN'}),p=await ctx.newPage();
 p.setDefaultTimeout(240000);p.on('pageerror',e=>errors.push(e.message));p.on('crash',()=>console.error('browser crash'));
 if(seed)await p.addInitScript(([k,s])=>localStorage.setItem(k,JSON.stringify(s)),[key,seed]);
 await p.goto(url.href,{waitUntil:'domcontentloaded'});
 await p.locator('#loading.hidden').waitFor({state:'attached'});
 if(!seed)assert.equal(await p.evaluate(k=>localStorage.getItem(k),key),null);
 await p.locator(seed?'#btn-continue':'#btn-newgame').click();
 await p.locator('#grid-task[data-west-phase=slip]').waitFor({state:'visible'});
 return p;
};
const persist=async p=>{
 await keypress(p,'Escape');
 await p.locator('#pm-save').click();
 const s=await p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
 const snapshot={hp:s.rpg.hp,meds:[s.rpg.inventory.bandage,s.rpg.inventory.medkit],stock:s.bag.filter(x=>['bandage','medkit'].includes(x.type)).map(x=>[x.type,x.qty]),wrap:[s.pz.parts.torso.bandaged,s.pz.parts.rightLeg.bandaged],m:s.player.meters};
 proof.push(snapshot);console.log(JSON.stringify(snapshot));
 return s;
};
try{
 let p=await load();
 await keypress(p,'b');await record(p,'buildings','00-book');
 assert.equal(await p.locator('.folio-wrap:visible').count(),0);await p.keyboard.press('Escape');
 await keypress(p,'m');await record(p,'map','01-map');
 assert.equal(await p.locator('.folio-wrap:visible').count(),0);await p.keyboard.press('Escape');
 let seed=await persist(p);assert.equal(seed.rpg.hp,86);
 await p.context().close();
 seed.options.resScale=.5;seed.options.shadows=false;
 seed.layouts.buildings={x:500,y:0,w:290,h:360};
 for(const z of seed.pz.zombies){z.x=z.z=z.homeX=z.homeZ=10000;}
 Object.assign(seed.pz.parts.torso,{hp:55,wound:'laceration',bandaged:false});
 Object.assign(seed.pz.parts.rightLeg,{hp:68,wound:'scratch',bandaged:false});
 p=await load(seed);
 await keypress(p,'b');await record(p,'buildings','02-book-two');
 const wrap1=p.locator('[data-win=buildings] [data-folio-bandage=torso]');
 await wrap1.focus();await p.keyboard.press('Space');
 const queue=p.locator('#queue:not(.hidden) #qname');
 await queue.waitFor();console.log('action',await queue.innerText());assert.ok((await queue.innerText()).includes('包扎止血'));
 assert.equal(await p.locator('[data-win=buildings]').isVisible(),false);
 await p.locator('#queue.hidden').waitFor({state:'attached'});
 const next=await persist(p);
 assert.equal(next.pz.parts.torso.bandaged,true);assert.equal(next.pz.parts.rightLeg.bandaged,false);
 assert.equal(seed.rpg.inventory.bandage-next.rpg.inventory.bandage,1);
 assert.equal(seed.rpg.inventory.medkit,next.rpg.inventory.medkit);
 assert.equal(next.player.meters,0);
 await p.keyboard.press('Escape');await keypress(p,'m');await record(p,'map','03-map-leg');
 await p.locator('[data-win=map] [data-folio-bandage=rightLeg]').click();await queue.waitFor();
 await p.locator('#queue.hidden').waitFor({state:'attached'});
 const last=await persist(p);assert.equal(last.pz.parts.rightLeg.bandaged,true);
 assert.equal(seed.rpg.inventory.bandage-last.rpg.inventory.bandage,2);
 assert.equal(seed.rpg.inventory.medkit,last.rpg.inventory.medkit);
 assert.equal(last.player.meters,0);
 await p.keyboard.press('Escape');await keypress(p,'m');await record(p,'map','04-map-clear');
 assert.equal(await p.locator('.folio-wrap:visible').count(),0);
 await p.context().close();
 assert.deepEqual(errors,[]);
}finally{
 await writeFile(resolve(out,'route.json'),JSON.stringify({proof,errors},null,2));
 await browser.close();
}
