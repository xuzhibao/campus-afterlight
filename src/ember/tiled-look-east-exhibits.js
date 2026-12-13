// East gallery, R19 layer 43. The plan includes a painted shadow, frame and
// feet on each card. Only the printed sheets belong on the relief faces.
import {structureKit,chamfer,mat} from './tiled-structure-kit.js';

const exhibits = new Map([
  [576,[15046,2175.5,1580]], // pressed plant
  [577,[15047,2279.5,1585]], // waveform
  [578,[15048,2395.5,1575]], // modular sketch
  [579,[15049,2489.5,1584]], // torn sheet
  [580,[15050,2230.5,1577]], [581,[15050,2448.5,1576]],
]);

export function eastExhibit(p){
  const entry=exhibits.get(p.id);
  if(!entry||p.role!=='prop'||p.sourceLayerId!==43||p.source?.file!=='art/source/r19_east_gallery.png')return false;
  const [gid,x,z]=entry, [,,w,h]=p.crop;
  return p.source.gid===gid && p.footPx[0]===x && p.footPx[1]===z &&
    (gid===15050 ? w===45&&h===45 : w===81&&h===56);
}

// Armour and rim samples use opaque pixels inside each original sprite.
// The two lecterns share a GID but occupy different atlas rectangles.
function pigments([u,v],desk){
  const chips=desk ? {
    iron:[19,39], enamel:[22,21], shade:[20,19], zinc:[24,2], worn:[12,19],
    rim:[19,17], paper:[21,9], stain:[19,6]
  } : {
    iron:[36,41], enamel:[39,6], shade:[37,34], zinc:[40,2], worn:[37,8],
    rim:[62,40], paper:[23,23], stain:[44,22]
  };
  const rect=Object.fromEntries(Object.entries(chips).map(([key,[a,b]])=>{
    const x=u+a+.5,y=v+b+.5;
    return [key,[x,y,x,y]];
  }));
  // 59 x 25 board, 23 x 12 note. Exclude the original bevel and shadow.
  rect.print=desk ? [u+9,v+3,u+32,v+15] : [u+8,v+9,u+67,v+34];
  return rect;
}

// The original paving is visible beside the north-up exhibits. Reuse bare
// 10 x 8 flag faces, never the sprite or its shadow. No paving joins the
// separate plinths and all six settings remain on blocked row 49.
const stone={
  mortar:[2216.5,1590.5,2216.5,1590.5],
  blue:[2337,1571,2346,1578], ash:[2217,1587,2226,1594],
  lead:[2337,1563,2346,1570], lime:[2207,1587,2216,1594],
};
function plinth(kit,p,desk,feet){
  const [cx,cz]=p.footPx;
  const tiles=desk ? [0] : [-10,0,10];
  const colours=['blue','ash','lead','lime'];
  for(const [index,x] of tiles.entries()){
    const l=x-4.92,r=x+4.92,cut=(p.id+index)%3===0 ? 1.24 : .42;
    const ring=[[l+.35,-4],[l,-3.65],[l,3.4],[l+.6,4],[r-cut,4],[r,4-cut],[r,-3.65],[r-.35,-4]];
    kit.slab(ring,0,.105,'mortar',mat.stone,colours[(p.id+index)%4],false);
    feet.push([cx+l,cz-4,cx+r,cz+4]);
  }
}

