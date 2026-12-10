// R277 shape-led close-up dressing. Every number is a real outdoor coordinate;
// the look layer never participates in picking, movement, doors, loot or saves.
// x/z: native source pixels, Y: existing gameplay world height (ground Y = 3).
const colors=Object.freeze({
  canteen:{wall:[115,118,110],warm:[140,133,110],edge:[101,115,107],mortar:[89,101,94],
    plinth:[110,115,110],zinc:[83,103,102],drip:[67,87,85],patch:[141,116,85],metal:[99,111,110],
    glazing:[[53,77,85],[68,93,94],[48,65,73],[79,96,89]],shade:[37,48,48],light:[133,152,145]},
  east:{wall:[101,118,122],warm:[116,125,118],edge:[81,102,109],mortar:[66,81,85],
    plinth:[95,107,108],zinc:[75,99,104],drip:[59,78,82],patch:[126,116,91],metal:[95,119,122],
    glazing:[[57,87,101],[71,103,114],[46,70,84],[81,104,110]],shade:[30,49,57],light:[120,147,151]},
});
const partList=[];
const r=(v)=>Math.round(v*10000)/10000;
const add=(id,boxPx,y,color,response,role)=>{
  const box=boxPx.map(r),levels=y.map(r);
  if(!(box[0]<box[2]&&box[1]<box[3]&&levels[0]<levels[1]))throw Error('Invalid R277 landmark part '+id);
  partList.push(Object.freeze({id,boxPx:Object.freeze(box),y:Object.freeze(levels),color:Object.freeze([...color]),response,role}));
};
const WALLS=Object.freeze({
  'dining-01':Object.freeze(['s','e','n','w']),
  'r277-visual-east-exhibition-north-hall-1':Object.freeze(['s','e','n','w']),
  'r277-visual-east-exhibition-east-link-1':Object.freeze(['e','w','s','n']),
  'r277-visual-east-exhibition-south-hall-1':Object.freeze(['e','n','w','s']),
  'r277-visual-east-exhibition-south-hall-2':Object.freeze(['s','e','w']) // shared north seam remains native
});
export const TILED_LOOK_REPLACED_FACES=WALLS;

