// R277 Dorm 09 (#365). The south elevation follows R222 #1237, whose brick,
// muted casements and two ochre remnants stay at their authored positions.
// The drawing does not show the north elevation. Its corridor, two landings,
// drip courses and downpipes are new art; it has no doors, signals or controls.
import {DORM09_SOURCE as src} from './tiled-dorm09-registration.js';

const L=1221.25,R=1541.25,S=3721,N=3629,meters=.2,low=3,floor=3.4;
const sk=y=>(3718.50-y)*.24;
const courses=[3720.76,3708.66,3697.95,3687.89,3677.90,3667.78,3659.16];
const lerp=(a,b,f)=>a+(b-a)*f;
const solid=(x,y)=>Array.from({length:4},()=>[x+.5,y+.5]);
const rect=(x0,y0,x1,y1)=>[[x0,y1],[x1,y1],[x1,y0],[x0,y0]];
const south=[],north=[];
for(let i=0;i<6;i++){
 const row=src.rows[i],base=low+i*floor;
 row.bays.forEach((bay,col)=>{
  if(!bay)return;
  const [sx,ex]=bay,a=sx-sk(row.sourceY),b=ex-sk(row.sourceY),short=i===1&&(col===6||col===7);
  south.push({row:i,col,a,b,lo:base+1.025+(short?.39:0),hi:base+(i===5?2.72:2.91),kind:'living',source:[sx,row.top,ex,short?3705.18:row.bottom],y:row.sourceY});
 });
 // Two half-landing glass blocks share a low blue-grey palette but no copied warm rooms.
 // Five middle bays face the wash yard; narrow, higher privacy sashes finish each wing.
 const xs=[1240,1264,1290,1318,1342,1368,1394,1420,1444,1470,1497,1522];
 xs.forEach((x,c)=>{
  const kind=c===2||c===9?'landing':c===0||c===11?'high':'corridor';
  const w=kind==='landing'?6.9:kind==='high'?8.5:12;
  const lo=base+(kind==='landing'?.42:kind==='high'?1.69:1.12);
  const hi=base+(kind==='landing'?2.85:kind==='high'?2.68:2.72);
  // The closed ground-level landing wall has no ground access.
  if(i===0&&kind==='landing')return;
  const donor=src.rows[(c+i)%4],pair=donor.bays[[0,2,4,7,9][c%5]]??donor.bays[1];
  // Choose a blue pane, not the ochre window in row 3, bay 5 or row 5, bay 2.
  north.push({row:i,col:c,a:x-w/2,b:x+w/2,lo,hi,kind,y:donor.sourceY,source:[pair[0],donor.top,pair[1],donor.bottom]});
 });
}
export const DORM09_COURT=Object.freeze({building:'dorm-09',footprintSource:365,southArt:1237,
 extentPx:[L,N,R,S],south:Object.freeze(south),north:Object.freeze(north),northTreatment:'new-corridor-and-stair-landings',doorsPlayable:0,
 southSetback:.36,northSetback:.334,northLandings:north.filter(b=>b.kind==='landing').length});
const response={brick:2,pane:3,sash:4};
const paints={jamb:solid(1322,3694),face:solid(1320,3702),sill:solid(1317,3676),edge:solid(1317,3677),shade:solid(1321,3686),
 metal:solid(1317,3690),mortared:solid(1322,3695),zinc:solid(1249,3689),iron:solid(1248,3690),dark:solid(1322,3692),slate:solid(1302,3695)};