function cabinet(kit,id){
  const {slab,box,bar,face}=kit,{metal,wood}=mat;
  const torn=id===579;
  const strip=(x,z,r,s,lo,hi,paint,top=paint)=>box(x,z,r,s,lo,hi,paint,metal,top);
  // Two independent cast shoes, two sockets and the rear knees. The
  // clear space under the case is open from both sides.
  for(const side of [-1,1]){
    const x=side*8.56;
    slab(chamfer(x-1.32,-3.22,x+1.32,2.76,.55),.105,.20,'iron',metal,'shade');
    strip(x-.79,-1.58,x+.79,.54,.2,.34,'enamel','worn');
    strip(x-.49,-1.12,x+.49,.13,.33,2.76,'shade');
    strip(x-.36,.12,x-.15,.17,.34,.93,'rim');
    for(const z of [-2.48,1.95])strip(x-.24,z-.24,x+.24,z+.24,.2,.254,'iron','worn');
    bar([x,-2.75,.21],[x,-.95,1.02],.103,.09,'iron');
    bar([x,-.89,.51],[x-side*2.72,-.89,.94],.09,.083,'enamel');
  }
  // Backing, rear channel and pressed ribs. The worn back remains visible
  // at 135/225 degrees; the paper only faces the courtyard to the south.
  strip(-10.31,-.48,10.31,.05,.87,2.765,'enamel');
  for(const y of [1.04,2.43])strip(-10.38,-.83,10.38,-.47,y,y+.126,'iron','worn');
  for(const x of [-4.69,-.14,4.41])strip(x,-.76,x+.28,-.46,1.165,2.424,'shade');
  for(const side of [-1,1]){
    const x=side*8.56;
    strip(x-.66,-1.21,x+.66,-.83,1.035,1.241,'iron','rim');
    strip(x-.66,-1.21,x+.66,-.83,2.40,2.606,'iron','rim');
    for(const y of [1.121,2.488])strip(x-.19,-1.35,x+.19,-1.2,y,y+.079,'worn');
  }
  // Match the 59:25 printed insert, including the chipped paper silhouette.
  const w=9.44,lo=1.015,hi=2.615;
  face([[-w,.117,hi],[-w,.117,lo],[w,.117,lo],[w,.117,hi]],'print',wood);
  strip(-10.42,-.53,10.42,.67,.807,.987,'iron','shade');
  strip(-9.85,.035,9.85,.38,.976,lo,'rim');
  strip(-10.39,-.21,10.39,.51,hi,2.78,'shade','worn');
  for(const side of [-1,1]){
    const x=side*(w+.43);
    strip(x-.43,-.54,x+.43,.46,lo,hi,'iron');
    strip(x-.34,.43,x+.34,.64,lo+.03,hi-.04,'enamel');
    for(const y of [1.08,2.466])strip(x-.18,.635,x+.18,.72,y,y+.079,'zinc');
  }
  // Four generations of repair on the same zinc rain hood. On #579 the
  // outer return is buckled down, leaving the seam and torn print exposed.
  const end=torn ? 5.82 : 10.81;
  const cap=(x,z)=>2.94-.034*z;
  slab(chamfer(-10.81,-1.55,end,1.88,.57),(_,z)=>cap(0,z)-.092,cap,'shade',metal,'worn');
  strip(-10.15,1.71,end-.56,1.93,2.742,2.865,'iron','zinc');
  for(const x of [-7.96,3.65])bar([x,-1.41,2.996],[x,1.78,2.887],.063,.044,'zinc');
  if(torn){
    const fall=(x,z)=>cap(x,z)-.046*(x-end);
    slab([[end,-1.06],[end,1.31],[9.87,1.67],[10.77,.66],[10.77,-.8]],
      (x,z)=>fall(x,z)-.089,fall,'iron',metal,'stain');
    bar([end,1.29,2.855],[9.93,1.71,2.681],.088,.066,'rim');
    bar([9.93,1.71,2.681],[10.28,1.35,2.38],.09,.057,'worn');
    // The lower edge pulled free with the paper. Keep the diagram on the
    // backing; this folded corner casts its own short shadow.
    face([[-6.86,.121,1.477],[-7.32,.73,1.305],[-5.99,.121,1.478]],'paper',wood);
  }else{
    const x=[-6.78,-1.83,5.1][id-576];
    slab(chamfer(x,-1.12,x+2.84,1.38,.25),(_,z)=>cap(0,z)-.009,(_,z)=>cap(0,z)+.031,'iron',metal,'rim');
    strip(x+.22,.655,x+1.64,.754,.852,.951,'worn');
  }
}

function lectern(kit,id){
  const {slab,box,face}=kit,{metal,wood}=mat;
  slab(chamfer(-2.8,-2.14,2.8,2.14,.55),.105,.232,'iron',metal,'worn');
  slab(chamfer(-2.24,-1.62,2.24,1.58,.41),.232,1.13,'enamel',metal);
  box(-1.55,1.566,1.55,1.76,.32,.975,'iron',metal);
  box(-1.33,1.734,1.33,1.805,.378,.92,'shade',metal);
  for(const x of [-1.72,1.72])box(x-.095,-1.71,x+.095,1.655,.237,1.08,'rim',metal);
  for(const y of [.44,.58,.72])box(-1.28,-1.82,1.28,-1.60,y,y+.058,'iron',metal,'rim');
  // Sloping writing surface, returned side rails and folded paper stop.
  const slope=lift=>(x,z)=>1.31-.089*z+lift;
  slab(chamfer(-3.52,-2.48,3.52,2.48,.45),slope(-.151),slope(0),'iron',metal,'rim');
  for(const x of [-3.14,3.14])box(x-.18,-2.14,x+.18,2.12,slope(0),slope(.043),'shade',metal,'zinc');
  box(-3.02,2.01,3.02,2.31,slope(-.008),slope(.078),'enamel',metal,'worn');
  const w=2.76,d=1.44;
  face([[-w,-d],[-w,d],[w,d],[w,-d]].map(([x,z])=>[x,z,slope(.009)(x,z)]),'print',wood);
  const x=id===580 ? -1.69 : .94;
  box(x,-1.65,x+.77,-1.13,slope(-.01),slope(.055),'shade',metal,'zinc');
}

export function makeEastExhibits(world,north,sprites,images){
  const groups=[],feet=[],fixtures=[],lifted=new Set(),stats={members:0};
  for(const p of sprites){
    if(!eastExhibit(p)||!images[p.file])continue;
    const local=(x,z)=>world(p.footPx[0]+x,p.footPx[1]+z),desk=p.source.gid===15050;
    const {width,height}=images[p.file];
    const body=structureKit(local,p.file,pigments(p.crop,desk),width,height,stats);
    const base=structureKit(local,north,stone,2816,3840,stats);
    const pads=[];
    plinth(base,p,desk,pads);
    if(desk)lectern(body,p.id);
    else cabinet(body,p.id);
    const name=k=>'r277-east-exhibit-'+p.id+'-'+k;
    const meshes=[...base.groups(name),...body.groups(name)];
    groups.push(...meshes);feet.push(...pads);
    fixtures.push({sprite:p,groups:meshes,pads});
    lifted.add(p);
  }
  return {groups,lifted,feet,fixtures,stats};
}
