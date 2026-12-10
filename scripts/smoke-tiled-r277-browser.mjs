import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const root=new URL(process.argv[2]??'http://127.0.0.1:4173/');
assert.ok(['127.0.0.1','localhost','[::1]'].includes(root.hostname),'Use localhost production preview');
const full=new URL('?debug=1&autostart=1',root);
const out=resolve(process.argv[3]??'output/r277-full-browser');
await mkdir(out,{recursive:true});
const source=process.env.PLAYWRIGHT_MODULE;
const lib=await import(source?pathToFileURL(resolve(source)).href:'playwright');
const chromium=lib.chromium??lib.default?.chromium;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true,args:process.env.EMBER_SWIFTSHADER?
 ['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']:[]});
const report={browser:browser.version(),response:[],errors:[]};
try{
  const context=await browser.newContext({viewport:{width:1366,height:768},deviceScaleFactor:1,locale:'zh-CN'});
  const page=await context.newPage();
  page.on('response',r=>{const p=new URL(r.url()).pathname;if(/tiled-r277|\.glb$/.test(p))report.response.push([p,r.status()]);});
  page.on('pageerror',e=>report.errors.push(e.message));
  const sentinel='archived-campus-bytes-do-not-touch';
  await context.addInitScript(value=>{if(!localStorage.getItem('ember-campus-project-v1'))localStorage.setItem('ember-campus-project-v1',value);},sentinel);
  const ready=async()=>page.waitForFunction(()=>window.EMBER?.ready===true,{},{timeout:150000});
  await page.goto(full.href,{waitUntil:'domcontentloaded',timeout:90000});await ready();
  report.initial=await page.evaluate(()=>{
    const e=window.EMBER;
    return {mapId:e.state.mapId,position:[e.state.player.x,e.state.player.z],start:[e.tiledWorld.start.x,e.tiledWorld.start.z],
      engine:e.renderer.name,rendererKind:e.model.kind,cells:e.nav.grid.length,volumes:e.model.volumeCount,
      sprites:e.model.sourceSpriteCount,worldAssets:Object.keys(e.model.tiledAssets),
      fieldSave:localStorage.getItem('ember-campus-r277-v1'),legacy:localStorage.getItem('ember-campus-project-v1')};
  });
  assert.equal(report.initial.mapId,'ember-campus-r277');
  assert.deepEqual(report.initial.position,report.initial.start);
  assert.equal(report.initial.cells,10560);
  assert.equal(report.initial.volumes,33);
  assert.equal(report.initial.sprites,668);
  assert.ok(report.initial.worldAssets.some(file=>file.includes('ground-material-cafeteria')));
  assert.ok(report.initial.worldAssets.some(file=>file.includes('ground-material-east')));
  assert.equal(report.initial.legacy,sentinel);
  assert.equal(JSON.parse(report.initial.fieldSave).mapId,'ember-campus-r277');
  delete report.initial.fieldSave;
  assert.ok(!report.response.some(([p])=>p.endsWith('.glb')));
  assert.ok(report.response.filter(([p])=>p.includes('tiled-r277')).every(([,code])=>code===200));
  // Use the actual M key and a named district control. Viewing the north district
  // changes only the camera; the role stays at their original start.
  await page.locator('#world').focus();
  await page.keyboard.press('m');
  const depot=page.getByRole('button',{name:'北区物资点',exact:true});
  await depot.click();
  report.map=await page.evaluate(()=>{
    const e=window.EMBER,p=e.tiledWorld.point(356);
    return {target:[e.rig.target[0],e.rig.target[2]],expected:[p.x,p.z],player:[e.state.player.x,e.state.player.z]};
  });
  assert.deepEqual(report.map.target,report.map.expected);
  assert.deepEqual(report.map.player,report.initial.start);
  await page.keyboard.press('Escape');
  const poses=await page.evaluate(()=>{
    const e=window.EMBER,{rig,renderer}=e;
    const b=e.layout.buildings.find(b=>b.id==='dining-01');
    const n=e.tiledWorld.point(356),saved={target:rig.target,height:rig.height,follow:rig.follow,yaw:rig.yaw,pitch:rig.pitch,lastDimetric:rig.lastDimetric};
    const outputs=[];
    const picture=(name)=>{renderer.render();outputs.push({name,source:renderer.canvas.toDataURL('image/png'),yaw:rig.yaw,pitch:rig.pitch,error:renderer.error});};
    e.setView('full');
    picture('campus-north');
    rig.target=[b.x,4,b.z];rig.height=106;rig.follow=false;rig.lastDimetric=0;rig.setAnglePreset('dimetric');
    for(const angle of [45,135,225,315]){picture('canteen-'+angle);rig.turnDimetric();}
    rig.target=[n.x,3.25,n.z];rig.height=158;
    rig.setAnglePreset('dimetric');picture('north-depot-45');
    Object.assign(rig,saved);rig.update();
    return outputs;
  });
  for(const pose of poses){
    assert.equal(pose.error,0,pose.name);
    await writeFile(resolve(out,pose.name+'.png'),Buffer.from(pose.source.split(',')[1],'base64'));
  }
  report.views=poses.map(({source,...info})=>info);
  // Isolated test fixture positions the test role at the attested existing
  // walkway. Both transitions below are executed with native E.
  const approach=await page.evaluate(()=>{
    const e=window.EMBER,b=e.layout.buildings.find(b=>b.id==='dining-01');
    const [x,,z]=b.entrance;
    if(!b.playableInterior||!e.isFree(x,z))throw Error('dining binding is not reachable');
    Object.assign(e.state.player,{x,z});e.setView('follow');
    return [x,z];
  });
  await page.locator('#world').focus();
  await page.keyboard.press('e');
  await page.waitForFunction(()=>window.EMBER?.ui.indoor?.buildingId==='dining-01');
  report.indoor=await page.evaluate(()=>{
    const e=window.EMBER,room=e.ui.indoor,exit=room.props.find(p=>p.kind==='exit');
    if(!exit)throw Error('original room has no exit');
    Object.assign(e.state.player,{x:exit.x,z:exit.z});
    return {buildingId:room.buildingId,room:room.roomMode,sceneChanged:e.renderer.model!==e.model};
  });
  assert.equal(report.indoor.sceneChanged,true);
  await page.keyboard.press('e');
  await page.waitForFunction(()=>!window.EMBER?.ui.indoor);
  report.return=await page.evaluate(()=>{
    const e=window.EMBER;return {pos:[e.state.player.x,e.state.player.z],native:e.renderer.model===e.model,legacy:localStorage.getItem('ember-campus-project-v1')};
  });
  assert.deepEqual(report.return.pos,approach);
  assert.equal(report.return.native,true);
  assert.match(await page.locator('#location').innerText(),/^南区食堂/);
  assert.equal(report.return.legacy,sentinel);
  assert.deepEqual(report.errors,[]);
  assert.ok(!report.response.some(([p])=>p.endsWith('.glb')));
  report.result='PASS';
}catch(e){
  report.failure=e.stack;process.exitCode=1;
}finally{
  await writeFile(resolve(out,'r277-full-production-smoke.json'),JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify(report,null,2));
  await browser.close();
}
