import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {eastBanner,makeEastBanners} from '../src/ember/tiled-look-east-banners.js';
import {R277_MATERIAL as mat} from '../src/ember/tiled-light.js';
import {worldFromPixel,pixelFromWorld,prepareTiledWorld,tiledNavClass,BLOCKED} from '../src/ember/tiled-campus.js';

const read=k=>JSON.parse(readFileSync(new URL('../public/ember-campus/tiled-r277/'+k+'.json',import.meta.url)));
const manifest=read('r277-world'),north=manifest.art.northReference;
const world=prepareTiledWorld(manifest,read('buildings'),read('game-bindings'));
const {pages,sprites}=read('sprites'),images=Object.fromEntries(pages.map(({file,size:[width,height]})=>[file,{width,height}]));
const {groups,lifted,feet}=makeEastBanners(worldFromPixel,north,sprites,images);

test('only the original three gallery cloths leave the billboard roster',()=>{
  assert.deepEqual([...lifted].map(p=>p.id).sort(),[705,706,707]);
  for(const p of lifted){
    for(const change of [{sourceLayerId:82},{role:'canopy'},{id:576},{footPx:[2170,1520]},
      {source:{...p.source,gid:15146}},{source:{...p.source,file:'other.png'}},{crop:[0,0,37,33]}]){
      assert.ok(!eastBanner({...p,...change}));
    }
  }
});

test('six gallery shoes touch only blocked row 47; the flags add no selectable volume',()=>{
  const touched=new Set();
  assert.equal(feet.length,6);
  for(const g of groups){
    assert.ok(!g.id&&!g.entrance&&!g.billboard&&!g.tiledSignal);
    assert.equal(g.tiledView,'angled');
    assert.ok(g.tiledStructure&&g.tiledCastShadow);
    for(let i=0;i<g.pos.length;i+=3){
      const [x,y,z]=g.pos.subarray(i,i+3),[a,b]=pixelFromWorld(x,z);
      assert.equal(Math.floor(b/32),47);assert.equal(tiledNavClass(world.nav,x,z),BLOCKED);
      assert.ok(y>=3&&y<7.5);
      if(y!==3)continue;
      const index=feet.findIndex(([l,t,r,d])=>a>=l-.001&&a<=r+.001&&b>=t-.001&&b<=d+.001);
      assert.notEqual(index,-1);touched.add(index);
    }
  }
  assert.equal(touched.size,6);
});

test('opposite linen faces cover 1,144 opaque texels each and meet along a closed torn hem',()=>{
  for(const p of lifted){
    const edges=new Map(),layers=groups.filter(g=>g.name.startsWith('r277-gallery-banner-'+p.id+'-')&&g.tiledMaterial===mat.linen);
    assert.deepEqual(layers.map(g=>g.tiledAsset),[north,p.file]);
    for(const g of layers){
      const back=g.tiledAsset===p.file,[w,h]=back?[1024,1024]:[2816,3840];
      let area=0;
      for(let i=0;i<g.idx.length;i+=3){
        const ids=[...g.idx.subarray(i,i+3)],pts=ids.map(k=>g.pos.subarray(3*k,3*k+3).join(':'));
        for(let j=0;j<3;j++){
          const a=pts[j],b=pts[(j+1)%3];
          if(!edges.delete(b+'>'+a)){assert.ok(!edges.has(a+'>'+b));edges.set(a+'>'+b,true);}
        }
        const [[a,b],[c,d],[e,f]]=ids.map(k=>[Math.round(g.uv[k*2]*w),Math.round(g.uv[k*2+1]*h)]);
        const size=Math.abs((c-a)*(f-b)-(e-a)*(d-b))/2;
        if(!size)continue;
        area+=size;
        assert.ok(g.normal[ids[0]*3+2]*(back?-1:1)>.4);
      }
      assert.equal(area,1144);
    }
    assert.equal(edges.size,0);
  }
});
