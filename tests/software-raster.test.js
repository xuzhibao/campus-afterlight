import test from 'node:test';
import assert from 'node:assert/strict';
import { SoftwareRenderer, CameraRig } from '../src/ember/renderer.js';

function scene(){
  const canvas={clientWidth:16,clientHeight:16,getContext:()=>null};
  const rig=new CameraRig(canvas);
  rig.target=[0,0,0];
  rig.height=16;
  rig.setAnglePreset('north');
  const renderer=new SoftwareRenderer(canvas,{groups:[],center:[0,0,0]},rig);
  renderer.shadows=renderer.visionActive=false;
  return renderer;
}
function draw(renderer,parts){
  const pixels=new Uint32Array(256), depth=new Float32Array(256).fill(Infinity);
  renderer.setDynamic(parts);
  renderer.raster(renderer.dynamic,renderer.rig.vp,16,16,depth,pixels);
  return {pixels,depth};
}
function surface(points,y,rgb){
  return {
    pos:Float32Array.from(points.flatMap(([x,z])=>[x,y,z])),
    normal:Float32Array.from(points.flatMap(()=>[0,1,0])),
    color:Float32Array.from(points.flatMap(()=>rgb)),
  };
}

test('Canvas 3D renders loose ring/fan triangles together with indexed meshes, honoring depth and a shared index',()=>{
  const renderer=scene();
  const rim=surface([[-7,-7],[7,-7],[-7,7],[7,-7],[7,7],[-7,7]],0,[1,0,0]);
  const fan=surface([[0,0],[2,4],[-2,4]],2,[0,1,0]);
  const mesh={...surface([[-4,-4],[4,-4],[-4,4],[4,4]],1,[0,0,1]),idx:new Uint16Array([0,1,2,1,3,2])};
  const frame=draw(renderer,[fan,mesh,rim]);
  assert.equal(renderer.faceCount,5);
  assert.equal(frame.pixels[15*16+15],0);
  assert.equal(frame.pixels[13*16+13],0xff0000ff);
  assert.equal(frame.pixels[11*16+11],0xffff0000);
  assert.equal(frame.pixels[10*16+8],0xff00ff00);
  assert.deepEqual(frame,draw(renderer,[{...rim,idx:new Uint32Array([0,1,2,3,4,5])},mesh,{...fan,idx:new Uint32Array([0,1,2])}]));
  assert.equal(rim.idx,undefined);
  assert.deepEqual(draw(renderer,[]).pixels,new Uint32Array(256));
});

test('Canvas 3D samples the same atlas UVs for sequential and shared vertices',()=>{
  const renderer=scene(),asset={};
  renderer.model.tiledAssets={sample:asset};
  renderer.mapPixels.set(asset,{width:2,height:1,rgba:new Uint8Array([255,0,0,255, 0,255,0,0])});
  const group={...surface([[-7,-7],[7,-7],[-7,7]],0,[1,1,1]),uv:new Float32Array([0,0,1,0,0,1]),tiledAsset:'sample',tiledTextureMode:1};
  const frame=draw(renderer,[group]);
  assert.equal(frame.pixels[2*16+2],0xff0000ff);
  assert.equal(frame.depth[2*16+11],Infinity);
  assert.deepEqual(frame,draw(renderer,[{...group,idx:new Uint32Array([2,0,1])}]));
});

test('Canvas 3D keeps all 256 atlas values under direct light and shadow, including changes of daylight',()=>{
  const renderer=scene(),asset={};
  const rgba=new Uint8Array(256*4);
  for(let i=0;i<256;i++)rgba.set([i,255-i,(i*7)%256,255],i*4);
  renderer.model.tiledAssets={strip:asset};
  renderer.mapPixels.set(asset,{width:256,height:1,rgba});
  const quad={...surface([[-8,-8],[8,-8],[-8,8],[8,8]],0,[1,1,1]),idx:new Uint16Array([0,1,2,1,3,2]),
    uv:new Float32Array([0,0,1,0,0,1,1,1]),tiledAsset:'strip',tiledTextureMode:2};
  renderer.shadows=true;
  for(const [intensity,shadow] of [[.84,false],[.84,true],[1.05,false]]){
    renderer.lightness=intensity;
    renderer.shadow.fill(shadow?-Infinity:Infinity);
    const output=new Uint32Array(256*4);
    renderer.raster([quad],renderer.rig.vp,256,4,new Float32Array(output.length).fill(Infinity),output);
    const light=(.68+.12+.65*.82)*intensity;
    const channel=v=>Math.round(255*Math.min(1,Math.pow(Math.pow(v/255,2.2)*light*(shadow?.71:1),1/2.2)));
    for(let x=0;x<256;x++){
      const [r,g,b]=Array.from(rgba.subarray(x*4,x*4+3),channel);
      assert.equal(output[x],(0xff000000|b<<16|g<<8|r)>>>0);
    }
  }
});
