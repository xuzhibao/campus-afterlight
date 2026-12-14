import {structureKit,mat} from './tiled-structure-kit.js';
import {R277_MATERIAL} from './tiled-light.js';

// Original layer 3, part 2 of canopy 117. The packed strip contains three
// lobes, not a single tree 12.1 m tall. Trace the surviving rim pixels of
// rows 0–19, 20–44 and 45–71; the neighbouring atlas cuts stay independent.
const row=[
  {foot:[13.5,18.5],centre:[17,8],height:5.36,
   rim:[[11,1],[8,4],[7,7],[8,11],[10,15],[15,16],[19,16],[22,13],[25,9],[28,5],[26,2],[21,0],[16,0]]},
  {foot:[13.5,44.5],centre:[15,32],height:6.63,
   rim:[[13,20],[8,23],[3,24],[1,27],[0,31],[1,36],[3,39],[8,43],[12,44],[19,43],[25,41],[29,36],[31,31],[29,26],[27,23],[21,21],[17,20]]},
  {foot:[12.5,71.5],centre:[16,57],height:6.04,
   rim:[[13,45],[9,47],[5,49],[2,52],[2,55],[1,59],[3,63],[7,67],[11,69],[18,69],[21,68],[27,64],[29,61],[30,56],[30,53],[27,49],[24,47],[18,45]]},
];
const ripple=[.11,-.08,.24,-.21,.04,-.12,.16,.27,-.19,.12,-.28,.15,.03];

export function makeGalleryCanopy(world,sprites,images){
  const item=sprites.find(p=>p.id==='canopy-component-117-part-2'&&p.sourceLayerId===3&&
    p.sourceComponent==='canopy-component-117'&&p.source?.file==='art/canopies/canopy-117.png'&&
    p.role==='canopy'&&p.footPx[0]===1961.5&&p.footPx[1]===1451&&
    p.pixelRect[0]===1945&&p.pixelRect[1]===1379&&p.pixelRect[2]===33&&p.pixelRect[3]===72&&
    p.crop[2]===33&&p.crop[3]===72&&images[p.file]);
  if(!item)return;
  return shapeGrove(world,item,images,[[14,17],[13,18],[14,18]],middle);
}

function shapeGrove(world,item,images,[shade,bark,twig],sculpt){
  const [x,z]=item.pixelRect,[u,v]=item.crop,{width,height}=images[item.file];
  const chip=(i,j)=>[u+i+.5,v+j+.5,u+i+.5,v+j+.5];
  const kit=structureKit((a,b)=>world(x+a,z+b),item.file,
    {shade:chip(...shade),bark:chip(...bark),twig:chip(...twig)},width,height,{members:0});
  const tones=[];
  const surface=(a,b,c,uv)=>{
    const points=[a,b,c];
    kit.face(points.map(p=>p.pos),null,R277_MATERIAL.leaf,uv??points.map(p=>p.uv));
    for(const p of points)tones.push(p.light*.94,p.light,p.light*.96);
  };
  const roots=sculpt({kit,surface,u,v,width,height});
  const contacts=roots.map(([a,b])=>({...item,footPx:[x+a,z+b]}));
  // Solid cover retains the original local survivor trace. None of these
  // meshes are registered as building targets, markers or path blockers.
  const groups=kit.groups(k=>k===mat.wood?'r277-gallery-stems':'r277-gallery-crowns');
  const leaves=groups.find(g=>g.tiledMaterial===R277_MATERIAL.leaf);
  leaves.tiledTextureMode=3;
  leaves.color=new Float32Array(tones);
  return {item,groups,contacts};
}

