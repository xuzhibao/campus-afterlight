// Dorm 09, footprint #365. No end elevation is drawn in R277: these are two
// original returns of its R222 warm brick wall, under its registered gable.
// All pigments below belong to 09. Neither end contains a threshold or lamp.
const L=1221.25,R=1541.25,N=3629,S=3721,UNIT=.2,span=(S-N)*UNIT;
const base=3,eave=23.4,ridge=25.4,mid=span/2;
const line=u=>eave+(ridge-eave)*(1-Math.abs(u-mid)/mid);
// Clip a brick face to the side of a pitched roof; merely stretching a
// vertical swatch into the tympanum makes it read as a different cladding.
function underSlope(points,height){
 const out=[];
 for(let i=0;i<points.length;i++){
  const a=points[i],b=points[(i+1)%points.length],d=height(a[0])-a[1],e=height(b[0])-b[1];
  if(d>=0)out.push(a);
  if(d*e<0){const f=d/(d-e);out.push([a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f]);}
 }
 return out.filter((p,i)=>i===0||Math.hypot(p[0]-out[i-1][0],p[1]-out[i-1][1])>1e-6);
}
const slots=(u,v,b,t,kind)=>({u,v,b,t,kind});
const east=Array.from({length:5},(_,i)=>[
 slots(6.10,7.62,4.88+i*3.40,6.85+i*3.40,'landing'),
 slots(8.20,9.72,5.57+i*3.40,7.54+i*3.40,'landing'),
]).flat();
const west=[slots(13.05,14.80,5.05,6.05,'wash'),slots(13.05,14.80,11.85,12.85,'wash'),
 slots(13.05,14.80,18.65,19.65,'wash')];
// The circular attic outlet has a closed back. Cut a square in the field of
// brick, then fill all four corners to the circular masonry surround.
const eye={u:8.35,y:21.32,r:.94,square:1.30,segments:24,depth:.465};
west.push(slots(eye.u-eye.square,eye.u+eye.square,eye.y-eye.square,eye.y+eye.square,'oculus'));
export const DORM09_END=Object.freeze({tmx:365,footprintPx:[L,N,R,S],eave,ridge,
 east:Object.freeze(east),west:Object.freeze(west),eye:Object.freeze(eye),glassDepth:.46,washDepth:.33});
const rgbaPoint=(x,y)=>[x+.5,y+.5];
const paint=(p,n=4)=>Array(n).fill(p);
const rect=(x,y,w,h)=>[[x,y+h],[x+w,y+h],[x+w,y],[x,y]];
// Short, uninterrupted strips of 09 masonry, not entire window bays. The
// stepped rain stain on the west and the kiln-red repoint beside the east
// flight use different local donors. All stay below the amber pigments.
const field=[[1243,3663],[1415,3664],[1245,3666],[1353,3667],[1417,3667],[1372,3670],
 [1289,3687],[1397,3687],[1344,3691],[1514,3693],[1277,3702],[1467,3703]];
const damp=[[1258,3691],[1405,3693],[1411,3683],[1408,3692],[1501,3667]];
const fired=[[1348,3681],[1451,3682],[1493,3687],[1279,3697]];
const rust=rgbaPoint(1280,3702),soot=rgbaPoint(1248,3701),iron=rgbaPoint(1321,3711),
 clay=rgbaPoint(1320,3702),clayEdge=rgbaPoint(1468,3703),lime=rgbaPoint(1322,3695),
 zinc=rgbaPoint(1249,3689),darkIron=rgbaPoint(1248,3690),drip=rgbaPoint(1244,3711);
