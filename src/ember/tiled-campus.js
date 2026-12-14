import {makeRaisedPicker} from './tiled-raised-pick.js';
import {makeGalleryPicker} from './tiled-gallery-pick.js';
import {makeObservatory,OBSERVATORY_IDS} from './tiled-look-observatory.js';
import {makeNursery,NURSERY_IDS} from './tiled-look-nursery.js';
import {makeSouthTeaching,SOUTH_TEACHING_IDS} from './tiled-look-south-teaching.js';
import {makeNorthWatch} from './tiled-look-north-watch.js';
import {makeNorthTeaching,NORTH_TEACHING_IDS} from './tiled-look-north-teaching.js';
import {makeEastBanners} from './tiled-look-east-banners.js';
import {makeEastExhibits} from './tiled-look-east-exhibits.js';
import {makeGalleryCanopy,makeNorthGalleryCanopy,makeSouthGalleryCanopy,makeGalleryBend} from './tiled-look-gallery-canopy.js';
import {makeGalleryWindfall} from './tiled-look-gallery-windfall.js';
import {makeYardWrecks} from './tiled-look-yard-wrecks.js';
import {makeWestCommand,WEST_DUTY_FLOOR} from './tiled-look-west-command.js';
import {STAND_A_ID,STAND_A_ART,makeWestStandA,liftedStandAProp} from './tiled-look-stand-a.js';
import {structureTags} from './survivor-cover.js';
import {eastTreePlanting,eastTreeCrowns,makeEastTreeRoots,EAST_TWIN_ART,EAST_TREE_TRUNK_ROWS,EAST_TREE_SOIL_Y,EAST_TREE_SEAM_Y} from './tiled-look-east-tree-roots.js';
import {createWorldData} from "../world-data.js";
import {makeNorthLip} from './tiled-look-north-lip.js';
import {makeNorthRail} from './tiled-look-north-rail.js';
import {makeEastVerge} from './tiled-look-east-verge.js';
import {makeEastTrail} from './tiled-look-east-trail.js';
import {makeWestVerge} from './tiled-look-west-verge.js';
import {makeNorthVerge} from './tiled-look-north-verge.js';
import {makeSouthVerge,SOUTH_VERGE_ART} from './tiled-look-south-verge.js';
import {R277_MATERIAL,linearColor,makeTiledContactField,reliefPatches,landmarkWeatherCode,facadeWeather} from './tiled-light.js';
import {TILED_LOOK_PARTS,TILED_LOOK_REPLACED_FACES} from './tiled-look-landmarks.js';
import {TILED_ANNEX_ZINC_PARTS,TILED_ANNEX_ZINC_REPLACES} from './tiled-look-annex-zinc.js';
import {TILED_DISTRIBUTION_POWER,TILED_DISTRIBUTION_PARTS,TILED_DISTRIBUTION_LIGHTS,TILED_DISTRIBUTION_REPLACES_SPRITES} from './tiled-look-distribution.js';
import {TILED_EAST_CABINET_PARTS,TILED_EAST_CABINET_REPLACES_SPRITES,TILED_EAST_CABINET_GROUND} from './tiled-look-distribution-cabinet.js';
import {makeDormCourtPaving} from './tiled-look-dorm-court.js';
import {makeDormVergeKerbs} from './tiled-look-dorm-verges.js';
import {makeDormGrass} from './tiled-look-dorm-grass.js';
import {CROSSCOURT_ART,makeDormCrosscourts} from './tiled-look-dorm-crosscourts.js';
import {DORM_PROMENADE_ART,makeDormPromenade} from './tiled-look-dorm-promenade.js';
import {TILED_DORM_THRESHOLD_PARTS} from './tiled-look-dorm-threshold.js';
import {makeDormPair,DORM_PAIR_REPLACES} from './tiled-look-dorm-pair.js';
import {makeDormFirst,DORM_FIRST_REPLACES} from './tiled-look-dorm-first.js';
import {makeDormMiddle,DORM_MIDDLE_REPLACES} from './tiled-look-dorm-middle.js';
import {makeDorm07Street,DORM07_STREET} from './tiled-look-dorm07-street.js';
import {makeDormSouthFacade} from './tiled-look-dorm-window.js';
import {makeDorm08NorthFacade} from './tiled-look-dorm08-north.js';
import {makeDormEndwalls,DORM_END_REPLACES} from './tiled-look-dorm-endwalls.js';
import {makeDorm09CourtFacades} from './tiled-look-dorm09-court.js';
import {makeDorm09Endwalls} from './tiled-look-dorm09-ends.js';
import {makeDorm08Roof} from './tiled-look-dorm08-roof.js';
import {makeDorm07StreetPlates} from './tiled-look-07-street.js';
import {makeDorm09Roof} from './tiled-look-dorm09-roof.js';
import {STAND_B_ID,STAND_B_ART,makeWestStandB,isWestStandCase} from './tiled-look-stand-b.js';
import {TILED_STAND_AID_PARTS} from './tiled-look-stand-aid.js';
const replacedStationSprites=new Set([...TILED_DISTRIBUTION_REPLACES_SPRITES,...TILED_EAST_CABINET_REPLACES_SPRITES]);
// R53's scratches and toolbox are roof-plan marks. Grounding their image
// feet in the courtyard makes both stand upright in front of 08's windows.
// Keep their authored north pixels; the raised roof hood belongs to R157.
const r53RoofPlanMark=({sourceLayerId,id})=>sourceLayerId===110&&(id===775||id===776);
const replacedAnnexParts=new Set(TILED_ANNEX_ZINC_REPLACES);
const sceneDetail=[...TILED_LOOK_PARTS.filter(p=>!replacedAnnexParts.has(p.id)),...TILED_ANNEX_ZINC_PARTS];
const structuralDetails=new Set([...sceneDetail,...TILED_DORM_THRESHOLD_PARTS]);
const replacedDormFaces={'dorm-01':DORM_FIRST_REPLACES,'dorm-02':DORM_FIRST_REPLACES,'dorm-03':DORM_MIDDLE_REPLACES,'dorm-04':DORM_MIDDLE_REPLACES,'dorm-05':DORM_PAIR_REPLACES,'dorm-06':DORM_PAIR_REPLACES,'dorm-07':DORM07_STREET.replace,'dorm-08':['n','s',...DORM_END_REPLACES,'roof'],'dorm-09':['s','n','e','w','roof']};
// R277 is the ground truth for the default outdoors. Tiled pixels and gameplay
// metres are related by one similarity-free, axis-aligned scale for all 88×120 cells.
export const TILED_ID='ember-campus-r277';
export const METRES_PER_PIXEL=.2;
export const TILED_ORIGIN=Object.freeze([-253.25,-263.2]);
export const WALK=0,SLOW=1,BLOCKED=2;
export const TILED_PATH='ember-campus/tiled-r277/';
export const TILED_BOUNDS=Object.freeze([TILED_ORIGIN[0],TILED_ORIGIN[1],TILED_ORIGIN[0]+2816*METRES_PER_PIXEL,TILED_ORIGIN[1]+3840*METRES_PER_PIXEL]);

