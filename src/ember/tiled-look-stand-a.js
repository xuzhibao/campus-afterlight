// North bank of the athletics ground: camera-independent timing hut, staggered
// seats, score-clock slots, and the broken PA pair. Only registered plan marks
// are replaced. Height, reveals and concealed faces are an interpretation.
import {STAND_A_SOURCE as source} from './tiled-stand-a-registration.js';
import {makeStand,standFeet} from './tiled-stand-structure.js';

export const STAND_A_ID='r277-visual-west-grandstand-north-1';
export const STAND_A_ART='art/look/r277-west-stand-a.png';
const converted=new Map(source.objects.filter(([id])=>[218,220,472,473,747,748].includes(id)).map(([id,layer,gid])=>[id,{layer,gid}]));
export const liftedStandAProp=prop=>{
 const match=converted.get(prop.id);
 return !!match && match.layer===prop.sourceLayerId && match.gid===prop.source?.gid;
};

const section={
 source,letter:'a',art:STAND_A_ART,origin:556.9,
 // The two runs of cold seats have 3 px offset, a stair and no bare B pad.
 bays:[[0,2225,2332.7],[3,2343.5,2444.8]],
 sheds:[[437,2268,467,2334],[437,2339,467,2365],[453,2468,483,2535]],
 steps:Array.from({length:4},(_,i)=>[1.45,2333.05+2.55*i]),
 secondFinish:'slate',finishKind:4,mounts:[],
 repairs:new Map([['463:3:1','flake'],['463:7:2','plate']]),
 curb:{x:610.35,z:2247,count:15},
 groundContacts:[
  [553,2160,609,2204],[576,2469,587,2479],[576,2509,591,2517],
  [585,2535,603,2549],[427,2388,471,2405],
  ...source.cases.map(([l,t,r,b])=>[l+2,t+3,r-2,b])
 ],
 extras:clockEnd
};
export const standAFeet=()=>standFeet(section);
export const makeWestStandA=world=>makeStand(world,section);

