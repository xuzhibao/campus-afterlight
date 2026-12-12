import {tiledLineClear,worldFromPixel} from './tiled-campus.js';
import {WEST_RELAY_NOTE} from './tiled-field-note.js';
import {WEST_STAND_AID} from './tiled-aid-cache.js';

// Player-facing place names only. These regions never grant movement or an interaction.
// R210 yard (#1186–1189), R16 tower/platform (#548–553), and the #353
// tactical approach occupy three contiguous patches, expressed in native tiles.
// Half-open patch bounds leave the south residential road outside the station.
const relayPatches=[[41,84,47,93],[45,89,51,93],[43,93,47,96]];
// Within the command district, name only the public side of each field stop.
// Use the existing walking approaches, never the marker art across the rail.
const westStops=[
 [WEST_RELAY_NOTE,WEST_RELAY_NOTE.name],
 [WEST_STAND_AID,'田径场西看台'],
].map(([site,label])=>({foot:worldFromPixel(...site.approachPx),reach:site.reach,label}));
function westStopAt(nav,p){
 for(const {foot,reach,label} of westStops){
  if(Math.hypot(p.x-foot[0],p.z-foot[1])<=reach&&tiledLineClear(nav,[p.x,p.z],foot))return label;
 }
}
const courtSigns=new WeakMap();
function eastWalkSign(world,p){
 let signs=courtSigns.get(world.manifest);
 if(!signs){
  // R45 painted the three district numbers on the walk. Their opaque feet
  // lie on the paint; the nominal 64px Tiled pivots sit ten metres south.
  signs=world.manifest.authoredObjects.filter(o=>o.layerId===94&&o.id>=733&&o.id<=735&&o.visible)
   .map(o=>({foot:worldFromPixel(...o.footOpaquePx),label:'宿舍东步道 · '+o.name.replace(' ','')}));
  courtSigns.set(world.manifest,signs);
 }
 const r=world.nav.cell/2;
 return signs.find(({foot:[x,z]})=>(p.x-x)**2+(p.z-z)**2<r*r)?.label;
}
function besideWall(world,p){
 const cell=world.nav.cell;
 let closest=null,best=Infinity;
 for(const b of world.buildings){
  const north=b.clusterId==='teaching-north';
  if(!north&&b.type!=='dormitory')continue;
  // Five separate north teaching volumes: the public walk skirts the
  // projecting links and runs two blocked rows beyond the rear eaves.
  const reach=(north?2.5:1.5)*cell;
  const [w,n,e,s]=b.bounds,dx=Math.max(w-p.x,0,p.x-e),dz=Math.max(n-p.z,0,p.z-s),d=dx*dx+dz*dz;
  if(d>=best||d>=reach*reach)continue;
  // The smallest signed offset also gives the outward-facing side at a corner.
  const faces=[[p.x-w,'西侧'],[e-p.x,'东侧'],[p.z-n,'北侧'],[s-p.z,'南侧']];
  const side=faces.reduce((v,f)=>f[0]<v[0]?f:v)[1];
  const label=(north?b.name:b.id.slice(-2)+'号宿舍')+' · '+side;
  closest={building:b,label};best=d;
 }
 return closest;
}
// The closed teaching block is a survey landmark, never a new door.
export function teachingWallNotice(world,p){
 const wall=besideWall(world,p);
 if(wall?.building.clusterId==='teaching-north'&&!wall.building.playableInterior)
  return wall.label+'｜楼门封闭，沿外墙巡察';
}
export function tiledFootPlace(world,p,atStudyPorch=false){
 if(atStudyPorch)return '08号宿舍 · 南廊';
 const dining=world.getBuilding('dining-01');
 if(dining?.playableInterior&&Math.hypot(dining.entrance[0]-p.x,dining.entrance[2]-p.z)<11)return '南区食堂';
 const wall=besideWall(world,p);
 if(wall)return wall.label;
 const sign=eastWalkSign(world,p);
 if(sign)return sign;
 const nearest=world.tactical.reduce((a,b)=>(b.x-p.x)**2+(b.z-p.z)**2<(a.x-p.x)**2+(a.z-p.z)**2?b:a);
 if(nearest.id===351)return westStopAt(world.nav,p)??nearest.name;
 if(nearest.id!==353)return nearest.name;
 const {cell,origin}=world.nav,x=(p.x-origin[0])/cell,y=(p.z-origin[1])/cell;
 if(relayPatches.some(([l,n,r,s])=>x>=l&&x<r&&y>=n&&y<s))return nearest.name;
 return y>=96?'南生活区':'校园道路';
}
