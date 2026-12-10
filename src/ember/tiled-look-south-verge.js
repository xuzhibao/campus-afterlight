// Disused garden plots OUTSIDE the R277 southern survey. No scene entity,
// tactical pin, collision mesh or playable address is created here.
import {R277_MATERIAL as MAT} from './tiled-light.js';
export const SOUTH_VERGE_ART='art/look/south-verge.png';
const names='silt clay moss sage grass earth slate haze oldbrick coping stone bark leaf sunleaf distant rush glass iron timber furrow farrock'.split(' ');
const pigments=new Map(names.map((s,i)=>[s,i]));
// Only these native matte areas may receive an angled surface. Both the
// ground and exact north atlas are uniformly RGB(26,37,39) there; the
// original grid classes in these rectangles are all BLOCKED.
import {SOUTH_MATTE_PX} from './tiled-south-matte.js';
export {SOUTH_MATTE_PX};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const add=(a,b)=>a.map((v,i)=>v+b[i]);
const unit=(v)=>{const m=Math.hypot(...v);return v.map(x=>x/m)};
function rng(seed){let s=seed;return ()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296)}
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const bands=[0,1.4,3.6,6.6,9.3,13.5,19,27,38,53,72,96,128,160,202,255,336,445,635,876,1216,1680,2230,3120];
const profile=[3.065,2.6,1.28,.05,-.55,-.13,1.05,1.55,1,1.5,1.8,.4,.8,1.6,.5,-1,-2,-5,-7,-9,-10,-13,-15,-18];
function level(x,v){
 let j=0;while(j<bands.length-2&&bands[j+1]<v)j++;
 const f=clamp((v-bands[j])/(bands[j+1]-bands[j]),0,1);
 return profile[j]*(1-f)+profile[j+1]*f+
  Math.min(1,v/9)*(.35*Math.sin(x*.057+v*.041)+.29*Math.cos(x*.023-v*.034)+.19*Math.sin(x*.113-v*.095));
}
const offset=(x,s)=>s+Math.min(s*.125,3.6)*(.41*Math.sin(x*.029+s*.014)+.32*Math.cos(x*.059-s*.006)+.21*Math.sin(x*.017+s*.023));
function marks(w,e){
 const xs=bands.slice(1).reverse().map(s=>w-s);xs.push(w);
 for(let x=w+12;x<e;x+=12)xs.push(x);
 return [...xs,e,...bands.slice(1).map(s=>e+s)];
}
export function makeSouthVerge(bounds){
 const [west,,east,edge]=bounds,random=rng(0x18a57f9),bins=new Map();
 function face(points,pig,shadow=false,flip=0){
  const key=shadow?'relief':'earth';
  if(!bins.has(key))bins.set(key,{p:[],n:[],u:[],i:[]});
  const g=bins.get(key),base=g.p.length/3,k=pigments.get(pig);
  const x=(k%8)*64,y=Math.floor(k/8)*64;
  const xmin=(x+.5)/512,xmax=(x+63.5)/512,ymin=(y+.5)/192,ymax=(y+63.5)/192;
  let uv=[[xmin,ymin],[xmin,ymax],[xmax,ymax],[xmax,ymin]];
  if(flip&1)uv=uv.map(([u,v])=>[xmin+xmax-u,v]);
  if(flip&2)uv=uv.map(([u,v])=>[u,ymin+ymax-v]);
  const n=unit(cross(sub(points[1],points[0]),sub(points[2],points[0])));
  points.forEach((p,i)=>{g.p.push(...p);g.n.push(...n);g.u.push(...uv[i]);});
  g.i.push(base,base+1,base+2);if(points.length===4)g.i.push(base,base+2,base+3);
 }
 function cub(x,y,z,w,h,d,top,wall=top){
  const X=x+w/2,L=x-w/2,Z=z+d/2,N=z-d/2,Y=y+h;
  face([[L,Y,N],[L,Y,Z],[X,Y,Z],[X,Y,N]],top,true);
  face([[L,Y,Z],[L,y,Z],[X,y,Z],[X,Y,Z]],wall,true);
  face([[X,Y,N],[X,y,N],[L,y,N],[L,Y,N]],wall,true);
  face([[X,Y,Z],[X,y,Z],[X,y,N],[X,Y,N]],wall,true);
  face([[L,Y,N],[L,y,N],[L,y,Z],[L,Y,Z]],wall,true);
 }
 const sideDistance=x=>Math.max(west-x,0,x-east);
 // Shared radial profile and identical station coordinates on both sides
 // of the southeast/southwest seam (including its drainage trough).
 const land=(x,z)=>level(x,Math.hypot(Math.max(0,z-edge),sideDistance(x)));
 const strip=(v,j,i)=>v<1.5?'slate':v<6?'clay':v<12?'silt':v<20?['moss','clay','sage'][Math.abs(i%3)]:v>200?'haze':
  (Math.sin(i*.57+j*.9)+Math.cos(i*.26+j*.73)>.75?'sage':Math.sin(i*.4-j*.8)>.3?'moss':'grass');
 const xs=marks(west,east);
 for(let i=0;i<xs.length-1;i++){
  const l=xs[i],r=xs[i+1];for(let j=0;j<bands.length-1;j++){
   const n=bands[j],s=bands[j+1],v=(n+s)*.5;
   const at=(x,b)=>{const zz=edge+offset(x,b);return[x,land(x,zz),zz]};
   face([at(l,n),at(l,s),at(r,s),at(r,n)],strip(Math.hypot(v,sideDistance((l+r)/2)),j,i),false,(i+2*j)&3);
  }
 }
 // The south-facing diagonal can also see beyond the eastern/western corner.
 // Return the bank round those two corners, without opening the north campus.
 for(const sign of [-1,1]){
  const margin=sign===1?east:west;
  const zs=[edge-570,edge-400,edge-280,...Array.from({length:16},(_,j)=>edge-(15-j)*14)];
  for(let k=0;k<zs.length-1;k++)for(let j=0;j<bands.length-1;j++){
   const z0=zs[k],z1=zs[k+1],a=bands[j],b=bands[j+1];
   const loc=(s,z)=>{const x=margin+s*sign;return[x,land(x,z),z]};
   const v=(a+b)/2,p=strip(v,j,k);let q=[loc(a,z0),loc(a,z1),loc(b,z1),loc(b,z0)];
   if(sign<0)q=q.reverse();face(q,p,false,(k+j)&3);
  }
 }
 // The authored Tiled rectangle includes a literal drafting matte. Do
 // not pave over the painted grass, the boundary strokes, or walkable cells:
 // give only the audited solid-colour, blocked border a grade and sediment.
 const starts=edge-(3840-2752)*.2, band=12*.2, side=64*.2;
 function shoulders(l,r,n,s,y0,y1,pig,axis=false){
  const q=axis?[[l,y0,n],[l,y0,s],[r,y1,s],[r,y1,n]]:
   [[l,y0,n],[l,y1,s],[r,y1,s],[r,y0,n]];
  face(q,pig,false,0);
 }
 for(let l=west;l<east;l+=6){
  const r=Math.min(east,l+6);
  shoulders(l,r,edge-band,edge-.55,3.074,3.22,'moss');
  shoulders(l,r,edge-.55,edge,3.22,3.065,'clay');
 }
 for(const sign of [-1,1])for(let z=starts;z<edge-band;z+=8){
  const zn=Math.min(edge-band,z+8),outer=sign===1?east:west;
  for(const [i,j,a,b,pig] of [[0,2,3.065,3.18,'clay'],[2,6,3.18,3.23,'sage'],[6,10,3.23,3.19,'moss'],[10,side,3.19,3.074,'earth']]){
   const X=outer-sign*i,Y=outer-sign*j;
   shoulders(Math.min(X,Y),Math.max(X,Y),z,zn,X<Y?a:b,X<Y?b:a,pig,true);
  }
 }
 // A low masonry bank below the original curb: broken coping, short returns,
 // buried drainage outlets and slumped stones, never an apparent gateway.
 for(let x=west-.6;x<east-2;){
  const len=Math.min(4+random()*5,east-x),s=2.1+Math.sin(x*.075)*.52,z=edge+s,y=land(x,edge+s)-.24;
  const h=.46+random()*.57;
  cub(x+len/2,y,z,len,h,.53,'stone','oldbrick');
  if(random()>.19)cub(x+len/2,y+h,z,len+.05,.14,.65,'coping','stone');
  if(random()>.44)cub(x+.15,y,z,.38,h+.20,.80,'coping','oldbrick');
  x+=len+.08+(random()<.20?1.1+random()*2.4:0);
 }
 // Mortared culverts, silted aprons and bolted grates give the bank scale.
 // Their mouths are below the curb and face away from the original footpath.
 for(const x of [west+69,-13,97,239,283]){
  const z=edge+4.9,y=land(x,z)-.28;
  cub(x,y,z,4.6,1.28,.68,'coping','oldbrick');
  for(const side of [-1,1])cub(x+side*2.14,y-.24,z+.87,.35,.86,2.0,'coping','stone');
  const R=.79,r=.46,c=y+.40,front=z+.36;
  for(let j=0;j<10;j++){
   const a=Math.PI*j/10,b=Math.PI*(j+1)/10;
   const pt=(rr,t,zz)=>[x+Math.cos(t)*rr,c+Math.sin(t)*rr,zz];
   face([pt(r,a,front+.06),pt(r,b,front+.06),pt(R,b,front+.13),pt(R,a,front+.13)],j%3?'stone':'coping',true);
   face([pt(r,a,front+.065),pt(r,b,front+.065),[x,c,front+.063]],'iron',true);
  }
  for(const dx of [-.28,0,.28])cub(x+dx,c-.18,front+.11,.055,Math.sqrt(r*r-dx*dx)+.16,.07,'iron');
 }
 // Garden terraces follow the uneven bank. Each pocket ends in rough soil;
 // the old cultivation lines never point across the playable road.
 const pr=rng(0x5ec703);
 for(let x=west-100;x<east+95;x+=13+pr()*14){
  for(let row=0;row<2;row++){
   if(pr()<.24)continue;
   const s=25+row*23+pr()*9+Math.sin(x*.038)*3,l=8+pr()*13,w=2.1+pr()*2.7,rr=2+Math.floor(pr()*3);
   for(let j=0;j<rr;j++){
    const z=s+j*(w+1.13),dx=pr()*.7,dh=.11+pr()*.16;
    const floor=(u,v)=>[u,land(u,edge+v)+dh,edge+v];
    face([floor(x+dx,z),floor(x,z+w),floor(x+l-1,z+w+.38),floor(x+l,z+.48)],pr()<.6?'furrow':'earth',false,j%2);
    if(j===0||j===rr-1)for(let t=0;t<l-1;t+=3.15)if(pr()>.16)cub(x+t+1.1,land(x+t,edge+z)-.04,edge+z,2.05+pr()*.5,.27,.35,'coping','stone');
   }
  }
 }
 function limb(a,b,w,pig){
  const axis=unit(sub(b,a)),r=unit(cross(axis,Math.abs(axis[1])>.8?[1,0,0]:[0,1,0])),f=cross(axis,r);
  const corner=(at,s,v,scale)=>add(at,r.map((x,i)=>(x*s+f[i]*v)*w*scale/2));
  const sides=[[1,1],[-1,1],[-1,-1],[1,-1]],base=sides.map(([a1,b1])=>corner(a,a1,b1,1)),tip=sides.map(([a1,b1])=>corner(b,a1,b1,.66));
  for(let i=0;i<4;i++)face([base[i],base[(i+1)%4],tip[(i+1)%4],tip[i]],pig,true);
 }
 // Half-collapsed cold frames: a sloping cover split over its oak sill,
 // some panes gone. Low enough that a 20-degree camera keeps the native
 // road and signs above the skyline of the sill. These are not buildings.
 function coldFrame(x,s,span,depth,broken,reverse=false){
  const z=edge+s,base=land(x,z)+.03,n=6,course=.40;
  const rot=(u,v)=>reverse?[x+v,z-u]:[x+u,z+v];
  const pos=(u,h,v)=>{const [xx,zz]=rot(u,v);return[xx,h,zz]};
  const beam=(a,b,t,p)=>limb(a,b,t,p);
  const walls=[[-span/2,-depth/2,span/2,-depth/2],[-span/2,depth/2,span/2,depth/2],[-span/2,-depth/2,-span/2,depth/2],[span/2,-depth/2,span/2,depth/2]];
  for(const [u,v,U,V] of walls){
   const edgeY=base+course;
   face([pos(u,base-.24,v),pos(u,edgeY,v),pos(U,edgeY,V),pos(U,base-.24,V)],'oldbrick',true);
   beam(pos(u,edgeY,v),pos(U,edgeY,V),.19,'coping');
  }
  const P=(i,side,lift=0)=>{
   const u=-span/2+i*span/n,v=side*depth/2;
   const buckle=Math.max(0,1-Math.abs(i-broken)/1.38),h=base+course+(side<0?.48:1.42)*(1-buckle*.79);
   return pos(u+(side>0?.23*buckle:0),h+lift,v-(side>0?.28*buckle:0));
  };
  for(let i=0;i<=n;i++){
   for(const v of [-1,1]){
    const a=P(i,v),b=pos(-span/2+i*span/n,base+course,v*depth/2);
    beam(b,a,.12,'iron');
    if(i<n)beam(a,P(i+1,v),.11,'iron');
   }
   beam(P(i,-1),P(i,1),.12,'timber');
   if(i<n&&Math.abs(i-broken)>.85){
    const l=P(i,-1,-.025),L=P(i,1,-.025),r=P(i+1,-1,-.025),R=P(i+1,1,-.025);
    if(i===(broken+2)%n)face([l,L,r],'glass',true);
    else face([l,L,R,r],i%4===0?'iron':'glass',true);
   }
  }
 }
 for(const [x,reach,len,wide,breakAt,rot] of [
  [west+89,19,12.5,3.2,2,0],[-17,20,13.2,3.8,3,0],[-.5,22.5,8.7,3.2,3,1],
  [103,22.5,10,3.3,2,0],[238,17.8,11.6,3.5,3,0],[267,20.8,13,3.4,4,0],[east+13,24,8.4,3.1,3,1]
 ])coldFrame(x,reach,len,wide,breakAt,rot);
 function tuft(x,s,h,rank){
  const z=edge+s,y=land(x,z),r=.18+h*.12;
  for(let b=0;b<4;b++){
   const off=(random()-.5)*h*.57,a=x+off,v=z+(random()-.5)*h*.3;
   const d=(random()-.5)*h*.8;
   face([[a-r,y,v],[a+d,y+h*(.44+random()*.53),v+.16],[a+r,y,v]],rank?'rush':'moss',true);
   face([[a,y,v-r],[a+d*.34,y+h*.65,v-.26],[a,y,v+r]],rank?'rush':'sage',true);
  }
 }
 for(let x=west-70;x<east+70;x+=2+random()*4){
  let s=4+random()*11;tuft(x,s,.7+random()*1.1,random()>.38);
  if(random()>.45)tuft(x+1.4,s+1.3,.6+random(),1);
 }
 // Planted windbreak, with gaps, uneven crowns and denser coppice on low ground.
 // Limbs and offset stepped crowns remain spatially separate from every bearing.
 function canopy(x,y,z,r,h,tint){
  const count=7,angle=random()*Math.PI*2,radii=Array.from({length:count},()=>r*(.76+random()*.33)),dx=(random()-.5)*r*.35;
  const ring=(k,yy,cx)=>radii.map((R,i)=>[x+cx+Math.cos(angle+Math.PI*2*i/count)*R*k,y+yy,z+Math.sin(angle+Math.PI*2*i/count)*R*k*.8]);
  const lo=ring(.51,.02,0),mid=ring(1,h*.31,0),up=ring(.8,h*.69,dx),tip=ring(.4,h*.89,dx*.4);
  for(let i=0;i<count;i++){
   const n=(i+1)%count;face([lo[i],mid[i],mid[n],lo[n]],tint===2?'distant':'leaf',true);
   face([mid[i],up[i],up[n],mid[n]],tint===2?'distant':tint===1?'sunleaf':'leaf',true);
   face([up[i],tip[i],tip[n],up[n]],tint===2?'distant':'sunleaf',true);
   face([tip[n],tip[i],[x+dx*.4,y+h,z]],tint===2?'distant':'sunleaf',true);
  }
 }
 for(let lane=0;lane<3;lane++)for(let x=west-112;x<east+110;x+=6+random()*9){
  const s=[37,79,132][lane]+Math.sin(x*.045+lane)*7+random()*13;
  if(Math.sin(x*.061-lane*1.2)<-.71||random()<.15)continue;
  const z=edge+s,y=land(x,z),h=(5+random()*4)*(lane===2?1.33:1),lean=(random()-.5)*1.35;
  limb([x,y-.15,z],[x+lean,y+h*.66,z+.16],.31+h*.032,'bark');
  const dead=random()<.17;
  for(let j=0;j<(dead?3:2);j++){
   const dir=j%2?-1:1,dx=dir*(.9+random()*1.8);
   limb([x+lean*.55,y+h*(.22+j*.10),z],[x+dx,y+h*(.54+j*.05),z+.45-j*.52],.22,'bark');
   if(!dead)canopy(x+dx*.65,y+h*(.42+j*.14),z+.35-j*.57,1.9+random(),h*(.38+random()*.15),lane===2?2:j);
  }
 }
 // A discrete coppice continues round the side returns; the corner
 // remains a landscape even when the 07B player turns their back on campus.
 for(const sign of [-1,1])for(let z=edge-186;z<edge-7;z+=6+random()*7){
  const x=(sign===1?east:west)+sign*(24+random()*17+Math.sin(z*.053)*5);
  if(random()<.28)continue;
  const y=land(x,z),h=3.7+random()*3;
  limb([x,y-.30,z],[x+.42,y+h*.63,z-.1],.35,'bark');
  canopy(x-.38,y+h*.39,z,1.9+random(),h*.68,0);
  if(random()>.34)canopy(x+1.32,y+h*.29,z-.44,1.55,h*.47,1);
 }
 // Old cold frames and a disused low nursery shed, already deep outside.
 // No doors, bright windows, sign lettering or target-shaped beacons.
 for(const [x,s,w,d] of [[west+73,94,16,7],[west+238,92,12,6],[west+430,105,22,8],[east-34,118,18,6],[east+55,142,20,8]]){
  const z=edge+s,y=land(x,z),wall=2.1,rise=1.6,L=x-w/2,R=x+w/2;
  cub(x,y-.12,z,w,wall,d,'iron','oldbrick');
  for(let i=0;i<Math.ceil(w/2);i++){
   const l=L+i*2,r=Math.min(R,l+2);
   for(const side of [-1,1]){
    let p=[[l,y+wall,z+side*d/2],[l,y+wall+rise,z],[r,y+wall+rise,z],[r,y+wall,z+side*d/2]];
    if(side<0)p=p.reverse();face(p,random()<.19?'iron':'glass',true);
   }
   limb([l,y+wall-.02,z-d/2],[l,y+wall+rise+.03,z],.1,'iron');
   limb([l,y+wall+rise+.03,z],[l,y+wall-.02,z+d/2],.1,'iron');
  }
  for(const xo of [L,R])face([[xo,y+wall,z-d/2],[xo,y+wall+rise,z],[xo,y+wall,z+d/2]],'iron',true);
 }
 return [...bins.entries()].map(([tag,g])=>({name:'r277-south-verge-'+tag,pos:new Float32Array(g.p),normal:new Float32Array(g.n),uv:new Float32Array(g.u),idx:new Uint32Array(g.i),color:[1,1,1],tiledAsset:SOUTH_VERGE_ART,tiledTextureMode:2,tiledView:'angled',tiledCastShadow:tag==='relief',tiledMaterial:tag==='earth'?MAT.ground:MAT.wood}));
}
