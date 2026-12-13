// The former botany plots behind North Teaching. All objects are beyond
// the Tiled survey. Only the angled ground skirt folds over the empty matte;
// reference art, classroom volumes, navigation and the arena stay separate.
import {NORTH_MATTE_PX} from './tiled-north-matte.js';
import {vergeMesh,rng} from './tiled-verge-mesh.js';

// Signed metres outward from the north edge. High ditch bank, silty bed,
// specimen garden and two stepped windbreaks. Stations spread out with depth.
const profile=[
 [0,3.08],[2,3.17],[4,2.96],[7,1.7],[9.5,.82],[12,.63],[15,1.14],
 [18,2.5],[22,2.87],[29,2.84],[38,2.58],[48,2.33],[59,3.4],[74,4.78],
 [93,3.86],[114,5.2],[139,7.48],[176,9.24],[232,5.55],[343,6.45],
 [555,7.8],[990,9.2],[1720,10.1],[3100,11.83]
];
const {sin,cos,PI}=Math;
const ground=(x,s)=>{
 let j=0;
 while(j<profile.length-2&&profile[j+1][0]<s)j++;
 const [a,h]=profile[j],[b,H]=profile[j+1];
 const rise=Math.min(1,s/12)*(.22*sin(.083*x+.119*s)+.17*cos(.151*x-.061*s)+.41*sin(.031*x+.025*s));
 return h+(H-h)*(s-a)/(b-a)+rise;
};
const stream=(x,s)=>s+Math.min(s*.113,4.6)*(.73*sin(.045*x+.024*s)+.25*cos(.101*x-.05*s));
// Shared vertices sample one continuous soil ramp rather than picking a
// colour per quad. The furrow floor cools; its crown dries to warm ochre.
const soilRamp=[
 [0,1.15,1.22,1.09],[4,1.1,1.15,.94],[8,1.17,.87,.71],
 [11,.61,.68,.61],[14,.82,.88,.66],[18,1.36,1.38,.96],
 [30,1.35,1.49,1.12],[64,1.06,1.26,1.07],[112,.82,1.02,.94],
 [180,.78,.93,1.13],[3100,.72,.84,1.09]
];
function weatheredSoil(x,s){
 let j=1;
 while(j<soilRamp.length-1&&s>soilRamp[j][0])j++;
 const a=soilRamp[j-1],b=soilRamp[j],t=(s-a[0])/(b[0]-a[0]);
 const k=1+.105*sin(x*.093-s*.072)+.09*cos(x*.157+s*.125)+.06*sin(x*.027+s*.138);
 return [1,2,3].map(i=>k*(a[i]+t*(b[i]-a[i])));
}

// The side returns meet both the outer lip and the surveyed shoulder.
export const NORTH_RETURN=[12,25,40,58,85,119,170,240,355,561,990,1720,3100];
export function northShoulder(x,north,skirt,t){
   const wave=sin(x*.098+t*4)*.71+cos(x*.201-t*3)*.29;
   const u=t+wave*t*(1-t)*.51;
   return [x,3.08+u*(.096*(1+wave)*(1-u)*2-.037),north+u*skirt];
}
export const NORTH_COURSES=[0,.19,.37,.64,.82,.96,1];

