// R277 dormitories #357/#358. Six source floors face south; the unpublished
// elevations use two different circulation plans. All entrances remain closed.
import {DORM_FIRST_SOURCE} from './tiled-dorm-first-registration.js';
import {makeDormShells,DORM_PAIR_REPLACES} from './tiled-look-dorm-pair.js';
import {firstRoofs,firstRear} from './tiled-look-dorm-first-roofs.js';

const N=3107,S=3195,m=.2;
function building(k){
 const dx=k*505,L=1608.75+dx,source=DORM_FIRST_SOURCE[k];
 const openings={s:[],n:[],w:[],e:[]};
 source.rows.forEach(([t,f,cols],row)=>cols.forEach(([col,l,r])=>{
  const skew=.244*(3194-(t+f)*.5);
  openings.s.push({kind:'dorm',row,col,a:(l-skew-L)*m,b:(r-skew-L)*m,
   lo:4.02+3.4*row,hi:3+3.4*row+(row===5?2.68:2.91),src:[l,t,r,f]});
 }));
 for(let row=0;row<6;row++){
  const floor=3+3.4*row;
  // No.01: five paired sections of wide corridor glazing, an off-centre
  // dog-leg stair beside the bath. No.02: four groups of three tall sashes,
  // the west stair visible as a set of offset landings.
  const north=k?
    [[2.2,2.6,'stair'],[6.07,2.2,'stair'],...Array.from({length:4},(_,i)=>
      [0,1,2].map(j=>[13.24+i*16.6+j*4.23,j===2&&i===3?1.71:2.34,j===2&&i===3?'bath':'hall'])).flat(1)]:
    [...Array.from({length:5},(_,i)=>[[2.23+i*12.78,4.12,'hall'],[7.24+i*12.78,2.43,'hall']]).flat(1),
      [65.65,2.09,'stair'],[69.24,2.09,'stair'],[75.08,1.87,'bath']];
  for(const [col,[a,w,kind]] of north.entries()){
   const stairs=kind==='stair',bath=kind==='bath',off=stairs?((col%2===0)?.38:1.10):bath?1.72:k?.94:1.24;
   const lo=floor+off,h=stairs?1.73:bath?.89:k?1.89:1.45;
   openings.n.push({kind,row,col,a,b:a+w,lo,hi:lo+h});
  }
  for(const side of ['e','w']){
   const stair=k?side==='w':side==='e';
   if(stair){
    // 01 single broad central landing, 02 two offset narrow sashes.
    const lights=k?[[4.45,1.94,.39],[8.04,2.30,1.06]]:[[6.0+(row%2)*1.16,3.68,.68]];
    for(const [col,[a,w,off]] of lights.entries())
     openings[side].push({kind:'stair',row,col,a,b:a+w,lo:floor+off,hi:floor+off+1.73});
   }else if(k?row%2===1:row===1||row===4){
    const a=k?11.56:4.13;openings[side].push({kind:'bath',row,col:0,a,b:a+(k?1.83:2.36),
     lo:floor+1.64,hi:floor+2.52});
   }
  }
 }
 const frame=(l,t,r,b)=>[l+dx,t,r+dx,b];
 return {id:k?'dorm-02':'dorm-01',objectId:357+k,portalId:392+k,roofIds:k?[386,387,1008,1009,1170,1173]:[384,385,1170,1173],
  northOffset:-364,footprint:[L,N,L+395,S],center:(1800.5+dx-L)*m,dx,L,k,source,openings,
  southBayDepth:k?-.55:-.44,entryDepth:k?.62:.56,canopyDepth:k?1.32:1.61,
  door:frame(1780.5,3195.4,1821.3,3204.3),plaque:frame(1789,3173.4,1811.2,3188.2),
  canopy:frame(1775.4,3189.7,1824.7,3196.7),rainStacks:k?[10.44,44.20,76.72]:[13.65,64.25]};
}
export const DORM_FIRST=[building(0),building(1)];
export const DORM_FIRST_REPLACES=DORM_PAIR_REPLACES;
export function makeDormFirst(world,native){
 return makeDormShells(world,native,DORM_FIRST,(d,put)=>{firstRoofs(d,put);firstRear(d,put);},'r277-dorm-first');
}
