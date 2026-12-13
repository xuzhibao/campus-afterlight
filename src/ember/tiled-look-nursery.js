// R277 · 东北育苗楼. The two glasshouses facing north, the long western
// propagation bench and the rain deck have different sections. All three
// wings keep the existing occupied rectangles; the back elevations are
// reconstructed from the courtyard side, not copied from another school.
import {structureKit,mat,chamfer} from './tiled-structure-kit.js';

export const NURSERY_IDS=['rear','west','east'].map(k=>'r277-visual-northeast-nursery-'+k+'-1');
const {stone,metal,glass}=mat;
const rect=(x,z,r,s)=>[[x,z],[x,s],[r,s],[r,z]];
// Original #1162–65 roof edges, R265 patina, glass, rain collector and beds.
// Every colour chip or printed swatch lives on the canonical north sheet.
const cuts={
  tar:[2200,491],night:[2194,492],smoke:[2185,498],seal:[2322,209],iron:[2152,193],cross:[2148,205],
  sage:[2153,196],jade:[2184,196],mint:[2438,191],dark:[2471,191],highlight:[2469,191],moss:[2464,203],
  mist:[2153,280],fern:[2180,280],wash:[2150,290],frost:[2148,207],flash:[2149,248],brass:[2433,229],
  old:[2148,247],solder:[2173,154],lead:[2253,154],wire:[2295,225],chalk:[2282,209],
  frame:[2281,209],brown:[2365,217],foil:[2378,217],clay:[2306,403],shade:[2438,388],
  pebble:[2472,474],blue:[2434,386],grey:[2423,404],soil:[2269,389],straw:[2278,391],bud:[2279,389],
  zinc:[2190,157,2262,168],copper:[2308,155,2383,164],corner:[2113,199,2125,264],
  strip:[2120,342,2128,412],brushed:[2230,207,2256,251],wet:[2228,262,2256,394],
  deck:[2417,417,2498,451],tile:[2415,289,2494,336],brick:[2234,289,2359,303],
  wall:[2187,510,2195,546],lime:[2190,517,2196,536],slate:[2109,510,2114,540],
  patch:[2149,302,2176,310],lattice:[2427,344,2478,357],south:[2453,501,2493,513],
  blueglass:[2189,497,2207,539],winter:[2150,226,2178,230],screen:[2442,390,2486,400],
  bed:[2261,389,2306,404],fallow:[2330,389,2373,402],slabs:[2261,353,2372,379],
  darkcap:[2497,473,2525,478],sheet:[2380,464,2413,475],gutter:[2152,540,2160,559],
};
const uv=Object.fromEntries(Object.entries(cuts).map(([k,[x,z,r=x,s=z]])=>[k,[x+.5,z+.5,r+.5,s+.5]]));

