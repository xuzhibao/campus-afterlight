// R39, eastern gallery. In the plan the old brackets sit high on the grey
// wall. Its raised footprint ends 37–39 plan pixels north of the cloth feet.
// Keep those three exact registrations and carry each rod on two iron posts.
import {structureKit,chamfer,mat} from './tiled-structure-kit.js';
import {R277_MATERIAL} from './tiled-light.js';

const banners=new Map([
  // gid, trimmed foot (x,z), fold, drift, sag
  [705,[15147,2170,1511, .86, .29,.084]], // leaf
  [706,[15148,2273,1511,1.13,-.61,.136]], // wave
  [707,[15149,2387,1509, .97, .73,.109]], // module
]);

export function eastBanner(p){
  const spec=banners.get(p.id);
  if(!spec||p.sourceLayerId!==83||p.role!=='prop'||p.source?.file!=='art/source/r39_gallery_banners.png')return false;
  const [gid,x,z]=spec,[l,t,w,h]=p.pixelRect;
  return p.source.gid===gid&&p.footPx[0]===x&&p.footPx[1]===z&&
    l===x-19&&t===z-33&&w===38&&h===33&&p.crop[2]===w&&p.crop[3]===h;
}

// Colour from the actual layer-82 rod (#702–704), its clamp and single
// brass pin. No baked wall shadow is carried on the raised construction.
function palette([x,z]){
  const chip=(i,j)=>[x+i+.5,z+j+.5,x+i+.5,z+j+.5];
  return {
    iron:chip(4,-89),cap:chip(6,-90),collar:chip(9,-90),pin:chip(10,-90),
    seam:chip(35,-82),mortar:[2216.5,1590.5,2216.5,1590.5],
    blue:[2337,1571,2346,1578],ash:[2217,1587,2226,1594]
  };
}

const loops=[3,18,35],railY=4.25,railZ=.63;
const along=u=>(u-19)*.455;
function frame(kit,p,feet){
  const {slab,box,bar}=kit,{metal,stone}=mat;
  const [cx,cz]=p.footPx;
  for(const side of [-1,1]){
    const x=9.7*side;
    const chip=(p.id+side)%3===0?.97:.52;
    slab(chamfer(x-2.12,-3.6,x+2.12,3,chip),0,.158,'mortar',stone,side<0?'blue':'ash',false);
    feet.push([cx+x-2.12,cz-3.6,cx+x+2.12,cz+3]);
    slab(chamfer(x-1.44,-2.89,x+1.44,2,.39),.158,.24,'iron',metal,'cap');
    for(const z of [-2.41,1.48])box(x-.25,z-.25,x+.25,z+.25,.24,.318,'collar',metal,'pin');
    box(x-.8,-1.15,x+.8,.91,.24,.42,'iron',metal,'collar');
    box(x-.415,-.52,x+.415,.31,.41,4.42,'iron',metal,'cap');
    bar([x,-2.62,.25],[x,-.36,1.01],.095,.084,'iron');
    bar([x,1.55,.26],[x,.18,.74],.085,.075,'collar');
    const cuff=.54+.14*((p.id+side)%3);
    box(x-.51,-.61,x+.51,.41,cuff,cuff+.105,'collar',metal,'cap');
    box(x-.59,-.72,x+.59,1.06,4.087,4.389,'collar',metal,'cap');
    box(x-.23,1.06,x+.23,1.19,4.21,4.305,'pin',metal);
  }
  bar([-10.98,railZ,railY],[10.98,railZ,railY],.145,.148,'iron');
  for(const side of [-1,1]){
    const x=10.77*side;
    box(x-.18,.152,x+.18,1.105,4.155,4.345,'cap',metal);
  }
  // The sling eyes wrap both sides of the rod. The free edge dips between
  // eyes; the stitched tabs continue into the top of the cloth.
  for(const u of loops){
    const x=along(u);
    box(x-.37,.105,x+.37,1.15,4.024,4.365,'collar',metal,'cap');
    box(x-.16,1.15,x+.16,1.26,4.077,4.143,'pin',metal);
  }
}

