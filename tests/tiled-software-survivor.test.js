import test from 'node:test';
import assert from 'node:assert/strict';
import {CameraRig,SoftwareRenderer} from '../src/ember/renderer.js';
import {tiledSoftwareView} from '../src/ember/tiled-software-view.js';

// The real Canvas renderer writes browser ImageData. Capture its final pixels
// in Node while retaining its normal static cache and dynamic surface passes.
function scene(t){
  const old=globalThis.ImageData;
  globalThis.ImageData=class {
    constructor(value,h){this.data=typeof value==='number'?new Uint8ClampedArray(value*h*4):value}
  };
  t.after(()=>{if(old)globalThis.ImageData=old;else delete globalThis.ImageData});
  let pixels;
  const canvas={clientWidth:32,clientHeight:32,getContext:()=>({
    putImageData(image){pixels=new Uint32Array(image.data.buffer)}
  })};
  const rig=new CameraRig(canvas);
  rig.target=[0,0,0];rig.height=32;rig.yaw=3*Math.PI/4;rig.pitch=Math.PI/6;rig.update();
  const groups=[],r=new SoftwareRenderer(canvas,{groups,tiledLook:{},tiledAssets:{}},rig);
  r.shadows=r.visionActive=false;
  function plate(d,l,b,w,h,flags={}){
    const pos=[],normal=[];
    for(const [sx,sy] of [[l,b],[l+w,b],[l,b+h],[l+w,b+h]]){
      for(let i=0;i<3;i++)pos.push(rig.right[i]*sx+rig.up[i]*sy+rig.back[i]*d);
      normal.push(...rig.back);
    }
    return {pos:Float32Array.from(pos),normal:Float32Array.from(normal),idx:Uint32Array.of(0,1,2,2,1,3),
      color:d===0?[.2,.4,.8]:[.02,.04,.05],...flags};
  }
  const hero=plate(0,-2,-4,4,8,{localSurvivor:true}),other={...hero,localSurvivor:false};
  const draw=parts=>{r.setDynamic(parts);r.render();return pixels};
  return {groups,rig,r,plate,hero,other,draw};
}
const diffs=(a,b)=>a.reduce((n,v,i)=>n+(v!==b[i]),0);

test('a covered survivor gets one print through the roof, never through an unmarked actor or in open air',t=>{
  const {groups,r,plate,hero,other,draw}=scene(t);
  const roof=plate(2,-8,-8,16,16,{tiledStructure:true});
  groups.push(roof);
  const blank=draw([]),ink=draw([hero]),depth=r.baseDepth.slice();
  assert.equal(diffs(blank,ink),32);
  assert.deepEqual(draw([other]),blank);
  assert.deepEqual(draw([hero,other]),ink);
  const hostile=plate(3,-3,-5,6,10);
  for(const parts of [[hero,hostile],[hostile,hero]])assert.deepEqual(draw(parts),draw([hostile]));
  assert.deepEqual(draw([hero,{...hostile,friendlyCover:true}]),ink);
  assert.deepEqual(draw([hero]),ink);assert.deepEqual(r.baseDepth,depth);
  assert.equal(r.staticPaints,1);
  const emerged=plate(4,-2,-4,4,8,{localSurvivor:true,color:hero.color});
  assert.deepEqual(draw([emerged]),draw([{...emerged,localSurvivor:false}]));
  assert.equal(diffs(draw([emerged]),draw([])),32);
  assert.equal(r.staticPaints,1);
});

test('only covered samples take ink, including alpha cutouts; atlas, distant lens and indoor views stay untouched',t=>{
  const {groups,r,rig,plate,hero,other,draw}=scene(t);
  const image={};
  r.model.tiledAssets.test=image;
  r.mapPixels.set(image,{width:2,height:1,rgba:Uint8Array.of(50,60,70,255, 0,0,0,0)});
  groups.push(plate(2,-8,-8,16,16,{tiledStructure:true,tiledAsset:'test',tiledTextureMode:2,
    uv:Float32Array.of(0,0,1,0,0,1,1,1)}));
  const original=draw([other]),ink=draw([hero]);
  assert.equal(diffs(original,ink),16);
  for(let i=0;i<ink.length;i++)if(i%32>=16)assert.equal(ink[i],original[i]);
  const triangle={...hero,idx:Uint32Array.from([...hero.idx,...hero.idx])};
  assert.deepEqual(draw([triangle]),ink);
  rig.height=480;rig.update();assert.deepEqual(draw([hero]),draw([other]));assert.equal(r.cover,null);
  rig.height=32;rig.setAnglePreset('north');assert.deepEqual(draw([hero]),draw([other]));assert.equal(r.cover,null);
  rig.setAnglePreset('dimetric');r.setModel({...r.model});
  assert.deepEqual(draw([hero]),draw([other]));assert.equal(r.cover,null);
});

test('clipped material ranges keep their own receiver flags even when the slice starts inside a run',()=>{
  const g={tiledView:'angled',pos:Float32Array.of(500,0,0,0,0,0),idx:new Uint32Array(4*192),
    tiledCoverRuns:[[0,198,0],[198,396,1],[594,174,0]]};
  g.idx.fill(1,192,384);g.idx.fill(1,576,768);
  const m=Float32Array.of(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1);
  const view=tiledSoftwareView([g],m);
  assert.deepEqual(view.groups.map(v=>v.tiledCoverRuns),[[[0,6,0],[6,186,1]],[[0,18,1],[18,174,0]]]);
  assert.deepEqual(g.tiledCoverRuns,[[0,198,0],[198,396,1],[594,174,0]]);
});
