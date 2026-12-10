// Dorm 08, south wall only. The Tiled drawing shows six courses obliquely:
// de-shear them before registering brickwork and glazing to the vertical wall.
// Reflected colours, including the few ochre panes, are fixed pigments. Every
// pane writes depth: there is no light, translucency, or through-wall view.
import {DORM_SOUTH_REGISTRATION} from './tiled-dorm-south-registration.js';

const S=3477,L=1221.25,R=1541.25,W=2816,H=3840;
const k=.24,xShift=sourceY=>(3474.50-sourceY)*k;
const boundaries=[3476.76,3464.66,3453.95,3443.89,3433.90,3423.78,3415.16];
const rows=DORM_SOUTH_REGISTRATION.rowsBottomUp.map((source,i)=>{
  const y0=3+i*3.4,y1=3+(i+1)*3.4,lo=y0+1.025,hi=y0+(i===5?2.72:2.91);
  const bays=source.bays.flatMap((pair,col)=>{
    if(!pair)return [];
    const [a,b]=pair,x0=a-xShift(source.sourceY),x1=b-xShift(source.sourceY);
    // The old double door interrupts two bays at ground level and clips the
    // sill line of the two panes above it. Register those short transoms alone.
    const short=i===1&&(col===6||col===7);
    return [{row:i,col,x0,x1,lo:short?lo+.39:lo,hi,short,
      source:[a,source.top,b,short?3461.18:source.bottom],sourceY:source.sourceY}];
  });
  return {i,y0,y1,lo,hi,bays,source};
});
export const DORM_SOUTH_WINDOWS=Object.freeze({
  buildingId:'dorm-08',sourceBuilding:364,sourceDetail:1236,face:'s',
  southWallPx:S,extentPx:[L,R],eaveWorld:23.4,metresPerPixel:.2,paneSetback:.416,sillProjection:.266,
  courses:rows.map(r=>r.bays.length),openings:rows.reduce((n,r)=>n+r.bays.length,0),
  bays:rows.flatMap(r=>r.bays),paletteSource:DORM_SOUTH_REGISTRATION.northRgbSha256,
});
const materials={masonry:2,glass:3,metal:4};
const uv=p=>[p[0]/W,p[1]/H];
const solid=(x,y)=>[[x+.5,y+.5],[x+.5,y+.5],[x+.5,y+.5],[x+.5,y+.5]];
const mix=(a,b,t)=>a+(b-a)*t, clamp=(n,l,h)=>Math.max(l,Math.min(h,n));
function sourceHeight(row,y){
  const {i,y0,lo,hi,y1,source}=row;
  if(y<=lo)return mix(boundaries[i],source.bottom,(y-y0)/(lo-y0));
  if(y<=hi)return mix(source.bottom,source.top,(y-lo)/(hi-lo));
  return mix(source.top,boundaries[i+1],(y-hi)/(y1-hi));
}
function masonryUV(row,x,y,donor=0){
  const sy=sourceHeight(row,y);
  return [clamp(x,L+.55,R-.55)+xShift(sy)+donor,sy];
}
export function makeDormSouthFacade(worldFromPixel,northAsset){
  const bins=Object.fromEntries(Object.keys(materials).map(k=>[k,{pos:[],normal:[],uv:[],idx:[]}]));
  // px lateral / metres vertical / px depth, outward along +Z. Record proper
  // world normals on each face; a quarter-turn changes only camera exposure.
  function q(bin,a,b,c,d,n,t){
    const store=bins[bin],raw=[a,b,c,d];
    const p=raw.map(([x,y,z])=>{const [X,Z]=worldFromPixel(x,z);return [X,y,Z]});
    const v=p[1].map((x,i)=>x-p[0][i]),w=p[2].map((x,i)=>x-p[0][i]);
    const cross=[v[1]*w[2]-v[2]*w[1],v[2]*w[0]-v[0]*w[2],v[0]*w[1]-v[1]*w[0]];
    const mag=Math.hypot(...cross),sgn=cross.reduce((s,x,i)=>s+x*n[i],0)>=0?1:-1;
    const normal=cross.map(x=>x*sgn/mag),id=store.pos.length/3;
    for(const j of (sgn>0?[0,1,2,3]:[0,3,2,1])){store.pos.push(...p[j]);store.normal.push(...normal);store.uv.push(...uv(t[j]));}
    store.idx.push(id,id+1,id+2,id,id+2,id+3);
  }
  function front(bin,a,b,bot,top,z,tex){q(bin,[a,bot,z],[b,bot,z],[b,top,z],[a,top,z],[0,0,1],tex);}
  function wallStrip(row,a,b,bot,top){
    if(b<=a||top<=bot)return;
    // The painted doorway is taller than the modeled R222 canopy. Re-use a
    // neighbouring course of the same wall where the original 2D door would
    // otherwise repeat behind its 3D assembly. No new doorway is made.
    const cuts=[a,...(row.i<=1?[1362.1,1403.8].filter(x=>x>a&&x<b):[]),b];
    for(let j=1;j<cuts.length;j++){
      const l=cuts[j-1],r=cuts[j],cx=(l+r)/2,donor=row.i<=1&&cx>=1362.1&&cx<=1403.8?64:0;
      front('masonry',l,r,bot,top,S,[[l,bot],[r,bot],[r,top],[l,top]].map(([x,y])=>masonryUV(row,x,y,donor)));
    }
  }
  const frame=solid(1356,3425),darkFrame=solid(1248,3429),mullion=solid(1345,3428);
  const reveal=solid(1320,3445),headShade=solid(1318,3444),sillTop=solid(1317,3422),sillFront=solid(1318,3425),sillUnder=solid(1313,3444);
  const left=[1,0,0],right=[-1,0,0],up=[0,1,0],down=[0,-1,0],forward=[0,0,1];
  for(const row of rows){
    wallStrip(row,L,R,row.y0,row.lo);
    wallStrip(row,L,R,row.hi,row.y1);
    let last=L;
    for(const bay of row.bays){
      const {x0:a,x1:b,lo,hi}=bay, f=S-1.46,g=S-2.08;
      wallStrip(row,last,a,row.lo,row.hi);
      if(lo>row.lo)wallStrip(row,a,b,row.lo,lo);
      last=b;
      // Exposed masonry jambs, soffit and sill have physically different normals.
      q('masonry',[a,lo,S],[a,lo,f],[a,hi,f],[a,hi,S],left,reveal);
      q('masonry',[b,lo,S],[b,lo,f],[b,hi,f],[b,hi,S],right,reveal);
      q('masonry',[a,hi,S],[b,hi,S],[b,hi,f],[a,hi,f],down,headShade);
      q('masonry',[a,lo,S],[b,lo,S],[b,lo,f],[a,lo,f],up,sillTop);
      // Inset wood/metal casement and a central stile. The return after the
      // sash ends at the opaque glazing, closing even an edge-on sightline.
      const al=a+.56,br=b-.56,lb=lo+.103,ht=hi-.121;
      front('metal',a,al,lo,hi,f,frame);front('metal',br,b,lo,hi,f,frame);
      front('metal',al,br,lo,lb,f,frame);front('metal',al,br,ht,hi,f,frame);
      q('metal',[al,lb,f],[al,lb,g],[al,ht,g],[al,ht,f],left,darkFrame);
      q('metal',[br,lb,f],[br,lb,g],[br,ht,g],[br,ht,f],right,darkFrame);
      q('metal',[al,ht,f],[br,ht,f],[br,ht,g],[al,ht,g],down,darkFrame);
      q('metal',[al,lb,f],[br,lb,f],[br,lb,g],[al,lb,g],up,frame);
      const [sx,st,ex,sb]=bay.source;
      const paneUV=(fraction,sy)=>[mix(sx+.72,ex-.72,fraction)+xShift(sy)-xShift(bay.sourceY),sy];
      const topSample=st+.68,baseSample=sb-.68;
      const glassUV=[paneUV(0,baseSample),paneUV(1,baseSample),paneUV(1,topSample),paneUV(0,topSample)];
      front('glass',al,br,lb,ht,g,glassUV);
      const mid=(a+b)/2,ma=mid-.25,mb=mid+.25,mf=f-.13;
      front('metal',ma,mb,lb,ht,mf,mullion);
      q('metal',[ma,lb,mf],[ma,lb,g],[ma,ht,g],[ma,ht,mf],right,darkFrame);
      q('metal',[mb,lb,mf],[mb,lb,g],[mb,ht,g],[mb,ht,mf],left,darkFrame);
      // Pitched concrete sill with worn end faces, projecting 26.6 centimetres.
      const sl=a-.46,sr=b+.46,edge=S+1.33,zIn=S+.015,yTop=lo+.014,yLip=lo-.033,yBase=lo-.13;
      q('masonry',[sl,yTop,zIn],[sr,yTop,zIn],[sr,yLip,edge],[sl,yLip,edge],up,sillTop);
      q('masonry',[sl,yBase,edge],[sr,yBase,edge],[sr,yLip,edge],[sl,yLip,edge],forward,sillFront);
      q('masonry',[sl,yBase,zIn],[sr,yBase,zIn],[sr,yBase,edge],[sl,yBase,edge],down,sillUnder);
      q('masonry',[sl,yBase,zIn],[sl,yTop,zIn],[sl,yLip,edge],[sl,yBase,edge],right,sillFront);
      q('masonry',[sr,yBase,zIn],[sr,yTop,zIn],[sr,yLip,edge],[sr,yBase,edge],left,sillFront);
    }
    wallStrip(row,last,R,row.lo,row.hi);
  }
  return Object.entries(bins).map(([key,d])=>({name:'r277-dorm08-south-'+key,
    pos:new Float32Array(d.pos),normal:new Float32Array(d.normal),uv:new Float32Array(d.uv),idx:new Uint32Array(d.idx),
    color:[1,1,1],tiledAsset:northAsset,tiledView:'angled',tiledTextureMode:2,tiledCastShadow:true,tiledMaterial:materials[key]}));
}
