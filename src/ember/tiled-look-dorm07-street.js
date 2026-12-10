// #363 is one 184m building. R198 and the two R18 porches show its SOUTH
// elevation. The corridor and gable elevations below are art reconstruction.
// They introduce no interactive doors, emitters, nav cells or collision.
import {DORM07_NATIVE as native} from './tiled-dorm07-registration.js';
import {makeDorm07Roof} from './tiled-look-dorm07-roof.js';
const L=1596.25,N=3665,R=2516.25,S=3749,unit=.2,H=23.4,high=25.4,base=3,floor=3.4;
const m=x=>(x-L)*unit,sk=y=>(3748-y)*.242;
const lerp=(a,b,t)=>a+(b-a)*t;
const color=(x,y)=>[x+.5,y+.5],pal={iron:color(1628,3694),dark:color(1630,3691),side:color(1631,3694),rust:color(1677,3706),
 stone:color(1662,3696),lime:color(1624,3705),rim:color(1618,3745),clay:color(1620,3736),damp:color(1622,3748),
 shade:color(1632,3745),wood:color(1793,3740),slate:color(1772,3734),green:color(1795,3726)};
const rgb=(p,n=4)=>Array(n).fill(p),rect=(a,y,b,t)=>[[a,t],[b,t],[b,y],[a,y]];
const allFaces=['n','s','w','e','roof'];
const portals=[{id:570,code:'07A',cx:1802,plaque:[1785.60,3710.48,1818.51,3721.55],canopy:1.35},
 {id:571,code:'07B',cx:2312,plaque:[2295.60,3710.48,2328.51,3721.55],canopy:1.56}];
const north=[];
for(let row=0;row<6;row++)for(let c=0;c<36;c++){
 const a=2.65+c*5.06,isLanding=c===8||c===27,isWash=[0,1,16,17,18,19,34,35].includes(c);
 const narrow=isWash||isLanding,w=isLanding?2.10:isWash?1.78:2.94,lo=base+floor*row+(isLanding?.66:isWash?1.67:1.12);
 if(row===0&&isLanding)continue;
 north.push({a,b:a+w,lo,hi:lo+(isLanding?2.31:isWash?1.08:1.61),kind:isLanding?'landing':isWash?'wash':'corridor',row,c});
}
const south=native.rows.flatMap(([yt,yb,bays],row)=>bays.map(([c,l,r])=>{
 const yc=Math.floor((yt+yb)/2),a=m(l-sk(yc)),b=m(r-sk(yc)),lo=base+row*floor+1.03,hi=base+row*floor+(row===5?2.64:2.91);
 return {a,b,lo,hi,row,c,kind:'living',tex:[l,r,yt,yb,yc]};
}));
const ends=(s)=>Array.from({length:6},(_,row)=>{
 const pair=s==='w'?[5.1,8.10]:[4.10,9.90],arr=[];
 for(const [j,a] of pair.entries()){
  const stair=s==='w',lo=base+3.4*row+(stair?(.49+j*.66):1.8),w=stair?1.73:1.31;
  if(row===0&&s==='e')continue;
  arr.push({a,b:a+w,lo,hi:lo+(stair?1.81:1.05),kind:stair?'landing':'wash',row,c:row+j});
 }return arr;
}).flat();
export const DORM07_STREET=Object.freeze({building:'dorm-07',nativeId:363,footprint:[L,N,R,S],s:south,n:north,w:ends('w'),e:ends('e'),
 portals,roofIds:[1139,1141],faceId:1140,replace:allFaces,southSetback:.445,northSetback:.38,portalBack:-.63});