function facade(spec){
  const {id,axis,plane,u0,u1,top,pal,bands,spacing,entry}=spec;
  const name=(role,i)=>id+'.'+role+'.'+i;
  let i=0;
  const box=(lo,hi,de,fr,h0,h1,c,kind='stone',role='panel')=>{
    if(hi-lo<.02||h1-h0<.02)return;
    const reverse=axis==='n'||axis==='w', flat=axis==='s'||axis==='n';
    const near=reverse?plane-fr:plane+de, far=reverse?plane-de:plane+fr;
    add(name(role,++i),flat?[lo,near,hi,far]:[near,lo,far,hi],
      [h0,h1],c,kind,role);
  };
  const wall=(lo,hi,h0,h1,c=pal.wall,role='wall')=>box(lo,hi,-3,0,h0,h1,c,'stone',role);
  const split=(lo,hi,h0,h1,door)=>{
    if(!door){wall(lo,hi,h0,h1);return;}
    const dl=Math.max(lo,door[0]),dr=Math.min(hi,door[1]);
    if(dl>=dr){wall(lo,hi,h0,h1);return;}
    wall(lo,dl,h0,h1);wall(dr,hi,h0,h1);
  };
  // Continuous well behind the visible wall, so a ray cannot pass through a bay.
  box(u0,u1,-8,-6.6,3,top,pal.shade,'stone','sealed-facade-rear');
  const footing=entry?[entry.x-12,entry.x+12]:null;
  const baseLip=spec.lowOverhang??2.8;
  const splitFoot=footing?[[u0,footing[0]],[footing[1],u1]]:[[u0,u1]];
  for(const [a,b] of splitFoot){
    box(a,b,-3,Math.max(0,baseLip-.4),3,3.49,pal.plinth,'stone','base-plinth');
    box(a,b,-2.2,baseLip,3.49,3.62,pal.mortar,'stone','plinth-cap-shadow');
  }
  // Stone eaves read in silhouette, not on a painted facade.
  box(u0-1,u1+1,-4,spec.overhang??13,top-.43,top-.05,pal.edge,'metal','projecting-eave');
  box(u0-1,u1+1,-1,(spec.overhang??13)+.7,top-.56,top-.41,pal.drip,'metal','recessed-drip-lip');
  let prior=3;
  const usable=u1-u0-9;
  const count=Math.max(2,Math.round(usable/spacing));
  const step=usable/count;
  for(let row=0;row<bands.length;row++){
    const [lo,hi,layout]=bands[row];
    if(prior===3&&entry){
      split(u0,u1,3.62,Math.min(lo,entry.top),entry.width);
      wall(u0,u1,entry.top,lo);
    }else wall(u0,u1,Math.max(3.62,prior),lo);
    let prev=u0;
    for(let k=0;k<(layout??{length:count}).length;k++){
      const visual=layout?.[k], mode=visual?.[2]??'glass';
      const patch=visual?mode!=='glass':(k+row+spec.pattern)%5===2;
      const cx=visual?u0+(u1-u0)*visual[0]:u0+4.5+(k+.5)*step;
      const aperture=visual?(u1-u0)*visual[1]:Math.min(step-2,step*(spec.glassRatio??.62))*(patch?.81:1);
      const a=cx-aperture/2,b=cx+aperture/2;
      if(a<prev||b>u1)throw Error('Rear bay outside R277 face '+id);
      wall(prev,a,lo,hi,patch?pal.warm:pal.wall,'masonry-pier');
      box(a,b,-6.2,-5.75,lo,hi,pal.shade,'stone','dark-inner-jamb');
      const color=pal.glazing[(k+row*3+spec.pattern)%pal.glazing.length];
      if(mode==='glass'){
        box(a+.63,b-.63,-5.62,-4.25,lo+.17,hi-.16,color,'glass','inset-opaque-glass');
      }else if(mode==='infill'){
        box(a+.63,b-.63,-5.62,-3.92,lo+.17,hi-.16,pal.warm,'stone','rear-patched-infill');
        box(a+1.6,b-1.6,-3.9,-3.57,lo+(hi-lo)*.47,lo+(hi-lo)*.50,pal.mortar,'stone','rear-infill-joint');
      }else{
        box(a+.63,b-.63,-5.62,-4.27,lo+.17,hi-.16,pal.drip,'metal','rear-closed-louver');
        for(let slat=1;slat<5;slat++){
          const y=lo+.2+(hi-lo-.36)*slat*.2;
          box(a+.92,b-.92,-4.3,-3.52,y,y+.065,pal.metal,'metal','rear-louver-slat');
        }
      }
      box(a,b,-4.4,1.2,lo-.095,lo+.12,pal.edge,'stone','window-sill');
      box(a,b,-3,1.1,hi-.11,hi+.10,pal.mortar,'stone','window-lintel');
      box(a+.63,a+.94,-4.25,-2.8,lo+.16,hi-.15,pal.metal,'metal','jamb-frame');
      box(b-.94,b-.63,-4.25,-2.8,lo+.16,hi-.15,pal.metal,'metal','jamb-frame');
      if(aperture>11&&mode==='glass'){
        box(cx-.24,cx+.24,-4.22,-2.7,lo+.15,hi-.14,pal.metal,'metal','window-mullion');
        if(k%3===1)box(a+.65,b-.65,-4.25,-3.05,lo+.67,lo+.8,pal.light,'metal','glazing-transom');
      }
      if(patch&&row===0){
        const p=Math.min(u1-1.1,b+1);
        box(p,p+.75,-.1,.75,lo+.21,lo+.88,pal.patch,'metal','patch-plate');
      }
      prev=b;
    }
    wall(prev,u1,lo,hi,pal.wall,'end-pier');
    prior=hi;
  }
  wall(u0,u1,prior,top);
  if(entry){
    const [dl,dr]=entry.width,dc=entry.x;
    box(dl+.38,dr-.38,-5.8,-4.85,3.06,entry.top-.12,pal.shade,'metal','closed-door-opaque');
    box(dl+.35,dl+.79,-5,0,3.05,entry.top-.13,pal.patch,'metal','door-jamb');
    box(dr-.79,dr-.35,-5,0,3.05,entry.top-.13,pal.patch,'metal','door-jamb');
    box(dc-.22,dc+.22,-4.86,-3.69,3.12,entry.top-.13,pal.metal,'metal','door-center-strip');
    box(dl,dr,-3.5,1.8,entry.top-.17,entry.top+.09,pal.mortar,'stone','door-head');
    for(const [a,b,y] of [[-16,16,3.12],[-13,13,3.25],[-10,10,3.39]]){
      const depth=y===3.12?12:y===3.25?8:4;
      box(dc+a,dc+b,-2.8,depth,3.01,y,pal.plinth,'stone','existing-step-dressing');
    }
  }
  return box;
}

