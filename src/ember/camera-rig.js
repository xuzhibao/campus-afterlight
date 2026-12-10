export const V3={sub:(a,b)=>a.map((x,i)=>x-b[i]),add:(a,b)=>a.map((x,i)=>x+b[i]),dot:(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross:(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit:a=>{const n=Math.hypot(...a)||1;return a.map(x=>x/n)},scale:(a,s)=>a.map(x=>x*s)};
export const M4={mul:(a,b)=>{const o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)for(let k=0;k<4;k++)o[c*4+r]+=a[k*4+r]*b[c*4+k];return o},ortho:(l,r,b,t,n,f)=>new Float32Array([2/(r-l),0,0,0,0,2/(t-b),0,0,0,0,-2/(f-n),0,-(r+l)/(r-l),-(t+b)/(t-b),-(f+n)/(f-n),1]),look:(eye,at)=>{const z=V3.unit(V3.sub(eye,at)),x=V3.unit(V3.cross([0,1,0],z)),y=V3.cross(z,x);return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-V3.dot(x,eye),-V3.dot(y,eye),-V3.dot(z,eye),1])},point:(a,p)=>[a[0]*p[0]+a[4]*p[1]+a[8]*p[2]+a[12],a[1]*p[0]+a[5]*p[1]+a[9]*p[2]+a[13],a[2]*p[0]+a[6]*p[1]+a[10]*p[2]+a[14]]};


const NORTH_PITCH=Math.PI/2, DIMETRIC_PITCH=Math.PI/6;
const DIMETRIC_YAWS=[45,135,225,315].map(deg=>deg*Math.PI/180);
const sameAngle=(a,b)=>{
  const d=a-b;
  return Math.abs(Math.atan2(Math.sin(d),Math.cos(d)))<1e-9;
};

// The view matrix uses the same axes as ground picking, including at true
// overhead, where deriving right from global up loses the camera bearing.
function viewFromBasis(eye, right, up, back) {
  return new Float32Array([
    right[0],up[0],back[0],0,
    right[1],up[1],back[1],0,
    right[2],up[2],back[2],0,
    -V3.dot(right,eye),-V3.dot(up,eye),-V3.dot(back,eye),1,
  ]);
}

export class CameraRig {
  constructor(canvas) {
    this.canvas=canvas;
    this.target=[26,5,418];
    this.yaw=.22;
    this.pitch=.91;
    this.height=295;
    this.follow=false;
    this.lastDimetric=0;
    this.update();
  }

  get dimetricIndex() {
    return sameAngle(this.pitch,DIMETRIC_PITCH)?DIMETRIC_YAWS.findIndex(yaw=>sameAngle(this.yaw,yaw)):-1;
  }

  get anglePreset() {
    if (sameAngle(this.pitch,NORTH_PITCH)&&sameAngle(this.yaw,0)) return 'north';
    return this.dimetricIndex>=0?'dimetric':null;
  }

  setAnglePreset(id) {
    if (id==='north') {
      this.yaw=0;
      this.pitch=NORTH_PITCH;
    } else if (id==='dimetric') {
      this.yaw=DIMETRIC_YAWS[this.lastDimetric];
      this.pitch=DIMETRIC_PITCH;
    } else {
      return false;
    }
    this.update();
    return true;
  }

  turnDimetric() {
    const index=this.dimetricIndex;
    if (index<0) return false;
    this.lastDimetric=(index+1)%DIMETRIC_YAWS.length;
    return this.setAnglePreset('dimetric');
  }

  update() {
    const aspect=this.canvas.clientWidth/this.canvas.clientHeight;
    const sx=Math.sin(this.yaw), cz=Math.cos(this.yaw), cp=Math.cos(this.pitch);
    this.back=[sx*cp,Math.sin(this.pitch),cz*cp];
    this.right=[cz,0,-sx];
    this.up=V3.cross(this.back,this.right);
    this.eye=V3.add(this.target,V3.scale(this.back,1500));
    this.view=viewFromBasis(this.eye,this.right,this.up,this.back);
    this.projection=M4.ortho(-this.height*aspect/2,this.height*aspect/2,-this.height/2,this.height/2,1,4000);
    this.vp=M4.mul(this.projection,this.view);
  }

  project(p) {
    const q=M4.point(this.vp,p);
    return {x:(q[0]*.5+.5)*this.canvas.clientWidth,y:(.5-q[1]*.5)*this.canvas.clientHeight,depth:q[2]};
  }

  ground(x,y) {
    const w=this.canvas.clientWidth,h=this.canvas.clientHeight;
    const dx=(x/w-.5)*this.height*w/h,dy=(.5-y/h)*this.height;
    const p=V3.add(this.target,V3.add(V3.scale(this.right,dx),V3.scale(this.up,dy)));
    return V3.add(p,V3.scale(this.back,(3.25-p[1])/this.back[1]));
  }

  pan(dx,dy) {
    const s=this.height/this.canvas.clientHeight;
    this.target[0]-=dx*s*this.right[0];
    this.target[2]-=dx*s*this.right[2];
    const step=dy*s/Math.max(.25,Math.sin(this.pitch));
    this.target[0]-=step*Math.sin(this.yaw);
    this.target[2]-=step*Math.cos(this.yaw);
    this.follow=false;
    this.update();
  }
}
