import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import {createHash} from 'node:crypto';
import {EAST_STREET_PLATES,makeDorm07StreetPlates} from '../src/ember/tiled-look-07-street.js';
import {worldFromPixel,pixelFromWorld,prepareTiledWorld,tiledLineClear,tiledFootFree} from '../src/ember/tiled-campus.js';
const directory=new URL('../public/ember-campus/tiled-r277/',import.meta.url);
const json=n=>JSON.parse(readFileSync(new URL(n,directory)));
const manifest=json('r277-world.json'),world=prepareTiledWorld(manifest,json('buildings.json'),json('game-bindings.json'));
const [model]=makeDorm07StreetPlates(worldFromPixel,manifest.art.northReference);
const close=(a,b,e=.0003)=>Math.abs(a-b)<=e;
test('R45 street metal follows only the two native inlays rather than the verge notice or 06 marker',()=>{
 assert.deepEqual(EAST_STREET_PLATES.map(p=>[p.sourceId,p.layerId,p.gid,p.bearing]),[[737,95,15174,'south'],[738,95,15175,'west']]);
 for(const p of EAST_STREET_PLATES){
  const o=manifest.authoredObjects.find(q=>q.id===p.sourceId);assert.deepEqual([o.layerId,o.asset.gid],[p.layerId,p.gid]);
  assert.deepEqual(o.pixelRect,[...p.origin,64,64]);assert.equal(o.properties.visual_only,'true');
 }
 assert.equal(model.tiledView,'angled');assert.equal(model.tiledAsset,manifest.art.northReference);assert.equal(model.tiledMaterial,4);
 for(let i=0;i<model.pos.length;i+=3){
  const [x,y,z]=model.pos.slice(i,i+3),[u,v]=pixelFromWorld(x,z);
  assert.ok(EAST_STREET_PLATES.some(({origin:[l,t]})=>u>=l+1-.0003&&u<=l+30+.0003&&v>=t+1-.0003&&v<=t+17+.0003));
  assert.ok(y>=3.0039&&y<3.036);assert.ok(tiledFootFree(world.nav,x,z));
  assert.ok(close(Math.hypot(...model.normal.slice(i,i+3)),1));
 }
});
test('both 67-pixel R45 brass inscriptions keep the exact original figure, including the distinct arrows',()=>{
 // SHA-256 over the 30×17 tile-ink occupancy, row major. Source r45_dorm_east_route.png,
 // tile 4/5, alpha 234, RGB 195,177,123. Read back mesh coverage, not generator constants.
 const masks=EAST_STREET_PLATES.map(()=>new Uint8Array(30*17));
 const inkUV=(i)=>[[2574,3649],[2634,3391]].some(([u,v])=>close(model.uv[i*2]*2816,u+.5)&&close(model.uv[i*2+1]*3840,v+.5));
 for(let n=0;n<model.idx.length;n+=3){
  const vs=[...model.idx.slice(n,n+3)];if(!vs.every(i=>inkUV(i)))continue;
  const tri=vs.map(i=>pixelFromWorld(model.pos[3*i],model.pos[3*i+2])),center=tri[0],k=center[0]>2550?0:1;
  const [ox,oz]=EAST_STREET_PLATES[k].origin,points=tri.map(([x,z])=>[x-ox,z-oz]);
  for(let z=0;z<17;z++)for(let x=0;x<30;x++){
   // Avoid counting shared triangle diagonals twice, or relying on vertex equality.
   const crosses=points.map(([a,b],j)=>{const [c,d]=points[(j+1)%3];return(c-a)*(z+.45-b)-(d-b)*(x+.52-a);});
   if(crosses.every(v=>v<=.0003)||crosses.every(v=>v>=-.0003))masks[k][z*30+x]=1;
  }
 }
 assert.deepEqual(masks.map(m=>m.reduce((s,v)=>s+v,0)),[67,67]);
 assert.deepEqual(masks.map(m=>createHash('sha256').update(m).digest('hex')),['5512ac75553df31a83f3f36567ed990ec41c65153aa36694f412174d650be196','17d4ce22212a341e1e73e065dbf97741c34d2316e3b1f31af01801e7ea19f115']);
});
test('signed east-side 07B hairpin uses south row 118 and has nineteen unaltered walk centres',()=>{
 const route=[[80,108],[80,118],[72,118]],centres=route.map(([x,z])=>worldFromPixel(x*32+16,z*32+16));
 const cells=[...Array.from({length:11},(_,i)=>[80,108+i]),...Array.from({length:8},(_,i)=>[79-i,118])];
 assert.equal(cells.length,19);for(const [x,z] of cells)assert.equal(world.nav.grid[z*88+x],0);
 assert.equal(world.nav.grid[117*88+72],2);assert.ok(tiledLineClear(world.nav,centres[0],centres[1],true));assert.ok(tiledLineClear(world.nav,centres[1],centres[2],true));
 for(const id of [569,570,571])assert.match(manifest.authoredObjects.find(o=>o.id===id).name,/06|07A|07B/);
 assert.equal(world.getBuilding('dorm-07').playableInterior,false);
});
