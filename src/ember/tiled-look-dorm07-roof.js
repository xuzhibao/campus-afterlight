// Native R198 roof contour, closed shed lights (#1141), R18 #562 number,
// #565/566 lines, #567 inspection hatch. The R63/R108/R188 paint on each
// cloth is sampled once onto a raised, folded strip. All coordinates are
// texels of the exact 07 area of the production Tiled north plan.
const L=1596.25,R=2516.25,N=3665,S=3749;
const top=3600.3,ridge=3643.85,edge=3688.39,E=23.4,RH=25.4;
const slope=(y,l,v,r)=>y<=ridge?l+(v-l)*(y-top)/(ridge-top):v+(r-v)*(y-ridge)/(edge-ridge);
const h=y=>slope(y,E,RH,E),z=y=>slope(y,N,(N+S)*.5,S);
const x=(s,y)=>{const l=1609.0-(y-top)*.032;return L+(R-L)*(s-l)/920};
const point=(s,y,a)=>[x(s,y),a,z(y)];
const P=(s,y)=>[s+.5,y+.5],color=(p,n=4)=>Array(n).fill(p);
const deckUp=[0,1,0],down=[0,-1,0],west=[-1,0,0],east=[1,0,0],north=[0,0,-1],south=[0,0,1];
const rect=(a,t,b,y)=>[[a,y],[b,y],[b,t],[a,t]];
const dark=P(1877,3646),rim=P(1888,3648),zinc=P(2426,3643),green=P(1901,3639),iron=P(2425,3644);
const housings=[
 {l:1875.6,r:1937.6,f:3650.4,n:3633.8,h:2.58,face:[1878.7,3637.8,1934.9,3647.8],roof:[1878.8,3621.7,1935.4,3636.3]},
 {l:1947.6,r:1998.5,f:3650.4,n:3633.8,h:2.44,face:[1950,3637.9,1995.6,3648],roof:[1950.1,3621.9,1995.5,3636.3]},
 {l:2421.5,r:2495.7,f:3655.6,n:3637.6,h:2.72,face:[2424.5,3642.9,2492.5,3653.1],roof:[2424.5,3627.3,2492.7,3641.3]},
 {l:2155.7,r:2204.7,f:3665.0,n:3648.3,h:2.00,face:[2159.8,3649.9,2199,3660.3],roof:[2159.8,3634.7,2198.8,3644.2]},
];
const cloth=[
 [811,1773,3647,1781,3657],[812,1786,3649,1797,3662],[813,1807,3648,1816,3656],[814,1821,3647,1830,3658],
 [815,2316,3646,2324,3656],[816,2329,3648,2340,3661],[817,2350,3648,2359,3655],[818,2364,3646,2373,3657]];
const cuts=[
 [1759.8,3642.8,1860.2,3671.2,-132],[1874.8,3618.8,2016.2,3656.2,-264],
 [2152.8,3631.8,2212.2,3668.2,72],[2302.8,3641.8,2356,3670.2,-84],[2356,3641.8,2403.2,3670.2,-120],
 [2420.8,3623.8,2470.0,3661.2,-204],[2470.0,3623.8,2513.2,3661.2,-252]];
