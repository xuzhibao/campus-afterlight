// 北楼归灯 · This outdoor overlay belongs to the watch ledger only. No
// source pixels, navigation, building picks or tactical pins are replaced.
import {structureKit,chamfer,mat} from './tiled-structure-kit.js';
import {linearColor} from './tiled-light.js';

// R197 #1134: the complete 16 × 8 px work site lies on old stone and
// misses #1137's inlay. The topmost pin is only 27 mm above the paving.
// The paired lids echo the west/east classrooms; the copper is never lit.
function cover(world,north){
  const chip=(a,b,r=a,s=b)=>[a+.5,b+.5,r+.5,s+.5];
  const pigment={
    joint:chip(1463,531),iron:chip(1485,503),edge:chip(1462,521),
    rail:chip(1453,516),oxide:chip(1487,484),bone:chip(1864,157),
    zinc:chip(1471,230,1505,241),copper:chip(1509,170,1515,176),
    repair:chip(1474,176,1476,185),
    worn:chip(846,784),brass:chip(741,1664),patina:chip(1564,525)
  };
  const {slab,box,groups}=structureKit((x,z)=>world(1504+x,720+z),north,pigment,2816,3840,{members:0});
  const plate=(l,t,r,b,y,h,col)=>box(l,t,r,b,y,h,'iron',mat.metal,col,false);
  // A broad dark rebate and a rolled brass rim survive the 16 x 8 px
  // plan's foreshortening. The two worn handles sit outboard of the boots.
  slab(chamfer(-7.96,-3.96,7.96,3.96,.93),0,.005,'joint',mat.metal,'joint',false);
  slab(chamfer(-7.47,-3.47,7.47,3.47,.84),.005,.011,'iron',mat.metal,'worn',false);
  slab(chamfer(-6.79,-2.79,6.79,2.79,.55),.011,.015,'rail',mat.metal,'joint',false);
  for(const side of [-1,1]){
    const x=side*3.38;
    const lid=side<0?'patina':'zinc';
    slab(chamfer(x-2.93,-2.37,x+2.93,2.37,.42),.015,.019,'iron',mat.metal,lid,false);
    // The paired rows of three echo the six classroom panes. These
    // are unlit metal, so neither the ferrules nor the rim imply power.
    plate(x-2.54,-2.06,x+2.54,-.14,.019,.021,'iron');
    for(const u of [-1.62,0,1.62]){
      plate(x+u-.61,-1.88,x+u+.61,-.28,.021,.024,'joint');
      plate(x+u-.46,-1.79,x+u+.46,-.75,.024,.027,'brass');
    }
    const grip=x+side*.51;
    plate(grip-1.92,.26,grip+1.92,2.06,.019,.022,'joint');
    plate(grip-1.69,1.04,grip+1.69,1.91,.022,.025,'copper');
    plate(grip-1.4,1.04,grip+1.4,1.42,.025,.027,'bone');
    const u=side*6.84;
    for(const z of [-2.17,.64])plate(u-.52,z,u+.52,z+1.53,.011,.025,'brass');
  }
  // One bent repair strip on the west rim and a cold seam on the east.
  plate(-5.42,2.62,-2.68,3.39,.011,.017,'repair');
  plate(2.81,-3.39,4.43,-2.62,.011,.017,'edge');
  const [mesh]=groups(()=>'r277-north-watch-hatch');
  return {...mesh,tiledScenario:'north-watch',tiledCastShadow:false,tiledStructure:false};
}

// Each warm pane lives inside its existing blind recess. The original front
// transom, side returns, metal mullions and sloped sill win the depth test.
// Even the nearest glint is 26 mm behind the shallowest (58 mm) muntin.
const tones=[
  [109,65,46],[161,83,41],[210,113,49],[237,148,61],
  [251,180,80],[255,205,117],[255,233,167],[255,247,202]
].map(linearColor);
function receivers(world,bays){
  const pos=[],normal=[],idx=[],color=[];
  // Uneven curtains, two differently positioned desk silhouettes, and a
  // short fluorescent reflection below the dark top light. Units: 36 × 14.
  const cuts=[[3,6,2,4],[6,1,4,18],[2,3,3,12],[4,2,4,19],[1,7,3,6],[5,3,2,13]];
  for(const [i,{left:[l,z,lo],right:[r,,hi]}] of bays.entries()){
    const [a,b,s,x]=cuts[i];
    function band(u,v,w,h,shade,layer=0){
      const n=pos.length/3,t=tones[shade];
      for(const [col,row] of [[u,h],[u,v],[w,v],[w,h]]){
        const [X,Z]=world(l+.14+col*(r-l-.28)/36,z+.04+.04*layer);
        pos.push(X,3+lo+.034+row*(hi-lo-.074)/14,Z);
        normal.push(0,0,1);color.push(...t);
      }
      idx.push(n,n+1,n+2,n,n+2,n+3);
    }
    band(0,0,36,14,2);
    band(a,0,36-b,6,3,1);
    band(a,6,36-b,14,4,1);
    band(a+1,9,35-b,13,5,2);
    band(10-i%3,11,25+i%3,12,i===1||i===4?6:7,3);
    band(0,0,1,14,0,1);
    band(35,0,36,14,1,1);
    if(a>2)band(a-2,0,a-1,14,1,1);
    if(b>2)band(37-b,0,38-b,14,1,1);
    band(1,0,35,1,1,2);
    band(x,0,x+9,s,0,3);
    band(x+10,1,x+13,2,2,3);
  }
  return {name:'r277-north-watch-glass',tiledView:'angled',tiledSignal:'north-watch',
    tiledMaterial:mat.glass,tiledStructure:true,tiledCastShadow:false,
    pos:new Float32Array(pos),normal:new Float32Array(normal),
    color:new Float32Array(color),idx:new Uint32Array(idx)};
}
export function makeNorthWatch(world,north,bays){
  return [cover(world,north),receivers(world,bays)];
}
