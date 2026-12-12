import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {makeNorthTeaching,NORTH_TEACHING_IDS} from '../src/ember/tiled-look-north-teaching.js';
import {prepareTiledWorld,worldFromPixel,buildTiledModel,tiledNavClass} from '../src/ember/tiled-campus.js';
import {makeBox,mapLayerVisible} from '../src/ember/renderer.js';

const read=f=>JSON.parse(readFileSync(new URL('../public/ember-campus/tiled-r277/'+f,import.meta.url)));
const world=prepareTiledWorld(read('r277-world.json'),read('buildings.json'),read('game-bindings.json'));
const art=world.manifest.art.northReference;
const {groups,stats}=makeNorthTeaching(worldFromPixel,art,world.buildings);

test('the five closed north teaching wings share three shadow batches and keep the original R277 sites',()=>{
  assert.deepEqual(NORTH_TEACHING_IDS.map(id=>world.getBuilding(id).footprintPx),
    [[1120,192,1888,320],[1120,416,1888,544],[1088,288,1120,320],[1088,320,1184,416],[1824,320,1952,416]]);
  assert.ok(NORTH_TEACHING_IDS.every(id=>!world.getBuilding(id).playableInterior));
  assert.deepEqual([stats.bays,stats.rooflights],[452,4]);
  assert.deepEqual(groups.map(g=>g.tiledMaterial).sort(),[2,3,4]);
  assert.ok(groups.reduce((n,g)=>n+g.idx.length/3,0)<30000);
  for(const g of groups){
    assert.equal(g.tiledAsset,art);
    assert.equal(g.tiledSignal,undefined);
    assert.ok(g.tiledStructure&&g.tiledCastShadow);
    assert.equal(mapLayerVisible(g,{pitch:Math.PI/2}),false);
    assert.ok(g.pos.every(Number.isFinite)&&g.uv.every(Number.isFinite));
    assert.equal(g.pos.length,g.normal.length);
    assert.ok(g.idx.every(i=>i*3<g.pos.length));
    for(let i=0;i<g.pos.length/3;i++){
      const [u,v]=[2816*g.uv[2*i],3840*g.uv[2*i+1]];
      assert.ok(u>=1088&&u<1952&&v>=128&&v<550);
      assert.ok(Math.abs(Math.hypot(...g.normal.subarray(i*3,i*3+3))-1)<.0001);
    }
  }
});

// Intersect the submitted triangles from outside the east face. A forgotten
// white atlas quad across the opening must fail this even with new glass behind.
function eastStrike(mesh,px,py,level){
  const [x,z]=worldFromPixel(px,py),y=level+3;
  let hit;
  for(const g of mesh){
    if(g.tiledView!=='angled'||g.billboard)continue;
    for(let i=0;i<g.idx.length;i+=3){
      const a=3*g.idx[i],b=3*g.idx[i+1],c=3*g.idx[i+2],p=g.pos;
      if(p[a]<x-2||p[a]>x+2||g.normal[a]<.01)continue;
      const z0=p[a+2],y0=p[a+1],u=p[b+2]-z0,v=p[b+1]-y0,r=p[c+2]-z0,s=p[c+1]-y0;
      const det=u*s-r*v;if(Math.abs(det)<1e-7)continue;
      const m=((z-z0)*s-(y-y0)*r)/det,n=((y-y0)*u-(z-z0)*v)/det;
      if(m<0||n<0||m+n>1)continue;
      const depth=p[a]*(1-m-n)+m*p[b]+n*p[c]-x;
      if(!hit||depth>hit.depth)hit={depth,mat:g.tiledMaterial};
    }
  }
  return hit;
}
test('the live connector loses the chalk envelope: four recessed tiers, a raised steel mullion, sill and stone jamb',()=>{
  const atlas='art/building-materials.png';
  const oldGrid=world.nav.grid.slice();
  const model=buildTiledModel(world,{[art]:{},[atlas]:{}},makeBox,{buildingAtlas:atlas,atlasSize:[320,928]});
  assert.deepEqual(world.nav.grid,oldGrid);
  assert.equal(model.volumeCount,33);
  assert.deepEqual(model.groups.filter(g=>g.tiledView==='north').map(g=>g.tiledAsset),[art]);
  const check=(z,y,depth,mat)=>{
    const hit=eastStrike(model.groups,1952,z,y);
    assert.equal(hit.mat,mat);assert.ok(Math.abs(hit.depth-depth)<.0001);
  };
  for(let i=0;i<4;i++){
    const y=i*(17-1.13)/4;
    check(406.6,y+2.0,-.73,3);
    check(404,y+2.0,-.53,4);
    check(407,y+1.1,.234,4);
    check(413.7,y+2.0,0,2);
  }
  for(const [x,z] of [[2000,448],[2000,368],[1953,368],[1496,560]])assert.notEqual(tiledNavClass(world.nav,...worldFromPixel(x,z)),2);
  assert.equal(tiledNavClass(world.nav,...worldFromPixel(1951,368)),2);
});
