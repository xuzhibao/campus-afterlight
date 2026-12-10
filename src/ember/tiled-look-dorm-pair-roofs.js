// Native #560/561 numerals remain on the actual roof pitches. The raised
// #563 air handlers and #564 water drums replace their painted footprints.
const mid=3449.2,top=3401.0,edge=3499.05;
const roofY=y=>y<=mid?23.4+2*(y-top)/(mid-top):25.4-2*(y-mid)/(edge-mid);
const roofZ=y=>y<=mid?3471+44*(y-top)/(mid-top):3515+44*(y-mid)/(edge-mid);
const P=(x,y)=>[x+.5,y+.5],solid=(p,n=4)=>Array(n).fill(p);
const U=[0,1,0],S=[0,0,1],N=[0,0,-1],W=[-1,0,0],E=[1,0,0];
const rect=(x,y,r,t)=>[[x,t],[r,t],[r,y],[x,y]];
export const ROOF_PAIR=Object.freeze([
 {id:563,type:'fan',shade:[1837,3438,1946,3476],units:[[1846,1871],[1876,1901],[1906,1931]]},
 {id:564,type:'tank',shade:[2355,3435,2453,3479],centers:[2376.3,2410.3]}
]);
export function pairRoofs(d,put){
 const {k,dx,L}=d,meta=ROOF_PAIR[k],slopeL=y=>1624.75+dx+(edge-y)*.106,skin=(x,y,h)=>[L+x-slopeL(y),h,roofZ(y)];
 const face=(points,uv,n)=>put(4,points.map(([x,y,h])=>skin(x,y,h)),uv,n);
 const mat=(x,y)=>P(x+dx,y),tone=mat(1745,3439),rim=mat(1740,3448),dark=mat(1748,3446);
 const [a,n,b,f]=meta.shade,ys=[top,n,mid,f,edge].sort((a,b)=>a-b);
 // Pull like-for-like adjacent metal, in native scale, under only the raised
 // equipment; don't repeat its old painted shadow or move the roof number.
 for(let j=1;j<ys.length;j++){
  const y=ys[j-1],z=ys[j];
  for(const [start,end] of [[0,1],[1,2],[2,3],[3,4]]){
   const boundary=(i,v)=>[slopeL(v),a,(a+b)/2,b,slopeL(v)+395][i],xs=[boundary(start,y),boundary(end,y),boundary(end,z),boundary(start,z)];
   const zz=[y,y,z,z],offset=(start===1||start===2)&&y>=n&&z<=f?(k?-108:start===1?-72:-132):0;
   face(xs.map((x,i)=>[x,zz[i],roofY(zz[i])]),xs.map((x,i)=>[x+offset,zz[i]]),U);
  }
 }
 // Metal folded at the ridge and broken, low-profile standing seams on the
 // original sheet divisions. Numerals and service footprints stay legible.
 for(const [j,u] of [58,150,224,318,372].entries()){
  for(const [start,end] of [[top+1,mid-.15],[mid+.15,edge-.5]]){
   const x=y=>slopeL(y)+u,midX=x((start+end)*.5),number=d.k?[2189,2244]:[1680,1735];
   if((midX>number[0]&&midX<number[1])||(midX>a-1&&midX<b+1))continue;
   const q=[[x(start)-.22,start,roofY(start)+.016],[x(start)+.14,start,roofY(start)+.07],[x(end)+.14,end,roofY(end)+.07],[x(end)-.22,end,roofY(end)+.016]];
   face(q,solid(j%2?rim:tone),U);
  }
 }
 for(const [y,aim] of [[top,N],[edge,S]]){
  const x=slopeL(y),h=roofY(y),p0=[x-.3,y,h-.19],p1=[x+395.3,y,h-.19],p2=[x+395.3,y,h+.02],p3=[x-.3,y,h+.02];
  face([p0,p1,p2,p3],solid(dark),aim);
 }
 function block(a,n,b,f,lo,hi,front,side,cap){
  const l=typeof lo==='number'?()=>lo:lo,h=typeof hi==='number'?()=>hi:hi;
  const q=(x,y,height)=>[x,y,height(y)];
  face([q(a,n,h),q(b,n,h),q(b,f,h),q(a,f,h)],solid(cap),U);
  for(const [y,nor,col] of [[n,N,side],[f,S,front]])face([q(a,y,l),q(b,y,l),q(b,y,h),q(a,y,h)],solid(col),nor);
  for(const [x,nor]of[[a,W],[b,E]])face([q(x,n,l),q(x,f,l),q(x,f,h),q(x,n,h)],solid(side),nor);
 }
 if(!k){
  const teal=P(1855,3445),highlight=P(1854,3447),iron=P(1845,3450),lip=P(1864,3464),shadow=P(1844,3467);
  const lo=3443.4,hi=3463.2,level=25.63;
  for(const [start,end]of[[lo,mid],[mid,hi]])block(1844.8,start,1932.7,end,y=>roofY(y)-.02,level,shadow,iron,lip);
  for(const [i,[x,r]] of meta.units.entries()){
   const back=level+2.46,front=level+1.58,z0=lo+.35,z1=hi-.45;
   const crown=y=>back+(front-back)*(y-z0)/(z1-z0),a=x+1.25,b=r-1.25;
   block(x-.35,z0-.2,r+.35,z1+.15,level-.008,level+.16,iron,shadow,highlight);
   face([[x,z1,level+.15],[r,z1,level+.15],[b,z1,front],[a,z1,front]],solid(teal),S);
   face([[a,z0,level+.15],[b,z0,level+.15],[b,z0,back],[a,z0,back]],solid(iron),N);
   for(const [p,q,v]of[[x,a,W],[r,b,E]])face([[p,z1,level+.15],[q,z0,level+.15],[q,z0,back],[q,z1,front]],solid(iron),v);
   face([[a-.19,z0,back],[b+.19,z0,back],[b+.19,z1,front],[a-.19,z1,front]],
    [[x+2.5,3442.4],[r-2.5,3442.4],[r-2.5,3459.2],[x+2.5,3459.2]],U);
   // Three physical, closed louvres match the three native slashes.
   for(const y of [3448.3,3451.4,3454.5])block(a+2.8,y,b-2.8,y+.76,v=>crown(v)-.005,v=>crown(v)+.084,iron,teal,highlight);
  }
  block(1932.6,3453.5,1939.5,3455.3,25.67,25.88,iron,shadow,highlight);
 }else{
  const stage=25.55,z=3459.9,r=13.7,ratio=.64;
  const cool=[P(2371,3453),P(2371,3467),P(2377,3442),P(2375,3454)],warm=[P(2403,3452),P(2409,3469),P(2409,3442),P(2409,3454)];
  // Two low full, closed cylinders: rolled bands, two different old coatings,
  // sealed inspection lids and the connecting feed at their feet.
  for(const [i,cx] of meta.centers.entries()){
   const [wall,shadow,cap,band]=i?warm:cool,hh=stage+(i?3.02:3.28),count=16;
   const mountN=z-r*ratio-.85,mountS=z+r*ratio+.85;
   const ys=[mountN,...(mountN<mid&&mid<mountS?[mid]:[]),mountS];
   for(let j=1;j<ys.length;j++)block(cx-r-.55,ys[j-1],cx+r+.55,ys[j],v=>roofY(v)-.012,stage,shadow,shadow,band);
   const ring=(rr,h,j)=>{const ang=j/count*Math.PI*2;return[cx+rr*Math.cos(ang),z+rr*ratio*Math.sin(ang),h]};
   function body(rr,bottom,topcol,paint,upper=false){
    for(let j=0;j<count;j++){const q=j+1,m=(j+.5)/count*Math.PI*2;
     face([ring(rr,bottom,j),ring(rr,bottom,q),ring(rr,topcol,q),ring(rr,topcol,j)],solid(paint),[Math.cos(m),0,Math.sin(m)]);
     if(upper)face([[cx,z,topcol],ring(rr,topcol,j),ring(rr,topcol,q)],solid(cap,3),U);
    }
   }
   body(r,stage,hh,wall,true);
   const roll=(y,h,paint)=>{
    body(r+.32,y,y+h,paint);
    for(let j=0;j<count;j++)face([ring(r,y+h,j),ring(r+.32,y+h,j),ring(r+.32,y+h,j+1),ring(r,y+h,j+1)],solid(paint),U);
   };
   roll(stage+.08,.10,shadow);roll(stage+(hh-stage)*.41,.115,shadow);roll(stage+(hh-stage)*.69,.145,band);roll(hh-.09,.09,band);
   // An actual short faded patch, not global random noise or a different tint.
   if(i)for(const j of [2,3,4]){const l=hh-1.75,t=hh-1.10;face([ring(r+.032,l,j),ring(r+.032,l,j+1),ring(r+.032,t,j+1),ring(r+.032,t,j)],solid(P(2409,3459)),[.4,0,1]);}
   const rr=r*.38;body(rr,hh,hh+.085,shadow,true);
   for(let j=0;j<count;j++){face([[cx,z,hh+.090],ring(rr*.80,hh+.090,j),ring(rr*.80,hh+.090,j+1)],solid(shadow,3),U)}
  }
  const [p,q]=meta.centers;for(const x of [p+5,q-5]){
   block(x-.74,z+5.5,x+.74,z+15.9,stage+.10,stage+.32,cool[0],warm[1],cool[2]);
  }
  block(p+4.29,z+14.35,q-4.25,z+15.9,stage+.10,stage+.32,warm[1],cool[1],cool[2]);
 }
}
