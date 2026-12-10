// Dorm 08 / building #364. The angled camera maps the actual zinc drawing
// to the two 64 m x 9.2 m pitches. x,y below are authored image coordinates;
// height is metric. Number and patina stay paint; hardware stands in relief.
const W=2816,H=3840,L=1221.25,R=1541.25,N=3385,S=3477;
const yN=3320.65,yR=3362.20,yS=3414.15,EAVE=23.4,RIDGE=25.4;
const lerp=(a,b,t)=>a+(b-a)*t, mixY=(y,a,b)=>lerp(a,b,(y-yN)/(yS-yN));
const lo=y=>mixY(y,1236.35,1232.15),hi=y=>mixY(y,1557.15,1556.95);
const zAt=y=>y<=yR?lerp(N,(N+S)/2,(y-yN)/(yR-yN)):lerp((N+S)/2,S,(y-yR)/(yS-yR));
const floorAt=y=>y<=yR?lerp(EAVE,RIDGE,(y-yN)/(yR-yN)):lerp(RIDGE,EAVE,(y-yR)/(yS-yR));
const widthAt=(x,y)=>lerp(L,R,(x-lo(y))/(hi(y)-lo(y)));
const bandFront=3407.92;
const bandEdge=[[1244.00,3391.05],[1332.05,3391.05],[1345.25,3382.18],
 [1375.60,3382.18],[1385.8,3386.1],[1413.70,3386.1],[1426.30,3391.05],
 [1444.9,3391.05],[1446.15,3404.36],[1474.55,3404.36]];
