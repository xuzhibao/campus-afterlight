// Inspect the actual launchers in clean browser contexts, including data-URI
// icons. Keep only resource paths, icon ids and the build entry; never a save.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';

const url=new URL(process.argv[2]);
assert.ok(['localhost','127.0.0.1','[::1]'].includes(url.hostname)&&url.pathname==='/'&&!url.search);
const keyByImage=new Map(Object.entries(JSON.parse(await readFile(new URL('../src/ember/icons.json',import.meta.url),'utf8'))).map(([name,value])=>[value,name]));
const pw=await import(process.env.PLAYWRIGHT_MODULE?pathToFileURL(resolve(process.env.PLAYWRIGHT_MODULE)).href:'playwright');
const chromium=pw.chromium??pw.default.chromium;
const launch={headless:true,executablePath:process.env.CHROMIUM_PATH,
 args:process.env.EMBER_SWIFTSHADER?['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']:[]};
const routes=['/','/?campus=legacy'];
if(process.argv.includes('--dungeon'))routes.push('/dungeon.html');
const ledger={pages:{}};
const probe=async pathname=>{
 // An empty profile path requests a disposable disk-backed profile. Private
 // contexts alone miss failures while streaming the two large campus sheets.
 const ctx=await chromium.launchPersistentContext('',{...launch,viewport:{width:1160,height:690},locale:'zh-CN'});
 ledger.browser=ctx.browser().version();
 try{
  const page=await ctx.newPage(),requests=new Set(),entries=new Map(),errors=[],screens={};
  page.setDefaultTimeout(180000);
  page.on('pageerror',error=>errors.push(error.message));
  page.on('requestfailed',r=>errors.push(new URL(r.url()).pathname+':'+r.failure()?.errorText));
  page.on('response',response=>{
   const target=new URL(response.url());
   if(target.protocol==='data:')return;
   if(target.origin!==url.origin||!response.ok())errors.push(target.pathname+':'+response.status());
   else requests.add(target.pathname.slice(1)||'index.html');
   if(/^\/assets\/(main|dungeon)-[^/]+\.js$/.test(target.pathname))entries.set(target.pathname.slice(1),response);
  });
  await page.goto(new URL(pathname,url).href,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.querySelector('#loading.hidden')||document.querySelector('#loadtext')?.textContent.includes('失败'));
  assert.ok(await page.locator('#loading.hidden').count(),await page.locator('#loading').textContent());
  assert.ok(await page.locator('#world').evaluate(el=>!!el.getContext('webgl2')));
  const capture=async label=>{
   const rendered=await page.evaluate(()=>Array.from(new Set(Array.from(document.images)
    .filter(im=>im.currentSrc.startsWith('data:image/png;base64,')&&im.complete&&im.naturalWidth&&im.getClientRects().length&&im.checkVisibility({checkVisibilityCSS:true}))
    .map(im=>im.currentSrc))));
   screens[label]=rendered.map(data=>keyByImage.get(data)).filter(Boolean).sort();
  };
  if(pathname==='/'){
   await page.locator('#btn-newgame').click();
   await page.locator('#grid-task[data-west-phase=slip]').waitFor({state:'visible'});
   await page.locator('#toolrail img').first().evaluate(im=>im.decode());
   await capture('west-start');
   await page.locator('[data-tool=bag]').click();
   await page.locator('[data-win=bag] img:visible').first().waitFor({state:'visible',timeout:18000});
   await page.locator('[data-win=bag] img').evaluateAll(list=>Promise.all(list.map(im=>im.decode())));
   await capture('inventory');
   assert.ok(screens['west-start'].includes('map')&&screens.inventory.includes('medkit'));
   for(const file of ['r277-world.json','art/north-reference.png','art/ground-oblique.png']){
    assert.ok(requests.has('ember-campus/tiled-r277/'+file),file);
   }
   assert.ok(![...requests].some(s=>/\.glb(\.gz)?$|campus-satellite\.webp$|^ember-campus\/icons\//.test(s)));
  }else if(pathname==='/?campus=legacy'){
   assert.ok(requests.has('ember-campus/ember-campus-rebuilt.glb')&&requests.has('assets/campus-meta.json'));
  }else{
   await page.locator('#start-btn').click();
   await page.locator('#world[data-detail="detail"]').waitFor({state:'visible'});
   assert.ok(requests.has('assets/campus.glb.gz')&&requests.has('assets/three-buildings.glb')&&requests.has('assets/campus-detail.glb.gz'));
  }
  assert.deepEqual(errors,[]);
  const entry=await page.locator('script[type=module][src]').first().evaluate(e=>new URL(e.src).pathname.slice(1));
  const sha256=createHash('sha256').update(await entries.get(entry).body()).digest('hex');
  ledger.pages[pathname]={entry,sha256,requests:[...requests].sort(),screens};
  console.log(pathname,entry,screens,[...requests].filter(n=>/\.glb|campus-|icons\//.test(n)));
 }finally{await ctx.close()}
};
for(const path of routes)await probe(path);
await writeFile(process.argv[3],JSON.stringify(ledger,null,2)+'\n',{flag:'wx'});
