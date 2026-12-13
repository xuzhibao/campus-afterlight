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
  const colours=[],feet=[];
  // Keep both original texels. Weight the dry wood and graphite skin in
  // linear light. Only the bottom four centimetres carry a darker joint;
  // there is still one receiver in the turf, with no second cast decal.
  function face(a,b,c,tone,level){
    kit.face([a,b,c],tone,mat.wood);
    for(const [,,height] of [a,b,c]){
      const light=level*(.42+.58*Math.min(1,height/.04));
      if(tone==='rind')colours.push(light,light*.89,light*.74);
      else colours.push(light,light*.82,light*.68);
    }
  }
  // Across the break, a thin shell surrounds the lighter torn fibres.
  // The long split on the upper surface continues right into the pith.
  function end(section,start,split){
    const centre=[0,1,2].map(k=>section.reduce((sum,p)=>sum+p[k],0)/section.length);
    const inner=split&&section.map(p=>p.map((v,k)=>v*.72+centre[k]*.28));
    for(let i=0;i<section.length;i++){
      const j=(i+1)%section.length,l=start?j:i,r=start?i:j;
      if(!split){face(section[l],section[r],centre,'core',i===3 ? .13 : .42);continue;}
      const crack=i===3||i===4;
      face(section[l],section[r],inner[r],'core',.21);
      face(section[l],inner[r],inner[l],'core',.26);
      face(inner[l],inner[r],centre,crack?'rind':'core',crack ? .76 : i<6 ? 1.34 : .93);
    }
  }
  // Short peeled stretches on the three heavy limbs. The fine tips
  // retain bark rather than repeating a light stripe down every tine.
  const peeled=[[1,3,6,9],[2,5],[],[1,4],[],[]];
  for(const [branch,limb] of limbs.entries()){
    const sections=[];
    for(let i=0;i<limb.length;i++){
      const [a,b,w,h]=limb[i];
      const [l,t]=limb[Math.max(0,i-1)],[r,d]=limb[Math.min(limb.length-1,i+1)];
      const s=w/Math.hypot(r-l,d-t);
      const point=(k,y)=>[a-(d-t)*s*k,b+(r-l)*s*k,h*y];
      // A wandering notch, two ridges and an unbroken, narrow contact flat.
      const groove=[-.39,-.14,-.27,-.32,-.12][(i+branch)%5];
      const ring=[point(-.58,0),point(-1,.44),point(-.61,.83),
        point(groove-.08,.91),point(groove,.74),point(groove+.08,.92),
        point(.12,1),point(.42,.91),point(.85,.72),point(1,.29),point(.48,0)];
      if(!branch&&!i){
        const tear=[0,.15,.47,.65,1.54,.75,.31,.51,.46,.18,0];
        ring.forEach((p,k)=>{p[1]-=tear[k];});
      }
      if(h>.1)feet.push([x+a-.5,z+b-.5,x+a+.5,z+b+.5]);
      if(i&&peeled[branch].length){
        const last=sections.at(-1);
        sections.push(ring.map((p,j)=>p.map((value,k)=>{
          const fraction=j===4 ? .33 : j===7 ? .68 : .52;
          return last[j][k]+(value-last[j][k])*fraction;
        })));
      }
      sections.push(ring);
    }
    end(sections[0],true,branch===0);
    end(sections.at(-1),false,false);
    for(let i=1;i<sections.length;i++){
      const a=sections[i-1],b=sections[i];
      const peel=peeled[branch].includes(i);
      const scale=[.89,1.08,.77,1,.93][(i+branch)%5];
      const grain=[.75,.18,.40,.84,.19,peel ? 1.22 : .56,peel ? .83 : .37,.26,.14,.71,.57];
      for(let j=0;j<a.length;j++){
        const k=(j+1)%a.length;
        const ink=j===0||j===3||j>=9?'rind':'core';
        const tone=grain[j]*scale;
        face(a[j],a[k],b[k],ink,tone);
        face(a[j],b[k],b[j],ink,j===5&&peel ? .6*tone : tone);
      }
    }
  }
  const [group]=kit.groups(()=>'r277-gallery-windfall');
  group.tiledStructure=false;
  group.tiledTextureMode=3;
  group.color=new Float32Array(colours);
  return {item,group,feet};
}
