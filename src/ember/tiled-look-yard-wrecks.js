// R277 • DEP 05 and the west shoulder of the East Exhibition Hall. Eight
// bottom rows of GID 14495 are a translucent cast shadow. Keep that pivot
// in the TMX but put each vehicle on its own occupied cell, nose west.
import {structureKit,mat,chamfer} from './tiled-structure-kit.js';

const surveyed = new Map([
  [83, {foot:[679.5,1038], centre:[686.8,1031.4], soil:[695,1026], grit:[673,1037]}],
  [53, {foot:[869.5,803], centre:[878.8,790], soil:[865,781], grit:[868,790]}],
  // #113: the alpha-85 shadow ends on the lane at y1448. The two opaque
  // tyre marks end at y1439. Seat each contact wholly inside (63,44).
  [113,{foot:[2044.5,1448], centre:[2033.2,1433.4], soil:[2025,1435], grit:[2038,1437]}],
]);
export function yardWreck(p){
  const row=surveyed.get(p.id);
  return !!row && p.role==='prop' && p.sourceLayerId===4 &&
    p.source?.file==='art/source/aftermath.png' && p.source.gid===14495 &&
    p.footPx[0]===row.foot[0] && p.footPx[1]===row.foot[1] &&
    p.pixelRect[2]===57 && p.pixelRect[3]===35 && p.crop[2]===57 && p.crop[3]===35;
}

const chips=record=>Object.fromEntries(Object.entries(record).map(([k,[x,z]])=>[k,[x+.5,z+.5,x+.5,z+.5]]));
// The ten opaque pigments in the original wreck. Glass and paint have
// separate light responses; the old headlamp is amber enamel, not a signal.
const enamel=chips({
  tyre:[665,1003], ochre:[656,1006], brown:[652,1020], roof:[666,1004],
  smoke:[662,1014], teal:[663,1012], rust:[683,1012], iron:[698,1017],
  slate:[684,1011], lens:[652,1019],
});

// The rubble beside the cars used to face the camera as a second card.
// Lay the original 50 × 24 cut on the ground, then bring up the broken
// masonry. Fragments on the footpath are always low enough to step over.
const scatter=new Map([[56,[900,817]],[86,[710,1052]],[118,[2075,1462]]]);
function addScatter(p,image,world,north,stats){
  const [x,z,w,h]=p.pixelRect, [u,v]=p.crop;
  const local=(a,b)=>world(x+a,z+b);
  const print=structureKit(local,p.file,{ink:[u,v,u+w,v+h]},image.width,image.height,stats);
  print.face([[0,0,.013],[0,h,.013],[w,h,.013],[w,0,.013]],'ink',0);
  const stone=structureKit(local,north,chips({
    dark:[690,1028], clay:[708,1028], pale:[707,1029], sand:[689,1028],
    flint:[709,1035], rust:[2066,1447]
  }),2816,3840,stats);
  const fragments=[
    [4.1,4.5,3.2,2.6,'clay'],[10,7,2.2,1.5,'sand'],[6.8,12.2,2.9,1.65,'flint'],
    [14.7,3.2,1.5,1.7,'clay'],[14.8,19.8,3.1,2.1,'flint'],[18.7,13,1.5,1.9,'pale'],
    [23.5,3,2.5,2.5,'pale'],[29.6,8.5,2.3,1.6,'pale'],[33,5.6,1.4,1.7,'clay'],
    [38.8,4.3,2.5,1.8,'sand'],[45,3.5,2.1,1.7,'clay'],[41.7,12,2.6,1.7,'clay'],
    [44,17,1.4,2.4,'sand'],[39.7,21.1,2.7,2,'flint']
  ];
  for(const [a,b,r,t,colour] of fragments){
    const ring=[[a-r,b],[a-r*.24,b+t],[a+r,b+t*.4],[a+r*.6,b-t],[a-r*.61,b-t*.51]];
    const high=a<18&&b>9&&p.id===86 ? .148 : .056;
    const base=ring.map(([i,j])=>[i,j,0]),cap=ring.map(([i,j])=>[a+(i-a)*.74,b+(j-b)*.74,high+.009*(i-a)]);
    stone.face(cap,colour,mat.stone);
    for(let i=0;i<5;i++){
      const j=(i+1)%5,edge=i===1?'flint':'dark';
      stone.face([base[i],base[j],cap[j]],edge,mat.stone);
      stone.face([base[i],cap[j],cap[i]],edge,mat.stone);
    }
  }
  if(p.id===118){
    // The thin dogleg running through the original rust-red texels.
    // It rests in the grit; neither end becomes a post on the walking lane.
    const crease=[[9.5,15.5,.022],[15.5,9.5,.031],[26.5,9.5,.024]];
    for(let i=1;i<crease.length;i++)stone.bar(crease[i-1],crease[i],.103,.038,'rust');
  }
  return [...print.groups(()=> 'r277-masonry-print'),...stone.groups(()=> 'r277-broken-masonry')];
}

