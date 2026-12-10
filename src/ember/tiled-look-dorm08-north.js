// Dorm 08 / #364. The R277 plan fixes this courtyard wall's footprint, roof
// and palette, but does not contain a north elevation. This is a newly
// composed back elevation, looking over the R233/234 old communal court.
// No access point, room state, emissive source or ground decal lives here.
const LEFT=1221.25, RIGHT=1541.25, NORTH=3385, SOUTH=3477, SCALE=.2;
const BASE=3, EAVE=23.4, SPAN=(RIGHT-LEFT)*SCALE, STOREY=3.4;
const holes=[];
function opening(storey,bay,kind,u,w,lo,hi,panes,setback,sill){
 holes.push(Object.freeze({storey,bay,kind,a:u-w/2,b:u+w/2,lo,hi,panes,setback,sill}));
}
for(let f=0;f<6;f++){
 const y=BASE+STOREY*f;
 // West wing: a twin room pair and the smaller return nearest the stair.
 for(const [i,c,w] of [[0,3.85,2.65],[1,10.25,2.65],[2,15.05,1.77]]){
  opening(f,i,'room',c,w,y+1.04,y+2.7,w<2?1:2,.385,.215);
 }
 // The reading gallery opens toward the commons on the lower two floors.
 // Three separate wide, deep set embrasures with long concrete stools. The
 // rooms above use pairs of punched windows, leaving a solid pier between.
 for(const [i,c] of [[0,30.95],[1,40.15],[2,49.35]]){
  if(f<2)opening(f,3+i,'gallery',c,6.18,y+.94,y+2.84,4,.555,.34);
  else for(const [j,off] of [[0,-1.76],[1,1.76]])
   opening(f,3+2*i+j,'room',c+off,2.23,y+1.04,y+2.70,2,.385,.215);
 }
 // Shared washrooms have private high sashes; they never reach street level.
 for(const [i,c] of [[0,56.65],[1,60.55]]){
  opening(f,9+i,'clerestory',c,2.02,y+1.83,y+2.70,2,.325,.15);
 }
 // One dogleg stair, deliberately out of phase with the occupied floors.
 // The uppermost light sits below the original north eave.
 const sLo=f===5?y+1.14:y+2.05, sHi=f===5?y+2.62:y+4.08;
 opening(f,11,'half-landing',21.55,3.43,sLo,sHi,3,.64,.25);
}
export const DORM08_NORTH=Object.freeze({
 building:'dorm-08',tmxObject:364,extentPx:Object.freeze([LEFT,NORTH,RIGHT,SOUTH]),
 northCommonsLayers:Object.freeze([555,556,557,558,559,560,561,562]),
 elevation:'new reading gallery, six floors, one offset stair and high washroom windows',
 base:BASE,eave:EAVE,span:SPAN,openings:Object.freeze(holes),
});
const material={masonry:2,glass:3,metal:4};
const solid=(x,y)=>Array(4).fill([x+.5,y+.5]);
const rect=(l,t,r,b)=>[[l,b],[r,b],[r,t],[l,t]];
const p={
  stone:solid(1264,3448),jamb:solid(1313,3424),shade:solid(1264,3436),under:solid(1260,3440),
  coping:solid(1342,3417),edge:solid(1283,3430),band:solid(1337,3417),
  frame:solid(1342,3430),black:solid(1255,3451),zinc:solid(1264,3430),
};
// Small, contiguous, cold brown brick/repaired mortar samples from this
// building's own R222 wall. No rectangular cut contains a painted window.
// Contiguous 8×3/4-pixel donor blocks with matched midtone and weak row
// contrast. The earlier 5×2 samples had a joint running along the entire
// patch and read as boards at walking height. Vary orientation and phase
// so individual mortar flecks stay smaller than the metal sill.
const brick=[[1278,3447],[1233,3447],[1384,3449],[1278,3446],[1342,3448],[1232,3449],[1449,3446]];
const repoint=[[1448,3449],[1520,3418],[1240,3418]];
const hash=(x,y)=>{const k=Math.imul(x+17,51437)^Math.imul(y+23,82771);return (k^(k>>>13))>>>0};
const FRONT=[0,0,-1],EAST=[1,0,0],WEST=[-1,0,0],UP=[0,1,0],DOWN=[0,-1,0];
export function makeDorm08NorthFacade(worldFromPixel,northAsset){
 const bins=Object.fromEntries(Object.keys(material).map(k=>[k,{p:[],n:[],t:[],i:[]}]));
 function quad(key,vertices,want,tex){
  const dst=bins[key],pt=vertices.map(([u,y,d])=>{
   const [x,z]=worldFromPixel(LEFT+u/SCALE,NORTH-d/SCALE);return [x,y,z];
  }),[a,b,c]=pt,ab=b.map((v,i)=>v-a[i]),ac=c.map((v,i)=>v-a[i]);
  const cr=[ab[1]*ac[2]-ab[2]*ac[1],ab[2]*ac[0]-ab[0]*ac[2],ab[0]*ac[1]-ab[1]*ac[0]];
  const sign=cr.reduce((s,v,i)=>s+v*want[i],0)<0?-1:1,len=Math.hypot(...cr),normal=cr.map(v=>sign*v/len),start=dst.p.length/3;
  for(const j of sign<0?[0,3,2,1]:[0,1,2,3]){
   dst.p.push(...pt[j]);dst.n.push(...normal);dst.t.push(tex[j][0]/2816,tex[j][1]/3840);
  }
  dst.i.push(start,start+1,start+2,start,start+2,start+3);
 }
 const front=(key,l,r,b,t,d,paint)=>quad(key,[[l,b,d],[r,b,d],[r,t,d],[l,t,d]],FRONT,paint);
 const side=(key,u,b,t,d0,d1,n,paint)=>quad(key,[[u,b,d0],[u,b,d1],[u,t,d1],[u,t,d0]],n,paint);
 const shelf=(key,l,r,y0,y1,d0,d1,n,paint)=>quad(key,[[l,y0,d0],[r,y0,d0],[r,y1,d1],[l,y1,d1]],n,paint);
 function bar(key,l,r,b,t,inner,outer,wash,surface,edge){
  front(key,l,r,b,t,outer,wash);shelf(key,l,r,t,t,inner,outer,UP,surface);
  shelf(key,l,r,b,b,inner,outer,DOWN,edge);side(key,l,b,t,inner,outer,WEST,edge);side(key,r,b,t,inner,outer,EAST,edge);
 }
 // Masonry courses stay aligned across all the aperture cuts. The west stair
 // has stepped patches of repointing where it faces the grove; the gallery
 // is cooler beneath the drip line. Texture coordinate phases do not restart
 // at the edges of a cut, so there are neither wall strips nor painted panes.
 const rows=37,height=(EAVE-BASE)/rows,width=3.1;
 for(let j=0;j<rows;j++){
  const y0=BASE+j*height,y1=BASE+(j+1)*height,stagger=(j%2)*width*.46;
  const inRow=holes.filter(o=>o.lo<y1&&o.hi>y0);
  for(let i=-1;stagger+i*width<SPAN;i++){
   const s=stagger+i*width,l=Math.max(0,s),r=Math.min(SPAN,s+width);if(r<=l)continue;
   const cuts=inRow.filter(o=>o.a<r&&o.b>l),random=hash(i,j);
   const xs=[l,...new Set(cuts.flatMap(o=>[o.a,o.b]).filter(x=>x>l&&x<r)),r].sort((a,b)=>a-b);
   const ys=[y0,...new Set(cuts.flatMap(o=>[o.lo,o.hi]).filter(y=>y>y0&&y<y1)),y1].sort((a,b)=>a-b);
   const patched=(i>=2&&i<=5&&j>=3&&j<=7-(i%3))||(i===7&&j>=19&&j<23)||(i===16&&j>=10&&j<13);
   const palette=patched?repoint:brick,[tx,ty]=palette[random%palette.length];
   const flipU=(random>>>4)&1,flipV=(random>>>7)&1;
   const u=x=>tx+.27+7.41*(flipU?1-(x-s)/width:(x-s)/width);
   const v=y=>ty+.22+2.51*(flipV?(y-y0)/height:(y1-y)/height);
   for(let a=1;a<xs.length;a++)for(let b=1;b<ys.length;b++){
    const x0=xs[a-1],x1=xs[a],z0=ys[b-1],z1=ys[b],xm=(x0+x1)/2,ym=(z0+z1)/2;
    if(!cuts.some(o=>xm>o.a&&xm<o.b&&ym>o.lo&&ym<o.hi))
     front('masonry',x0,x1,z0,z1,0,rect(u(x0),v(z1),u(x1),v(z0)));
   }
  }
 }
 // An uninterrupted low stone foundation. It is flush at foot height;
 // every window and all projecting work stay above it.
 for(let row=0;row<3;row++)for(let k=-1;k*2.86+(row%2)*1.35<SPAN;k++){
  const left=k*2.86+(row%2)*1.35,l=Math.max(0,left),r=Math.min(SPAN,left+2.86);
  if(r<=l)continue;
  const low=BASE+row*.24,off=(hash(k,row)%4)*.48;
  front('masonry',l,r,low,low+.24,.008,rect(1311.18+off,3453.81,1315.29+off,3454.94));
 }
 // The single inset stair lantern is framed by tapered-in double piers.
 // Both run from the plinth to BELOW the old eave; neither touches the roof.
 for(const mid of [19.37,23.73]){
  bar('masonry',mid-.17,mid+.17,BASE+.75,EAVE-.48,.002,.19,p.stone,p.coping,p.shade);
  bar('masonry',mid-.075,mid+.075,BASE+.95,EAVE-.62,.19,.267,p.jamb,p.edge,p.shade);
 }
 // Some adjacent native panes are shaded by the grove while the high
 // gallery transoms catch a cool reflection. No ochre south-room donor.
 const clear=rect(1250.25,3427.20,1256.20,3430.77),smoke=rect(1245.28,3446.28,1250.98,3449.83);
 for(const o of holes){
  const {a:l,b:r,lo,hi,kind}=o, gallery=kind==='gallery',stair=kind==='half-landing',
   high=kind==='clerestory',f=-o.setback+.13,d=-o.setback;
  side('masonry',l,lo,hi,0,f,EAST,p.jamb);side('masonry',r,lo,hi,0,f,WEST,p.shade);
  shelf('masonry',l,r,hi,hi,0,f,DOWN,p.under);shelf('masonry',l,r,lo,lo,0,f,UP,p.edge);
  const al=l+.095,br=r-.095,by=lo+.091,ty=hi-.104;
  front('metal',l,al,lo,hi,f,p.frame);front('metal',br,r,lo,hi,f,p.frame);
  front('metal',al,br,lo,by,f,p.frame);front('metal',al,br,ty,hi,f,p.frame);
  side('metal',al,by,ty,f,d,EAST,p.black);side('metal',br,by,ty,f,d,WEST,p.black);
  shelf('metal',al,br,ty,ty,f,d,DOWN,p.black);shelf('metal',al,br,by,by,f,d,UP,p.frame);
  const sw=(br-al)/o.panes;
  for(let i=0;i<o.panes;i++){
   const x=al+sw*i,next=al+sw*(i+1);
   const upper=gallery||stair?(stair?.56:.69):null;
   const paint=((o.bay+2*o.storey+i)%5===2||stair&&i===2)?smoke:clear;
   if(upper!==null){
    const yt=by+(ty-by)*upper;
    front('glass',x,next,by,yt,d,paint);front('glass',x,next,yt,ty,d,(i+o.storey)%3===0?smoke:clear);
   }else front('glass',x,next,by,ty,d,high?smoke:paint);
   if(i)bar('metal',x-.039,x+.039,by,ty,d+.001,f+.014,p.zinc,p.edge,p.frame);
  }
  if(gallery||stair){
   const m=by+(ty-by)*(stair?.56:.69);bar('metal',al,br,m-.034,m+.034,d+.005,f+.025,p.edge,p.coping,p.frame);
  }
  const extend=gallery?.14:.095,sl=l-extend,sr=r+extend,proj=o.sill;
  shelf('masonry',sl,sr,lo+.009,lo-.034,.003,proj,UP,p.coping);
  front('masonry',sl,sr,lo-.145,lo-.034,proj,p.edge);
  shelf('masonry',sl,sr,lo-.145,lo-.145,.003,proj,DOWN,p.shade);
  for(const [x,n] of [[sl,WEST],[sr,EAST]])
   quad('masonry',[[x,lo-.145,.003],[x,lo+.009,.003],[x,lo-.034,proj],[x,lo-.145,proj]],n,p.jamb);
  if(gallery){
   // Paired cast brackets and an individually projecting header read in
   // profile, without inventing a balcony or a secondary doorway.
   bar('masonry',l-.18,r+.18,hi,hi+.165,.002,.30,p.stone,p.coping,p.shade);
   for(const at of [l+.58,r-.58])bar('masonry',at-.13,at+.13,lo-.38,lo-.145,.002,.215,p.stone,p.edge,p.shade);
  }
 }
 return Object.entries(bins).map(([key,b])=>({name:'r277-dorm08-north-'+key,pos:new Float32Array(b.p),normal:new Float32Array(b.n),uv:new Float32Array(b.t),idx:new Uint32Array(b.i),color:[1,1,1],tiledView:'angled',tiledAsset:northAsset,tiledMaterial:material[key],tiledTextureMode:2,tiledCastShadow:true}));
}
