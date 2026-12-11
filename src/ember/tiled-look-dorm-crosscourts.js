// Two authored layer-1 crosscourts: 02/04 radial limestone repair and 04/06 split-slate/brick.
// Geometry is recorded in native quarter pixels. The level ridgeline, collision and overhead map stay in Tiled.
import {CROSSCOURTS,COURT_STONES} from './tiled-dorm-crosscourt-registration.js';
export const CROSSCOURT_ART='art/look/r277-dorm-crosscourts.png';
export function makeDormCrosscourts(worldFromPixel){
 const positions=[],normals=[],texcoords=[],indices=[];
 for(const [zone,stones] of COURT_STONES.entries()){
  const [l,t,r,b]=CROSSCOURTS.bounds[zone],base=3,bed=.036;
  const face=points=>{
   const wp=points.map(([x,z,h])=>{const [wx,wz]=worldFromPixel(x+l,z+t);return [wx,base+h,wz]});
   const a=wp[0],aa=wp[1].map((v,i)=>v-a[i]),bb=wp[2].map((v,i)=>v-a[i]);
   const n=[aa[1]*bb[2]-aa[2]*bb[1],aa[2]*bb[0]-aa[0]*bb[2],aa[0]*bb[1]-aa[1]*bb[0]],length=Math.hypot(...n);
   if(length<1e-9)return;
   const first=positions.length/3;
   for(let i=0;i<points.length;i++){
    positions.push(...wp[i]);normals.push(n[0]/length,n[1]/length,n[2]/length);
    texcoords.push((points[i][0]+2)/512,(points[i][1]+2+40*zone)/80);
   }
   for(let j=1;j+1<points.length;j++)indices.push(first,first+j,first+j+1);
  };
  const W=r-l,H=b-t;face([[0,0,bed],[0,H,bed],[W,H,bed],[W,0,bed]]);
  for(const [mm,tilt,bearing,flat] of stones){
   const ring=[];for(let i=0;i<flat.length;i+=2)ring.push([flat[i]/4,flat[i+1]/4]);
   let signed=0;for(let i=0;i<ring.length;i++){const [x,z]=ring[i],[u,v]=ring[(i+1)%ring.length];signed+=x*v-z*u}
   if(signed>0)ring.reverse();
   const cx=ring.reduce((s,p)=>s+p[0],0)/ring.length,cz=ring.reduce((s,p)=>s+p[1],0)/ring.length;
   const heading=Math.PI*bearing/8,dx=Math.cos(heading),dz=Math.sin(heading),reach=Math.max(...ring.map(([x,z])=>Math.hypot(x-cx,z-cz)));
   const low=bed+.002,top=Math.max(low+.006,mm/1000),grade=tilt*.00072/Math.max(1,reach);
   // The short facet on each individually leaning flag catches light when the camera turns around.
   const cap=ring.map(([x,z])=>{
    const vx=x-cx,vz=z-cz,dist=Math.hypot(vx,vz),amount=Math.min(.25,Math.min(.65,.14+reach*.042)/Math.max(.1,dist));
    return [x-vx*amount,z-vz*amount,Math.max(low+.003,top+(dx*vx+dz*vz)*grade)];
   });
   for(let i=0;i<ring.length;i++){
    const j=(i+1)%ring.length;face([[cx,cz,top],cap[i],cap[j]]);face([cap[i],[...ring[i],low],[...ring[j],low],cap[j]]);
   }
  }
 }
 return {name:'r277-dorm-crosscourt-repairs',pos:new Float32Array(positions),normal:new Float32Array(normals),uv:new Float32Array(texcoords),idx:new Uint32Array(indices),color:[1,1,1],tiledAsset:CROSSCOURT_ART,tiledTextureMode:2,tiledView:'angled',tiledMaterial:1,tiledCastShadow:false};
}
