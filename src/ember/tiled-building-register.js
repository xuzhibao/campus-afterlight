import {tiledBuildingOrders} from './tiled-building-orders.js';
import {DORM_STUDY} from './tiled-dorm-study.js';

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

export function tiledRegisterEntry(nav,site,player,{inside=false,searched=false,barricade}={}){
 const {b,compound}=site;
 let note;
 if(!b.playableInterior){
  note=b.id==='dorm-07'?'07A、07B 楼门关闭 · 可沿外墙巡察':compound?(inside?'室外巡察区':'室外巡察 · 可查看全区'):'楼门关闭 · 可沿外墙巡察';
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