function middle({kit,surface,u,v,width,height}){
  for(const [index,{foot:[fx,fz],centre:[cx,cz],height:H,rim}] of row.entries()){
    // Low, cool skirts turn up around the sunlit edge. The UVs do not
    // rotate with the camera and never step outside this part of the page.
    const vertex=(a,b,h,light,scale=.94)=>({
      pos:[a+.5,b+.5,h],light,
      uv:[(u+cx+(a-cx)*scale+.5)/width,(v+cz+(b-cz)*scale+.5)/height]
    });
    const level=(radius,y,amp,tone,phase)=>rim.map(([a,b],i)=>{
      const cut=ripple[(i+4*index+phase)%ripple.length];
      const r=radius===1?1:radius*(1+.36*cut);
      // A denser radial sample around the steep shoulder avoids
      // pulling a single row of texels all the way down a side.
      const scale=radius===.81 ? .68 : radius===.42 ? .70 : .94;
      return vertex(cx+(a-cx)*r,cz+(b-cz)*r,H*y+amp*cut,tone*(1+.26*cut),scale);
    });
    const rings=[level(.56,.44,.51,.64,0),level(1,.60,1,.86,2),
      level(.81,.81,1.18,.95,5),level(.42,.94,.77,1.04,7)];
    const underside=vertex(cx,cz,H*.41,.44),tip=vertex(cx,cz,H,1.06);
    for(let i=0;i<rim.length;i++){
      const j=(i+1)%rim.length;
      surface(underside,rings[0][j],rings[0][i]);
      for(let k=1;k<rings.length;k++){
        const bottom=rings[k-1],top=rings[k];
        surface(bottom[i],bottom[j],top[j]);
        surface(bottom[i],top[j],top[i]);
      }
      surface(tip,rings.at(-1)[i],rings.at(-1)[j]);
    }
    // Narrow stems on the existing slow verge. The original opaque necks
    // supply both the timber pigments and the contact coordinates.
    const bend=[fx+.46,fz-1.4,1.57],joint=[fx+.18,fz-3.6,2.19];
    kit.slab([[fx-.55,fz-.54],[fx-.55,fz+.42],[fx+.5,fz+.42],[fx+.5,fz-.54]],0,.36,'shade',mat.wood);
    kit.bar([fx,fz-.09,.22],bend,.21,.19,'bark',mat.wood);
    kit.bar(bend,joint,.18,.16,'twig',mat.wood);
    kit.bar(joint,[cx,cz,H*.58],.16,.14,'bark',mat.wood);
    for(const side of [-1,1]){
      const fork=[cx+side*4.6,cz+3,H*.57];
      kit.bar(bend,fork,.109,.102,side<0?'bark':'twig',mat.wood);
    }
  }
  return row.map(tree=>tree.foot);
}

// The north cut exposes two charcoal necks (rows 21–25 and 67–70),
// not three. Keep both on the slow verge. A low fork carries the first
// two lobes. Rows 70–71 already show the next cut; do not add a fourth.
const north=[
  {centre:[13,10],crest:[10,8],height:5.87,
   rim:[[10,0],[7,2],[3,4],[4,7],[2,8],[2,11],[1,14],[4,17],[7,17],[8,19],[13,20],[16,18],[19,18],[23,16],[24,13],[23,11],[26,10],[26,7],[23,5],[21,1],[17,2],[14,0]]},
  {centre:[13,36],crest:[16,35],height:6.47,
   rim:[[11,25],[8,26],[5,28],[4,30],[2,31],[1,34],[2,36],[0,38],[1,40],[4,42],[5,45],[10,44],[13,45],[18,45],[21,43],[21,41],[24,41],[25,38],[27,35],[26,32],[23,31],[21,27],[18,26],[15,27]]},
  {centre:[14,56],crest:[12,58],height:5.56,
   rim:[[10,46],[7,47],[6,49],[3,49],[2,51],[3,53],[1,54],[1,57],[3,59],[2,61],[5,64],[8,66],[13,65],[16,66],[20,64],[23,62],[25,59],[24,57],[28,55],[27,52],[24,51],[23,47],[20,46],[16,47]]},
];

export function makeNorthGalleryCanopy(world,sprites,images){
  const item=sprites.find(p=>p.id==='canopy-component-117-part-1'&&p.sourceLayerId===3&&
    p.sourceComponent==='canopy-component-117'&&p.source?.file==='art/canopies/canopy-117.png'&&
    p.role==='canopy'&&p.footPx[0]===1961.5&&p.footPx[1]===1379&&
    p.pixelRect[0]===1947&&p.pixelRect[1]===1307&&p.pixelRect[2]===29&&p.pixelRect[3]===72&&
    p.crop[0]===403&&p.crop[1]===305&&p.crop[2]===29&&p.crop[3]===72&&images[p.file]);
  if(!item)return;
  return shapeGrove(world,item,images,[[10,67],[11,21],[9,22]],northFork);
}