const sorted=a=>[...new Set(a)].sort((a,b)=>a-b);
export const DORM07_ROOF=Object.freeze({housings,cloth,cutRects:cuts,number:[562,2027,3624,2080,3663],rakes:[top,ridge,edge]});
export function makeDorm07Roof(put){
 const face=(k,p,uv,n)=>put(k,p.map(([s,y,a])=>point(s,y,a)),uv,n);
 const xs=sorted(cuts.flatMap(c=>[c[0],c[2]])),ys=sorted([top,ridge,edge,...cuts.flatMap(c=>[c[1],c[3]])]);
 for(let j=1;j<ys.length;j++)for(let i=0;i<=xs.length;i++){
  const y=ys[j-1],t=ys[j],l=v=>i===0?1609-(v-top)*.032:xs[i-1],r=v=>i===xs.length?2529-(v-top)*.032:xs[i];
  const mid=(l(y)+r(y))*.5,my=(y+t)*.5,c=cuts.find(e=>mid>e[0]&&mid<e[2]&&my>e[1]&&my<e[3]),offset=c?c[4]:0;
  const p=[[l(y),y,h(y)],[r(y),y,h(y)],[r(t),t,h(t)],[l(t),t,h(t)]];
  face(4,p,p.map(([s,v])=>[s+offset,v]),deckUp);
 }
 function block(a,n,b,f,lo,hi,fc,cap,texture){
  const u=typeof lo==='function'?lo:()=>lo,v=typeof hi==='function'?hi:()=>hi;
  face(4,[[a,n,v(n)],[b,n,v(n)],[b,f,v(f)],[a,f,v(f)]],color(cap),deckUp);
  face(4,[[a,f,u(f)],[b,f,u(f)],[b,f,v(f)],[a,f,v(f)]],texture||color(fc),south);
  face(4,[[a,n,u(n)],[b,n,u(n)],[b,n,v(n)],[a,n,v(n)]],color(fc),north);
  for(const [s,aim] of [[a,west],[b,east]])face(4,[[s,n,u(n)],[s,f,u(f)],[s,f,v(f)],[s,n,v(n)]],color(fc),aim);
 }
 for(const q of housings){
  const {l,r,f,n}=q,base=Math.max(h(n),h(f),n<ridge&&ridge<f?RH:0)+.11,front=base+q.h*.63,back=base+q.h;
  // The boot conforms to both roof pitches, so its foot cannot float at the ridge.
  const splits=sorted([n-.32,...(n<ridge&&f>ridge?[ridge]:[]),f+.32]);
  for(let j=1;j<splits.length;j++)block(l-.39,splits[j-1],r+.39,splits[j],y=>h(y)-.015,base,dark,iron);
  const crown=v=>front+(back-front)*(f-v)/(f-n);
  face(4,[[l,f,base],[r,f,base],[r,f,front],[l,f,front]],rect(...q.face),south);
  face(4,[[l,n,base],[r,n,base],[r,n,back],[l,n,back]],color(iron),north);
  for(const [s,aim] of [[l,west],[r,east]])face(4,[[s,n,base],[s,f,base],[s,f,front],[s,n,back]],color(green),aim);
  const pp=[[l-.24,n-.28,crown(n-.28)],[r+.24,n-.28,crown(n-.28)],[r+.24,f+.29,crown(f+.29)],[l-.24,f+.29,crown(f+.29)]];
  face(4,pp,[[q.roof[0],q.roof[1]],[q.roof[2],q.roof[1]],[q.roof[2],q.roof[3]],[q.roof[0],q.roof[3]]],deckUp);
  for(const [i,j,aim] of [[0,1,north],[1,2,east],[2,3,south],[3,0,west]]){
   const a=pp[i],b=pp[j];face(4,[a,b,[b[0],b[1],b[2]-.077],[a[0],a[1],a[2]-.077]],color(rim),aim);
  }
 }
 for(const [i,ix] of [0,1].entries()){
  const a=i?2307.3:1764.4,b=i?2383.1:1840.2,row=i?3664.1:3665.1,stage=h(row),line=stage+2.16;
  const peg=P(i?2353:1776,i?3645:3646);
  for(const s of [a,b]){
   block(s-1,row-1.05,s+1,row+1.05,v=>h(v)-.012,stage+.17,dark,iron);
   block(s-.4,row-.45,s+.4,row+.45,stage+.08,line+.11,iron,zinc);
  }
  // Two shoulders pull down towards the original centre weight; each cloth
  // has two visible sides and a physical fold (no floating cutout).
  const sag=s=>line-.28*(1-Math.abs((s-(a+b)/2)/((b-a)/2)));
  for(const [l,r] of [[a,(a+b)/2],[(a+b)/2,b]]){
   for(const [off,aim] of [[-.16,north],[.16,south]])
    face(4,[[l,row+off,sag(l)-.035],[r,row+off,sag(r)-.035],[r,row+off,sag(r)+.035],[l,row+off,sag(l)+.035]],color(peg),aim);
   face(4,[[l,row-.16,sag(l)+.035],[r,row-.16,sag(r)+.035],[r,row+.16,sag(r)+.035],[l,row+.16,sag(l)+.035]],color(peg),deckUp);
  }
  for(const [j,c] of cloth.slice(ix*4,ix*4+4).entries()){
   const [id,l,t,r,f]=c;const len=(f-t)*.116;
   const topH=u=>sag(u)-.055,bottomH=u=>topH(u)-len+(j%2?.05:.025)*Math.sin(u);
   const sections=[l+.22,(l+r)/2,r-.22];
   for(let k=1;k<sections.length;k++){
    const p=sections[k-1],q=sections[k],dr=(k===1?.37:-.37),y=row+(k===1?0:dr*-1),v=row+(k===1?dr:0);
    const ps=[[p,y+.40,bottomH(p)],[q,v+.40,bottomH(q)],[q,v,topH(q)],[p,y,topH(p)]],
     uv=[[p,f-.45],[q,f-.45],[q,t+.7],[p,t+.7]];
    face(4,ps,uv,south);face(4,ps.map(([u,z,h])=>[u,z-.052,h]),uv,north);
   }
   block(l+.52,row-.28,l+.94,row+.23,sag(l)-.14,sag(l)+.12,peg,peg);
  }
 }
}
