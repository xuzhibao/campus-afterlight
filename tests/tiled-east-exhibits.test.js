import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {eastExhibit,makeEastExhibits} from '../src/ember/tiled-look-east-exhibits.js';
import {prepareTiledWorld,worldFromPixel,pixelFromWorld,tiledNavClass,buildTiledModel,tiledFootFree,BLOCKED} from '../src/ember/tiled-campus.js';
import {makeBox,mapLayerVisible} from '../src/ember/renderer.js';

const read=f=>readFileSync(new URL('../public/ember-campus/tiled-r277/'+f,import.meta.url));
const json=f=>JSON.parse(read(f+'.json')),manifest=json('r277-world'),{sprites,pages}=json('sprites');
const world=prepareTiledWorld(manifest,json('buildings'),json('game-bindings'));
const {northReference:north,ground}=manifest.art;
const atlas=Object.fromEntries(pages.map(({file,size:[width,height]})=>[file,{width,height}]));
const exhibits=makeEastExhibits(worldFromPixel,north,sprites,atlas);
const ids=[576,577,578,579,580,581];
const parts=id=>exhibits.groups.filter(g=>g.name.startsWith('r277-east-exhibit-'+id+'-'));

test('R19 lifts only the four registered sheets and two lecterns, not the three R39 flags',()=>{
  assert.deepEqual([...exhibits.lifted].map(p=>p.id).sort((a,b)=>a-b),ids);
  for(const p of exhibits.lifted){
    const checked=[{...p,id:705},{...p,role:'canopy'},{...p,sourceLayerId:83},{...p,footPx:[p.footPx[0],p.footPx[1]+1]},
      {...p,source:{...p.source,file:'art/source/r39_gallery_banners.png'}},{...p,source:{...p.source,gid:15149}},
      {...p,crop:[0,0,128,128]}];
    assert.ok(!checked.some(eastExhibit));
  }
  assert.equal(makeEastExhibits(worldFromPixel,north,sprites,{}).lifted.size,0);
  assert.equal(createHash('sha256').update(read(north)).digest('hex'),'5a047d0f11820743cdf871b48357d2b536c4e3ac6313c0e4ac1ad5b3c2b806a7');
  assert.equal(createHash('sha256').update(read(pages[0].file)).digest('hex'),'5ed45eaf5ba8853fe5c9bdf7c9c8d289279e9ef3d0ceeacf777e48d522dd15eb');
});

test('front artwork comes from each original crop with no sprite feet, silhouette, or shadow',()=>{
  for(const p of exhibits.lifted){
    const [u,v]=p.crop,desk=p.id>=580;
    const g=parts(p.id).find(m=>m.tiledMaterial===5);
    const [l,t,r,b]=desk ? [9,3,32,15] : [8,9,67,34];
    const [x,y]=[u+l,v+t],[a,c]=[u+r,v+b];
    assert.equal(g.tiledAsset,p.file);
    assert.deepEqual([...g.uv.slice(0,8)].map(n=>1024*n),[x,y,x,c,a,c,a,y]);
    assert.ok(g.normal[2]>0);
    assert.ok(desk ? g.normal[1]>.85 : g.normal[2]>.999);
    if(!desk){
      const w=g.pos[6]-g.pos[3],h=g.pos[1]-g.pos[4];
      assert.ok(Math.abs(w/h-59/25)<.0001);
      assert.ok(parts(p.id).find(m=>m.tiledMaterial===4).pos.some((n,i)=>i%3===2&&n<g.pos[2]-.4));
    }
  }
});

