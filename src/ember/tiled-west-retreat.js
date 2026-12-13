import {TILED_ID,WALK,worldFromPixel,pixelFromWorld,tiledLineClear,tiledNavClass} from './tiled-campus.js';
import {westWatchLinked} from './tiled-west-watch.js';
import {aidCacheIssued} from './tiled-aid-cache.js';

// All three pins are on the existing public footpath. The long walk ends on
// the dirt T junction, west of the cracked spur (#219) and the wreck (#218).
// Neither the stand itself nor the wreck is an entrance or a new service.
function exitPin(action,name,x,y){
 return Object.freeze({name,order:action+' · '+name,point:Object.freeze(worldFromPixel(x,y))});
}
export const WEST_EXITS=Object.freeze({
 ditch:exitPin('短撤','看台草沟',400,2760),
 verge:exitPin('短撤','B区北沿',420,2610),
 fork:exitPin('北撤','A区岔口',336,2406),
});
export const QUEUED_WALK_MPS=6.5;

// Match the signed order as well as its exact destination. A free map click
// on the same tile must neither change the field rig nor announce arrival.
export function westWalkPin(job){
 if(job?.kind!=='move'||job.open)return;
 return Object.values(WEST_EXITS).find(p=>job.x===p.point[0]&&job.z===p.point[1]&&job.name.endsWith(p.order));
}

export function measureWestWalk(nav,from,target,route){
 if(!route?.length)return null;
 let prev=from,metres=0;
 for(const to of route){
  if(!tiledLineClear(nav,prev,to,true))return null;
  metres+=Math.hypot(to[0]-prev[0],to[1]-prev[1]);prev=to;
 }
 // A* can choose a neighbouring tile for a blocked click. A named pin must
 // instead match its exact endpoint, with the same speed on every segment.
 if(prev[0]!==target.point[0]||prev[1]!==target.point[1]||metres<2||
    metres>(target===WEST_EXITS.fork?112:24))return null;
 return {...target,metres,seconds:Math.ceil(metres/QUEUED_WALK_MPS)};
}

export function westWalkChoices(state,nav,findPath,{outdoor,hp,busy,contact}){
 const {player,pz}=state;
 if(!outdoor||busy||!(hp>0)||!pz||pz.knockoutPending||pz.fallenSurvivor||pz.drivingVehicleId||
    state.mapId!==TILED_ID||nav?.mapId!==TILED_ID)return null;
 const from=[player.x,player.z], [x,y]=pixelFromWorld(...from);
 if(x<317||x>=448||y<2416||y>2879||tiledNavClass(nav,...from)!==WALK)return null;
 const bleeding=Object.values(pz.parts||{}).some(p=>p.wound&&p.wound!=='none'&&!p.bandaged);
 if(!contact&&!bleeding&&!aidCacheIssued(state)&&!westWatchLinked(state))return null;
 const walk=target=>measureWestWalk(nav,from,target,findPath(...from,...target.point));
 const far=walk(WEST_EXITS.fork);
 // Only suggest a short move from its own approach, never turn someone
 // back toward a building they've already passed on the northbound walk.
 const near=y>=2780?walk(WEST_EXITS.ditch):y>=2630&&y<=2722?walk(WEST_EXITS.verge):null;
 return far||near?{far,near}:null;
}

export function bindWestWalk(host,choices,go){
 let strip=host.querySelector('.west-exit');
 if(!choices){strip?.remove();return;}
 if(!strip){
  strip=document.createElement('div');
  strip.className='west-exit';
  strip.innerHTML='<button type="button" data-west-hop></button><button type="button" data-west-retreat></button>';
 }
 if(host.lastElementChild!==strip)host.append(strip);
 for(const [kind,key] of [['near','[data-west-hop]'],['far','[data-west-retreat]']]){
  const point=choices[kind],b=strip.querySelector(key);
  b.hidden=!point;
  if(!point)continue;
  const name=point.order,eta=Math.round(point.metres)+' 米 / '+point.seconds+' 秒';
  const title=name+'　'+eta+' · 步行途中仍会遇袭，Esc 停步';
  if(b.title===title)continue;
  b.title=title;b.setAttribute('aria-label',title);
  b.innerHTML='<b>'+name+'</b><small>'+eta+'</small>';
  b.onclick=()=>go(kind,point.name);
 }
}
