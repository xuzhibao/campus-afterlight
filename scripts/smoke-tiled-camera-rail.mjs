// Run against the local production preview. Fresh profile at each viewport; only ordinary game controls.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const url=new URL(process.argv[2]??'http://127.0.0.1:4173/');
assert.ok(['localhost','127.0.0.1','[::1]'].includes(url.hostname)&&!url.search);
const out=resolve(process.argv[3]??'output/r277-camera-rail');
await mkdir(out,{recursive:true});
const pw=await import(process.env.PLAYWRIGHT_MODULE?pathToFileURL(resolve(process.env.PLAYWRIGHT_MODULE)).href:'playwright');
const browser=await (pw.chromium??pw.default.chromium).launch({executablePath:process.env.CHROMIUM_PATH,headless:true,
 args:process.env.EMBER_SWIFTSHADER?['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']:[]});
const results=[],errors=[],chunks=new Set();
const key='ember-campus-r277-v1';
const hero=p=>p.evaluate(k=>{const s=JSON.parse(localStorage.getItem(k));return {x:s.player.x,z:s.player.z,meters:s.player.meters};},key);
const selected=p=>p.locator('#views [aria-pressed=true].active').getAttribute('data-view');
const settle=p=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
const measure=(p,selectors,sweep=[])=>p.evaluate(({selectors,sweep})=>Object.fromEntries(selectors.map(selector=>{
 const e=document.querySelector(selector),b=e.getBoundingClientRect(),x=b.x+b.width/2,y=b.y+b.height/2,ok=(a,b)=>{const top=document.elementFromPoint(a,b);return top===e||e.contains(top);};
 let seen=Number(ok(x,y)),total=1;
 if(sweep.includes(selector))for(let py=Math.ceil(b.top)+1;py<b.bottom-1;py+=2)for(let px=Math.ceil(b.left)+1;px<b.right-1;px+=2){total++;seen+=Number(ok(px,py));}
 let labelFits;
 if(e.matches('#views [data-view]')){
  const text=document.createRange();text.selectNodeContents(e);
  const lines=[...text.getClientRects()].filter(r=>r.width&&r.height);
  labelFits=lines.length===1&&lines[0].left>=b.left&&lines[0].right<=b.right&&lines[0].top>=b.top&&lines[0].bottom<=b.bottom;
 }
 return [selector,{x,y,left:b.left,right:b.right,top:b.top,bottom:b.bottom,centerHit:ok(x,y),seen,total,labelFits}];
})),{selectors,sweep});
const barriers=['#location','#clock','#toolrail','#views','#camera-angles','#bottomhud','#causal-hud','#quest-tracker'];
async function guideClearance(p) {
 const keys=['#tutorial-hud','.watch-hint .tut-step span:first-child','.watch-hint .tut-step span+span','#tut-skip-btn'];
 const short=p.viewportSize().height<=435;
 const tabs=['#toolrail [data-tool=schedule]','#toolrail [data-tool=expedition]'];
 const badge='#moodlerail .moodle-badge:first-child';
 const rect=await measure(p,[...keys,...barriers,...(short?[...tabs,badge,'#moodlerail','#footer']:[])]);
 const slip=rect['#tutorial-hud'];
 for(const k of barriers){
  const box=rect[k];
  assert.ok(slip.right<=box.left||box.right<=slip.left||slip.bottom<=box.top||box.bottom<=slip.top,'guide over '+k);
 }
 for(const k of keys.slice(1)){
  const box=rect[k];
  assert.ok(box.left>=slip.left&&box.right<=slip.right&&box.top>=slip.top&&box.bottom<=slip.bottom&&box.centerHit,'clipped guide: '+k);
 }
 assert.ok(rect['#camera-angles'].bottom<rect['#bottomhud'].top,'camera over survivor');
 if(short){
  const tools=rect['#toolrail'],rail=rect['#moodlerail'],first=rect[badge];
  assert.ok(tools.bottom<rect['#bottomhud'].top,'tool loop over survivor');
  for(const t of tabs)assert.ok(rect[t].bottom<tools.bottom&&rect[t].centerHit,'cut key: '+t);
  assert.ok(first.left>=rail.left&&first.right<=rail.right&&first.top>=rail.top&&first.bottom<=rail.bottom&&first.centerHit,'cut field warning');
  for(const sel of ['#bottomhud','#quest-tracker','#footer']){
   const box=rect[sel];
   assert.ok(rail.right<=box.left||box.right<=rail.left||rail.bottom<=box.top||box.bottom<=rail.top,'warning over '+sel);
  }
 }
 return rect;
}
async function click(p,selector){const r=(await measure(p,[selector]))[selector];assert.equal(r.centerHit,true,selector);await p.mouse.click(r.x,r.y);return r;}
async function checkSelection(p,mode){
 const selector='#views [data-view="'+mode+'"].active[aria-pressed="true"]';
 await p.locator(selector).waitFor({state:'attached',timeout:45000});
 assert.equal(await p.locator('#views [aria-pressed=true]').count(),1);
}
let ctx;
try{
 for(const [width,height] of [[640,360],[720,405],[854,480],[1366,768],[1160,690],[768,480]]) {
  ctx=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,locale:'zh-CN'});
  assert.deepEqual((await ctx.storageState()).origins,[]);
  const p=await ctx.newPage(),r={width,height}; results.push(r);
  const leak=[];p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.text()==='r277-camera-world-pointer')leak.push(m.text());});
  p.on('response',res=>{const file=new URL(res.url()).pathname;if(/\/assets\/main-[^/]+\.(js|css)$/.test(file))chunks.add(file);});
  await p.goto(url.href,{waitUntil:'domcontentloaded',timeout:90000});
  await p.waitForFunction(()=>document.querySelector('#loading.hidden'),null,{timeout:180000});
  if(process.env.EMBER_SWIFTSHADER){
   await click(p,'#btn-start-opt');await p.locator('#opt-resscale').selectOption('0.5');await p.keyboard.press('Escape');
  }
  await click(p,'#btn-newgame');await p.locator('#start-screen').waitFor({state:'hidden'});
  await p.locator('#tutorial-hud:not(.hidden)').waitFor();await settle(p);
  assert.equal(await p.evaluate(()=>typeof window.EMBER),'undefined');
  assert.equal(await p.locator('#quick-scene-sel').isVisible(),false);
  console.log(width+'×'+height+': new game');r.before=await hero(p);assert.equal(r.before.meters,0);
  await p.evaluate(()=>document.querySelector('#world').addEventListener('pointerdown',()=>console.info('r277-camera-world-pointer')));
  const controls=['[data-view=full]','[data-view=south]','[data-view=follow]','[data-angle=north]','[data-angle=dimetric]','#camera-quarter-turn','#tut-skip-btn','#causal-toggle','[data-grid-goal]'];
  const boxes=await measure(p,[...controls,'#views','#camera-angles','#tutorial-hud','#playerlabel'],controls);
  r.hits=Object.fromEntries(controls.map(s=>[s,boxes[s]]));
  for(const s of controls){const info=r.hits[s];assert.equal(info.seen,info.total,s);assert.ok(info.total>0&&info.centerHit,s);if(s.startsWith('[data-view='))assert.ok(info.labelFits,s+' label clipped');}
  const group=boxes['#views'],angles=boxes['#camera-angles'],guide=boxes['#tutorial-hud'];
  assert.ok(group.bottom<angles.top);
  r.guide=await guideClearance(p);
  if(height<=435)assert.ok(guide.bottom<group.top);
  else{
   assert.ok(angles.bottom<guide.top);
   assert.equal(group.left,guide.left);assert.equal(angles.right,guide.right);
  }
  const gap={x:group.x,y:(group.bottom+angles.top)/2};
  r.gap=await p.evaluate(({x,y})=>document.elementFromPoint(x,y)?.id,gap);
  assert.equal(r.gap,'world');
  console.log(width+'×'+height+': hit map verified');await click(p,'[data-view=full]');await checkSelection(p,'full');
  await p.locator('#camera-quarter-turn:disabled').waitFor({state:'attached',timeout:45000});
  // Test all four margins, including the chest and tutorial at 1160x690.
  await p.locator('#playerlabel.atlas-pin').waitFor();
  r.sheetGuide=await guideClearance(p);
  r.sheet=await p.evaluate(()=>{
   const rail=Number(getComputedStyle(document.querySelector('#hud')).getPropertyValue('--atlas-clearance'));
   const tile=Math.min(innerHeight/(120*1.06),(innerWidth-2*rail)/88);
   const x0=innerWidth/2-44*tile,y0=innerHeight/2-60*tile;
   let hits=0,north=0;
   for(let y=0;y<120;y++)for(let x=0;x<88;x++){
    if(document.elementFromPoint(x0+(x+.5)*tile,y0+(y+.5)*tile)?.id==='world'){
     hits++;if(y<30)north++;
    }
   }
   const pin=document.querySelector('#playerlabel').getBoundingClientRect();
   return {hits,north,pinSize:[pin.width,pin.height],tile};
  });
  r.north=r.sheet.north;
  assert.equal(r.north,88*30);assert.equal(r.sheet.hits,88*120);
  assert.deepEqual(r.sheet.pinSize,[13,13]);
  await p.screenshot({path:resolve(out,width+'-00-north.png'),timeout:90000});
  await p.keyboard.press('m');await p.locator('[data-tactical-point]').first().waitFor();
  assert.equal(await p.locator('[data-tactical-point]').count(),6);
  await p.keyboard.press('Escape');await checkSelection(p,'full');
  await click(p,'[data-view=follow]');await checkSelection(p,'follow');r.mouse=await selected(p);
  for(const key of ['Space','Enter']){
   await click(p,'[data-view=south]');await checkSelection(p,'south');await p.keyboard.press('Tab');
   assert.equal(await p.evaluate(()=>document.activeElement?.dataset.view),'follow');
   await p.keyboard.press(key);await checkSelection(p,'follow');r[key]=await selected(p);
  }
  await click(p,'[data-angle=dimetric]');await click(p,'#camera-quarter-turn');
  await p.locator('#camera-bearing').filter({hasText:'135°'}).waitFor({timeout:45000});
  assert.match(await p.locator('#tutorial-hud .watch-hint').textContent(),/点金色路签步行.*到站 E.*急救包 5/);
  r.turnGuide=await guideClearance(p);
  await p.screenshot({path:resolve(out,width+'-01-guide.png'),timeout:90000});
  await click(p,'#tut-skip-btn');await p.locator('#tutorial-hud').waitFor({state:'hidden'});
  await click(p,'[data-view=full]');await checkSelection(p,'full');r.closed=await click(p,'[data-view=follow]');await checkSelection(p,'follow');
  assert.equal(r.closed.seen,r.closed.total);
  await p.locator('#camera-bearing').filter({hasText:'135°'}).waitFor({timeout:45000});
  assert.equal(await p.locator('#playerlabel.atlas-pin').count(),0);
  await p.keyboard.press('Escape');await p.locator('#pm-save').waitFor({state:'visible'});await click(p,'#pm-save');
  r.after=await hero(p);assert.deepEqual(r.after,r.before);assert.deepEqual(leak,[]);r.worldPointer=leak.length;
  assert.ok(!(await p.evaluate(()=>JSON.parse(localStorage.getItem('ember-campus-r277-v1')).pz.tut.active)));
  await p.screenshot({path:resolve(out,width+'-02-guide-closed.png'),timeout:90000});
  await ctx.close();ctx=null;
 }
 assert.deepEqual(errors,[]);assert.equal(chunks.size,2);
}finally{
 await writeFile(resolve(out,'camera-rail.json'),JSON.stringify({chunks:[...chunks],results,errors},null,2)+'\n');
 if(ctx)await ctx.close();await browser.close();
}
console.log('R277: guide open/closed, six camera controls, native keyboard and fixed feet verified in six fresh viewports.');
