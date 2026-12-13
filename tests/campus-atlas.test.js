import test from 'node:test';
import assert from 'node:assert/strict';
import {CameraRig} from '../src/ember/camera-rig.js';
import {TILED_BOUNDS,worldFromPixel} from '../src/ember/tiled-campus.js';
import {campusAtlasFrame,atlasLens,returnFromAtlas} from '../src/ember/campus-atlas.js';

const near=(a,b)=>assert.ok(Math.abs(a-b)<.0001,`${a} ≠ ${b}`);
function north(w,h,rail){
 const rig=new CameraRig({clientWidth:w,clientHeight:h});
 const sheet=campusAtlasFrame(TILED_BOUNDS,rig.canvas,rail);
 rig.target=sheet.target;rig.height=sheet.height;
 rig.setAnglePreset('north');
 return {rig,gutter:sheet.gutter};
}

test('full campus keeps the native north projection and a clear lane beside each rail',()=>{
 for(const [w,h] of [[854,480],[1160,690],[1280,720],[1366,768],[1920,1080]]){
  const rail=w<=1000?260:318;
  const {rig,gutter}=north(w,h,rail);
  near(rig.height,768*1.06);assert.ok(gutter>=rail);
  const [x0,z0,x1,z1]=TILED_BOUNDS;
  const nw=rig.project([x0,3.25,z0]),se=rig.project([x1,3.25,z1]);
  near(nw.x,gutter);near(se.x,w-gutter);near(nw.y,h-se.y);
  near((se.x-nw.x)/(se.y-nw.y),88/120);
 }
});

test('all 10,560 tile centres round-trip through the actual rig even when the side rails limit zoom',()=>{
 for(const [w,h,rail] of [[640,360,260],[720,405,260],[768,480,260],[1024,768,318],[1160,690,318]]){
  const {rig,gutter}=north(w,h,rail);
  if(w<1100)near(gutter,rail);
  for(let i=0;i<88;i++)for(let j=0;j<120;j++){
   const [x,z]=worldFromPixel(i*32+16,j*32+16),p=rig.project([x,3.25,z]);
   assert.ok(p.x>rail&&p.x<w-rail&&p.y>0&&p.y<h);
   const hit=rig.ground(p.x,p.y);
   near(x,hit[0]);near(z,hit[2]);
  }
 }
});

test('closing the sheet restores the chosen lens on the moving survivor or the command post',()=>{
 const {rig}=north(1160,690,318),here={x:-110,z:325};
 rig.setAnglePreset('dimetric');rig.turnDimetric();
 for(const mode of ['follow','south']){
  rig.height=67.32;rig.follow=mode==='follow';
  const lens=atlasLens(rig,mode);
  rig.height=814.08;rig.setAnglePreset('north');rig.follow=false;
  returnFromAtlas(rig,lens,mode,here);
  assert.equal(rig.follow,mode==='follow');assert.equal(rig.dimetricIndex,1);
  assert.equal(rig.height,67.32);assert.deepEqual(rig.target,[here.x,4,here.z]);
  const centre=rig.project(rig.target);near(centre.x,580);near(centre.y,345);
 }
 const follow=atlasLens(rig,'follow');
 rig.setAnglePreset('north');returnFromAtlas(rig,follow,'south',here);
 assert.equal(rig.height,150);assert.equal(rig.follow,false);assert.equal(rig.dimetricIndex,1);
});

test('short field shutters preserve the survivor and the 135° lens after consulting the north sheet',()=>{
 for (const [w,h] of [[640,360],[720,405],[854,480]]){
  const {rig}=north(w,h,260);
  const [x,z]=worldFromPixel(400,2832);
  rig.height=86;rig.follow=true;rig.target=[x,4,z];rig.setAnglePreset('dimetric');
  rig.turnDimetric();rig.pitch+=132*.005;rig.update();
  const lens=atlasLens(rig,'follow'),foot=rig.project([x,3.25,z]);
  rig.follow=false;rig.height=campusAtlasFrame(TILED_BOUNDS,rig.canvas,260).height;
  rig.setAnglePreset('north');
  returnFromAtlas(rig,lens,'follow',{x,z});
  assert.deepEqual(atlasLens(rig,'follow'),lens);
  assert.deepEqual(rig.project([x,3.25,z]),foot);
  assert.ok(foot.x>260&&foot.x<w-260&&foot.y>0&&foot.y<h);
 }
});

test('the 24px warning strip below a handheld atlas clears every map tile and both side rails',()=>{
 const [,z0,,z1]=TILED_BOUNDS;
 for(let w=640;w<=720;w++){
  for(let h=360;h<=435;h++){
   const {height,gutter}=campusAtlasFrame(TILED_BOUNDS,{clientWidth:w,clientHeight:h},260);
   const south=h/2+(z1-z0)*h/(2*height);
   assert.ok(south<h-30,'the lowest tile must clear even the active order gutter');
   assert.ok(264>=gutter&&w-264<=w-gutter);
   assert.ok(w-gutter*2-8>=112,'room for a full field warning between the two rails');
  }
 }
});