export function worldFromPixel(x,y){
  return [TILED_ORIGIN[0]+x*METRES_PER_PIXEL,TILED_ORIGIN[1]+y*METRES_PER_PIXEL];
}
export function pixelFromWorld(x,z){
  return [(x-TILED_ORIGIN[0])/METRES_PER_PIXEL,(z-TILED_ORIGIN[1])/METRES_PER_PIXEL];
}
export function tiledNavClass(nav,x,z){
  const i=Math.floor((x-nav.origin[0])/nav.cell),j=Math.floor((z-nav.origin[1])/nav.cell);
  return i<0||j<0||i>=nav.width||j>=nav.height?BLOCKED:nav.grid[j*nav.width+i];
}

// R277 keeps whole cells at their surveyed terrain class. The exact walls
// trim only their overlapping fractions, for walking and A* smoothing alike.
function registerDormFootprints(nav,buildings){
 const clips=[],{origin,cell}=nav;
 for(const b of buildings.filter(b=>b.id==='dorm-08'||b.id==='dorm-09')){
  const [x0,z0,x1,z1]=b.bounds;
  for(let j=Math.floor((z0-origin[1])/cell);j<=Math.floor((z1-origin[1])/cell);j++)
   for(let i=Math.floor((x0-origin[0])/cell);i<=Math.floor((x1-origin[0])/cell);i++){
    if(nav.grid[j*nav.width+i]===BLOCKED)continue;
    const l=origin[0]+i*cell,n=origin[1]+j*cell;
    const box=[Math.max(l,x0),Math.max(n,z0),Math.min(l+cell,x1),Math.min(n+cell,z1)];
    if(box[0]>=box[2]||box[1]>=box[3])continue;
    clips.push({id:b.id,box,turn:[x1+.08,z1+.08]});
   }
 }
 // Closed native shells keep the narrow walkable fractions at the 05/06
 // southern corners and the long 07 facade from admitting feet through brick.
 const closedDorms=new Map([['dorm-05',361],['dorm-06',362],['dorm-07',363]]);
 for(const dorm of buildings.filter(b=>closedDorms.has(b.id)&&b.tmxObjectId===closedDorms.get(b.id))){
  // One continuous footprint lets a pre-update survivor slide along its
  // outermost face without artificial seams between adjacent cell clips.
  const box=dorm.bounds,[w,n,e,s]=box,pad=.08;
  clips.push({id:dorm.id,box,fullFootprint:true,
   turns:[[w-pad,n-pad],[w-pad,s+pad],[e+pad,s+pad],[e+pad,n-pad]]});
 }
 return clips;
}
const insideClip=(x,z,[l,n,r,s])=>x>=l&&x<=r&&z>=n&&z<=s;
export function tiledFootFree(nav,x,z){
 return tiledNavClass(nav,x,z)!==BLOCKED&&!(nav.dormClips??[]).some(c=>insideClip(x,z,c.box));
}
export function tiledShellClear(nav,a,b){
 const dx=b[0]-a[0],dz=b[1]-a[1];
 for(const {box,fullFootprint} of nav.dormClips??[]){
  const [l,n,r,s]=box;
  if(Math.max(a[0],b[0])<l||Math.min(a[0],b[0])>r||Math.max(a[1],b[1])<n||Math.min(a[1],b[1])>s)continue;
  // A pre-update survivor may already stand in the surveyed sliver. Let
  // them move out towards either open side, without moving the saved feet.
  if(insideClip(a[0],a[1],box)){
   if(fullFootprint){
    // A save inside a sliver can slide parallel to its nearest real face or
    // step out of it. It cannot cut through the block towards the far side.
    const depth=Math.min(a[0]-l,r-a[0],a[1]-n,s-a[1]),near=depth+1e-8;
    if((a[0]-l<=near&&dx<=0)||(r-a[0]<=near&&dx>=0)||
       (a[1]-n<=near&&dz<=0)||(s-a[1]<=near&&dz>=0))continue;
    return false;
   }
   if(b[0]>r||b[1]>s||(dx>=0&&dz>=0))continue;
   return false;
  }
  const ax=dx===0?[-Infinity,Infinity]:[(l-a[0])/dx,(r-a[0])/dx];
  const az=dz===0?[-Infinity,Infinity]:[(n-a[1])/dz,(s-a[1])/dz];
  if(Math.max(0,Math.min(...ax),Math.min(...az))<=Math.min(1,Math.max(...ax),Math.max(...az)))return false;
 }
 return true;
}
export function tiledSubcellRoute(nav,start,route){
 const result=[];let prev=start;
 for(const next of route){
  if(!tiledShellClear(nav,prev,next)){
   const pivots=(nav.dormClips??[]).filter(c=>!tiledShellClear({dormClips:[c]},prev,next))
    .flatMap(c=>c.turns??[c.turn]).filter(p=>tiledLineClear(nav,prev,p)&&tiledLineClear(nav,p,next));
   if(!pivots.length)return null;
   const length=p=>Math.hypot(p[0]-prev[0],p[1]-prev[1])+Math.hypot(next[0]-p[0],next[1]-p[1]);
   result.push(pivots.reduce((best,p)=>length(p)<length(best)?p:best));
  }
  result.push(next);prev=next;
 }
 return result;
}
// Amanatides-Woo traversal with closed boundary/corner checks. Unlike point
// sampling this detects a blocked cell even if the route only grazes its corner.
export function tiledLineClear(nav,a,b,requireFast=false){
  if(!tiledShellClear(nav,a,b))return false;
  const allowed=(x,z)=>x>=0&&z>=0&&x<nav.width&&z<nav.height&&nav.grid[z*nav.width+x]<(requireFast?SLOW:BLOCKED);
  const x0=(a[0]-nav.origin[0])/nav.cell,z0=(a[1]-nav.origin[1])/nav.cell;
  const x1=(b[0]-nav.origin[0])/nav.cell,z1=(b[1]-nav.origin[1])/nav.cell;
  if(![x0,z0,x1,z1].every(Number.isFinite))return false;
  let x=Math.floor(x0),z=Math.floor(z0);
  const tx=Math.floor(x1),tz=Math.floor(z1),dx=x1-x0,dz=z1-z0;
  const ix=Math.sign(dx),iz=Math.sign(dz),sx=ix?1/Math.abs(dx):Infinity,sz=iz?1/Math.abs(dz):Infinity;
  const crossX=!ix&&Math.abs(x0-Math.round(x0))<1e-10;
  const crossZ=!iz&&Math.abs(z0-Math.round(z0))<1e-10;
  const safe=(i,j)=>allowed(i,j)&&(!crossX||allowed(i-1,j))&&(!crossZ||allowed(i,j-1))&&
   (!crossX||!crossZ||allowed(i-1,j-1));
  let nx=ix?((ix>0?x+1:x)-x0)/dx:Infinity,nz=iz?((iz>0?z+1:z)-z0)/dz:Infinity;
  if(!safe(x,z)||!safe(tx,tz))return false;
  while(x!==tx||z!==tz){
    const stepX=x===tx?Infinity:nx,stepZ=z===tz?Infinity:nz;
    if(Math.abs(stepX-stepZ)<=1e-12){
      if(!safe(x+ix,z)||!safe(x,z+iz))return false;
      x+=ix;z+=iz;nx+=sx;nz+=sz;
    }else if(stepX<stepZ){x+=ix;nx+=sx;}
    else {z+=iz;nz+=sz;}
    if(!safe(x,z))return false;
  }
  return true;
}

