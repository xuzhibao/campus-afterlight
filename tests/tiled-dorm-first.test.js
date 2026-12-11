import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {BLOCKED,buildTiledModel,prepareTiledWorld,worldFromPixel} from '../src/ember/tiled-campus.js';
import {makeBox,mapLayerVisible} from '../src/ember/renderer.js';
import {DORM_FIRST,makeDormFirst} from '../src/ember/tiled-look-dorm-first.js';
import {roofPoint,FIRST_ROOF_OBJECTS} from '../src/ember/tiled-look-dorm-first-roofs.js';
const raw=n=>JSON.parse(readFileSync(new URL('../public/ember-campus/tiled-r277/'+n,import.meta.url),'utf8'));
const manifest=raw('r277-world.json'),buildings=raw('buildings.json'),atlas=buildings.materialAtlas.size,
    asset='art/building-materials.png',world=prepareTiledWorld(manifest,buildings,raw('game-bindings.json'));
const model=buildTiledModel(world,{[asset]:{width:atlas[0],height:atlas[1]}},makeBox,{buildingAtlas:asset,atlasSize:atlas});
const rel=makeDormFirst(worldFromPixel,manifest.art.northReference);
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
test('01/02 live over their blocked native footprint; preserve all 10,560 cells and six tactical anchors',()=>{
 assert.deepEqual(DORM_FIRST.map(d=>[d.objectId,d.footprint]),[[357,[1608.75,3107,2003.75,3195]],[358,[2113.75,3107,2508.75,3195]]]);
 assert.equal(world.nav.grid.length,10560);
 assert.equal(createHash('sha256').update(world.nav.grid).digest('hex'),'7db08620e33f38397508794d13d3add621318efe0e7e1a3b16bfdff4854fcdce');
 for(const id of [351,352,353,354,355,356])assert.ok(world.point(id));
 for(const d of DORM_FIRST){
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
 for(const d of DORM_FIRST){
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
test('the two roof generations are real relief: separate louvred boxes, a low U pipe, capped ribbed lid and flush repaired plates',()=>{
 const upper=(k,x,y)=>cast(rel,1,1,worldFromPixel(...roofPoint(k,x,y)),null)[0];
 assert.deepEqual(DORM_FIRST.map(d=>d.portalId),[392,393]);
 assert.deepEqual(DORM_FIRST.map(d=>d.source.pigments),[[[4,7]],[[1,4],[3,16]]]);
 assert.equal(FIRST_ROOF_OBJECTS[0].units.length,2);assert.equal(FIRST_ROOF_OBJECTS[0].louvers,4);
 assert.ok(upper(0,1805,3067)>26.4);assert.ok(upper(1,2483,3079)>26.45);
 for(const x of [1885,1915])close(upper(0,x,3090),26.73);
 close(upper(0,1908,3108.1),25.99);assert.ok(upper(0,1908,3104.1)<25.1);
 const early=upper(1,2393.2,3097.3),late=upper(1,2421.3,3086.3);
 assert.ok(late>early+.1&&early<25.5&&late<25.99,[early,late].join());
});
test('rear stair sashes and masonry piers read from independent closed elevations in either quadrant',()=>{
 assert.deepEqual(DORM_FIRST.map(d=>[d.openings.n.length,d.openings.w.length,d.openings.e.length]),[[78,2,6],[84,12,3]]);
 for(const d of DORM_FIRST){
  const [x0,z0]=worldFromPixel(d.L,3107);
  const [x1]=worldFromPixel(d.L+395,3107);
  for(const side of ['n','w','e']){
   for(const o of d.openings[side]){
    const long=side==='n',axis=long?2:0,sign=side==='e'?1:-1;
    const base=long?z0:side==='e'?x1:x0;
    const at=long?[x0+o.a+(o.b-o.a)*.32,o.lo+(o.hi-o.lo)*.33]:
                 [z0+o.a+(o.b-o.a)*.32,o.lo+(o.hi-o.lo)*.33];
    const [h,m]=cast(rel,axis,sign,at,[base-.82,base+.82]);
    close((h-base)*sign,o.kind==='stair'?-.5:o.kind==='bath'?-.31:-.39,[d.id,side,o.col,h-base]);
    assert.equal(m,3);
   }
  }
 }
 assert.ok(rel.every(g=>g.tiledCastShadow&&mapLayerVisible(g,{pitch:Math.PI/6})&&!mapLayerVisible(g,{pitch:Math.PI/2})));
});
