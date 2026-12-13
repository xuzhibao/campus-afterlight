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
    repair:chip(1474,176,1476,185)
  };
  const {slab,box,groups}=structureKit((x,z)=>world(1504+x,720+z),north,pigment,2816,3840,{members:0});
  const plate=(l,t,r,b,y,h,col)=>box(l,t,r,b,y,h,'iron',mat.metal,col,false);
  slab(chamfer(-7.96,-3.96,7.96,3.96,.93),0,.005,'joint',mat.metal,'joint',false);
  slab(chamfer(-7.63,-3.63,7.63,3.63,.73),.005,.011,'iron',mat.metal,'copper',false);
  slab(chamfer(-7.12,-3.12,7.12,3.12,.53),.011,.015,'rail',mat.metal,'joint',false);
  for(const side of [-1,1]){
    const x=side*3.45;
    slab(chamfer(x-3.18,-2.85,x+3.18,2.85,.42),.015,.019,'iron',mat.metal,side<0?'oxide':'zinc',false);
    // Three brass ferrules, their rebates and a return lip in each casting.
    plate(x-2.46,-1.98,x+2.46,-.12,.019,.021,'rail');
    for(const u of [-1.55,0,1.55]){
      plate(x+u-.56,-1.79,x+u+.56,-.31,.021,.024,'joint');
      plate(x+u-.36,-1.54,x+u+.36,-.94,.024,.027,'copper');
    }
    plate(x-1.45,.65,x+1.45,1.64,.019,.022,'iron');
    plate(x-1.07,1.28,x+1.07,1.63,.022,.025,side<0?'edge':'bone');
    for(const z of [-2.41,1.92])plate(x-2.87,z,x-2.37,z+.49,.019,.025,'bone');
    const u=x+side*3.2;
    for(const z of [-2.8,1.53])plate(u-.45,z,u+.45,z+1.27,.011,.025,'copper');
  }
  plate(-6.2,1.18,-4.81,1.75,.019,.023,'repair');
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
