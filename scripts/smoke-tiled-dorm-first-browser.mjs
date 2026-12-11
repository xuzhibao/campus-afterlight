import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const [before,after]=process.argv.slice(2,4).map(s=>new URL(s));
const out=resolve(process.argv[4]??'output/r277-dorm-first-browser');
for (const url of [before,after]) assert.ok(['127.0.0.1','localhost','[::1]'].includes(url.hostname));
await mkdir(out,{recursive:true});
const specifier=process.env.PLAYWRIGHT_MODULE;
const {chromium}=await import(specifier?pathToFileURL(resolve(specifier)).href:'playwright');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true,args:[
 '--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',
]});
const state={browser:browser.version(),before:{},after:{}};
const hash=data=>createHash('sha256').update(data).digest('hex');
try {
 for(const [key,url] of [['before',before],['after',after]]){
  const ctx=await browser.newContext({viewport:{width:1366,height:768},deviceScaleFactor:1,locale:'zh-CN'});
  const page=await ctx.newPage(),issues=[],requests=[];
  page.on('pageerror',err=>issues.push(err.message));
  page.on('response',res=>{const p=new URL(res.url()).pathname;if(/tiled-r277|\.glb$|\/assets\/main-.*\.js$/.test(p))requests.push([p,res.status()]);});
  await page.goto(new URL('?debug=1',url).href,{waitUntil:'domcontentloaded',timeout:90000});
  await page.waitForFunction(()=>window.EMBER?.ready===true,{},{timeout:150000});
  const capture=await page.evaluate(()=>{
   const {model,tiledWorld,renderer,rig,nav}=window.EMBER;
   const gl=renderer.canvas.getContext('webgl2'),debug=gl?.getExtension('WEBGL_debug_renderer_info');
   const cards=[],poses=[['overview',[2054,3213],11,115,45,30]];
   for(const yaw of [45,135,225,315]){
    poses.push(['street-'+yaw,[2053,3161],12.5,107,yaw,30]);
    poses.push(['low-'+yaw,[2053,3161],13.2,97,yaw,20]);
   }
   for(const [id,cx,unit] of [['01',1800,1850],['02',2305,2443]]){
    poses.push(['door-'+id,[cx,3191],11.4,26,315,27]);
    poses.push(['roof-'+id,[unit,3155],24,32,45,36]);
    poses.push(['return-'+id,[cx,3152],14.5,58,135,30]);
   }
   poses.push(['district-01-07',[2040,3396],8.8,175,45,30]);
   poses.push(['north-full',[1408,1920],3.25,814.08,0,90]);
   poses.push(['north-district',[2055,3166],3.25,113,0,90]);
   for(const [name,[px,py],y,height,yaw,pitch] of poses){
    // Exact plan comparisons isolate the published map from transient actors.
    if(pitch===90)renderer.setDynamic([]);
    rig.follow=false;rig.target=[nav.origin[0]+px*nav.cell/32,y,nav.origin[1]+py*nav.cell/32];
    rig.height=height;rig.yaw=yaw*Math.PI/180;rig.pitch=pitch*Math.PI/180;rig.update();renderer.render();
    cards.push({name,pose:[rig.target,height,yaw,pitch,...rig.vp],src:renderer.canvas.toDataURL('image/png').split(',')[1]});
   }
   return {cards,engine:renderer.name,drawBatches:model.groups.length,triangles:model.triangles,
    webgl2:!!gl,gl:debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):null,grid:[...nav.grid],
    northAsset:model.groups.find(x=>x.tiledView==='north').tiledAsset,
    anchors:[351,352,353,354,355,356].map(id=>{const {x,z}=tiledWorld.point(id);return [id,x,z]}),
    geometry:['dorm-01','dorm-02'].map(id=>{const d=tiledWorld.getBuilding(id);return [id,d.bounds,d.playableInterior,d.entrance,d.entranceSource];})};
  });
  assert.ok(capture.webgl2);assert.equal(capture.grid.length,10560);assert.equal(issues.length,0,issues.join(', '));
  assert.equal(capture.cards.length,18);
  assert.ok(!requests.some(([p])=>p.endsWith('.glb')));
  assert.ok(requests.length>=10&&requests.every(([,code])=>code===200));
  const entry=requests.find(([p])=>/\/assets\/main-.*\.js$/.test(p))[0],
        data=await (await fetch(new URL(entry,url))).arrayBuffer();
  const {cards,grid,...info}=capture;
  assert.ok(info.geometry.every(([,b,inside,viewPoint,kind])=>b.length===4&&!inside&&viewPoint.length===3&&kind==='view-only'));
  state[key]={...info,requests,issues,entry,entrySha256:hash(Buffer.from(data)),navSha256:hash(Uint8Array.from(grid)),
   poses:cards.map(({name,pose})=>[name,pose])};
  for(const {name,src} of cards)await writeFile(resolve(out,key+'-'+name+'.png'),Buffer.from(src,'base64'));
  await ctx.close();
 }
 for(const k of ['navSha256','poses','anchors','geometry','northAsset'])assert.deepEqual(state.before[k],state.after[k],k);
 for(const n of ['north-full','north-district']){
  assert.ok((await readFile(resolve(out,'before-'+n+'.png'))).equals(await readFile(resolve(out,'after-'+n+'.png'))),n);
 }
 await writeFile(resolve(out,'report.json'),JSON.stringify(state,null,2)+'\n');
 console.log(JSON.stringify({browser:state.browser,before:state.before.entry,after:state.after.entry,views:state.after.poses.length,
  angles:['45','135','225','315'],northExact:2,navSha256:state.after.navSha256,triangles:[state.before.triangles,state.after.triangles]}));
}finally{await browser.close();}
