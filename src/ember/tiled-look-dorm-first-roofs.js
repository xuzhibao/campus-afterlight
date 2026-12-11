// R206 roof districts #1170 and fixtures #1173; old equipment #385/387,
// R141 flush repairs #1008/1009. Coordinates below are R277 image pixels.
const top=3041.15,fold=3084.6,edge=3135.57,l0=1621.15,span=401.30;
const up=[0,1,0],north=[0,0,-1],south=[0,0,1],west=[-1,0,0],east=[1,0,0];
const roofY=y=>y<=fold?23.4+2*(y-top)/(fold-top):25.4-2*(y-fold)/(edge-fold);
const roofZ=y=>y<=fold?3107+44*(y-top)/(fold-top):3151+44*(y-fold)/(edge-fold);
const flat=(p,n=4)=>Array(n).fill(p),px=(x,y)=>[x+.5,y+.5];
export const FIRST_ROOF_OBJECTS=[
 {lid:[1770.5,3059,1838.5,3079.2],ribs:5,units:[[1873.7,3085.2,1902.3,3098.3],[1903.7,3085.2,1932.3,3098.3]],louvers:4},
 {lid:[2465,3070.2,2505.5,3090.6],ribs:2,repair:[[2393.2,3097.3,16.3,7.1],[2421.3,3086.3,16.8,8.25]]},
];
// A masked atlas area is restored from the same dated roof. All other roof
// pigments, most importantly the 01/02 numeral and R206 re-roofing, stay put.
const masks=[
 [[1768,3056,1853,3092,1952,1991],[1865,3082,1949,3121,1950,2010]],
 [[2370,3075,2451,3120,2314,2370],[2461,3067,2519,3106,2310,2360]],
];
export function roofPoint(k,x,y){return [1608.75+505*k+(x-l0-505*k)*395/span,roofZ(y)];}
export function firstRoofs(d,put){
 const {k,dx}=d,left=l0+dx,right=left+span,ms=masks[k];
 const face=(pts,uv,n)=>put(4,pts.map(([x,y,h])=>{const [p,q]=roofPoint(k,x,y);return [p,h,q];}),uv,n);
 const c=(x,y)=>px(x+dx,y);
 const dark=c(1641,3131),trim=c(1644,3122),lip=c(1676,3042),shadow=c(1657,3125);
 const uv=(x,y,mask)=>mask?[mask[4]+(x-mask[0])/(mask[2]-mask[0])*(mask[5]-mask[4]),y]:[x,y];
 const yy=[...new Set([top,fold,edge,...ms.flatMap(([,y,,v])=>[y,v])])].sort((a,b)=>a-b);
 for(let j=1;j<yy.length;j++){
  const y=yy[j-1],v=yy[j],m=ms.filter(([,t,,b])=>y>=t&&v<=b);
  const xx=[left,...m.flatMap(([a,,b])=>[a,b]).sort((a,b)=>a-b),right];
  for(let i=1;i<xx.length;i++){
   const a=xx[i-1],b=xx[i],mask=m.find(([l,,r])=>(a+b)*.5>l&&(a+b)*.5<r);
   face([[a,y,roofY(y)],[b,y,roofY(y)],[b,v,roofY(v)],[a,v,roofY(v)]],
    [[a,y],[b,y],[b,v],[a,v]].map(([x,z])=>uv(x,z,mask)),up);
  }
 }
 const fn=f=>typeof f==='number'?()=>f:f;
 function block(a,n,b,s,lo,hi,front,side,cap){
  lo=fn(lo);hi=fn(hi);
  face([[a,n,hi(n)],[b,n,hi(n)],[b,s,hi(s)],[a,s,hi(s)]],flat(cap),up);
  for(const [y,normal,t] of [[n,north,side],[s,south,front]])
   face([[a,y,lo(y)],[b,y,lo(y)],[b,y,hi(y)],[a,y,hi(y)]],flat(t),normal);
  for(const [x,normal] of [[a,west],[b,east]])
   face([[x,n,lo(n)],[x,s,lo(s)],[x,s,hi(s)],[x,n,hi(n)]],flat(side),normal);
 }
 function base(a,n,b,s,h,t){
  const ys=[n,...(n<fold&&s>fold?[fold]:[]),s];
  for(let i=1;i<ys.length;i++)block(a,ys[i-1],b,ys[i],z=>roofY(z)-.025,h,t,dark,t);
 }
 for(const [y,n] of [[top,north],[edge,south]])
  face([[left-.2,y,23.18],[right+.2,y,23.18],[right+.2,y,23.46],[left-.2,y,23.46]],flat(trim),n);
 for(const [x,n] of [[left,west],[right,east]])for(const [a,b] of [[top,fold],[fold,edge]])
  face([[x,a,roofY(a)-.16],[x,b,roofY(b)-.16],[x,b,roofY(b)+.04],[x,a,roofY(a)+.04]],flat(lip),n);
 for(const [y,z] of [[fold-.64,fold],[fold,fold+.64]]){
  const h=t=>roofY(t)+(t===fold?.105:.016);
  face([[left,y,h(y)],[right,y,h(y)],[right,z,h(z)],[left,z,h(z)]],flat(trim),up);
 }
 // Standing seams stop below the hoods/metalwork and leave the roof numerals
 // clear. They catch raking light; the finer scuffed seams are original paint.
 for(let i=0;i<13;i++){
  const x=left+11.3+i*30.6;if(x<left+138&&x>left+64)continue;
  for(const [n,s] of [[top+1.6,fold-1.02],[fold+1.02,edge-1.1]]){
   const cuts=[n,...ms.filter(([a,,b])=>x>=a-1&&x<=b+1).flatMap(([,t,,b])=>[t-.3,b+.3]).filter(z=>z>n&&z<s),s].sort((a,b)=>a-b);
   for(let j=1;j<cuts.length;j++){
    const y=cuts[j-1],z=cuts[j],mid=(y+z)*.5;
    if(ms.some(([a,t,b,v])=>x>=a-1&&x<=b+1&&mid>=t-.3&&mid<=v+.3))continue;
    block(x-.39,y,x+.39,z,t=>roofY(t)-.015,t=>roofY(t)+.075,trim,shadow,lip);
   }
  }
 }
 const {lid,ribs}=FIRST_ROOF_OBJECTS[k], [a,n,b,s]=lid;
 const metal=k?px(2474,3078):px(1787,3065),light=k?px(2480,3070):px(1802,3059),
       folded=k?px(2470,3091):px(1779,3065),line=k?px(2465,3090):px(1808,3083);
 const plate=roofY(s)+.13,wall=plate+(k?.91:1.3),peak=wall+(k?.43:.56),chamfer=3.1;
 base(a-.8,n-.85,b+.8,s+.72,plate+.03,line);
 // A pressed lid, with sloping cut corners and an overhanging turned rim.
 const ring=[[a+chamfer,n],[b-chamfer,n],[b,n+2.4],[b,s-2],[b-2,s],[a+2,s],[a,s-2],[a,n+2.4]];
 const inner=ring.map(([x,y])=>[(a+b)*.5+(x-(a+b)*.5)*.955,(n+s)*.5+(y-(n+s)*.5)*.87]);
 const slope=y=>peak-(y-n)*.019;
 for(let i=0;i<ring.length;i++){
  const [x,y]=ring[i],[q,t]=ring[(i+1)%ring.length],[u,v]=inner[i],[w,z]=inner[(i+1)%ring.length];
  const aim=[x+q-a-b,0,y+t-n-s];
  face([[x,y,plate],[q,t,plate],[q,t,wall],[x,y,wall]],flat(line),aim);
  face([[x,y,wall],[q,t,wall],[w,z,slope(z)],[u,v,slope(v)]],flat(i%3===0?light:folded),aim);
 }
 face(inner.map(([x,y])=>[x,y,slope(y)]),flat(metal,8),up);
 for(let i=0;i<ribs;i++){
  const u=a+(i+1)*(b-a)/(ribs+1);
  block(u-.54,n+2.8,u+.54,s-2.5,y=>slope(y)-.012,y=>slope(y)+.13,folded,line,light);
 }
 if(!k){
  const iron=px(1885,3089),nose=px(1879,3095),black=px(1887,3093),cap=px(1918,3085),silver=px(1896,3110);
  const foot=25.63;
  for(const [l,t,r,b] of FIRST_ROOF_OBJECTS[0].units){
   base(l-.62,t-.5,r+.62,b+.55,foot,dark);
   block(l,t,r,b,foot,foot+.97,nose,iron,cap);
   block(l-.21,t-.28,r+.21,b+.33,foot+.96,foot+1.1,nose,iron,cap);
   // Four individual slots recessed underneath their folded blades.
   for(let i=0;i<4;i++){
    const x=l+3.8+i*5.68;
    face([[x,b+.006,foot+.13],[x+2.82,b+.006,foot+.13],[x+2.82,b+.006,foot+.78],[x,b+.006,foot+.78]],flat(black),south);
    block(x-.18,b+.02,x+.09,b+.26,foot+.13,foot+.83,iron,iron,nose);
   }
  }
  // Low U-shaped collector connects the two *enclosed* housings.
  for(const x of [1886.3,1924.5])block(x-.68,3097.8,x+.68,3108.5,25.75,25.99,cap,iron,silver);
  block(1885.62,3107.4,1925.18,3108.74,25.74,25.99,cap,iron,silver);
 }else{
  // The old rust patch and later zinc cap have different edge heights; their
  // crack lines survive on the upper surface from R141 #1008 and #1009.
  for(const [i,[cx,cy,rx,ry]] of FIRST_ROOF_OBJECTS[1].repair.entries()){
   const tile=i?px(2419,3089):px(2393,3092),rim=i?px(2416,3089):px(2389,3092);
   const h=roofY(cy-ry)+(i?.22:.09),mid=i?.36:.105;
   const ring=Array.from({length:8},(_,j)=>{const q=(j+.5)*Math.PI/4;return [cx+Math.cos(q)*rx,cy+Math.sin(q)*ry];});
   const uv=(x,y)=>[i?2420+(x-cx)*.72:2393+(x-cx)*.74,i?3086.4+(y-cy)*.66:3097+(y-cy)*.62];
   for(let j=0;j<8;j++){
    const [x,y]=ring[j],[w,z]=ring[(j+1)%8],xx=cx+(x-cx)*.75,yy=cy+(y-cy)*.74,
       ww=cx+(w-cx)*.75,zz=cy+(z-cy)*.74,aim=[x+w-2*cx,0,y+z-2*cy];
    face([[x,y,roofY(y)-.01],[w,z,roofY(z)-.01],[w,z,h],[x,y,h]],flat(rim),aim);
    face([[x,y,h],[w,z,h],[ww,zz,h+mid],[xx,yy,h+mid]],flat(j%3===1?rim:tile),up);
    face([[cx,cy,h+mid],[xx,yy,h+mid],[ww,zz,h+mid]],[uv(cx,cy),uv(xx,yy),uv(ww,zz)],up);
   }
  }
  block(2437,3082.7,2449.5,3084.32,25.45,25.62,trim,dark,lip);
 }
}
// Newly authored brick returns: 01 has shallow masonry piers on every second
// bay and individual steel ties; 02 has paired lintel courses and a tall, narrow
// zinc downcomer on the blank end. None crosses a window or adds a public door.
export function firstRear(d,put){
 const {k,L,dx,footprint:[,n,r,s]}=d;
 const brick=k?px(2176,3150):px(1697,3164),cap=k?px(2481,3081):px(1776,3063),
  band=k?px(2471,3090):px(1768,3077),shade=k?px(2134,3179):px(1649,3179);
 function add(side,a,b,lo,hi,reach,texture,profiles){
  const [front,edge,top]=profiles;
  const P=(u,y,v)=>side==='n'?[L+u*5,y,n-v*5]:[(k?r:L)+(k?1:-1)*v*5,y,n+u*5];
  const dir=side==='n'?north:k?east:west,along=side==='n'?east:south;
  const q=(p,c,norm)=>put(texture,p.map(p=>P(...p)),flat(c,p.length),norm);
  q([[a,lo,reach],[b,lo,reach],[b,hi,reach],[a,hi,reach]],front,dir);
  for(const [x,norm] of [[a,along.map(t=>-t)],[b,along]])q([[x,lo,-.008],[x,lo,reach],[x,hi,reach],[x,hi,-.008]],edge,norm);
  q([[a,hi,-.008],[b,hi,-.008],[b,hi,reach],[a,hi,reach]],top,up);
  q([[a,lo,-.008],[b,lo,-.008],[b,lo,reach],[a,lo,reach]],edge,[0,-1,0]);
 }
 if(!k){
  for(const u of [11.72,24.5,37.28,50.06,62.84]){
   add('n',u-.28,u+.28,3.39,23.19,.22,2,[brick,shade,cap]);
   for(const y of [6.14,12.92,19.72])add('n',u-.42,u+.42,y,y+.15,.262,2,[brick,shade,brick]);
  }
  for(const u of [7.90,13.9])add('end',u-.28,u+.28,3.42,23.18,.26,2,[brick,shade,brick]);
 }else{
  // Only the blank piers between groups are clad; colored sun strips do not
  // wrap across the corridor glass.
  for(const [x,w] of [[10.72,1.52],[25.19,1.86],[41.80,1.86],[58.40,1.86],[76.0,1.03]])
   for(let i=1;i<6;i++){
    const y=3+3.4*i;
    add('n',x,x+w,y-.22,y-.06,.23,2,[brick,shade,band]);add('n',x,x+w,y+.07,y+.17,.17,2,[brick,shade,band]);
   }
  add('end',4.91,5.15,3.48,23.43,.23,4,[cap,shade,band]);
  for(let i=0;i<6;i++)add('end',4.84,5.22,4+i*3.4,4.11+i*3.4,.29,4,[band,shade,cap]);
 }
}
