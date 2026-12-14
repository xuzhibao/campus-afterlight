// R277 is the ground truth for the default outdoors. Tiled pixels and gameplay
// metres are related by one similarity-free, axis-aligned scale for all 88×120 cells.
export const TILED_ID='ember-campus-r277';
export const METRES_PER_PIXEL=.2;
export const TILED_ORIGIN=Object.freeze([-253.25,-263.2]);
export const WALK=0,SLOW=1,BLOCKED=2;
export const TILED_PATH='ember-campus/tiled-r277/';
export const TILED_BOUNDS=Object.freeze([TILED_ORIGIN[0],TILED_ORIGIN[1],TILED_ORIGIN[0]+2816*METRES_PER_PIXEL,TILED_ORIGIN[1]+3840*METRES_PER_PIXEL]);

export function worldFromPixel(x,y){
  return [TILED_ORIGIN[0]+x*METRES_PER_PIXEL,TILED_ORIGIN[1]+y*METRES_PER_PIXEL];
}
export function pixelFromWorld(x,z){
  return [(x-TILED_ORIGIN[0])/METRES_PER_PIXEL,(z-TILED_ORIGIN[1])/METRES_PER_PIXEL];
}
export function tiledNavClass(nav,x,z){
  if(!Number.isFinite(x)||!Number.isFinite(z))return BLOCKED;
  const i=Math.floor((x-nav.origin[0])/nav.cell),j=Math.floor((z-nav.origin[1])/nav.cell);
  return i<0||j<0||i>=nav.width||j>=nav.height?BLOCKED:nav.grid[j*nav.width+i];
}

const insideClip=(x,z,[l,n,r,s])=>x>=l&&x<=r&&z>=n&&z<=s;
export function tiledFootFree(nav,x,z){
 return tiledNavClass(nav,x,z)!==BLOCKED&&!(nav.dormClips??[]).some(c=>insideClip(x,z,c.box));
}
export function tiledShellClear(nav,a,b){
 const dx=b[0]-a[0],dz=b[1]-a[1];
 for(const {box,fullFootprint} of nav.dormClips??[]){
  const [l,n,r,s]=box;
  if(Math.max(a[0],b[0])<l||Math.min(a[0],b[0])>r||Math.max(a[1],b[1])<n||Math.min(a[1],b[1])>s)continue;
  // An existing actor may already stand in the surveyed sliver. Let
  // them move out towards either open side, without moving the saved feet.
  if(insideClip(a[0],a[1],box)){
   if(fullFootprint){
    // An actor inside a sliver can slide parallel to its nearest real face or
    // step out of it. It cannot cut through the block towards the far side.
    const depth=Math.min(a[0]-l,r-a[0],a[1]-n,s-a[1]),near=depth+1e-8;
    if((a[0]-l<=near&&dx<=0)||(r-a[0]<=near&&dx>=0)||
       (a[1]-n<=near&&dz<=0)||(s-a[1]<=near&&dz>=0))continue;
    return false;
   }
   if(b[0]>r||b[1]>s||(dx>=0&&dz>=0))continue;
   return false;
  }
  const ax=dx===0?[-Infinity,Infinity]:[(l-a[0])/dx,(r-a[0])/dx];
  const az=dz===0?[-Infinity,Infinity]:[(n-a[1])/dz,(s-a[1])/dz];
  if(Math.max(0,Math.min(...ax),Math.min(...az))<=Math.min(1,Math.max(...ax),Math.max(...az)))return false;
 }
 return true;
}
export function tiledSubcellRoute(nav,start,route){
 const result=[];let prev=start;
 for(const next of route){
  if(!tiledShellClear(nav,prev,next)){
   const pivots=(nav.dormClips??[]).filter(c=>!tiledShellClear({dormClips:[c]},prev,next))
    .flatMap(c=>c.turns??[c.turn]).filter(p=>tiledLineClear(nav,prev,p)&&tiledLineClear(nav,p,next));
   if(!pivots.length)return null;
   const length=p=>Math.hypot(p[0]-prev[0],p[1]-prev[1])+Math.hypot(next[0]-p[0],next[1]-p[1]);
   result.push(pivots.reduce((best,p)=>length(p)<length(best)?p:best));
  }
  result.push(next);prev=next;
 }
 return result;
}
// Amanatides-Woo traversal with closed boundary/corner checks. Unlike point
// sampling this detects a blocked cell even if the route only grazes its corner.
export function tiledLineClear(nav,a,b,requireFast=false){
  if(!tiledShellClear(nav,a,b))return false;
  const allowed=(x,z)=>x>=0&&z>=0&&x<nav.width&&z<nav.height&&nav.grid[z*nav.width+x]<(requireFast?SLOW:BLOCKED);
  const x0=(a[0]-nav.origin[0])/nav.cell,z0=(a[1]-nav.origin[1])/nav.cell;
  const x1=(b[0]-nav.origin[0])/nav.cell,z1=(b[1]-nav.origin[1])/nav.cell;
  if(![x0,z0,x1,z1].every(Number.isFinite))return false;
  let x=Math.floor(x0),z=Math.floor(z0);
  const tx=Math.floor(x1),tz=Math.floor(z1),dx=x1-x0,dz=z1-z0;
  const ix=Math.sign(dx),iz=Math.sign(dz),sx=ix?1/Math.abs(dx):Infinity,sz=iz?1/Math.abs(dz):Infinity;
  const crossX=!ix&&Math.abs(x0-Math.round(x0))<1e-10;
  const crossZ=!iz&&Math.abs(z0-Math.round(z0))<1e-10;
  const safe=(i,j)=>allowed(i,j)&&(!crossX||allowed(i-1,j))&&(!crossZ||allowed(i,j-1))&&
   (!crossX||!crossZ||allowed(i-1,j-1));
  let nx=ix?((ix>0?x+1:x)-x0)/dx:Infinity,nz=iz?((iz>0?z+1:z)-z0)/dz:Infinity;
  if(!safe(x,z)||!safe(tx,tz))return false;
  while(x!==tx||z!==tz){
    const stepX=x===tx?Infinity:nx,stepZ=z===tz?Infinity:nz;
    if(Math.abs(stepX-stepZ)<=1e-12){
      if(!safe(x+ix,z)||!safe(x,z+iz))return false;
      x+=ix;z+=iz;nx+=sx;nz+=sz;
    }else if(stepX<stepZ){x+=ix;nx+=sx;}
    else {z+=iz;nz+=sz;}
    if(!safe(x,z))return false;
  }
  return true;
}

export function nearestTiledWalk(nav,x,z,maxRadius=20){
  if(tiledFootFree(nav,x,z))return [x,z];
  const i=Math.floor((x-nav.origin[0])/nav.cell),j=Math.floor((z-nav.origin[1])/nav.cell);
  let best=null,score=Infinity;
  for(let dz=-maxRadius;dz<=maxRadius;dz++)for(let dx=-maxRadius;dx<=maxRadius;dx++){
    const a=i+dx,b=j+dz;
    if(a<0||b<0||a>=nav.width||b>=nav.height||nav.grid[b*nav.width+a]===BLOCKED)continue;
    const px=nav.origin[0]+(a+.5)*nav.cell,pz=nav.origin[1]+(b+.5)*nav.cell;
    if(!tiledFootFree(nav,px,pz))continue;
    const d=(px-x)**2+(pz-z)**2;
    if(d<score){best=[px,pz];score=d;}
  }
  return best;
}