function clockEnd(tools){
 const {face,bar,box,slab,chamfer,mat,stats,rect}=tools;
 const {stone,glass,metal,wood}=mat;

 // Fit authored chips to real vertical panes. Atlas coordinates are
 // top-left down; projected front faces run from lower left to upper left.
 function front(x0,x1,z,a,b,tone,kind){
  const [l,t,r,d]=rect[tone];
  const uv=[[l,d],[r,d],[r,t],[l,t]].map(([u,v])=>[u/512,v/384]);
  face([[x0,z,a],[x1,z,a],[x1,z,b],[x0,z,b]],tone,kind,uv);
 }
 const level=.06;
 // Low chipped plinth and a visible skirt. 27 cm of setback behind the
 // mullions leaves the curtain in the middle slot dark even in direct sun.
 slab(chamfer(552,2159,610.5,2204.7,3.3),level,.35,'darkStone',stone,'edgestone',false);
 slab(chamfer(553,2160,609.5,2203.6,3.05),.35,1.73,'hull',metal,'edge');
 slab(chamfer(553,2160,609.5,2200.8,3.05),1.72,4.36,'hull',metal);
 for(const x of [554.8,561.4,568,574.6,581.2,587.8,594.4,601,607.6]){
  box(x-.17,2203.35,x+.17,2203.83,.39,1.65,'panel',metal);
 }
 for(const [x0,x1,tag] of [[556.7,572.3,'glassL'],[572.6,588.2,'glassM'],[588.5,604.1,'glassR']]){
  box(x0,2200.6,x1,2201.37,1.76,4.10,'jamb',metal);
  front(x0+.38,x1-.38,2201.41,1.88,4.01,tag,tag==='glassM'?wood:glass);
  if(tag==='glassM'){
   // Four raised folds follow the middle clock curtain, #1011.
   for(const x of [575,578.5,582,585.5])box(x,2201.46,x+.32,2201.70,2.12,3.97,'panel',wood);
  }else{
   box(x0+.1,2201.48,x1-.1,2201.86,3.52,3.62,'zinc',metal);
   const x=x0+4.75;
   box(x-.2,2201.51,x+.2,2201.83,1.91,3.56,'hull',metal);
  }
  box(x0-.46,2200.6,x0+.45,2203.45,1.72,4.26,'caseFrame',metal,'zinc');
  box(x0-.2,2201.25,x1+.5,2204.65,1.69,1.875,'caseFrame',metal,'ridge');
 }
 box(604.1,2200.65,605.08,2203.47,1.7,4.33,'hull',metal);
 for(const [l,r] of [[553.2,556.7],[605,609.3]])box(l,2197.4,r,2203.45,1.71,4.31,'hull',metal);
 box(553.1,2199.98,609.3,2203.8,4.09,4.35,'zinc',metal);
 // The faded wood board is printed paint, never an emissive status.
 box(558.27,2203.63,587.7,2204.34,.61,1.51,'jamb',wood);
 front(558.75,587.23,2204.36,.69,1.43,'clock',wood);
 for(const x of [560,586])for(const h of [.80,1.32])box(x-.2,2204.34,x+.2,2204.54,h-.032,h+.032,'bolt',metal);
 // Side return vents and rain hoods, plus a stitched north wall. Closed,
 // with no door frame, highlight, or extra interaction.
 for(const x of [552.35,609.42]){
  for(const z of [2165,2178]){
   box(x,z,x+.74,z+11.9,1.70,3.97,'jamb',metal);
   for(let i=0;i<6;i++)box(x-.13,z+.6,x+.86,z+11.4,1.82+i*.33,1.97+i*.33,'zinc',metal);
   box(x-.63,z-.33,x+1.62,z+12.2,3.97,4.08,'iron',metal,'ridge');
  }
 }
 for(let x=557;x<607;x+=8.15)box(x,2159.63,x+.53,2160.55,.42,4.33,'zinc',metal);
 box(557.55,2158.78,604.32,2160.11,3.32,3.55,'panel',metal);
 for(const x of [554.8,607.35])bar([x,2159.21,.22],[x,2159.21,4.49],.18,.19,'caseFrame');
 // R09's clipped sheet silhouette with the *actual* #904 / #905 roll
 // and creases laid over it, not another photo on the front.
 const roofSlope=(x,z)=>4.72+(2205-z)*.014;
 const cover=[[558,2155],[550,2162],[550,2205],[601,2205],[612,2198],[612,2162],[603,2155]];
 slab(cover,(x,z)=>roofSlope(x,z)-.24,roofSlope,'iron',metal,'tar');
 for(const [i,[x,z]] of cover.entries()){
  const [xx,zz]=cover[(i+1)%cover.length];
  bar([x,z,roofSlope(x,z)],[xx,zz,roofSlope(xx,zz)],.205,.142,'ridge');
 }
 for(const x of [555,565.2,575.3,605]){
  const n=x===555?2159.5:2157,s=x>604?2201.25:2204.92;
  bar([x,n,roofSlope(x,n)],[x,s,roofSlope(x,s)],.077,.068,'hull');
 }
 for(const x of [553.7,607.1]){
  const z=2201.5;bar([x,z,3.55],[x,z+3.6,4.46],.11,.12,'brace');
 }
 stats.clockPanes=3;

 // The remaining horn faces the field. The other mounting has *only*
 // an old shoe and two folded studs (#748). No state or event attached.
 slab(chamfer(575.1,2468.6,587.6,2479.7,1),level,.31,'concrete',stone,'edgestone');
 box(576.72,2470,586.3,2478,.31,.48,'iron',metal,'zinc');
 bar([581.9,2474,.46],[581.9,2474,3.65],.26,.26,'horn');
 bar([577.8,2474,.5],[581.85,2474,2.1],.12,.14,'hull');
 bar([585,2474,.5],[581.9,2474,1.61],.12,.14,'hull');
 const port=(x,h,w)=>[[x,2474-w,3.83-h],[x,2474+w,3.83-h],[x,2474+w,3.83+h],[x,2474-w,3.83+h]];
 const end=port(574.4,.33,2),neck=port(582.2,.41,2.24),rim=port(600,.96,6.9),lip=port(600,.811,6.18);
 face(end,'horn',metal);
 for(let i=0;i<4;i++){
  const j=(i+1)%4;
  for(const [from,to,c] of [[end,neck,'horn'],[neck,rim,i===2?'bell':'horn'],[rim,lip,'ridge'],[lip,neck,'jamb']]){
   face([from[i],to[i],to[j],from[j]],c,metal);
  }
 }
 face([...neck].reverse(),'grille',metal);
 slab(chamfer(575.6,2508.4,591.9,2517.1,1.25),level,.19,'iron',metal,'caseHinge');
 for(const [x,z,h] of [[578,2512,.73],[589.4,2514,.42]])bar([x,z,.17],[x-1.12,z-.35,h],.13,.11,'rust');
 box(585,2534,602,2548.5,level,1.3,'caseFrame',metal,'horn');
 box(585.7,2534.6,601.3,2548.8,.16,1.14,'caseGreen',metal);
 for(let i=0;i<6;i++)box(588+i*1.7,2548.81,588.8+i*1.7,2549.12,.61,1.02,'hull',metal);
 for(const [a,b] of [[581.4,2480],[582,2506],[584.1,2517],[585,2536]])box(a-.48,b,a+.52,b+(b===2480?28:b===2517?19:3),.059,.12,'horn',metal);
 stats.horns=1;stats.strippedHorns=1;

 // The rust-red plan wreck by the broken paving: canopy, both bumpers,
 // window recesses and axles; the debris stamp is laid *flat* in the atlas.
 const steel='tyre';
 for(const x of [434,465])for(const z of [2387,2405]){
  slab(chamfer(x-2.25,z-1.27,x+2.25,z+1.27,.58),level,.84,steel,metal);
  box(x-.95,z-1.42,x+.95,z+1.42,.31,.61,'dented',metal);
 }
 slab(chamfer(426,2387,474,2405,2.3),.42,.79,steel,metal);
 slab(chamfer(426.25,2386.82,473.8,2405.2,2.1),.78,1.17,'umber',metal,'wreck');
 slab(chamfer(435.8,2387.37,460.6,2404.63,1.24),1.17,1.99,'glass',glass);
 slab(chamfer(435.2,2387.2,460.9,2404.84,1.28),1.99,2.11,'umber',metal,'dented');
 for(const x of [437.4,446.5,453.7,459.3])for(const z of [2387.18,2404.63])box(x,z-.22,x+.72,z+.22,1.15,2,'umber',metal);
 for(const x of [426.1,473.67])box(x-.62,2389,x+.36,2403,.52,.78,'iron',metal);
 box(463.2,2398,471.5,2400.15,1.17,1.192,'corrosion',metal);
 box(465,2396,468.5,2402.4,1.17,1.193,'corrosion',metal);
 for(const [x,z] of [[442,2392],[445,2393.5],[443,2395],[440,2397]])box(x,z,x+2,z+1.6,2.11,2.127,'iron',metal);
 stats.wrecks=1;
}
