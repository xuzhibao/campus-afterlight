import test from 'node:test';
import assert from 'node:assert/strict';
import {northActors} from '../src/ember/north-watch-actors.js';
import {NORTH_ROAD} from '../src/ember/north-watch.js';
import {CameraRig,SoftwareRenderer} from '../src/ember/renderer.js';

const [A,F,B,,C]=NORTH_ROAD;
function pair(point,yaw,moving,now){
 const units=[Object.freeze({...point,yaw,moving,role:'evacuation'})];
 const parts=[],feet=[];
 northActors({units},parts,(x,y,z)=>feet.push([x,y,z]),now);
 return {parts,feet};
}

test('both outerwear silhouettes stay on their own feet through the turn and all eight gait poses',()=>{
 const hidden=[];
 northActors({units:[]},hidden,()=>assert.fail(),0);assert.deepEqual(hidden,[]);
 for(const [p,yaw] of [[C,0],[B,Math.atan2(F.x-B.x,F.z-B.z)],[A,0]]){
  const idle=pair(p,yaw,false,0);
  assert.deepEqual(pair(p,yaw,false,5000),idle);
  for(let t=-1;t<8;t++){
   const {parts,feet}=t<0?idle:pair(p,yaw,true,t*104);
   assert.equal(parts.length,2);
   assert.deepEqual(feet,[[p.x-.94,3.048,p.z],[p.x+.94,3.048,p.z]]);
   for(const [i,mesh] of parts.entries()){
    assert.equal(mesh.friendlyCover,true);
    assert.ok(!mesh.localSurvivor&&!mesh.billboard&&!mesh.tiledSignal);
    assert.equal(mesh.pos.length,mesh.normal.length);
    assert.equal(mesh.pos.length,mesh.color.length);
    assert.ok(mesh.color.every(v=>v>=0&&v<=1));
    const [x,,z]=feet[i];
    let low=Infinity,high=0,radius=0;
    for(let k=0;k<mesh.pos.length;k+=3){
     low=Math.min(low,mesh.pos[k+1]);high=Math.max(high,mesh.pos[k+1]);
     radius=Math.max(radius,Math.hypot(mesh.pos[k]-x,mesh.pos[k+2]-z));
    }
    assert.ok(Math.abs(low-3.05)<1e-5&&high<5.35&&radius<.72);
   }
  }
 }
});

test('at dusk the two coats still separate by colour and value at patrol scale',()=>{
 // A native centre crop, at the same pixels per metre as 854 x 480 follow.
 const size=40,canvas={clientWidth:size,clientHeight:size,getContext:()=>({})};
 const rig=new CameraRig(canvas),r=new SoftwareRenderer(canvas,{groups:[]},rig);
 r.shadows=r.visionActive=false;r.lightness=.53;
 rig.height=size*86/480;rig.target=[C.x,4,C.z];
 const {parts}=pair(C,0,false,0);
 for(const deg of [45,315]){
  rig.yaw=deg*Math.PI/180;rig.pitch=Math.PI/6;rig.update();
  const pixels=new Uint32Array(size*size);
  r.raster(parts,rig.vp,size,size,new Float32Array(size*size).fill(Infinity),pixels);
  let teal=0,red=0,pale=0;
  for(const v of pixels){
   const r=v&255,g=v>>8&255,b=v>>16&255;
   if(g>r+24&&b>r+15)teal++;
   if(r>g+45&&r>b+30)red++;
   if(.21*r+.72*g+.07*b>96)pale++;
  }
  assert.ok(teal>=18&&red>=10&&pale>=24,JSON.stringify({deg,teal,red,pale}));
 }
});
