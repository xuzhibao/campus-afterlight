// Slough below the propagation yard. The native survey owns every footstep;
// only the five verified matte spans and the off-campus basin get new soil.
import {EAST_BANK_BANDS} from './tiled-east-bank-mask.js';
import {NORTH_COURSES,NORTH_RETURN,northShoulder} from './tiled-look-north-verge.js';
import {eastGardenProfile} from './tiled-look-south-verge.js';
import {vergeMesh,rng} from './tiled-verge-mesh.js';

const {sin,cos,PI,min,max}=Math;
const clamp=t=>min(1,max(0,t));
const mix=(a,b,t)=>a+(b-a)*t;
const grain={
 oldbrick:[1.74,1.31,1.18],coping:[1.85,1.8,1.57],stone:[1.19,1.4,1.34],iron:[.82,1.04,1.04],
 timber:[1.72,1.74,1.38],bark:[1.08,.98,.91],furrow:[1.03,.89,.78],
 rush:[2.06,1.82,1.04],leaf:[.72,1.02,1.01],sunleaf:[1.61,2.07,1.52],
 grass:[1.26,1.72,1.22],sage:[1.55,1.74,1.09],distant:[.98,1.3,1.42],
 moss:[1.01,1.37,.97],haze:[1.08,1.23,1.38],slate:[.69,.86,.97]
};
// Linear pigment gains on the existing R277 samples. Runoff-scarred clay,
// algae in a shallow dry channel, then two ragged bands of old willow.
const ramp=[
 [-13,.77,1,.76],[-11,1.36,1.67,1.19],[-7,1.62,1.84,1.11],[-3,1.16,1.43,1.07],
 [0,1.32,1.52,1.12],[3,1.55,1.14,.85],[7,.67,.9,.9],[11,.53,.76,.78],
 [15,.72,1.03,1.02],[21,1.16,1.44,1.16],[28,1.62,1.6,1.04],[48,1.16,1.35,1.05],
 [91,.96,1.23,1.04],[178,.8,1.04,1.23],[3300,.73,.91,1.14]
];
export function makeEastVerge([west,north,east]){
 const unit=(east-west)/2816,local=px=>north+px*unit;
 const start=local(EAST_BANK_BANDS[0][1]),end=local(EAST_BANK_BANDS.at(-1)[3]);
 const random=rng(0xe246c5);
 const {face,cub,limb,meshes}=vergeMesh('east',(pig,[x,,z],raised)=>{
  const d=x-east;
  const k=.97+.094*sin(z*.16+d*.22)+.087*cos(z*.074-d*.11)+.064*sin(z*.39+d*.57);
  if(raised)return grain[pig].map(c=>c*(k+.075*cos(x*.7-z*1.69)));
  const v=d+min(max(d*.12,0),4.3)*(.86*sin(z*.078)+.44*cos(z*.15+d*.06));
  let j=1;while(v>ramp[j][0])j++;
  const a=ramp[j-1],b=ramp[j],t=(v-a[0])/(b[0]-a[0]);
  const f=clamp((end-z)/26),n=clamp((z-north)/18);
  const k0=1+.105*sin(x*.093)+.09*cos(x*.157)+.06*sin(x*.027);
  return [1,2,3].map(i=>mix([0,1.15,1.22,1.09][i]*k0,mix(1,k*mix(a[i],b[i],t),f),n));
 });

 const survey=NORTH_COURSES.map(t=>northShoulder(east,north,start-north,t));
 const zs=survey.map(p=>p[2]);
 const turns=EAST_BANK_BANDS.slice(1).map(([x,z])=>local(z));
 for(let z=start+4;z<end-2;z+=4.5+random()*1.6)if(turns.every(a=>Math.abs(a-z)>1))zs.push(z);
 zs.push(...turns,end);zs.sort((a,b)=>a-b);
 const profile=eastGardenProfile(east);
 const elevation=[3.065,2.79,2.04,.92,.75,1.06,1.84,2.72,2.81,4.27,3.66,6.41,
  7.72,6.83,9.02,10.2,9,13.1,11.2,11.6,8.6,9.3,8.4,8.15];
 const rows=zs.map((z,i)=>{
  if(!i)return [survey[0],...NORTH_RETURN.map(d=>[east+d,3.08,north])];
  const a=clamp((z-north)/32),b=clamp((end-z)/36);
  return profile.map(([s,h],j)=>{
   if(!j)return survey[i]??[east,3.065,z];
   const swell=.28*sin(z*.18-s*.07)+.24*cos(z*.091+s*.1)+.49*sin(z*.055+s*.05);
   const lean=min(s*.26,5.9)*(.69*sin(z*.075)+.4*cos(.039*z+.02*s)+.12*cos(z*.14));
   return [east+s+a*b*lean,mix(3.08,mix(h,elevation[j]+swell*min(s/10,1),b),a),z];
  });
 });
 // Zip the 14 original north vertices to the 24 garden stations; the
 // remaining courses use shared faces right down to the southern return.
 const [first,next]=rows;
 for(let i=0,j=0;i<first.length-1||j<next.length-1;){
  if((first[i+1]?.[0]??Infinity)<(next[j+1]?.[0]??Infinity)){
   face([first[i],next[j],first[i+1]],'sage',false,i&3);i++;
  }else{
   face([first[i],next[j],next[j+1]],'sage',false,j&3);j++;
  }
 }
 for(let i=2;i<rows.length;i++)for(let j=1;j<profile.length;j++){
  const a=rows[i-1],b=rows[i],v=profile[j][0];
  const soil=i===rows.length-1?(v<=2?'slate':v<=6.6?'clay':v<=9.3?'silt':'moss'):'sage';
  face([a[j-1],b[j-1],b[j],a[j]],soil,false,(i+2*j)&3);
 }
 // Interpolate the actual rendered diagonal rather than its height
 // function: every root and post intersects the pitched ground mesh.
 function at(d,z,lift=0){
  let i=2;while(z>zs[i])i++;
  const t=(z-zs[i-1])/(zs[i]-zs[i-1]),x=east+d;
  const a=rows[i-1],b=rows[i];
  let j=1;while(x>mix(a[j][0],b[j][0],t))j++;
  const l=a[j-1],r=b[j],u=mix(l[0],r[0],t),y=mix(l[1],r[1],t);
  const [p,q]=x<u?[b[j-1],r]:[l,a[j]];
  return [x,y+(x-u)*(q[1]-p[1])/(q[0]-p[0])+lift,z];
 }

 // The two slivers of original printed vegetation interrupt only the
 // innermost course. Do not taper a chord across those square corners.
 const inset=EAST_BANK_BANDS.map(([l,,r])=>(r-l)*unit);
 function lip(i,j,width){
  const z=zs[i],n=clamp((z-start)/13),s=clamp((end-z)/19),f=n*s;
  const wave=.57*sin(z*.22+j*.3)+.34*cos(z*.09+j*.63)+.18*sin(z*.38);
  const d=[0,-2,-6,-10,-width][j]+[0,.61,1.25,.39,0][j]*wave*f;
  const h=[3.065,3.18,3.23,3.19,3.074][j];
  const rise=[0,.19,.65,.22,0][j]*(.85+.54*wave)-.056*Number(j===4);
  return [east+d,mix(3.043,h+s*rise,n),z];
 }
 for(let i=survey.length;i<zs.length;i++){
  const width=inset[turns.filter(z=>z<=zs[i-1]).length];
  for(let j=1;j<=4;j++){
   const bed=j===4?'moss':j===1?'sage':j===3?'grass':'sage';
   face([lip(i-1,j,width),lip(i,j,width),lip(i,j-1,width),lip(i-1,j-1,width)],bed,false,(i+j)&3);
  }
 }

 // Wetland plants have a pale broken panicle above two broad, curled
 // blades. The lower hedge stops short of the unobstructed walking line.
 function reeds([x,y,z],h,seed){
  for(let i=0;i<3;i++){
   const a=2.13*i+z,r=.33+.16*random(),u=cos(a)*r,v=sin(a)*r;
   // Low blades cannot hide the first legal footstep even at 20°.
   const high=2.45+.35*(x+v*1.3-east+min(...inset));
   const head=[x+v*1.3,min(high,y+h*(.69+.35*random())),z-u*1.6];
   face([[x-u,y,z-v],head,[x+u,y,z+v]],i===1?'grass':'sage',true);
   if(i===1&&seed)face([head,[head[0]+.24,head[1]+.45,head[2]-.27],[head[0]+.29,head[1]-.25,head[2]+.1]],'rush',true);
  }
 }
 for(let z=start+3;z<end-5;z+=1.23+random()*1.16){
  const drift=sin(z*.11)+.5*cos(z*.35);
  for(let j=0;j<3;j++){
   const s=5.5+2.93*j+1.25*drift+random()*1.84;
   if((j===1&&drift<.48)||(j===2&&drift<-.21))continue;
   reeds(at(s,z+.3*j,-.2),.98+random()*1.5,j!==0);
  }
  reeds([east-6.2+drift*.87,3.29,z],1.25+.64*random(),drift>.35);
 }
 // Cool grey toe blocks, low and half-buried, with occasional terracotta
 // repairs. The broken cap courses stop well before the two old returns.
 for(let z=start+7;z<end-9;){
  const span=2.14+random()*2.75,u=.63*sin(z*.073)+.34*cos(z*.15);
  const fringe=turns.some(v=>Math.abs(v-z)<6)?.8:0;
  const x=east-9.46+.36*u+fringe;
  if(sin(.15*z)+sin(.065*z)>-1.16){
   const h=.74+.18*random(),warm=cos(.078*z)<-.72;
   cub(x,2.69,z,1.14,h,span-.14,'stone',warm?'oldbrick':'stone');
   if(u>-.2)cub(x,2.69+h,z,1.27,.16,span-.09,warm?'oldbrick':'coping','stone');
  }
  z+=span+.17;
 }
 // Former nursery wind screens on the outer bank: old cut stakes, bowed
 // rails, empty slats and drooping copper-coloured shade cloth. The narrow
 // ends are closed, never a path or a doorway across the embankment.
 function screen(py,bays,lean,split){
  const z0=local(py);
  const top=[],foot=[];
  for(let i=0;i<=bays;i++){
   const z=z0+i*3.48,d=21.3+sin(.054*z)*2.7+lean*i*.24;
   const v=at(d,z,-.61),h=i===split?1.28:3.17+random()*.64;
   const w=[v[0]+(i===split?-2:.42)+lean*.7,v[1]+h,v[2]+lean*.53];
   top.push(w);foot.push(v);
   cub(v[0],v[1],z,.78,1.28,.73,'coping','oldbrick');
   limb(v,w,.38,'timber');
  }
  for(let i=0;i<bays;i++){
   const low=Math.abs(i-split)<2;
   const loc=(t,f)=>foot[i].map((v,k)=>mix(mix(v,top[i][k],f),mix(foot[i+1][k],top[i+1][k],f),t));
   if(i!==split)limb(top[i],top[i+1],.23,'bark');
   limb(loc(0,.51),loc(1,.51),.23,'timber');
   if(low){limb(loc(.05,.95),loc(.99,.44),.17,'iron');continue}
   for(let j=0;j<6;j++){
    if((i+j*7)%9===3)continue;
    const t=j/6,u=t+.125,k=.25+.13*random();
    face([loc(t,.94),loc(t,k),loc(u,k+.02),loc(u,.94)],(i+j)%4?'timber':'oldbrick',true,j&3);
   }
   if(i%3!==1)continue;
   const sag=loc(.51,.29);sag[0]-=.81;
   face([loc(0,.95),loc(0,.55),sag,loc(.52,.88)],'moss',true);
   face([loc(.52,.88),sag,loc(1,.71),loc(1,.95)],'grass',true);
  }
 }
 for(const args of [[173,6,-1,3],[389,9,1,5],[735,7,-1,2],[1209,6,1,1],
   [1503,5,1,3],[1830,9,-1,3],[2150,6,1,4],[2580,6,-1,2]])screen(...args);

 // Pollarded willow, swept south. Distant groups lose detail but retain
 // closed undersides so reverse bearings reveal hanging, not flat, crowns.
 function crown([x,y,z],r,h,far){
  const rim=Array.from({length:6},(_,j)=>{
   const t=j*PI/3+x,w=r*(.81+.31*random());
   return [x+cos(t)*w,y+h*(.32+.31*random()),z+sin(t)*w*.83];
  });
  const peak=[x-r*.26,y+h,z+r*.46];
  const near=!far&&h>1.7;
  const shoulder=near?rim.map(([u,w,v],i)=>[
   x+(u-x)*.67-r*.21,y+h*(.74+.1*cos(z*i)),z+(v-z)*.7+r*.26]):null;
  for(let i=0;i<6;i++){
   const a=rim[i],b=rim[(i+1)%6];
   face([a,b,[x,y,z]],far?'distant':'leaf',true,i&3);
   if(near){
    const s=shoulder[i],t=shoulder[(i+1)%6];
    face([b,a,s,t],i%2?'grass':'moss',true,i&3);
    face([t,s,peak],i%3?'sunleaf':'sage',true,i&3);
   }else face([b,a,peak],far?'haze':i%3?'sunleaf':'grass',true,i&3);
   if(!far&&i%2===0){
    const v=[a[0]+r*.1,y-h*(.03+.16*random()),a[2]+r*.27];
    face([a,b,v],i===2?'moss':'grass',true,i&3);
   }
  }
 }
 for(const [row,d] of [16,34,57,87,133].entries()){
  for(let z=start+11;z<end-13;z+=7.1+random()*8.3+row*1.6){
   if(sin(z*.08+row*2.1)+cos(z*.18-row*.6)<-.68)continue;
   const [x,y]=at(d+random()*3.2+1.8*sin(z*.058),z,-.53);
   const h=(5.04+row*1.42)*(.87+random()*.29),r=h*(.29+.11*random());
   const pivot=[x+.23,y+h*.5,z+.22];
   limb([x,y,z],pivot,h*.112,'bark');
   for(const sign of [-1,1]){
    const tip=[x+sign*r*.48,y+h*(.66+.08*sign),z+r*sign*.51];
    limb(pivot,tip,h*.063,'bark');
    if(cos(z*.19+row)<-.92)continue;
    crown([tip[0],tip[1]-h*.21,tip[2]],r,h*(.48+random()*.17),row>2);
   }
  }
 }
 for(let z=start+6;z<end-6;z+=2.8+random()*3.2){
  const q=sin(z*.11)+cos(z*.24);
  if(q<-.74)continue;
  crown([east-2.26+q*.58,3.02,z],1.35+random()*.65,1.28+random()*.89,false);
  if(q>.23)crown(at(2.9,z+.3,-.15),1.6,1.86,false);
 }
 return meshes();
}