const position=([x,z])=>({x,z});
export function tiledDoorReachable(nav,building,player,reach=3.2){
  const [x,,z]=building?.entrance??[];
  return !!building?.playableInterior&&!!player&&Math.hypot(player.x-x,player.z-z)<=reach&&
    tiledNavClass(nav,player.x,player.z)!==BLOCKED&&tiledLineClear(nav,[player.x,player.z],[x,z]);
}
export function nearestTiledWalk(nav,x,z,maxRadius=20){
  if(tiledNavClass(nav,x,z)!==BLOCKED)return [x,z];
  const i=Math.floor((x-nav.origin[0])/nav.cell),j=Math.floor((z-nav.origin[1])/nav.cell);
  let best=null,score=Infinity;
  for(let dz=-maxRadius;dz<=maxRadius;dz++)for(let dx=-maxRadius;dx<=maxRadius;dx++){
    const a=i+dx,b=j+dz;
    if(a<0||b<0||a>=nav.width||b>=nav.height||nav.grid[b*nav.width+a]===BLOCKED)continue;
    const px=nav.origin[0]+(a+.5)*nav.cell,pz=nav.origin[1]+(b+.5)*nav.cell;
    const d=(px-x)**2+(pz-z)**2;
    if(d<score){best=[px,pz];score=d;}
  }
  return best;
}

