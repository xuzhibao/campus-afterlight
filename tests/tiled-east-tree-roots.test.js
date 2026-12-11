import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {inflateSync} from 'node:zlib';
import {eastTreePlanting,makeEastTreeRoots,eastTreeCrowns,EAST_TWIN_ART} from '../src/ember/tiled-look-east-tree-roots.js';
import {buildTiledModel,prepareTiledWorld,worldFromPixel,pixelFromWorld,tiledFootFree} from '../src/ember/tiled-campus.js';
import {makeTiledContactField} from '../src/ember/tiled-light.js';
import {makeBox,mapLayerVisible} from '../src/ember/renderer.js';
const read=f=>readFileSync(new URL('../public/ember-campus/tiled-r277/'+f,import.meta.url));
const json=f=>JSON.parse(read(f)),atlas=json('sprites.json'),manifest=json('r277-world.json');
const world=prepareTiledWorld(manifest,json('buildings.json'),json('game-bindings.json'));
const ids=[315,321,325,329,335,339,347,352,354,358,365,370,374,376,383];
const expected=ids.map((id,i)=>['canopy-component-'+id,3088+i*48]);
const trees=atlas.sprites.filter(item=>eastTreePlanting(item));
const planted=trees.flatMap(eastTreeCrowns);
const fixed=tree=>tree.eastStem===2?[2636,3324]:[2616,tree.footPx[1]];
const close=(a,b,e=.0002)=>Math.abs(a-b)<e;

// Decode the two shipping RGBA8 pages here to locate coloured trunk texels.
// This is independent of the runtime pivot, TMX component box and QA screens.
function readRGBA(bytes){
 const width=bytes.readUInt32BE(16),height=bytes.readUInt32BE(20),stride=width*4;
 assert.deepEqual([...bytes.subarray(24,29)],[8,6,0,0,0]);
 const idat=[];for(let i=8;i<bytes.length;){
  const n=bytes.readUInt32BE(i);if(bytes.toString('ascii',i+4,i+8)==='IDAT')idat.push(bytes.subarray(i+8,i+8+n));
  i+=n+12;
 }
 const data=inflateSync(Buffer.concat(idat)),rgba=Buffer.alloc(height*stride);
 const paeth=(a,b,c)=>{const p=a+b-c,A=Math.abs(p-a),B=Math.abs(p-b),C=Math.abs(p-c);return A<=B&&A<=C?a:B<=C?b:c};
 for(let y=0;y<height;y++){
  const f=data[y*(stride+1)];for(let x=0;x<stride;x++){
   const i=y*stride+x,a=x>=4?rgba[i-4]:0,b=y?rgba[i-stride]:0,c=y&&x>=4?rgba[i-stride-4]:0;
   const predict=f===0?0:f===1?a:f===2?b:f===3?(a+b)>>1:paeth(a,b,c);
   rgba[i]=(data[y*(stride+1)+1+x]+predict)&255;
  }
 }
 return (x,y,c=3)=>rgba[(y*width+x)*4+c];
}

test('the last three rows and next seam are actual trunk pixels in all fifteen shipping canopies',()=>{
 assert.deepEqual(trees.map(t=>[t.id,t.footPx[1]]),expected);
 const pages=new Map(atlas.pages.map(p=>[p.file,readRGBA(read(p.file))]));
 for(const tree of trees){
  const a=pages.get(tree.file),[u,v,w,h]=tree.crop,[x,z]=tree.pixelRect;
  assert.equal(z+h,tree.footPx[1]);
  const extents=Array.from({length:4},(_,r)=>Array.from({length:w},(_,i)=>i).filter(i=>a(u+i,v+h-1-r)>0).map(i=>x+i));
  assert.deepEqual(extents,[[2615,2616],[2615,2616,2617],[2615,2616,2617],[2616,2617]],tree.id);
 }
 assert.equal(eastTreePlanting({...trees[0],sourceLayerId:95}),undefined);
 assert.equal(eastTreePlanting({...trees[0],id:'canopy-component-314'}),undefined);
 assert.deepEqual(makeEastTreeRoots([],worldFromPixel,'north.png','ground.png'),[]);
});

test('only the three bark rows leave the sprite; the rocking anchor is replaced without painting another tree',()=>{
 const bitmaps=Object.fromEntries(atlas.pages.map(({file,size:[width,height]})=>[file,{width,height}]));
 bitmaps[EAST_TWIN_ART]={width:64,height:64};
 const model=buildTiledModel(world,bitmaps,makeBox,{sprites:atlas.sprites});
 assert.equal(model.sourceSpriteCount,668);
 assert.equal(planted.length,16);
 for(const tree of planted){
  const [root,z]=fixed(tree),[u,v,w,h]=tree.crop,size=bitmaps[tree.file],[sx,sz]=worldFromPixel(root+1,z);
  const group=model.groups.find(g=>g.billboard&&g.tiledAsset===tree.file);
  let found=0;
  for(let i=0;i<group.pos.length/3;i+=4){
   if(!close(group.pos[i*3],sx)||!close(group.pos[i*3+2],sz)||!close(group.uv[i*2]*size.width,u+.5))continue;
   found++; assert.ok(close(group.uv[i*2+1]*size.height,v+.5));
   assert.ok(close(group.uv[(i+1)*2+1]*size.height,v+h-3-.5));
   assert.ok(close(group.pos[i*3+1],3.018+h*.2*.84));
   assert.ok(close(group.pos[(i+1)*3+1],3.018+3*.2*.84));
   // The two visible pixels of the kept shaft have symmetric, yaw-invariant
   // coverage about this fixed world point under the camera's foot-right vector.
   const [l]=tree.pixelRect,left=group.billboard[i],right=group.billboard[i+2];
   for(const yaw of [45,135,225,315]){
    const rad=yaw*Math.PI/180;
    const centre=left+((root+1-l)/w)*(right-left);
    assert.ok(close(sx+Math.cos(rad)*centre,sx));assert.ok(close(sz+Math.sin(rad)*centre,sz));
   }
  }
  assert.equal(found,1,tree.id);
 }
});

