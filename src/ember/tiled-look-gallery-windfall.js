import {structureKit,mat} from './tiled-structure-kit.js';

// R277 aftermath #122. The entire foot of this dead tree is on the path.
// Trace its forks along the grass instead of putting an 8 m card on WALK.
// Each section is [x,z,half-span in trimmed source pixels,height in metres].
const limbs=[
  [[17.3,39.5,1.59,.14],[18.6,33,1.31,.155],[19.9,26,1.74,.16],
   [19.2,20,1.52,.139],[17.4,13,1.27,.11],[18.4,7.5,1.17,.094],[21.1,.4,.78,.058]],
  [[19.8,26,1.12,.122],[14.6,22.7,1.41,.134],[10.6,19.9,1.17,.112],
   [9.2,16,.93,.087],[7.4,11.4,.55,.058]],
  [[10.6,19.9,.89,.097],[5,19.6,.7,.079],[1.35,15,.49,.051]],
  [[18.6,17.5,1.18,.127],[23.5,13.6,1.31,.135],[26.3,11,.88,.094],[30.5,4.5,.62,.057]],
  [[25.1,12,.74,.092],[24.4,9.5,.6,.078],[24.4,6.3,.39,.049]],
  [[17.6,11.7,.89,.092],[12.9,7,.74,.082],[11.3,1.5,.42,.055]],
];

export function makeGalleryWindfall(world,sprites,images){
  const item=sprites.find(p=>p.id===122&&p.role==='prop'&&p.sourceLayerId===4&&
    p.source?.gid===14500&&p.source.file==='art/source/aftermath.png'&&
    p.footPx[0]===2070&&p.footPx[1]===1525&&p.pixelRect[0]===2054&&p.pixelRect[1]===1485&&
    p.pixelRect[2]===32&&p.pixelRect[3]===40&&
    p.crop[2]===32&&p.crop[3]===40&&images[p.file]);
  if(!item)return;
  const [x,z]=item.pixelRect,[u,v]=item.crop,image=images[item.file];
  const chip=i=>[u+i+.5,v+38.5,u+i+.5,v+38.5];
  // Two opaque pigments on row 38: charcoal rind and the exposed ochre core.
  const kit=structureKit((a,b)=>world(x+a,z+b),item.file,{rind:chip(15),core:chip(17)},image.width,image.height,{members:0});
  const face=(points,ink)=>kit.face(points,ink,mat.wood);
  const feet=[];
  for(const limb of limbs){
    // The narrow bottom rests on the verge. A shared ring at each bend
    // keeps both sides closed when the camera passes behind the forks.
    const sections=limb.map(([a,b,w,h],i)=>{
      const [l,t]=limb[Math.max(0,i-1)],[r,d]=limb[Math.min(limb.length-1,i+1)];
      const s=w/Math.hypot(r-l,d-t);
      const point=(k,y)=>[a-(d-t)*s*k,b+(r-l)*s*k,h*y];
      const ring=[point(-.58,0),point(-1,.44),point(-.61,.83),point(.12,1),point(.85,.72),point(1,.29),point(.48,0)];
      if(h>.1)feet.push([x+a-.5,z+b-.5,x+a+.5,z+b+.5]);
      return ring;
    });
    face(sections[0].toReversed(),'core');
    face(sections.at(-1),'rind');
    for(let i=1;i<sections.length;i++){
      const a=sections[i-1],b=sections[i];
      for(let j=0;j<a.length;j++){
        const k=(j+1)%a.length,ink=(j===2||j===3||(j===1&&i%3))?'core':'rind';
        face([a[j],a[k],b[k]],ink);
        face([a[j],b[k],b[j]],ink);
      }
    }
  }
  const [group]=kit.groups(()=>'r277-gallery-windfall');
  group.tiledStructure=false;
  return {item,group,feet};
}