const kinds={brick:2,pane:3,metal:4};
const hash=(i,j,k)=>(Math.imul(i+13,745831)^Math.imul(j+5,957479)^k)>>>0;
export function makeDorm09Endwalls(worldFromPixel,northAsset){
 const bins=Object.fromEntries(Object.keys(kinds).map(k=>[k,{p:[],n:[],uv:[],idx:[]}]));
 for(const [side,x0,s,holes,seed] of [['e',R,1,east,3959],['w',L,-1,west,7949]]){
  // u points south, y is world height, d is measured out of this wall.
  const F=[s,0,0],UP=[0,1,0],DOWN=[0,-1,0],PLUS=[0,0,1],MINUS=[0,0,-1];
  function poly(material,coords,aim,uv){
   const g=bins[material],p=coords.map(([u,y,d])=>{const [x,z]=worldFromPixel(x0+s*d/UNIT,N+u/UNIT);return [x,y,z]});
   const a=p[1].map((x,i)=>x-p[0][i]),b=p[2].map((x,i)=>x-p[0][i]);
   const n=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
   const sign=Math.sign(n[0]*aim[0]+n[1]*aim[1]+n[2]*aim[2]),factor=sign/Math.hypot(...n);
   const order=coords.map((_,i)=>i);if(sign<0)order.splice(1,order.length-1,...order.slice(1).reverse());
   const start=g.p.length/3;
   for(const i of order){g.p.push(...p[i]);g.n.push(...n.map(v=>v*factor));g.uv.push(uv[i][0]/2816,uv[i][1]/3840)}
   for(let i=1;i<order.length-1;i++)g.idx.push(start,start+i,start+i+1);
  }
  const front=(k,a,b,y,t,d,uv)=>poly(k,[[a,y,d],[b,y,d],[b,t,d],[a,t,d]],F,uv);
  const slab=(k,a,b,y,t,p,q,aim,c)=>poly(k,[[a,y,p],[b,y,p],[b,t,q],[a,t,q]],aim,paint(c));
  const jamb=(k,u,y,t,p,q,aim,c)=>poly(k,[[u,y,p],[u,y,q],[u,t,q],[u,t,p]],aim,paint(c));
  function trim(k,a,b,y,t,inner,outer,fc,top,edge){
   front(k,a,b,y,t,outer,paint(fc));slab(k,a,b,t,t,inner,outer,UP,top);slab(k,a,b,y,y,inner,outer,DOWN,edge);
   jamb(k,a,y,t,inner,outer,MINUS,edge);jamb(k,b,y,t,inner,outer,PLUS,edge);
  }
  // World-addressed, broken bond. Phase never restarts beside a window.
  const course=.30,bond=1.14;
  for(let j=0;base+j*course<ridge-.00001;j++){
   const bot=base+j*course,cap=Math.min(ridge,bot+course),off=j%2*bond*.5;
   for(let i=-1;off+i*bond<span;i++){
    const x=off+i*bond,a=Math.max(0,x),b=Math.min(span,x+bond);if(b<=a||bot>=line(Math.max(a,Math.min(b,mid)))-1e-7)continue;
    const overlap=holes.filter(h=>a<h.v&&b>h.u&&bot<h.t&&cap>h.b);
    const splits=(lo,hi,vals)=>[lo,...new Set(vals.filter(v=>v>lo+.000001&&v<hi-.000001)),hi].sort((a,b)=>a-b);
    const xs=splits(a,b,overlap.flatMap(h=>[h.u,h.v])),ys=splits(bot,cap,overlap.flatMap(h=>[h.b,h.t]));
    const n=hash(i,j,seed),u=x+bond*.5,yy=(bot+cap)/2;
    const wet=side==='w'&&yy>8.1&&yy<eye.y-1.1&&Math.abs(u-eye.u-.065*(yy-16))<.4+(yy-8.1)*.069;
    const repair=side==='e'&&j>7&&j<31&&Math.abs(u-11.6)<(j<20?1.40:1.04);
    const plinth=j<3,pal=plinth||wet?damp:repair?fired:field,[sx,sy]=pal[n%pal.length];
    const tx=u=>sx+.15+4.65*(u-x)/bond,ty=y=>sy+.12+1.72*(cap-y)/course;
    for(let xi=1;xi<xs.length;xi++)for(let yi=1;yi<ys.length;yi++){
     const l=xs[xi-1],r=xs[xi],y=ys[yi-1],t=ys[yi];
     if(overlap.some(h=>(l+r)/2>h.u&&(l+r)/2<h.v&&(y+t)/2>h.b&&(y+t)/2<h.t))continue;
     if(t<=Math.min(line(l),line(r))+1e-7){
      front('brick',l,r,y,t,0,[[tx(l),ty(y)],[tx(r),ty(y)],[tx(r),ty(t)],[tx(l),ty(t)]]);
     }else{
      const slope=(ridge-eave)/mid;
      let pts=underSlope([[l,y],[r,y],[r,t],[l,t]],u=>eave+u*slope);
      pts=underSlope(pts,u=>eave+(span-u)*slope);
      if(pts.length>=3)poly('brick',pts.map(([u,h])=>[u,h,0]),F,pts.map(([u,h])=>[tx(u),ty(h)]));
     }
    }
   }
  }
  function rectangular(o){
   const {u:a,v:b,b:y,t,kind}=o,stair=kind==='landing',reveal=stair?-.32:-.217,back=stair?-.46:-.33;
   jamb('brick',a,y,t,0,reveal,PLUS,clayEdge);jamb('brick',b,y,t,0,reveal,MINUS,rust);
   slab('brick',a,b,t,t,0,reveal,DOWN,rust);slab('brick',a,b,y,y,0,reveal,UP,lime);
   const l=a+.09,r=b-.09,bb=y+.085,tt=t-.095;
   front('metal',a,l,y,t,reveal,paint(iron));front('metal',r,b,y,t,reveal,paint(iron));
   front('metal',l,r,y,bb,reveal,paint(iron));front('metal',l,r,tt,t,reveal,paint(iron));
   jamb('metal',l,bb,tt,reveal,back,PLUS,darkIron);jamb('metal',r,bb,tt,reveal,back,MINUS,darkIron);
   slab('metal',l,r,bb,bb,reveal,back,UP,iron);slab('metal',l,r,tt,tt,reveal,back,DOWN,darkIron);
   // Cool, wired pane. Only use interior blue glass from 09's shut south
   // leaves. The stacked panes rise with the old circulation landings.
   const col=stair&&a<8?1245:1267,py=stair?3712.2:3712.5;
   front('pane',l,r,bb,tt,back,rect(col+.15,py,2.55,3.1));
   const yb=stair?bb+(tt-bb)*.66:bb+(tt-bb)*.50;
   trim('metal',l,r,yb-.034,yb+.034,back,reveal+.027,iron,zinc,darkIron);
   if(!stair){
    const m=(a+b)/2;trim('metal',m-.036,m+.036,bb,tt,back,reveal+.017,iron,drip,darkIron);
   }
   const protrude=stair?.252:.163;
   slab('brick',a-.09,b+.09,y+.01,y-.042,.003,protrude,UP,stair?zinc:lime);
   front('brick',a-.09,b+.09,y-.144,y-.042,protrude,paint(stair?drip:rust));
   slab('brick',a-.09,b+.09,y-.144,y-.144,.003,protrude,DOWN,rust);
   for(const [u,aim] of [[a-.09,MINUS],[b+.09,PLUS]])
    poly('brick',[[u,y-.144,.003],[u,y+.01,.003],[u,y-.042,protrude],[u,y-.144,protrude]],aim,paint(rust));
   trim('brick',a-.11,b+.11,t,t+.21,-.009,.069,clayEdge,lime,rust);
  }
  for(const h of holes)if(h.kind!=='oculus')rectangular(h);
  if(side==='w'){
   const {u:c,y:cy,r,square,segments:n,depth}=eye;
   // First ring bridges square void to the brick arch. Second is an actual
   // segmented radial brick roll with a closed inner reveal down to the grille.
   const radial=(q,rad,dep,box=false)=>{
    const a=q*2*Math.PI/n,cs=Math.cos(a),sn=Math.sin(a),rr=box?rad/Math.max(Math.abs(cs),Math.abs(sn)):rad;
    return [c+rr*cs,cy+rr*sn,dep];
   };
   for(let j=0;j<n;j++){
    const v=j+1,p=field[(j*5+3)%field.length],ring=rgbaPoint(p[0]+j%3,p[1]);
    poly('brick',[radial(j,square,0,true),radial(v,square,0,true),radial(v,1.217,0),radial(j,1.217,0)],F,paint(clay));
    poly('brick',[radial(j,1.217,0),radial(v,1.217,0),radial(v,1.154,.105),radial(j,1.154,.105)],F,paint(clayEdge));
    poly('brick',[radial(j,1.154,.105),radial(v,1.154,.105),radial(v,r,.105),radial(j,r,.105)],F,paint(ring));
    const angle=(j+.5)*2*Math.PI/n,radialIn=[0,-Math.sin(angle),-Math.cos(angle)];
    poly('brick',[radial(j,r,.105),radial(v,r,.105),radial(v,r,-.291),radial(j,r,-.291)],radialIn,paint(j>=n/2?clayEdge:rust));
    poly('metal',[radial(j,r,-.291),radial(v,r,-.291),radial(v,.854,-.291),radial(j,.854,-.291)],F,paint(iron));
    poly('metal',[radial(j,.854,-.291),radial(v,.854,-.291),radial(v,.854,-depth),radial(j,.854,-depth)],radialIn,paint(darkIron));
    poly('metal',[radial(j,.854,-depth),radial(v,.854,-depth),[c,cy,-depth]],F,paint(soot,3));
   }
   for(const off of [-.60,-.30,0,.30,.60]){
    const w=Math.sqrt(.841**2-(Math.abs(off)+.052)**2),yy=cy+off;
    slab('metal',c-w,c+w,yy+.043,yy-.025,-.365,-.303,UP,iron);
    front('metal',c-w,c+w,yy-.057,yy-.025,-.303,paint(darkIron));
    for(const [u,aim] of [[c-w,MINUS],[c+w,PLUS]])poly('metal',[[u,yy+.043,-.365],[u,yy-.025,-.303],[u,yy-.057,-.303]],aim,paint(iron,3));
   }
  }
 }
 return Object.entries(bins).map(([k,g])=>({name:'r277-dorm09-ends-'+k,pos:new Float32Array(g.p),
  normal:new Float32Array(g.n),uv:new Float32Array(g.uv),idx:new Uint32Array(g.idx),color:[1,1,1],
  tiledView:'angled',tiledAsset:northAsset,tiledMaterial:kinds[k],tiledTextureMode:2,tiledCastShadow:true}));
}