test('root meshes join each original shaft, stay in the turf, and leave drawing/foot routes untouched',()=>{
 const [bark,loam]=makeEastTreeRoots(planted,worldFromPixel,manifest.art.northReference,manifest.art.ground);
 assert.equal(bark.tiledMaterial,5);assert.equal(loam.tiledMaterial,1);
 assert.equal(bark.tiledCastShadow,true);assert.equal(loam.tiledCastShadow,false);
 assert.equal(bark.tiledStructure,undefined);assert.equal(loam.tiledStructure,undefined);
 const tops=new Map();
 for(const g of [bark,loam]){
  assert.ok(!mapLayerVisible(g,{pitch:Math.PI/2})&&mapLayerVisible(g,{pitch:Math.PI/6}));
  for(let i=0;i<g.pos.length;i+=3){
   const [xx,y,zz]=g.pos.slice(i,i+3),[x,z]=pixelFromWorld(xx,zz);
   assert.ok(y>=3.003&&y<=3.541);
   assert.ok(close(Math.hypot(...g.normal.slice(i,i+3)),1));
   const tree=planted.find(t=>Math.abs(z-fixed(t)[1])<7&&Math.abs(x-fixed(t)[0])<7);assert.ok(tree);
   if(g===bark&&close(y,3.54)){
    const key=tree.id+':'+(tree.eastStem??0);if(!tops.has(key))tops.set(key,new Map());
    tops.get(key).set(xx+','+zz,[x,z]);
   }
  }
  for(let i=0;i<g.idx.length;i+=3){
   const [a,b,c]=[...g.idx.slice(i,i+3)].map(j=>g.pos.slice(3*j,3*j+3));
   const u=b.map((s,j)=>s-a[j]),v=c.map((s,j)=>s-a[j]);
   assert.ok(Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])>1e-7);
  }
 }
 for(const tree of planted){
  const [root,z]=fixed(tree),crown=[...tops.get(tree.id+':'+(tree.eastStem??0)).values()];assert.equal(crown.length,7);
  assert.ok(close(crown.reduce((s,p)=>s+p[0]/7,0),root+1));
  assert.ok(close(crown.reduce((s,p)=>s+p[1]/7,0),z));
  assert.ok(tiledFootFree(world.nav,...worldFromPixel(root,z))); // visual registration only
 }
});

test('the two overlapping crowns reassemble to all original RGBA texels with independent feet',()=>{
 const twin=trees.find(t=>t.id==='canopy-component-339'),old=readRGBA(read(twin.file)),halves=readRGBA(read(EAST_TWIN_ART));
 const [u,v,w,h]=twin.crop;let overlap=0,occupied=0;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const west=y>=10&&x<25?halves(1+x,1+y-10):0,east=x>=19&&y<36?halves(32+x-19,1+y):0;
  assert.equal(Math.max(west,east),old(u+x,v+y));
  if(!west&&!east)continue;
  occupied++;if(west&&east)overlap++;
  for(let c=0;c<3;c++){
   const src=old(u+x,v+y,c);
   if(west)assert.equal(halves(1+x,1+y-10,c),src);
   if(east)assert.equal(halves(32+x-19,1+y,c),src);
  }
 }
 assert.ok(occupied>700&&overlap>0&&overlap<35);
 const ends=crop=>Array.from({length:crop[2]},(_,i)=>i).filter(i=>halves(crop[0]+i,crop[1]+crop[3]-1)>0);
 const [left,right]=eastTreeCrowns(twin);
 assert.deepEqual(ends(left.crop).map(i=>left.pixelRect[0]+i),[2615,2616]);
 assert.deepEqual(ends(right.crop).map(i=>right.pixelRect[0]+i),[2635,2636]);
 assert.equal(right.pixelRect[1]+right.crop[3],3324);
});

test('the composite alpha casts two registered contacts, with no residual old midpoint lobe',()=>{
 const twin=trees.find(t=>t.id==='canopy-component-339'),model={bounds:world.bounds,buildings:[]};
 assert.deepEqual(twin.footPx,[2633,3328]);
 const original=makeTiledContactField(model,[{...twin,sourceLayerId:999}],worldFromPixel);
 const current=makeTiledContactField(model,[twin],worldFromPixel);
 const [L,R]=eastTreeCrowns(twin).map(stem=>makeTiledContactField(model,[stem],worldFromPixel));
 // Every nonzero texel belongs to precisely these two roots. Resolution is
 // 8 source px per texel, so the old bounding-box centre shares a neighbour.
 assert.deepEqual(current.rgba,L.rgba.map((v,i)=>Math.max(v,R.rgba[i])));
 const red=(field,x,z)=>field.rgba[(Math.floor(z/8)*field.width+Math.floor(x/8))*4];
 assert.equal(red(original,2616,3328),0);assert.ok(red(current,2616,3328)>30);
 assert.ok(red(R,2636,3324)>100);assert.equal(red(L,2636,3324),0);
 assert.equal(red(current,2576,3328),0);
});