export function makeDorm07Street(world,northAsset){
 const bins=[null,null,...[2,3,4].map(()=>({p:[],n:[],u:[],i:[]}))];
 // Native coordinates x,z are in pixels; height and the outward displacement are in metres.
 const put=(k,ps,tex,aim)=>{
  const g=bins[k],q=ps.map(([x,y,z])=>{const p=world(x,z);return[p[0],y,p[1]]});
  const a=q[1].map((v,i)=>v-q[0][i]),b=q[2].map((v,i)=>v-q[0][i]),n=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const sign=n.reduce((v,j,i)=>v+j*aim[i],0)<0?-1:1,len=Math.hypot(...n);
  const order=q.map((_,i)=>i);if(sign<0)order.splice(1,q.length-1,...order.slice(1).reverse());
  const start=g.p.length/3;for(const i of order){g.p.push(...q[i]);g.n.push(...n.map(v=>v*sign/len));g.u.push(tex[i][0]/2816,tex[i][1]/3840)}
  for(let i=1;i<q.length-1;i++)g.i.push(start,start+i,start+i+1);
 };
 for(const side of ['s','n','w','e']){
  const long=side==='s'||side==='n',sign=side==='e'||side==='s'?1:-1;
  const span=long?184:16.8,holes=DORM07_STREET[side],xyz=([u,y,d])=>long?[L+u/unit,y,(side==='s'?S:N)+sign*d/unit]:[(side==='e'?R:L)+sign*d/unit,y,N+u/unit];
  const aim=([x,y,z])=>long?[x,y,z*sign]:[z*sign,y,x];
  const poly=(k,p,t,n)=>put(k,p.map(xyz),t,aim(n));
  const F=[0,0,1],UP=[0,1,0],DOWN=[0,-1,0],P=[1,0,0],M=[-1,0,0];
  const quad=(k,a,b,y,t,d,tex)=>poly(k,[[a,y,d],[b,y,d],[b,t,d],[a,t,d]],tex,F);
  const jamb=(k,u,l,h,p,q,n,c)=>poly(k,[[u,l,p],[u,l,q],[u,h,q],[u,h,p]],rgb(c),n);
  const top=(k,a,b,y,t,p,q,n,c)=>poly(k,[[a,y,p],[b,y,p],[b,t,q],[a,t,q]],rgb(c),n);
  function box(k,a,b,y,t,p,q,face,edge,lip,texture){
   quad(k,a,b,y,t,q,texture||rgb(face));jamb(k,a,y,t,p,q,M,edge);jamb(k,b,y,t,p,q,P,edge);
   top(k,a,b,t,t,p,q,UP,lip);top(k,a,b,y,y,p,q,DOWN,edge);
  }
  const donor=(i,j)=>native.brickPatches[((i*19+j*13+1013)%native.brickPatches.length+native.brickPatches.length)%native.brickPatches.length];
  function masonry(a,b,y,t){
   // A brick patch spans the same physical area on a buttress and a wall. When a pier
   // is cut for a window, continue the courses on the same global bond phase.
   const bh=.61,bw=1.28;
   for(let j=Math.floor((y-base)/bh+1e-9);base+j*bh<t-1e-8;j++){
    const y0=base+j*bh,l=Math.max(y,y0),h=Math.min(t,y0+bh),off=(j%2)*bw/2;
    for(let i=Math.floor((a-off)/bw+1e-9);off+i*bw<b-1e-8;i++){
     const x0=off+i*bw,le=Math.max(a,x0),ri=Math.min(b,x0+bw),[x,z]=donor(i+(side==='w'?3:0),j);
     const uv=(u,v)=>[x+.15+(u-x0)/bw*3.65,z+.17+(y0+bh-v)/bh*2.57];
     quad(2,le,ri,l,h,0,[uv(le,l),uv(ri,l),uv(ri,h),uv(le,h)]);
    }
   }
  }
  const courses=[3748.75,3737.92,3727.92,3717.51,3707.53,3697.36,3688.8];
  function sourceHeight(y,row){
   const [yt,yb]=native.rows[row],lo=base+row*floor,cut=lo+1.03,top=lo+(row===5?2.64:2.91);
   if(y<cut)return lerp(courses[row],yb,(y-lo)/(cut-lo));
   if(y<=top)return lerp(yb,yt,(y-cut)/(top-cut));
   return lerp(yt,courses[row+1],(y-top)/(lo+floor-top));
  }
  // Behind the real nameplates and porches use the adjoining native mortar.
  const exclusions=portals.map(p=>[m(p.cx-43),m(p.cx+44)]);
  const cuts=(l,h,arr)=>[l,...new Set(arr.filter(x=>x>l+.000001&&x<h-.000001)),h].sort((p,q)=>p-q);
  function wall(a,b,y,t,row){
   if(b-a<1e-6||t-y<1e-6)return;
   if(side!=='s'){masonry(a,b,y,t);return}
   const xs=cuts(a,b,row<4?exclusions.flat():[]),ys=cuts(y,t,[base+row*floor+1.03,base+row*floor+(row===5?2.64:2.91)]);
   for(let ix=1;ix<xs.length;ix++)for(let iy=1;iy<ys.length;iy++){
    const le=xs[ix-1],ri=xs[ix],l=ys[iy-1],h=ys[iy];
    if(row<4&&exclusions.some(([p,q])=>(le+ri)/2>p&&(le+ri)/2<q)){masonry(le,ri,l,h);continue}
    const uv=(u,v)=>{const z=sourceHeight(v,row);return[L+u/unit+sk(z),z]};
    quad(2,le,ri,l,h,0,[uv(le,l),uv(ri,l),uv(ri,h),uv(le,h)]);
   }
  }
  function glazing(o){
   const {a,b,lo,hi,kind}=o,deep=side==='s'?-.445:side==='n'?-.38:-.49,f=deep+.143;
   jamb(2,a,lo,hi,0,f,P,pal.clay);jamb(2,b,lo,hi,0,f,M,pal.rust);
   top(2,a,b,lo,lo,0,f,UP,pal.lime);top(2,a,b,hi,hi,0,f,DOWN,pal.shade);
   const l=a+.085,r=b-.085,d=lo+.097,t=hi-.095;
   quad(4,a,l,lo,hi,f,rgb(pal.shade));quad(4,r,b,lo,hi,f,rgb(pal.iron));
   quad(4,l,r,lo,d,f,rgb(pal.shade));quad(4,l,r,t,hi,f,rgb(pal.iron));
   jamb(4,l,d,t,f,deep,P,pal.shade);jamb(4,r,d,t,f,deep,M,pal.dark);
   top(4,l,r,d,d,f,deep,UP,pal.shade);top(4,l,r,t,t,f,deep,DOWN,pal.dark);
   let tex;
   if(o.tex){const [sx,ex,yt,yb,yc]=o.tex;const uv=(x,y)=>[x+sk(y)-sk(yc),y];tex=[uv(sx+.65,yb-.38),uv(ex-.65,yb-.38),uv(ex-.65,yt+.40),uv(sx+.65,yt+.40)]}
   else {const n=o.c%3;tex=rect(1625+n*.4,3698.22,1630+n*.6,3703.66)}
   quad(3,l,r,d,t,deep,tex);
   if(kind==='living'||kind==='corridor'){
    const c=(l+r)/2;box(4,c-.040,c+.040,d,t,deep,f+.018,pal.iron,pal.shade,pal.rim);
   }else {
    const c=d+(t-d)*(kind==='landing'?.60:.48);box(4,l,r,c-.047,c+.047,deep,f+.016,pal.iron,pal.shade,pal.rim);
   }
   const extent=kind==='landing'?.29:side==='s'?.245:.19;
   box(2,a-.10,b+.10,lo-.137,lo-.019,-.006,extent,pal.rim,pal.shade,pal.lime);
  }
  const closedPortals=side==='s'?portals.map(p=>({a:m(p.cx)-3.70,b:m(p.cx)+3.70,lo:base,hi:base+4.31,kind:'portal',...p})):[];
  const all=[...holes,...closedPortals];
  for(let row=0;row<6;row++){
   const by=base+row*floor,ty=by+floor,strip=all.filter(h=>h.lo<ty-.00001&&h.hi>by+.00001);
   const xs=cuts(0,span,strip.flatMap(h=>[h.a,h.b]));
   for(let i=1;i<xs.length;i++){
    const a=xs[i-1],b=xs[i],u=(a+b)/2,sub=strip.filter(h=>h.a<u&&u<h.b);
    const ys=cuts(by,ty,sub.flatMap(h=>[h.lo,h.hi]));
    for(let j=1;j<ys.length;j++){const l=ys[j-1],h=ys[j];if(!sub.some(o=>o.lo<(h+l)/2&&(h+l)/2<o.hi)) wall(a,b,l,h,row)}
   }
  }
  for(const h of holes)glazing(h);
  for(const h of closedPortals){
   const {a,b,lo,hi,cx,canopy,plaque}=h;const v=(a+b)/2,back=-.63;
   jamb(2,a,lo,hi,0,back,P,pal.clay);jamb(2,b,lo,hi,0,back,M,pal.rust);top(2,a,b,hi,hi,0,back,DOWN,pal.shade);
   top(2,a,b,lo+.016,lo+.016,0,back,UP,pal.damp);
   quad(4,a,b,lo,hi,back,rect(cx-21.5,3734.3,cx+20.7,3747.8));
   for(const c of [a+.10,v,b-.10])box(4,c-.065,c+.065,lo+.045,hi-.04,back,back+.105,pal.iron,pal.dark,pal.rim);
   box(4,a+.05,b-.05,hi-.27,hi-.16,back,back+.135,pal.iron,pal.dark,pal.rim);
   for(const c of [v-.22,v+.22])box(4,c-.045,c+.045,lo+1.19,lo+1.60,back+.103,back+.205,pal.rim,pal.shade,pal.side);
   const r=5.56;box(4,v-r,v+r,hi,hi+.32,-.004,canopy,pal.slate,pal.dark,pal.green);
   // Short diagonal brackets carry the closed canopy above the path; no posts on navigation.
   for(const u of [v-r+.58,v+r-.58]){
    for(const q of [-.07,.07]) poly(4,[[u+q,hi-.80,.001],[u+q,hi,.001],[u+q,hi,canopy-.18]],rgb(pal.iron,3),q>0?P:M);
    top(4,u-.07,u+.07,hi-.80,hi,.001,canopy-.18,DOWN,pal.shade);
   }
   box(4,v-3.22,v+3.22,hi+.32,hi+2.36,.07,.32,pal.slate,pal.dark,pal.green,rect(...plaque));
  }
  if(side==='n'){
   // Two stair risers and a central joint break up the 184-metre corridor.
   for(const u of [44.18,140.28]){
    for(let row=1;row<6;row++){
     const h=base+floor*row+3.08;box(2,u-1.30,u+1.32,h,h+.105,-.008,.37,pal.stone,pal.shade,pal.lime);
    }
   }
   for(const x of [34.6,85.2,145.9]){
    box(4,x-.09,x+.09,base+.38,H-.19,.015,.208,pal.rim,pal.shade,pal.side);
    for(let j=0;j<5;j++){const y=base+1.17+4.3*j;box(4,x-.14,x+.14,y,y+.09,-.005,.249,pal.shade,pal.iron,pal.rim)}
   }
  }
  if(side==='w'){
   // Two slim brick cheeks and three short rain hoods carry the west stair around the corner.
   for(const u of [4.79,10.14])box(2,u-.105,u+.105,base+.55,H-.42,-.009,.095,pal.clay,pal.rust,pal.lime);
   for(let i=1;i<6;i+=2){const y=base+i*floor+2.99;box(2,7.98,10.01,y,y+.13,-.003,.33,pal.stone,pal.rust,pal.lime)}
  }
  box(2,.02,span-.02,base+.02,base+.38,-.01,.047,pal.damp,pal.shade,pal.rim);
  box(4,.01,span-.01,H-.23,H-.07,-.01,.12,pal.iron,pal.shade,pal.rim);
  if(!long){
   // Keep the interrupted horizontal bond running into both slopes of the real gable.
   const half=span/2,apex=y=>half*(y-H)/(high-H);
   for(let j=0;j<8;j++)for(let i=0;i<14;i++){
    const y=H+j*.25,t=y+.25,l=i*span/14,r=(i+1)*span/14;
    const polyPts=[[l,y],[r,y],[r,t],[l,t]];
    const clip=(points,fn)=>{
     const p=[];for(let k=0;k<points.length;k++){const a=points[k],b=points[(k+1)%points.length],wa=fn(...a),wb=fn(...b);
      if(wa>-.0000001)p.push(a);if(wa*wb< -1e-12){const f=wa/(wa-wb);p.push([lerp(a[0],b[0],f),lerp(a[1],b[1],f)])}}
     return p.filter((v,k)=>!k||Math.hypot(v[0]-p[k-1][0],v[1]-p[k-1][1])>1e-7);
    };
    const pts=clip(clip(polyPts,(u,h)=>u-apex(h)),(u,h)=>span-u-apex(h));
    if(pts.length>=3){const [x,z]=donor(i,j);poly(2,pts.map(([u,h])=>[u,h,0]),pts.map(([u,h])=>[x+.12+3.7*(u-l)/(r-l),z+.12+(t-h)/.25*1.45]),F)}
   }
  }
 }
 makeDorm07Roof(put);
 return [2,3,4].map(k=>{const g=bins[k];return {name:'r277-dorm07-street-'+k,pos:new Float32Array(g.p),normal:new Float32Array(g.n),uv:new Float32Array(g.u),idx:new Uint32Array(g.i),color:[1,1,1],tiledAsset:northAsset,tiledView:'angled',tiledTextureMode:2,tiledCastShadow:true,tiledMaterial:k}});
}
