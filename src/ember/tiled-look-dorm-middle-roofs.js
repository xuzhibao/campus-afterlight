// R206 layer 450 / #1173: 03 closed pressed cover and low octagonal case;
// 04 three sealed zinc boxes and one partially decked, four-legged rack.
const top=3226.0,fold=3269.2,edge=3319.05;
const U=[0,1,0],N=[0,0,-1],S=[0,0,1],W=[-1,0,0],E=[1,0,0];
const flat=(p,n=4)=>Array(n).fill(p),sample=(x,y)=>[x+.5,y+.5];
const roofY=y=>y<=fold?23.4+2*(y-top)/(fold-top):25.4-2*(y-fold)/(edge-fold);
const roofZ=y=>y<=fold?3291+44*(y-top)/(fold-top):3335+44*(y-fold)/(edge-fold);
export const MIDDLE_ROOF_OBJECTS=[
 {hood:[1796,3248.8,1867,3270.2],cap:[1899.5,3281.2],ribs:6},
 {boxes:[[2378.7,3277.1,2396.6,3284.7],[2400.5,3279.6,2419.2,3287.25],
         [2417.5,3269.1,2437.1,3277.45]],rack:[2434.2,3250.6,2501.8,3289.4],
  rails:[2434.2,2459.1,2473.05,2487.2,2501.8],openSlots:3,feet:4},
];
const masks=[
 [[1790,3244,1874,3283,1957,2002],[1867,3266,1951,3304,1955,2005]],
 [[2374,3247,2512,3301,2287,2353]],
];