// #113's eastern panel folds up out of the dark lip. The old diagonal rust
// stripe in the plan follows the pinch, not a flat mark projected onto air.
function foldedDeck({face,bar,box}){
  const {metal}=mat;
  box(7.77,-4.71,12.89,4.71,1.02,1.078,'slate',metal,'tyre');
  const rim=[[7.8,-4.58,1.13],[7.8,-.17,1.29],[7.8,4.55,1.14],
    [12.36,4.55,1.18],[12.97,3.55,1.53],[12.73,-3.98,1.18],[12.08,-4.58,1.14]];
  const kink=[10.49,1.16,1.47];
  const back=([x,z,h])=>[x,z,h-.065];
  for(let i=0;i<rim.length;i++){
    const a=rim[i],b=rim[(i+1)%rim.length];
    face([a,b,kink],i===3?'rust':'ochre',metal);
    face([back(b),back(a),back(kink)],'iron',metal);
    face([back(a),back(b),b,a],'brown',metal);
  }
  bar(rim[1],kink,.148,.03,'rust');
  bar(kink,rim[4],.12,.032,'rust');
  bar(rim[4],rim[5],.088,.06,'iron');
}

export function makeYardWrecks(world,north,ground,sprites,images){
  const lifted=new Set(sprites.filter(yardWreck)), groups=[],feet=[],stats={members:0};
  const {metal,glass,stone}=mat;
  for(const p of lifted){
    const {centre:[cx,cz],soil,grit}=surveyed.get(p.id), yard=p.id===83, gallery=p.id===113;
    const local=(x,z)=>world(cx+x,cz+z);
    const body=structureKit(local,north,enamel,2816,3840,stats);
    const dirt=structureKit(local,ground,chips({soil,grit}),2816,3840,stats);
    const {slab,box,bar,face}=body;
    const plate=(x,z,r,s,l,t,c,top=c)=>box(x,z,r,s,l,t,c,metal,top);
    const panel=(ring,l,t,c,top=c)=>slab(ring,l,t,c,metal,top);
    // A tyre is a twelve-sided drum flattened at its two bottom corners.
    // The north car has lost the rim on its rear kerb-side wheel.
    function drum(x,z,depth,radius,colour,material){
      const ring=side=>Array.from({length:12},(_,i)=>{
        const a=(i+.5)*Math.PI/6;
        return [x+5*radius*Math.cos(a),z+side*depth,Math.max(0,.396+radius*Math.sin(a))];
      });
      const a=ring(-1), b=ring(1);
      face([...a].reverse(),colour,material);face(b,colour,material);
      for(let i=0;i<12;i++){
        const j=(i+1)%12;
        face([a[i],a[j],b[j],b[i]],colour,material);
      }
      stats.members++;
    }
    for(const x of [-8.65,8.65]){
      plate(x-.8,-4.6,x+.8,4.6,.31,.49,'slate');
      for(const sign of [-1,1]){
        const z=sign*4.7;
        drum(x,z,.82,.43,'tyre',stone);
        drum(x,z+sign*.81,.09,.247,'iron',metal);
        const capped=yard||x<0||sign<0;
        if(capped)drum(x,z+sign*.92,.08,.15,'roof',metal);
        drum(x,z+sign*(capped ? .995 : .89),.045,.074,'slate',metal);
        feet.push([cx+x-1.22,cz+z-.82,cx+x+1.22,cz+z+.82]);
        // Crumbled patches use the actual old grass verge / chipped brick
        // colours. Their bevels end beneath each tyre's contact flat.
        dirt.slab(chamfer(x-1.36,z-.99,x+1.53,z+.99,.56),0,.021,'soil',0,'soil',false);
        const chip=x+(x<0?1.86:-2.1);
        dirt.slab(chamfer(chip-.43,z-.29,chip+.42,z+.55,.16),0,.042,'soil',0,'grit',false);
      }
    }
    panel(chamfer(-12.8,-3.95,12.8,3.95,1.15),.33,.93,'tyre');
    panel(chamfer(-13.15,-5.15,13.1,5.15,1.16),.84,1.04,'brown','ochre');
    // Separate pressed doors and returns either side of the open arches.
    for(const s of [-1,1]){
      const side=(x,r,a,b,lo,hi,c)=>plate(x,s>0?a:-b,r,s>0?b:-a,lo,hi,c);
      side(-6.42,6.42,3.78,5.05,.37,.88,'brown');
      side(-6.06,6.06,5.05,5.19,.38,.48,'slate');
      side(-6.07,6.07,5.05,5.22,.77,.86,'ochre');
      for(const x of [-6,.37]){
        side(x,x+.17,5.05,5.26,.48,1,'iron');
        side(x+4.25,x+5.58,5.2,5.46,.80,.87,'roof');
      }
      for(const end of [-1,1]){
        const x=end*8.65;
        side(end<0?-12.22:10.89,end<0?-10.89:12.22,3.76,5.05,.42,.94,'brown');
        side(x-2.44,x+2.44,4.1,5.38,.841,.926,'iron');
      }
    }
    // Collapsed bonnet, single dull lamp, exposed grille and scuffed rear lip.
    panel(chamfer(-13.22,-4.64,-6.51,4.64,.91),1.025,(x,z)=>1.12+.011*(x+9),'brown','ochre');
    const lip=x=>1.12+.011*(x+9);
    for(const [x,z,width,c] of [[-8.45,-2.2,.87,'brown'],[-9.31,-1.8,.81,'rust'],[-10.04,-2.34,.79,'rust'],[-10.68,-2.29,.82,'brown'],[-11.43,-2.19,.95,'rust'],[-11.87,-1.4,.68,'rust'],[-9.24,-.9,.33,'iron']]){
      plate(x,z,x+width,z+.77,lip(x)-.02,lip(x)+.021,c);
    }
    for(const z of [-3,-2,-1,0,1]){
      plate(-7.86,z,-7.1,z+.33,1.115,1.148,'iron');
    }
    // Old impact at the west fender: the folded lip has pulled away in
    // one corner. The other car wears two narrow patch strips instead.
    if(yard){
      panel([[-13.1,1.42],[-12.62,4.44],[-8.7,4.36]],1.025,(x,z)=>1.109+.047*(z-1.42),'iron','rust');
      bar([-12.88,1.46,1.122],[-8.75,4.32,1.249],.048,.06,'brown');
    }else for(const z of [1.22,2.01])bar([-11.79,z,1.096],[-9.7,z+.27,1.118],.08,.04,'roof');
    plate(-13.49,-4,-12.19,4,.49,.99,'slate');
    for(const h of [.61,.77,.92])plate(-13.67,-2.19,-13.42,2.19,h,h+.055,'iron');
    for(const s of [-1,1]){
      plate(-13.65,s*3.11-.77,-13.4,s*3.11+.77,.68,.92,s===1?'lens':'tyre');
      plate(13.02,s*3.17-.71,13.25,s*3.17+.71,.69,.99,'rust');
    }
    plate(12.37,-4,13.11,4,.45,.92,'brown');
    plate(13,-2.08,13.19,2.08,.63,.85,'iron');
    bar([-13.39,-4.65,.52],[-13.92,4.58,yard ? .3 : .5],.19,.16,'iron');
    plate(12.86,-4.6,13.65,4.6,.37,.54,'slate');
    if(gallery)foldedDeck(body);
    else{
      panel(chamfer(7.06,-4.83,12.92,4.83,.65),1.01,1.12,'iron','ochre');
      bar([7.43,-.13,1.13],[10.41,1.17,1.13],.19,.046,'rust');
      bar([10.14,1.04,1.13],[11.96,2.67,1.13],.15,.046,'rust');
    }

    // One sloping all-round glass shell between weather strip and folded
    // zinc roof. The split windscreen leans west; the backlight leans east.
    panel(chamfer(-6.7,-4.94,7.96,4.94,.64),1.029,1.15,'tyre');
    const ring=(l,r,d,h)=>[[l,-d,h],[l,d,h],[r,d,h],[r,-d,h]];
    const a=ring(-6.58,7.69,4.67,1.12), b=ring(-3.86,5.34,4.02,1.91);
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      face([a[i],a[j],b[j],b[i]],i===3?'smoke':'teal',glass);
      bar(a[i],b[i],.16,.145,i%2?'brown':'roof');
      bar(a[i],a[j],.08,.07,'roof');
    }
    for(const s of [-1,1]){
      for(const [x,w,y,c] of [[-5.8,2,.58,'rust'],[-4.15,1.76,.64,'ochre'],[-2.69,.79,.52,'rust'],[2.2,1.56,.48,'iron'],[3.5,1.89,.54,'rust']]){
        plate(x,5.055*s-.04,x+w,5.055*s+.04,y,y+.079,c);
      }
      bar([.71,s*4.69,1.11],[.87,s*4.05,1.92],.174,.128,'brown');
      bar([-.6,s*4.50,1.43],[-.6,s*4.12,1.85],.07,.04,'smoke');
      plate(-5.38,s*5.14-.48,-4.38,s*5.14+.48,1.14,1.31,'iron','roof');
    }
    bar([-6.64,.82,1.15],[-3.93,-.07,1.9],.06,.04,'smoke');
    panel(chamfer(-4.23,-4.33,5.74,4.33,.64),1.875,2.007,'slate','roof');
    for(const z of [-4.08,4.08])plate(-3.8,z-.13,5.34,z+.13,1.99,2.059,'brown');
    const split=[[-.4,-2.42],[-2,-.47],[-.86,.13],[-1.42,2.3],[-2.6,3.79]];
    for(let i=1;i<split.length;i++)bar([...split[i-1],2.016],[...split[i],2.016],.084,.029,'tyre');
    if(p.id===53){
      for(const z of [-3.25,3.25])plate(.63,z-.27,4.74,z+.27,2.003,2.057,'rust');
      plate(1.42,-3.37,1.89,3.37,2.046,2.129,'iron');
    }
    groups.push(...body.groups(k=>'r277-wreck-'+p.id+'-'+k),...dirt.groups(()=>'r277-tyre-bed-'+p.id));
  }
  for(const p of sprites){
    const anchor=scatter.get(p.id);
    if(anchor&&p.sourceLayerId===4&&p.role==='prop'&&p.source?.gid===14497&&
       p.source.file==='art/source/aftermath.png'&&p.footPx[0]===anchor[0]&&p.footPx[1]===anchor[1]&&
       p.pixelRect[2]===50&&p.pixelRect[3]===24&&p.crop[2]===50&&p.crop[3]===24&&images[p.file]){
      lifted.add(p);
      groups.push(...addScatter(p,images[p.file],world,north,stats));
    }
  }
  return {groups,lifted,feet,stats};
}