function pointRows(value){
  if(!Array.isArray(value)||value.length!==6)throw Error('R277 战术点册必须与地图一致');
  return value.map(p=>{
    if(!Array.isArray(p.pixel)||p.pixel.length!==2||!p.pixel.every(Number.isFinite))throw Error('R277 战术点像素坐标无效');
    const world=worldFromPixel(...p.pixel);
    return {...p,...position(world),kind:'tactical'};
  });
}
export function prepareTiledWorld(manifest,buildingData={buildings:[]},bindings={entries:[]}){
  const cells=manifest.navigation?.cells;
  if(manifest.schemaVersion!==1||manifest.columns!==88||manifest.rows!==120||manifest.pixelsPerTile!==32||
    !Array.isArray(cells)||cells.length!==10560||!cells.every(n=>n===WALK||n===SLOW||n===BLOCKED))throw Error('R277 校园碰撞格不完整');
  const nav={width:88,height:120,origin:[...TILED_ORIGIN],cell:32*METRES_PER_PIXEL,grid:Uint8Array.from(cells),mapId:TILED_ID};
  const tactical=pointRows(manifest.tacticalPoints),point=id=>tactical.find(p=>String(p.id)===String(id));
  const start=point(351);
  if(!start||tiledNavClass(nav,start.x,start.z)===BLOCKED)throw Error('R277 西侧指挥所出生格不可通行');

  const buildings=buildingData.buildings.map(b=>{
    const [x0,z0]=worldFromPixel(...b.footprintPx.slice(0,2)),[x1,z1]=worldFromPixel(...b.footprintPx.slice(2));
    const x=(x0+x1)/2,z=(z0+z1)/2;
    const bind=bindings.entries?.find(entry=>entry.id===b.id);
    const newApproach=bind?worldFromPixel(...bind.footPx):null;
    const playable=!!newApproach&&tiledNavClass(nav,...newApproach)===WALK;
    // Read-only exterior focus can still show an inferred structure; only a
    // separately authored and verified game binding grants interior travel.
    const want=[x,z1+nav.cell*.7],approach=playable?newApproach:(nearestTiledWalk(nav,...want,7)??want);
    return {...b,id:String(b.id),x,z,w:x1-x0,d:z1-z0,bounds:[x0,z0,x1,z1],floors:b.floors??1,h:b.heightWorld??Math.max(4,(b.floors??2)*2.8),
      name:b.name??b.clusterLabel,entrance:[approach[0],3.25,approach[1]],playableInterior:playable,interiorMode:bind?.interiorMode,openFloors:bind?.openFloors,entryVisualPx:bind?.visualThresholdPx,entranceSource:playable?'r277-game-binding':'view-only'};
  });
  nav.dormClips=registerDormFootprints(nav,buildings);
  return {manifest,nav,tactical,point,start,buildings,bounds:[...TILED_BOUNDS],getBuilding:id=>buildings.find(b=>b.id===id)};
}

function offsetWalk(world,base,dx,dz){
  return position(nearestTiledWalk(world.nav,base.x+dx,base.z+dz,8)??[base.x,base.z]);
}

export function wireTiledServices(world,services,depots,storage){
  const {start,point,getBuilding}=world;
  const med=point(355),rally=point(354),power=point(352),depot=point(356),relay=point(353);
  const canteen=getBuilding('dining-01')?.entrance;
  const anchors={
    shelter:offsetWalk(world,start,0,2.5),
    clinic:offsetWalk(world,med,2,0),
    stadium:offsetWalk(world,rally,0,2),
    library:offsetWalk(world,relay,1,2),
    workshop:offsetWalk(world,power,-1,2),
    canteen:canteen?{x:canteen[0],z:canteen[2]}:offsetWalk(world,relay,0,3),
  };
  for(const [name,point] of Object.entries(anchors))Object.assign(services[name],point);
  Object.assign(depots,offsetWalk(world,depot,1,1));
  Object.assign(storage['campus-locker'],offsetWalk(world,start,-1,2));
  Object.assign(storage['campus-workshop'],offsetWalk(world,power,-2,1));
  return anchors;
}

export function seedTiledPosition(state,world){
  const {start,point,nav}=world;
  Object.assign(state.player,{x:start.x,z:start.z});
  const boxAnchors={
    supply:offsetWalk(world,start,0,1.8),medical:offsetWalk(world,point(355),-1,1),
    cabinet:offsetWalk(world,start,2.7,1.3),tool:offsetWalk(world,point(352),1.5,1),
  };
  for(const [i,c] of state.containers.entries()){
    const anchor=boxAnchors[c.id]??offsetWalk(world,point(356),2+i%3,1+i);
    if(!c.zone||c.zone==='campus')Object.assign(c,anchor);
  }
  state.mapId=TILED_ID;
  return state;
}
export function seedTiledActors(pz,world){
  if(!pz||pz.tiledSeed===TILED_ID)return pz;
  const districts=[world.point(351),world.point(355),world.point(354),world.point(353),world.point(356),world.point(352)];
  const actors=[...(pz.zombies??[]),...(pz.rivalAgents??[]),...(pz.vehicles??[]),...(pz.crops??[]),...(pz.airdrops??[])];
  for(const [i,actor] of actors.entries()){
    const anchor=districts[i%districts.length];
    const angle=i*2.399963229728653;
    const radius=anchor.id==351?24+2*(i%7):13+2*(i%11);
    const p=offsetWalk(world,anchor,Math.sin(angle)*radius,Math.cos(angle)*radius);
    Object.assign(actor,p);
    for(const [x,z] of [['homeX','homeZ'],['spawnX','spawnZ'],['originX','originZ']]){
      if(x in actor){actor[x]=p.x;actor[z]=p.z;}
    }
  }
  pz.tiledSeed=TILED_ID;
  return pz;
}

async function fetchJSON(url){
  const response=await fetch(url);
  if(!response.ok)throw Error('校园卷册无法读取：'+response.status);
  return response.json();
}
async function loadImage(url){
  const response=await fetch(url);
  if(!response.ok)throw Error('校园图层无法读取：'+response.status+' '+url);
  // Keep the two full-campus PNG streams out of the profile's disk-backed Blob store.
  const png=new Blob([await response.arrayBuffer()],{type:'image/png'});
  return createImageBitmap(png,{premultiplyAlpha:'none',colorSpaceConversion:'none'});
}
const white=[1,1,1];
const uvFull=[0,0,0,1,1,1,1,0];
const regionUV=([x,y,w,h],W,H)=>[(x+.5)/W,(y+.5)/H,(x+.5)/W,(y+h-.5)/H,
  (x+w-.5)/W,(y+h-.5)/H,(x+w-.5)/W,(y+.5)/H];
