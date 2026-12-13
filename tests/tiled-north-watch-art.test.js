import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {prepareTiledWorld,buildTiledModel,worldFromPixel,pixelFromWorld,tiledNavClass} from '../src/ember/tiled-campus.js';
import {makeNorthTeaching} from '../src/ember/tiled-look-north-teaching.js';
import {makeNorthWatch} from '../src/ember/tiled-look-north-watch.js';
import {CameraRig,SoftwareRenderer,sceneLayerVisible,makeBox} from '../src/ember/renderer.js';

const read=name=>JSON.parse(readFileSync(new URL('../public/ember-campus/tiled-r277/'+name,import.meta.url)));
const world=prepareTiledWorld(read('r277-world.json'),read('buildings.json'),read('game-bindings.json'));
const art=world.manifest.art.northReference;
const {watchBays,groups}=makeNorthTeaching(worldFromPixel,art,world.buildings);
const [hatch,windows]=makeNorthWatch(worldFromPixel,art,watchBays);
const centres=[1318,1362,1406,1583+3/7,1630+2/7,1677+1/7];
const close=(x,y)=>assert.ok(Math.abs(x-y)<.0001,x+' / '+y);

test('only a north watch outdoor build includes both receivers; no added site, door, order or map edit',()=>{
  const nav=world.nav.grid.slice(),sites=structuredClone(world.tactical);
  const main=buildTiledModel(world,{[art]:{}},makeBox);
  const branch=buildTiledModel(world,{[art]:{}},makeBox,{northWatch:true});
  const watch=g=>g.tiledSignal==='north-watch'||g.tiledScenario==='north-watch';
  assert.deepEqual(main.groups.filter(watch),[]);
  assert.deepEqual(branch.groups.filter(watch),[hatch,windows]);
  assert.equal(main.groups.length+2,branch.groups.length);
  assert.equal(branch.triangles-main.triangles,(hatch.idx.length+windows.idx.length)/3);
  assert.deepEqual(main.groups.filter(g=>g.tiledView==='north'),branch.groups.filter(g=>g.tiledView==='north'));
  assert.deepEqual(main.groups.filter(g=>g.tiledSignal),branch.groups.filter(g=>g.tiledSignal==='east-distribution'));
  assert.deepEqual(branch.tiledLook.gridReceiver,main.tiledLook.gridReceiver);
  assert.equal(world.tactical.length,6);assert.deepEqual(world.tactical,sites);
  assert.equal(world.nav.grid.length,10560);assert.deepEqual(world.nav.grid,nav);
  for(const g of [hatch,windows]){
    assert.ok(!g.entrance&&!g.id&&!g.tiledCastShadow&&!g.billboard);
    assert.equal(g.tiledView,'angled');
    assert.ok(g.idx.every(i=>i*3<g.pos.length));
    assert.ok(g.pos.every(Number.isFinite)&&g.normal.every(Number.isFinite));
  }
});

test('paired lids stay within the old #1134 stone patch and sit on walkable paving',()=>{
  assert.equal(hatch.tiledAsset,art);
  assert.equal(hatch.tiledSignal,undefined);
  let base=Infinity,top=0;
  for(let j=0;j<hatch.pos.length;j+=3){
    const [x,y,z]=hatch.pos.subarray(j,j+3),[u,v]=pixelFromWorld(x,z);
    assert.ok(u>=1496&&u<1512&&v>=716&&v<724);
    assert.equal(tiledNavClass(world.nav,x,z),0);
    base=Math.min(base,y);top=Math.max(top,y);
  }
  close(base,3);close(top,3.027);
});

test('the two copper castings have three non-emitting ferrules each and separate recessed grips',()=>{
  // Intersect actual triangles from above, not the assembly bounds. Both
  // halves must retain their grip well below the worn metal lifting lip.
  function surface(u,v){
    const [x,z]=worldFromPixel(1504+u,720+v),{pos:p,idx,normal,uv}=hatch;
    let hit;
    for(let i=0;i<idx.length;i+=3){
      const a=idx[i]*3,b=idx[i+1]*3,c=idx[i+2]*3;
      if(normal[a+1]<.99)continue;
      const dx=x-p[a],dz=z-p[a+2],bx=p[b]-p[a],bz=p[b+2]-p[a+2],cx=p[c]-p[a],cz=p[c+2]-p[a+2];
      const det=bx*cz-bz*cx,r=(dx*cz-dz*cx)/det,s=(dz*bx-dx*bz)/det;
      if(r<0||s<0||r+s>1)continue;
      const y=p[a+1]*(1-r-s)+p[b+1]*r+p[c+1]*s;
      if(!hit||hit.y<y)hit={y,chip:[Math.floor(uv[idx[i]*2]*2816),Math.floor(uv[idx[i]*2+1]*3840)]};
    }
    return hit;
  }
  for(const side of [-1,1]){
    const x=side*3.38,grip=x+side*.51;
    for(const dx of [-1.62,0,1.62]){
      const ferrule=surface(x+dx,-1.2);
      close(ferrule.y,3.027);
      assert.deepEqual(ferrule.chip,[741,1664]);
      close(surface(x+dx,-.5).y,3.024);
    }
    close(surface(grip,.75).y,3.022);
    close(surface(grip,1.2).y,3.027);
    close(surface(grip,1.65).y,3.025);
  }
  close(surface(0,0).y,3.015);
  assert.equal(hatch.tiledSignal,undefined);
});

