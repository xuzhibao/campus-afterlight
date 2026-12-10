import test from 'node:test';
import assert from 'node:assert/strict';
import {CameraRig} from '../src/ember/camera-rig.js';
const worldFromPixel=(x,z)=>[-253.25+.2*x,-263.2+.2*z]; // native R277 transform
import {distributionVisit,EAST_DISTRIBUTION} from '../src/ember/tiled-grid-service.js';
import {canInspectGridLamp,lampHeadBounds,lampSightPan} from '../src/ember/tiled-grid-inspect.js';
const site={x:153.15,z:-80};
const restored={mapId:EAST_DISTRIBUTION.mapId,player:{...site},gridService:{site:'east-distribution',state:'restored'}};
const visit=(st,ctx)=>distributionVisit(st,site,{outdoor:true,walkable:true,...ctx});
test('lamp inspection belongs only to the fed cabinet within its walkable reach',()=>{
 assert.equal(canInspectGridLamp(visit(restored)),true);
 for(const elsewhere of [visit({...restored,gridService:null}),visit({...restored,mapId:'south'}),visit(restored,{walkable:false}),visit(restored,{outdoor:false}),visit({...restored,player:{x:158,z:-80}})])assert.equal(canInspectGridLamp(elsewhere),false);
});
const getHead=r=>lampHeadBounds(p=>r.project(p),worldFromPixel);
const fixture=([w,h],angle)=>{
 const r=new CameraRig({clientWidth:w,clientHeight:h});
 r.target=[site.x,4,site.z];r.height=86;r.follow=true;
 r.setAnglePreset('dimetric');for(let i=0;i<angle;i++)r.turnDimetric();return r;
};
test('the actual 135° service lamp clears the ECG via translation alone at two window sizes',()=>{
 for(const [w,h,blocker] of [[1160,690,{left:18,top:409,right:422,bottom:657}],[854,480,{left:12,top:233,right:382,bottom:448}]]){
  const r=fixture([w,h],1),head=getHead(r);assert.ok(head.left<=blocker.right&&head.top<=blocker.bottom&&head.bottom>=blocker.top);
  const pose=[r.yaw,r.pitch,r.height,r.target[1],r.dimetricIndex];
  const d=lampSightPan(head,w,h,[blocker]);assert.ok(d.dx||d.dy);r.pan(d.dx,d.dy);
  const out=getHead(r);assert.ok(out.right<blocker.left-17.99||out.left>blocker.right+17.99||out.bottom<blocker.top-17.99||out.top>blocker.bottom+17.99);
  assert.deepEqual([r.yaw,r.pitch,r.height,r.target[1],r.dimetricIndex],pose);
  assert.ok(Math.abs(out.left-head.left-d.dx)<.001&&Math.abs(out.top-head.top-d.dy)<.001);
 }
});
test('a clear 045° lamp remains where it is, and cropped frames keep the entire cap on screen',()=>{
 const head=getHead(fixture([1160,690],0));assert.deepEqual(lampSightPan(head,1160,690,[{left:18,top:409,right:422,bottom:657}]),{dx:0,dy:0});
 assert.deepEqual(lampSightPan({left:-22,right:-6,top:50,bottom:60},300,200,[]),{dx:40,dy:0});
 assert.equal(lampSightPan(head,1160,690,[{left:0,top:0,right:1160,bottom:690}]),null);
});
