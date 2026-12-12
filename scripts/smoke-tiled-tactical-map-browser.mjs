import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const root=new URL(process.argv[2]??'http://127.0.0.1:4173/');
assert.ok(['127.0.0.1','localhost','[::1]'].includes(root.hostname),'Use a local production preview');
const out=resolve(process.argv[3]??'output/r277-tactical-browser');
await mkdir(out,{recursive:true});
const harness=process.env.PLAYWRIGHT_MODULE;
const lib=await import(harness?pathToFileURL(resolve(harness)).href:'playwright');
const browser=await (lib.chromium??lib.default.chromium).launch({executablePath:process.env.CHROMIUM_PATH,headless:true,args:process.env.EMBER_SWIFTSHADER?
 ['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']:[]});
const sizes=[[1160,690],[1366,768],[1440,900]];
const report={browser:browser.version(),cases:[]};
const scope='[data-win=map]',keys='[data-tactical-point]';
const near=(a,b)=>Math.abs(a-b)<.001;
try{
 for(const [width,height] of sizes){
  const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,locale:'zh-CN'});
  const p=await context.newPage(),errors=[],net=[];
  p.on('pageerror',err=>errors.push(err.message));
  p.on('response',r=>net.push([new URL(r.url()).pathname,r.status()]));
  const pass={viewport:[width,height],mouse:[],keyboard:[]};report.cases.push(pass);
  try{
   await p.goto(new URL('?debug=1&autostart=1',root).href,{waitUntil:'domcontentloaded',timeout:90000});
   await p.waitForFunction(()=>window.EMBER?.ready===true,{},{timeout:150000});
   // Released display setting / SwiftShader: lower sampling to keep active
   // browser input responsive. The DOM geometry and camera maths are untouched.
   if(process.env.EMBER_SWIFTSHADER)await p.evaluate(()=>{
    EMBER.renderer.resScale=.5;EMBER.renderer.shadows=false;
   });
   const state=()=>p.evaluate(()=>({
    hero:[EMBER.state.player.x,EMBER.state.player.z,EMBER.state.player.meters],
    target:EMBER.rig.target.slice(),follow:EMBER.rig.follow,path:EMBER.ui.path.length,
    focus:document.activeElement?.dataset.tacticalPoint??document.activeElement?.id,
    scene:EMBER.renderer.model.kind,
    pressed:[...document.querySelectorAll('#views [aria-pressed=true]')].map(e=>e.dataset.view),
    lit:[...document.querySelectorAll('#views button.active')].map(e=>e.dataset.view)
   }));
   const assertView=(s,mode)=>{
    assert.equal(s.follow,mode==='follow');
    assert.deepEqual(s.pressed,mode?[mode]:[]);
    assert.deepEqual(s.lit,s.pressed);
   };
   await p.getByRole('button',{name:'跟随',exact:true}).click();
   await p.locator('#world').focus();
   const original=await state();
   assertView(original,'follow');
   pass.manuallyDetached=[];
   const cx=Math.round(width*.53),cy=Math.round(height*.57);
   for(const button of ['middle','left']){
    await p.mouse.move(cx,cy);await p.mouse.down({button});
    await p.mouse.move(cx+3,cy-3);assertView(await state(),'follow');
    await p.mouse.move(cx+26,cy-16);await p.mouse.up({button});
    const detached=await state();assertView(detached,null);
    assert.deepEqual(detached.hero,original.hero);assert.equal(detached.path,original.path);
    if(button==='left')assert.notDeepEqual(detached.target,original.target);
    await p.getByRole('button',{name:'跟随',exact:true}).click();
    assertView(await state(),'follow');await p.locator('#world').focus();
    pass.manuallyDetached.push(button);
   }
   await p.keyboard.press('m');
   await p.locator(scope+' .tactical-map-dock').waitFor({state:'visible'});
   assert.equal((await state()).focus,'351');
   assertView(await state(),'follow');
   const pins=await p.evaluate(()=>EMBER.tiledWorld.tactical.map(q=>({id:q.id,name:q.name,world:[q.x,q.z]})));
   assert.deepEqual(pins.map(q=>q.id),[351,352,353,354,355,356]);
   for(const pin of pins){
    const button=p.getByRole('button',{name:pin.name,exact:true});
    const hit=await button.evaluate(el=>{
     const r=el.getBoundingClientRect(),x=Math.round((r.left+r.right)/2),y=Math.round((r.top+r.bottom)/2);
     const visible=(a,b)=>document.elementFromPoint(a,b)?.closest('[data-tactical-point]')===el;
     return {x,y,w:r.width,h:r.height,hit:visible(x,y),
      corners:[[r.left+5,r.top+5],[r.right-5,r.top+5],[r.left+5,r.bottom-5],[r.right-5,r.bottom-5]].every(([a,b])=>visible(a,b))};
    });
    assert.ok(hit.hit&&hit.corners&&hit.h>=32&&hit.w>=75,JSON.stringify(hit));
    await p.mouse.click(hit.x,hit.y);
    const s=await state();
    assert.ok(near(s.target[0],pin.world[0])&&near(s.target[2],pin.world[1]),pin.name);
    assert.deepEqual(s.hero,original.hero);assert.equal(s.path,original.path);assertView(s,null);
    pass.mouse.push([pin.id,hit.x,hit.y]);
   }
   // Image and interactive hit area have the same physically centered rectangle.
   const box=await p.locator(scope+' .mapcanvas').boundingBox();
   const ratio=Math.min(box.width/2816, box.height/3840);
   const bleed=(box.width-2816*ratio)/2;
   const bleedY=(box.height-3840*ratio)/2;
   assert.ok(bleed>16||bleedY>16);
   await p.keyboard.press('Escape');
   await p.getByRole('button',{name:'跟随',exact:true}).click();
   await p.locator('#world').focus();await p.keyboard.press('m');
   const targetBefore=(await state()).target;assertView(await state(),'follow');
   await p.mouse.click(Math.round(box.x+(bleed>16?5:box.width/2)),Math.round(box.y+(bleed>16?box.height/2:5)));
   assert.deepEqual((await state()).target,targetBefore);
   assertView(await state(),'follow');
   const ix=Math.round(box.x+bleed+2816*ratio*.54),iy=Math.round(box.y+bleedY+3840*ratio*.57);
   await p.mouse.click(ix,iy);
   const s=await state();
   assert.ok(near(s.target[0],-253.25+(ix-box.x-bleed)/ratio*.2));
   assert.ok(near(s.target[2],-263.2+(iy-box.y-bleedY)/ratio*.2));
   assert.deepEqual(s.hero,original.hero);assert.equal(s.path,original.path);
   assertView(s,null);
   pass.inset={gutterInert:true,positionMapped:true};
   await p.keyboard.press('Escape');assert.equal((await state()).focus,'world');
   await p.getByRole('button',{name:'跟随',exact:true}).focus();
   await p.keyboard.press('Enter');assertView(await state(),'follow');
   await p.locator('#world').focus();
   await p.keyboard.press('m');
   for(const [index,pin] of pins.entries()){
    if(index)await p.keyboard.press('Tab');
    assert.equal((await state()).focus,String(pin.id));
    await p.keyboard.press(index%2?'Enter':'Space');
    const s=await state();
    assert.ok(near(s.target[0],pin.world[0])&&near(s.target[2],pin.world[1]));
    assert.deepEqual(s.hero,original.hero);assert.equal(s.path,original.path);
    assert.equal(s.focus,String(pin.id));assertView(s,null);
    pass.keyboard.push([pin.id,index%2?'Enter':'Space']);
   }
   await p.screenshot({path:resolve(out,`map-${width}x${height}.png`),timeout:120000});
   await p.keyboard.press('Escape');assert.equal((await state()).focus,'world');
   assert.equal(await p.locator(scope).isVisible(),false);
   assert.deepEqual(errors,[]);
   pass.roleStable=true;pass.focusRestored=true;
   assert.ok(net.some(x=>x[0].endsWith('/r277-world.json')&&x[1]===200));
   assert.ok(!net.some(x=>x[0].endsWith('ember-campus-rebuilt.glb')));
   pass.chunk=net.find(x=>/\/assets\/main-[^/]+\.js$/.test(x[0]))?.[0];
  }finally{await context.close();}
 }
 report.result='PASS';
}catch(e){report.failure=e.stack;process.exitCode=1;}
finally{await writeFile(resolve(out,'tactical-map-smoke.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));await browser.close();}
