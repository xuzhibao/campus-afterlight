// Local walking geometry for the one open study floor. Furniture extents are
// taken while the room is meshed, so a route and its floor plan use the same solids.
export const DORM_BODY_RADIUS=.38;
const clip=(u,v,lo,hi)=>{
 if(Math.abs(v)<1e-10)return u>=lo&&u<=hi?[-Infinity,Infinity]:null;
 const a=(lo-u)/v,b=(hi-u)/v;return [Math.min(a,b),Math.max(a,b)];
};
const inside=(p,b)=>p[0]>=b[0]&&p[0]<=b[2]&&p[1]>=b[1]&&p[1]<=b[3];
const r=DORM_BODY_RADIUS,extra=.025;
const hull=o=>[o.x-o.w/2-r,o.z-o.d/2-r,o.x+o.w/2+r,o.z+o.d/2+r];
const bounds=s=>s.walkBounds??[s.centerX-s.width/2+.6,s.centerZ-s.depth/2+.6,s.centerX+s.width/2-.6,s.centerZ+s.depth/2-.6];
export function roomSegmentBlocked(a,b,rect){
 const x=clip(a[0],b[0]-a[0],rect[0],rect[2]),z=clip(a[1],b[1]-a[1],rect[1],rect[3]);
 return !!x&&!!z&&Math.max(0,x[0],z[0])<=Math.min(1,x[1],z[1]);
}
const d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
export function fitDormFloor(scene){
 const x=scene.centerX,z=scene.centerZ;
 scene.walkBounds=[x-9+r,z-6+r,x+6-r,z+6-r];
 scene.obstacles=[...scene.furnitureFootprints,
  {id:'study-outside',x:x-6,z:z+5,w:6,d:2},
  ...scene.wallSegments.slice(0,2).map(([x0,z0,x1,z1],i)=>({id:'hall-wall-'+i,x:(x0+x1)/2,z:(z0+z1)/2,w:Math.abs(x1-x0)+.24,d:Math.abs(z1-z0)}))];
 return scene;
}
export function canStandOnDormFloor(scene,x,z){
 const p=[x,z];return inside(p,bounds(scene))&&!scene.obstacles.some(o=>inside(p,hull(o)));
}
export function dormFloorRoute(s,from,to){
 const edges=s.obstacles.map(hull),room=bounds(s);
 const valid=p=>inside(p,room)&&!edges.some(rect=>inside(p,rect));
 const visible=(a,b)=>!edges.some(rect=>roomSegmentBlocked(a,b,rect));
 if(!valid(from)||!valid(to))return null;
 if(visible(from,to))return [to];
 // For an axis-aligned footprint, a shortest clear route turns at an exposed
 // corner. Round outward slightly so the actor can walk it without grazing.
 const points=[from,to];
 for(const [w,n,e,south] of edges){
  for(const x of [w-extra,e+extra])for(const z of [n-extra,south+extra]){
   if(valid([x,z]))points.push([x,z]);
  }
 }
 const cost=new Float64Array(points.length).fill(Infinity),parent=new Int16Array(points.length).fill(-1),used=new Uint8Array(points.length);
 cost[0]=0;
 while(true){
  let i=-1,min=Infinity;
  for(let k=0;k<points.length;k++)if(!used[k]&&cost[k]<min){i=k;min=cost[k];}
  if(i<0)return null;
  if(i===1){const path=[];while(i!==0){path.push(points[i]);i=parent[i];}return path.reverse();}
  used[i]=1;
  for(let j=0;j<points.length;j++){
   if(used[j])continue;const next=min+d(points[i],points[j]);
   if(next<cost[j]&&visible(points[i],points[j])){cost[j]=next;parent[j]=i;}
  }
 }
}
export function approachDormProp(scene,player,prop,reach){
 const from=[player.x,player.z],center=[prop.x,prop.z];
 if(d(from,center)<=reach)return [];
 if(prop.kind==='exit'){
  const route=dormFloorRoute(scene,from,center);if(route)return route;
 }
 // The original E point can sit inside a 3-D wardrobe. Stop on a walkable
 // side within real interaction reach, never on the furniture.
 let shortest=null,best=Infinity;
 for(let i=0;i<12;i++){
  const a=i*Math.PI/6,goal=[prop.x+Math.sin(a)*reach*.82,prop.z+Math.cos(a)*reach*.82];
  const path=dormFloorRoute(scene,from,goal);if(!path)continue;
  let cost=0,prev=from;for(const p of path){cost+=d(prev,p);prev=p;}
  if(cost<best){best=cost;shortest=path;}
 }
 return shortest;
}
// Orthographic sightline from 08's actual outside tread to the camera. Sample
// just the gable breaks; on each roof plane the height/slope ratio is monotone.
export function pitchToSeeDormTread(tread,frontBuilding,yaw,pitch){
 const [x,y,z]=tread,[x0,z0,x1,z1]=frontBuilding.bounds,dx=Math.sin(yaw),dz=Math.cos(yaw);
 if(dz<=0)return null;
 const rx=clip(x,dx,x0,x1),rz=clip(z,dz,z0,z1);
 if(!rx||!rz)return null;
 const near=Math.max(0,rx[0],rz[0]),far=Math.min(rx[1],rz[1]);
 if(near<=0||near>far)return null;
 const mid=(z0+z1)/2,ridge=(mid-z)/dz;
 const distances=[near,far];if(ridge>near&&ridge<far)distances.push(ridge);
 let sight=0;
 for(const t of distances){
  const roof=3+frontBuilding.h+(frontBuilding.roofShape==='gable-ridge-x'?frontBuilding.ridgeWorld*(1-Math.abs(z+t*dz-mid)/((z1-z0)/2)):0);
  sight=Math.max(sight,Math.atan2(roof-y,t));
 }
 // Small lift above the silhouette leaves a sliver of ground below the tread.
 return pitch<sight?sight+2*Math.PI/180:null;
}
