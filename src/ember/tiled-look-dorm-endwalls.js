// No end elevation is painted in the R277 north-up reference. These two
// original elevations fit #364's exact eaves/footprint and continue the
// R222 south wall vocabulary; their stair lights and vents have no game state.
// Inputs to every coloured surface are texels on this dorm's native south
// elevation, never a second image/alpha overlay. All inset holes close.
const N=3385,S=3477,SPAN=(S-N)*.2,L=1221.25,R=1541.25,BASE=3,EAVE=23.4,RIDGE=25.4;
const sz=[2816,3840], middle=SPAN/2;
export const DORM_END_REPLACES=Object.freeze(['e','w']);
const entry=(u,v,b,t,kind)=>({u,v,b,t,kind});
const east=Array.from({length:6},(_,i)=>entry(7.28,9.83,4.10+i*3.4,5.99+i*3.4,'stair'));
const west=Array.from({length:5},(_,i)=>entry(10.18,11.73,6.18+i*3.4,8.15+i*3.4,'stair'));
east.push(entry(3.20,4.33,5.17,5.93,'vent'),entry(3.20,4.33,12.0,12.76,'vent'));
west.push(entry(4.61,6.19,4.18,5.14,'vent'),entry(4.61,6.19,12.65,13.61,'vent'),entry(4.61,6.19,19.45,20.41,'vent'));
export const DORM_ENDWALL_ART=Object.freeze({
 footprintPx:[L,N,R,S],tmxObject:364,eaveWorld:EAVE,ridgeWorld:RIDGE,
 sideSource:'authored end elevations; palette and course heights registered to R277 Dorm 08 south',
 eastern:east,western:west,glassSetback:.37,ventBack:.30,sillProjection:.23,
});
const solid=(x,y)=>Array.from({length:4},()=>[x+.5,y+.5]);
const rect=(a,b,c,d)=>[[a,d],[c,d],[c,b],[a,b]];
const stone=solid(1264,3448),shade=solid(1264,3436),rim=solid(1342,3417),dull=solid(1283,3430),deep=solid(1255,3451);
const sash=solid(1342,3430),edge=solid(1264,3430),slope=solid(1337,3417),soot=solid(1260,3440),cool=solid(1313,3424);
const binIds={masonry:2,glass:3,metal:4};
// Each run is a low-contrast 08 brick course clear of the painted windows.
// Sample these at close to native scale and stagger the joints. The warmer
// service-side repoint is a family of adjacent local donors, not an emblem.
const brickRuns=[[1345,3439],[1280,3446],[1451,3437],[1486,3470],[1233,3446],[1388,3438]];
const mossRuns=[[1242,3421],[1413,3421],[1385,3446]];
const hash=(a,b,c)=>{let n=Math.imul(a+1,54521)^Math.imul(b+7,98179)^c;return (n^(n>>>9))>>>0;};
export function makeDormEndwalls(worldFromPixel,northAsset){
 const bins=Object.fromEntries(Object.keys(binIds).map(k=>[k,{p:[],n:[],uv:[],ix:[]}]));
 for(const [face,px,sgn,holes,seed] of [['e',R,1,east,3601],['w',L,-1,west,8089]]){
  const V=(u,y,depth)=>{const [x,z]=worldFromPixel(px+sgn*depth/.2,N+u/.2);return [x,y,z]};
  // Coordinates in each elevation: u points toward the south court, d out.
  const F=[sgn,0,0],U=[0,0,1],D=[0,0,-1],UP=[0,1,0],DOWN=[0,-1,0];
  function poly(key,verts,normal,tc){
   const batch=bins[key],p=verts.map(a=>V(...a)),x=p[1].map((v,i)=>v-p[0][i]),y=p[2].map((v,i)=>v-p[0][i]);
   let n=[x[1]*y[2]-x[2]*y[1],x[2]*y[0]-x[0]*y[2],x[0]*y[1]-x[1]*y[0]];
   const dir=n.reduce((s,v,i)=>s+v*normal[i],0)>0?1:-1,l=Math.hypot(...n);n=n.map(v=>v*dir/l);
   const start=batch.p.length/3,order=verts.map((_,i)=>i);if(dir<0)order.splice(1,order.length-1,...order.slice(1).reverse());
   for(const i of order){batch.p.push(...p[i]);batch.n.push(...n);batch.uv.push(tc[i][0]/sz[0],tc[i][1]/sz[1]);}
   for(let i=1;i<verts.length-1;i++)batch.ix.push(start,start+i,start+i+1);
  }
  const front=(key,a,c,b,t,dep,sample)=>poly(key,[[a,b,dep],[c,b,dep],[c,t,dep],[a,t,dep]],F,sample);
  const jamb=(key,u,b,t,d0,d1,n,col)=>poly(key,[[u,b,d0],[u,b,d1],[u,t,d1],[u,t,d0]],n,col);
  const shelf=(key,a,c,y1,y2,d1,d2,n,col)=>poly(key,[[a,y1,d1],[c,y1,d1],[c,y2,d2],[a,y2,d2]],n,col);
  function rail(key,a,c,b,t,depth,d0,frontCol,topCol,sideCol){
   front(key,a,c,b,t,depth,frontCol);
   shelf(key,a,c,t,t,d0,depth,UP,topCol);shelf(key,a,c,b,b,d0,depth,DOWN,sideCol);
   jamb(key,a,b,t,d0,depth,D,sideCol);jamb(key,c,b,t,d0,depth,U,sideCol);
  }
  // Original silhouette. Fill mortar courses around the cutouts; no opaque
  // sheet behind the glass, and no large window atlas remains in the gable.
  const ny=56,h=(EAVE-BASE)/ny,w=2.17;
  for(let r=0;r<ny;r++){
   const y=BASE+r*h,top=BASE+(r+1)*h,off=(r%2)*w*.48;
   for(let col=-1;col*w+off<SPAN;col++){
    const start=col*w+off,ex=start+w,a=Math.max(0,start),c=Math.min(SPAN,ex);
    if(c<=a)continue;
    const overlaps=holes.filter(o=>o.u<c&&o.v>a&&o.b<top&&o.t>y);
    const xs=[a,...new Set(overlaps.flatMap(o=>[o.u,o.v]).filter(v=>v>a&&v<c)),c].sort((a,b)=>a-b);
    const ys=[y,...new Set(overlaps.flatMap(o=>[o.b,o.t]).filter(v=>v>y&&v<top)),top].sort((a,b)=>a-b);
    const n=hash(col+2,r,seed),westRepair=face==='w'&&((r>=16&&r<=19&&col>=0&&col<=2)||(r>=20&&r<23&&col===1));
    const palette=westRepair?mossRuns:brickRuns, [bx,by]=palette[n%palette.length];
    // Stagger separate native pier swatches. Never wrap across a window or
    // concrete lintel; that creates bright horizontal siding on a brick wall.
    const ox=.24+((n>>>4)%4)*.12,oy=.23+((n>>>7)%6)*.20;
    const ty=(py)=>by+oy+1.55*(top-py)/h;
    const tx=(u)=>bx+ox+4.65*(u-start)/w;
    for(let xi=1;xi<xs.length;xi++)for(let yi=1;yi<ys.length;yi++){
     const a0=xs[xi-1],a1=xs[xi],b0=ys[yi-1],b1=ys[yi],xm=(a0+a1)/2,ym=(b0+b1)/2;
     if(overlaps.some(o=>xm>o.u&&xm<o.v&&ym>o.b&&ym<o.t))continue;
     front('masonry',a0,a1,b0,b1,0,[[tx(a0),ty(b0)],[tx(a1),ty(b0)],[tx(a1),ty(b1)],[tx(a0),ty(b1)]]);
    }
   }
  }
  // Split the tympanum into eight sections per slope, following the native
  // roof ridge exactly. Narrow dark fascia sits BELOW its rake, not on it.
  const line=u=>EAVE+2*(1-Math.abs(u-middle)/middle);
  for(let i=0;i<16;i++){
   const a=SPAN*i/16,c=SPAN*(i+1)/16,b0=line(a),b1=line(c);
   const donor=brickRuns[(i*5+seed)%brickRuns.length], tex=rect(donor[0]+.3,donor[1]+.1,donor[0]+5.35,donor[1]+3.1);
   if(i===0)poly('masonry',[[a,EAVE,0],[c,EAVE,0],[c,b1,0]],F,tex);
   else if(i===15)poly('masonry',[[a,EAVE,0],[c,EAVE,0],[a,b0,0]],F,tex);
   else poly('masonry',[[a,EAVE,0],[c,EAVE,0],[c,b1,0],[a,b0,0]],F,tex);
  }
  for(const [a,c] of [[0,middle],[middle,SPAN]]){
   const a0=line(a),a1=line(c);
   poly('metal',[[a,a0-.17,.025],[c,a1-.17,.025],[c,a1,.025],[a,a0,.025]],F,dull);
   poly('metal',[[a,a0,0],[c,a1,0],[c,a1,.025],[a,a0,.025]],UP,edge);
   poly('metal',[[a,a0-.17,0],[c,a1-.17,0],[c,a1-.17,.025],[a,a0-.17,.025]],DOWN,soot);
  }
  // Broken-grey stone plinth in four long courses. Its foot is flush with
  // the old face; the east southmost 4.4 m touch a WALK cell, so do not put
  // pipe shoes, buttresses or low protrusions on that portion.
  for(let j=0;j<4;j++){
   const y=BASE+j*.18,y1=y+.18,step=1.67,off=(j%2)*step*.47;
   for(let k=-1;k*step+off<SPAN;k++){
    const a=Math.max(0,k*step+off),c=Math.min(SPAN,k*step+off+step);if(c<=a)continue;
    const d=.008+(hash(k+2,j,seed)%3)*.003;
    front('masonry',a,c,y,y1,d,rect(1311+(k+12)%7,3453.80,1315+(k+12)%7,3454.9));
   }
  }
  // Slight windward lintels, no projecting slab across the whole building.
  for(const o of holes){
   const {u:a,v:c,b,t,kind}=o,sc=kind==='stair',recess=sc?-.29:-.23,g=sc?-.37:-.30,head=sc?.095:.07,margin=sc?.12:.075;
   jamb('masonry',a,b,t,0,recess,U,stone);jamb('masonry',c,b,t,0,recess,D,shade);
   shelf('masonry',a,c,t,t,0,recess,DOWN,soot);shelf('masonry',a,c,b,b,0,recess,UP,dull);
   const l=a+margin,r=c-margin,bb=b+.10,tt=t-.10;
   front('metal',a,l,b,t,recess,sash);front('metal',r,c,b,t,recess,sash);
   front('metal',l,r,b,bb,recess,sash);front('metal',l,r,tt,t,recess,sash);
   jamb('metal',l,bb,tt,recess,g,U,deep);jamb('metal',r,bb,tt,recess,g,D,deep);
   shelf('metal',l,r,bb,bb,recess,g,UP,sash);shelf('metal',l,r,tt,tt,recess,g,DOWN,deep);
   if(sc){
    // Two fixed translucent-looking opaque windows. Sample different smoked
    // panes, never the three amber windows that belong to the actual S face.
    const cx=(l+r)/2,sy=face==='e'?3427.2:3446.3,sx=face==='e'?1250.2:1245.2;
    front('glass',l,cx,bb,tt,g,rect(sx,sy,sx+5.65,sy+3.58));
    front('glass',cx,r,bb,tt,g,rect(sx+5.3,sy,sx+9.7,sy+3.58));
    rail('metal',cx-.047,cx+.047,bb,tt,recess+.007,g,sash,edge,deep);
    const ybar=bb+(tt-bb)*.69;
    rail('metal',l,r,ybar-.033,ybar+.032,recess+.012,g,sash,edge,deep);
   }else{
    front('metal',l,r,bb,tt,g,deep);
    for(let i=0;i<4;i++){const yy=bb+(i+.48)*(tt-bb)/4;
     shelf('metal',l,r,yy+.045,yy-.009,recess-.024,recess+.009,UP,dull);
     front('metal',l,r,yy-.044,yy-.009,recess+.009,sash);}
   }
   // A shallow projecting pitched sill with separate front, sides and soffit.
   const al=a-.085,ar=c+.085,dep=sc?.23:.112;
   shelf('masonry',al,ar,b+.011,b-.025,.012,dep,UP,rim);
   front('masonry',al,ar,b-.113,b-.025,dep,dull);
   shelf('masonry',al,ar,b-.113,b-.113,.012,dep,DOWN,shade);
   for(const [x,n] of [[al,D],[ar,U]])poly('masonry',[[x,b-.113,.012],[x,b+.011,.012],[x,b-.025,dep],[x,b-.113,dep]],n,dull);
   rail('masonry',a-.105,c+.105,t,t+.15,head,.008,cool,dull,shade);
  }
  // A folded-zinc rainwater pipe stands clear of the masonry; the elbow
  // returns into the plinth. Here it is attached beside the north eave, away
  // from the south threshold. Pipe and straps are actual polygonal surfaces.
  const pu=face==='e'?1.48:16.22,rad=.093,depth=.167,levels=[[BASE+.27,.043],[BASE+.55,depth],[EAVE-.66,depth],[EAVE-.46,.10],[EAVE-.10,.094]];
  for(let lv=1;lv<levels.length;lv++)for(let i=0;i<8;i++){
   const [y0,d0]=levels[lv-1],[y1,d1]=levels[lv],t0=i*Math.PI/4,t1=(i+1)*Math.PI/4,tm=(t0+t1)/2;
   const pt=(a,y,d)=>[pu+Math.sin(a)*rad,y,d+Math.cos(a)*rad];
   poly('metal',[pt(t0,y0,d0),pt(t1,y0,d0),pt(t1,y1,d1),pt(t0,y1,d1)],[sgn*Math.cos(tm),0,Math.sin(tm)],i%3===0?dull:sash);
  }
  for(const h of [4.2,7.7,11.3,14.7,18.3,21.6])rail('metal',pu-.162,pu+.162,h,h+.08,depth+.097,0,edge,dull,shade);
 }
 return Object.entries(bins).map(([k,b])=>({name:'r277-dorm08-end-'+k,pos:new Float32Array(b.p),normal:new Float32Array(b.n),uv:new Float32Array(b.uv),idx:new Uint32Array(b.ix),color:[1,1,1],tiledView:'angled',tiledAsset:northAsset,tiledMaterial:binIds[k],tiledTextureMode:2,tiledCastShadow:true}));
}
