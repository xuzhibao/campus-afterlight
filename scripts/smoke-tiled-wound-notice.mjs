import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const url=new URL(process.argv[2]??'http://127.0.0.1:4173/');
assert.ok(['127.0.0.1','localhost','[::1]'].includes(url.hostname)&&!url.search);
const out=resolve(process.argv[3]??'output/r277-wound-notice');await mkdir(out,{recursive:true});
const module=await import(process.env.PLAYWRIGHT_MODULE?pathToFileURL(resolve(process.env.PLAYWRIGHT_MODULE)).href:'playwright');
const browser=await (module.chromium??module.default.chromium).launch({
 executablePath:process.env.CHROMIUM_PATH,args:process.env.EMBER_SWIFTSHADER?
 ['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--num-raster-threads=1']:[]
});
const key='ember-campus-r277-v1',notice='#wound-notice',wound='[data-bandage-part="rightArm"]';
const log={screen:{},events:{},errors:[],bundles:[]};
const record=()=>writeFile(resolve(out,'run.json'),JSON.stringify(log,null,2)+'\n');
let ctx,page;
async function start(seed) {
 ctx=await browser.newContext({viewport:{width:1160,height:690},deviceScaleFactor:1,locale:'zh-CN'});
 if(seed)await ctx.addInitScript(([k,s])=>{if(!sessionStorage.getItem('medical-seeded')){localStorage.setItem(k,JSON.stringify(s));sessionStorage.setItem('medical-seeded','1');}},[key,seed]);
 page=await ctx.newPage();page.setDefaultTimeout(120000);page.on('pageerror',e=>log.errors.push(String(e)));
 page.on('response',r=>{const path=new URL(r.url()).pathname;if(/\/main-[^/]+\.js$/.test(path)&&!log.bundles.includes(path))log.bundles.push(path);});
 await page.goto(url.href,{waitUntil:'domcontentloaded'});
 await page.locator('#loading.hidden').waitFor({state:'attached'});
 assert.equal(await page.evaluate(()=>typeof window.EMBER),'undefined');
 await page.locator(seed?'#btn-continue':'#btn-newgame').click();
 await page.locator('#start-screen.hidden').waitFor({state:'attached'});
}
async function save(label) {
 // Escape folds the chart before bringing up the normal pause menu.
 for(let i=0;i<4&&!await page.locator('#pm-save').isVisible();i++)await page.keyboard.press('Escape');
 await page.locator('#pm-save').click();
 const snap=await page.evaluate(k=>{const s=JSON.parse(localStorage.getItem(k));const quantity=id=>s.bag.filter(i=>i.type===id).reduce((n,i)=>n+i.qty,0);
  return {meters:s.player.meters,position:[s.player.x,s.player.z],bandages:quantity('bandage'),kits:quantity('medkit'),arm:s.pz.parts.rightArm.bandaged,hp:s.rpg.hp};
 },key);
 await page.keyboard.press('Escape');log.events[label]=snap;await record();return snap;
}
async function sample() {
 return page.evaluate(()=>{const probe=el=>{const r=el.getBoundingClientRect();let n=0,hit=0;
  for(let y=r.top+2;y<r.bottom-1;y+=4)for(let x=r.left+2;x<r.right-1;x+=4){n++;if(el.contains(document.elementFromPoint(x,y)))hit++;}
  return {label:el.innerText,box:[r.x,r.y,r.width,r.height],hit,n};
 };return {notice:probe(document.querySelector('#wound-notice')),work:[...document.querySelectorAll('#quest-tracker button')].filter(e=>e.offsetWidth).map(probe)};
 });
}
async function pointAt(sel){
 const [x,y]=await page.locator(sel).evaluate(el=>{const b=el.getBoundingClientRect(),x=b.left+b.width/2,y=b.top+b.height/2;return el.contains(document.elementFromPoint(x,y))?[x,y]:[];});
 assert.ok(Number.isFinite(x)&&Number.isFinite(y),sel+' accessible at its native center');
 await page.mouse.click(x,y);
}
async function inspectChart(label, expected){
 const card=await page.locator('#wound-chart').evaluate(el=>{
  const rect=el.getBoundingClientRect(),sheet=el.querySelector('.chart-sheet');
  return {box:[rect.left,rect.top,rect.right,rect.bottom],
   inBounds:rect.left>=0 && rect.top>=0 && rect.bottom<=innerHeight && rect.right<=innerWidth,
   scroll:sheet.scrollHeight-sheet.clientHeight,sites:sheet.querySelectorAll('[data-site]').length,
   report:sheet.querySelector('.chart-report').textContent,life:sheet.querySelector('.pulse-line b').textContent,
   treatment:sheet.querySelector('#treat,.chart-order').textContent};
 });
 log.events[label]=card;await record();
 await page.screenshot({path:resolve(out,label+'.png')});
 assert.equal(card.sites,6);assert.equal(card.inBounds,true);assert.equal(card.scroll,0);
 assert.match(card.report,expected);return card;
}
try{
 await start(null);
 const seed=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
 assert.equal(await page.locator(notice).isHidden(),true);
 assert.equal(seed.pz.parts.leftArm.bandaged,true);assert.equal(seed.rpg.hp,86);
 await page.setViewportSize({width:854,height:480});
 await page.locator('#world').focus();await page.keyboard.press('c');
 const first=await inspectChart('fresh-854',/^左臂已包扎 · 无出血$/);
 assert.equal(first.life,'86 / 100');assert.match(first.treatment,/\[5\] 急救包/);
 assert.equal(await page.locator('[data-site=leftArm] button:enabled').count(),0);
 await page.setViewportSize({width:1366,height:768});
 await inspectChart('fresh-1366',/^左臂已包扎 · 无出血$/);
 await page.setViewportSize({width:854,height:480});await page.keyboard.press('5');
 await page.waitForFunction(()=>document.querySelector('#hotbar [data-use=medkit]').classList.contains('empty-slot'));
 const healed=await save('used-kit');
 assert.equal(healed.kits,0);assert.equal(healed.hp,100);assert.equal(healed.bandages,4);
 await ctx.close();
 Object.assign(seed.pz.parts.rightArm,{wound:'scratch',hp:77,bandaged:false,infection:0});
 Object.assign(seed.options,{shadows:false,resScale:.5,sound:false});seed.rpg.savedAt=Date.now();
 await start(seed);await page.locator(notice).waitFor({state:'visible'});
 const initial=await save('active');
 assert.equal(initial.arm,false);
 for(const [width,height] of [[854,480],[1440,900],[1160,690]]){
  await page.setViewportSize({width,height});
  const info=log.screen[width]=await sample();await record();
  for(const target of [info.notice,...info.work])assert.ok(target.n>0&&target.n===target.hit,target.label+' at '+width);
  assert.match(info.notice.label,/流血不止/);assert.match(info.notice.label,/右臂/);
  assert.equal(await page.locator('#moodlerail .moodle-badge[title^="流血不止"]').count(),0);
  if(width===854){await page.locator('#world').focus();await page.keyboard.press('c');}
  else if(width===1440){await page.locator('#world').focus();let tabs=0;
   while(tabs<80&&!await page.locator(notice).evaluate(el=>el===document.activeElement)){await page.keyboard.press('Tab');tabs++;}
   assert.ok(tabs<80);info.tabs=tabs;await page.keyboard.press('Space');
  }else await pointAt(notice);
  await page.waitForFunction(sel=>document.activeElement.matches(sel),wound);
  await page.waitForTimeout(1400);
  info.retained=await page.evaluate(sel=>{const el=document.querySelector(sel),r=el.getBoundingClientRect();
   return {focus:document.activeElement===el,visible:el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)),sheetY:el.closest('.sheet').scrollTop};
  },wound);await record();assert.ok(info.retained.focus&&info.retained.visible);
  if(width===854){
   const active=await inspectChart('open-854',/^右臂流血中 · 先包扎$/);
   assert.match(active.treatment,/包扎用量 · 绷带 ×1/);
  }
  await page.keyboard.press('c');
 }
 const inspected=await save('inspected');assert.equal(inspected.bandages,initial.bandages);assert.equal(inspected.arm,false);
 await page.locator('#world').focus();await page.keyboard.press('4');
 await page.waitForFunction(n=>document.querySelector('#hotbar [data-use=bandage] .slot-cnt').textContent===String(n),initial.bandages-1);
 const quick=await save('quick-slot');assert.equal(quick.arm,false);assert.equal(await page.locator(notice).isVisible(),true);
 await page.keyboard.press('c');await pointAt(wound);
 await page.waitForFunction(()=>!document.querySelector('#queue').classList.contains('hidden')&&document.querySelector('#qname').innerText.includes('包扎'));
 await page.keyboard.press('c');await pointAt('#stopq');await page.waitForFunction(()=>document.querySelector('#queue').classList.contains('hidden'));
 const interrupted=await save('interrupted');assert.equal(interrupted.arm,false);assert.equal(interrupted.bandages,quick.bandages);
 await page.keyboard.press('c');await page.keyboard.press('Enter');
 await page.waitForFunction(()=>!document.querySelector('#queue').classList.contains('hidden')&&document.querySelector('#qname').innerText.includes('包扎'));
 // The six-second field action advances in game time, including on software rasterizers.
 await page.locator(notice).waitFor({state:'hidden',timeout:process.env.EMBER_SWIFTSHADER?360000:30000});
 await inspectChart('dressed-chart',/无出血/);
 await page.keyboard.press('c');const treated=await save('dressed');assert.equal(treated.arm,true);
 assert.equal(treated.bandages+treated.kits,interrupted.bandages+interrupted.kits-1);
 assert.equal(treated.meters,initial.meters);assert.deepEqual(treated.position,initial.position);
 await page.reload({waitUntil:'domcontentloaded'});await page.locator('#loading.hidden').waitFor({state:'attached'});await page.locator('#btn-continue').click();await page.locator('#start-screen.hidden').waitFor({state:'attached'});
 assert.equal(await page.locator(notice).isHidden(),true);
 const back=await save('continued');assert.equal(back.arm,true);assert.equal(back.bandages,treated.bandages);assert.equal(back.kits,treated.kits);
 assert.deepEqual(log.errors,[]);log.passed=true;await record();console.log('Wound notice, field dressing and resume passed.');
}finally{await record();await browser.close();}
