// Run against a local production preview. Uses only the stock game UI; no debug API.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const url=new URL(process.argv[2]??'http://127.0.0.1:4173/');
assert.ok(['localhost','127.0.0.1','[::1]'].includes(url.hostname)&&!url.search);
const out=resolve(process.argv[3]??'output/r277-lamp-sight');
await mkdir(out,{recursive:true});
const pw=await import(process.env.PLAYWRIGHT_MODULE?pathToFileURL(resolve(process.env.PLAYWRIGHT_MODULE)).href:'playwright');
const browser=await (pw.chromium??pw.default.chromium).launch({
 executablePath:process.env.CHROMIUM_PATH,headless:true,
 args:process.env.EMBER_SWIFTSHADER?['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']:[],
});
const key='ember-campus-r277-v1',errors=[],results=[];
const settle=p=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
const card=(p,phase)=>p.locator('#grid-task[data-phase='+phase+']').waitFor({state:'visible',timeout:60000});
const shot=(p,name)=>p.screenshot({path:resolve(out,name+'.png'),timeout:90000});
async function load(p,button){
 await p.goto(url.href,{waitUntil:'domcontentloaded',timeout:90000});
 await p.waitForFunction(()=>document.querySelector('#loading.hidden'),null,{timeout:180000});
 await p.locator(button).click();
 await p.locator('#start-screen').waitFor({state:'hidden'});
 await p.locator('#world').focus();
}
async function view(p,bearing){
 await p.locator('[data-view=follow]').click();
 await p.locator('[data-angle=dimetric]').click();
 for(let i=0;i<4&&(await p.locator('#camera-bearing').innerText())!==bearing;i++)await p.locator('#camera-quarter-turn').click();
 assert.equal(await p.locator('#camera-bearing').innerText(),bearing);
 await p.locator('#world').focus();await settle(p);
}
// Independently project from the existing world-space cabinet plaque. Orthographic
// translation affects the plaque and the lamp identically, at the tested follow zoom.
async function observe(p){
 return p.evaluate(key=>{
  const q=s=>document.querySelector(s),disk=JSON.parse(localStorage.getItem(key));
  const angle=q('#camera-bearing').innerText,a=parseFloat(angle)*Math.PI/180,k=innerHeight/86,t=Math.PI/6;
  const dx=.2*(2306.5-2032),dz=.2*(985-916)+2.4,dy=8.18-5.65,tag=q('#grid-site-label');
  const x=parseFloat(tag.style.left)+k*(Math.cos(a)*dx-Math.sin(a)*dz);
  const y=parseFloat(tag.style.top)-k*(-Math.sin(a)*Math.sin(t)*dx+Math.cos(t)*dy-Math.cos(a)*Math.sin(t)*dz);
  return {angle,x,y,top:document.elementFromPoint(x,y)?.closest('[id]')?.id??null,hero:[disk.player.x,disk.player.z],
   record:disk.gridService??null,bag:disk.bag.map(i=>[i.type,i.qty]),work:q('#qname').textContent,queue:q('#qnext').textContent,
   receipts:disk.logs.filter(l=>l.text==='东站馈线已接通，检修步道的路灯亮了。').length,
   ecg:!!q('.ecg-box')?.getClientRects().length,visible:!!q('[data-grid-lamp]')?.getClientRects().length};
 },key);
}
let ctx;
try{
 ctx=await browser.newContext();let p=await ctx.newPage();
 await load(p,'#btn-newgame');await card(p,'unpowered');assert.equal(await p.locator('[data-grid-lamp]').isVisible(),false);
 const fresh=await p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);await ctx.close();ctx=null;
 for(const [width,height] of [[1160,690],[854,480]]){
  const iso=structuredClone(fresh);[iso.player.x,iso.player.z]=[153.15,-78.432];
  ctx=await browser.newContext({viewport:{width,height},deviceScaleFactor:1});
  await ctx.addInitScript(({key,iso})=>{
   if(!sessionStorage.getItem('seeded')){localStorage.setItem(key,JSON.stringify(iso));sessionStorage.setItem('seeded','1');}
  },{key,iso});
  p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));
  await load(p,'#btn-continue');await card(p,'near');
  assert.equal(await p.evaluate(()=>typeof window.EMBER),'undefined');
  await view(p,'135°');const dark=await observe(p);assert.equal(dark.visible,false);await shot(p,width+'-01-dark');
  await p.keyboard.press('e');await card(p,'restored');await settle(p);const fed=await observe(p);
  assert.equal(fed.visible,true);assert.equal(fed.receipts,1);assert.deepEqual([dark.x,dark.y],[fed.x,fed.y]);await shot(p,width+'-02-fed');
  await p.locator('[data-grid-lamp]').click();await settle(p);const focus=await observe(p);
  assert.equal(focus.top,'world');assert.equal(focus.angle,'135°');assert.equal(focus.ecg,true);
  for(const k of ['hero','bag','record','work','queue','receipts'])assert.deepEqual(focus[k],fed[k]);
  await shot(p,width+'-03-sight');
  await view(p,'045°');const old=await observe(p);await p.locator('[data-grid-lamp]').click();await settle(p);
  const control=await observe(p);assert.equal(control.top,'world');assert.equal(control.angle,'045°');
  if(width===1160)assert.deepEqual([old.x,old.y],[control.x,control.y]);
  await load(p,'#btn-continue');await card(p,'restored');await view(p,'135°');
  await p.locator('[data-grid-lamp]').click();await settle(p);const reopened=await observe(p);
  assert.equal(reopened.top,'world');assert.equal(reopened.receipts,1);assert.deepEqual(reopened.hero,focus.hero);
  await shot(p,width+'-04-reopened');results.push({width,height,dark,fed,focus,control,reopened});
  await ctx.close();ctx=null;
 }
 assert.deepEqual(errors,[]);console.log('R277: local lamp sight, two stock viewports, 135° and 045° passed');
}finally{
 await writeFile(resolve(out,'lamp-sight.json'),JSON.stringify({results,errors},null,2)+'\n');
 if(ctx)await ctx.close();await browser.close();
}