function polygon({pos,uv,asset,view='all',textureMode=2,billboard,normal,castShadow=false,material=0,structure=false}){
  const vertices=pos.length/3;
  const a=pos.slice(0,3),b=pos.slice(3,6).map((v,i)=>v-a[i]),c=pos.slice(6,9).map((v,i)=>v-a[i]);
  const cross=[b[1]*c[2]-b[2]*c[1],b[2]*c[0]-b[0]*c[2],b[0]*c[1]-b[1]*c[0]];
  const n=normal??cross.map(x=>x/(Math.hypot(...cross)||1));
  return {pos:new Float32Array(pos),normal:new Float32Array(Array.from({length:vertices},()=>n).flat()),
    uv:new Float32Array(uv),billboard:billboard&&new Float32Array(billboard),
    idx:new Uint32Array(vertices===3?[0,1,2]:[0,1,2,0,2,3]),color:white,name:'r277-authored',
    tiledAsset:asset,tiledView:view,tiledTextureMode:textureMode,tiledCastShadow:castShadow,tiledMaterial:material,tiledStructure:structure};
}
function ground(world,asset,view,mode,y=3){
  const [x0,z0,x1,z1]=world.bounds;
  return polygon({pos:[x0,y,z0,x0,y,z1,x1,y,z1,x1,y,z0],uv:uvFull,asset,view,textureMode:mode,material:mode===2?R277_MATERIAL.ground:0});
}
function volumeFaces(b,asset,atlas){
  const [x0,z0,x1,z1]=b.bounds,y=3,r=y+b.h,zMid=(z0+z1)/2,ridge=Math.max(0,b.ridgeWorld??0);
  const f=(tag,pos,triangle=false)=>{
    const region=b.atlasRegions?.[tag]?.rect;
    // Retire only registered surfaces. A roof tag covers both old slopes;
    // the adjoining end-wall triangles have independent east/west tags.
    if(replacedDormFaces[b.id]?.includes(tag)||TILED_LOOK_REPLACED_FACES[b.id]?.includes(tag))return null;
    if(!region)return null;
    const uv=regionUV(region,...atlas);
    return polygon({pos,uv:triangle?[uv[2],uv[3],uv[4],uv[5],(uv[0]+uv[6])/2,uv[1]]:uv,asset,view:'angled',castShadow:true,structure:true,material:tag==='roof'?R277_MATERIAL.metal:R277_MATERIAL.stone});
  };
  const faces=[
    f('s',[x0,r,z1,x0,y,z1,x1,y,z1,x1,r,z1]),
    f('n',[x1,r,z0,x1,y,z0,x0,y,z0,x0,r,z0]),
    f('e',[x1,r,z1,x1,y,z1,x1,y,z0,x1,r,z0]),
    f('w',[x0,r,z0,x0,y,z0,x0,y,z1,x0,r,z1]),
  ];
  if(ridge>0&&b.roofShape==='gable-ridge-x'){
    faces.push(f('roof',[x0,r,z0,x0,r+ridge,zMid,x1,r+ridge,zMid,x1,r,z0]),
      f('roof',[x0,r+ridge,zMid,x0,r,z1,x1,r,z1,x1,r+ridge,zMid]),
      f('e',[x1,r,z1,x1,r,z0,x1,r+ridge,zMid],true),
      f('w',[x0,r,z0,x0,r,z1,x0,r+ridge,zMid],true));
  }else{
    faces.push(f('roof',[x0,r,z0,x0,r,z1,x1,r,z1,x1,r,z0]));
  }
  return faces.filter(Boolean);
}
function scenery(item,image){
  const [a,,w,h]=item.pixelRect,planting=eastTreePlanting(item);
  const [footX,footZ]=planting?[planting.x+1,planting.z]:item.footPx;
  const l=(a-footX)*METRES_PER_PIXEL,r=(a+w-footX)*METRES_PER_PIXEL;
  const vertical=h*METRES_PER_PIXEL*(item.role==='canopy'?.84:1);
  const [x,z]=worldFromPixel(footX,footZ),base=planting?EAST_TREE_SOIL_Y:3.065,y=planting?EAST_TREE_SEAM_Y:base;
  const [u,v,cw,ch]=item.crop,crop=planting?[u,v,cw,ch-EAST_TREE_TRUNK_ROWS]:item.crop;
  return polygon({pos:[x,base+vertical,z,x,y,z,x,y,z,x,base+vertical,z],
    uv:regionUV(crop,image.width,image.height),asset:item.file,view:'angled',
    billboard:[l,l,r,r],normal:[0,.58,.82],material:item.role==='canopy'?R277_MATERIAL.leaf:R277_MATERIAL.wood});
}
function mergeLookParts(makeBox,parts=sceneDetail,tiledSignal){
 const bins=new Map();
 for(const part of parts){
  const [x0,z0]=worldFromPixel(...part.boxPx.slice(0,2)),[x1,z1]=worldFromPixel(...part.boxPx.slice(2));
  const [bottom,top]=part.y,material=R277_MATERIAL[part.response]??R277_MATERIAL.stone;
  const color=linearColor(part.color);
  if(!bins.has(material))bins.set(material,[]);
  const mesh=makeBox((x0+x1)/2,(bottom+top)/2,(z0+z1)/2,x1-x0,top-bottom,z1-z0,color);
  bins.get(material).push({mesh,structure:structuralDetails.has(part),weather:landmarkWeatherCode(part),bounds:[x0,z0,x1,z1,bottom,top]});
 }
 return [...bins].map(([material,parts])=>{
  const vCount=parts.reduce((a,g)=>a+g.mesh.pos.length/3,0),p=new Float32Array(vCount*3),
    n=new Float32Array(vCount*3),color=new Float32Array(vCount*3),weather=new Float32Array(vCount*4),idx=new Uint32Array(parts.reduce((a,g)=>a+g.mesh.idx.length,0));
  let v=0,i=0;
  const norm=x=>Math.min(1,Math.max(0,x));
  for(const {mesh:g,weather:profile,bounds:[x0,z0,x1,z1,bottom,top]} of parts){
   p.set(g.pos,v*3);n.set(g.normal,v*3);for(const j of g.idx)idx[i++]=j+v;
   for(let j=0;j<g.pos.length/3;j++){
    color.set(g.color,(v+j)*3);
    weather[(v+j)*4]=profile;
    weather[(v+j)*4+1]=norm((top-g.pos[j*3+1])/(top-bottom));
    weather[(v+j)*4+2]=norm((g.pos[j*3]-x0)/(x1-x0));
    weather[(v+j)*4+3]=norm((g.pos[j*3+2]-z0)/(z1-z0));
   }
   v+=g.pos.length/3;
  }
  return {pos:p,normal:n,weather,idx,color,name:tiledSignal?'r277-circuit-light':'r277-rebuilt-depth',tiledView:'angled',tiledMaterial:material,tiledSignal,
    ...structureTags(parts,g=>g.mesh.idx.length,g=>g.structure)};
 });
}
function combineMeshes(groups){
  const bins=new Map(),result=[];
  for(const g of groups){
    if(!g.tiledAsset||g.tiledSignal||g.tiledScenario){result.push(g);continue;}
    const key=[g.tiledAsset,g.tiledView,g.tiledTextureMode,!!g.billboard,g.tiledCastShadow,g.tiledMaterial].join('|');
    if(!bins.has(key))bins.set(key,[]);
    bins.get(key).push(g);
  }
  for(const list of bins.values()){
    if(list.length===1){result.push(list[0]);continue;}
    const g=list[0],vertices=list.reduce((s,e)=>s+e.pos.length/3,0),indices=list.reduce((s,e)=>s+e.idx.length,0);
    const p=new Float32Array(vertices*3),n=new Float32Array(vertices*3),uv=new Float32Array(vertices*2),
      billboard=g.billboard?new Float32Array(vertices):undefined,idx=new Uint32Array(indices);
    // Mode 3 multiplies the atlas by a linear colour at every vertex.
    // Keep individual tree tints in vertex order within each atlas page.
    const color=g.tiledTextureMode===3?new Float32Array(vertices*3):g.color;
    let v=0,i=0;
    for(const item of list){
      if(g.tiledTextureMode===3)color.set(item.color,v*3);
      p.set(item.pos,v*3);n.set(item.normal,v*3);uv.set(item.uv,v*2);
      if(billboard)billboard.set(item.billboard,v);
      for(const loc of item.idx)idx[i++]=loc+v;
      v+=item.pos.length/3;
    }
    result.push({...g,pos:p,normal:n,uv,billboard,idx,color,...structureTags(list,item=>item.idx.length,item=>item.tiledStructure)});
  }
  return result;
}
export function buildTiledModel(world,assets,makeBox,options={}){
  const art=world.manifest.art,northAsset=art.northReference;
  const groups=[ground(world,art.ground,'angled',2),ground(world,northAsset,'north',1)];
  if(art.unraisedArchitecture&&assets[art.unraisedArchitecture])groups.push(ground(world,art.unraisedArchitecture,'angled',2,3.025));
  if(art.originalProps&&assets[art.originalProps])groups.push(ground(world,art.originalProps,'angled',2,3.045));
  if(assets[SOUTH_VERGE_ART]&&assets[art.ground])groups.push(makeNorthLip(worldFromPixel,art.ground));
  if(assets[art.ground])groups.push(makeEastTrail(worldFromPixel,art.ground));
  const northHall=assets[northAsset]&&NORTH_TEACHING_IDS.every(id=>world.buildings.some(b=>b.id===id));
  if(northHall){
    const school=makeNorthTeaching(worldFromPixel,northAsset,world.buildings);
    groups.push(...school.groups);
    if(options.northWatch)groups.push(...makeNorthWatch(worldFromPixel,northAsset,school.watchBays));
  }
  const clusters=[[OBSERVATORY_IDS,makeObservatory],[SOUTH_TEACHING_IDS,makeSouthTeaching],[NURSERY_IDS,makeNursery]];
  const elevated=[],specific=new Set();
  for(const [ids,build] of clusters){
    if(!assets[northAsset]||!ids.every(id=>world.getBuilding(id)))continue;
    const wings=ids.map(id=>world.getBuilding(id)),roof=build(worldFromPixel,northAsset,wings).groups;
    for(const id of ids)specific.add(id);
    elevated.push(...roof);
  }
  const raised=elevated.length?{tiledView:'angled',pick:makeRaisedPicker(elevated,[...specific].map(id=>world.getBuilding(id)))}:undefined;
  groups.push(...elevated);
  for(const b of world.buildings){
    if(specific.has(b.id))continue;
    if(northHall&&NORTH_TEACHING_IDS.includes(b.id))continue;
    if(b.id===STAND_A_ID&&assets[STAND_A_ART]){
      groups.push(...makeWestStandA(worldFromPixel).groups);continue;
    }
    if(b.id===STAND_B_ID&&assets[STAND_B_ART]){
      groups.push(...makeWestStandB(worldFromPixel).groups);continue;
    }
    if(b.playableInterior&&b.id!=='dorm-08'&&b.entryVisualPx&&!TILED_LOOK_REPLACED_FACES[b.id]?.includes('s')){
      const [x]=worldFromPixel(...b.entryVisualPx),door=makeBox(x,4.27,b.z+b.d/2+.025,2.7,2.54,.15,[.16,.21,.19]);
      door.tiledView='angled';door.tiledStructure=true;groups.push(door);
    }
    // Each rebuilt dorm closes its own complete shell, including recessed
    // openings: do not put the generic fallback box inside that shell.
    if(assets[options.buildingAtlas]&&Object.values(b.atlasRegions??{}).some(region=>region.rect)){
      groups.push(...volumeFaces(b,options.buildingAtlas,options.atlasSize??[320,928]));continue;
    }
    const c=(b.wall??[41,46,42]).map(v=>v/255);
    const body=makeBox(b.x,3+b.h/2,b.z,b.w,b.h,b.d,c);
    body.tiledView='angled';body.tiledStructure=true;groups.push(body);
  }
  const command=assets[northAsset]&&makeWestCommand(worldFromPixel,northAsset,options.sprites??[]);
  if(command&&assets[WEST_DUTY_FLOOR]){
    const [x,z]=worldFromPixel(233,2798),[r,s]=worldFromPixel(345,2890),y=3.052;
    groups.push(polygon({pos:[x,y,z,x,y,s,r,y,s,r,y,z],uv:uvFull,asset:WEST_DUTY_FLOOR,view:'angled',material:R277_MATERIAL.ground}));
  }
  const yard=assets[northAsset]&&assets[art.ground]&&makeYardWrecks(worldFromPixel,northAsset,art.ground,options.sprites??[],assets);
  if(yard)groups.push(...yard.groups);
  const windfall=makeGalleryWindfall(worldFromPixel,options.sprites??[],assets);
  if(windfall)groups.push(windfall.group);
  const exhibits=makeEastExhibits(worldFromPixel,northAsset,options.sprites??[],assets);
  const banners=makeEastBanners(worldFromPixel,northAsset,options.sprites??[],assets);
  groups.push(...exhibits.groups,...banners.groups);
  const gallery=makeGalleryPicker([...exhibits.fixtures,...banners.fixtures]);
  const planted=new Map();
  const groves=[makeGalleryCanopy,makeNorthGalleryCanopy,makeSouthGalleryCanopy]
    .map(make=>make(worldFromPixel,options.sprites??[],assets));
  for(const grove of [...groves,...makeGalleryBend(worldFromPixel,options.sprites??[],assets)]){
    if(grove){groups.push(...grove.groups);planted.set(grove.item,grove.contacts);}
  }
  const crowns=(options.sprites??[]).flatMap(eastTreeCrowns);
  for(const item of crowns){
    if(planted.has(item)||item===windfall?.item||exhibits.lifted.has(item)||banners.lifted.has(item)||yard?.lifted.has(item)||command?.lifted.has(item)||assets[STAND_A_ART]&&liftedStandAProp(item))continue;
    const bitmap=assets[item.file];if(assets[STAND_B_ART]&&isWestStandCase(item))continue;
    if(bitmap&&!replacedStationSprites.has(item.id)&&!r53RoofPlanMark(item))groups.push(scenery(item,bitmap));
  }
  groups.push(...makeEastTreeRoots(crowns.filter(item=>assets[item.file]),worldFromPixel,northAsset,art.ground));
  const pad=TILED_EAST_CABINET_GROUND;
  if(assets[pad.file]){
   const [a,b,c,d]=pad.boundsPx,[x0,z0]=worldFromPixel(a,b),[x1,z1]=worldFromPixel(c,d),y=pad.heightWorld;
   groups.push(polygon({pos:[x0,y,z0,x0,y,z1,x1,y,z1,x1,y,z0],uv:uvFull,asset:pad.file,view:'angled',textureMode:2,material:R277_MATERIAL.ground}));
  }
  groups.push(...mergeLookParts(makeBox,[...sceneDetail,...TILED_DISTRIBUTION_PARTS,...TILED_EAST_CABINET_PARTS,...TILED_STAND_AID_PARTS,...TILED_DORM_THRESHOLD_PARTS]));
  groups.push(...mergeLookParts(makeBox,TILED_DISTRIBUTION_LIGHTS,'east-distribution'));
  const [x0,z0,x1,z1]=world.bounds;
  const [a,b,c,d]=TILED_DISTRIBUTION_POWER.receiver.pavingBoundsPx;
  const gridReceiver=[...worldFromPixel(a,b),...worldFromPixel(c,d)];
  const contacts=(options.sprites??[]).flatMap(item=>planted.get(item)??[item]);
  const tiledLook={raised,gallery,gridReceiver,contact:makeTiledContactField(world,contacts,worldFromPixel,!!assets[STAND_B_ART],!!assets[STAND_A_ART],[...(command?.feet??[]),...(yard?.feet??[]),...exhibits.feet,...banners.feet,...(windfall?.feet??[])]),
    details:reliefPatches(options.look,assets,worldFromPixel),weather:facadeWeather(options.look,assets)};
  const paving=makeDormCourtPaving(worldFromPixel,art.ground);
  if(assets[DORM_PROMENADE_ART])groups.push(makeDormPromenade(worldFromPixel));
  if(assets[CROSSCOURT_ART])groups.push(makeDormCrosscourts(worldFromPixel));
  groups.push(makeDormVergeKerbs(worldFromPixel,art.ground));
  // The courtyard's independent shells share one native colour sheet. Join
  // equal materials once; the original north plan stays a separate pass.
  const dormShells=[
    ...makeDormFirst(worldFromPixel,northAsset),
    ...makeDormMiddle(worldFromPixel,northAsset),
    ...makeDormPair(worldFromPixel,northAsset),
    ...makeDorm07Street(worldFromPixel,northAsset),
    ...makeDormSouthFacade(worldFromPixel,northAsset),
    ...makeDorm08NorthFacade(worldFromPixel,northAsset),
    ...makeDormEndwalls(worldFromPixel,northAsset),
    ...makeDorm09CourtFacades(worldFromPixel,northAsset),
    ...makeDorm09Endwalls(worldFromPixel,northAsset),
    ...makeDorm08Roof(worldFromPixel,northAsset),
    ...makeDorm09Roof(worldFromPixel,northAsset),
  ];
  const courtyard=combineMeshes([
    ...dormShells.map(g=>({...g,tiledStructure:true})),
    ...makeDorm07StreetPlates(worldFromPixel,northAsset),
  ]).map(g=>({...g,name:'r277-dorm-courtyard-material-'+g.tiledMaterial}));
  const verge=assets[SOUTH_VERGE_ART]?[...makeSouthVerge(world.bounds),...makeNorthVerge(world.bounds),makeNorthRail(worldFromPixel),...makeWestVerge(world.bounds),...makeEastVerge(world.bounds)]:[];
  const modelGroups=[...combineMeshes(groups),paving,makeDormGrass(worldFromPixel),...courtyard,...verge,...(command?.groups??[])];
  return {kind:TILED_ID,tiled:world,tiledAssets:assets,tiledLook,rawMeshes:[],groups:modelGroups,
    center:[(x0+x1)/2,3.25,(z0+z1)/2],triangles:modelGroups.reduce((n,g)=>n+g.idx.length/3,0),
    sourceSpriteCount:options.sprites?.length??0,volumeCount:world.buildings.length,lookPartCount:sceneDetail.length,distributionParts:TILED_DISTRIBUTION_PARTS.length,distributionLights:TILED_DISTRIBUTION_LIGHTS.length,eastCoverParts:TILED_EAST_CABINET_PARTS.length,standAidParts:TILED_STAND_AID_PARTS.length,dormThresholdParts:TILED_DORM_THRESHOLD_PARTS.length};
}