const c=colors.canteen;
const canteen=facade({id:'dining-01.s',axis:'s',plane:3623,u0:403.75,u1:638.75,top:15.6,
  pal:c,bands:[[5.95,7.61],[8.88,10.59],[11.83,13.46]],spacing:27,pattern:1,overhang:10,lowOverhang:0,
  entry:{x:522.5,width:[511,534],top:5.57}});
// Original R277 south awning: patched zinc, separate projecting drip edge and two grounded supports.
canteen(491,554,-1,17,6.94,7.29,c.zinc,'metal','canteen-entry-canopy');
canteen(491,554,15.9,18.5,6.8,7.13,c.mortar,'metal','canteen-entry-drip');
canteen(514,548,0,15.7,7.26,7.40,c.patch,'metal','canteen-asymmetric-repair-seam');
canteen(494,550,8.1,11.2,6.86,6.97,c.edge,'metal','canteen-under-canopy-girder');
for(const x of [495,548]){
  canteen(x-1.35,x+1.35,11.5,14.3,3.16,6.94,c.metal,'metal','canteen-support');
  canteen(x-2.1,x+2.1,10.55,15.25,3,3.24,c.plinth,'stone','canteen-support-foot');
  canteen(x-1.56,x+1.56,11.25,14.55,6.58,6.81,c.patch,'metal','canteen-bracket');
}
canteen(422,424.8,.2,2.5,3.61,14.96,c.drip,'metal','canteen-downpipe');
canteen(602,604.7,.3,2.6,3.58,14.94,c.zinc,'metal','canteen-downpipe');


facade({id:'dining-01.e',axis:'e',plane:638.75,u0:3319,u1:3623,top:15.6,pal:c,
  bands:[[5.58,7.53],[8.91,10.8],[11.81,13.57]],spacing:49,pattern:4,overhang:8,lowOverhang:0});
// R84 awning plate was at x508..545 in the authored map: real raised bowl mark, no text or emissive cue.
canteen(509,537,16.55,18.6,6.16,6.72,[57,77,78],'metal','existing-canteen-plate');
for(const [lo,hi,a,b] of [[515.5,530.5,6.50,6.58],[517,529,6.43,6.51],[518.6,527.4,6.35,6.44],[520,526,6.30,6.36],[519.2,527.0,6.26,6.31]]){
  canteen(lo,hi,18.57,18.91,a,b,[199,179,136],'metal','existing-canteen-bowl');
}
// R272 actual west smoke-glass and east misted teal strips [470,494] and [570,594].
// The visible texture was shot with roof lift: lay these on the registered roof, not at apparent ground Y.
for(const [index,x,tint,patch] of [[0,470,[135,110,79],[153,120,82]],[1,570,[78,107,109],[139,117,83]]]){
  add('dining-01.skylight-base.'+index,[x,3351,x+24,3587],[15.62,16.0],c.edge,'metal','canteen-skylight-upstand');
  add('dining-01.skylight-sill.'+index,[x+.8,3352,x+23.2,3586],[15.97,16.18],c.mortar,'metal','canteen-skylight-underframe');
  for(let i=0;i<8;i++){
    const z=3355+28*i, replaced=(i+index*2)%5===2;
    add('dining-01.skylight-cell.'+index+'.'+i,[x+2,z,x+22,z+23],[16.19,16.72],
      replaced?patch:tint,replaced?'metal':'glass','canteen-closed-skylight-cell');
    add('dining-01.skylight-crossbar.'+index+'.'+i,[x+1.5,z+23.45,x+22.5,z+24.95],[16.18,16.66],c.edge,'metal','canteen-skylight-crossbar');
  }
}