// Actual equipment stamps include their own oblique, painted shadows. On
// the sloping floor replace each entire stamp with registered neighbouring
// zinc of the same roof/pitch. The right-hand joint stays on its old apron.
// [left,top,right,bottom,donor-left,donor-right] in original map pixels.
const stamps=[
 [1290.90,3362.85,1325.10,3379.15,1250.90,1285.10],
 [1375.25,3357.10,1418.82,3389.12,1327.25,1370.82],
 [1474.15,3362.40,1508.15,3378.00,1456.15,1472.75],
];
export const DORM08_ROOF=Object.freeze({
 buildingId:'dorm-08',sourceBuilding:364,footprintPx:[L,N,R,S],
 sourceRoof:{layer:511,object:1234,alpha:[1231,3320,1558,3415]},
 sourceNumber:{layer:177,object:898,alpha:[1256,3328,1308,3356]},
 sourceHardware:[{layer:317,object:1040,alpha:[1387,3376,1396,3381]},
                 {layer:318,object:1041,alpha:[1387,3368,1409,3379]}],
 eaveWorld:EAVE,ridgeWorld:RIDGE,sourceRakeRows:[yN,yR,yS],
 bandEdge,bandFront,originalStampCuts:stamps,
});
const rect=(a,b,c,d)=>[[a,b],[c,b],[c,d],[a,d]];
const fill=(x,y)=>Array.from({length:4},()=>[x+.5,y+.5]);
const top=[0,1,0],north=[0,0,-1],south=[0,0,1],west=[-1,0,0],east=[1,0,0];
const xs=(a)=>[...new Set(a)].sort((x,y)=>x-y);
// Select UVs as a whole sub-face. At a stamp boundary its two neighbouring
// polygons have equal positions, different addresses in the same texture.
function floorUV(x,y,cut){
 return cut?[lerp(cut[4],cut[5],(x-cut[0])/(cut[2]-cut[0])),y]:[x,y];
}
export function makeDorm08Roof(worldFromPixel,northAsset){
 const out={p:[],n:[],uv:[],i:[]};
 function f(points,aim,uv){
  const q=points.map(([x,y,h])=>{const [X,Z]=worldFromPixel(widthAt(x,y),zAt(y));return [X,h,Z];});
  const b=q[1].map((v,i)=>v-q[0][i]),c=q[2].map((v,i)=>v-q[0][i]);
  const n=[b[1]*c[2]-b[2]*c[1],b[2]*c[0]-b[0]*c[2],b[0]*c[1]-b[1]*c[0]];
  const s=n.reduce((v,n,i)=>v+n*aim[i],0)<0?-1:1,k=s/Math.hypot(...n);
  const order=q.map((_,i)=>i),start=out.p.length/3;
  if(s<0)order.splice(1,order.length-1,...order.slice(1).reverse());
  for(const j of order){out.p.push(...q[j]);out.n.push(n[0]*k,n[1]*k,n[2]*k);out.uv.push(uv[j][0]/W,uv[j][1]/H);}
  for(let j=1;j<q.length-1;j++)out.i.push(start,start+j,start+j+1);
 }
 const roof=(x,y,h=0)=>[x,y,floorAt(y)+h];
 const native=points=>points.map(([x,y])=>[x,y]);
 // Authoring used a slight shear in the north-facing drawing. Fit both
 // original rakes to the rectangular building, not the image's alpha AABB.
 const cutsX=xs(stamps.flatMap(s=>[s[0],s[2]])),cutsY=xs([yN,yR,yS,...stamps.flatMap(s=>[s[1],s[3]])]);
 for(let j=1;j<cutsY.length;j++){
  const y=cutsY[j-1],v=cutsY[j],mid=(y+v)/2;
  for(let i=0;i<=cutsX.length;i++){
   const a=t=>i===0?lo(t):cutsX[i-1],b=t=>i===cutsX.length?hi(t):cutsX[i];
   const cx=(a(mid)+b(mid))/2,cut=stamps.find(s=>cx>s[0]&&cx<s[2]&&mid>s[1]&&mid<s[3]);
   const p=[roof(a(y),y),roof(b(y),y),roof(b(v),v),roof(a(v),v)];
   f(p,top,p.map(([x,y])=>floorUV(x,y,cut)));
  }
 }
 // Real stepped doubler: its broad west run rises towards the old plant
 // housing, ducks around the eastern repair, and dies back before that apron.
 // Front and rake edges close into the original slope: no air under the sheet.
 const fold=.111,seamColor=fill(1360,3395),under=fill(1414,3377);
 function vertical(x0,y0,x1,y1,h0,h1,aim,col){
  f([roof(x0,y0,h0),roof(x1,y1,h0),roof(x1,y1,h1),roof(x0,y0,h1)],aim,col);
 }
 for(let i=1;i<bandEdge.length;i++){
  const [a,t0]=bandEdge[i-1],[b,t1]=bandEdge[i];
  // The piece running below the hood keeps zinc, not a copy of the hood's
  // dark plinth on top of the lifted strip.
  const extra=stamps.flatMap(s=>[s[0],s[2]]).filter(x=>x>a&&x<b);
  const splits=xs([a,b,...extra]);
  for(let j=1;j<splits.length;j++){
   const l=splits[j-1],r=splits[j],yl=lerp(t0,t1,(l-a)/(b-a)),yr=lerp(t0,t1,(r-a)/(b-a));
   // Run a separate row across the lower extent of the authored hood stamp.
   const bottom=stamps[1][3];
   if(yl<bottom&&yr<bottom&&l>=stamps[1][0]&&r<=stamps[1][2]){
    let p=[roof(l,yl,fold),roof(r,yr,fold),roof(r,bottom,fold),roof(l,bottom,fold)];
    f(p,top,p.map(([x,y])=>floorUV(x,y,stamps[1])));
    p=[roof(l,bottom,fold),roof(r,bottom,fold),roof(r,bandFront,fold),roof(l,bandFront,fold)];f(p,top,native(p));
   }else{
    const p=[roof(l,yl,fold),roof(r,yr,fold),roof(r,bandFront,fold),roof(l,bandFront,fold)];f(p,top,native(p));
   }
  }
  vertical(a,t0,b,t1,0,fold,north,seamColor);
  vertical(a,bandFront,b,bandFront,0,fold,south,under);
 }
 for(const [[x,y],aim] of [[bandEdge[0],west],[bandEdge.at(-1),east]])vertical(x,y,x,bandFront,0,fold,aim,seamColor);
 // Five visible rolled lock seams in the broad doubler, each closed, with
 // its own two actual slopes. Most corrugation stays in the native drawing.
 for(const [x,start] of [[1271.6,3391.17],[1309.6,3391.17],[1358.5,3382.35],[1420.3,3389.12],[1437.5,3391.22]]){
  const r=.44,h=.047,p=bandFront-.20;
  const pts=[roof(x-r,start,fold),roof(x,start,fold+h),roof(x,p,fold+h),roof(x-r,p,fold)];
  f(pts,top,native(pts));
  const q=[roof(x,start,fold+h),roof(x+r,start,fold),roof(x+r,p,fold),roof(x,p,fold+h)];f(q,top,native(q));
  for(const [t,aim] of [[start,north],[p,south]]){const end=[roof(x-r,t,fold),roof(x,t,fold+h),roof(x+r,t,fold)];f(end,aim,native(end));}
 }
 // Rolled ridge, two crimped faces. These inherit the roof's pigment and
 // retain the original straight abutments where the masonry gables meet it.
 const ridgeCuts=stamps.filter(s=>s[1]<yR+.86&&s[3]>yR-.82),ridgeXs=xs(ridgeCuts.flatMap(s=>[s[0],s[2]]));
 for(const [v,w,a,b] of [[yR-.82,yR,0,.095],[yR,yR+.86,.095,0]]){
  for(let i=0;i<=ridgeXs.length;i++){
   const left=t=>i===0?lo(t):ridgeXs[i-1],right=t=>i===ridgeXs.length?hi(t):ridgeXs[i];
   const mid=(v+w)/2,x=(left(mid)+right(mid))/2,cut=ridgeCuts.find(s=>x>s[0]&&x<s[2]);
   const p=[roof(left(v),v,a),roof(right(v),v,a),roof(right(w),w,b),roof(left(w),w,b)];
   f(p,top,p.map(([x,y])=>floorUV(x,y,cut)));
  }
 }
 for(const [y,aim] of [[yN,north],[yS,south]])vertical(lo(y),y,hi(y),y,-.092,0,aim,fill(1428,3413));
 // One solid closed sheet-metal housing plus the two short channels on its
 // sides. A course's front pixels stay on the front (including the brass
 // plate / louver), never on the floor or on the opposite elevation.
 const P=(x,y,h)=>[x,y,h];
 function sides(a,b,c,d,base,cap,frontUV,backUV,sideUV){
  for(const [v,aim,uv] of [
   [[[a,b],[c,b]],north,backUV],[[[a,d],[c,d]],south,frontUV],
   [[[a,b],[a,d]],west,sideUV],[[[c,b],[c,d]],east,sideUV],
  ]){
   const [[x0,t0],[x1,t1]]=v;
   f([P(x0,t0,base(t0)),P(x1,t1,base(t1)),P(x1,t1,cap(t1)),P(x0,t0,cap(t0))],aim,uv);
  }
 }
 const faceUV=(l,t,r,b)=>[[l,b],[r,b],[r,t],[l,t]];
 // Raised wedge under a level mounting curb: all four heels end directly
 // on the low pitched deck. The old hood's two chamfers close on each rake.
 const a=1383.55,b=3368.25,c=1410.43,d=3378.95,y0=floorAt(b)+.17,y1=y0+.83;
 const curb=fill(1386,3382),rear=faceUV(1386.3,3373.7,1396.5,3374.8),jamb=fill(1409,3377);
 sides(a-.47,b-.53,c+.47,d+.55,floorAt,()=>y0,curb,curb,curb);
 let ring=[P(a-.47,b-.53,y0),P(c+.47,b-.53,y0),P(c+.47,d+.55,y0),P(a-.47,d+.55,y0)];
 f(ring,top,fill(1381,3375));
 sides(a,b,c,d,()=>y0,()=>y1,faceUV(1383.6,3374.00,1410.10,3381.85),rear,jamb);
 const l=a+2.24,r=c-2.26,back=b+1.26,front=d-1.40,peak=y1+.42;
 const outer=[[a,b],[c,b],[c,d],[a,d]],inner=[[l,back],[r,back],[r,front],[l,front]];
 const capOuter=rect(1383.85,3368.09,1409.80,3374.05),capInner=rect(1387.0,3367.93,1406.0,3372.03);
 for(let i=0;i<4;i++){const j=(i+1)%4;
  f([P(...outer[i],y1),P(...outer[j],y1),P(...inner[j],peak),P(...inner[i],peak)],top,[capOuter[i],capOuter[j],capInner[j],capInner[i]]);
 }
 ring=inner.map(([x,y])=>P(x,y,peak));f(ring,top,capInner);
 // Two authentic low zinc channels, each with a projecting folded top and
 // distinct back lip; the right retains its original local old-plate patina.
 for(const [x,sx] of [[1297.45,1297.45],[1477.65,1477.65]]){
  const u=x+.46,v=x+23.03,t=3367.06,e=3370.45,curb=floorAt(t)+.25,h=curb+.13;
  const foot=fill(Math.floor(sx+6),3372),lip=faceUV(sx,3368.74,sx+23,3370.45);
  sides(u,t,v,e,floorAt,()=>curb,foot,foot,foot);
  sides(x,t-.20,v+.42,e+.46,()=>curb,()=>h,lip,lip,foot);
  ring=rect(x,t-.20,v+.42,e+.46).map(([x,y])=>P(x,y,h));f(ring,top,rect(sx,3367.92,sx+23.30,3369.15));
 }
 return [{name:'r277-dorm08-roof-zinc',pos:new Float32Array(out.p),normal:new Float32Array(out.n),
  uv:new Float32Array(out.uv),idx:new Uint32Array(out.i),color:[1,1,1],tiledView:'angled',
  tiledAsset:northAsset,tiledMaterial:4,tiledTextureMode:2,tiledCastShadow:true}];
}