export async function loadTiledCampus(baseUrl,makeBox,{northWatch=false}={}){
  const base=baseUrl+TILED_PATH;
  const [manifest,buildings,bindings,spriteAtlas]=await Promise.all([
    fetchJSON(base+'r277-world.json'),fetchJSON(base+'buildings.json'),
    fetchJSON(base+'game-bindings.json'),fetchJSON(base+'sprites.json')
  ]);
  const world=prepareTiledWorld(manifest,buildings,bindings);
  const art=manifest.art,buildingAtlas='art/building-materials.png';
  const look=art.look?await fetchJSON(base+art.look):null;
  if(look&&art.facadeWeather)look.weather=await fetchJSON(base+art.facadeWeather);
  const pages=spriteAtlas.pages.map(x=>typeof x==='string'?x:x.file);
  const names=[WEST_DUTY_FLOOR,STAND_A_ART,STAND_B_ART,CROSSCOURT_ART,DORM_PROMENADE_ART,SOUTH_VERGE_ART,EAST_TWIN_ART,art.northReference,art.ground,art.unraisedArchitecture,art.originalProps,buildingAtlas,TILED_EAST_CABINET_GROUND.file,...pages,...(look?.patches??[]).map(p=>p.file),look?.weather?.file].filter(Boolean);
  const assets=Object.fromEntries(await Promise.all(names.map(async file=>[file,await loadImage(base+file)])));
  return {world,model:buildTiledModel(world,assets,makeBox,{northWatch,buildingAtlas,atlasSize:buildings.materialAtlas.size,sprites:spriteAtlas.sprites,look}),
    mapImage:assets[art.northReference]};
}

