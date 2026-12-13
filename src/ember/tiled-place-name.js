import {southTeachingWalk,nurseryWalk} from './tiled-south-approach.js';
import {tiledFootFree,tiledLineClear,tiledNavClass,WALK,BLOCKED,worldFromPixel} from './tiled-campus.js';
import {WEST_RELAY_NOTE} from './tiled-field-note.js';
import {WEST_STAND_AID} from './tiled-aid-cache.js';
import {WEST_EXITS} from './tiled-west-retreat.js';
import {STAND_A_ID} from './tiled-look-stand-a.js';
import {STAND_B_ID} from './tiled-look-stand-b.js';

// The public west edge of each stand is on a different R277 grid line.
const bankWalk=(label,rail)=>({label,start:worldFromPixel(rail-16,0)[0],end:worldFromPixel(rail,0)[0]});
const standSections=new Map([[STAND_A_ID,bankWalk('A段',416)],[STAND_B_ID,bankWalk('B段',448)]]);

// Show the floors actually reachable through an authored door. A closed
// shell's simulation floor count says nothing about access or height.
export function tiledBuildingBadge(b){
 if(b.playableInterior)return (b.openFloors??b.floors)+'F';
 return standSections.get(b.id)?.label??'楼门封闭';
}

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
// The field strip and arrival toast share the surveyed walking feet. Clip
// each name to its own native tile and a half-cell reach. The labelled rails
// and the existing interactions take precedence even in the same cell.
const westFootplates=Object.values(WEST_EXITS);
function retreatPlace(nav,p){
 const {origin:[w,n],cell}=nav;
 const column=Math.floor((p.x-w)/cell),row=Math.floor((p.z-n)/cell);
 for(const {point:[x,z],name} of westFootplates){
  if(column!==Math.floor((x-w)/cell)||row!==Math.floor((z-n)/cell))continue;
  if((p.x-x)**2+(p.z-z)**2<(cell/2)**2&&tiledLineClear(nav,[p.x,p.z],[x,z],true))return name;
 }
}
// The two banks have different setbacks. Use only the walking half-cell
// touching the west rail, clipped to each bank's own span, never the gap.
function westStandWalk(world,p){
 for(const [id,{label,start,end}] of standSections){
  if(p.x<start||p.x>=end)continue;
  const bank=world.getBuilding(id);
  if(bank&&p.z>=bank.bounds[1]&&p.z<bank.bounds[3]&&tiledFootFree(world.nav,p.x,p.z))return bank.name+' · '+label;
 }
}
// Native R277 ground, independent of any active order. The west lane has
// a cracked spur (#219); its grass shoulders meet at the brush (#233).
// The dry ditch (#1152) ends above the north edge of the paving (#1247).
// The eastern walk narrows one whole tile beside A. Clip the shoulders to
// the actual WALK cells; the stop markers and rails above keep their names.
// At the head of #1146 the lane bends 24px east in two rows, leaving
// the #195 brush on the A shoulder. The actual A rail starts farther south.
const [bendX,bendZ]=worldFromPixel(348,2208);
const westGround=[
 [320,2144,348,2796,'看台西路'],
 [348,2144,416,2208,'A区外坡'],
 [348,2392,400,2424,'看台西路'],
 [348,2208,400,2392,'A区外坡'],
 [348,2424,416,2496,'看台间草坡'],
 [348,2496,448,2592,'看台间草坡'],
 [348,2592,432,2796,'B区外坡'],
 [320,2796,432,2848,'指挥所北坪'],
].map(([l,n,r,s,name])=>({name,bounds:[...worldFromPixel(l,n),...worldFromPixel(r,s)]}));
function westGroundAt(nav,{x,z}){
 for(const {name,bounds:[l,n,r,s]} of westGround){
  if(x<l||x>=r||z<n||z>=s)continue;
  if(tiledNavClass(nav,x,z)!==WALK||!tiledFootFree(nav,x,z))return;
  if(z<bendZ&&x<bendX+(bendZ-z)*24/64)return '看台西路';
  return name;
 }
}
// East of the exhibition artwork and R232 meadow, from the north end of
// #1111 to the reed row (#603). Keep the slow north entrance walkable.
const [trailWest,trailNorth]=worldFromPixel(2725,1088);
const [trailEast,trailSouth]=worldFromPixel(2752,2560);
// Row 48 sets the gallery's blocked edge back to column 66. The exposed
// grass starts beyond the last soil pixel of bed #884 and ends at the
// south lip of the #1362 plinth. Neither the exhibits nor a door are here.
const [galleryWest,galleryNorth]=worldFromPixel(2088,1536);
const [galleryEast,gallerySouth]=worldFromPixel(2112,1660);
// The west wall holds column 65 from row 36 until the row 48 setback.
// Follow its outer WALK column, then the short elbow into the recess.
// Wreck #113 occupies (63,44); its north and south walk-around cells
// include the shadow at [2044.5,1448], not the geology bank farther west.
const [shoulderWest,shoulderNorth]=worldFromPixel(2048,1152);
const [shoulderEast,shoulderSouth]=worldFromPixel(2080,1568);
const [wreckWest,wreckNorth]=worldFromPixel(2016,1376);
const wreckSouth=worldFromPixel(2016,1472)[1];
// Canopy #117 follows the stone walk below South Teaching's east wall
// setback (row 42), widening west at part 3. Its last foot is y=1516.
// The gravel verge (#1299–1301) meets the shoulder below the wreck:
// the 6×12 grass corner ends at the first brown road pixel, x=2022.
const [stoneWest,treeNorth]=worldFromPixel(1936,1344);
const [treeWest,treeTurn]=worldFromPixel(1920,1451);
const [grassEast,grassNorth]=worldFromPixel(2022,1460);
const treeSouth=worldFromPixel(1949,1516)[1];
function onGalleryTreeWalk(nav,{x,z}){
 if(z<treeNorth||z>=treeSouth)return false;
 const west=z<treeTurn?stoneWest:treeWest;
 const east=z<grassNorth?wreckWest:z<wreckSouth?grassEast:shoulderWest;
 return x>=west&&x<east&&tiledFootFree(nav,x,z);
}
function onGalleryShoulder(nav,{x,z}){
 if(z<shoulderNorth||z>=shoulderSouth)return false;
 const west=z>=wreckNorth&&z<wreckSouth?wreckWest:shoulderWest;
 const east=z<galleryNorth?shoulderEast:galleryWest;
 return x>=west&&x<east&&tiledNavClass(nav,x,z)===WALK&&tiledFootFree(nav,x,z);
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
// Three roof volumes share one stepped obstruction. Its native edge projects
// past the main roof by two rows north and one column west, then turns into
// the R275 east recess. Name one walkable cell around the actual blocked
// footprint, including corners, without taking the old garden or depot.
function observatoryWalk(world,{x,z}){
 const {nav}=world,{origin,cell,grid,width}=nav;
 const i=Math.floor((x-origin[0])/cell),j=Math.floor((z-origin[1])/cell);
 if(i<5||i>20||j<14||j>32||grid[j*width+i]!==WALK||!tiledFootFree(nav,x,z))return;
 const building=world.getBuilding('r277-visual-west-observatory-main-1');
 if(!building||building.playableInterior)return;
 for(let row=Math.max(15,j-1);row<=Math.min(31,j+1);row++)
  for(let col=Math.max(6,i-1);col<=Math.min(19,i+1);col++){
   if(grid[row*width+col]!==BLOCKED)continue;
   const side=j===14?'北侧':j===32?'南侧':i<=6?'西侧':'东侧';
   return {building,label:building.name+' · '+side};
  }
}
// The only walk behind the north block is row 3, between the campus
// boundary and two blocked rows. Its centre lies exactly 2.5 cells back.
const rearRow=[worldFromPixel(0,96)[1],worldFromPixel(0,128)[1]];
function besideWall(world,p){
 const fringe=observatoryWalk(world,p)??southTeachingWalk(world,p)??nurseryWalk(world,p);
 if(fringe)return fringe;
 const cell=world.nav.cell;
 let closest=null,best=Infinity;
 for(const b of world.buildings){
  const north=b.clusterId==='teaching-north';
  if(!north&&b.type!=='dormitory')continue;
  // Five separate north teaching volumes: the public walk skirts the
  // projecting links and runs two blocked rows beyond the rear eaves.
  const reach=(north?2.5:1.5)*cell;
  const [w,n,e,s]=b.bounds,dx=Math.max(w-p.x,0,p.x-e),dz=Math.max(n-p.z,0,p.z-s),d=dx*dx+dz*dz;
  const rearWalk=b.id==='r277-visual-teaching-north-rear-1'&&p.x>=w&&p.x<e&&p.z>=rearRow[0]&&p.z<rearRow[1];
  if(d>=best||(!rearWalk&&d>=reach*reach))continue;
  // The smallest signed offset also gives the outward-facing side at a corner.
  const faces=[[p.x-w,'西侧'],[e-p.x,'东侧'],[p.z-n,'北侧'],[s-p.z,'南侧']];
  const side=faces.reduce((v,f)=>f[0]<v[0]?f:v)[1];
  const label=(north?b.name:b.id.slice(-2)+'号宿舍')+' · '+side;
  closest={building:b,label};best=d;
 }
 return closest;
}
// Closed academic landmarks answer only after all real interactions.
export function teachingWallNotice(world,p){
 const wall=besideWall(world,p);
 if(wall&&['teaching-north','teaching-south','west-observatory','northeast-nursery'].includes(wall.building.clusterId)&&!wall.building.playableInterior)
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
 if(p.x>=trailWest&&p.x<trailEast&&p.z>=trailNorth&&p.z<trailSouth&&tiledFootFree(world.nav,p.x,p.z))return '东沿步道';
 if(p.x>=galleryWest&&p.x<galleryEast&&p.z>=galleryNorth&&p.z<gallerySouth&&tiledFootFree(world.nav,p.x,p.z))return '东展廊西侧';
 if(onGalleryTreeWalk(world.nav,p))return '东展廊树径';
 if(onGalleryShoulder(world.nav,p))return '东展廊西肩';
 const nearest=world.tactical.reduce((a,b)=>(b.x-p.x)**2+(b.z-p.z)**2<(a.x-p.x)**2+(a.z-p.z)**2?b:a);
 const westStop=nearest.id===351&&westStopAt(world.nav,p);
 if(westStop)return westStop;
 const stand=westStandWalk(world,p);
 if(stand)return stand;
 const exit=retreatPlace(world.nav,p);
 if(exit)return exit;
 if(nearest.id===351)return westGroundAt(world.nav,p)??nearest.name;
 if(nearest.id!==353)return nearest.name;
 const {cell,origin}=world.nav,x=(p.x-origin[0])/cell,y=(p.z-origin[1])/cell;
 if(relayPatches.some(([l,n,r,s])=>x>=l&&x<r&&y>=n&&y<s))return nearest.name;
 return y>=96?'南生活区':'校园道路';
}
