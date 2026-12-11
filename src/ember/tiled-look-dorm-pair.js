// Two 79m dormitories, not the north-side DEP 05. The six south floors are
// registered to R277; the unpainted back and ends are individual new elevations.
import {DORM_PAIR_SOURCE} from './tiled-dorm-pair-registration.js';
import {pairRoofs} from './tiled-look-dorm-pair-roofs.js';
const N=3471,S=3559,F=3,step=3.4,eave=23.4,ridge=25.4,sz=.2;
const rectify=(a,t,b,f)=>[[a,f],[b,f],[b,t],[a,t]];
const pt=(x,y)=>[x+.5,y+.5],flat=(p,n=4)=>Array(n).fill(p);
const rising=(a,b,t)=>a+(b-a)*t,sk=y=>.244*(3558-y);
const cuts=(l,h,parts)=>[l,...new Set(parts.filter(x=>x>l+1e-6&&x<h-1e-6)),h].sort((a,b)=>a-b);
const unitVec=(a,b)=>{const n=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],m=Math.hypot(...n);return n.map(x=>x/m)};
function districtAsset(k){
 const L=1608.75+k*505,source=DORM_PAIR_SOURCE[k],pcx=k?2310.5:1802.5,center=(pcx-L)*sz;
 const openings={s:[],n:[],e:[],w:[]};
 source.rows.forEach(([t,f,bays],row)=>bays.forEach(([col,l,r])=>{
  const my=(t+f)*.5;openings.s.push({kind:'dorm',row,col,a:(l-sk(my)-L)*sz,b:(r-sk(my)-L)*sz,
   lo:F+step*row+1.02,hi:F+step*row+(row===5?2.68:2.91),src:[l,t,r,f]});
 }));
 for(let row=0;row<6;row++){
  const by=F+row*step;
  for(let c=0;c<14;c++){
   const stair=k?c===3:c===10,wash=k?c>10:c<3,skip=stair&&row===0;
   if(skip)continue;
   const a=2.18+c*5.46+(stair?.28:0),w=stair?2.08:wash?1.8:(k?3.12:2.72);
   const lo=by+(stair?.51:wash?1.69:1.19);
   openings.n.push({kind:stair?'stair':wash?'bath':'hall',row,col:c,a,b:a+w,lo,hi:lo+(stair?2.05:wash?1.03:1.54)});
  }
  for(const side of ['w','e']){
   const stair=(k===0&&side==='w')||(k===1&&side==='e');
   if(stair){for(const [i,a] of (k?[4.16,8.10]:[6.2,9.12]).entries()){
    const lo=by+.48+i*.76;openings[side].push({kind:'stair',row,col:i,a,b:a+(k?2.13:1.78),lo,hi:lo+1.68});
   }}else if(row>0&&(k||row%2)){
    const a=k?6.5:11.5,lo=by+1.6;openings[side].push({kind:'bath',row,col:row,a,b:a+(k?2.55:1.86),lo,hi:lo+.99});
   }
  }
 }
 return {id:'dorm-0'+(5+k),objectId:361+k,L,dx:k*505,footprint:[L,N,L+395,S],center,pcx,source,k,openings,
   portalId:568+k,roofUnitId:563+k,roofLabelId:560+k,entryDepth:k?.61:.54,canopyDepth:k?1.67:1.31,
   plaque:k?[2297,3522.25,2325.7,3534.82]:[1789,3522.25,1817.6,3534.82],
   curtain:k?[2298,3547,2326,3553]:null,drain:k?null:[958,959]};
}
export const DORM_PAIR=[districtAsset(0),districtAsset(1)];
export const DORM_PAIR_REPLACES=['n','s','w','e','roof'];
export function makeDormPair(world,northAsset){
 return makeDormShells(world,northAsset,DORM_PAIR,pairRoofs,'r277-dorm-pair');
}
export function makeDormShells(world,northAsset,dorms,roofs,name){
 const bins=Object.fromEntries([2,3,4].map(k=>[k,{p:[],n:[],u:[],i:[]}]));
 function put(k,points,uv,aim){
  const a=points.map(([x,y,z])=>{const [w,v]=world(x,z);return [w,y,v]});
  const n=unitVec(a[1].map((v,j)=>v-a[0][j]),a[2].map((v,j)=>v-a[0][j]));
  const dir=n[0]*aim[0]+n[1]*aim[1]+n[2]*aim[2]<0?-1:1;
  const order=dir>0?a.map((_,i)=>i):[0,...a.slice(1).map((_,i)=>a.length-i-1)];
  const g=bins[k],base=g.p.length/3;
  for(const i of order){g.p.push(...a[i]);g.n.push(n[0]*dir,n[1]*dir,n[2]*dir);g.u.push(uv[i][0]/2816,uv[i][1]/3840)}
  for(let i=1;i<a.length-1;i++)g.i.push(base,base+i,base+i+1);
 }
 for(const d of dorms){
  const {k,dx,L,center,source}=d;
  const shift=d.northOffset??0,n=N+shift,s=S+shift,ty=y=>y+shift;
  const sk=y=>.244*(3558+shift-y);
  const sampled=(a,t,b,f)=>rectify(a,ty(t),b,ty(f));
  const c=(x,y)=>pt(x+dx,ty(y));
  const metal=c(1865,3441),bright=c(1864,3447),shade=c(1850,3452),
   stone=c(1650,3536),brick=c(1649,3525),dark=c(1636,3532),sill=c(1646,3536),baseTone=c(1648,3558);
  for(const side of ['s','n','w','e']){
   const long=side==='s'||side==='n',sign=side==='e'||side==='s'?1:-1,span=long?79:17.6;
   const xyz=([u,y,d])=>long?[L+u/sz,y,(side==='s'?s:n)+d*sign/sz]:[(side==='w'?L:L+395)+d*sign/sz,y,n+u/sz];
   const va=([x,y,z])=>long?[x,y,z*sign]:[z*sign,y,x];
   const face=(mat,p,uv,n)=>put(mat,p.map(xyz),uv,va(n));
   const out=[0,0,1],up=[0,1,0],down=[0,-1,0],left=[-1,0,0],right=[1,0,0];
   const quad=(mat,a,b,lo,hi,v,uv)=>face(mat,[[a,lo,v],[b,lo,v],[b,hi,v],[a,hi,v]],uv,out);
   const jamb=(mat,u,l,h,v,w,n,p)=>face(mat,[[u,l,v],[u,l,w],[u,h,w],[u,h,v]],flat(p),n);
   const shelf=(mat,a,b,lo,hi,v,w,n,p)=>face(mat,[[a,lo,v],[b,lo,v],[b,hi,w],[a,hi,w]],flat(p),n);
   function prism(mat,a,b,l,h,v,w,front,edge,cap,tex){
    quad(mat,a,b,l,h,w,tex||flat(front));jamb(mat,a,l,h,v,w,left,edge);jamb(mat,b,l,h,v,w,right,edge);
    shelf(mat,a,b,h,h,v,w,up,cap);shelf(mat,a,b,l,l,v,w,down,edge);
   }
   const donor=(i,j)=>source.brick[((i*17+j*11+1051)%source.brick.length+source.brick.length)%source.brick.length];
   function material(a,b,l,h){
    // Keep a wall's mortar on one staggered grid through window reveals.
    const bw=1.53,bh=.69;
    for(let j=Math.floor((l-F)/bh+1e-8);F+j*bh<h-1e-7;j++){
     const z=F+j*bh,y0=Math.max(l,z),y1=Math.min(h,z+bh),off=(j%2)*bw*.5;
     for(let i=Math.floor((a-off)/bw+1e-9);off+i*bw<b-1e-7;i++){
      const x=off+i*bw,x0=Math.max(a,x),x1=Math.min(b,x+bw),[u,v]=donor(i,j);
      const uv=(s,t)=>[u+.18+(s-x)/bw*3.53,v+.16+(z+bh-t)/bh*2.48];
      quad(2,x0,x1,y0,y1,0,[uv(x0,y0),uv(x1,y0),uv(x1,y1),uv(x0,y1)]);
     }
    }
   }
   const bands=[3558.5,3548.1,3537.9,3527.7,3517.4,3507.55,3499.55].map(ty);
   function sourceZ(y,row){
    const [t,f]=source.rows[row],b=F+step*row,l=b+1.02,h=b+(row===5?2.68:2.91);
    if(y<l)return rising(bands[row],f,(y-b)/(l-b));
    if(y<=h)return rising(f,t,(y-l)/(h-l));
    return rising(t,bands[row+1],(y-h)/(b+step-h));
   }
   function wall(a,b,l,h,row){
    if(side!=='s'){material(a,b,l,h);return}
    const p0=center-8,p1=center+8,patches=d.shades?.filter(p=>row===p.row||row===p.row-1)??[];
    const xs=cuts(a,b,[...(row<4?[p0,p1]:[]),...patches.flatMap(p=>[p.a-.30,p.b+.30])]);
    const ys=cuts(l,h,[F+step*row+1.02,F+step*row+(row===5?2.68:2.91),...patches.flatMap(p=>[p.lo-1.05,p.hi+.18])]);
    for(let i=1;i<xs.length;i++)for(let j=1;j<ys.length;j++){
     const x0=xs[i-1],x1=xs[i],y0=ys[j-1],y1=ys[j];
     const u=(x0+x1)/2,v=(y0+y1)/2;
     const shadePaint=patches.some(p=>u>p.a-.30&&u<p.b+.30&&v>p.lo-1.05&&v<p.hi+.18);
     if((row<4&&u>p0&&u<p1)||(!k&&x1>span-2&&row<6)||shadePaint){material(x0,x1,y0,y1);continue}
     const uv=(u,y)=>{const z=sourceZ(y,row);return[L+u/sz+sk(z),z]};
     quad(2,x0,x1,y0,y1,0,[uv(x0,y0),uv(x1,y0),uv(x1,y1),uv(x0,y1)]);
    }
   }
   const windows=d.openings[side],doors=side==='s'?[{a:center-4.25,b:center+4.25,lo:F,hi:F+4.52,kind:'door'}]:[];
   for(let row=0;row<6;row++){
    const y=F+step*row,t=y+step,arr=[...windows,...doors].filter(o=>o.lo<t-1e-6&&o.hi>y+1e-6),xs=cuts(0,span,arr.flatMap(o=>[o.a,o.b]));
    for(let i=1;i<xs.length;i++){
     const l=xs[i-1],r=xs[i],sub=arr.filter(o=>o.a<(l+r)/2&&o.b>(l+r)/2),ys=cuts(y,t,sub.flatMap(o=>[o.lo,o.hi]));
     for(let j=1;j<ys.length;j++){const low=ys[j-1],high=ys[j];if(!sub.some(o=>o.lo<(low+high)/2&&o.hi>(low+high)/2))wall(l,r,low,high,row)}
    }
   }
   for(const o of windows){
    const {a,b,lo,hi,kind}=o,depth=side==='s'?(d.southBayDepth??(k?-.49:-.42)):kind==='stair'?-.50:kind==='bath'?-.31:-.39,f=depth+.104;
    jamb(2,a,lo,hi,0,f,right,brick);jamb(2,b,lo,hi,0,f,left,stone);shelf(2,a,b,lo,lo,0,f,up,sill);shelf(2,a,b,hi,hi,0,f,down,shade);
    const uv=o.src?((([l,t,r,h])=>{const m=(t+h)/2;const u=(x,y)=>[x+sk(y)-sk(m),y];return[u(l+.31,h-.37),u(r-.29,h-.37),u(r-.29,t+.34),u(l+.31,t+.34)]})(o.src)):
     o.glassRect?rectify(...o.glassRect):sampled(1633.4+dx,3529.15,1643.1+dx,3533.68);
    quad(3,a,b,lo,hi,depth,uv);
    quad(4,a,a+.085,lo,hi,f,flat(dark));quad(4,b-.085,b,lo,hi,f,flat(metal));
    quad(4,a+.085,b-.085,lo,lo+.092,f,flat(dark));quad(4,a+.085,b-.085,hi-.095,hi,f,flat(metal));
    if(kind==='stair'||kind==='bath'){const y=lo+(hi-lo)*.61;prism(4,a+.06,b-.06,y-.04,y+.04,depth,f+.02,metal,shade,bright)}
    else {const p=a+(b-a)*(k?.61:.48);prism(4,p-.044,p+.044,lo+.07,hi-.07,depth,f+.02,metal,shade,bright)}
    prism(2,a-.09,b+.09,lo-.12,lo-.018,-.006,kind==='stair'?.28:k?.18:.24,stone,shade,sill);
   }
   for(const o of doors){
    const {a,b,lo,hi}=o,v=-d.entryDepth;const l=center-5.56,r=center+5.56,pl=(x)=>x+(k?3:0)+dx;
    jamb(2,a,lo,hi,0,v,right,brick);jamb(2,b,lo,hi,0,v,left,stone);shelf(2,a,b,hi,hi,0,v,down,dark);shelf(2,a,b,lo+.013,lo+.013,0,v,up,baseTone);
    quad(4,a,b,lo,hi,v,d.door?rectify(...d.door):sampled(pl(1777.32),3546.25,pl(1828.65),3555.65));
    for(const x of [a+.07,center,b-.07])prism(4,x-.06,x+.06,lo+.08,hi-.04,v,v+.085,metal,dark,sill);
    for(const x of [center-.21,center+.21])prism(4,x-.044,x+.044,lo+1.22,lo+1.61,v+.083,v+.145,bright,shade,bright);
    const proj=d.canopyDepth;prism(4,l,r,hi,hi+.32,-.01,proj,shade,dark,bright);
    face(4,[[l,hi+.32,proj],[r,hi+.32,proj],[r-.40,hi+.52,.015],[l+.40,hi+.52,.015]],
        d.canopy?rectify(...d.canopy):sampled(pl(1772.3),3536.3,pl(1834.25),3544.8),up);
    for(const x of [l+.54,r-.54]){for(const s of [-.056,.056])face(4,[[x+s,hi-.71,.004],[x+s,hi,.004],[x+s,hi,proj-.05]],flat(dark,3),s<0?left:right);
     shelf(4,x-.056,x+.056,hi-.71,hi,.004,proj-.05,down,shade)}
    prism(4,center-2.77,center+2.77,hi+.58,hi+2.49,-.005,.225,metal,shade,bright,rectify(...d.plaque));
   }
   if(side==='s')for(const o of d.shades??[]){
    const {a,b,lo,hi,color,reach}=o,edge=color==='oxide'?pt(2444,3338):pt(2359,3329);
    const cover=color==='oxide'?pt(2444,3337):pt(2359,3328),e=lo+(hi-lo)*.8;
    // The rooflet is folded and tipped down. Brackets end in the actual wall.
    shelf(4,a-.38,b+.38,hi+.16,e,0,reach,up,cover);
    prism(4,a-.38,b+.38,e-.105,e,-.006,reach,edge,shade,cover);
    for(const x of [a+.23,b-.23]){
     for(const [j,aim] of [[-.055,left],[.055,right]])
      face(4,[[x+j,lo+.44,.004],[x+j,hi+.10,.004],[x+j,e-.02,reach-.025]],flat(shade,3),aim);
     shelf(4,x-.055,x+.055,lo+.44,e-.025,.004,reach-.025,down,edge);
    }
   }
   // End-wall identities: a remade 05 service stack vs staggered 06 landing lights;
   // neither treatment opens a door or inserts a post into a walkable cell.
   if(side==='e'&&!k&&!d.northOffset){
    for(const x of [14.3,15.1])prism(2,x-.22,x+.22,F+.25,eave-.15,-.011,.224,brick,stone,sill);
   }
   if(!k&&side==='s'&&!d.northOffset){
    const x=span-.46;prism(4,x-.11,x+.11,F+.24,eave+.02,.006,.219,metal,shade,bright);
    for(const y of [F+1.6,F+4.1,F+7.2,F+12.3,F+18.38])prism(4,x-.175,x+.175,y,y+.115,-.005,.283,bright,shade,stone);
   }
   if(side==='n'){
    for(const i of d.rainStacks??(k?[4.34,73.32]:[20.96,62.17])){
     prism(4,i-.077,i+.077,F+.42,eave-.21,.004,.12,metal,shade,stone);
     for(let y=F+.95;y<eave;y+=3.4)prism(4,i-.13,i+.13,y,y+.09,-.001,.15,shade,shade,bright);
    }
   }
   prism(2,.013,span-.013,F+.018,F+.37,-.007,.045,baseTone,shade,stone);
   prism(4,.012,span-.012,eave-.17,eave-.015,-.004,.10,metal,shade,bright);
   if(!long){
    // Use the source bond at wall scale and clip it to the gable, including the apex.
    const peak=span/2,dy=ridge-eave,bh=dy/4,half=y=>peak*(y-eave)/dy;
    for(let j=0;j<4;j++){
     const y=eave+bh*j,t=y+bh,off=half(y),end=half(t);
     for(const [leftHalf,min,max] of [[true,off,peak],[false,peak,span-off]]){
      const boundary=leftHalf?end:span-end;
      const xcuts=cuts(min,max,[boundary,...Array.from({length:14},(_,i)=>span*i/13)]);
      for(let i=1;i<xcuts.length;i++){
       const x=xcuts[i-1],xx=xcuts[i];const topAt=u=>Math.min(t,eave+dy*(1-Math.abs(u-peak)/peak));
       const vv=[[x,y],[xx,y],[xx,topAt(xx)],[x,topAt(x)]].filter(([u,v],n,a)=>!(n===2&&v-y<1e-7||n===3&&v-y<1e-7));
       if(vv.length<3)continue;const [px,py]=donor(i,j);face(2,vv.map(([u,v])=>[u,v,0]),vv.map(([u,v])=>[px+.15+(u-x)/(xx-x)*3.62,py+.16+(t-v)/bh*2.5]),out);
      }
     }
    }
   }
  }
  roofs(d,put);
 }
 return [2,3,4].map(k=>{const g=bins[k];return{name:name+'-'+k,pos:Float32Array.from(g.p),normal:Float32Array.from(g.n),uv:Float32Array.from(g.u),idx:Uint32Array.from(g.i),color:[1,1,1],tiledAsset:northAsset,tiledView:'angled',tiledTextureMode:2,tiledCastShadow:true,tiledMaterial:k}});
}
