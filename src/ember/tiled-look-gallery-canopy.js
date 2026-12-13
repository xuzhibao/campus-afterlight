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
  const [x,z]=item.pixelRect,[u,v]=item.crop,{width,height}=images[item.file];
  const chip=(i,j)=>[u+i+.5,v+j+.5,u+i+.5,v+j+.5];
  const kit=structureKit((a,b)=>world(x+a,z+b),item.file,
    {shade:chip(14,17),bark:chip(13,18),twig:chip(14,18)},width,height,{members:0});
  const tones=[];
  const surface=(a,b,c)=>{
    const points=[a,b,c];
    kit.face(points.map(p=>p.pos),null,R277_MATERIAL.leaf,points.map(p=>p.uv));
    for(const p of points)tones.push(p.light*.94,p.light,p.light*.96);
  };
  const contacts=[];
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
    contacts.push({...item,footPx:[x+fx,z+fz]});
  }
  // Solid cover retains the original local survivor trace. None of these
  // meshes are registered as building targets, markers or path blockers.
  const groups=kit.groups(k=>k===mat.wood?'r277-gallery-stems':'r277-gallery-crowns');
  const leaves=groups.find(g=>g.tiledMaterial===R277_MATERIAL.leaf);
  leaves.tiledTextureMode=3;
  leaves.color=new Float32Array(tones);
  return {item,groups,contacts};
}