test('independent outdoor observations gate east, hatch and glass, including loss of power and a map change',()=>{
  const model={tiledLook:{}},renderer={model,outdoorModel:model,rig:{pitch:Math.PI/6}};
  const east={tiledView:'angled',tiledSignal:'east-distribution'};
  const stage=()=>[east,hatch,windows].map(g=>sceneLayerVisible(g,renderer));
  for(const gridRestored of [true,false]){
    renderer.gridRestored=gridRestored;
    for(const grid of [undefined,{active:false,connected:true},{connected:true}]){
      renderer.centralGrid=grid;
      assert.deepEqual(stage(),[gridRestored,false,false]);
    }
    for(const connected of [false,true,false,true,'on']){
      renderer.centralGrid={active:true,connected};
      assert.deepEqual(stage(),[gridRestored,true,connected===true]);
      renderer.rig.pitch=Math.PI/2;
      assert.deepEqual(stage(),[false,false,false]);
      renderer.rig.pitch=Math.PI/6;
      renderer.model={...model};assert.deepEqual(stage(),[false,false,false]);renderer.model=model;
    }
  }
});

// Shoot an orthographic ray from the south against the submitted triangles,
// including closed shell geometry. The nearest surface must win.
function hit(meshes,u,h){
  const [x,z]=worldFromPixel(u,544),y=h+3;
  let first;
  for(const g of meshes){
    const p=g.pos;
    for(let k=0;k<g.idx.length;k+=3){
      const a=g.idx[k]*3,b=g.idx[k+1]*3,c=g.idx[k+2]*3;
      if(g.normal[a+2]<.01||Math.abs(p[a+2]-z)>2)continue;
      const dx=x-p[a],dy=y-p[a+1],bx=p[b]-p[a],by=p[b+1]-p[a+1],cx=p[c]-p[a],cy=p[c+1]-p[a+1];
      const d=bx*cy-by*cx;if(Math.abs(d)<1e-9)continue;
      const m=(dx*cy-dy*cx)/d,n=(dy*bx-dx*by)/d;
      if(m<0||n<0||m+n>1)continue;
      const depth=p[a+2]*(1-m-n)+p[b+2]*m+p[c+2]*n-z;
      if(!first||first.depth<depth)first={depth,mat:g.tiledMaterial,signal:g.tiledSignal};
    }
  }
  return first;
}
test('3+3 third-floor receivers sit behind the steel, transoms and sill; neighbouring windows and floors stay dark',()=>{
  assert.deepEqual(watchBays.map(b=>b.id),['west-3-5','west-3-6','west-3-7','east-3-1','east-3-2','east-3-3']);
  const lit=[...groups,windows];
  for(let i=0;i<centres.length;i++){
    const x=centres[i],{left,right}=watchBays[i];
    close((left[0]+right[0])/2,x);
    for(const u of [x-4,x+4]){
      const off=hit(groups,u,13),on=hit(lit,u,13);
      close(off.depth,-.51);assert.equal(off.mat,3);
      assert.equal(on.signal,'north-watch');assert.ok(on.depth>-.51&&on.depth<-.47);
    }
    for(const [u,h,d] of [[x,13,-.31],[x+4,14.6425,-.38],[x-4,11.52,.234],[x-(right[0]-left[0])*.25,13,-.452]]){
      const got=hit(lit,u,h);
      assert.equal(got.mat,4);close(got.depth,d);
    }
    for(const h of [3,8,14.9,18])assert.deepEqual(hit(lit,x-4,h),hit(groups,x-4,h));
  }
  for(const x of [1274,1724])assert.deepEqual(hit(lit,x+4,13),hit(groups,x+4,13));
  for(let j=0;j<windows.pos.length;j+=3){
    const [x,y,z]=windows.pos.subarray(j,j+3),[u,v]=pixelFromWorld(x,z);
    assert.equal(watchBays.filter(({left:[a,b,lo],right:[c,,hi]})=>u>a&&u<c&&v>b&&v<b+.29&&y>3+lo&&y<3+hi).length,1);
  }
});

test('real software depth and cache: two south obliques read the six panes, two reverse angles and north do not',t=>{
  const previous=globalThis.ImageData;
  globalThis.ImageData=class{constructor(w,h){this.data=typeof w==='number'?new Uint8ClampedArray(w*h*4):w;}};
  t.after(()=>{if(previous)globalThis.ImageData=previous;else delete globalThis.ImageData;});
  const canvas={clientWidth:512,clientHeight:288,getContext:()=>({putImageData(){}})};
  const rig=new CameraRig(canvas),[x,z]=worldFromPixel(1504,544);
  rig.target=[x,16,z];rig.height=60;
  const renderer=new SoftwareRenderer(canvas,{groups:[...groups,windows],tiledLook:{}},rig);
  renderer.shadows=renderer.visionActive=false;renderer.lightness=0;
  const render=connected=>{
    renderer.centralGrid={active:true,connected};renderer.render();
    return renderer.basePixels;
  };
  for(const deg of [45,135,225,315,0]){
    rig.yaw=deg*Math.PI/180;rig.pitch=deg?Math.PI/6:Math.PI/2;rig.update();
    const dark=render(false),lit=render(true),n=renderer.staticPaints;
    assert.equal(render(true),lit);assert.equal(renderer.staticPaints,n);
    if(deg===45||deg===315){
      for(const u of centres){
        const [a,b]=worldFromPixel(u+5,541.5),p=rig.project([a,16,b]);
        const i=Math.floor(p.y)*canvas.clientWidth+Math.floor(p.x);
        assert.notEqual(lit[i],dark[i],deg+' / '+u);
      }
    }else assert.deepEqual(lit,dark);
    assert.deepEqual(render(false),dark);assert.equal(renderer.staticPaints,n+1);
  }
});
