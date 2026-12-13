import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {makeSouthTeaching,SOUTH_TEACHING_IDS} from '../src/ember/tiled-look-south-teaching.js';
import {worldFromPixel,prepareTiledWorld,buildTiledModel} from '../src/ember/tiled-campus.js';
import {makeBox,mapLayerVisible,CameraRig,V3} from '../src/ember/renderer.js';

const file=f=>readFileSync(new URL('../public/ember-campus/tiled-r277/'+f,import.meta.url));
const read=f=>JSON.parse(file(f+'.json'));
const world=prepareTiledWorld(read('r277-world'),read('buildings'),read('game-bindings'));
const art=world.manifest.art.northReference;
const {groups,stats}=makeSouthTeaching(worldFromPixel,art,world.buildings);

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

test('R245 roof and geology forecourt keep separate sources; six R277 wings stay closed',()=>{
  const refs=world.manifest.authoredObjects.filter(o=>o.id>=1326&&o.id<=1334).sort((a,b)=>a.id-b.id);
  assert.deepEqual(refs.map(o=>o.layerId),[603,604,605,606,607,608,609,610,611]);
  for(const o of refs)assert.deepEqual(o.pixelRect,o.id<1331?[1447,1103,150,211]:[1090,1433,796,117]);
  const wings=SOUTH_TEACHING_IDS.map(id=>world.getBuilding(id));
  assert.deepEqual(wings.map(b=>[...b.footprintPx,b.h]),[
    [1120,1056,1824,1216,24],[1120,1280,1920,1408,20],[1120,1408,1440,1440,20],
    [1568,1408,1920,1440,20],[1440,1216,1600,1280,13],[1824,1056,1952,1280,17]]);
  assert.ok(wings.every(b=>!b.playableInterior&&!b.interactive&&!b.navWrite));
  assert.equal(createHash('sha256').update(file(art)).digest('hex'),'5a047d0f11820743cdf871b48357d2b536c4e3ac6313c0e4ac1ad5b3c2b806a7');
  assert.deepEqual(groups.map(g=>g.tiledMaterial).sort(),[2,3,4]);
  assert.ok(groups.reduce((n,g)=>n+g.idx.length/3,0)<22000);
  for(const g of groups){
    assert.equal(g.tiledAsset,art);
    assert.ok(g.tiledStructure&&g.tiledCastShadow&&!g.tiledSignal);
    assert.ok(!mapLayerVisible(g,{pitch:Math.PI/2}));
    assert.ok(g.pos.every(Number.isFinite)&&g.idx.every(i=>i*3<g.pos.length));
    for(let i=0;i<g.pos.length/3;i++){
      const x=2816*g.uv[2*i],z=3840*g.uv[2*i+1];
      assert.ok(x>=1080&&x<1952&&z>=1000&&z<1433);
      assert.ok(Math.abs(Math.hypot(...g.normal.subarray(i*3,i*3+3))-1)<.0001);
      assert.ok(g.pos[i*3+1]>=3);
    }
  }
});

test('three sloping glass bands use different copper plates; twin exhaust banks, awning and window returns occupy real depth',()=>{
  const top=(x,z)=>strike(groups,x,z,0);
  assert.deepEqual([stats.teeth,stats.lights,stats.plated,stats.louvres,stats.windows],[3,15,4,2,386]);
  for(const [x,z,r,n,patch] of [[1471,1133,1570,6,[1]],[1466,1165,1578,7,[4,5]],[1471,1198,1570,6,[0]]]){
    for(let i=0;i<n;i++){
      const u=x+(i+.65)*(r-x)/n;
      const high=top(u,z+5),low=top(u,z+20);
      assert.equal(high[1],patch.includes(i)?4:3);
      assert.ok(high[0]-low[0]>2&&high[0]-low[0]<2.2);
    }
  }
  for(const x of [1495,1542])for(let j=0;j<5;j++){
    const z=1299+j*6.4;
    assert.ok(top(x,z+6)[0]-top(x,z+.5)[0]>.38);
  }
  assert.ok(top(1482,1409)[0]-top(1482,1420)[0]>.75);
  assert.deepEqual(strike(groups,1193,1440,2.8,2),[-.504,3]);
  assert.deepEqual(strike(groups,1952,1080,2.8,0),[-.544,3]);
  assert.equal(top(1504,1453)[0],-Infinity);
});

test('deployed geometry replaces only the old southern atlas and indexes the three ridges for all oblique angles',()=>{
  const atlas='art/building-materials.png',grid=world.nav.grid.slice();
  const model=buildTiledModel(world,{[art]:{},[atlas]:{}},makeBox,{buildingAtlas:atlas,atlasSize:[320,928]});
  assert.equal(model.volumeCount,33);
  assert.deepEqual(world.nav.grid,grid);
  assert.deepEqual(model.groups.filter(g=>g.tiledView==='north').map(g=>g.tiledAsset),[art]);
  for(const g of model.groups.filter(g=>g.tiledAsset===atlas)){
    for(let i=0;i<g.uv.length;i+=2)assert.ok(g.uv[i+1]*928<448||g.uv[i+1]*928>=576);
  }
  const rig=new CameraRig({clientWidth:854,clientHeight:480}),roof=model.tiledLook.raised;
  rig.target=[...world.getBuilding(SOUTH_TEACHING_IDS[0]).entrance];rig.height=112;
  for(const a of [45,135,225,315])for(const angle of [20,30]){
    rig.yaw=a*Math.PI/180;rig.pitch=angle*Math.PI/180;rig.update();
    for(const z of [1133,1165,1198]){
      const [x,w]=worldFromPixel(1521,z);
      const o=V3.add([x,31.91,w],V3.scale(rig.back,1800));
      assert.equal(roof.pick(o,V3.scale(rig.back,-1))?.clusterId,'teaching-south');
    }
  }
});