// Common R39 alpha contour in texels, including the right-hand tear and
// the three loose threads. The last coordinate is the depth of a pleat.
// The cropped mesh is also the real shadow caster, right down to the hem.
const columns=[
  [0,30,-.33],[1,29,-.52],[3,29,-.83],[7,29,.48],[9,30,.76],
  [12,31,.42],[16,32,.13],[17,31,.08],[18,30,.06],[22,31,.26],
  [24,32,.55],[25,31,.68],[27,30,.82],[30,32,.19],[31,33,-.48],
  [32,32,-.75],[35,31,-.34],[37,31,.26],[38,0,.36]
];
const rows=[0,4,12,21,27,29,30,31,32,33];

function cloth(front,back,p,image){
  const [,,,fold,drift,slack]=banners.get(p.id);
  const [l,t]=p.pixelRect,[a,b]=p.crop,linen=R277_MATERIAL.linen;
  const knot=([u,,pleat],v)=>{
    const f=v/33,span=u<=18?(u-3)/15:(u-18)/17;
    const dip=span<0?-1.4*span:span>1?1.4*(span-1):4*span*(1-span);
    const x=along(u)+drift*f*f;
    const y=4.12-.091*v-slack*dip*(1-.26*f)+.055*f*f*pleat;
    const z=railZ+f*(fold*pleat*(2.25-f)+.37*f+slack*dip*2);
    return {u,v,front:[x,z+.054,y],back:[x,z-.054,y],
      dye:[(l+u)/2816,(t+v)/3840],reverse:[(a+u)/image.width,(b+v)/image.height]};
  };
  const grid=columns.map(col=>rows.map(v=>knot(col,v))),hem=new Map();
  // Match the final R107 seam overpaint on the face and let the R39 dye
  // show through in reverse on the back. The two weaves are 21.6 mm apart.
  function triangle(i,j,k){
    front.face([i.front,j.front,k.front],null,linen,[i.dye,j.dye,k.dye]);
    back.face([k.back,j.back,i.back],null,linen,[k.reverse,j.reverse,i.reverse]);
  }
  for(let i=0;i<columns.length-1;i++)for(let j=0;j<rows.length-1;j++){
    const [x,end]=columns[i],y=rows[j];
    if(y>=end||x===37&&y>=12&&y<27)continue;
    const A=grid[i][j],B=grid[i][j+1],C=grid[i+1][j+1],D=grid[i+1][j];
    triangle(A,B,C);triangle(A,C,D);
    for(const [s,e] of [[A,B],[B,C],[C,D],[D,A]]){
      const key=(s,e)=>[s.u,s.v,e.u,e.v].join(':');
      if(!hem.delete(key(e,s)))hem.set(key(s,e),[s,e]);
    }
  }
  for(const [s,e] of hem.values())front.face([e.front,s.front,s.back,e.back],'seam',linen);
}

export function makeEastBanners(world,north,sprites,images){
  const groups=[],feet=[],fixtures=[],lifted=new Set(),stats={members:0};
  for(const p of sprites){
    if(!eastBanner(p)||!images[p.file])continue;
    const local=(x,z)=>world(p.footPx[0]+x,p.footPx[1]+z),page=images[p.file];
    const front=structureKit(local,north,palette(p.authoredFootPx),2816,3840,stats);
    const back=structureKit(local,p.file,{},page.width,page.height,stats);
    const pads=[];
    frame(front,p,pads);
    cloth(front,back,p,page);
    const name=k=>'r277-gallery-banner-'+p.id+'-'+k;
    const meshes=[...front.groups(name),...back.groups(k=>name(k)+'-reverse')];
    groups.push(...meshes);feet.push(...pads);
    fixtures.push({sprite:p,groups:meshes,pads});
    lifted.add(p);
  }
  return {groups,feet,lifted,fixtures,stats};
}
