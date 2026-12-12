// Old botany nursery: the chipped sockets and leaning ironwork stand in
// the unwalkable margin. The earth behind them rises into a rough bank.
// Nothing alters the theatre print or the original stone flags on the lip.
import {vergeMesh,rng} from './tiled-verge-mesh.js';
import {THEATRE_TURF} from './tiled-north-lawn-registration.js';
import {NORTH_MATTE_PX} from './tiled-north-matte.js';

const {sin,cos,PI}=Math;
const paint={
 stone:[1.83,1.83,1.78],coping:[2.93,2.86,2.34],slate:[.69,.74,.75],
 oldbrick:[2.84,1.38,.88],iron:[.59,.72,.76],glass:[1.04,1.38,1.34],
 silt:[1.73,1.87,1.71],earth:[1.35,1.16,1.04],furrow:[1.43,1.48,1.22],
 leaf:[.76,1,.92],moss:[1.12,1.42,.92],sage:[1.35,1.64,1.14],
 grass:[1.82,2.11,1.34],rush:[2.7,2.41,1.51]
};
export function makeNorthRail(worldFromPixel){
 const random=rng(0x6619ad),[px,,end,line]=NORTH_MATTE_PX;
 const [west,edge]=worldFromPixel(px,line),[east]=worldFromPixel(end,line);
 const {face,cub,limb,meshes}=vergeMesh('nursery',(pig,[x,y,z])=>{
  const dusk=.9+.095*sin(x*.41+z*1.07)+.072*cos(x*1.24-z*.58);
  const k=y<3.3?dusk+.025:dusk+.087;
  return paint[pig].map(a=>a*k);
 });
 // Cast footings and surviving oxide bands. Thin returns rake away from
 // the lawn. Even the far crest clears a camera ray at the 20° stop.
 // Shorter iron collars across the theatre's original R194 paint runs
 // let even the reverse 20° sweep see the lowest three rows of ink.
 const runs=THEATRE_TURF.flat();
 const [lo]=worldFromPixel(Math.min(...runs.map(([u])=>u)),line);
 const [hi]=worldFromPixel(Math.max(...runs.map(([u,d])=>u+d.length)),line);
 const spans=144,step=(east-west-.96)/spans;
 let previous,stay;
 for(let i=0;i<=spans;i++){
  const x=west+.48+step*i+(i&&i<spans?.42*(random()-.5):0);
  const z=edge-1.81-.03*cos(i*.31),h=3.69+.088*random();
  const worn=random()<.21,dx=(random()-.5)*(worn?.44:.16);
  const short=x>=lo-step&&x<=hi+step,capY=h-(short?.135:0);
  const cap=[x+dx,capY,z-.17],bar=[x+dx*.77,h-(short?.223:.165),z-.14];
  cub(x,2.99,z+.584,.84,.248,.373,'stone','slate');
  cub(x,3.238,z+.532,worn?.53:.68,.095,.336,worn?'stone':'coping','stone');
  limb([x,3.254,z+.481],cap,.273,worn?'glass':'iron');
  cub(cap[0],capY-.152,cap[2],.293,.154,.295,worn?'stone':'coping',i%4?'oldbrick':'coping');
  if(previous){
   // Tension joints dip at different rates but never open into a gate.
   const mid=bar.map((a,j)=>(a+previous[j])*.5);
   mid[1]-=.042+(worn?.125:.04)*random();
   limb(previous,mid,.148,'iron');limb(bar,mid,.148,'iron');
   // Reused plot-number uprights stay behind the grass; old red oxide
   // and chalk bands face both the campus and the specimen garden.
   if(i<spans&&(i%12===1||i%12===4||i%12===9)){
    const back=edge-6.85+.25*sin(i),top=4.52+.22*cos(i*1.2);
    cub(x,3,back,.63,.367,.52,'stone','slate');
    cub(x,3.367,back,.37,top-3.367,.34,'coping',worn?'stone':'oldbrick');
    cub(x,top-.395,back,.394,.185,.35,'coping');
    cub(x,top,back,.473,.116,.45,'coping','stone');
    const head=[x,top-.44,back];
    limb(head,bar,.182,'glass');
    if(stay){
     const sag=head.map((v,j)=>(v+stay[j])*.5);
     sag[1]-=.21+.019*(head[0]-stay[0]);
     limb(stay,sag,.114,'iron');limb(head,sag,.114,'iron');
    }
    stay=head;
   }
  }
  previous=bar;
 }
 // The forebank is continuous at shared sections, with dry straw along
 // its crest and charcoal humus in the troughs. Keep the full planted
 // profile north of the R277 stone and plant group, including stalk tips.
 function cut(x){
  const ridge=edge-11.12+.97*cos(.091*x)+.51*sin(.43*x)+.42*random();
  const thick=1.76+.58*sin(x*.17)+.53*random();
  const y=3.49+.24*cos(x*.32)+.29*random();
  return [[x,3.045,ridge-thick*1.39],[x,y-.11,ridge-thick*.57],
   [x,y,ridge],[x,3.26,ridge+.89*thick],[x,3.036,ridge+1.45*thick]];
 }
 function sedge(x,y,z,tone){
  const phase=2*PI*random(),h=.59+random()*.93;
  const thicket=sin(x*.37)+cos(x*.14)>-.07;
  if(thicket){
   // Staggered clumps of broom, rooted on the same triangle seam.
   const base=[x,y-.32,z],crown=[x+.17,y+h*1.15,z-.14];
   const ring=Array.from({length:6},(_,k)=>{
    const a=phase+k*PI/3,r=.76+.23*sin(x+k*11);
    return [x+cos(a)*r,y+h*(.44+.14*cos(x+k*13)),z+sin(a)*r];
   });
   for(let k=0;k<6;k++){
    const next=ring[(k+1)%6];
    face([base,ring[k],next],k%2?'leaf':'moss',true,k);
    face([crown,next,ring[k]],k%3?'sage':tone,true,k);
   }
  }
  for(let j=0;j<5;j++){
   const a=phase+j*2.4,u=cos(a),v=sin(a),l=.36+random()*.69;
   const bud=[x+u*l,y+h*(1.18-.118*j),z+v*l],wide=.16+.095*random();
   const left=[x+u*l*.44-v*wide,y+h*.35,z+v*l*.44+u*wide];
   const right=[x+u*l*.4+v*wide,y+h*.33,z+v*l*.4-u*wide];
   const base=[x,y-.17,z],rib=[x+u*l*.6,y+h*.48,z+v*l*.6];
   face([base,left,rib],'leaf',true);face([base,rib,right],'moss',true);
   face([left,bud,rib],tone,true);face([rib,bud,right],j===1?'rush':'sage',true);
  }
 }
 let a=cut(west+.02);
 while(a[0][0]<east-.02){
  const b=cut(Math.min(east-.02,a[0][0]+1.9+1.84*random()));
  const x=(a[0][0]+b[0][0])*.5;
  const dry=sin(x*.23)+.72*cos(x*.062)>.72;
  const soil=dry?['furrow','earth','grass','silt']:['silt','moss','sage','furrow'];
  for(let i=0;i<4;i++){
   face([a[i],a[i+1],b[i+1]],soil[i],true,i);
   face([a[i],b[i+1],b[i]],soil[i],true,i^3);
  }
  if(x>west+1.1&&x<east-1.1){
   for(const t of random()<.45?[.26,.76]:[.5]){
    const [u,y,z]=a[2].map((p,i)=>p+t*(b[2][i]-p));
    if(u>west+1.1&&u<east-1.1)sedge(u,y,z,dry?'rush':'grass');
   }
  }
  a=b;
 }
 return meshes()[0];
}
