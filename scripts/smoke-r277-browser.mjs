import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const preview=new URL(process.argv[2]??'http://127.0.0.1:4173/');
assert.ok(['127.0.0.1','localhost','[::1]'].includes(preview.hostname),'Use an isolated local production preview.');
preview.search='?campus=legacy&debug=1&autostart=1';
const outDir=resolve(process.argv[3]??'output/r277-browser-smoke');
const source=process.env.PLAYWRIGHT_MODULE;
const playwright=await import(source?pathToFileURL(resolve(source)).href:'playwright');
const chromium=playwright.chromium??playwright.default?.chromium;
const browser=await chromium.launch({
  executablePath:process.env.CHROMIUM_PATH,
  args:process.env.EMBER_SWIFTSHADER?['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']:[],
  headless:true,
});
await mkdir(outDir,{recursive:true});
const report={browser:browser.version(),responses:{},views:[],pageErrors:[]};
try{
  const ctx=await browser.newContext({viewport:{width:1280,height:720},deviceScaleFactor:1,locale:'zh-CN'});
  const page=await ctx.newPage();
  page.on('pageerror',e=>report.pageErrors.push(e.message));
  page.on('response',response=>{
    const pathname=new URL(response.url()).pathname;
    if(/\/(ground-patch\.(png|json)|ember-campus-rebuilt\.glb)$/.test(pathname)){
      report.responses[pathname.split('/').at(-1)]={status:response.status(),bytes:Number(response.headers()['content-length'])};
    }
  });
  await page.goto(preview.href,{waitUntil:'domcontentloaded',timeout:90000});
  await page.waitForFunction(()=>window.EMBER?.ready===true,{},{timeout:150000});
  assert.equal(report.responses['ground-patch.png']?.status,200);
  assert.equal(report.responses['ground-patch.png']?.bytes,19368);
  assert.equal(report.responses['ground-patch.json']?.status,200);
  assert.equal(report.responses['ember-campus-rebuilt.glb']?.bytes,39471100);
  const run=await page.evaluate(()=>{
    const {rig,renderer,state,project,layout}=window.EMBER;
    const terrain=renderer.terrain;
    if(!terrain||!renderer.gl)throw Error('The shipped material must be active in the original WebGL game.');
    const initialPlayer=[state.player.x,state.player.z],nav={...layout.navigation};
    const gl=renderer.gl,c=renderer.canvas;
    const raw=()=>{
      const b=new Uint8Array(c.width*c.height*4);
      gl.readPixels(0,0,c.width,c.height,gl.RGBA,gl.UNSIGNED_BYTE,b);
      return b;
    };
    const changed=(before,after,projectedBox)=>{
      let count=0,outside=0,minX=c.width,minY=c.height,maxX=0,maxY=0;
      for(let i=0;i<before.length;i+=4){
        if(before[i]===after[i]&&before[i+1]===after[i+1]&&before[i+2]===after[i+2])continue;
        const p=i/4,x=p%c.width,y=c.height-1-Math.floor(p/c.width);
        count++;
        minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y);
        if(x<projectedBox[0]||y<projectedBox[1]||x>projectedBox[2]||y>projectedBox[3])outside++;
      }
      return {count,outside,bbox:[minX,minY,maxX,maxY]};
    };
    const camera=rig.target.slice(),oldHeight=rig.height,follow=rig.follow,yaw=rig.yaw,pitch=rig.pitch;
    const [x0,z0,x1,z1]=terrain.bounds;
    const views=[];
    rig.target=[(x0+x1)/2,3.25,475];
    rig.height=51;
    rig.follow=false;
    for(const angle of ['north','045','135','225','315']){
      if(angle==='north')rig.setAnglePreset('north');
      else if(angle==='045')rig.setAnglePreset('dimetric');
      else rig.turnDimetric();
      const mode=[rig.yaw,rig.pitch];
      const frames=angle==='north'||angle==='045'||angle==='135';
      try {
        // Render both samples synchronously before the next simulation tick.
        // This mutates the isolated render fixture only, not real user data.
        renderer.terrain=null;
        renderer.render();
        const before=raw(),beforePng=frames?c.toDataURL('image/png'):null;
        renderer.terrain=terrain;
        renderer.render();
        const after=raw(),afterPng=frames?c.toDataURL('image/png'):null;
        const all=[];
        for(const x of [x0,x1])for(const z of [z0,z1])for(const y of [2.97,3.23])all.push(project([x,y,z]));
        const sx=c.width/c.clientWidth,sy=c.height/c.clientHeight;
        const projectedBox=[Math.min(...all.map(p=>p.x))*sx-2,Math.min(...all.map(p=>p.y))*sy-2,
          Math.max(...all.map(p=>p.x))*sx+2,Math.max(...all.map(p=>p.y))*sy+2];
        views.push({angle,mode,...changed(before,after,projectedBox),beforePng,afterPng,webglError:gl.getError()});
      } finally {renderer.terrain=terrain;}
    }
    // The existing render scene is the only recipient. The field simulation,
    // stairs and indoor models do not share the campus model identity.
    const model=renderer.model;
    const mask={
      initLoaded:terrain.width===237&&terrain.height===48,
      lighting:renderer.lightness,
      playerUnchanged:state.player.x===initialPlayer[0]&&state.player.z===initialPlayer[1],
      navUnchanged:JSON.stringify(nav)===JSON.stringify(layout.navigation),
      defaultOutdoor:model===renderer.outdoorModel,
      dimensions:[c.width,c.height],
      terrainBounds:terrain.bounds,
    };
    Object.assign(rig,{target:camera,height:oldHeight,follow,yaw,pitch});
    rig.update();
    renderer.render();
    return {mask,views};
  });
  report.mask=run.mask;
  const png=uri=>Buffer.from(uri.split(',')[1],'base64');
  for(const view of run.views){
    const {beforePng,afterPng,...statistics}=view;
    report.views.push(statistics);
    if(beforePng){
      const angle=view.angle;
      await writeFile(resolve(outDir,angle+'-before.png'),png(beforePng));
      await writeFile(resolve(outDir,angle+'-after.png'),png(afterPng));
    }
  }
  assert.ok(run.mask.initLoaded&&run.mask.defaultOutdoor&&run.mask.playerUnchanged&&run.mask.navUnchanged);
  for(const view of report.views){
    assert.equal(view.webglError,0,view.angle);
    assert.equal(view.outside,0,view.angle);
    assert.ok(view.count>40,view.angle+': the material is not visible');
  }
  assert.deepEqual(report.pageErrors,[]);
  report.result='PASS';
} catch(e) {
  report.failure=e.stack;
  process.exitCode=1;
} finally{
  await writeFile(resolve(outDir,'r277-production-smoke.json'),JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify(report,null,2));
  await browser.close();
}
