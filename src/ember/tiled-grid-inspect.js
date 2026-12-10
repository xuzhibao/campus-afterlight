// Camera-space inspection of the five actual glass faces of R277 lamp #627.
import {TILED_DISTRIBUTION_LIGHTS} from './tiled-look-distribution.js';

const glass=TILED_DISTRIBUTION_LIGHTS.filter(p=>p.role==='walk-receiver');
const cap=[
 Math.min(...glass.map(p=>p.boxPx[0])),Math.min(...glass.map(p=>p.boxPx[1])),
 Math.max(...glass.map(p=>p.boxPx[2])),Math.max(...glass.map(p=>p.boxPx[3])),
 Math.min(...glass.map(p=>p.y[0])),Math.max(...glass.map(p=>p.y[1])),
];
export const canInspectGridLamp=visit=>visit?.phase==='restored'&&visit.near===true;
export function lampHeadBounds(project,toWorld){
 const points=[];
 for(const x of [cap[0],cap[2]])for(const z of [cap[1],cap[3]]){
  const [wx,wz]=toWorld(x,z);
  for(const y of [cap[4],cap[5]])points.push(project([wx,y,wz]));
 }
 return {left:Math.min(...points.map(p=>p.x)),right:Math.max(...points.map(p=>p.x)),
  top:Math.min(...points.map(p=>p.y)),bottom:Math.max(...points.map(p=>p.y))};
}
// Translate the camera by the shortest screen-space vector that gives every
// face clearance from the visible instruments. No change of bearing or scale.
export function lampSightPan(head,width,height,panels,margin=18){
 const cx=(head.left+head.right)/2,cy=(head.top+head.bottom)/2;
 const mx=(head.right-head.left)/2+margin,my=(head.bottom-head.top)/2+margin;
 if(2*mx>width||2*my>height)return null;
 const blockers=panels.map(r=>({l:r.left-mx,r:r.right+mx,t:r.top-my,b:r.bottom+my}));
 const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
 const xs=[clamp(cx,mx,width-mx),mx,width-mx,...blockers.flatMap(r=>[r.l,r.r])];
 const ys=[clamp(cy,my,height-my),my,height-my,...blockers.flatMap(r=>[r.t,r.b])];
 let best=null,nearest=Infinity;
 for(const y of ys)for(const x of xs){
  if(x<mx||y<my||x>width-mx||y>height-my||blockers.some(r=>x>r.l&&x<r.r&&y>r.t&&y<r.b))continue;
  const dx=x-cx,dy=y-cy,d=dx*dx+dy*dy;
  if(d<nearest){nearest=d;best={dx,dy};}
 }
 return best;
}
