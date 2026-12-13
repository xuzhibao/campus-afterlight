import {makeBox} from './renderer.js';
import {stampTemplate} from './pz-interiors.js';
import {NORTH_ROAD} from './north-watch.js';

// Feet follow the highest original prop plane (3.045 m). Bake once per gait
// frame, not per camera turn. School colours stay on the coat, not a badge UI.
const cache=new Map();
const palette={
 engineer:[0xc38439,0xf9d06c,0x414d46,0xf3b440],
 inspector:[0x43566a,0xd06b51,0x2d373e,0x34404a],
 reader:[0x428f88,0xc1e0d0,0x323839,0x472f26],
 monitor:[0xc74f44,0xecdaba,0x293740,0x26292a],
};
function pose(role,frame){
 const key=role+frame;
 if(cache.has(key))return cache.get(key);
 const [coat,trim,pants,hair]=palette[role],shoe=0x202829,cloth=0x2f3b37,skin=0xe3b68b;
 const pos=[],normal=[],color=[];
 const cube=(x,y,z,w,h,d,c)=>{
  const part=makeBox(x,y,z,w,h,d),rgb=[16,8,0].map(i=>(((c>>i)&255)/255)**2.2);
  pos.push(...part.pos);normal.push(...part.normal);
  for(let i=0;i<part.pos.length;i+=3)color.push(...rgb);
 };
 const phase=frame*Math.PI/4,swing=frame?Math.sin(phase):0;
 const bob=frame ? .03*Math.abs(swing):0;
 for(const s of [-1,1]){
  const step=swing*s,lift=frame ? .115*Math.max(0,-s*Math.cos(phase)):0;
  cube(s*.151,.125+lift,step*.245+.055,.236,.25,.408,shoe);
  cube(s*.151,.045+lift,step*.245+.055,.25,.09,.42,0x151e21);
  cube(s*.151,.412+lift,step*.21,.222,.438,.26,pants);
  cube(s*.151,.78+lift/2,step*.108,.228,.495,.27,pants);
  cube(s*.354,1.43+bob,-step*.068,.19,.43,.295,coat);
  cube(s*.354,1.33+bob,-step*.068,.204,.103,.303,trim);
  cube(s*.362,1.115+bob,.045-step*.16,.18,.31,.216,coat);
  cube(s*.362,.946+bob,.085-step*.19,.168,.16,.19,role==='engineer'?cloth:skin);
 }
 cube(0,1.32+bob,0,.57,.73,.41,coat);
 cube(0,1.046+bob,0,.58,.09,.436,cloth);
 cube(0,1.427+bob,.21,.045,.405,.018,trim);
 cube(0,1.68+bob,0,.46,.126,.427,trim);
 cube(0,1.922+bob,.029,.45,.435,.4,skin);
 cube(0,2.104+bob,-.002,.51,.203,.46,hair);
 cube(0,1.938+bob,-.159,.498,.31,.18,hair);
 for(const s of [-1,1])cube(s*.092,1.93+bob,.232,.05,.06,.03,shoe);
 if(role==='engineer'||role==='inspector'){
  cube(0,2.045+bob,.058,.545,.072,.586,hair);
  cube(0,2.22+bob,0,.417,.064,.4,hair);
  cube(0,2.122+bob,.235,.122,.091,.04,trim);
  cube(0,1.392+bob,-.311,.48,.518,.25,pants);
  cube(0,1.45+bob,-.445,.414,.097,.04,trim);
  if(role==='engineer'){
   cube(.43,.78+bob,.055,.244,.31,.459,0x61442e);
   cube(.43,.858+bob,.055,.252,.074,.47,0xe9b358);
  }else cube(0,1.942+bob,.239,.472,.115,.047,0x253744);
 }else if(role==='reader'){
  // The library raincoat reads from above: folded sea-glass hood, deep
  // hem and a square canvas book bag. Keep the face open from the south.
  const seam=0x295c58,hood=0x87c8b9;
  cube(0,2.131+bob,-.021,.583,.214,.568,hood);
  cube(0,2.264+bob,-.064,.438,.077,.41,trim);
  cube(0,1.914+bob,-.244,.57,.383,.182,coat);
  for(const s of [-1,1])cube(s*.247,1.924+bob,-.016,.092,.323,.408,hood);
  cube(0,1.72+bob,0,.676,.143,.516,hood);
  cube(0,.992+bob,0,.634,.258,.491,coat);
  cube(0,.879+bob,0,.647,.07,.504,seam);
  cube(0,1.277+bob,-.348,.484,.472,.254,0x675a44);
  cube(0,1.441+bob,-.391,.505,.164,.248,0xb8a583);
  cube(.11,1.357+bob,-.519,.081,.152,.024,seam);
 }else{
  // Red track jacket with a pale yoke. The rolled field blanket is
  // strapped across the shoulders, not a screen-facing unit marker.
  const binding=0x734039;
  cube(0,2.055+bob,0,.537,.105,.481,coat);
  cube(0,1.581+bob,0,.617,.154,.443,trim);
  cube(0,1.31+bob,-.314,.432,.421,.242,binding);
  cube(0,1.326+bob,-.42,.397,.204,.087,coat);
  cube(0,1.612+bob,-.381,.803,.223,.274,trim);
  for(const s of [-1,1]){
   cube(s*.221,1.612+bob,-.381,.073,.239,.288,binding);
   cube(s*.405,1.612+bob,-.381,.025,.135,.181,0xb29774);
  }
 }
 const tpl={pos:Float32Array.from(pos),normal:Float32Array.from(normal),color:Float32Array.from(color),count:pos.length/3};
 cache.set(key,tpl);return tpl;
}
export function northActors(view,parts,ring,now){
 const {target,phase}=view;
 if(target){
  const r=target===NORTH_ROAD[2]?3.25:2.4;
  ring(target.x,3.061,target.z,r-.12,r,phase==='lost'?[233,114,71]:[234,186,103],32);
 }
 for(const u of view.units){
  const add=(role,offset,scale,phase)=>{
   const frame=u.moving?1+(Math.floor(now/104)+phase)%8:0;
   ring(u.x+offset,3.048,u.z,.01,.37,[44,50,44],12);
   const m=stampTemplate(pose(role,frame),u.x+offset,3.05,u.z,u.yaw,scale);
   m.friendlyCover=role!=='inspector';parts.push(m);
  };
  if(u.role==='evacuation'){add('reader',-.94,.94,0);add('monitor',.94,.99,3);}
  if(u.role==='engineer')add('engineer',-2.05,1.03,2);
  if(u.role==='inspector')add('inspector',0,1.04,1);
 }
}