// Out by the open bend the lighter crowns have a deeper, wind-cut edge.
// At the sheltered north wall keep the original crown profiles and UVs.
function crownClumps({surface,u,v,width,height},trees,exposed=false){
  for(const [k,{centre:[cx,cz],crest:[tx,tz],height:H,rim}] of trees.entries()){
    const texel=(a,b)=>[(u+a+.5)/width,(v+b+.5)/height];
    const vertex=(a,b,h,light)=>({
      pos:[a+.5,b+.5,h],light,uv:texel(cx+(a-cx)*.94,cz+(b-cz)*.94)
    });
    // Separate clumps rise to different heights around an off-centre crest.
    // Leave a shallow notch between them instead of a single cone or lid.
    const ring=(radius,y,lift,tone,drift)=>rim.map(([a,b],i)=>{
      const t=Math.atan2(b-cz,a-cx);
      const ridge=.33*Math.sin(3*t+k*2+drift)+.16*Math.cos(6*t-k)+ripple[(i+3*k)%ripple.length]*.52+
        (exposed ? .15*Math.cos(t-2.1*k)+.14*Math.sin(7*t+4*drift) : 0);
      const r=radius===1?1:radius+ridge*.08;
      return vertex(cx+(a-cx)*r+(tx-cx)*drift,cz+(b-cz)*r+(tz-cz)*drift,
        H*y+lift*ridge,tone+.12*ridge);
    });
    const rings=exposed
      ? [ring(.63,.50,.49,.56,0),ring(1,.63,.87,.79,0),ring(.84,.82,.82,.93,.08),ring(.50,.916,.74,1.05,.4)]
      : [ring(.58,.46,.34,.65,0),ring(1,.62,.78,.89,0),ring(.85,.82,.77,1,.08),ring(.49,.94,.75,1.01,.4)];
    const bottom=vertex(cx,cz,H*.42,.45),top=vertex(tx,tz,H*(exposed ? .961 : .973),1.03);
    for(let i=0;i<rim.length;i++){
      const j=(i+1)%rim.length;
      surface(bottom,rings[0][j],rings[0][i]);
      // Unwrap at 20cm per horizontal texel along the rim tangent. Turn
      // the grain between adjacent facets on the light, wider south lobes.
      const [a,b]=rim[i],[c,d]=rim[j],len=Math.hypot(c-a,d-b);
      const angle=(i%5-2)*.39+k*.24,cs=Math.cos(angle),sn=Math.sin(angle);
      const side=({pos:[x,z,y]})=>{
        const along=((x-a-.5)*(c-a)+(z-b-.5)*(d-b))/len;
        const rise=(.65*H-y)*4.8;
        if(!exposed)return texel(cx+.13*(a-cx)+along-len*.5,cz+rise);
        const across=along-len*.5;
        return texel(cx+across*cs+rise*sn,cz+rise*cs-across*sn);
      };
      for(let n=1;n<rings.length;n++){
        const [ll,lr,ul,ur]=[rings[n-1][i],rings[n-1][j],rings[n][i],rings[n][j]];
        surface(ll,lr,ur,n<3?[ll,lr,ur].map(side):undefined);
        surface(ll,ur,ul,n<3?[ll,ur,ul].map(side):undefined);
      }
      surface(top,rings.at(-1)[i],rings.at(-1)[j]);
    }
  }
}

function northFork(grove){
  const {kit}=grove;
  crownClumps(grove,north);
  const feet=[[9.5,24.5],[10.5,69.5]];
  const limb=(a,b,d,chip='bark')=>kit.bar(a,b,d,d*.87,chip,mat.wood);
  const fork=[11,23.4,1.45],south=[11.1,66.8,1.62];
  for(const [i,[x,z]] of feet.entries()){
    kit.box(x-.64,z-.72,x+.68,z+.55,0,.37,'shade',mat.wood);
    limb([x,z,.24],i?south:fork,i?.23:.29);
  }
  for(const [i,{centre:[x,z],height:H}] of north.entries()){
    const knee=[[11.1,18.4,2.36],[12.3,29.4,2.49],[11.3,63.5,2.28]][i];
    limb(i===2?south:fork,knee,.19);
    limb(knee,[x,z,H*.62],.16,'twig');
    for(const side of [-1,1])limb(knee,[x+side*5,z+(i===1?-2:2),H*.56],.112,side<0?'bark':'twig');
  }
  return feet;
}

