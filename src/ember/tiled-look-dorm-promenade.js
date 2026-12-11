// R199 dual-door frontage folds onto the R251/R207 east walk. Stones sit on
// the source hardscape, their blocked/occupied edges remain entirely in TMX.
import {PROMENADE_RECORDS as rows,PROMENADE_REGISTRATION as reg} from './tiled-dorm-promenade-registration.js';
export {reg as DORM_PROMENADE};
export const DORM_PROMENADE_ART='art/look/r277-dorm-promenade.png';
const W=1024,H=128;
export function makeDormPromenade(worldFromPixel){
 const pos=[],normal=[],uv=[],indices=[];
 const uvAt=(zone,x,z)=>{
  const [left,top,right]=reg.bounds[zone];
  return zone?[(1+z-top)/W,(56+right-x)/H]:[(1+x-left)/W,(1+z-top)/H];
 };
 function face(zone,points){
  const vertices=points.map(([x,z,y])=>{const [wx,wz]=worldFromPixel(x,z);return [wx,3+y,wz]});
  const a=vertices[0],u=vertices[1].map((x,i)=>x-a[i]),v=vertices[2].map((x,i)=>x-a[i]);
  const nx=u[1]*v[2]-u[2]*v[1],ny=u[2]*v[0]-u[0]*v[2],nz=u[0]*v[1]-u[1]*v[0],len=Math.hypot(nx,ny,nz);
  const offset=pos.length/3;
  for(let i=0;i<points.length;i++){
   pos.push(...vertices[i]);normal.push(nx/len,ny/len,nz/len);uv.push(...uvAt(zone,points[i][0],points[i][1]))
  }
  for(let i=1;i<points.length-1;i++)indices.push(offset,offset+i,offset+i+1);
 }
 for(let zone=0;zone<rows.length;zone++){
  const [left,top,right,bottom]=reg.bounds[zone];
  // The bed's texture is transparent everywhere outside the registered
  // source paving, including the native numbers and the 07B cast inserts.
  face(zone,[[left,top,.009],[left,bottom,.009],[right,bottom,.009],[right,top,.009]]);
  for(const [qx,qz,qw,qh,height,damage,direction] of rows[zone]){
   const l=left+qx*.5,t=top+qz*.5,r=l+qw*.5,b=t+qh*.5,cx=(l+r)/2,cz=(t+b)/2;
   const cut=[.37,.66,1.42][damage>>2],corner=damage%4;
   const ring=[[l+.32,t],[l,t+.32],[l,b-.32],[l+.32,b],[r-.32,b],[r,b-.32],[r,t+.32],[r-.32,t]];
   if(corner===0){ring[0]=[l+cut,t];ring[1]=[l,t+cut*.76]}
   if(corner===1){ring[2]=[l,b-cut*.76];ring[3]=[l+cut,b]}
   if(corner===2){ring[4]=[r-cut,b];ring[5]=[r,b-cut*.76]}
   if(corner===3){ring[6]=[r,t+cut*.76];ring[7]=[r-cut,t]}
   // A worn apron is a single sloping plane with a shallow chipped arris.
   // Different flags retain 5–13 mm of relative lean; no high teeth, no
   // overpainting of the old door or invented step into the adjacent lawn.
   const dx=Math.cos(direction*Math.PI/4)*.0108/Math.max(2,r-l),
     dz=Math.sin(direction*Math.PI/4)*.0084/Math.max(2,b-t);
   const ht=([x,z])=>height/1000+(x-cx)*dx+(z-cz)*dz;
   const upper=ring.map(([x,z])=>[cx+(x-cx)*(1-.88/(r-l)),cz+(z-cz)*(1-.76/(b-t))]);
   const topRing=upper.map(p=>[...p,ht(p)]);
   face(zone,topRing);
   for(let i=0;i<ring.length;i++){
    const j=(i+1)%ring.length;face(zone,[topRing[i],[...ring[i],.014],[...ring[j],.014],topRing[j]]);
   }
  }
 }
 return {name:'r277-dorm-street-stone',pos:new Float32Array(pos),normal:new Float32Array(normal),
  uv:new Float32Array(uv),idx:new Uint32Array(indices),color:[1,1,1],
  tiledAsset:DORM_PROMENADE_ART,tiledView:'angled',tiledTextureMode:2,tiledMaterial:1,tiledCastShadow:false};
}
