import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {makeObservatory,OBSERVATORY_IDS} from '../src/ember/tiled-look-observatory.js';
import {worldFromPixel,prepareTiledWorld,buildTiledModel} from '../src/ember/tiled-campus.js';
import {makeBox,mapLayerVisible} from '../src/ember/renderer.js';

const file=f=>readFileSync(new URL('../public/ember-campus/tiled-r277/'+f,import.meta.url));
const read=f=>JSON.parse(file(f+'.json'));
const world=prepareTiledWorld(read('r277-world'),read('buildings'),read('game-bindings'));
const art=world.manifest.art.northReference;
const {groups,stats}=makeObservatory(worldFromPixel,art,world.buildings);

// Parallel ray from the outside of a built mesh, with positive distances
// towards the viewer. This catches painted recesses and leftover atlas faces.
function strike(mesh,x,z,h,axis=1,dir=1){
  const [X,Z]=worldFromPixel(x,z),q=[X,3+h,Z],u=(axis+1)%3,v=(axis+2)%3;
  let best=-Infinity,material;
  for(const g of mesh){
    if(g.tiledView!=='angled'||g.billboard)continue;
    const p=g.pos;
    for(let i=0;i<g.idx.length;i+=3){
      const a=g.idx[i]*3,b=g.idx[i+1]*3,c=g.idx[i+2]*3;
      if(g.normal[a+axis]*dir<.001)continue;
      const ou=p[a+u],ov=p[a+v],pu=p[b+u]-ou,pv=p[b+v]-ov,ru=p[c+u]-ou,rv=p[c+v]-ov;
      const det=pu*rv-ru*pv;
      if(Math.abs(det)<1e-9)continue;
      const s=((q[u]-ou)*rv-(q[v]-ov)*ru)/det,t=(pu*(q[v]-ov)-pv*(q[u]-ou))/det;
      if(s<0||t<0||s+t>1)continue;
      const d=(p[a+axis]*(1-s-t)+p[b+axis]*s+p[c+axis]*t-q[axis])*dir;
      if(d>best){best=d;material=g.tiledMaterial;}
    }
  }
  return [Number(best.toFixed(3)),material];
}

test('all three R277 observatory roofs share native paint, closed sites and angled-only shadows',()=>{
  const wings=OBSERVATORY_IDS.map(id=>world.getBuilding(id));
  assert.deepEqual(wings.map(b=>b.footprintPx),[[224,544,512,928],[512,640,640,736],[224,928,640,1024]]);
  assert.ok(wings.every(b=>!b.playableInterior&&!b.interactive&&!b.navWrite));
  assert.equal(createHash('sha256').update(file(art)).digest('hex'),'5a047d0f11820743cdf871b48357d2b536c4e3ac6313c0e4ac1ad5b3c2b806a7');
  assert.deepEqual(groups.map(g=>g.tiledMaterial).sort(),[2,3,4]);
  assert.ok(groups.reduce((n,g)=>n+g.idx.length/3,0)<20000);
  for(const g of groups){
    assert.equal(g.tiledAsset,art);
    assert.ok(g.tiledStructure&&g.tiledCastShadow&&!g.tiledSignal);
    assert.ok(!mapLayerVisible(g,{pitch:Math.PI/2}));
    assert.ok(g.pos.every(Number.isFinite)&&g.idx.every(i=>i*3<g.pos.length));
    for(let i=0;i<g.pos.length/3;i++){
      const x=2816*g.uv[2*i],z=3840*g.uv[2*i+1];
      assert.ok(x>=205&&x<625&&z>=493&&z<1019);
      assert.ok(Math.abs(Math.hypot(...g.normal.subarray(i*3,i*3+3))-1)<.0001);
      assert.ok(g.pos[i*3+1]>=3);
    }
  }
});

test('two banks have twelve grounded supports, five pitched cells, a real missing slot and six declining light scoops',()=>{
  assert.deepEqual([stats.panels,stats.feet,stats.folds],[5,12,6]);
  const high=(x,z)=>strike(groups,x,z,0);
  for(const [x,z] of [[251,579],[374,582]]){
    for(const d of [15,79]){
      const [north,m]=high(x+d,z+8),[south,k]=high(x+d,z+32);
      assert.equal(m,3);assert.equal(k,3);
      assert.equal(Number((north-south).toFixed(3)),1.872);
    }
    for(const u of [x+5,x+48,x+91])for(const v of [z+4,z+34]){
      const [l,r]=worldFromPixel(u-5,v-3.8);
      const p=groups.find(g=>g.tiledMaterial===2).pos;
      let atFoot=false,atTop=false;
      for(let i=0;i<p.length;i+=3)if(Math.abs(p[i]-l)<.0001&&Math.abs(p[i+2]-r)<.0001){
        if(Math.abs(p[i+1]-20.13)<.0001)atFoot=true;
        if(Math.abs(p[i+1]-20.5)<.0001)atTop=true;
      }
      assert.ok(atFoot&&atTop);
    }
  }
  assert.equal(high(293,601)[1],3);
  assert.deepEqual(high(414,602),[17.13,4]);
  for(let i=0;i<6;i++){
    const x=348+i*25;
    assert.ok(high(x+7,695)[0]>high(x+21,695)[0]+1.8);
  }
  assert.ok(high(568,987)[0]>23);
  assert.ok(high(608,973)[0]>19);
  assert.ok(high(521,968)[0]>17);
});

test('the live south glazing and west wall are recessed behind the cornice, with both tin repairs forward of the glass',()=>{
  const atlas='art/building-materials.png',grid=world.nav.grid.slice();
  const model=buildTiledModel(world,{[art]:{},[atlas]:{}},makeBox,{buildingAtlas:atlas,atlasSize:[320,928]});
  assert.equal(model.volumeCount,33);
  assert.deepEqual(world.nav.grid,grid);
  assert.deepEqual(model.groups.filter(g=>g.tiledView==='north').map(g=>g.tiledAsset),[art]);
  const south=(x,h)=>strike(groups,x,1019,h,2);
  assert.deepEqual(south(272,7.6),[-.8,3]);
  assert.deepEqual(south(290,7.6),[-.304,4]);
  assert.deepEqual(south(425,6.5),[-.304,4]);
  assert.deepEqual(south(273,4.77),[.564,4]);
  assert.deepEqual(strike(model.groups,228,560,2.18,0,-1),[-.65,3]);
  const survivingAtlas=model.groups.filter(g=>g.tiledAsset===atlas);
  for(const g of survivingAtlas)for(let i=0;i<g.uv.length;i+=2){
    const row=g.uv[i+1]*928;
    assert.ok(row<576||row>=672);
  }
});
