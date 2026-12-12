// One pigment sheet and two material passes per edge. Only the relief
// pass contributes to the static shadow map. No hit IDs enter this mesh.
import {R277_MATERIAL as MAT} from './tiled-light.js';
export const SOUTH_VERGE_ART='art/look/south-verge.png';
const names='silt clay moss sage grass earth slate haze oldbrick coping stone bark leaf sunleaf distant rush glass iron timber furrow farrock'.split(' ');
const pigments=new Map(names.map((s,i)=>[s,i]));
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const add=(a,b)=>a.map((v,i)=>v+b[i]);
const unit=(v)=>{const m=Math.hypot(...v);return v.map(x=>x/m)};
export function rng(seed){let s=seed;return ()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296)}
export function vergeMesh(side,tint){
 const bins=new Map();
 function face(points,pig,shadow=false,flip=0){
  const key=shadow?'relief':'earth';
  if(!bins.has(key))bins.set(key,{p:[],n:[],u:[],i:[],c:[]});
  const g=bins.get(key),base=g.p.length/3,k=pigments.get(pig);
  const x=(k%8)*64,y=Math.floor(k/8)*64;
  const xmin=(x+.5)/512,xmax=(x+63.5)/512,ymin=(y+.5)/192,ymax=(y+63.5)/192;
  let uv=[[xmin,ymin],[xmin,ymax],[xmax,ymax],[xmax,ymin]];
  if(flip&1)uv=uv.map(([u,v])=>[xmin+xmax-u,v]);
  if(flip&2)uv=uv.map(([u,v])=>[u,ymin+ymax-v]);
  const n=unit(cross(sub(points[1],points[0]),sub(points[2],points[0])));
  points.forEach((p,i)=>{g.p.push(...p);g.n.push(...n);g.u.push(...uv[i]);if(tint)g.c.push(...tint(pig,p,shadow));});
  g.i.push(base,base+1,base+2);if(points.length===4)g.i.push(base,base+2,base+3);
 }
 function cub(x,y,z,w,h,d,top,wall=top){
  const X=x+w/2,L=x-w/2,Z=z+d/2,N=z-d/2,Y=y+h;
  face([[L,Y,N],[L,Y,Z],[X,Y,Z],[X,Y,N]],top,true);
  face([[L,Y,Z],[L,y,Z],[X,y,Z],[X,Y,Z]],wall,true);
  face([[X,Y,N],[X,y,N],[L,y,N],[L,Y,N]],wall,true);
  face([[X,Y,Z],[X,y,Z],[X,y,N],[X,Y,N]],wall,true);
  face([[L,Y,N],[L,y,N],[L,y,Z],[L,Y,Z]],wall,true);
 }
 function limb(a,b,w,pig){
  const axis=unit(sub(b,a)),r=unit(cross(axis,Math.abs(axis[1])>.8?[1,0,0]:[0,1,0])),f=cross(axis,r);
  const corner=(at,s,v,scale)=>add(at,r.map((x,i)=>(x*s+f[i]*v)*w*scale/2));
  const sides=[[1,1],[-1,1],[-1,-1],[1,-1]],base=sides.map(([a1,b1])=>corner(a,a1,b1,1)),tip=sides.map(([a1,b1])=>corner(b,a1,b1,.66));
  for(let i=0;i<4;i++)face([base[i],base[(i+1)%4],tip[(i+1)%4],tip[i]],pig,true);
 }
 const meshes=()=>[...bins.entries()].map(([tag,g])=>({name:'r277-'+side+'-verge-'+tag,pos:new Float32Array(g.p),normal:new Float32Array(g.n),uv:new Float32Array(g.u),idx:new Uint32Array(g.i),color:tint?new Float32Array(g.c):[1,1,1],tiledAsset:SOUTH_VERGE_ART,tiledTextureMode:tint?3:2,tiledView:'angled',tiledCastShadow:tag==='relief',tiledMaterial:tag==='earth'?MAT.ground:MAT.wood}));
 return {face,cub,limb,meshes};
}
