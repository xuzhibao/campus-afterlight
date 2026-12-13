// Two scales of the same north-up R277 sheet. Only the patrol overlay is
// redrawn. Neither the cartography nor the camera owns a squad or a sightline.
import {NORTH_ROAD} from './north-watch.js';
import {METRES_PER_PIXEL,worldFromPixel} from './tiled-campus.js';
import {containedMapPoint} from './tiled-tactical-map.js';

export const NORTH_FRAMES=Object.freeze({
 local:Object.freeze({left:1056,top:416,width:896,height:576,scale:1}),
 campus:Object.freeze({left:0,top:0,width:2816,height:3840,scale:1/8})
});
export const NORTH_SITES=[
 ['corridor','C','北楼南廊',NORTH_ROAD.at(-1)],
 ['hub','B','配电枢纽',NORTH_ROAD[2]],
 ['plaza','A','公告栏前场',NORTH_ROAD[0]]
];

export function northSheetPosition(frame,p){
 const [left,top]=worldFromPixel(frame.left,frame.top);
 const [right,bottom]=worldFromPixel(frame.left+frame.width,frame.top+frame.height);
 if(p.x<left||p.z<top||p.x>=right||p.z>=bottom)return null;
 return [(p.x-left)*frame.scale/METRES_PER_PIXEL,(p.z-top)*frame.scale/METRES_PER_PIXEL];
}
export function northSheetPick(frame,rect,x,y){
 const point=containedMapPoint(rect,frame.width,frame.height,x,y);
 return point&&worldFromPixel(frame.left+point[0],frame.top+point[1]);
}

// Only the projected field report is used here, including when a remembered
// connection differs from the unobserved state of the hub.
export function northSheetReport(view){
 if(view.phase==='away')return {power:'回枢纽查验',tone:'old',line:'北楼值守'};
 const live=view.circuit.connected;
 const line={
  guard:'前往枢纽',contest:'守住铜盖',order:'枢纽已接管',build:'工程班出勤',
  ready:'南廊接应',defend:'回防枢纽',lost:'撤离队停步',repair:'工程班复联',
  escort:'护送返程',sign:'公告栏清点',filed:'两人已归队'
 }[view.phase];
 return {power:live?'六窗亮灯':'六窗停电',tone:live?'lit':view.phase==='lost'?'lost':'dark',line};
}

const ink='#0b191b';
const marks={
 player:['周砺','#52fbd5','M6 0h4v2h2v2h2v2h2v4h-2v2h-2v2h-2v2H6v-2H4v-2H2v-2H0V6h2V4h2V2h2zM7 3v1H5v2H3v4h2v2h2v1h2v-1h2v-2h2V6h-2V4H9V3z'],
 engineer:['工程班','#ffbe4b','M4 4h8v8H4z'],
 evacuation:['撤离队','#fff4da','M4 3h3v10H4zm5 0h3v10H9z'],
 inspector:['巡员','#ff7858','M7 2h2v2h2v3h2v3h2v3H1v-3h2V7h2V4h2z']
};
export const northLegend=Object.entries(marks).map(([role,[label,color,path]])=>
 '<span data-north-unit="'+role+'"><svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" shape-rendering="crispEdges"><path fill-rule="evenodd" fill="'+color+'" d="'+path+'"/></svg>'+label+'</span>').join('');

function stamp(g,frame,unit,role){
 const center=northSheetPosition(frame,unit);
 if(!center)return;
 const [x,y]=center,[,color,shape]=marks[role];
 g.save();g.translate(x,y);
 if(frame===NORTH_FRAMES.campus){
  g.beginPath();g.arc(0,0,role==='player'?3.4:2.7,0,2*Math.PI);
  g.lineWidth=1;g.strokeStyle=ink;g.fillStyle=color;g.fill();g.stroke();
 }else{
  // The inspector's pennant has its foot at the observed position. Its
  // raised tip stays legible when the patrol and hero contest one cover.
  if(role==='inspector'){
   g.fillStyle=ink;g.fillRect(-5,-30,10,33);
   g.fillStyle=color;g.fillRect(-2,-30,4,32);
   g.translate(0,-39);
  }
  const path=new Path2D(shape);
  // A hollow player lozenge keeps the technician or pair visible when
  // their boots occupy the very same point at either end of the walk.
  const size=role==='player'?3.1:2.6;
  g.scale(size,size);g.translate(-8,-8);
  g.lineJoin='round';g.strokeStyle=ink;g.lineWidth=2.4;g.stroke(path);
  g.fillStyle=color;g.fill(path,'evenodd');
 }
 g.restore();
}

function route(g,frame,live){
 const local=frame===NORTH_FRAMES.local;
 g.beginPath();
 NORTH_ROAD.forEach((q,i)=>g[i?'lineTo':'moveTo'](...northSheetPosition(frame,q)));
 g.lineJoin='round';g.lineCap='round';g.strokeStyle=ink;
 g.lineWidth=local?15:3;g.stroke();
 if(local&&!live)g.setLineDash([15,13]);
 g.lineWidth=local?7:1.4;g.strokeStyle=live?'#ffcd64':'#f0e4c6';g.stroke();
 g.setLineDash([]);
}

// Letter stamps correspond to the three site keys in the margin. The west
// bend and the worksite are vertices, never extra buttons or tactical pins.
function stations(g){
 for(const [,letter,,q] of NORTH_SITES){
  const [x,y]=northSheetPosition(NORTH_FRAMES.local,q);
  const side=letter==='A'?-1:1,cx=x+side*85;
  g.fillStyle=ink;g.fillRect(x+(side===1?0:-66),y-5,66,10);
  g.fillStyle='#eace8e';g.fillRect(x+(side===1?0:-66),y-2,66,4);
  g.fillStyle=ink;g.fillRect(cx-25,y-23,50,46);
  g.fillStyle='#eace8e';g.fillRect(cx-20,y-18,40,36);
  g.fillStyle=ink;g.font='bold 32px monospace';g.textAlign='center';g.textBaseline='middle';
  g.fillText(letter,cx,y+1);
  g.fillRect(x-11,y-11,22,22);g.fillStyle='#ead19b';g.fillRect(x-6,y-6,12,12);
 }
}

export function northChart(canvas,image,look){
 const g=canvas.getContext('2d'),campus=document.createElement('canvas');
 campus.width=canvas.width;campus.height=canvas.height;
 campus.getContext('2d').drawImage(canvas,0,0);
 const local=document.createElement('canvas'),crop=NORTH_FRAMES.local;
 local.width=crop.width;local.height=crop.height;
 const paper=local.getContext('2d');
 paper.drawImage(image,crop.left,crop.top,crop.width,crop.height,0,0,crop.width,crop.height);
 let frame;
 canvas.onclick=e=>{
  const p=northSheetPick(frame,canvas.getBoundingClientRect(),e.clientX,e.clientY);
  if(p)look(...p);
 };
 return (scope,view,player)=>{
  const base=scope==='local'?local:campus;
  if(frame!==NORTH_FRAMES[scope]){
   frame=NORTH_FRAMES[scope];
   canvas.width=base.width;canvas.height=base.height;
   canvas.setAttribute('aria-label',scope==='local'?'本班路段 · 北楼南廊至公告栏前场':'全校俯视图');
  }
  g.drawImage(base,0,0);
  g.save();
  route(g,frame,view.phase!=='away'&&view.circuit.connected);
  if(scope==='local')stations(g);
  for(const unit of view.units)stamp(g,frame,unit,unit.role);
  stamp(g,frame,player,'player');
  g.restore();
 };
}
