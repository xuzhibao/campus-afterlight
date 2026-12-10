// Dorm 09 (#365): fold the R222 drawing onto its own gable. Coordinates in
// this module are texel edges on the native 2816 x 3840 Tiled colour sheet.
// Heights are metres; the painted number never becomes a second face.
const W=2816,H=3840,L=1221.25,R=1541.25,N=3629,S=3721;
const yN=3564.65,yR=3606.50,yS=3659.14, eave=23.4,ridge=25.4;
const lerp=(a,b,t)=>a+(b-a)*t;
const lo=y=>lerp(1236.45,1233.45,(y-yN)/(yS-yN));
const hi=y=>lerp(1557.25,1557.18,(y-yN)/(yS-yN));
const rmap=(x,y)=>lerp(L,R,(x-lo(y))/(hi(y)-lo(y)));
const pitch=(y,a,b,c)=>y<=yR?lerp(a,b,(y-yN)/(yR-yN)):lerp(b,c,(y-yR)/(yS-yR));
const zmap=y=>pitch(y,N,(N+S)/2,S);
const elev=y=>pitch(y,eave,ridge,eave);
// Footprint in the R222 plate mask: the NE sheet stops short of an older
// flashing at the ridge. Each island has a separate folded lap thickness.
const patches=[
 {id:'north-west',offset:.155,rects:[[1320,3573,1385,3597]]},
 {id:'north-east',offset:.142,rects:[[1460,3590,1539,3606.50],[1506,3606.50,1539,3617]]},
 {id:'south-west',offset:.128,rects:[[1291,3634,1372,3653]]},
 {id:'south-east',offset:.112,rects:[[1428,3640,1502,3652]]},
];
// Re-sample only stamped oblique equipment (including its old directional
// shadow). The donor on both sides of x1437 is native 09 roofing from the
// same y, phase-aligned to the standing seams. Waterproof toes remain in situ.
const erase=[
 [1393.5,3597.5,1437,3628.6,-56],
 [1437,3597.5,1451.5,3628.6,-88],
 [1292,3608,1324.7,3623.6,43],
 [1471,3606.8,1502.9,3626,-117],
];
const hplan=[[1395.8,3612.9],[1439.8,3612.9],[1442,3614.3],[1442,3622.2],
 [1440.4,3623.5],[1395.5,3623.5],[1394.4,3622.4],[1394.4,3614.0]];
const huv=[[1401.8,3598.55],[1440.45,3598.55],[1444.95,3601.8],[1445.65,3603.6],
 [1441.0,3607.35],[1395.75,3607.35],[1395.65,3605.36],[1398.7,3601.5]];