const e=colors.east;
facade({id:'east.north.s',axis:'s',plane:1472,u0:2144,u1:2656,top:21,pal:e,
  bands:[[5.25,7.58],[10.1,12.66],[14.57,17.01]],spacing:55,pattern:2,overhang:15});
facade({id:'east.north.e',axis:'e',plane:2656,u0:1120,u1:1472,top:21,pal:e,
  bands:[[5.35,7.63],[10.24,12.73],[14.71,17.02]],spacing:65,pattern:0,overhang:12,lowOverhang:0});
const link=facade({id:'east.link.e',axis:'e',plane:2688,u0:1472,u1:1728,top:13,pal:e,
  bands:[[4.43,10.88]],spacing:37,pattern:4,overhang:10,glassRatio:.78});
facade({id:'east.south.e',axis:'e',plane:2688,u0:1760,u1:2112,top:22,pal:e,
  bands:[[5.38,8.01],[10.28,12.88],[15.06,17.69]],spacing:59,pattern:3,overhang:13,lowOverhang:0});
const south=facade({id:'east.south.s',axis:'s',plane:2144,u0:2144,u1:2656,top:22,pal:e,
  bands:[[5.31,8.0],[10.31,12.64],[15.02,17.74]],spacing:58,pattern:1,overhang:14,lowOverhang:0});
link(1585,1628,-12,-.7,3.03,4.38,e.plinth,'stone','integral-bench-base');
link(1587,1626,-11.91,.6,4.35,4.58,e.patch,'wood','integral-bench-cap');
south(2194,2201,-3,.86,4.68,21.41,e.drip,'metal','permanent-downpipe');
south(2592,2598,-3,.94,4.68,21.46,e.drip,'metal','permanent-downpipe');
// Stepped sawtooth skylight caps and one closed maintenance hood. No scene markers or fake entrances.
for(const [k,x,z,w,d,base] of [[1,2284,1204,162,57,21],[2,2410,1852,162,60,22]]){
  for(let i=0;i<3;i++){
    const n=i*5;
    add('east.closed-ridge.'+k+'.'+i,[x,z+n,x+w,z+d-n],[base+.02+i*.27,base+.34+i*.27],
      i===1?e.glazing[k]:e.zinc,i===1?'glass':'metal','stepped-skylight-cap');
  }
}
add('east.link.repair-coffer',[2570,1663,2630,1695],[13.02,13.79],e.patch,'metal','roof-repair-coffer');


// Reverse-view envelope. Previous seven faces and their materials remain unchanged;
// only exposed returns are dressed, with the original shared north seam left intact.
const cr={...c,zinc:[83,94,81],wall:[115,118,110],patch:[153,120,82],shade:[37,48,48],
  glazing:[[63,82,79],[72,86,82],[57,77,78],[78,107,109]]}; // R208 #455–457, R84/R272
const er={...e,zinc:[88,103,102],plinth:[125,127,111],edge:[118,135,132],patch:[153,139,107],
  glazing:[[54,81,91],[72,102,112],[49,69,81],[78,108,118]]}; // R252 #636–639 and R268 #713–716
const block='infill', air='louver';
const b0=[[.11,.10],[.29,.14],[.48,.09,block],[.64,.13],[.83,.14]];
const b1=[[.14,.12],[.33,.15,air],[.52,.11],[.70,.10],[.88,.12]];
const b2=[[.14,.13],[.34,.13],[.53,.09],[.71,.13,block],[.89,.11]];
const e0=[[.09,.11],[.25,.13],[.42,.09,block],[.56,.13],[.73,.12],[.90,.12]];
const e1=[[.11,.12],[.28,.09],[.43,.11],[.59,.13,air],[.77,.11],[.91,.08]];
const e2=[[.12,.13],[.30,.14],[.47,.10],[.63,.10,block],[.79,.12],[.92,.07]];
const e3=[[.09,.105],[.23,.095,block],[.39,.135],[.56,.15],[.75,.112,air],[.91,.100]];
const t0=[[.15,.17],[.38,.19,air],[.64,.16],[.85,.15,block]];
const t1=[[.14,.16],[.37,.16],[.61,.17],[.86,.15,air]];
const mark=(fl,u,d0,d1,y0,y1,pal)=>
  fl(u-.8,u+.8,d0,d1,y0,y1,pal.mortar,'stone','rear-sill-drip-stone');
