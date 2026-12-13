import {fitsNorthSlot} from './north-watch.js';
import {tiledBuildingOrders} from './tiled-building-orders.js';
import {DORM_STUDY,dormStudySearched} from './tiled-dorm-study.js';
import {fieldNoteRecorded} from './tiled-field-note.js';
import {aidCacheIssued} from './tiled-aid-cache.js';
import {westWatchLinked} from './tiled-west-watch.js';
import {eastReceipt,eastEntry} from './tiled-east-watch.js';
import {gridRestored} from './tiled-grid-service.js';

// One register card per named place. Roof volumes in a source cluster share a
// camera frame; a roof seam never becomes a second entrance or a walk order.
export function tiledRegisterSites(buildings){
 const grouped=new Map();
 for(const b of buildings){
  const key=b.playableInterior?b.id:(b.clusterId||b.id);
  const group=grouped.get(key);
  if(group)group.push(b);else grouped.set(key,[b]);
 }
 return [...grouped.values()].map(parts=>{
  const b=parts[0];if(parts.length===1)return {b,frame:b,compound:false};
  const x0=Math.min(...parts.map(p=>p.bounds[0])),z0=Math.min(...parts.map(p=>p.bounds[1]));
  const x1=Math.max(...parts.map(p=>p.bounds[2])),z1=Math.max(...parts.map(p=>p.bounds[3]));
  return {b,frame:{...b,x:(x0+x1)/2,z:(z0+z1)/2,w:x1-x0,d:z1-z0,h:Math.max(...parts.map(p=>p.h))},compound:true};
 }).sort((a,b)=>Number(b.b.playableInterior)-Number(a.b.playableInterior));
}

// The printed campus index and this survivor's signed records are the book's
// two sources. Looking at a building or a public pin does not fill a page.
export function tiledRegisterFolio(sites,state){
 const receipts=[];
 if(state?.northWatch?.receipt&&fitsNorthSlot(state,true))receipts.push(['north','北楼归灯','北楼全员归队 · 南廊两人已回公告栏前场']);
 if(fieldNoteRecorded(state))receipts.push(['relay','西侧旧中继','巡检条已抄录']);
 if(aidCacheIssued(state))receipts.push(['stand','田径场西看台','已从铁盒领取急救包']);
 if(westWatchLinked(state))receipts.push(['watch','西台值守室','孤岛残响 · 西台已接通']);
 if(dormStudySearched(state))receipts.push(['study','08 号宿舍一楼','书房衣柜已查过']);
 if(gridRestored(state))receipts.push(['feeder','东区应急电站','检修步道已送电']);
 const east=eastReceipt(state);
 if(east)receipts.push(['east','东巡 02 · 灯下回单',eastEntry(east)]);
 return {places:sites.length,open:sites.filter(s=>s.b.playableInterior).length,receipts};
}

// A lamp inspection in hand is not a signed return. Compare filing times,
// not the order of the printed rows or when the survivor first saw the lamp.
export function latestRegisterReceipt(state){
 const north=state?.northWatch?.receipt&&fitsNorthSlot(state,true)?state.northWatch.receipt:null;
 const west=westWatchLinked(state)?state.westWatch:null;
 const east=eastReceipt(state)?.filed;
 if(north&&[west,east].every(r=>!r||north.day>r.day||north.day===r.day&&north.minute>=r.minute))return 'north';
 if(!east)return west?'watch':null;
 if(!west||east.day>west.day||east.day===west.day&&east.minute>=west.minute)return 'east';
 return 'watch';
}

export function tiledRegisterEntry(nav,site,player,{inside=false,searched=false,barricade}={}){
 const {b,compound}=site;
 let note;
 if(!b.playableInterior){
  if(b.id==='dorm-07')note='07A、07B 楼门关闭 · 可沿外墙巡察';
  else if(b.clusterId==='west-grandstand')note='北侧 A 段 · 南侧 B 段';
  else if(compound)note='楼门封闭 · 沿外墙巡察';
  else note='楼门关闭 · 可沿外墙巡察';
 }else if(b.id===DORM_STUDY.buildingId){
  note='南门通往一楼书房 · '+(searched?'衣柜已搜空':'书房衣柜');
 }else if(b.id==='dining-01'){
  note='食堂开放 · 门板 '+(barricade?.planks??0)+'/'+(barricade?.maxPlanks??4)+' · 已搜 '+(barricade?.scavengedFloors??0)+'/'+b.floors+' 层';
 }else{
  note='楼门开放 · 抵达门前可入内';
 }
 const orders=inside?[]:tiledBuildingOrders(nav,b,player).filter(([key])=>key!=='mark'&&(!compound||key==='focus'));
 return {note,orders};
}

// Fit the chosen place in the player's existing north or quarter-turn camera.
export function frameTiledBuilding(rig,b){
 const {right,up}=rig,ratio=rig.canvas.clientWidth/Math.max(1,rig.canvas.clientHeight);
 const span=v=>Math.abs(v[0])*b.w+Math.abs(v[1])*b.h+Math.abs(v[2])*b.d;
 rig.follow=false;
 rig.target=[b.x,3.25+b.h/2,b.z];
 rig.height=Math.max(62,1.18*span(up),1.18*span(right)/ratio);
 rig.update();
}