export const DORM09_ROOF=Object.freeze({
 buildingId:'dorm-09',sourceBuilding:365,footprintPx:[L,N,R,S],
 sourceRoof:{layer:512,object:1235,alpha:[1231,3564,1558,3660]},
 sourceNumber:{layer:178,object:899,alpha:[1256,3572,1308,3600]},
 sourceHardware:[{layer:275,object:998,alpha:[1388,3614,1451,3638]},
                 {layer:276,object:999,alpha:[1394,3598,1451,3628]}],
 eaveWorld:eave,ridgeWorld:ridge,sourceRakeRows:[yN,yR,yS],patches,
 originalStampCuts:erase,closedHatchFoot:hplan,closedHatchLidUV:huv,
});
const inside=(x,y,[a,b,c,d])=>x>=a&&x<c&&y>=b&&y<d;
const offset=(x,y)=>patches.find(s=>s.rects.some(r=>inside(x,y,r)))?.offset??0;
const xyz=(x,y,h=0)=>[x,y,elev(y)+h];
const U=[0,1,0],north=[0,0,-1],south=[0,0,1],west=[-1,0,0],east=[1,0,0];
const sorted=a=>[...new Set(a)].sort((a,b)=>a-b);
const native=p=>p.map(a=>a.slice(0,2));
const pigment=(x,y)=>[x+.5,y+.5];
const paint=(xy,n)=>Array.from({length:n},()=>xy);
const rect=(a,b,c,d)=>[[a,b],[c,b],[c,d],[a,d]];
const wallTex=(a,t,b,d)=>[[a,d],[b,d],[b,t],[a,t]];
const lapTop=pigment(1329,3583),lapDark=pigment(1330,3586),metalEdge=pigment(1426,3618);
const tar=pigment(1390,3619),bootEdge=pigment(1391,3625),greenEdge=pigment(1442,3608);
const wraps=Object.values(patches).flatMap(s=>s.rects);
export function makeDorm09Roof(worldFromPixel,northAsset){
 const bin={metal:{p:[],n:[],t:[],i:[]},membrane:{p:[],n:[],t:[],i:[]}};
 // Work in authored space, including the skew of the west rake. Both planes
 // meet the same real east/west gable walls, including at their ridge.
 function face(k,pts,aim,tex=native(pts)){
  const g=bin[k],q=pts.map(([x,y,h])=>{const [a,b]=worldFromPixel(rmap(x,y),zmap(y));return [a,h,b]});
  const p=q[1].map((v,i)=>v-q[0][i]),r=q[2].map((v,i)=>v-q[0][i]);
  const cr=[p[1]*r[2]-p[2]*r[1],p[2]*r[0]-p[0]*r[2],p[0]*r[1]-p[1]*r[0]];
  const direction=cr[0]*aim[0]+cr[1]*aim[1]+cr[2]*aim[2]<0?-1:1;
  const factor=direction/Math.hypot(...cr),order=q.map((_,i)=>i);
  if(direction<0)order.splice(1,order.length-1,...order.slice(1).reverse());
  const start=g.p.length/3;
  for(const i of order){g.p.push(...q[i]);g.n.push(cr[0]*factor,cr[1]*factor,cr[2]*factor);g.t.push(tex[i][0]/W,tex[i][1]/H)}
  for(let i=1;i<q.length-1;i++)g.i.push(start,start+i,start+i+1);
 }
 function rim(k,p,q,bottom,cap,aim,color){
  face(k,[[...p,bottom(...p)],[...q,bottom(...q)],[...q,cap(...q)],[...p,cap(...p)]],aim,paint(color,4));
 }
 const deckH=(x,y)=>elev(y);
 // A contiguous, single-valued folded shell. Raised repair tops replace the
 // deck at those addresses; there is no full-size quad underneath a plate.
 const spans=[...wraps,...erase];
 const xs=sorted(spans.flatMap(r=>[r[0],r[2]]));
 const ys=sorted([yN,yR,yS,...spans.flatMap(r=>[r[1],r[3]])]);
 for(let j=1;j<ys.length;j++){
  const y=ys[j-1],v=ys[j],my=(y+v)/2;
  for(let i=0;i<=xs.length;i++){
   const a=t=>i===0?lo(t):xs[i-1],b=t=>i===xs.length?hi(t):xs[i],mx=(a(my)+b(my))/2;
   const h=offset(mx,my),st=erase.find(r=>inside(mx,my,r)),dx=st?st[4]:0;
   const p=[xyz(a(y),y,h),xyz(b(y),y,h),xyz(b(v),v,h),xyz(a(v),v,h)];
   face('metal',p,U,p.map(([x,t])=>[x+dx,t]));
   if(!h)continue;
   for(const [ax,av,bx,bv,n,nx,ny] of [
    [a(y),y,a(v),v,west,a(my)-.01,my],[b(y),y,b(v),v,east,b(my)+.01,my],
    [a(y),y,b(y),y,north,mx,y-.01],[a(v),v,b(v),v,south,mx,v+.01]
   ]){
    const adj=offset(nx,ny);if(adj>=h)continue;
    rim('metal',[ax,av],[bx,bv],(x,t)=>elev(t)+adj,(x,t)=>elev(t)+h,n,
     n===south||n===east?lapDark:lapTop);
   }
  }
 }
 // A few genuine pressed ribs catch the low sun. Keep the broad 4-island
 // read at tactics zoom: no bands across the numbers, membrane or bare roof.
 for(const [x,y,v,h] of [[1336,3573.5,3596.6,.155],[1360,3573.5,3596.6,.155],
  [1476,3590.4,3606.0,.142],[1518,3590.4,3606.5,.142],[1518,3606.5,3616.6,.142],
  [1307,3634.3,3652.7,.128],[1341,3634.3,3652.7,.128],[1450,3640.3,3651.7,.112],
  [1484,3640.3,3651.7,.112]]){
  const w=.54,c=h+.064;
  face('metal',[xyz(x-w,y,h),xyz(x,y,c),xyz(x,v,c),xyz(x-w,v,h)],U);
  face('metal',[xyz(x,y,c),xyz(x+w,y,h),xyz(x+w,v,h),xyz(x,v,c)],U);
 }
 // Folded ridge is registered to R222's straight native seam (row 3606).
 // Its coat breaks over the eastern patch; no repeated roof texture on the back.
 const edgeX=[y=>lo(y),()=>1460,()=>1506,()=>1539,y=>hi(y)];
 for(let i=1;i<edgeX.length;i++){
  const a=edgeX[i-1],b=edgeX[i],cx=(a(yR)+b(yR))/2;
  const h1=offset(cx,yR-.82),h2=offset(cx,yR+.82),hiH=Math.max(h1,h2)+.102;
  for(const [y,v,h,t] of [[yR-.82,yR,h1,hiH],[yR,yR+.82,hiH,h2]]){
   const p=[xyz(a(y),y,h),xyz(b(y),y,h),xyz(b(v),v,t),xyz(a(v),v,t)];
   // Where the old central hatch shadow crosses the ridge, continue matching native iron.
   // Subdivide its UV address rather than sweeping its painted lid onto the folded crest.
   const cuts=sorted([a(yR),b(yR),...erase.flatMap(r=>[r[0],r[2]]).filter(x=>x>a(yR)&&x<b(yR))]);
   for(let j=1;j<cuts.length;j++){
    const left=s=>j===1?a(s):cuts[j-1],right=s=>j===cuts.length-1?b(s):cuts[j];
    const xx=(left(yR)+right(yR))/2,st=erase.find(r=>inside(xx,(y+v)/2,r));
    const q=[xyz(left(y),y,h),xyz(right(y),y,h),xyz(right(v),v,t),xyz(left(v),v,t)];
    face('metal',q,U,q.map(([x,z])=>[x+(st?.[4]??0),z]));
   }
  }
 }
 // Four closed roof verges: the sheet turns outside the masonry, returns
 // underneath and ends there. North and south get a different wear sample.
 for(const [y,v,n,flip] of [[yN,yN-.75,north,-1],[yS,yS+.75,south,1]]){
  const a=lo(y),b=hi(y),up=eave+.025,bottom=eave-.134;
  const inner=[[a,y,up],[b,y,up]],outer=[[a,v,up-.022],[b,v,up-.022]];
  const edgeUv=y===yN?3565.5:3658.5;
  face('metal',[inner[0],inner[1],outer[1],outer[0]],U,rect(a,edgeUv,b,edgeUv+.55));
  face('metal',[outer[0],outer[1],[b,v,bottom],[a,v,bottom]],n,wallTex(a,edgeUv,b,edgeUv+.7));
  face('metal',[[a,v,bottom],[b,v,bottom],[b,y,bottom],[a,y,bottom]],[0,-1,0],paint(lapDark,4));
  for(const [x,dir] of [[a,west],[b,east]])
   face('metal',[[x,y,up],[x,v,up-.022],[x,v,bottom],[x,y,bottom]],dir,paint(lapDark,4));
 }
 for(const [edge,n] of [[lo,west],[hi,east]])for(const [a,b] of [[yN,yR],[yR,yS]])
  rim('metal',[edge(a),a],[edge(b),b],(x,y)=>elev(y)-.097,deckH,n,paintRake(n));
 function paintRake(n){return n===west?pigment(1237,3581):pigment(1556,3640)}
 // Thin waterproof shoes and the dark toes below this particular hatch
 // use the R136 membrane material, not its painted equipment shadow.
 function prism(k,outline,base,top,uv,side){
  face(k,outline.map(([x,y])=>[x,y,top(x,y)]),U,uv);
  outline.forEach((p,i)=>{
   const q=outline[(i+1)%outline.length],aim=[q[1]-p[1],0,p[0]-q[0]];
   rim(k,p,q,base,top,aim,typeof side==='function'?side(i):side);
  });
 }
 const boot=rect(1391.3,3611.75,1445.4,3625.65);
 prism('membrane',boot,deckH,(x,y)=>elev(y)+.075,rect(1391.25,3615.2,1393.45,3623.7),bootEdge);
 for(const [x,m,tip] of [[1399.4,1403.8,3635.6],[1427.35,1431.4,3636.6]]){
  const toe=[[x,3624.8],[m,3624.8],[m-.35,tip-1],[x+1.1,tip]];
  // The peeled, dark repair runs below the original shell and has no embossed icon.
  prism('membrane',toe,deckH,(x,y)=>elev(y)+.032,rect(x,3629.12,m,tip),tar);
 }
 // The green shut lid is a low octagonal plinth on the SOUTH slope. The
 // source top (3598..3607), frontage (3608..3621) and warm edge are sampled
 // separately. The 2D drop shadow is never sampled on a world-facing face.
 const lidAt=(x,y)=>elev(3618.2)+.905+(3618.2-y)*.008;
 const cp=[1418.15,3618.2],scale=(v,c,s)=>lerp(c,v,s);
 const body=hplan.map(([x,y])=>[scale(x,cp[0],.983),scale(y,cp[1],.96)]);
 const footH=(x,y)=>elev(y)+.071,shoulder=(x,y)=>lidAt(x,y)-.132;
 body.forEach((p,i)=>{
  const q=body[(i+1)%body.length],aim=[q[1]-p[1],0,p[0]-q[0]];
  if(i===4){ // south/front: the native wear, four fixings and dead latch
   face('metal',[[...p,footH(...p)],[...q,footH(...q)],[...q,shoulder(...q)],[...p,shoulder(...p)]],aim,
    wallTex(1440.7,3608.30,1395.85,3620.25));
  }else{
   // Zinc on the two rakes and the low reverse side. No mirrored front latch.
   const uv=i===0?wallTex(1398.6,3609.2,1408.4,3617.9):paint(greenEdge,4);
   face('metal',[[...p,footH(...p)],[...q,footH(...q)],[...q,shoulder(...q)],[...p,shoulder(...p)]],aim,uv);
  }
  face('metal',[[...p,shoulder(...p)],[...q,shoulder(...q)],[...hplan[(i+1)%hplan.length],lidAt(...hplan[(i+1)%hplan.length])-.075],
   [...hplan[i],lidAt(...hplan[i])-.075]],aim,paint(pigment(1396,3619),4));
 });
 prism('metal',hplan,(x,y)=>lidAt(x,y)-.075,lidAt,huv,pigment(1408,3607));
 // Two sealed roof folds flanking the case. Their native bright edge is
 // folded through 90 degrees; no second small black oblique stamp is visible.
 for(const [x,b,r,d,donorX] of [[1296,3611.95,1321.1,3616.4,1297],[1475.1,3612,1498.9,3616.5,1476]]){
  const outline=rect(x,b,r,d);
  prism('metal',outline,deckH,(x,y)=>elev(y)+.176,rect(donorX,3612.15,donorX+(r-x)-1,3613.5),pigment(donorX,3615));
 }
 return Object.entries(bin).map(([k,g])=>({name:'r277-dorm09-roof-'+k,pos:new Float32Array(g.p),normal:new Float32Array(g.n),
  uv:new Float32Array(g.t),idx:new Uint32Array(g.i),color:[1,1,1],tiledAsset:northAsset,tiledView:'angled',
  tiledTextureMode:2,tiledCastShadow:true,tiledMaterial:k==='metal'?4:2}));
}
