// The R223 rain shoulder and R269 limestone fan continue beyond the stand.
// z runs along the touchline, d is metres outboard from the survey.
// Only the two unpainted BLOCKED columns receive the folded inner bank.
import {vergeMesh,rng} from './tiled-verge-mesh.js';
import {NORTH_COURSES,northShoulder} from './tiled-look-north-verge.js';
import {westGardenZ,westGardenProfile} from './tiled-look-south-verge.js';
import {WEST_MATTE_PX} from './tiled-west-matte.js';

const {sin,cos,PI,min,max}=Math;
const clamp=t=>min(1,max(0,t));
const mix=(a,b,t)=>a+(b-a)*t;
const paint={
 stone:[1.44,1.43,1.29],coping:[1.85,1.79,1.5],slate:[.92,1.04,1.08],
 oldbrick:[1.86,1.35,1.1],iron:[.49,.65,.71],glass:[.98,1.18,1.2],
 silt:[1,1.07,1.11],earth:[1.49,1.35,1.17],clay:[1.36,1.25,.95],
 leaf:[.74,.96,.85],sunleaf:[1.59,1.91,1.37],moss:[1.07,1.35,.98],sage:[1.36,1.58,1.16],
 grass:[1.47,1.68,1.19],rush:[2.23,1.94,1.16],bark:[1.04,1,.86],
 distant:[1.05,1.25,1.28],haze:[.91,1.05,1.18],farrock:[1.27,1.38,1.44]
};

// Fade the successive seams together at their vertices. The ochre
// clay warms in the exposed cut; the compacted drain holds cold sediment.
const soil=[
 [-13,1.66,1.98,1.23],[-9,1.35,1.45,1.02],[-5,1.73,1.86,1.22],
 [-1,1.47,1.42,.94],[2,1.26,1.33,.95],[5,1.53,1.04,.72],
 [8,.68,.77,.76],[11,.62,.74,.83],[15,1.28,1.11,.83],
 [20,1.57,1.64,1.14],[29,1.21,1.46,1.03],[41,1.41,1.53,1.05],
 [68,1.14,1.27,1.02],[115,.94,1.08,1.05],[205,.72,.95,1.18],[3200,.71,.89,1.12]
];
function seam(d,z){
 const v=d+min(6,Math.abs(d)*.26)*(.67*sin(z*.113)+.28*cos(z*.27));
 let i=1;while(v>soil[i][0])i++;
 const a=soil[i-1],b=soil[i];
 const gain=.96+.092*sin(z*.27+d*.16)+.087*cos(z*.072-d*.31)+.097*cos(z*.67+d*.48);
 return [1,2,3].map(j=>gain*mix(a[j],b[j],(v-a[0])/(b[0]-a[0])));
}

