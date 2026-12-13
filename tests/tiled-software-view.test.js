import test from 'node:test';
import assert from 'node:assert/strict';
import {CameraRig,SoftwareRenderer} from '../src/ember/renderer.js';
import {tiledSoftwareView} from '../src/ember/tiled-software-view.js';

// Each neighbourhood has an independent, shared-vertex index run. A final
// cut stone intentionally stops part way through a run.
function paving(){
  const pos=[],normal=[],uv=[],idx=[];
  for(const [x,z] of [[-60,0],[0,0],[6,0],[58,0],[0,-64],[0,62],[0,0]]){
    const count=idx.length===6*64*3?1:32;
    for(let i=0;i<count;i++){
      const l=x-4+i%8,b=z-2+Math.floor(i/8),v=pos.length/3;
      for(const [u,w] of [[0,0],[0,1],[1,1],[1,0]]){
        pos.push(l+u,i*.015,b+w);normal.push(0,1,0);uv.push(u,w);
      }
      idx.push(v,v+1,v+2,v,v+2,v+3);
    }
  }
  return {pos:Float32Array.from(pos),normal:Float32Array.from(normal),uv:Float32Array.from(uv),
    idx:Uint32Array.from(idx),color:[1,1,1],tiledAsset:'stone',tiledTextureMode:2,
    tiledCastShadow:true,tiledView:'angled'};
}

test('R277 view reuses only the same camera and source; ordered runs stay on the original index buffer',()=>{
  const group=paving(),moving={...group,billboard:new Float32Array(group.pos.length/3)};
  const source=[group,moving],indices=group.idx.slice();
  const m=new Float32Array([.1,0,0,0, 0,0,1,0, 0,.1,0,0, 0,0,0,1]);
  const view=tiledSoftwareView(source,m);
  assert.equal(view.groups.length,3);
  const [first,last,trees]=view.groups;
  assert.equal(first.idx.buffer,group.idx.buffer);
  assert.deepEqual(first.idx,indices.slice(192,576));
  assert.deepEqual(last.idx,indices.slice(-6));assert.equal(trees,moving);
  assert.equal(tiledSoftwareView(source,m.slice(),view),view);
  m[12]=6;
  const west=tiledSoftwareView(source,m,view);
  assert.notEqual(west,view);
  assert.deepEqual(west.groups[0].idx,indices.slice(0,192));
  assert.equal(tiledSoftwareView([moving],m,west).groups.length,1);
  assert.deepEqual(group.idx,indices);
});

test('clipped outdoor colour and depth match a full pass at dusk, all bearings, low angle, atlas and after panning',()=>{
  const canvas={clientWidth:96,clientHeight:54,getContext:()=>null};
  const rig=new CameraRig(canvas),stone={},p=paving();
  const groups=[p,{...p,tiledView:'north',tiledTextureMode:1}];
  class Renderer extends SoftwareRenderer{
    mapTextureFor(){return {width:2,height:2,rgba:Uint8Array.of(43,91,160,255, 6,5,9,0, 227,94,21,255, 95,230,12,255)}}
  }
  const renderer=new Renderer(canvas,{groups,center:[0,0,0],tiledLook:{},tiledAssets:{stone}},rig);
  function draw(meshes){
    const pixels=new Uint32Array(96*54),depth=new Float32Array(96*54).fill(Infinity);
    renderer.raster(meshes,rig.vp,96,54,depth,pixels);
    return {pixels,depth,faces:renderer.faceCount};
  }
  for(const [yaw,pitch,x,z] of [[45,30,0,0],[135,30,0,0],[225,30,0,0],[315,30,0,0],
     [17,20,-60,0],[180,30,0,62],[90,30,58,0],[0,90,0,-64]]){
    rig.yaw=yaw*Math.PI/180;rig.pitch=pitch*Math.PI/180;rig.height=9;rig.target=[x,0,z];rig.update();
    renderer.playerPos=[x,3.5,z];renderer.facing=[rig.right[0],rig.right[2]];
    for(const lightness of [1,.662,.661584,.22]){
      renderer.lightness=lightness;
      const clipped=draw(groups),full=draw(groups.slice());
      assert.ok(full.pixels.some(Boolean));
      assert.deepEqual(clipped,full);
    }
  }
});
