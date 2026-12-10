// Use a production preview and an isolated non-debug profile. Run with the
// same PLAYWRIGHT_MODULE / CHROMIUM_PATH options as the other browser checks.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {CameraRig} from '../src/ember/camera-rig.js';
import {worldFromPixel} from '../src/ember/tiled-campus.js';

const url=new URL(process.argv[2]??'http://127.0.0.1:4173/');
assert.ok(['localhost','127.0.0.1','[::1]'].includes(url.hostname)&&!url.search);
const out=resolve(process.argv[3]??'output/r277-ground-orders');
await mkdir(out,{recursive:true});
const pw=await import(process.env.PLAYWRIGHT_MODULE?pathToFileURL(resolve(process.env.PLAYWRIGHT_MODULE)).href:'playwright');
const browser=await (pw.chromium??pw.default.chromium).launch({
 executablePath:process.env.CHROMIUM_PATH,headless:true,
 args:process.env.EMBER_SWIFTSHADER?['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']:[],
});
const key='ember-campus-r277-v1',viewport={width:1160,height:690},results=[],errors=[],bundles=new Set();
let ctx;
async function load(p,button){
 p.on('pageerror',e=>errors.push(e.message));
 p.on('response',r=>{const file=new URL(r.url()).pathname;if(/^\/assets\/main-.*\.js$/.test(file))bundles.add(file);});
 await p.goto(url.href,{waitUntil:'domcontentloaded',timeout:90000});
 await p.locator('#loading.hidden').waitFor({state:'attached',timeout:180000});
 await p.locator(button).click();
 await p.locator('#start-screen').waitFor({state:'hidden',timeout:60000});
 assert.equal(await p.evaluate(()=>typeof window.EMBER),'undefined');
 if(await p.locator('#tut-skip-btn').isVisible())await p.locator('#tut-skip-btn').click();
}
async function settleAt(p,point){
 await p.waitForFunction(({key,point})=>{
  const s=JSON.parse(localStorage.getItem(key)).player;
  return Math.hypot(s.x-point[0],s.z-point[1])<.15&&!document.querySelector('#qname').innerText.includes('选定路点');
 },{key,point},{timeout:180000});
 return p.evaluate(k=>{const {x,z,meters}=JSON.parse(localStorage.getItem(k)).player;return {x,z,meters};},key);
}
try{
 ctx=await browser.newContext({viewport:{width:854,height:480}});let p=await ctx.newPage();await load(p,'#btn-newgame');
 await p.waitForFunction(k=>JSON.parse(localStorage.getItem(k))?.mapId==='ember-campus-r277',key);
 const clean=await p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
 await ctx.close();ctx=null;
 for(const [name,foot,goal,outer,next,turn] of [
  ['07B',[2576,3792],[2420,3792],[2576,3864],[2500,3792],0],
  ['09 west',[1215.85,3676],[1104,3744],[1200,3856],[1133,3728],3],
 ]){
  const profile=structuredClone(clean);[profile.player.x,profile.player.z]=worldFromPixel(...foot);
  profile.options={...profile.options,qaTools:false,resScale:.5,sound:false,shadows:false};
  ctx=await browser.newContext({viewport,deviceScaleFactor:1});
  await ctx.addInitScript(({key,profile})=>{if(!sessionStorage.getItem('seeded')){localStorage.setItem(key,JSON.stringify(profile));sessionStorage.setItem('seeded','1');}},{key,profile});
  p=await ctx.newPage();await load(p,'#btn-continue');
  await p.locator('#world').focus();await p.keyboard.press('m');
  const map=p.locator('[data-win=map] .mapcanvas');await map.waitFor({state:'visible'});
  const rect=await map.boundingBox(),scale=Math.min(rect.width/2816,rect.height/3840);
  const l=rect.x+(rect.width-2816*scale)/2,t=rect.y+(rect.height-3840*scale)/2;
  const aim=[Math.round(l+foot[0]*scale),Math.round(t+foot[1]*scale)];
  await p.mouse.click(...aim);await p.keyboard.press('Escape');await map.waitFor({state:'hidden'});
  await p.locator('[data-angle=dimetric]').click();
  for(let i=0;i<turn;i++)await p.locator('#camera-quarter-turn').click();
  assert.equal(await p.locator('#camera-bearing').innerText(),String(45+90*turn).padStart(3,'0')+'°');
  const r=new CameraRig({clientWidth:viewport.width,clientHeight:viewport.height});
  const [x,z]=worldFromPixel((aim[0]-l)/scale,(aim[1]-t)/scale);
  r.target=[x,4,z];r.height=135;r.lastDimetric=turn;r.setAnglePreset('dimetric');
  async function clickGround(native,button='left'){
   const [x,z]=worldFromPixel(...native), {x:sx,y:sy}=r.project([x,3.25,z]),screen=[Math.round(sx),Math.round(sy)];
   assert.equal(await p.evaluate(([x,y])=>document.elementFromPoint(x,y)?.id,screen),'world');
   const hit=r.ground(...screen);await p.mouse.click(...screen,{button});return [hit[0],hit[2]];
  }
  const wanted=await clickGround(goal);
  await p.waitForFunction(()=>document.querySelector('#qname').innerText.includes('选定路点')&&document.querySelector('#qdetail').innerText.includes('距离'),null,{timeout:60000});
  const off=await clickGround(outer);assert.ok(off[1]>504.8);
  await clickGround(outer,'right');assert.equal(await p.locator('#menu').isVisible(),false);
  const vergeTile=[outer[0],3834],matte=await clickGround(vergeTile);
  assert.ok(matte[1]>=worldFromPixel(0,3828)[1]&&matte[1]<504.8);
  await clickGround(vergeTile,'right');assert.equal(await p.locator('#menu').isVisible(),false);
  const arrived=await settleAt(p,wanted);
  await clickGround(outer);assert.ok(!(await p.locator('#qname').innerText()).includes('选定路点'));
  const replacement=await clickGround(next),moved=await settleAt(p,replacement);
  assert.ok(moved.meters>arrived.meters+1);
  let edge=null;
  if(turn===0){
   // Approach the existing blocked southern row by foot, then lean on it
   // from a diagonal. You may slide along the curb, never through it.
   await p.locator('[data-angle=north]').click();await p.locator('#world').focus();
   await p.keyboard.down('s');
   try{await p.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).player.z>497.5,key,{timeout:60000});}
   finally{await p.keyboard.up('s');}
   await p.locator('[data-angle=dimetric]').click();
   for(let i=0;i<2;i++)await p.locator('#camera-quarter-turn').click();
   assert.equal(await p.locator('#camera-bearing').innerText(),'225°');
   const start=await p.evaluate(k=>JSON.parse(localStorage.getItem(k)).player.x,key);
   await p.locator('#world').focus();await p.keyboard.down('w');
   try{await p.waitForFunction(({k,start})=>JSON.parse(localStorage.getItem(k)).player.x>start+2,{k:key,start},{timeout:60000});}
   finally{await p.keyboard.up('w');}
   edge=await p.evaluate(k=>{const {x,z}=JSON.parse(localStorage.getItem(k)).player;return {x,z};},key);
   assert.ok(edge.z>=497.5&&edge.z<worldFromPixel(0,3808)[1],JSON.stringify(edge));
  }
  results.push({name,foot,wanted,off,matte,arrived,replacement,moved,edge});
  await ctx.close();ctx=null;
 }
 assert.deepEqual(errors,[]);console.log('R277: exterior ground preserves active routes and inside orders at 07B and 09 west');
}finally{
 await writeFile(resolve(out,'ground-orders.json'),JSON.stringify({bundles:[...bundles],results,errors},null,2)+'\n');
 if(ctx)await ctx.close();await browser.close();
}