export function middleRoofs(d,put){
 const {k,L,dx}=d,left=1621.15+dx,span=401.30;
 const P=(x,y,h)=>[L+(x-left)*395/span,h,roofZ(y)];
 const face=(points,uv,n)=>put(4,points.map(p=>P(...p)),uv,n);
 const col=(x,y)=>sample(x+dx,y);
 const fascia=col(1637,3227),lip=col(1704,3279),dark=col(1630,3230);
 // Resample the same roof skin only under the raised silhouettes. No painted
 // copies of the equipment remain, and the original R04 roof number stays.
 const ms=masks[k];
 const levels=[...new Set([top,fold,edge,...ms.flatMap(([,a,,b])=>[a,b])])].sort((a,b)=>a-b);
 for(let j=1;j<levels.length;j++){
  const a=levels[j-1],b=levels[j];
  const active=ms.filter(([,l,,h])=>l<=a&&h>=b);
  const divisions=[()=>left,...Array.from(new Set(active.flatMap(([l,,r])=>[l,r])))
   .sort((x,y)=>x-y).map(x=>()=>x),()=>left+span];
  for(let i=1;i<divisions.length;i++){
   const l=divisions[i-1],r=divisions[i];
   const mid=(l((a+b)/2)+r((a+b)/2))*.5;
   const mask=active.find(([p,,q])=>mid>=p&&mid<=q);
   const uv=(x,y)=>mask?[mask[4]+(mask[5]-mask[4])*(x-mask[0])/(mask[2]-mask[0]),y]:[x,y];
   face([[l(a),a,roofY(a)],[r(a),a,roofY(a)],[r(b),b,roofY(b)],[l(b),b,roofY(b)]],
        [uv(l(a),a),uv(r(a),a),uv(r(b),b),uv(l(b),b)],U);
  }
 }
 for(const [y,n] of [[top,N],[edge,S]]){
  const l=left,r=l+span;
  face([[l-.24,y,23.19],[r+.24,y,23.19],[r+.24,y,23.46],[l-.24,y,23.46]],flat(fascia),n);
 }
 for(const [x,n] of [[0,W],[span,E]])for(const [a,b] of [[top,fold],[fold,edge]]){
  const u=left+x,v=left+x,l=roofY(a),h=roofY(b);
  face([[u,a,l-.14],[v,b,h-.14],[v,b,h+.034],[u,a,l+.034]],flat(lip),n);
 }
 // A narrow folded ridge and a handful of actual standing seams; the native
 // scratches and pixels supply the finer wear without stacking atlas strips.
 for(const [a,b] of [[0,132],[135,274],[276,span]])for(const [y,z] of [[fold-.70,fold],[fold,fold+.70]]){
  const h=v=>roofY(v)+(v===fold?.09:.018);
  face([[left+a,y,h(y)],[left+b,y,h(y)],[left+b,z,h(z)],[left+a,z,h(z)]],
   flat(lip),U);
 }
 function block(a,n,b,s,low,high,front,side,cap){
  const lo=typeof low==='number'?()=>low:low,hi=typeof high==='number'?()=>high:high;
  face([[a,n,hi(n)],[b,n,hi(n)],[b,s,hi(s)],[a,s,hi(s)]],flat(cap),U);
  for(const [y,normal,c] of [[n,N,side],[s,S,front]])
   face([[a,y,lo(y)],[b,y,lo(y)],[b,y,hi(y)],[a,y,hi(y)]],flat(c),normal);
  for(const [x,normal] of [[a,W],[b,E]])
   face([[x,n,lo(n)],[x,s,lo(s)],[x,s,hi(s)],[x,n,hi(n)]],flat(side),normal);
 }
 function pad(a,n,b,s,h,edge){
  const ys=[n,...(n<fold&&fold<s?[fold]:[]),s];
  for(let i=1;i<ys.length;i++)block(a,ys[i-1],b,ys[i],y=>roofY(y)-.015,h,edge,dark,edge);
 }
 if(k===0){
  const {hood,cap,ribs}=MIDDLE_ROOF_OBJECTS[0];
  const beige=sample(1827,3264),light=sample(1821,3249),side=sample(1812,3253);
  const darkEdge=sample(1879,3288),zinc=sample(1898,3280),zincLight=sample(1890,3286);
  const [a,n,b,s]=hood,base=25.55;
  pad(a-.8,n-.3,b+.8,s+.6,base,side);
  const level=y=>base+2.12-.032*(y-n),f=.76;
  block(a,n,b,s,base,y=>level(y)-.24,beige,darkEdge,beige);
  face([[a+f,n,level(n)],[b-f,n,level(n)],[b-f,s,level(s)],[a+f,s,level(s)]],flat(beige),U);
  for(const [x,x2,normal] of [[a,a+f,W],[b,b-f,E]]){
   face([[x,n,level(n)-.24],[x,s,level(s)-.24],[x2,s,level(s)],[x2,n,level(n)]],flat(side),normal);
  }
  for(const [y,normal] of [[n,N],[s,S]]){
   face([[a,y,level(y)-.24],[b,y,level(y)-.24],[b-f,y,level(y)],[a+f,y,level(y)]],flat(side),normal);
  }
  for(let i=1;i<=ribs;i++){
   const x=a+5+i*(b-a-10)/(ribs+1);
   block(x-.31,n+1.4,x+.31,s-1.4,y=>level(y)-.012,y=>level(y)+.102,side,side,light);
  }
  const [x,y]=cap,plate=25.37,baseH=25.46;
  pad(x-25,y-8.9,x+25,y+9.9,plate,darkEdge);
  const ring=[[-27,-5],[-17,-10],[17,-10],[28,-5],[28,4],[17,9],[-17,9],[-27,4]];
  for(let i=0;i<ring.length;i++){
   const [lx,ly]=ring[i],[rx,ry]=ring[(i+1)%ring.length];
   const normal=[(lx+rx)*.4,0,ly+ry];
   face([[x+lx,y+ly,plate],[x+rx,y+ry,plate],[x+rx,y+ry,baseH+.39],[x+lx,y+ly,baseH+.39]],flat(darkEdge),normal);
   face([[x+lx,y+ly,baseH+.39],[x+rx,y+ry,baseH+.39],
    [x+rx*.76,y+ry*.70,baseH+1.16],[x+lx*.76,y+ly*.70,baseH+1.16]],flat(zinc),normal);
   face([[x,y,baseH+1.16],[x+lx*.76,y+ly*.70,baseH+1.16],
    [x+rx*.76,y+ry*.70,baseH+1.16]],flat(i<3?zinc:zincLight,3),U);
  }
  const hatch=sample(1902,3276);
  block(x-11,y-3.4,x+11,y+2.5,baseH+1.159,baseH+1.22,zinc,hatch,hatch);
  block(x+26,y-4.9,x+43,y-3.48,25.03,25.28,zinc,darkEdge,zincLight);
  block(x+42,y-10.4,x+43.45,y-3.48,25.03,25.29,zinc,darkEdge,zincLight);
 }else{
  const f=sample(2388,3280),c=sample(2408,3281),cas=sample(2430,3274);
  const flash=sample(2434,3260),frame=sample(2487,3251),deck=sample(2440,3260);
  const {boxes,rack,rails}=MIDDLE_ROOF_OBJECTS[1];
  for(const [i,[l,t,r,b]] of boxes.entries()){
   const base=roofY((t+b)*.5)+.24,h=base+.78;
   pad(l-.17,t-.2,r+.14,b+.16,base,f);
   block(l,t,r,b,base,h,cas,f,c);
   block(l-.16,t+.05,r+.16,b+.06,h-.015,h+.104,f,f,c);
   const x=(l+r)*.5;block(x-1.05,b-.02,x+1.05,b+.22,base+.28,base+.43,f,f,flash);
  }
  const [l,t,r,b]=rack,h=26.88;
  for(const x of [l+.8,r-.8])for(const y of [t+.8,b-.8])
   block(x-.77,y-.73,x+.77,y+.73,v=>roofY(v)-.01,h,frame,dark,flash);
  for(const y of [t,b])block(l,y-.46,r,y+.46,h-.16,h,frame,deck,flash);
  for(const x of rails)block(x-.5,t,x+.50,b,h-.16,h,frame,deck,flash);
  for(let i=0;i<5;i++){
   const y=t+.68+i*(b-t-1.55)/5,z=y+(b-t-1.55)/5-.42;
   block(l+.55,y,rails[1]-.52,z,h-.08,h+.025,deck,frame,deck);
  }
 }
}