function shelf(fl,start,end,height,pal){
  fl(start,end,-.6,13.4,height,height+.28,pal.zinc,'metal','rear-shelter-eave');
  fl(start,end,12.85,14.7,height-.12,height+.13,pal.drip,'metal','rear-shelter-drip-edge');
  for(const q of [start+5.8,end-6.2]){
    fl(q-1.3,q+1.3,-.7,7.3,height-.38,height-.03,pal.edge,'metal','rear-shelter-bracket');
    fl(q-.95,q+.95,-.7,4,height-.66,height-.34,pal.drip,'metal','rear-shelter-bracket');
  }
}
const cafNorth=facade({id:'dining-01.n',axis:'n',plane:3319,u0:403.75,u1:638.75,top:15.6,pal:cr,
  bands:[[6.16,8.11,b0],[9.17,11.29,b1],[12.05,13.99,b2]],spacing:42,pattern:0,lowOverhang:0,overhang:8});
shelf(cafNorth,427,497,5.89,cr);
cafNorth(418,421,-2.3,.75,4.89,14.63,cr.drip,'metal','rear-permanent-drain');
cafNorth(566,569,-2.1,.77,4.91,10.59,cr.zinc,'metal','rear-permanent-drain');
mark(cafNorth,520,-.18,.21,3.66,5.66,cr);mark(cafNorth,583,-.2,.21,4.90,6.1,cr);
const cafWest=facade({id:'dining-01.w',axis:'w',plane:403.75,u0:3319,u1:3623,top:15.6,pal:cr,
  bands:[[7.85,9.53,[[.17,.11,air],[.35,.12],[.62,.14,block],[.85,.14]]],
    [11.30,13.36,[[.12,.085],[.30,.14],[.48,.08,block],[.65,.12],[.84,.13]]]],spacing:48,pattern:2,lowOverhang:0,overhang:8});
shelf(cafWest,3470,3556,6.24,cr);
// R208 #456: visible closed lower service annex, kept entirely in the original blocked cells.
// No doorway, light beacon, container or interaction is authored here.
add('dining-01.old-annex-body',[356,3334,409,3422],[3.31,7.64],cr.plinth,'stone','old-service-annex');
add('dining-01.old-annex-base',[356,3334,409,3422],[3,3.31],cr.mortar,'stone','rear-pipe-foot-stone');
add('dining-01.old-annex-tin',[353,3329,410,3427],[7.61,7.89],cr.zinc,'metal','rear-shelter-eave');
add('dining-01.old-annex-step-cap',[360,3337,408,3423],[7.84,8.16],cr.edge,'metal','rear-stepped-canopy');
for(const z of [3349,3382,3405]){
  add('dining-01.old-annex-fold.'+z,[355, z,409,z+.9],[7.90,8.00],cr.patch,'metal','rear-cap-fold-seam');
}
cafWest(3468,3472,-3,1.5,4.84,13.14,cr.drip,'metal','rear-permanent-drain');
mark(cafWest,3508,-.2,.16,3.66,6.43,cr);mark(cafWest,3599,-.18,.18,3.67,7.25,cr);
const nr=facade({id:'east.north.n',axis:'n',plane:1120,u0:2144,u1:2656,top:21,pal:er,
  bands:[[6.16,8.48,e0],[10.68,12.90,e1],[15.11,17.22,e2]],spacing:74,pattern:1,lowOverhang:0,overhang:11});
shelf(nr,2527,2600,5.50,er);
mark(nr,2512,-.3,.17,3.72,8.78,er);mark(nr,2282,-.3,.18,3.68,5.55,er);
const nw=facade({id:'east.north.w',axis:'w',plane:2144,u0:1120,u1:1472,top:21,pal:er,
  bands:[[6.35,8.56,t0],[10.91,13.41,e3],[15.41,17.58,t1]],spacing:70,pattern:3,lowOverhang:0,overhang:10});
shelf(nw,1254,1359,5.85,er);
nw(1230,1234,-1.9,2.15,4.84,18.31,er.drip,'metal','rear-permanent-drain');
mark(nw,1232,-.2,.22,3.66,8.01,er);
const sw=facade({id:'east.south.w',axis:'w',plane:2144,u0:1760,u1:2112,top:22,pal:er,
  bands:[[5.97,8.17,b1],[10.6,13.27,e2],[15.41,18.12,t0]],spacing:64,pattern:4,lowOverhang:0,overhang:13});