export function makeDorm09CourtFacades(worldFromPixel,northAsset){
 const bin=Object.fromEntries(Object.keys(response).map(k=>[k,{p:[],n:[],t:[],i:[]}]));
 // Nodes in wall-local axes: x = map pixels increasing east, y = world metres,
 // d = metres outward; negative d is inside the shell. Correct both windings.
 function face(side,mat,verts,desired,tex){
  const s=side==='s'?1:-1,zbase=s>0?S:N,arr=bin[mat];
  const ps=verts.map(([px,y,d])=>{const [x,z]=worldFromPixel(px,zbase+s*d/meters);return [x,y,z]});
  const v=ps[1].map((v,k)=>v-ps[0][k]),w=ps[2].map((v,k)=>v-ps[0][k]);
  const cross=[v[1]*w[2]-v[2]*w[1],v[2]*w[0]-v[0]*w[2],v[0]*w[1]-v[1]*w[0]];
  const dot=cross[0]*desired[0]+cross[1]*desired[1]+cross[2]*desired[2]*s;
  const len=Math.hypot(...cross),sign=dot>=0?1:-1,order=sign===1?[0,1,2,3]:[0,3,2,1],start=arr.p.length/3;
  const norm=cross.map(v=>v*sign/len);
  for(const j of order){arr.p.push(...ps[j]);arr.n.push(...norm);arr.t.push(tex[j][0]/2816,tex[j][1]/3840)}
  arr.i.push(start,start+1,start+2,start,start+2,start+3);
 }
 function front(side,m,a,b,y,t,d,uv){face(side,m,[[a,y,d],[b,y,d],[b,t,d],[a,t,d]],[0,0,1],uv)}
 function jamb(side,m,x,l,h,d0,d1,n,tex){face(side,m,[[x,l,d0],[x,l,d1],[x,h,d1],[x,h,d0]],[n,0,0],tex)}
 function shelf(side,m,a,b,y0,y1,d0,d1,n,tex){face(side,m,[[a,y0,d0],[b,y0,d0],[b,y1,d1],[a,y1,d1]],[0,n,0],tex)}
 function trim(side,mat,a,b,lo,hi,inside,outer,topT,frontT){
  front(side,mat,a,b,lo,hi,outer,frontT);
  jamb(side,mat,a,lo,hi,inside,outer,-1,frontT);jamb(side,mat,b,lo,hi,inside,outer,1,frontT);
  shelf(side,mat,a,b,hi,hi,inside,outer,1,topT);shelf(side,mat,a,b,lo,lo,inside,outer,-1,paints.shade);
 }
 function opening(side,b){
  const {a,l=a,b:x,lo,hi,kind}=b,landing=kind==='landing',f=side==='s'?-.225:-.235,d=side==='s'?-.36:-.334;
  jamb(side,'brick',l,lo,hi,0,f,1,paints.jamb);jamb(side,'brick',x,lo,hi,0,f,-1,paints.jamb);
  shelf(side,'brick',l,x,lo,lo,0,f,1,paints.sill);shelf(side,'brick',l,x,hi,hi,0,f,-1,paints.shade);
  const al=l+.5,br=x-.5,by=lo+.10,ty=hi-.11;
  front(side,'sash',l,al,lo,hi,f,paints.metal);front(side,'sash',br,x,lo,hi,f,paints.metal);
  front(side,'sash',al,br,lo,by,f,paints.metal);front(side,'sash',al,br,ty,hi,f,paints.metal);
  jamb(side,'sash',al,by,ty,f,d,1,paints.dark);jamb(side,'sash',br,by,ty,f,d,-1,paints.dark);
  shelf(side,'sash',al,br,by,by,f,d,1,paints.dark);shelf(side,'sash',al,br,ty,ty,f,d,-1,paints.dark);
  const [sx,st,ex,sb]=b.source;
  const at=(xx,yy)=>[xx+sk(yy)-sk(b.y),yy],bt=sb-.70,tp=st+.65;
  const paneUV=[at(sx+.7,bt),at(ex-.7,bt),at(ex-.7,tp),at(sx+.7,tp)];
  front(side,'pane',al,br,by,ty,d,paneUV);
  if(landing||kind==='high'){
   // The tall stair opening has two physical transoms; a single transom on the privacy sash.
   const div=landing?[.34,.70]:[.53];
   div.forEach(t=>{const mid=lerp(by,ty,t);front(side,'sash',al,br,mid-.035,mid+.035,f-.038,paints.zinc)});
  }else{
   const c=(l+x)/2;
   front(side,'sash',c-.23,c+.23,by,ty,f-.038,paints.iron);
   jamb(side,'sash',c-.23,by,ty,f-.038,d,-1,paints.dark);jamb(side,'sash',c+.23,by,ty,f-.038,d,1,paints.dark);
  }
  const lb=l-.35,rb=x+.35,projection=landing?.18:side==='s'?.242:.213,lip=lo-.036,base=lo-.135;
  shelf(side,'brick',lb,rb,lo+.012,lip,.007,projection,1,paints.sill);
  front(side,'brick',lb,rb,base,lip,projection,paints.edge);shelf(side,'brick',lb,rb,base,base,.004,projection,-1,paints.shade);
  jamb(side,'brick',lb,base,lip,.007,projection,-1,paints.edge);jamb(side,'brick',rb,base,lip,.007,projection,1,paints.edge);
 }
 function wallY(i,y){
  const base=low+i*floor,seam=src.rows[i],knots=[[base,courses[i]],[base+1.025,seam.bottom],[base+(i===5?2.72:2.91),seam.top],[base+floor,courses[i+1]]];
  for(let j=1;j<knots.length;j++)if(y<=knots[j][0]+.0001){
   const [y0,sy0]=knots[j-1],[y1,sy1]=knots[j];return lerp(sy0,sy1,(y-y0)/(y1-y0));
  }return courses[i+1];
 }
 // Keep the painted pair of shut south leaves as a material on its own real recess.
 const doorA=1366.6,doorB=1401.4,doorHi=7.22;
 function sourceWall(a,b,y,t,i){
  const sy=wallY(i,y),st=wallY(i,t);
  const cuts=[a,...(i<=1?[1362.2,1404.6].filter(x=>x>a&&x<b):[]),b];
  for(let j=1;j<cuts.length;j++){
   const l=cuts[j-1],r=cuts[j],mid=(l+r)/2,rebate=i<=1&&mid>=1362.2&&mid<=1404.6,ofs=rebate?64:0;
   const draw=(lo,hi)=>{if(hi-lo<.0001)return;const qy=wallY(i,lo),qt=wallY(i,hi);
    front('s','brick',l,r,lo,hi,0,[[l+sk(qy)+ofs,qy],[r+sk(qy)+ofs,qy],[r+sk(qt)+ofs,qt],[l+sk(qt)+ofs,qt]]);};
   if(l>=doorA-.0001&&r<=doorB+.0001&&y<doorHi)draw(doorHi,t);else draw(y,t);
  }
 }
 function southWall(a,b,y,t,i){
  if(b-a<.00001||t-y<.00001)return;
  const cuts=[a,...[doorA,doorB].filter(c=>c>a&&c<b),b];
  for(let j=1;j<cuts.length;j++)sourceWall(cuts[j-1],cuts[j],y,t,i);
 }
 // Brick-only donor patches taken from the 09 piers. Patch phase is fixed in world
 // coordinates, not reset at the edges of an opening: the courses turn cleanly into jambs.
 function northWall(a,b,y,t){
  if(b-a<.00001||t-y<.00001)return;
  const cellW=9.5,cellH=.99;
  for(let j=Math.floor((y-low)/cellH);low+j*cellH<t-1e-8;j++){
   const bot=low+j*cellH,top=bot+cellH,lw=Math.max(y,bot),ht=Math.min(t,top);
   if(ht-lw<1e-8)continue;
   const off=L+(j%2)*cellW*.5;
   for(let ii=Math.floor((a-off)/cellW);off+ii*cellW<b-1e-8;ii++){
    const x0=off+ii*cellW,x1=x0+cellW,l=Math.max(a,x0),r=Math.min(b,x1);if(r-l<1e-8)continue;
    const k=((j*31+ii*23+Math.floor(ii/4)*7+731)%src.swatches.length+src.swatches.length)%src.swatches.length;
    const [u0,v0,u1,v1]=src.swatches[k],uu=x=>lerp(u0+.15,u1+.85,(x-x0)/cellW),vv=h=>lerp(v1+.85,v0+.15,(h-bot)/cellH);
    front('n','brick',l,r,lw,ht,0,[[uu(l),vv(lw)],[uu(r),vv(lw)],[uu(r),vv(ht)],[uu(l),vv(ht)]]);
   }
  }
 }
 for(const [side,bays] of [['s',south],['n',north]]){
  const wall=side==='s'?southWall:northWall;
  for(let row=0;row<6;row++){
   const by=low+floor*row,ty=low+floor*(row+1);let last=L;
   for(const b of bays.filter(b=>b.row===row)){
    wall(last,b.a,by,ty,row);wall(b.a,b.b,by,b.lo,row);wall(b.a,b.b,b.hi,ty,row);opening(side,b);last=b.b;
   }wall(last,R,by,ty,row);
  }
 }
 jamb('s','brick',doorA,low,doorHi,0,-.245,1,paints.jamb);jamb('s','brick',doorB,low,doorHi,0,-.245,-1,paints.jamb);
 shelf('s','brick',doorA,doorB,doorHi,doorHi,0,-.245,-1,paints.shade);
 front('s','sash',doorA,doorB,low,doorHi,-.245,rect(1366.8,3705.2,1402,3719.7));
 const dc=(doorA+doorB)/2;trim('s','sash',dc-.28,dc+.28,low+.08,doorHi-.11,-.244,-.175,paints.iron,paints.metal);
 // A compact lintel above the shut doors. No extra entry point or gameplay plate.
 trim('s','brick',doorA-.56,doorB+.56,doorHi,doorHi+.22,-.03,.17,paints.sill,paints.edge);
 for(const cx of [1290,1470]){
  for(const sign of [-1,1]){const x=cx+sign*6.2;trim('n','brick',x-.58,x+.58,low+.21,low+floor*6-.08,-.01,.13,paints.sill,paints.mortared)}
  // A shallow cast brow anchors each landing in the masonry; the bottom is closed.
  for(let i=1;i<6;i++){const h=low+i*floor+2.94;trim('n','brick',cx-4.2,cx+4.2,h,h+.095,-.008,.255,paints.sill,paints.edge)}
 }
 for(const cx of [1229.5,1532.5]){
  trim('n','sash',cx-.36,cx+.36,low+.38,low+floor*6-.18,.01,.15,paints.zinc,paints.metal);
  for(let i=0;i<6;i++){const h=low+i*floor+.68;trim('n','sash',cx-.62,cx+.62,h,h+.071,.002,.176,paints.zinc,paints.iron)}
 }
 trim('n','sash',L+.25,R-.25,low+floor*6-.22,low+floor*6-.09,-.012,.165,paints.zinc,paints.metal);
 return Object.entries(bin).map(([k,v])=>({name:'r277-dorm09-court-'+k,pos:new Float32Array(v.p),normal:new Float32Array(v.n),uv:new Float32Array(v.t),idx:new Uint32Array(v.i),
  color:[1,1,1],tiledAsset:northAsset,tiledView:'angled',tiledTextureMode:2,tiledCastShadow:true,tiledMaterial:response[k]}));
}