test('fourteen slate feet meet the original blocked gallery row without a new route or shell overlap',()=>{
  assert.equal(exhibits.feet.length,14);
  const touched=new Set();
  for(const p of exhibits.lifted){
    let peak=0;
    for(const g of parts(p.id))for(let i=0;i<g.pos.length;i+=3){
      const [x,y,z]=g.pos.subarray(i,i+3),[px,pz]=pixelFromWorld(x,z);
      assert.equal(Math.floor(pz/32),49);
      assert.equal(tiledNavClass(world.nav,x,z),BLOCKED);
      assert.ok(!tiledFootFree(world.nav,x,z));
      assert.ok(px>=p.footPx[0]-15&&px<=p.footPx[0]+15);
      assert.ok(!world.buildings.some(({bounds:[l,n,r,s]})=>x>=l&&x<=r&&z>=n&&z<=s));
      assert.ok(y>=3);
      peak=Math.max(peak,y-3);
      if(y!==3)continue;
      const k=exhibits.feet.findIndex(([l,n,r,s])=>px>=l-.001&&px<=r+.001&&pz>=n-.001&&pz<=s+.001);
      assert.notEqual(k,-1);touched.add(k);
    }
    assert.ok(p.id>=580 ? peak>1.5&&peak<1.6 : peak>2.97&&peak<3.05);
  }
  assert.equal(touched.size,14);
  assert.equal(world.nav.grid.length,10560);assert.deepEqual([...world.nav.grid],manifest.navigation.cells);
  assert.equal(world.tactical.length,6);
});

test('two-sided construction is world-fixed, shadow-casting and coherent at four angles, absent at true north',()=>{
  for(const g of exhibits.groups){
    assert.ok(!g.billboard&&!g.tiledSignal&&!g.entrance&&!g.id);
    assert.ok(g.tiledCastShadow&&g.tiledStructure);
    assert.ok(!mapLayerVisible(g,{pitch:Math.PI/2}));
    for(const yaw of [45,135,225,315])assert.ok(mapLayerVisible(g,{pitch:Math.PI/6,yaw:yaw*Math.PI/180}));
    assert.ok(g.uv.every(x=>Number.isFinite(x)&&x>0&&x<1));
    assert.equal(g.uv.length*3,g.pos.length*2);
    for(let i=0;i<g.idx.length;i+=3){
      const [a,b,c]=Array.from(g.idx.subarray(i,i+3),j=>j*3);
      const u=[0,1,2].map(j=>g.pos[b+j]-g.pos[a+j]),v=[0,1,2].map(j=>g.pos[c+j]-g.pos[a+j]);
      const n=[0,1,2].map(j=>u[(j+1)%3]*v[(j+2)%3]-u[(j+2)%3]*v[(j+1)%3]);
      assert.ok(n.reduce((f,t,j)=>f+t*g.normal[a+j],0)/Math.hypot(...n)>.999,g.name);
    }
  }
});

test('shipping integration drops exactly six billboards and keeps the same north plate and roof picking',()=>{
  const build=items=>buildTiledModel(world,{...atlas,[north]:{width:2816,height:3840},[ground]:{width:2816,height:3840}},makeBox,{sprites:items});
  const before=build(sprites.map(p=>ids.includes(p.id)?{...p,sourceLayerId:-1}:p)),after=build(sprites);
  const cards=m=>m.groups.filter(g=>g.billboard).reduce((n,g)=>n+g.pos.length/12,0);
  assert.equal(cards(before)-cards(after),6);
  assert.equal(after.sourceSpriteCount,668);assert.equal(after.volumeCount,33);
  const plate=m=>m.groups.filter(g=>g.tiledView==='north');
  assert.deepEqual(plate(before),plate(after));
  for(const p of exhibits.lifted){
    const [x,z]=worldFromPixel(...p.footPx);
    for(const m of [before,after])assert.equal(m.tiledLook.raised.pick([x,300,z],[0,-1,0]),undefined);
  }
  const old=before.tiledLook.contact.rgba,now=after.tiledLook.contact.rgba;
  let changes=0;
  for(let i=0;i<old.length;i+=4)if(old[i]!==now[i]){
    const x=i/4%352*8+4,z=Math.floor(i/4/352)*8+4;
    assert.ok(exhibits.feet.some(([l,t,r,b])=>x>=l-6.5&&x<=r+6.5&&z>=t-6.5&&z<=b+6.5));
    changes++;
  }
  assert.ok(changes>0);
});
