// R277, terrain_01, top three texel rows of tile row 3. In the first
// walkable row the ground donor still begins with the matte. Preserve the
// exposed R194 lecture theatre (#1121) strokes at native resolution. The donor
// runs are registered to those exact positions, not a colour-key operation.
import {R277_MATERIAL} from './tiled-light.js';
import {rng} from './tiled-verge-mesh.js';
import {THEATRE_TURF} from './tiled-north-lawn-registration.js';

const left=66,right=2746;
const {sin,cos,PI}=Math;

export function makeNorthLip(worldFromPixel,ground){
 const pos=[],normal=[],uv=[],idx=[],random=rng(0xd2b597);
 // Coordinates are native x, survey y and height above the lawn in metres.
 function face(points,donor){
  const vertices=points.map(([u,v,h])=>{
   const [x,z]=worldFromPixel(u,v);
   return [x,3+h,z];
  });
  const [p,q,r]=vertices,a=q.map((x,i)=>x-p[i]),b=r.map((x,i)=>x-p[i]);
  const n=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const length=Math.hypot(...n),base=pos.length/3;
  for(const [i,v] of vertices.entries()){
   const [u,w]=typeof donor==='function'?donor(points[i]):donor;
   pos.push(...v);normal.push(n[0]/length,n[1]/length,n[2]/length);
   uv.push(u/2816,w/3840);
  }
  for(let i=2;i<vertices.length;i++)idx.push(base,base+i-1,base+i);
 }

 // Mirror only live grass from the four rows beyond the paint edge. The
 // last course is nearly flush with the original floor; keep the curtain
 // seated when viewed from the theatre looking north as well as in reverse.
 const h=y=>.043-(y-96)*.012;
 for(const [i,marks] of THEATRE_TURF.entries()){
  const y=96+i;
  let x=left;
  for(const [end,donors] of [...marks,[right,[]]]){
   face([[x,y,h(y)],[x,y+1,h(y+1)],[end,y+1,h(y+1)],[end,y,h(y)]],
    ([u,v])=>[u,199-v]);
   x=end;
   // Rebase the theatre's 228 authored marks on grass. Their original
   // near-black base would otherwise survive as four isolated ink strokes.
   for(const [u,v] of donors){
    face([[x,y,h(y)],[x,y+1,h(y+1)],[x+1,y+1,h(y+1)],[x+1,y,h(y)]],[u+.5,v+.5]);
    x++;
   }
  }
 }

 // The broken turf returns into the old bank, not an upright kerb. Give
 // each section a different toe and ridge so no new straight line replaces
 // the old one. The darker shoulder, leaves and limestone take pigments
 // from the north lawn and the steps of its neighbouring lecture theatre.
 function section(x){
  const d=26+7.6*sin(x*.049)+5.2*cos(x*.11)+random()*4;
  return [[x,96-d,.009],[x,96-d*.67,.19+.055*random()],
   [x,96-d*.24,.09+.03*random()],[x,96,.043]];
 }
 const lawn=([x,z])=>[x,196-z];
 const dark=[400.5,192.5],leaf=[1424.5,112.5],tip=[1320.5,168.5],dry=[710.5,135.5];
 function rosette(x,z,grade){
  const phase=random()*PI*2,size=.28+random()*.32;
  const foot=[x,z,grade-.056],fan=3+Math.floor(random()*3);
  for(let i=0;i<fan;i++){
   const a=phase+2.4*i,c=cos(a),s=sin(a),l=size*(3+random()*2.8),w=l*.2;
   const p=(r,t,h)=>[x+r*c-t*s,z+r*s+t*c,grade+h];
   const rib=p(.54*l,0,size*.73),end=p(l,w*.18,size*(.22+random()*.62));
   const L=p(.47*l,-w,size*.44),R=p(.51*l,w*.7,size*.52);
   face([foot,rib,L],dark);face([foot,R,rib],leaf);
   face([rib,end,L],leaf);face([rib,R,end],i===0&&fan===4?dry:tip);
  }
 }
 // A discontinuous run of displaced steps. Five-sided chips, shallow
 // settlement and dark buried returns leave openings for the grass.
 function flag(x,z,w,d,grade){
  const twist=(random()-.5)*1.9,sink=(random()-.5)*.09,chip=.8+random()*1.5;
  const p=(u,v)=>[x+u*w,z+v*d+u*twist,grade+sink*u+v*.043];
  const slab=[p(-.5,-.5),p(-.5,.5),p(.5-chip/w,.5),p(.5,.13),p(.5,-.5)];
  const low=slab.map(([x,z])=>[x,z,.008]);
  const bevel=slab.map(([u,v,h])=>[x+(u-x)*.91,z+(v-z)*.82,h+.04]);
  const surface=([u,v])=>[557.5+u-x,191+v-z];
  face(bevel,surface);
  for(let i=0;i<5;i++){
   const j=(i+1)%5;
   face([slab[i],slab[j],bevel[j],bevel[i]],i===0||i===4?[560.5,195.5]:[558.5,188.5]);
   face([slab[j],slab[i],low[i],low[j]],[554.5,187.5]);
  }
 }
 let a=section(left);
 while(a[0][0]<right){
  const b=section(Math.min(right,a[0][0]+6+random()*6));
  for(let i=0;i<3;i++){
   face([a[i],a[i+1],b[i+1]],lawn);
   face([a[i],b[i+1],b[i]],lawn);
  }
  // The centre of the common ridge is exactly on the two adjoining
  // triangles. Sink stems a few centimetres through that point.
  const [x,z,h]=a[1].map((v,i)=>(v+b[1][i])*.5);
  const width=b[0][0]-a[0][0],wet=sin(x*.071)+cos(x*.024);
  if(width>=6&&wet>.54&&random()>.19){
   flag(x,z,width-.44,3+random()*2,h+.026+random()*.073);
  }else if(width>=6&&random()<.75)rosette(x,z,h);
  a=b;
 }
 return {name:'r277-north-lawn-lip',tiledAsset:ground,tiledView:'angled',tiledMaterial:R277_MATERIAL.ground,
  tiledTextureMode:2,tiledCastShadow:false,color:[1,1,1],pos:new Float32Array(pos),
  normal:new Float32Array(normal),uv:new Float32Array(uv),idx:new Uint32Array(idx)};
}
