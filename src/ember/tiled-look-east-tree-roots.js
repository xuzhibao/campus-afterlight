// R277 layer 3, east dorm promenade. The disconnected canopies have very
// different rectangles. The surveyed row ends on two opaque x2615/2616
// pixels; component 339 also carries a second stem at x2635/2636.
// Number, south edge, exposed root direction and spread on the low verge.
const plantings=[
 [315,3088, .32,1.0], [321,3136,1.81,.71], [325,3184,2.66,.94],
 [329,3232,-.86,1.08],[335,3280,1.18,.86], [339,3328,-2.46,1.18],
 [347,3376,-1.19,.83],[352,3424,2.43,.77], [354,3472, .18,1.14],
 [358,3520,-2.93,1.03],[365,3568, .94,.88],[370,3616,-1.44,1.07],
 [374,3664,2.18,.93],[376,3712,-.48,.84],[383,3760,-2.18,1.04],
];
const rows=new Map(plantings.map(([id,z,angle,spread])=>['canopy-component-'+id,{x:2616,z,angle,spread}]));
export const EAST_TWIN_ART='art/look/east-dorm-twin-canopy.png';
const twinId='canopy-component-339', secondRoot={x:2636,z:3324,angle:.94,spread:1.02};
export const EAST_TREE_TRUNK_ROWS=3;
export const EAST_TREE_SOIL_Y=3.018;
export const EAST_TREE_SEAM_Y=EAST_TREE_SOIL_Y+EAST_TREE_TRUNK_ROWS*.2*.84;
export function eastTreePlanting(item){
 if(item?.sourceLayerId!==3||item.role!=='canopy')return;
 return item.id===twinId&&item.eastStem===2?secondRoot:rows.get(item.id);
}

// #339 contains two separate trunks on one source card: the rear stem ended
// four image rows above ground and followed the near stem around the camera.
// The published extractions recompose pixel-perfect into the same native card.
export function eastTreeCrowns(item){
 if(item.id!==twinId||item.sourceLayerId!==3||item.role!=='canopy'||item.eastStem)return [item];
 return [{...item,eastStem:1,file:EAST_TWIN_ART,crop:[1,1,25,30],pixelRect:[2609,3298,25,30]},
         {...item,eastStem:2,file:EAST_TWIN_ART,crop:[32,1,29,36],pixelRect:[2628,3288,29,36]}];
}
function mesh(name,asset,material,shadow){
 const pos=[],normal=[],uv=[],idx=[];
 function face(points,pigment){
  const [a,b,c]=points,u=b.map((s,i)=>s-a[i]),v=c.map((s,i)=>s-a[i]);
  const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],m=Math.hypot(...n);
  const k=pos.length/3;
  for(const p of points){pos.push(...p);normal.push(...n.map(s=>s/m));uv.push((pigment[0]+.5)/2816,(pigment[1]+.5)/3840);}
  for(let i=1;i<points.length-1;i++)idx.push(k,k+i,k+i+1);
 }
 return {face,done:()=>({name,tiledAsset:asset,tiledView:'angled',tiledMaterial:material,tiledTextureMode:2,
  tiledCastShadow:shadow,color:[1,1,1],pos:new Float32Array(pos),normal:new Float32Array(normal),
  uv:new Float32Array(uv),idx:new Uint32Array(idx)})};
}

// Four native olive / loam hues in each old grass opening. Tiny, broken flecks
// around selected ridges leave the original ground visible between the roots.
const soilInk=[[2624,3475],[2613,3478],[2613,3522],[2624,3522],[2616,3575],[2617,3571]];
export function makeEastTreeRoots(items,worldFromPixel,northAsset,groundAsset){
 const bark=mesh('r277-east-tree-bark',northAsset,5,true),loam=mesh('r277-east-tree-earth',groundAsset,1,false);
 let count=0;
 for(const item of items){
  const row=eastTreePlanting(item);if(!row)continue;count++;
  const {x,z,angle,spread}=row;
  const P=(dx,dz,h)=>{const [wx,wz]=worldFromPixel(x+dx,z+dz);return [wx,3+h,wz];};
  // All four ink donors survive on the approved north plate of each of
  // these trees, including #383 where a later inlay crosses the next pixel.
  const inks=[[x-1,z-1],[x+1,z-3],[x-1,z-3],[x+1,z-2]];
  const ring=(cx,h,rx,rz,fall)=>Array.from({length:7},(_,i)=>{
   const a=i*2*Math.PI/7;
   return P(cx+rx*Math.cos(a),rz*Math.sin(a),h+(fall?Math.sin(a*2+angle)*fall:0));
  });
  const rings=[ring(0,.012,1.56,1.19,.004),ring(.08,.108,1.34,1.04,.025),
   ring(.39,.270,1.07,.98,.010),ring(1,EAST_TREE_SEAM_Y-3+.018,1.06,1.03,0)];
  for(let j=1;j<rings.length;j++)for(let i=0;i<7;i++){
   const k=(i+1)%7;
   bark.face([rings[j-1][i],rings[j][i],rings[j][k],rings[j-1][k]],inks[[1,3,2,0,2,3,1][i]]);
  }
  // Only the basal three rows were lifted off the flat card. The fixed,
  // slightly leaning collar meets the two remaining original shaft pixels.
  bark.face(rings.at(-1).toReversed(),inks[2]);
  const arms=[[angle,5.45*spread,1.0],[angle+2.41,3.55*spread,.78],
              [angle-1.88,2.58*spread,.64]];
  for(const [index,[a,len,w]] of arms.entries()){
   const along=Math.cos(a),down=Math.sin(a),bend=(index===0?.19:-.13)*spread;
   const at=(r,s,h)=>P(r*along-s*down,r*down+s*along,h);
   // Each tapered ridge disappears into unbroken turf at its toe.
   const cross=(r,c,wide,h)=>[at(r,c-wide,.009),at(r,c,h),at(r,c+wide,.009)];
   const q=cross(.73,0,w,index===0?.138:.107),m=cross(len*.54,bend,w*.62,index===0?.064:.048),
    end=at(len,bend*2,.008);
   bark.face([q[0],q[1],m[1],m[0]],inks[3]);
   bark.face([q[1],q[2],m[2],m[1]],inks[1]);
   bark.face([m[0],m[1],end],inks[2]);bark.face([m[1],m[2],end],inks[1]);
   if(index===2)continue;
   // Tucked into one lee side, not an ellipse painted around every tree.
   const toe=.62*len,side=w*.66;
   const crumbs=[[.05,.47,1.14,.63],[.43,.72,.61,.37],[.83,.28,.37,.22]];
   for(const [j,[advance,offset,grain,width]] of crumbs.entries()){
    const r=1.02+toe*advance,c=side+offset*spread;
    loam.face([at(r-grain,c,.008),at(r-grain*.27,c+width,.014),
      at(r+grain*.82,c+width*.38,.014),at(r+grain,c-.08,.008)],soilInk[(j+index+(z/48|0))%soilInk.length]);
   }
  }
 }
 return count?[bark.done(),loam.done()]:[];
}
