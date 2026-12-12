// Shared R277 hard-surface construction. X and Z use native plan pixels;
// altitudes and bar sections use metres. Each material gets one solid batch.
export const mat={stone:2,glass:3,metal:4,wood:5};
export const chamfer=(x0,z0,x1,z1,c)=>[[x0+c,z0],[x0,z0+c],[x0,z1-c],[x0+c,z1],[x1-c,z1],[x1,z1-c],[x1,z0+c],[x1-c,z0]];
export function structureKit(world,art,rect,width,height,stats){
 const chip=(k,n)=>{const [l,t,r,b]=rect[k];return [[l,t],[l,b],[r,b],[r,t]].slice(0,n).map(([x,z])=>[x/width,z/height]);};
 const bins=new Map();
 function face(v,tone,kind=mat.stone,uv=null){
   const g=bins.get(kind)??{p:[],n:[],uv:[],idx:[]};bins.set(kind,g);
   const map=v.map(([x,z,h])=>{const [X,Z]=world(x,z);return[X,3+h,Z]});
   const a=map[0],b=map[1].map((v,i)=>v-a[i]),c=map[2].map((v,i)=>v-a[i]);const N=[b[1]*c[2]-b[2]*c[1],b[2]*c[0]-b[0]*c[2],b[0]*c[1]-b[1]*c[0]],mag=Math.hypot(...N);
   if(mag<1e-8)return;
   const norm=N.map(f=>f/mag),i0=g.p.length/3;
   if(!uv&&v.length>4){const [l,t,r,b]=rect[tone],u=v.map(p=>p[0]),z=v.map(p=>p[1]),x0=Math.min(...u),x1=Math.max(...u),z0=Math.min(...z),z1=Math.max(...z);
     uv=v.map(([x,z])=>[(l+(r-l)*(x-x0)/Math.max(.001,x1-x0))/width,(t+(b-t)*(z-z0)/Math.max(.001,z1-z0))/height]);}
   g.uv.push(...(uv??chip(tone,v.length)).flat());g.p.push(...map.flat());for(const p of map)g.n.push(...norm);
   for(let i=1;i<v.length-1;i++)g.idx.push(i0,i0+i,i0+i+1);
 }
 function slab(ring,lo,hi,c,kind,top=c,all=true){
   const layer=(h)=>ring.map(([x,z])=>[x,z,typeof h==='function'?h(x,z):h]);
   const b=layer(lo),t=layer(hi);face(t,top,kind);if(all)face([...b].reverse(),c,kind);
   for(let i=0;i<ring.length;i++){const j=(i+1)%ring.length;face([b[i],b[j],t[j],t[i]],c,kind);}
   stats.members++;
 }
 function box(x0,z0,x1,z1,lo,hi,col,kind,top=col,all=true){
   slab([[x0,z0],[x0,z1],[x1,z1],[x1,z0]],lo,hi,col,kind,top,all);
 }
 // Centrelines of braces and guard rails are fixed in world metres. Building
 // their four-sided section here avoids the wire disappearing in reverse views.
 function bar(a,b,w,d,col,kind=mat.metal){
   const u=[.2*(b[0]-a[0]),b[2]-a[2],.2*(b[1]-a[1])],len=Math.hypot(...u);
   for(let i=0;i<3;i++)u[i]/=len;const ref=Math.abs(u[1])>.93?[1,0,0]:[0,1,0];
   const cross=(v,k)=>[v[1]*k[2]-v[2]*k[1],v[2]*k[0]-v[0]*k[2],v[0]*k[1]-v[1]*k[0]];
   let e=cross(u,ref);e=e.map(x=>x/Math.hypot(...e));const f=cross(u,e);
   const ring=p=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>[p[0]+(i*e[0]*w+j*f[0]*d)*2.5,p[1]+(i*e[2]*w+j*f[2]*d)*2.5,p[2]+(i*e[1]*w+j*f[1]*d)*.5]);
   const s=ring(a),t=ring(b);face([...s].reverse(),col,kind);face(t,col,kind);
   for(let i=0;i<4;i++){const j=(i+1)%4;face([s[i],s[j],t[j],t[i]],col,kind);}
   stats.members++;
 }
 const groups=name=>[...bins].map(([k,g])=>({name:name(k),pos:new Float32Array(g.p),normal:new Float32Array(g.n),uv:new Float32Array(g.uv),idx:new Uint32Array(g.idx),color:[1,1,1],tiledView:'angled',tiledAsset:art,tiledTextureMode:2,tiledMaterial:k||1,tiledCastShadow:!!k,tiledStructure:!!k}));
 return {face,bar,box,slab,groups};
}
