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
  'dining-01':Object.freeze(['s','e']),
  'r277-visual-east-exhibition-north-hall-1':Object.freeze(['s','e']),
  'r277-visual-east-exhibition-east-link-1':Object.freeze(['e']),
  'r277-visual-east-exhibition-south-hall-1':Object.freeze(['e']),
  'r277-visual-east-exhibition-south-hall-2':Object.freeze(['s'])
});
export const TILED_LOOK_REPLACED_FACES=WALLS;

function facade(spec){
  const {id,axis,plane,u0,u1,top,pal,bands,spacing,entry}=spec;
  const name=(role,i)=>id+'.'+role+'.'+i;
  let i=0;
  const box=(lo,hi,de,fr,h0,h1,c,kind='stone',role='panel')=>{
    if(hi-lo<.02||h1-h0<.02)return;
    add(name(role,++i),axis==='s'?[lo,plane+de,hi,plane+fr]:[plane+de,lo,plane+fr,hi],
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
    const [lo,hi]=bands[row];
    if(prior===3&&entry){
      split(u0,u1,3.62,Math.min(lo,entry.top),entry.width);
      wall(u0,u1,entry.top,lo);
    }else wall(u0,u1,Math.max(3.62,prior),lo);
    let prev=u0;
    for(let k=0;k<count;k++){
      const patch=(k+row+spec.pattern)%5===2;
      const cx=u0+4.5+(k+.5)*step;
      const aperture=Math.min(step-2,step*(spec.glassRatio??.62))*(patch?.81:1);
      const a=cx-aperture/2,b=cx+aperture/2;
      wall(prev,a,lo,hi,patch?pal.warm:pal.wall,'masonry-pier');
      box(a,b,-6.2,-5.75,lo,hi,pal.shade,'stone','dark-inner-jamb');
      const color=pal.glazing[(k+row*3+spec.pattern)%pal.glazing.length];
      box(a+.63,b-.63,-5.62,-4.25,lo+.17,hi-.16,color,'glass','inset-opaque-glass');
      box(a,b,-4.4,1.2,lo-.095,lo+.12,pal.edge,'stone','window-sill');
      box(a,b,-3,1.1,hi-.11,hi+.10,pal.mortar,'stone','window-lintel');
      box(a+.63,a+.94,-4.25,-2.8,lo+.16,hi-.15,pal.metal,'metal','jamb-frame');
      box(b-.94,b-.63,-4.25,-2.8,lo+.16,hi-.15,pal.metal,'metal','jamb-frame');
      if(aperture>11){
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

const expected=new Set(partList.map(x=>x.id));
if(expected.size!==partList.length)throw Error('Duplicate R277 landmark part key');
export const TILED_LOOK_PARTS=Object.freeze(partList);
