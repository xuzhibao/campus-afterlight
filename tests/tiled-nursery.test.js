import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {makeNursery,NURSERY_IDS} from '../src/ember/tiled-look-nursery.js';
import {worldFromPixel,prepareTiledWorld,buildTiledModel} from '../src/ember/tiled-campus.js';
import {makeBox,mapLayerVisible,CameraRig,V3} from '../src/ember/renderer.js';

const file=f=>readFileSync(new URL('../public/ember-campus/tiled-r277/'+f,import.meta.url));
const read=f=>JSON.parse(file(f+'.json'));
const world=prepareTiledWorld(read('r277-world'),read('buildings'),read('game-bindings'));
const art=world.manifest.art.northReference;
const {groups,stats}=makeNursery(worldFromPixel,art,world.buildings);

test('R265 zinc repair is separate from the eastern sorting yard, the cultivation beds and the observation lawn',()=>{
  const refs=world.manifest.authoredObjects.filter(o=>o.layerId>=696&&o.layerId<=700);
  assert.deepEqual(refs.map(o=>o.id),[1419,1420,1421,1422,1423]);
  for(const o of refs)assert.deepEqual(o.pixelRect,[2085,144,492,432]);
  const wings=NURSERY_IDS.map(id=>world.getBuilding(id));
  assert.deepEqual(wings.map(b=>[...b.footprintPx,b.h]),[
    [2112,192,2528,320,11],[2112,320,2240,512,9],[2400,320,2560,512,10]]);
  assert.ok(wings.every(b=>!b.playableInterior&&!b.interactive&&!b.navWrite));
  assert.equal(createHash('sha256').update(file(art)).digest('hex'),'5a047d0f11820743cdf871b48357d2b536c4e3ac6313c0e4ac1ad5b3c2b806a7');
  assert.deepEqual(groups.map(g=>g.tiledMaterial).sort(),[2,3,4]);
  assert.ok(groups.reduce((n,g)=>n+g.idx.length/3,0)<14000);
  const [left,top]=worldFromPixel(2110,190),[right,bottom]=worldFromPixel(2562,514);
  for(const g of groups){
    assert.equal(g.tiledAsset,art);
    assert.ok(g.tiledStructure&&g.tiledCastShadow&&!g.tiledSignal);
    assert.ok(!mapLayerVisible(g,{pitch:Math.PI/2}));
    assert.ok(g.pos.every(Number.isFinite)&&g.idx.every(i=>i*3<g.pos.length));
    for(let i=0;i<g.pos.length/3;i++){
      const x=2816*g.uv[2*i],z=3840*g.uv[2*i+1];
      assert.ok(x>=2100&&x<2575&&z>=148&&z<564);
      assert.ok(Math.abs(Math.hypot(...g.normal.subarray(i*3,i*3+3))-1)<.0001);
      const [u,y,t]=g.pos.subarray(i*3,i*3+3);
      assert.ok(u>=left&&u<=right&&y>=3&&t>=top&&t<=bottom);
    }
  }
});

test('each propagation house has two real pitches, individual plate repairs and a raised ridge',()=>{
  assert.deepEqual([stats.greenhouses,stats.panes,stats.plates,stats.windows,stats.lights,stats.beds],[3,36,4,129,2,2]);
  const panes=groups.find(g=>g.tiledMaterial===3);
  const roofs=[[2147,208,2219,280],[2432,206,2507,272],[2147,335,2209,482]].map(
    ([x,z,r,s])=>[...worldFromPixel(x,z),...worldFromPixel(r,s)]);
  const pitched=roofs.map(()=>new Set());
  for(let i=0;i<panes.pos.length;i+=3){
    const nx=panes.normal[i],ny=panes.normal[i+1];
    if(Math.abs(nx)<.3||ny<.5)continue;
    const k=roofs.findIndex(([l,n,r,s])=>
      panes.pos[i]>l-.001&&panes.pos[i]<r+.001&&panes.pos[i+2]>n-.001&&panes.pos[i+2]<s+.001);
    assert.notEqual(k,-1);
    pitched[k].add(Math.sign(nx));
  }
  for(const sides of pitched)assert.deepEqual([...sides].sort(),[-1,1]);
});

test('only the old nursery atlas rows disappear; the raised roofs pick across the four oblique views',()=>{
  const atlas='art/building-materials.png',grid=world.nav.grid.slice();
  const model=buildTiledModel(world,{[art]:{},[atlas]:{}},makeBox,{buildingAtlas:atlas,atlasSize:[320,928]});
  assert.equal(model.volumeCount,33);
  assert.deepEqual(world.nav.grid,grid);
  assert.deepEqual(model.groups.filter(g=>g.tiledView==='north').map(g=>g.tiledAsset),[art]);
  for(const g of model.groups.filter(g=>g.tiledAsset===atlas)){
    for(let i=0;i<g.uv.length;i+=2)assert.ok(g.uv[i+1]*928<672||g.uv[i+1]*928>=768);
  }
  const rig=new CameraRig({clientWidth:854,clientHeight:480}),roof=model.tiledLook.raised;
  rig.target=[...world.getBuilding(NURSERY_IDS[0]).entrance];rig.height=92;
  for(const a of [45,135,225,315])for(const angle of [20,30]){
    rig.yaw=a*Math.PI/180;rig.pitch=angle*Math.PI/180;rig.update();
    for(const [u,v,h] of [[2183,252,18.81],[2469.5,236,18.85],[2178,406,16.34],[2466,387,16.85]]){
      const [x,w]=worldFromPixel(u,v);
      const o=V3.add([x,h,w],V3.scale(rig.back,1800));
      assert.equal(roof.pick(o,V3.scale(rig.back,-1))?.clusterId,'northeast-nursery');
    }
  }
});