export function makeNursery(world,art,buildings){
  const [rear,west,east]=NURSERY_IDS.map(id=>buildings.find(b=>b.id===id));
  const R=rear.h,W=west.h,E=east.h;
  const stats={members:0,windows:0,greenhouses:0,panes:0,plates:0,lights:0,beds:0};
  const {face,box,bar,slab,groups}=structureKit(world,art,uv,2816,3840,stats);
  const tin=(x,z,r,s,a,b,c,top=c)=>box(x,z,r,s,a,b,c,metal,top);
  // Keep only outdoor faces. A bank of sealed windows has real side
  // reveals, a crosslight, projecting sills and dark joints under the lip.
  function wall(x,z,dx,dz,span,h,count,style){
    const p=(u,d,y)=>[x+u*dx-d*dz,z+u*dz+d*dx,y];
    const panel=(l,r,a,b,d,c,m=stone)=>face([p(l,d,b),p(l,d,a),p(r,d,a),p(r,d,b)],c,m);
    function lip(l,r,a,b,d,f,c,top=c){
      const [i,j]=p(l,d),[k,n]=p(r,f);
      tin(Math.min(i,k),Math.min(j,n),Math.max(i,k),Math.max(j,n),a,b,c,top);
    }
    const court=style==='court',rack=style==='rack',tall=style==='tall';
    const n=tall?1:court?4:2,step=span/count,rise=(h-1.37)/n;
    panel(0,span,0,.86,0,'slate');
    lip(0,span,.65,.87,-.14,.9,'iron','lead');
    for(let i=0;i<count;i++){
      const a=i*step,b=a+step,pier=tall?6.8:rack?4.34:court?1.98:2.52,l=a+pier,r=b-pier,m=(l+r)/2;
      for(let j=0;j<n;j++){
        const q=(i*7+j*3+x+z)%13,y=.86+rise*j;
        const low=y+rise*(court?.14:rack?.48:.16),high=y+rise*(court?.89:.86);
        const d=court?-2.48:rack?-3:-2.77;
        const c=court?'brick':rack?'tile':q%3?'lime':'wall';
        panel(a,b,y,low,0,c);panel(a,l,low,high,0,c);panel(r,b,low,high,0,c);
        panel(a,b,high,y+rise,0,court?'brick':'slate');
        face([p(l,0,high),p(l,0,low),p(l,d,low),p(l,d,high)],'iron');
        face([p(r,d,high),p(r,d,low),p(r,0,low),p(r,0,high)],'seal');
        face([p(l,0,high),p(l,d,high),p(r,d,high),p(r,0,high)],'tar');
        face([p(l,d,low),p(l,1.12,low-.06),p(r,1.12,low-.06),p(r,d,low)],'frame',metal);
        const split=high-(high-low)*(tall?.27:.3);
        panel(l,r,low,split,d,tall?'blueglass':q%4===0?'smoke':q<4?'seal':'night',glass);
        panel(l,r,split,high,d,q%3?'shade':'dark',glass);
        lip(l,r,split-.064,split+.04,d,d+.65,'tar');
        lip(m-.44,m+.44,low,high,d,d+.97,'iron');
        if(rack&&q%5===0){
          for(let k=0;k<4;k++)lip(l,r,low+.29*k,low+.29*k+.1,d+.36,d+1.4,'lead');
        }else if(!court&&q===3){
          panel(l,m-.53,low,split,d+.27,'patch',metal);
          bar(p(l+.36,d+1,split),p(m-.8,d+1,low+.1),.125,.14,'foil');
        }
        stats.windows++;
      }
      if(i&&!(i%3))lip(a-1.45,a+1.45,.88,h-.51,-.1,1.16,'gutter','grey');
    }
    for(let j=1;j<n;j++)lip(.08,span-.08,.86+j*rise-.16,.86+j*rise+.03,0,1.08,'iron','frame');
  }
  wall(2528,192,-1,0,416,R,13,'north');
  wall(2112,192,0,1,128,R,4,'north');
  wall(2528,320,0,-1,128,R,4,'rack');
  wall(2240,320,1,0,160,R,6,'court');
  wall(2112,320,0,1,192,W,6,'north');
  wall(2240,512,0,-1,192,W,6,'north');
  wall(2112,512,1,0,128,W,3,'tall');
  wall(2400,320,0,1,192,E,6,'rack');
  wall(2560,512,0,-1,192,E,6,'rack');
  wall(2560,320,-1,0,32,E,1,'rack');
  wall(2400,512,1,0,160,E,5,'rack');
  // Two steps between the upper and lower roofs. No inner box behind glass.
  box(2112,317,2240,320,W,R-.51,'wet',metal);
  box(2400,317,2528,320,E,R-.51,'wet',metal);
  for(const b of [rear,west,east]){
    const [x,z,r,s]=b.footprintPx,y=b.h;
    tin(x,z,r,s,y-.51,y,'darkcap',b===east?'deck':b===west?'wet':'brushed');
    for(let a=x+11;a<r-5;a+=14)tin(a,z+4,a+.8,s-4,y,y+.084,'iron','lead');
  }
  // #1419–1423: jointed folded cappings in distinct runs. Keep the two
  // courtyard returns separate so the open strip below stays readable.
  function cap(x,z,dx,dz,len,h,stock){
    const p=(u,v)=>[x+u*dx-v*dz,z+u*dz+v*dx];
    const ring=(a,b,l,r)=>[p(a,l),p(a,r),p(b,r),p(b,l)];
    slab(ring(0,len,-6,.33),h,h+.5,'iron',metal,'seal');
    const n=stock.length;
    for(let i=0;i<n;i++){
      const k=stock[i],a=i*len/n,b=(i+1)*len/n;
      const face=k==='c'?'copper':dx?'zinc':'corner';
      slab(ring(a+.11,b-.11,-6.25,.6),h+.5,h+.77,'frame',metal,face);
      slab(ring(a+.11,b-.11,-.38,.87),h+.21,h+.55,k==='c'?'foil':'lead',metal,'solder');
      if(i)slab(ring(a-.38,a+.38,-6.3,.9),h+.55,h+.86,'iron',metal,'wire');
    }
  }
  cap(2528,192,-1,0,416,R,'cczzzzcccczzzzcc');
  cap(2112,198,0,1,116,R,'zzzcz');cap(2528,314,0,-1,116,R,'czzzz');
  cap(2112,320,1,0,416,R,'zzzcczzcczzzcczz');
  cap(2112,320,0,1,186,W,'zzczcczz');cap(2240,506,0,-1,186,W,'zzzzzczz');
  cap(2112,512,1,0,128,W,'zzzzcc');cap(2400,320,0,1,186,E,'zczczzzc');
  cap(2560,506,0,-1,186,E,'zzzcczzz');cap(2400,512,1,0,160,E,'zzccccc');
  cap(2560,320,-1,0,31,E,'cz');
  // #1165: three separate, pitched old propagation houses. The repair
  // patches replace individual panes, rather than tinting the whole roof.
  function house(x,z,r,s,h,n,patches,light,shade){
    const m=(x+r)/2,y=h+1.52,peak=y+(r-x)*.043;
    const level=u=>y+(peak-y)*(1-Math.abs(u-m)/(m-x));
    tin(x,z,r,s,h,h+.41,'iron','seal');
    tin(x+1,z+1,r-1,s-1,h+.41,y,'shade','seal');
    for(const t of [z,s]){
      const g=[[x,t,y-.03],[r,t,y-.03],[m,t,peak]];
      face(t===s?g:g.reverse(),'jade',glass);
      bar([m,t,h+.4],[m,t,peak],.26,.28,'frame');
      for(const k of [x,r])bar([k,t,y],[m,t,peak],.22,.22,'frame');
    }
    for(const k of [x,r])tin(k-.7,z,k+.7,s,y-.24,y+.1,'iron','lead');
    for(const side of [0,1]){
      const u=side?m:x,v=side?r:m;
      for(let j=0;j<n;j++){
        const a=z+j*(s-z)/n,b=z+(j+1)*(s-z)/n,patch=!side&&patches.includes(j);
        const c=patch?'patch':side?shade:light;
        slab(rect(u,a,v,b),i=>level(i)-.116,level,'seal',patch?metal:glass,c);
        const stripe=(l,q,w,pig)=>face([[l,a+1],[q,b-1],[q+w,b-1],[l+w,a+1]].map(([i,t])=>[i,t,level(i)+.032]),pig,glass);
        if(patch){
          bar([u+4,a+2,level(u+4)+.06],[v-4,a+2,level(v-4)+.06],.15,.13,'flash');
          stats.plates++;
        }else{
          if((j+side)%3===0)stripe(u+11,u+4,2.5,'highlight');
          if((j+2*side)%5===1)stripe(u+20,u+13,3.74,'wash');
          stats.panes++;
        }
        bar([u,a,level(u)+.07],[v,a,level(v)+.07],.2,.19,'iron');
        const k=side?r:x;
        tin(k-.49,a-.52,k+.49,a+.52,h+.4,y+.13,'frame');
      }
    }
    tin(m-1,z-.4,m+1,s+.4,peak-.13,peak+.25,'iron','frost');
    stats.greenhouses++;
  }
  house(2147,208,2219,280,R,5,[4],'sage','jade');
  house(2432,206,2507,272,R,4,[2],'mint','dark');
  house(2147,335,2209,482,W,11,[2,9],'mist','fern');
  // R96 paired lights: one clear and the other patched over two of its bays.
  for(const x of [2276,2350]){
    const slope=(_,z)=>R+2.83-(z-226)*.096;
    tin(x,225,x+44,245,R,R+.48,'iron','tar');
    slab(rect(x,226,x+44,244),R+.48,slope,'cross',metal,'seal');
    for(let j=0;j<3;j++){
      const l=x+1+j*14,k=x===2350&&j;
      slab(rect(l,227,l+13,243),slope,(u,z)=>slope(u,z)+.075,'seal',k?metal:glass,k?(j===2?'foil':'brown'):'mint');
      if(k)tin(l+1,239,l+12,240,R+1.58,R+1.79,'old');
    }
    tin(x,225,x+44,227,R+2.69,R+2.99,'lead','chalk');stats.lights++;
  }
  // R33: the collector stands on four brackets, above and apart from its
  // drip shadow. A downpipe turns into the original yard by the water butt.
  const rake=(_,z)=>E+4.19-(z-384)*.09;
  for(const x of [2427,2493])for(const z of [386,405]){
    tin(x-1.34,z-1.34,x+1.34,z+1.34,E,rake(x,z),'frame');
    bar([x,z,E+.57],[x+(x===2427?10:-10),z,rake(x,z)-.12],.22,.23,'iron');
  }
  slab(rect(2421,384,2499,408),(_,z)=>rake(0,z)-.245,rake,'seal',metal,'screen');
  for(let x=2421;x<=2499;x+=13)bar([x,384,rake(x,384)+.13],[x,408,rake(x,408)+.13],.18,.18,'blue');
  tin(2420,407,2500,409,E+1.81,E+2.25,'iron','grey');
  tin(2510,417,2534,431,E,E+1.08,'foil','zinc');
  tin(2510,417,2534,431,E+1.08,E+1.29,'frame','old');
  const pipe=[[2422,408,E+2.02],[2422,435,E+.56],[2398.5,435,E+.55],[2398.5,435,1.21],[2388,435,.5],[2388,453,.43],[2375,453,.4]];
  for(let i=1;i<pipe.length;i++)bar(pipe[i-1],pipe[i],.37,.37,'blue');
  for(const y of [2.2,5.9,9.36])tin(2396.99,433,2400.4,437,y,y+.24,'lead');
  // Pale service room and the old vine lattice above the copper return.
  tin(2414,333,2500,362,E,E+3.38,'slate','tile');
  tin(2413,332,2501,363,E+3.38,E+3.69,'iron','tile');
  face([[2426,362.1,E+3.19],[2426,362.1,E+.25],[2485,362.1,E+.25],[2485,362.1,E+3.19]],'lattice');
  for(let x=2426;x<=2484;x+=14.5)tin(x-.4,362,x+.4,362.9,E+.25,E+3.2,'foil');
  for(const x of [2427,2440,2468])bar([x,363,E+.71],[x+14,363,E+2.78],.16,.14,'moss');
  // #453/454 remain at the old slab band's foot. Pick up the exact planted
  // and fallow textures before raising low edge strips around their soil.
  box(2261,353,2373,380,0,.071,'lead',stone,'slabs');
  for(const x of [2256,2325]){
    slab(chamfer(x,385,x+53,414,3),0,.081,'soil',stone,'straw');
    box(x+3,388,x+50,405,.081,.105,'soil',stone,x===2256?'bed':'fallow');
    for(const u of [x+2.1,x+49.5])box(u,388,u+1.3,411,.081,.122,'clay',stone);
    for(const z of [387,406,410])box(x+3,z,x+50,z+.79,.081,.121,'straw',stone,'clay');
    stats.beds++;
  }
  return {stats,groups:groups(k=>'r277-northeast-nursery-'+k)};
}
