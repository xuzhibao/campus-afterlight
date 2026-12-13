import test from 'node:test';
import assert from 'node:assert/strict';
import {CameraRig} from '../src/ember/camera-rig.js';
import {compassRotation,syncCameraBearing} from '../src/ember/camera-bearing.js';
import {worldFromPixel} from '../src/ember/tiled-campus.js';

function cameraRail(clientWidth=1160,clientHeight=650){
  const rig=new CameraRig({clientWidth,clientHeight});
  const [x,z]=worldFromPixel(2056,1504);
  Object.assign(rig,{target:[x,4,z],height:86,follow:true});
  const bearing={},step={},turn={disabled:true,setAttribute(k,v){this[k]=v;}};
  function check(mark,action,aria){
    rig.update();
    const before=structuredClone({...rig});
    const preset=syncCameraBearing(rig,turn,bearing,step);
    assert.deepEqual({...rig},before);
    assert.equal(preset,rig.anglePreset);
    assert.equal(bearing.textContent,mark);
    assert.equal(step.textContent,action);
    assert.equal(turn.disabled,rig.dimetricIndex<0);
    assert.match(turn['aria-label'],aria);
    assert.equal(turn.title,turn['aria-label']);
  }
  return {rig,check};
}

test('东展廊：竖拖仅改变俯仰和转向可用性，横拖才改变方位读数',()=>{
  for(const size of [[720,405],[1160,650]]){
    const {rig,check}=cameraRail(...size);
    rig.setAnglePreset('dimetric');
    rig.turnDimetric();
    check('135°','↻90°',/方位 135 度，转向 90 度$/);
    rig.pitch+=132*.005;
    check('135°','自由',/自由观察，当前方位 135 度$/);
    assert.equal(rig.turnDimetric(),false);
    rig.yaw-=60*.006;
    check('114°','自由',/方位 114 度$/);
    rig.setAnglePreset('dimetric');
    check('135°','↻90°',/方位 135 度，转向 90 度$/);
  }
});

test('四个斜角循环；正北俯瞰和恢复上次巡察机位各有独立读数',()=>{
  const {rig,check}=cameraRail();
  rig.setAnglePreset('dimetric');
  for(const angle of [45,135,225,315]){
    const mark=String(angle).padStart(3,'0')+'°';
    check(mark,'↻90°',new RegExp('方位 '+angle+' 度，转向 90 度$'));
    rig.setAnglePreset('north');
    check('正北','俯瞰',/正北俯瞰，当前方位 0 度$/);
    assert.equal(rig.turnDimetric(),false);
    rig.setAnglePreset('dimetric');
    check(mark,'↻90°',/转向 90 度$/);
    assert.ok(rig.turnDimetric());
  }
  check('045°','↻90°',/方位 45 度，转向 90 度$/);
});

test('自由观察：跨过零点取整回绕，正顶偏转仍读水平朝向',()=>{
  const {rig,check}=cameraRail();
  for(const [degrees,mark] of [[-721,'359°'],[-.2,'000°'],[0,'000°'],[359.9,'000°'],[737,'017°']]){
    rig.yaw=degrees*Math.PI/180;
    check(mark,'自由',/自由观察/);
  }
  rig.pitch=Math.PI/2;
  rig.yaw=-Math.PI/2;
  check('270°','自由',/方位 270 度$/);
  rig.yaw=2*Math.PI;
  check('正北','俯瞰',/方位 0 度$/);
});

test('屏上指北与世界正北十米的真实投影重合：四斜角、俯仰、回绕及全图',()=>{
  for(const size of [[720,405],[1160,650]]){
    const {rig}=cameraRail(...size),[x,,z]=rig.target;
    rig.setAnglePreset('north');
    assert.equal(compassRotation(rig),0);
    for(const yaw of [45,135,225,315,0,-90,360,721,114.3735]){
      for(const pitch of [.35,Math.PI/6,Math.PI/6+132*.005,Math.PI/2]){
        rig.yaw=yaw*Math.PI/180;rig.pitch=pitch;rig.update();
        const a=rig.project([x,3.25,z]),b=rig.project([x,3.25,z-10]);
        const expected=Math.atan2(b.x-a.x,a.y-b.y);
        const needle=compassRotation(rig);
        assert.notEqual(needle,null);
        assert.ok(Math.abs(Math.sin((needle-expected)/2))<1e-6);
      }
    }
  }
});

test('北向几乎平行视线时收针；水平横看仍能准确指北',()=>{
  const {rig}=cameraRail();
  for(const pitch of [0,1e-10]){
    rig.pitch=pitch;
    for(const yaw of [0,Math.PI,2*Math.PI]){
      rig.yaw=yaw;rig.update();
      assert.equal(compassRotation(rig),null);
    }
    rig.yaw=Math.PI/2;rig.update();
    assert.equal(compassRotation(rig),Math.PI/2);
  }
  rig.setAnglePreset('north');
  assert.equal(compassRotation(rig),0);
});
