// The original east footpath ends six texels short of the bank. This is
// *inside* the last passable column. Only fill its empty matte; independent
// from the unwalkable outer slough and from the north-facing survey.
import {R277_MATERIAL} from './tiled-light.js';
import {rng} from './tiled-verge-mesh.js';

const X=2746, WIDTH=6;
// Each bit protects an existing painted texel, west to east, in BOTH
// R277 atlases. The tips extend another four pixels into the bank notches.
const cutouts=[
  [2072,[16,16,16,32,48,49,33,36,20,30,14,23,53,36,36]],
  [2425,[8,8,8,16,56,56,16,50,42,47,7,43,26,18,18,32]],
];
// Adjacent bank surveyed at x=2752. These are the two profile breaks on
// the existing triangulated rim, not the smooth curve behind its vertices.
// The last course continues at the south garden's constant 7.4 cm lip.
const southRim=[
  [2560,.018],[2650.752045,.018],[2679.936615,.031520605],
  [2752,.074],[3808,.074],
];

export function makeEastTrail(worldFromPixel,groundAsset){
  const pos=[],normal=[],uv=[],idx=[],random=rng(0xe231232);
  function face(points){
    const p=points.map(([x,y,h])=>{
      const [u,v]=worldFromPixel(X+x,y);return [u,3+h,v];
    });
    const a=p[0],b=p[1].map((v,i)=>v-a[i]),c=p[2].map((v,i)=>v-a[i]);
    const n=[b[1]*c[2]-b[2]*c[1],b[2]*c[0]-b[0]*c[2],b[0]*c[1]-b[1]*c[0]];
    const length=Math.hypot(...n),first=pos.length/3;
    for(let i=0;i<p.length;i++){
      pos.push(...p[i]);normal.push(n[0]/length,n[1]/length,n[2]/length);
      uv.push(points[i][3]/2816,points[i][4]/3840);
    }
    for(let i=1;i<p.length-1;i++)idx.push(first,first+i,first+i+1);
  }

  // Carry the paint beside each cross-section around a damp, shallow
  // runner. The bottom borrows moss from the deep shadow of the east wing.
  function section(y,rim){
    const a=2.8+.71*Math.sin(y*.063)+.29*Math.cos(y*.22);
    return [[0,y,.003,2745.9,y],[a,y,.027,2745.9-a,y],
            [a+1,y,.010,2740.9,y],[WIDTH,y,rim,2738.9,y]];
  }
  function shoulder(start,end,low=.018,high=low){
    let prev=section(start,low);
    for(let y=start;y<end;){
      const len=Math.min(end-y,6+random()*10);
      const next=section(y+len,low+(high-low)*(y+len-start)/(end-start));
      for(let i=0;i<3;i++){
        const p=[prev[i],next[i],next[i+1],prev[i+1]];
        // Beyond the reed bed the garden side picks up the grass beside
        // each course, including the damp rushes on the slow row.
        if(i===2&&start<southRim[0][0]){
          const z=1927+random()*33;
          for(let j=0;j<p.length;j++)p[j]=[...p[j].slice(0,3),j<2?2744.8:2741.2,z+p[j][1]-y];
        }
        face(p);
      }
      // Worn pieces of the inner stone lip settle into the grass. Exposed
      // facets use the adjacent tuff and ochre chips by the stand of reeds.
      if(len>5&&Math.sin(y*.056)+random()>.6){
        const x=.9+random()*1.5,z=y+len*.5,d=1+random()*1.3;
        const shade=random()<.65?[2744.5,2081.5]:[2733.5,2086.5];
        const top=[x,z,.045+.022*random(),...shade];
        const base=[[x-.7,z-d*.42],[x-.27,z+d],[x+.78,z+d*.3],[x+.29,z-d]]
          .map(([u,v])=>[u,v,.002,2743.5,2078.5]);
        for(let i=0;i<4;i++)face([top,base[i],base[(i+1)%4]]);
      }
      y+=len;prev=next;
    }
  }
  let start=1104; // Leave the northern canopy and the reed prints intact.
  for(const [top,masks] of cutouts){
    shoulder(start,top);
    for(const [row,bits] of masks.entries()){
      const y=top+row;
      const tip=(x,z)=>[x,z,.002,2745.9-x,z];
      for(let i=0;i<WIDTH;i++){
        if(bits&(1<<i))continue;
        face([tip(i,y),tip(i,y+1),tip(i+1,y+1),tip(i+1,y)]);
      }
    }
    start=top+masks.length;
  }
  shoulder(start,southRim[0][0]);
  // Stop at the last passable cell. The blocked southern end and the
  // outside bank have their own terrain; keep the survey view untouched.
  for(let i=1;i<southRim.length;i++){
    const [a,h]=southRim[i-1],[b,k]=southRim[i];
    shoulder(a,b,h,k);
  }
  return {name:'r277-east-trail-shoulder',pos:new Float32Array(pos),normal:new Float32Array(normal),
    uv:new Float32Array(uv),idx:new Uint32Array(idx),color:[1,1,1],tiledAsset:groundAsset,
    tiledMaterial:R277_MATERIAL.ground,tiledTextureMode:2,tiledView:'angled',tiledCastShadow:false};
}
