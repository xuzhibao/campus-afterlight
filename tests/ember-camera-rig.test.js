import test from 'node:test';
import assert from 'node:assert/strict';
import {CameraRig,M4,V3} from '../src/ember/camera-rig.js';

const near=(a,b,tol=1e-6)=>assert.ok(Math.abs(a-b)<=tol,`${a} ≠ ${b} (±${tol})`);
const vnear=(a,b,tol)=>a.forEach((x,i)=>near(x,b[i],tol));
const canvas=(clientWidth=1280,clientHeight=720)=>({clientWidth,clientHeight});

test('真实机位只改变朝向，保留目标、缩放和跟随状态',()=>{
  const rig=new CameraRig(canvas());
  rig.target=[-149,9,436];
  rig.height=118;
  rig.follow=true;
  const target=rig.target;
  assert.equal(rig.anglePreset,null);
  for(const [id,yaw,pitch] of [['north',0,Math.PI/2],['dimetric',Math.PI/4,Math.PI/6]]){
    assert.ok(rig.setAnglePreset(id));
    assert.equal(rig.anglePreset,id);
    assert.equal(rig.yaw,yaw);
    assert.equal(rig.pitch,pitch);
    assert.equal(rig.target,target);
    assert.equal(rig.height,118);
    assert.equal(rig.follow,true);
    const point=rig.project(target);
    near(point.x,640,1e-3);
    near(point.y,360,1e-3);
  }
  assert.equal(rig.setAnglePreset('toString'),false);
  assert.equal(rig.anglePreset,'dimetric');
  rig.yaw+=.18;
  rig.update();
  assert.equal(rig.anglePreset,null);
  rig.setAnglePreset('north');
  rig.yaw+=2*Math.PI;
  rig.update();
  assert.equal(rig.anglePreset,'north');
});

test('正北向上；斜角地面尺度为 2:1，保留食堂外门原坐标',()=>{
  const rig=new CameraRig(canvas());
  rig.target=[-149,3.25,431];
  rig.height=144;
  rig.setAnglePreset('north');
  const p=rig.project(rig.target),east=rig.project([-139,3.25,431]),south=rig.project([-149,3.25,441]);
  near(east.x-p.x,50,2e-4);near(east.y,p.y,2e-4);
  near(south.y-p.y,50,2e-4);near(south.x,p.x,2e-4);
  rig.setAnglePreset('dimetric');
  const q=rig.project(rig.target),dx=rig.project([-139,3.25,421]),dz=rig.project([-139,3.25,441]);
  near(dx.y,q.y,2e-4);near(dz.x,q.x,2e-4);
  near((dx.x-q.x)/(dz.y-q.y),2,2e-5);
  const door=[-149,3.35,474], ground=[-149,3.25,474];
  const mark=rig.project(door), onGround=rig.project(ground);
  assert.ok(mark.y<onGround.y);
  vnear(rig.ground(onGround.x,onGround.y),ground,1e-3);
});

test('渲染点与地面反投影共享基底，包括正顶及其水平旋转、窗口缩放',()=>{
  for(const [w,h] of [[480,360],[1280,720],[2560,1080]]) {
    const surface=canvas(w,h), rig=new CameraRig(surface);
    for(const [yaw,pitch] of [[.22,.91],[0,Math.PI/2],[1,Math.PI/2],[Math.PI/4,Math.PI/6],[Math.PI,.35]]) {
      for(const target of [[491.1,3.25,350.3],[1200,5,1300],[-149,9,436]]) {
        Object.assign(rig,{target,yaw,pitch,height:144});
        rig.update();
        vnear(V3.cross(rig.right,rig.up),rig.back,1e-10);
        for(const [dx,dz] of [[9,14],[0,0],[-11,-29],[30,-7]]) {
          const point=[target[0]+dx,3.25,target[2]+dz], px=rig.project(point);
          assert.ok(Object.values(px).every(Number.isFinite));
          vnear(rig.ground(px.x,px.y),point,5e-4);
        }
      }
    }
  }
});

test('未切换时常用机位与原非极点投影一致',()=>{
  const rig=new CameraRig(canvas());
  for(const point of [[-149,3.35,474],[100,12,492],[26,5,418]]) {
    const old=M4.mul(rig.projection,M4.look(rig.eye,rig.target));
    const position=rig.project(point);
    const clip=M4.point(old,point);
    near(position.x,(clip[0]*.5+.5)*1280,1e-3);
    near(position.y,(.5-clip[1]*.5)*720,1e-3);
    near(position.depth,clip[2]);
  }
});

test('四个转台方向循环；俯瞰禁用转台且返回斜角时保留方位',()=>{
  const rig=new CameraRig(canvas());
  const target=[-149,3.25,431],entrance=[-149,3.25,474];
  Object.assign(rig,{target,height:144,follow:true});
  assert.equal(rig.turnDimetric(),false);
  assert.ok(rig.setAnglePreset('dimetric'));
  for(const [index,yaw] of [45,135,225,315].entries()){
    near(rig.yaw,yaw*Math.PI/180);
    near(rig.pitch,Math.PI/6);
    assert.equal(rig.dimetricIndex,index);
    assert.equal(rig.anglePreset,'dimetric');
    assert.equal(rig.target,target);
    assert.equal(rig.height,144);
    assert.equal(rig.follow,true);
    const p=rig.project(entrance);
    vnear(rig.ground(p.x,p.y),entrance,5e-4);
    if(index===2){
      assert.ok(rig.setAnglePreset('north'));
      assert.equal(rig.turnDimetric(),false);
      const north=rig.project(entrance);
      near(north.x,640,5e-4);
      assert.ok(north.y>360);
      assert.ok(rig.setAnglePreset('dimetric'));
      assert.equal(rig.dimetricIndex,2);
    }
    assert.ok(rig.turnDimetric());
  }
  assert.equal(rig.dimetricIndex,0);
  rig.yaw+=.18;
  rig.update();
  assert.equal(rig.anglePreset,null);
  assert.equal(rig.turnDimetric(),false);
  assert.ok(rig.setAnglePreset('dimetric'));
  assert.equal(rig.dimetricIndex,0);
});

test('Three 正投影与默认 WebGL/兼容渲染基底在五机位对齐',async()=>{
  const [{OrthographicCamera,Matrix4,Vector3},{configureThreeCamera}]=await Promise.all([
    import('three'),
    import('../src/ember/render/camera.js'),
  ]);
  const view=canvas(1920,1080),rig=new CameraRig(view);
  const camera=new OrthographicCamera(),basis=new Matrix4();
  rig.target=[-149,5,431];
  rig.height=144;
  const entrance=[-149,3.35,474], roof=[-172.5,17.6,393],ground=[-125.5,3.25,469];
  const compare=(points=[entrance,roof,ground])=>{
    configureThreeCamera(camera,basis,rig,view.clientWidth/view.clientHeight);
    camera.updateMatrixWorld(true);
    for(const point of points){
      const p=new Vector3(...point).project(camera);
      const q=rig.project(point);
      near((p.x*.5+.5)*view.clientWidth,q.x,2e-3);
      near((.5-p.y*.5)*view.clientHeight,q.y,2e-3);
      near(p.z,q.depth,5e-6);
    }
  };
  rig.setAnglePreset('north');
  compare();
  rig.setAnglePreset('dimetric');
  for(let angle=0;angle<4;angle++){
    compare();
    rig.turnDimetric();
  }
  rig.yaw=1;
  rig.pitch=Math.PI/2;
  rig.target=[1200,5,1300];
  rig.update();
  compare([[1200,5,1300],[1209,3.25,1314],[1186,17.6,1291]]);
});