// The path widens at the south turn. This is the light-leaved trio from
// the last cut of layer 3, not another row of dark trees. Rows 0–1 belong
// to the neck of the preceding cut; the three new shafts end on 25,49,64.
// At rows 32–40 the small western crown meets the broad overhanging one.
const south=[
  {centre:[40,10],crest:[38,9],height:5.03,
   rim:[[38,2],[35,4],[31,6],[32,8],[31,10],[31,14],[34,15],[34,18],[38,18],[41,19],[44,17],[47,16],[48,13],[47,12],[49,10],[48,6],[45,3],[42,4]]},
  {centre:[10,35],crest:[12,32],height:5.53,
   rim:[[8,25],[5,27],[2,29],[0,30],[1,33],[0,34],[0,38],[3,39],[3,42],[6,43],[10,42],[13,43],[16,41],[17,38],[20,37],[21,33],[19,30],[16,28],[13,26],[10,27]]},
  {centre:[34,39],crest:[31,41],height:6.43,
   rim:[[37,26],[34,29],[30,28],[27,30],[24,31],[22,34],[21,37],[19,39],[20,42],[18,44],[20,46],[23,47],[23,50],[27,51],[31,50],[34,52],[38,50],[39,48],[42,47],[43,44],[46,43],[49,41],[48,38],[51,36],[50,32],[47,31],[46,28],[42,27],[40,28]]},
];

export function makeSouthGalleryCanopy(world,sprites,images){
  const item=sprites.find(p=>p.id==='canopy-component-117-part-3'&&p.sourceLayerId===3&&
    p.sourceComponent==='canopy-component-117'&&p.source?.file==='art/canopies/canopy-117.png'&&
    p.role==='canopy'&&p.footPx[0]===1946&&p.footPx[1]===1516&&
    p.pixelRect[0]===1920&&p.pixelRect[1]===1451&&p.pixelRect[2]===52&&p.pixelRect[3]===65&&
    p.crop[0]===660&&p.crop[1]===305&&p.crop[2]===52&&p.crop[3]===65&&images[p.file]);
  if(!item)return;
  return shapeGrove(world,item,images,[[25,64],[37,20],[27,60]],southTurn);
}

function southTurn(grove){
  const {kit}=grove;
  crownClumps(grove,south,true);
  // Six-sided sections taper from a flared collar into the lean of each
  // stem. Local X, Z and radii follow the bitmap; elevation is in metres.
  const stems=[
    [[36.5,25.5,0,.91],[36.65,25,.34,.68],[37.6,22.3,1.47,.59],[38.2,18.2,2.12,.54],[40.3,12.8,3.17,.34]],
    [[6.5,49.5,0,1.01],[6.5,49,.42,.75],[7.3,46.4,1.51,.66],[7.8,42.5,2.26,.54],[10,36,3.41,.42]],
    [[25.5,64.5,0,1.24],[25.9,63.25,.44,.92],[26.6,60.1,1.85,.8],[28.5,54.3,2.79,.75],[29.4,49.8,3.21,.59],[32.5,43,3.9,.41]],
  ];
  const section=[[1,0],[.42,-.91],[-.53,-.85],[-1,.11],[-.36,.38],[.5,.38]];
  for(const stem of stems){
    const rings=stem.map(([x,z,y,r])=>section.map(([i,j])=>[x+r*i,z+r*j,y]));
    kit.face(rings[0].slice().reverse(),'shade',mat.wood);
    kit.face(rings.at(-1),'bark',mat.wood);
    for(let i=1;i<rings.length;i++){
      const [lo,hi]=[rings[i-1],rings[i]];
      for(let j=0;j<lo.length;j++){
        const n=(j+1)%lo.length;
        const tone=i===1||j===0?'shade':j===3?'twig':'bark';
        kit.face([lo[j],lo[n],hi[n],hi[j]],tone,mat.wood);
      }
    }
  }
  const limb=(a,b,d,tone='bark')=>kit.bar(a,b,d,d*.89,tone,mat.wood);
  const forks=[[[35,13,2.98],[45,12.8,3.1]],[[4,36,3.04],[16,36,3.21]]];
  for(const [i,[a,b]] of forks.entries()){
    const neck=stems[i][3];
    limb(neck,a,.114,'twig');
    limb(neck,b,.127);
  }
  // The last trunk's long exposed diagonal splits twice under the canopy.
  const elbow=[34.8,49.3,3.42];
  limb(stems[2][3],[23.6,43.5,3.81],.16);
  limb(stems[2][3],elbow,.178);
  limb(elbow,[41.6,40.8,4.19],.127,'twig');
  limb(elbow,[35.2,43.7,4.28],.096);
  return stems.map(stem=>stem[0].slice(0,2));
}
