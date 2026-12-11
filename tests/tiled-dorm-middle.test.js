import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {BLOCKED,buildTiledModel,prepareTiledWorld,worldFromPixel} from '../src/ember/tiled-campus.js';
import {makeBox,mapLayerVisible} from '../src/ember/renderer.js';
import {DORM_MIDDLE,makeDormMiddle} from '../src/ember/tiled-look-dorm-middle.js';
import {makeDormPair} from '../src/ember/tiled-look-dorm-pair.js';
const raw=n=>JSON.parse(readFileSync(new URL('../public/ember-campus/tiled-r277/'+n,import.meta.url),'utf8'));
const manifest=raw('r277-world.json'),buildings=raw('buildings.json'),atlas=buildings.materialAtlas.size,
    asset='art/building-materials.png',world=prepareTiledWorld(manifest,buildings,raw('game-bindings.json'));
const model=buildTiledModel(world,{[asset]:{width:atlas[0],height:atlas[1]}},makeBox,{buildingAtlas:asset,atlasSize:atlas});
const rel=makeDormMiddle(worldFromPixel,manifest.art.northReference);
function cast(groups,axis,sign,screen,range){
 const off=axis===0?[2,1]:axis===1?[0,2]:[0,1];
 let hit=-Infinity,material;
 for(const g of groups){
  for(let i=0;i<g.idx.length;i+=3){
   const a=g.idx[i]*3,b=g.idx[i+1]*3,c=g.idx[i+2]*3,p=g.pos,d=[p[a+axis],p[b+axis],p[c+axis]];
   if(range&&d.every(x=>x<range[0]||x>range[1])) continue;
   const u=screen[0]-p[a+off[0]], v=screen[1]-p[a+off[1]];
   const x=p[b+off[0]]-p[a+off[0]],y=p[b+off[1]]-p[a+off[1]];
   const r=p[c+off[0]]-p[a+off[0]],s=p[c+off[1]]-p[a+off[1]],det=x*s-y*r;
   if(Math.abs(det)<1e-8)continue;
   const w=(u*s-v*r)/det,q=(x*v-y*u)/det;
   if(w<-.00001||q<-.00001||w+q>1.00001)continue;
   const h=d[0]+w*(d[1]-d[0])+q*(d[2]-d[0]);
   if(range&&(h<range[0]||h>range[1]))continue;
   if(h*sign>hit){hit=h*sign;material=g.tiledMaterial;}
  }
 }
 return [hit*sign,material];
}
const close=(a,b,msg)=>assert.ok(Math.abs(a-b)<.00021,msg??[a,b].join(' vs '));
test('03/04 live over their blocked native footprint; preserve all 10,560 cells and six tactical anchors',()=>{
 assert.deepEqual(DORM_MIDDLE.map(d=>[d.objectId,d.footprint]),[[359,[1608.75,3291,2003.75,3379]],[360,[2113.75,3291,2508.75,3379]]]);
 assert.equal(world.nav.grid.length,10560);
 assert.equal(createHash('sha256').update(world.nav.grid).digest('hex'),'7db08620e33f38397508794d13d3add621318efe0e7e1a3b16bfdff4854fcdce');
 for(const id of [351,352,353,354,355,356])assert.ok(world.point(id));
 for(const d of DORM_MIDDLE){
  const b=world.getBuilding(d.id);assert.equal(b.tmxObjectId,d.objectId);assert.equal(b.playableInterior,false);
  assert.equal(b.entrancePx,null);assert.equal(b.entranceSource,'view-only');
  assert.equal(b.entryVisualPx,undefined);assert.ok(!world.nav.dormClips.some(c=>c.id===d.id));
  const [x0,z0,x1,z1]=d.footprint;
  for(let y=Math.floor(z0/32);y<Math.ceil(z1/32);y++)
   for(let x=Math.floor(x0/32);x<Math.ceil(x1/32);x++)assert.equal(world.nav.grid[y*88+x],BLOCKED);
 }
});
test('every south sash reads from a physical recess and both porches are closed',()=>{
 const groups=model.groups.filter(g=>g.tiledView==='angled'&&!g.billboard);
 for(const d of DORM_MIDDLE){
  assert.deepEqual(d.source.rows.map(row=>row[2].length),[14,15,17,17,17,17]);
  const [x,face]=worldFromPixel(d.L,d.footprint[3]);
  for(const o of d.openings.s){
   const [h,mat]=cast(groups,2,+1,[x+o.a+(o.b-o.a)*.27,o.lo+(o.hi-o.lo)*.37],[face-.85,face+.88]);
   close(h,face+d.southBayDepth,[d.id,o.row,o.col,h-face].join('/'));
   assert.equal(mat,3);
  }
  close(cast(groups,2,1,[x+d.center-.69,4.57],[face-.85,face+.85])[0],face-d.entryDepth);
 }
});
test('five authored shades project and the sealed 03 cover and open 04 rack resolve to different vertical shapes',()=>{
 const d=DORM_MIDDLE[1],[x,face]=worldFromPixel(d.L,3379);
 assert.deepEqual(d.shades.map(o=>[o.id,o.row,o.col]),[[673,4,2],[674,3,5],[675,4,10],[676,3,14],[677,4,15]]);
 for(const o of d.shades){
  const edge=o.lo+(o.hi-o.lo)*.8-.052;
  close(cast(rel,2,1,[x+(o.a+o.b)*.5,edge],[face-.1,face+1])[0],face+o.reach);
 }
 const up=(k,x,y)=>{
  const l=1621.15+k*505,N=3291+(y<=3269.2?44*(y-3226)/43.2:44+44*(y-3269.2)/49.85);
  return cast(rel,1,1,worldFromPixel(1608.75+k*505+(x-l)*395/401.3,N),null)[0];
 };
 assert.ok(up(0,1812,3256)>27.2);assert.ok(up(0,1900,3281)>26.6);
 assert.ok(up(1,2446,3267)>26.8);
 for(const gap of [2466,2480,2495]){
  assert.ok(up(1,gap,3267)<25.40,[gap,up(1,gap,3267)].join(': '));
 }
});
test('only angled shadow-casting assets and all existing 05/06 batches remain byte-identical',()=>{
 assert.ok(rel.every(g=>g.tiledCastShadow&&g.tiledTextureMode===2&&mapLayerVisible(g,{pitch:Math.PI/6})&&!mapLayerVisible(g,{pitch:Math.PI/2})));
 assert.deepEqual(makeDormPair(worldFromPixel,manifest.art.northReference).map(g=>{
  const sha=createHash('sha256');
  for(const n of ['pos','normal','uv','idx'])sha.update(Buffer.from(g[n].buffer));
  return sha.digest('hex');
 }),['16726446f4fd6fd9e684ef055183ff726fdd2efa4b9f2c3d17b28948a4fe8e32',
  '4d541a5e305d3eda23308544c0af4ee167b4c2354a330a0e9f642536bdf3c7a6',
  'a8fc26d939d6a90e9c22c5f85b2aa2a2a44e646781474f7cab25c8dd44a9b11c']);
});