shelf(sw,1987,2080,5.63,er);
sw(1989,1993,-1.8,2.22,4.81,19.67,er.drip,'metal','rear-permanent-drain');
mark(sw,1948,-.18,.19,3.66,7.29,er);mark(sw,2049,-.19,.21,4.86,7.91,er);
const sn=facade({id:'east.south.n',axis:'n',plane:1760,u0:2144,u1:2688,top:22,pal:er,
  bands:[[6.26,8.71,e3],[10.95,13.25,e1],[15.65,18.04,e0]],spacing:90,pattern:2,lowOverhang:0,overhang:12});
shelf(sn,2261,2375,5.72,er);
mark(sn,2213,-.24,.24,3.66,6.7,er);mark(sn,2470,-.18,.22,4.7,8.74,er);
const ew=facade({id:'east.link.w',axis:'w',plane:2560,u0:1472,u1:1728,top:13,pal:er,
  bands:[[5.14,10.7,[[.15,.16],[.34,.14,air],[.52,.13],[.70,.13,block],[.86,.12]]]],spacing:43,pattern:0,lowOverhang:0,overhang:7});
shelf(ew,1516,1591,4.95,er);
ew(1527,1579,-.8,8.9,3.0,3.31,er.plinth,'stone','rear-sheltered-landing');
ew(1529,1580,8.42,9.1,3.0,3.28,er.mortar,'stone','rear-landing-bevel');
mark(ew,1619,-.22,.21,3.67,6.69,er);
const es=facade({id:'east.link.s',axis:'s',plane:1728,u0:2560,u1:2688,top:13,pal:er,
  bands:[[5.34,10.48,[[.25,.28,air],[.71,.31]]]],spacing:58,pattern:0,lowOverhang:0,overhang:9});
shelf(es,2584,2655,4.97,er);

// Internal joins stay solid. Only the 32 px exposed return gets casing/vents;
// the adjacent bulk is a closed seam, never a new passage or fake doorway.
function closedReturn(id,axis,plane,span,exposed,top,pal,dress=true){
  const [lo,hi]=span,[v0,v1]=exposed;
  let n=0;
  const slab=(a,b,de,fr,h0,h1,color,response,role)=>{
    if(a>=b||h0>=h1)return;
    const flip=axis==='n'||axis==='w', d=flip?plane-fr:plane+de,e=flip?plane-de:plane+fr;
    add(id+'.'+role+'.'+ ++n,axis==='n'||axis==='s'?[a,d,b,e]:[d,a,e,b],[h0,h1],color,response,role);
  };
  if(!dress){slab(lo,hi,-3.2,0,3,top,pal.wall,'stone','sealed-facade-rear');return;}
  slab(lo,v0,-3.2,0,3,top,pal.wall,'stone','sealed-facade-rear');
  slab(v1,hi,-3.2,0,3,top,pal.wall,'stone','sealed-facade-rear');
  slab(v0,v1,-3.2,0,3.71,top,pal.wall,'stone','sealed-facade-rear');
  slab(v0,v1,-3.2,0,3,3.71,pal.plinth,'stone','rear-foot-material-band');
  slab(v0,v1,-1.9,6.2,top-.31,top+.04,pal.edge,'metal','rear-shelter-eave');
  slab(v0+6,v1-5,.12,1.3,5.6,6.59,pal.drip,'metal','rear-closed-louver');
  for(const y of [5.72,5.95,6.18,6.41])slab(v0+7,v1-6,1.2,1.42,y,y+.08,pal.metal,'metal','rear-louver-slat');
}
closedReturn('east.link.n','n',1472,[2560,2688],[2656,2688],13,er);
closedReturn('east.south.s-seam','s',2112,[2144,2688],[2656,2688],22,er);
closedReturn('east.south-end.w','w',2144,[2112,2144],[2112,2144],22,er);
closedReturn('east.south-end.e','e',2656,[2112,2144],[2112,2144],22,er);

const expected=new Set(partList.map(x=>x.id));
if(expected.size!==partList.length)throw Error('Duplicate R277 landmark part key');
export const TILED_LOOK_PARTS=Object.freeze(partList);
