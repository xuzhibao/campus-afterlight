import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {makeDormPromenade,DORM_PROMENADE,DORM_PROMENADE_ART} from '../src/ember/tiled-look-dorm-promenade.js';
import {PROMENADE_RECORDS as records} from '../src/ember/tiled-dorm-promenade-registration.js';
import {worldFromPixel,pixelFromWorld,tiledNavClass,prepareTiledWorld} from '../src/ember/tiled-campus.js';
const base=new URL('../public/ember-campus/tiled-r277/',import.meta.url);
const read=n=>JSON.parse(readFileSync(new URL(n,base)));
const source=read('r277-world.json'),world=prepareTiledWorld(source,read('buildings.json'),read('game-bindings.json'));
const g=makeDormPromenade(worldFromPixel),reg=DORM_PROMENADE;
const sha=b=>createHash('sha256').update(b).digest('hex');
test('promenade is registered to matching native R199 frontage, R207 upper shoulder and R251 southern spine',()=>{
 assert.equal(reg.sourceTmx,source.sourceTmxSha256);assert.equal(reg.nativeRgb,source.northReferenceRgbSha256);
 assert.deepEqual(reg.bounds,[[1592,3749,2593,3799],[2528,3040,2593,3749]]);
 for(const [id,layer,n] of [[1143,420,'07门前生活铺面'],[1145,422,'生活院道地面分节'],[1176,453,'两侧外场旧颗粒砖'],[1355,632,'东宿舍南段旧青灰石边道'],[1356,633,'原通道三处暖陶交汇坪']]){
  const o=source.authoredObjects.find(o=>o.id===id);assert.equal(o.layerId,layer);assert.equal(o.name,n);
 }
 const art=readFileSync(new URL(DORM_PROMENADE_ART,base));
 assert.deepEqual([art.readUInt32BE(16),art.readUInt32BE(20)],[1024,128]);
 assert.equal(art.readUInt8(25),6);assert.ok(art.length<225000);
});
test('cast arrows, native painted number boxes and the east board are fully clear of raised stone',()=>{
 assert.deepEqual(reg.protected.map(r=>r[0]),[725,726,727,733,734,735,736,737,738]);
 for(const [zone,rr] of records.entries()){
  const [left,top]=reg.bounds[zone];
  for(const [x,z,w,h] of rr){
   const l=left+x/2,t=top+z/2,r=l+w/2,b=t+h/2;
   for(const [id,pl,pt,pr,pb] of reg.protected)
    assert.ok(!(l<pr-.5&&r>pl+.5&&t<pb-.5&&b>pt+.5),'ink '+id);
  }
 }
});
test('one non-occluding ground draw: directed tops, worn stone bevels and real low threshold courses',()=>{
 assert.equal(g.tiledView,'angled');assert.equal(g.tiledMaterial,1);assert.equal(g.tiledTextureMode,2);
 assert.equal(g.tiledCastShadow,false);assert.equal(g.tiledStructure,undefined);
 assert.deepEqual(reg.stats.flags,[560,272]);assert.equal(reg.stats.materials.tread,41);
 const n=g.pos.length/3;assert.equal(g.uv.length,n*2);assert.equal(g.normal.length,n*3);assert.ok(g.idx.length/3<18500);
 let low=Infinity,high=0,weakest=1,fold=0;const heights=new Set();
 for(let i=0;i<n;i++){
  const [x,h,z]=g.pos.subarray(i*3,i*3+3),[nx,ny,nz]=g.normal.subarray(i*3,i*3+3);
  const [px,pz]=pixelFromWorld(x,z),u=g.uv[2*i]*1024,v=g.uv[2*i+1]*128;
  const horizontal=Math.abs(px-1592+1-u)<.001&&Math.abs(pz-3749+1-v)<.001;
  const vertical=Math.abs(pz-3040+1-u)<.001&&Math.abs(56+2593-px-v)<.001;
  assert.ok(horizontal||vertical);
  assert.ok(Math.abs(Math.hypot(nx,ny,nz)-1)<1e-5);low=Math.min(low,h);high=Math.max(high,h);weakest=Math.min(weakest,ny);
  if(ny<.9)fold++;heights.add(Math.floor((h-3)*1000));
 }
 assert.ok(weakest>.52&&weakest<.75);assert.ok(fold>1000&&heights.size>70);
 assert.ok(low>3&&high<3.123&&high>3.115);
});
test('real east lane reaches the old south turn; six original pins, seven closed dorms and source navigation stand',()=>{
 assert.equal(sha(Uint8Array.from(world.nav.grid)),'7db08620e33f38397508794d13d3add621318efe0e7e1a3b16bfdff4854fcdce');
 assert.deepEqual(world.tactical.map(p=>p.id),[351,352,353,354,355,356]);
 for(const p of [[2576,3472],[2576,3792],[2320,3792],[1808,3792]]){
  assert.equal(tiledNavClass(world.nav,...worldFromPixel(...p)),0);
 }
 for(const id of ['01','02','03','04','05','06','07'])assert.equal(!!world.getBuilding('dorm-'+id).playableInterior,false);
});