export function createTiledArena(campus,world){
  // The rally encounter keeps its own local coordinates/simulation. The same
  // tiled textures and mesh vertices back its scene; the outdoor state remains
  // a different save namespace from legacy GLB campaigns.
  const rally=world.point(354),offX=rally.x,offZ=rally.z;
  const groups=campus.groups.filter(g=>g.tiledAsset!==SOUTH_VERGE_ART).map(g=>{
    const pos=new Float32Array(g.pos);
    for(let i=0;i<pos.length;i+=3){pos[i]-=offX;pos[i+2]-=offZ;}
    return {...g,pos};
  });
  const model={...campus,center:[0,3.25,0],groups};
  const n=world.nav,collisionRectangles=[];
  for(let z=0;z<n.height;z++)for(let x=0;x<n.width;x++){
    if(n.grid[z*n.width+x]!==BLOCKED)continue;
    const x0=n.origin[0]+x*n.cell-offX,z0=n.origin[1]+z*n.cell-offZ;
    if(x0 < -110||x0>110||z0 < -110||z0>110)continue;
    collisionRectangles.push({worldXZ:[x0,z0,x0+n.cell,z0+n.cell]});
  }
  const data=createWorldData({collisionRectangles,suggestedSpawn:{world:[0,0,0]}});
  data.mechanics={kind:'dungeon',terminals:[],hazards:[]};
  return {version:1,model,data,legacy:data,servicePoint:{x:rally.x,z:rally.z}};
}