export function makeNorthVerge([west,north,east]){
 const skirt=NORTH_MATTE_PX[3]*(east-west)/NORTH_MATTE_PX[2];
 // Linear albedo gains belong to these particular faces, never to
 // the shared atlas. Sunlit blades pick up the hue of the native lawn;
 // receding foliage cools and loses contrast across the higher terraces.
 function tint(pig,[x,,z],relief){
  const s=north-z;
  if(!relief&&pig==='sage'&&s>=-.001)return weatheredSoil(x,s);
  if(s<.01){
   const f=Math.max(0,-s/skirt),k=.93+.17*sin(x*.14-s*.19)+.06*sin(x*.43+s*.35);
   if(pig==='stone')return [1.15,1.11,1.06];
   return [(1.15+.62*f)*k,(1.22+.95*f)*k,(1.09+.43*f)*k];
  }
  const shade=.95+.16*sin(x*.085-s*.042)+.11*cos(x*.127+s*.15);
  switch(pig){
   case 'leaf':return [.9,1.14,1.14];
   case 'sunleaf':return [1.56*shade,1.94*shade,1.42*shade];
   case 'sage':return [1.49*shade,1.76*shade,1.24*shade];
   case 'grass':return [1.33*shade,1.54*shade,1.17*shade];
   case 'moss':return [1.04*shade,1.31*shade,1.16*shade];
   case 'rush':return [1.87,1.48,.98];
   case 'oldbrick':return [1.55,1.23,1.06];
   case 'timber':return [1.54,1.31,1.18];
   case 'coping':return [1.66,1.65,1.49];
   case 'stone':return [1.36,1.45,1.44];
   case 'furrow':return [1.28,1.11,.97];
   case 'earth':return [1.67,1.28,.96];
   case 'silt':return [.86,.97,1.12];
   case 'distant':return [.98*shade,1.21*shade,1.32*shade];
   default:return [1,1,1];
  }
 }
 const {face,cub,limb,meshes}=vergeMesh('north',tint);
 const random=rng(0x7a1b04);
 const point=(x,s,lift=0)=>[x,ground(x,s)+lift,north-s];
 const beyond=NORTH_RETURN;
 const xs=beyond.map(d=>west-d).reverse();
 for(let x=west;x<east;x+=7.8)xs.push(x);
 xs.push(east,...beyond.map(d=>east+d));
 for(let i=0;i<xs.length-1;i++){
  const l=xs[i],r=xs[i+1];
  for(let j=1;j<profile.length;j++){
   const a=profile[j-1][0],b=profile[j][0];
   const at=(x,s)=>point(x,stream(x,s));
   face([at(l,b),at(l,a),at(r,a),at(r,b)],'sage',false,(i+j*2)&3);
  }
  if(l<west||r>east)continue;
  // Cut a broken grassy shoulder into the three unpainted rows only.
  // Vary the bank width at shared vertices, not the surveyed edge.
  const bank=(x,t)=>northShoulder(x,north,skirt,t);
  const courses=NORTH_COURSES;
  for(let j=1;j<courses.length;j++){
   const t=courses[j-1],u=courses[j],d=sin(l*.12+t*5)+cos(l*.06-t*4);
   const soil=j===6?'stone':j===1&&d>.4?'earth':'sage';
   face([bank(l,t),bank(l,u),bank(r,u),bank(r,t)],soil,false,(i+j)&3);
  }
 }
 // Below the original lawn: mismatched salvaged brick bays, old concrete
 // caps, worn joints and sloughed-out sections. No breaks read as gates.
 for(let x=west-12;x<east+10;){
  const w=3.4+random()*4.1,s=5.5+.54*sin(x*.06),z=north-s;
  const y=ground(x,s)-.87,h=1.63+.43*sin(.39*x)+random()*.23;
  cub(x+w/2,y,z,w-.05,h,.54,'stone',random()>.14?'oldbrick':'stone');
  if(random()>.18)cub(x+w/2,y+h,z,w,.14,.73,'coping','stone');
  if(random()>.27)cub(x+.03,y-.15,z,.58,h+.43,.83,'coping','oldbrick');
  if(random()>.76)cub(x+.8,y-.43,z-.56,1.12,.58,.76,'slate','oldbrick');
  x+=w;
 }
 // Silt hummocks and winter reed fans break up the bottom of the drain.
 for(let x=west-20;x<east+20;x+=1+random()*4){
  const s=stream(x,9.28+random()*4.75);
  for(let j=0;j<3;j++){
   const u=x+random()*2,v=s+random(),h=.62+random()*1.07;
   const [a,y,z]=point(u,v,-.22),w=.23+random()*.35;
   const p=[a+h*(random()-.72),y+h,z+.28];
   face([[a-w,y,z],p,[a+w,y,z]],j?'rush':'moss',true);
   face([[a,y,z-w],p,[a,y,z+w]],j?'sage':'grass',true);
  }
 }
 // Low, overlapping radial lobes. Each ring has its own wind lean and real
 // facets on the underside to keep the reverse view legible from below.
 function crown(x,y,z,r,h,tint,n=6){
  const a=random()*PI,dx=(random()-.7)*r*.64;
  const ring=Array.from({length:n},(_,i)=>{
   const t=a+i*PI*2/n,u=r*(.76+random()*.44);
   return [cos(t)*u,sin(t)*u*.89];
  });
  const rim=ring.map(([u,v])=>[x+u,y+h*(.26+.32*random()),z+v]);
  const upper=ring.map(([u,v])=>[x+u*.71+dx*.6,y+h*(.62+.31*random()),z+v*.74]);
  const bottom=[x,y,z],top=[x+dx,y+h,z+r*.12];
  for(let i=0;i<n;i++){
   const j=(i+1)%n;
   face([bottom,rim[i],rim[j]],tint===2?'distant':'leaf',true);
   face([rim[j],rim[i],upper[i],upper[j]],tint===2?'distant':(i+tint)%3?'sunleaf':'leaf',true,i&3);
   face([upper[j],upper[i],top],['sage','grass','distant',i%2?'rush':'sunleaf'][tint],true,i&3);
  }
 }
 // Five disused vine galleries. Each has a different failed bay; broken
 // cross-pieces sag with their creepers. Timber and ash occupy the floor.
 function pergola(x,s,bays,breakAt){
  const crest=(i,side)=>{
   const sag=Math.max(0,1-Math.abs(i-breakAt)*.67);
   return point(x+i*3.2+sag*.42,s+side*2.11-sag*.51,3.31-sag*(side>0?1.27:2.13));
  };
  for(let i=0;i<=bays;i++){
   const u=x+i*3.2;
   for(const side of [-1,1]){
    const foot=point(u,s+side*2.11,-.47),head=crest(i,side);
    cub(foot[0],foot[1],foot[2],.58,1.02,.56,'coping','oldbrick');
    limb(foot,head,.32,'stone');
    if(i<bays)limb(head,crest(i+1,side),.29,'timber');
   }
   limb(crest(i,-1),crest(i,1),.31,'coping');
   if(i>=bays)continue;
   const mix=(side,t)=>crest(i,side).map((v,k)=>v+(crest(i+1,side)[k]-v)*t);
   if(i!==breakAt)for(const t of [.33,.66])limb(mix(-1,t),mix(1,t),.14,'timber');
   if(i!==breakAt-1){
    const [a,y,z]=mix(i%2?1:-1,.51);
    crown(a,y-.61,z,1.83,1.38,i%3?0:3,5);
   }else limb(crest(i,-1),point(u+2.7,s+.55,.08),.22,'timber');
  }
 }
 for(const row of [[-205,29,5,1],[-33,25,8,3],[47,30,6,4],[121,23,4,2],[212,29,7,5]])pergola(...row);
 // A staggered brushed seed bed forms the ground contact below the old
 // orchard espaliers. Leave interruptions between the planted districts.
 for(const [x,s,w,n] of [[-247,17,27,4],[-168,25,42,4],[-108,18,29,6],[-66,31,24,3],
  [-32,32,28,4],[6,21,19,3],[31,37,36,3],[86,19,23,5],[125,31,30,4],[173,18,18,4],[224,37,28,3],[268,23,26,4]]){
  for(let j=0;j<n;j++){
   const start=x+j*.38+random(),v=s+j*3.18;
   for(let k=0;k<4;k++){
    const l=start+k*w/4,r=l+w/4;
    face([point(l,v+2,.13),point(l,v,.13),point(r,v,.13),point(r,v+2,.13)],j%3?'furrow':'earth',false,k&3);
   }
   for(const u of [start,start+w]){
    const [a,y,z]=point(u,v+1,-.29);
    cub(a,y,z,.35,.72,2.15,'coping','stone');
   }
  }
 }
 // Multi-stemmed orchard trees, pollard rows and the higher shelter belt.
 // Crown heights taper towards the survey; there is no billboard rotation.
 for(const [row,s0] of [19,41,62,94,131,175].entries()){
  for(let x=west-61;x<east+50;x+=6+random()*9+row*1.3){
   const s=s0+sin(.049*x+row)*Math.min(2+row*2,9)+random()*(3+row);
   if(sin(x*.068+row*1.8)+cos(x*.022-row*2)<-.78||random()<.09)continue;
   if(!row&&((x>118&&x<139)||(x>-37&&x<-3)))continue;
   const [a,y,z]=point(x,s,-.58),h=(4.38+row*1.48)*(.86+.43*random()),r=h*(.38+.12*random());
   const dx=(random()-.62)*1.44,dead=random()<.13;
   if(row<3){
    // Low moss socket, clipped by the slope under each pollarded trunk.
    const pit=[point(x-r*.85,s,.12),point(x-r*.4,s-r*.58,.12),point(x+r*.58,s-r*.54,.12),
     point(x+r,s,.12),point(x+r*.38,s+r*.42,.12),point(x-r*.43,s+r*.48,.12)];
    face(pit.slice(0,4),'silt',false);
    face([pit[0],...pit.slice(3)],'silt',false);
   }
   limb([a,y,z],[x+dx,y+h*.71,z],h*.081,'bark');
   for(const side of [-1,1]){
    const u=side*r*.61,t=side===1?.36:.57;
    if(row<=2||dead)limb([a+dx*.39,y+h*(t-.13),z],[x+u,y+h*(t+.24),z+side*.61],h*.037,'bark');
    if(dead)continue;
    const tint=row>=4?2:random()<.13?3:side===1?0:1;
    crown(x+u,y+h*t,z+side*.59,r,h*.64,tint,row<=2?6:5);
   }
  }
 }
 return meshes();
}
