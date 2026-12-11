// Closed exteriors at the original R277 #359/360 footprints. The south face is
// measured from R206 and R31; the unseen north and ends are newly composed.
import {DORM_MIDDLE_SOURCE} from './tiled-dorm-middle-registration.js';
import {makeDormShells,DORM_PAIR_REPLACES} from './tiled-look-dorm-pair.js';
import {middleRoofs} from './tiled-look-dorm-middle-roofs.js';

const eave=23.4,N=3291,S=3379,m=.2;
const shadeAnchors=[
 [673,4,2,'zinc',.64],[674,3,5,'oxide',.78],[675,4,10,'zinc',.64],
 [676,3,14,'oxide',.78],[677,4,15,'zinc',.64],
];

function asset(k){
 const dx=k*505,L=1608.75+dx,source=DORM_MIDDLE_SOURCE[k],center=(1800.5+dx-L)*m;
 const openings={s:[],n:[],e:[],w:[]};
 source.rows.forEach(([t,f,columns],row)=>columns.forEach(([col,l,r])=>{
  const shear=.244*(3378-(t+f)*.5);
  openings.s.push({kind:'dorm',row,col,a:(l-shear-L)*m,b:(r-shear-L)*m,
   lo:4.02+3.4*row,hi:3+3.4*row+(row===5?2.68:2.91),src:[l,t,r,f]});
 }));
 for(let row=0;row<6;row++){
  const y=3+row*3.4;
  for(let col=0;col<(k?14:15);col++){
   const stair=k?col===10:col===2,bath=k?(col<2||col===12):col>11;
   if(stair&&row===0)continue;
   const x=k?2.4+col*5.37:1.83+col*5.06;
   const w=stair?(k?2.29:1.83):bath?(k?2.06:1.73):(k?2.56:2.88);
   const lo=y+(stair?(k?.62:.48):bath?1.64:1.14);
   openings.n.push({kind:stair?'stair':bath?'bath':'hall',row,col,
     a:x,b:x+w,lo,hi:lo+(stair?(k?2.13:2.22):bath?.93:1.61)});
  }
  for(const side of ['e','w']){
   const stair=k?side==='e':side==='w';
   if(stair){
    for(const [col,x] of (k?[5.05,10.04]:[4.34,8.63]).entries()){
     const lo=y+(col===0?(k?.51:.46):(k?.86:1.05));
     openings[side].push({kind:'stair',row,col,a:x,b:x+(k?1.9:2.16),lo,hi:lo+1.68});
    }
   }else if(row>0&&(k?row!==3:row%2===1)){
    const x=k?11.15:5.10,lo=y+1.65;
    openings[side].push({kind:'bath',row,col:row,a:x,b:x+(k?2.63:2.13),lo,hi:lo+1.0});
   }
  }
 }
 // On the unpublished returns, keep each bay in its own family of salvaged
 // glass. A landing shares its colour range with the next landing, not with
 // the warm curtain in the south third-floor room.
 if(source.returnGlass)for(const [side,offset] of [['n',0],['w',1],['e',2]]){
  for(const o of openings[side]){
   const chips=source.returnGlass[o.kind];
   o.glassRect=chips[(2*o.row+o.col+Math.floor(o.col/3)+offset)%chips.length];
  }
 }
 const shades=k?shadeAnchors.map(([id,row,col,color,reach])=>{
  const {a,b,lo,hi}=openings.s.find(o=>o.row===row&&o.col===col);
  return {id,row,col,color,reach,a,b,lo,hi};
 }):[];
 // Source doors are visual porch objects with no native enter binding.
 const addX=(l,t,r,f)=>[l+dx,t,r+dx,f];
 return {id:k?'dorm-04':'dorm-03',objectId:359+k,footprint:[L,N,L+395,S],center,k,dx,L,
  eave,source,openings,shades,northOffset:-180,southBayDepth:k?-.47:-.52,
  entryDepth:k?.57:.65,canopyDepth:k?1.58:1.34,
  portalId:394+k,roofIds:k?[390,391,1171,1173]:[388,389,1171,1173],
  plaque:addX(1789,3357.4,1811.2,3372.2),door:addX(1780.5,3379.4,1821.3,3388.3),
  canopy:addX(1775.4,3373.7,1824.7,3380.7),
  rainStacks:k?[9.1,55.84]:[16.65,71.30],
 };
}
export const DORM_MIDDLE=[asset(0),asset(1)];
export const DORM_MIDDLE_REPLACES=DORM_PAIR_REPLACES;
export function makeDormMiddle(world,native){
 return makeDormShells(world,native,DORM_MIDDLE,middleRoofs,'r277-dorm-middle');
}
