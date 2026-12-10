// The R45 pedestrian route is signed twice in the pavement. These two flush
// castings keep the tile artist's exact 07B masks and east-lane positions.
// The larger board on the verge (#736) stays in the plan; it has no surveyed
// solid footprint. Do not add a pole, entrance, interaction or nav obstacle.
export const EAST_STREET_PLATES=Object.freeze([
 Object.freeze({sourceId:737,layerId:95,gid:15174,origin:[2552,3642],bearing:'south'}),
 Object.freeze({sourceId:738,layerId:95,gid:15175,origin:[2499,3776],bearing:'west'}),
]);
// Bit n is the n-th pixel from the left in one source tile. Kept separately
// so the south and west stencils cannot get a screen-relative/shared arrow.
const ink={
 737:[0x0,0x0,0x0,0x0,0xc00000,0xc00000,0xc03770,0xc05450,0xc03250,0x2c85250,0x7dc3270,0x3f80000,0x1f00000,0xe00000,0x400000,0x0,0x0],
 738:[0x0,0x0,0x0,0x100,0x380,0x1c0,0xddc0e0,0x1514070,0xc94fe0,0x1494ff0,0xc9c0e0,0x1c0,0x380,0x100,0x0,0x0,0x0],
};
const pigments={
 // Donors from the two castings and #736's ironwork, original R45 pigments.
 socket:[2645,3381],patina:[2606,3399],enamel:[2608,3384],iron:[2604,3380],
 lip:[2557,3643],nickel:[2605,3380],bronze:[2609,3385],
 brass:[2574,3649],rubbed:[2634,3391],slate:[2604,3380], oxide:[2643,3410],
};
const W=2816,H=3840,stamp=.026,panel=.015;
const outline=(l,n,r,s,c)=>[[l+c,n],[l,n+c],[l,s-c],[l+c,s],[r-c,s],[r,s-c],[r,n+c],[r-c,n]];
export function makeDorm07StreetPlates(worldFromPixel,northAsset){
 const positions=[],normals=[],uv=[],indices=[];
 for(const p of EAST_STREET_PLATES){
  const [ox,oz]=p.origin, inkRows=ink[p.sourceId],B=(x,y)=>((inkRows[y]??0)>>>x)&1;
  // The east path drains toward the turf; the bend is pressed into the old
  // cross street. Five millimetres of fall, never enough to form a step.
  const fall=(x,z)=>(p.bearing==='south'?z/17:x/30)*.005;
  const vert=(xy,h)=>{const [x,z]=worldFromPixel(ox+xy[0],oz+xy[1]);return [x,3+h+fall(...xy),z]};
  function face(points,pigment){
   const vs=points.map(([x,z,h])=>vert([x,z],h)),a=vs[0],b=vs[1].map((v,i)=>v-a[i]),c=vs[2].map((v,i)=>v-a[i]);
   const n=[b[1]*c[2]-b[2]*c[1],b[2]*c[0]-b[0]*c[2],b[0]*c[1]-b[1]*c[0]],d=Math.hypot(...n);
   if(d<1e-12)return;const norm=n.map(v=>v/d),from=positions.length/3,sw=pigments[pigment];
   for(const q of vs){positions.push(...q);normals.push(...norm);uv.push((sw[0]+.5)/W,(sw[1]+.5)/H)}
   for(let i=1;i<vs.length-1;i++)indices.push(from,from+i,from+i+1);
  }
  const top=(pts,h,col)=>face(pts.map(([x,z])=>[x,z,h]),col);
  const ring=(a,ha,b,hb,col)=>{for(let i=0;i<a.length;i++){const j=(i+1)%a.length;
   face([[...a[i],ha],[...a[j],ha],[...b[j],hb],[...b[i],hb]],typeof col==='string'?col:col[i]);}};
  const rect=(x,z,r,s)=>[[x,z],[x,s],[r,s],[r,z]];
  // Cast iron rebate: raised outer knuckle, darker inner bevel, old enamel
  // settled below it. All metal stays inside the authored 29 × 16 px plaque.
  const edge=outline(1,1,30,17,.93), rim=outline(1.36,1.36,29.64,16.64,.79),
    rebate=outline(2.04,2.04,28.96,15.96,.57), field=outline(2.34,2.34,28.66,15.66,.53);
  ring(edge,.004,rim,.030,['bronze','patina','socket','socket','socket','lip','nickel','lip']);
  ring(rim,.030,rebate,.030,['nickel','iron','bronze','bronze','lip','nickel','iron','lip']);
  ring(rebate,.030,field,panel,['patina','socket','socket','patina','iron','iron','iron','patina']);
  top(field,panel,'enamel');
  // Enamel that survives at the edges is duller. Old boot scrapes expose
  // the casting in short, discontinuous bands; neither plate gets a new
  // directional motif. Keep these scars within the inner rebate.
  const worn=p.bearing==='south'
   ?[[3.02,4.48,1.52,.34,'oxide'],[4.38,4.63,.64,.18,'oxide'],[3.15,12.9,2.36,.28,'patina'],
     [10.69,14.8,2.31,.20,'iron'],[20.15,3.18,2.11,.26,'patina'],[18.95,3.24,.64,.17,'slate'],
     [24.46,12.87,2.82,.32,'iron'],[6.77,5.19,3.55,.13,'slate']]
   :[[3.11,3.97,2.15,.46,'oxide'],[5.02,3.91,1.04,.29,'oxide'],[6.24,4.03,.73,.17,'patina'],
     [5.16,14.65,3.17,.28,'patina'],[11.1,12.74,1.58,.19,'iron'],[12.95,12.71,2.13,.16,'slate'],
     [22.46,14.84,4.13,.31,'oxide'],[22.34,14.23,1.14,.17,'patina'],[24.79,4.74,2.33,.21,'iron']];
  for(const [x,z,l,d,c] of worn)top([[x,z],[x+.19*l,z+d],[x+.64*l,z+d*1.3],[x+l,z+d*.82],[x+.7*l,z+.02]],panel+.0011,c);

  // Four countersunk studs. Hardware and its screwdriver slots sit below
  // the rim; two differently worn alloys share the same original bolt axes.
  for(const [index,[x,z]] of [[3.5,3.5],[27.5,3.5],[3.5,14.5],[27.5,14.5]].entries()){
   const big=outline(x-.47,z-.47,x+.47,z+.47,.17),inner=outline(x-.36,z-.36,x+.36,z+.36,.14);
   ring(big,panel+.0006,inner,.024,'socket');top(inner,.024,index===1?'nickel':'bronze');
   top(index%2?rect(x-.06,z-.24,x+.06,z+.24):rect(x-.24,z-.055,x+.24,z+.055),.0248,'patina');
  }
  // Extrude the underlying joined strokes: horizontal runs for their face,
  // side faces only around the perimeter, so letters never get a tile seam.
  for(let z=0;z<17;z++)for(let x=0;x<30;){
   if(!B(x,z)){x++;continue}
   const l=x;while(x<30&&B(x,z))x++;
   top(rect(l,z,x,z+1),stamp,(z===10||z===4)?'rubbed':'brass');
   for(let j=l;j<x;j++){
    for(const [nx,nz,a,b] of [[j,z-1,[j+1,z],[j,z]],[j-1,z,[j,z],[j,z+1]],
      [j,z+1,[j,z+1],[j+1,z+1]],[j+1,z,[j+1,z+1],[j+1,z]]]){
     if(nx>=0&&nx<30&&nz>=0&&nz<17&&B(nx,nz))continue;
     face([[...a,panel],[...b,panel],[...b,stamp],[...a,stamp]],'bronze');
    }
   }
  }
  // Nicks stop before the old lettering. They break the polished lip at
  // the south turn, where bicycles and shoes hit a different side.
  for(const [x,z,len] of (p.bearing==='south'?[[6.1,2.7,.87],[23.8,15.04,1.64]]:[[4.46,14.94,1.39],[22.6,2.54,.82]]))
   top([[x,z],[x+.31,z+.16],[x+len,z+.12]],panel+.0012,'iron');
 }
 return [{name:'r277-dorm07-cast-route-plates',pos:new Float32Array(positions),normal:new Float32Array(normals),
  uv:new Float32Array(uv),idx:new Uint32Array(indices),color:[1,1,1],tiledView:'angled',
  tiledAsset:northAsset,tiledTextureMode:2,tiledMaterial:4,tiledCastShadow:true}];
}
