// West athletics B section. Coordinates follow native R09 paint centers (x/z
// in Tiled pixels), heights are metres above the outdoor ground. The support
// aisle, actual aid tin, equipment cases, and the A section are separate.
import {STAND_B_SOURCE} from './tiled-stand-b-registration.js';
export const STAND_B_ID='r277-visual-west-grandstand-south-1';
export const STAND_CASE_SOURCE=474;
export const isWestStandCase=s=>s.id===STAND_CASE_SOURCE&&s.sourceLayerId===23&&s.source?.gid===14959;
export const STAND_B_ART='art/look/r277-west-stand-b.png';
const mat={stone:2,metal:4,wood:5};
const {rect,seatMarks}=STAND_B_SOURCE;
const projected=(points)=>points.map(([x,z])=>[(x-448)/512,(z-2532)/384]);
const chip=(k,n)=>{const [l,t,r,b]=rect[k];return [[l,t],[l,b],[r,b],[r,t]].slice(0,n).map(([x,z])=>[x/512,z/384]);};
const height=c=>.66+(3-c)*.68;
const chamfer=(x0,z0,x1,z1,c)=>[[x0+c,z0],[x0,z0+c],[x0,z1-c],[x0+c,z1],[x1-c,z1],[x1,z1-c],[x1,z0+c],[x1-c,z0]];
const bays=[[0,2597.5,2706],[1.9,2709.8,2723.2],[6,2727.2,2837]];
const sheds=[[453,2542.5,485,2624],[452,2760.5,484,2815]];
const footingLines=(section,z0,z1)=>section===1?[z0+2,z1-2]:Array.from({length:6},(_,k)=>z0+2+k*(z1-z0-4)/5);
const shedBents=(n,s)=>[n+1,n+(s-n)*.34,n+(s-n)*.67,s-1];
export function westStandFeet(){
 const contacts=[];
 for(const [section,[shift,n,s]] of bays.entries())for(let c=0;c<4;c++){
   const x=567.9+shift+10*c,left=c===0?557.2+shift:x;
   for(const z of footingLines(section,n+c*1.45,s+c*1.15))contacts.push([left+.38,z-1.49,x+9.54,z+1.49]);
 }
 for(const [l,n,r,s] of sheds)for(const z of shedBents(n,s))for(const x of [l+3.2,r-3.3])contacts.push([x-1.45,z-1.5,x+1.45,z+1.5]);
 return contacts;
}
export function makeWestStandB(world){
 const bins=new Map(),stats={members:0,occupied:0,missing:0,middleMounts:0,seatRepairs:0,sheds:0,cases:0};
 function face(v,tone,kind=mat.stone,uv=null){
   const g=bins.get(kind)??{p:[],n:[],uv:[],idx:[]};bins.set(kind,g);
   const map=v.map(([x,z,h])=>{const [X,Z]=world(x,z);return[X,3+h,Z]});
   const a=map[0],b=map[1].map((v,i)=>v-a[i]),c=map[2].map((v,i)=>v-a[i]);const N=[b[1]*c[2]-b[2]*c[1],b[2]*c[0]-b[0]*c[2],b[0]*c[1]-b[1]*c[0]],mag=Math.hypot(...N);
   if(mag<1e-8)return;
   const norm=N.map(f=>f/mag),i0=g.p.length/3;
   if(!uv&&v.length>4){const [l,t,r,b]=rect[tone],u=v.map(p=>p[0]),z=v.map(p=>p[1]),x0=Math.min(...u),x1=Math.max(...u),z0=Math.min(...z),z1=Math.max(...z);
     uv=v.map(([x,z])=>[(l+(r-l)*(x-x0)/Math.max(.001,x1-x0))/512,(t+(b-t)*(z-z0)/Math.max(.001,z1-z0))/384]);}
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
 // At high priority the original paint on the west deck includes the actual
 // weathered B, in the *horizontal* floor. No screen-facing sign or new target.
 const plan=[[448,2532,.054],[448,2852,.054],[640,2852,.054],[640,2532,.054]];
 face(plan,null,0,projected(plan));
 // Two original seat blocks and the short intervening stripped bay. The
 // second bank is shifted east on the plan; the landings join with doglegs.
 for(const [section,[shift,n,s]] of bays.entries()){
   for(let c=0;c<4;c++){
     const x=567.9+shift+10*c,h=height(c),z0=n+c*1.45,z1=s+c*1.15;
     const left=c===0?557.2+shift:x,right=x+10;
     box(left,z0,right,z1,h-.34,h,'concrete',mat.stone,'tread');
     box(right-.69,z0+.2,right+.03,z1-.2,h-.105,h+.014,c%2?'lightStone':'dry',mat.stone,'edgestone');
     // Short scuffs reveal each tread's original edge in a long view.
     for(let z=z0+6+(c%3)*3;z<z1-4;z+=21.7)box(right-.58,z,right-.24,Math.min(z+3.2,z1),h+.013,h+.023,'dry',mat.stone);
     for(let z=z0+13;z<z1;z+=23.5){
       box(left+.42,z-.18,right-.63,z+.18,h+.002,h+.010,'darkStone',mat.stone);
     }
     // No 51 m blank facade: independently standing rakers support the slabs.
     const footings=footingLines(section,z0,z1);
     for(const z of footings){
       box(left+.58,z-1.15,right-.7,z+1.15,.072,h-.32,'concrete',mat.stone,'dry',false);
       box(left+.38,z-1.49,right-.46,z+1.49,.06,.20,'darkStone',mat.stone,'edgestone',false);
     }
     if(c===0){
       // Exposed riveted rear rail. Interrupted at the two service crossings.
       const a=left+.5,b=left+2.1;
       for(let k=0;k<(section===1?2:6);k++){
         const z=z0+1.55+k*(z1-z0-3.1)/(section===1?1:5);
         box(a-.52,z-.56,a+.52,z+.56,h-.32,h+.107,'rust',mat.metal);
         bar([a,z,h+.02],[b,z,h+1.10],.101,.105,k%3?'iron':'brace');
       }
       bar([b,z0+1.42,h+1.08],[b,z1-1.42,h+1.08],.109,.109,'brace');
       bar([a+1,z0+1.65,h+.58],[a+1,z1-1.65,h+.58],.06,.072,'iron');
       if(section!==1){
         for(let j=0;j<5;j++){
           const z=z0+2+j*(z1-z0-4)/5,ze=z0+2+(j+1)*(z1-z0-4)/5;
           bar([left+.9,z+1,.29],[left+.9,ze-1,h-.40],.16,.15,j===2?'rust':'brace');
         }
       }
     }
   }
 }
 // Stair nosings end within the locked field boundary. These are closed
 // architecture matching the native BLOCK cells, not a new playable stair.
 for(const [shift,z] of [[.7,2706.3],[3.3,2723.4]]){
   for(let k=0;k<8;k++){
     const x=562.1+shift+5.48*k,h=2.69-k*.305;
     box(x,z+(k*.69),x+5.5,z+2.0+(k*.69),Math.max(.075,h-.35),h,'concrete',mat.stone,'edgestone');
   }
 }
 const repairs=new Map([['466:0:0','patchwood'],['466:1:1','patchpaint'],['466:0:3','patchwood2']]);
 function anchor(x,z,h,rusted=true){
   box(x-1.83,z-1.58,x+1.78,z+1.60,h+.024,h+.064,rusted?'rust':'iron',mat.metal);
   box(x-1.09,z-.81,x+.93,z+.81,h+.062,h+.126,'iron',mat.metal);
   for(const a of [-1.32,1.16])box(x+a-.24,z-.24,x+a+.24,z+.24,h+.064,h+.117,'bolt',mat.metal);
 }
 for(const [oid,row,col,mode,x,z] of seatMarks){
   const h=height(col),tone=mode===0?'wood':'teal',kind=mode===0?mat.wood:mat.metal;
   if(mode===2){anchor(x,z,h);stats.missing++;continue;}
   stats.occupied++;
   const len=7.38+(row%3)*.18; // original marks stand for short stadium bench sections
   for(const zz of [z-len*.30,z+len*.30]){
     box(x-1.27,zz-.57,x+1.26,zz+.57,h+.018,h+.11,'iron',mat.metal);
     bar([x-.67,zz,h+.08],[x-.67,zz,h+.43],.12,.17,'brace');
     bar([x-1.72,zz,h+.37],[x+1.72,zz,h+.37],.11,.10,'iron');
     bar([x-1.15,zz,h+.34],[x-1.76,zz,h+.92],.08,.11,'iron');
   }
   slab(chamfer(x-1.35,z-len*.5,x+1.83,z+len*.5,.50),h+.402,h+.497,tone+'Dark',kind,tone);
   box(x+.61,z-len*.43,x+1.10,z+len*.43,h+.497,h+.511,tone+'Light',kind);
   // Bent back: the top leans west into the brackets. Chamfered top corners
   // keep a broken, legible profile without relying on alpha sprites.
   const zlo=z-len*.47,zhi=z+len*.47;
   const side=[[-1.33,h+.49],[-1.46,h+.78],[-1.84,h+.997],[-2.16,h+.976],[-1.93,h+.75],[-1.72,h+.48]];
   const ends=q=>side.map(([a,b],i)=>[x+a,q+(q===zlo?1:-1)*(i===2||i===3?.37:0),b]);
   const pa=ends(zlo),pb=ends(zhi);face(pa,tone+'Dark',kind);face([...pb].reverse(),tone+'Dark',kind);
   for(let i=0;i<6;i++){const j=(i+1)%6;face([pa[i],pb[i],pb[j],pa[j]],i===2?tone+'Light':i<2?tone:tone+'Dark',kind);}
   const repair=repairs.get(oid+':'+row+':'+col);
   if(repair){
     box(x-.92,z-len*.36,x+.47,z+len*.24,h+.499,h+.536,'rust',kind,repair);stats.seatRepairs++;
   }
 }
 // Four surviving bolts/rust halos marked by #831 and #832 between blocks.
 for(const [i,[x,z]] of [[574,2712],[584,2713.5],[594,2715.5],[604,2717.5]].entries()){
   anchor(x,z,height(i));stats.middleMounts++;
 }
 // The rainsheds are west of the seating. R200 records two separate opaque
 // caps here; the translucent stamp to their east is a *painted shadow*.
 // Staggered tin sheets over a shallow ridged roof and visible underframes
 // produce the new view-dependent relief and world-fixed daylight shadow.
 for(const [i,[l,n,r,s]] of sheds.entries()){
   stats.sheds++;
   const ridge=l+17,zs=shedBents(n,s);
   const roof=(x)=>4.26-.054*Math.abs(x-ridge);
   for(const z of zs){
     for(const x of [l+3.2,r-3.3]){
       box(x-1.45,z-1.5,x+1.45,z+1.5,.055,.24,'edgestone',mat.stone);
       bar([x,z,.20],[x,z,roof(x)-.08],.145,.18,'brace');
       bar([x,z,roof(x)-.79],[x+(x<ridge?4.8:-4.8),z,roof(x)-.20],.10,.11,'iron');
     }
     bar([l+.85,z,roof(l)-.13],[ridge,z,roof(ridge)-.13],.15,.13,'iron');
     bar([ridge,z,roof(ridge)-.13],[r-.85,z,roof(r)-.13],.15,.13,'iron');
   }
   const bays=i?4:6;
   for(let j=0;j<bays;j++)for(let slope=0;slope<2;slope++){
     const zn=n+(s-n)*j/bays,ze=n+(s-n)*(j+1)/bays,xa=slope?ridge:l,xb=slope?r:ridge;
     const clipped=(x,z)=> x===l||x===r?(z===n?z+2.1:z===s?z-2.1:z):z;
     const ring=[[xa,clipped(xa,zn)],[xa,clipped(xa,ze)],[xb,clipped(xb,ze)],[xb,clipped(xb,zn)]];
     const h=(x)=>roof(x)+(j%2)*.022,lo=(x)=>h(x)-.104;
     slab(ring,lo,h,'iron',mat.metal,(j+2*slope+i)%4===0?'tin1':'tin2');
     if(j)bar([xa+.2,zn+.1,h(xa)+.01],[xb-.18,zn+.12,h(xb)+.01],.08,.07,'bolt');
   }
   for(const x of [l+.2,r-.2,ridge])bar([x,n+(x===ridge?.1:2),roof(x)],[x,s-(x===ridge?.1:2),roof(x)],.14,.12,x===ridge?'dry':'iron');
 }
 // A distinct R09 stationary equipment prop, not another row of seats and
 // not the interactable tin. Three opaque islands set three grounded cases.
 for(const [i,[l,n,r,s,,rgb]] of STAND_B_SOURCE.cases.entries()){
   const x=(l+r)/2,z=(n+s)/2+2.2,wx=(r-l)*.44,dz=(s-n)*.34;
   const caseCol=rgb[0]===85?'caseGreen':'caseBrown',h=[.91,.75,.83][i];
   for(const zz of [z-dz+.95,z+dz-.95])box(x-wx+.95,zz-.6,x+wx-.95,zz+.6,.055,.175,'caseFrame',mat.metal);
   slab(chamfer(x-wx,z-dz,x+wx,z+dz,.72),.16,h-.10,caseCol,mat.metal);
   slab(chamfer(x-wx-.18,z-dz-.20,x+wx+.18,z+dz+.20,.7),h-.10,h-.018,'caseFrame',mat.metal);
   slab(chamfer(x-wx-.12,z-dz-.18,x+wx+.12,z+dz+.18,.64),h-.017,h+.091,'caseHinge',mat.metal,caseCol);
   for(const xx of [x-wx*.61,x+wx*.61]){
     box(xx-.39,z-dz,xx+.39,z+dz,h+.091,h+.111,'caseHinge',mat.metal);
     box(xx-.44,z+dz,xx+.44,z+dz+.23,h-.21,h+.05,'caseBright',mat.metal);
     box(xx-.39,z-dz-.20,xx+.39,z-dz,h-.21,h+.031,'caseFrame',mat.metal);
   }
   for(const xx of [x-wx-.11,x+wx]){
     box(xx,z-1.36,xx+.12,z+1.36,.38,.53,'caseFrame',mat.metal);
     box(xx-.015,z-.89,xx+.135,z+.89,.48,.535,'caseBright',mat.metal);
   }
   box(x+wx*.35,z-dz+.63,x+wx*.35+1.7,z-dz+.92,h+.091,h+.112,'caseScrape',mat.metal);
   stats.cases++;
 }
 // Inner pale kerb of #1148, laid parallel to the original track: short
 // chamfered units, not a second white lane line or continuous barrier.
 for(let i=0;i<16;i++){
   const z=2632+i*12,x=620+(i/15)*.7;
   slab(chamfer(x,z,x+15.5,z+11.72,.42),.056,.155+(i%4)*.009,'concrete',mat.stone,'edgestone',false);
 }
 return {stats,groups:[...bins].map(([k,g])=>({name:k?'r277-west-stand-b-structure':'r277-west-stand-b-concourse',pos:new Float32Array(g.p),normal:new Float32Array(g.n),uv:new Float32Array(g.uv),idx:new Uint32Array(g.idx),color:[1,1,1],tiledView:'angled',tiledAsset:STAND_B_ART,tiledTextureMode:2,tiledMaterial:k||1,tiledCastShadow:!!k,tiledStructure:!!k}))};
}