export function makeWestVerge(bounds){
 const [west,north,east,south]=bounds,unit=(east-west)/2816;
 const [,top,width]=WEST_MATTE_PX,start=north+top*unit,end=westGardenZ(south),lip=width*unit;
 const random=rng(0x2269d0);
 const {face,cub,limb,meshes}=vergeMesh('west',(pig,[x,y,z],raised)=>{
  if(!raised)return seam(west-x,z);
  const wash=.98+.1*cos(z*.12+x*.18)+.075*sin(z*.19-x*.11)+.08*sin(z*.54+x*.31);
  const g=wash+.09*sin(x*.72-z*1.7);
  return paint[pig].map(c=>c*g);
 });
 const survey=NORTH_COURSES.map(t=>northShoulder(west,north,start-north,t));
 const zs=survey.map(p=>p[2]);
 for(let z=start+4;z<end-2;z+=4+random()*2.3)zs.push(z);
 zs.push(end);
 const sections=westGardenProfile(west);
 // The winding, dry swale cuts below the wall. Higher terraces have
 // broken limestone shelves; the far shoulder cools toward the horizon.
 const heights=[3.065,2.86,2.09,.41,-.35,.12,1.57,2.65,3.16,4.87,5.38,7.32,
  6.3,9.6,12,10,16,10,10,9,8,7,5,3];
 const profile=zs.map((z,i)=>{
  const n=clamp((z-north)/25),s=clamp((end-z)/29);
  return sections.map(([d,h],j)=>{
   if(!j)return survey[i]??[west,3.065,z];
   const rise=.44*sin(.08*z-.06*d)+.37*cos(.113*z+.042*d)+.26*sin(.21*z+.11*d);
   const drift=min(d*.33,6.4)*(.64*sin(.057*z)+.26*cos(.124*z)+.15*sin(.032*d+.026*z));
   const level=mix(3.08,mix(h,heights[j]+rise*min(d/8,1),s),n);
   return [west-d-n*s*drift,level,z];
  });
 });
 // Shared triangles, also used for rooting the scrub on sloping soil.
 function place(d,z,up=0){
  let i=1;while(z>zs[i])i++;
  const v=(z-zs[i-1])/(zs[i]-zs[i-1]);
  const edge=j=>mix(profile[i-1][j][0],profile[i][j][0],v);
  const x=west-d;
  let j=1;while(x<edge(j))j++;
  const a=profile[i-1][j],b=profile[i][j],c=profile[i][j-1],e=profile[i-1][j-1];
  const diag=mix(a[0],c[0],v),y=mix(a[1],c[1],v);
  return [x,x<diag?y+(x-diag)*(c[1]-b[1])/(c[0]-b[0])+up:
   y+(x-diag)*(e[1]-a[1])/(e[0]-a[0])+up,z];
 }
 for(let i=1;i<zs.length;i++)for(let j=1;j<sections.length;j++){
  const a=profile[i-1],b=profile[i];
  face([a[j],b[j],b[j-1],a[j-1]],'sage',false,(i+2*j)&3);
 }
 // Preserve the first stroke of the printed ground. The lip is almost
 // flush there, rising to a dry limestone bed immediately behind it.
 function bank(row,j){
  const z=zs[row],t=clamp((z-start)/11),s=clamp((end-z)/18);
  const dx=[0,2,6,10,lip][j],k=.48*sin(z*.13+j)+.37*cos(z*.28+.5*j);
  const dy=[3.065,3.18,3.23,3.19,3.074][j];
  const rise=[0,.16,.46,.18,0][j]*(.85+.88*k);
  const slide=j&&j<4?k*1.31*t*s:0;
  return [west+dx+slide,mix(3.043,dy+s*(j===4?-.044:rise),t),z];
 }
 for(let i=survey.length;i<zs.length;i++)for(let j=1;j<=4;j++){
  face([bank(i-1,j-1),bank(i,j-1),bank(i,j),bank(i-1,j)],'sage',false,(i*2+j)&3);
 }

 // Sheared and tilted five-sided stone. The lower strata are buried;
 // the exposed rim breaks the light differently on both reverse views.
 function shard([x,y,z],w,r,h,lean,top,side){
  const a=random()*.38+.27;
  const rim=Array.from({length:5},(_,i)=>{
   const t=a+2*PI*i/5,dx=cos(t)*w*(.76+.29*random()),dz=sin(t)*r;
   return [x+dx+lean*dz,y+h*(.84+random()*.22)+dx*.07,z+dz];
  });
  const foot=rim.map(([u,,v])=>[u-w*.18,y-.36-w*.26,v-.07]);
  for(let i=0;i<5;i++){
   const j=(i+1)%5;
   face([rim[j],rim[i],[x,y+h*1.17,z]],top,true,i&3);
   face([rim[i],rim[j],foot[j],foot[i]],side,true,i&3);
  }
 }
 // The surviving verge is scalloped with collapsed retaining slabs,
 // close enough to read as a continuous limit, without a gate or track.
 for(let z=start+2;z<end-3;){
  const r=1.19+random()*.95,x=west+8.89+.39*sin(z*.22)+.29*random();
  const old=sin(z*.081)>.38;
  shard([x,3.14,z],.62+random()*.49,r,.36+.35*random(),.085,old?'stone':'coping',old?'slate':'stone');
  if(random()<.53)shard([x-1.32,3.26,z+.3],.59,r*.69,.32,-.19,'stone','slate');
  z+=r*1.77;
 }
 // Weathered rock fans echo the broad, ochre R269 limestone seams.
 // Their terraces turn across the contours and open into blue-grey silt.
 for(const [py,reach,len,lean] of [[215,24,15,.21],[404,31,24,-.34],[642,22,29,.25],
  [903,28,18,.16],[1153,39,21,-.42],[1437,25,34,.31],[1742,35,26,-.27],
  [1985,27,18,-.32],[2147,27,31,.42],[2300,23,23,-.3],[2450,35,32,.31],[2641,22,18,-.19]]){
  for(let i=0;i<3;i++){
   const base=north+py*unit;
   for(let j=0;j<4-i;j++){
    const z=base+len*((j+.5*i)/4-.37),d=reach+lean*(z-base)+i*3.61;
    const pad=place(d,z,-.24),r=len*(.12+.08*random());
    shard(pad,2.3+random()*1.6,r,.93+random()*.86,-lean,i===2?'sage':j%2?'coping':'stone',i===1?'earth':'slate');
    if(i===0)shard(place(d-3.34,z-.46,-.17),1.75,r*.76,.84,-lean,'slate','silt');
   }
  }
 }

 // Broken inspection drains below the old slope. No walkable opening.
 for(const py of [274,769,1292,1684,2148,2378,2624]){
  const z=north+py*unit,[x,y]=place(4.3,z,-.39);
  cub(x,y,z,1.95,1.68,4.08,'coping','oldbrick');
  for(const k of [-1,1])cub(x-1.42,y-.72,z+1.89*k,2.38,1.43,.42,'stone','slate');
  for(const t of [-.74,.74]){
   const ring=(r,a,off)=>[x-off,y+.84+sin(a)*r,z+t+cos(a)*r];
   for(let j=0;j<8;j++){
    const a=PI*j/4,b=PI*(j+1)/4;
    face([ring(.64,a,1),ring(.64,b,1),ring(.46,b,1.21),ring(.46,a,1.21)],j%3?'stone':'coping',true);
    face([ring(.47,a,1.08),ring(.47,b,1.08),ring(0,a,1.07)],'iron',true);
   }
  }
 }
 function sedge(x,y,z,h){
  for(let i=0;i<3;i++){
   const a=i*2+random(),dx=.33*cos(a),dz=.32*sin(a);
   const tip=x+dz*1.7;
   // At 20° even the nearest dry blade clears the first native footstep.
   const high=min(y+h*(.78+.33*random()),2.97+(west+lip-tip)*.35);
   face([[x-dx,y,z-dz],[tip,high,z-dx],[x+dx,y,z+dz]],i===1?'rush':'sage',true);
  }
 }
 for(let z=start+2;z<end-2;z+=.85+random()*1.63){
  const d=9.8+sin(z*.057)*1.1+random()*3;
  sedge(...place(d,z,-.18),.85+random()*1.15);
  sedge(west+7.3+sin(z*.23)*.68,3.05,z,1.12+random()*.73);
  if(sin(z*.1)>.2)sedge(west+10.39,3.01,z+.41,.61+random()*.41);
 }
 // Irregular, wind-combed scrub, in pockets below the higher shelter belt.
 function tuft([x,y,z],r,h,far){
  const ring=Array.from({length:6},(_,i)=>{
   const t=i*PI/3+z,u=r*(.76+.41*random());
   return [x+cos(t)*u,y+h*(.28+.33*random()),z+sin(t)*u*.88];
  });
  for(let i=0;i<6;i++){
   const j=(i+1)%6;
   face([ring[j],ring[i],[x+r*.19,y+h,z]],far?'distant':i%3?'sunleaf':'sage',true,i&3);
   face([ring[i],ring[j],[x,y,z]],far?'farrock':'leaf',true,i&3);
  }
 }
 for(const [j,d] of [17,42,66,104,155].entries()){
  for(let z=start+9;z<end-11;z+=6+random()*9+j){
   if(sin(.08*z+j)+cos(.037*z-j*1.4)<-.54)continue;
   const [x,y]=place(d+random()*4+sin(z*.078)*2,z,-.49);
   const h=(4.55+j*1.48)*(.85+random()*.38),r=h*(.33+.09*random());
   limb([x,y,z],[x+.36,y+h*.71,z],h*.074,'bark');
   for(const k of [-1,1]){
    const tip=[x+r*k*.7,y+h*(k>0?.67:.53),z+k*.51];
    if(j<3)limb([x,y+h*.31,z],tip,.19,'bark');
    tuft([tip[0],tip[1]-h*.21,tip[2]],r,h*.61,j>2);
   }
  }
 }
 // Scattered slump below the outfalls, low brush on the old wall,
 // and occasional pale, storm-felled limbs run across the contour.
 for(let z=start+8;z<end-8;z+=5+random()*9){
  const base=5.9+sin(.23*z)*2.2;
  for(let i=0;i<3;i++){
   const d=base+random()*4,v=z+i*1.29,r=.64+random()*.79;
   shard(place(d,v,-.16),r*.69,r,.52+.59*random(),.43,i?'slate':'stone','silt');
   sedge(...place(d+.94,v,-.17),1.4+random());
  }
  const a=z+random()*4,d=1.48+cos(z*.35)*1.04;
  tuft([west+d,3.02,a],1.89,1.19+random()*.66,false);
  if(sin(z*.17)>.18)tuft([west+d+2.17,3.14,a+1.25],1.61,1.35,false);
  if(cos(z*.16)>.48){
   const root=place(14,z,-.29),fork=place(18,z+1,.69);
   limb(root,fork,.62,'bark');
   limb(fork,place(21,z+3,.25),.42,'stone');
   limb(fork,place(20,z-1,1.45),.31,'bark');
  }
 }
 return meshes();
}
