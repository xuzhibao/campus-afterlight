// R277 | 北楼归灯. The route is an assignment, not a seventh Tiled tactical pin.
// A #1199, bend + B #1134, D #896, C #895. C is on the closed south exterior.
import {TILED_ID,worldFromPixel,tiledLineClear,tiledNavClass,tiledFootFree} from './tiled-campus.js';

export const NORTH_KEY='ember-campus-r277-north-watch-v1';
export const NORTH_ID='north-watch:01';
const points=[
 [[1440,912],1199,476,15631,'公告栏前场'],
 [[1440,750],1134,411,15566,'广场西折角'],
 [[1504,720],1134,411,15566,'中央配电枢纽'],
 [[1504,624],896,175,15328,'北楼前坪'],
 [[1504,566.4],895,175,15327,'北楼南廊'],
];
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const pair=p=>[p.x,p.z];
const inside=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max;
const line=(nav,a,b,fast=false)=>tiledLineClear(nav,pair(a),pair(b),fast);
const path=[];
for(const [px,id,layerId,gid,name] of points){
 const [x,z]=worldFromPixel(...px),prev=path.at(-1);
 path.push(Object.freeze({x,z,name,id,layerId,gid,s:prev?prev.s+dist(prev,{x,z}):0}));
}
export const NORTH_ROAD=Object.freeze(path);
const [A,F,B,D,C]=path;
const HOLD=30,STEP=.05,BUILD=44,REPAIR=46,MARCH=Math.ceil(D.s/(4.5*STEP)),WALK=Math.ceil(C.s/(3.7*STEP));
const ORDER='CJ-01:chain',TOTAL=MARCH+BUILD;
// Keep the supervisor's feet clear of the turn even as the pair files past.
// Observation, the contact ring, and the drawn figure share this position.
const [rx,rz]=worldFromPixel(1419,750);
const post={x:rx,z:rz},station={x:B.x-1.4,z:B.z+1.8};
const COUNTER=Math.ceil(dist(post,station)/(2.8*STEP));

export function verifyNorthRoad(world){
 if(world.nav.mapId!==TILED_ID||!line(world.nav,station,post,true))return false;
 return path.every((p,i)=>tiledNavClass(world.nav,p.x,p.z)===0&&
  (!i||line(world.nav,path[i-1],p,true))&&world.manifest.authoredObjects.some(o=>
   o.id===p.id&&o.layerId===p.layerId&&o.asset?.gid===p.gid&&o.visible));
}

function segment(a,b,t,reverse=false){
 const dx=b.x-a.x,dz=b.z-a.z;
 return {x:a.x+t*dx,z:a.z+t*dz,yaw:Math.atan2(dx,dz)+(reverse?Math.PI:0)};
}
function at(s,reverse=false){
 const i=path.findIndex((p,i)=>i>0&&p.s>=s),a=path[i-1],b=path[i];
 return segment(a,b,(s-a.s)/(b.s-a.s),reverse);
}
function foot(p){
 let best=null;
 for(let i=1;i<path.length;i++){
  const a=path[i-1],b=path[i],dx=b.x-a.x,dz=b.z-a.z;
  const t=Math.min(1,Math.max(0,((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz)));
  const q=segment(a,b,t),d=dist(p,q);
  if(!best||d<best.d)best={...q,d,s:a.s+t*(b.s-a.s)};
 }
 return best;
}
// Each sub-leg is queued separately, so the global line smoother cannot cut
// through bulletin #415 and props #51/#57. Resume by the nearest segment.
export function northLegs(p,target){
 const start=foot(p),forward=start.s<target.s,out=[];
 if(start.d>.08)out.push({...start,name:'归灯路线'});
 const nodes=forward?path:[...path].reverse();
 for(const node of nodes){
  if(forward?node.s>start.s+.08&&node.s<=target.s:node.s<start.s-.08&&node.s>=target.s)out.push(node);
 }
 return out;
}
export function northPlace(nav,p){
 const q=foot(p);
 if(q.d>6||!tiledFootFree(nav,p.x,p.z))return '';
 if(dist(p,C)<10)return '北教学楼 · 南侧';
 if(dist(p,B)<=3.25)return B.name;
 return q.s<B.s-6?'中央广场':'北楼前坪';
}

export function newNorthWatch(){
 return {id:NORTH_ID,owner:'bureau',hold:0,stock:12,order:null,raid:'guard',rival:0,repair:0,escort:null,receipt:null,last:null};
}
export function seedNorth(state){
 Object.assign(state.player,{x:A.x,z:A.z,yaw:Math.PI});
 state.northWatch=newNorthWatch();
 return state;
}
export function northPower(n){
 return n.owner==='campus'&&n.order?.id===ORDER&&n.order.tick===TOTAL&&n.repair===0;
}
export function validNorth(n){
 if(n?.id!==NORTH_ID||!inside(n.hold,HOLD)||!inside(n.rival,COUNTER)||!inside(n.repair,REPAIR))return false;
 const occupied=n.owner==='campus';
 if(n.owner!=='bureau'&&!occupied||occupied&&n.hold!==0)return false;
 if(n.order===null?n.stock!==12:n.order?.id!==ORDER||!inside(n.order.tick,TOTAL)||n.stock!==9)return false;
 if(n.escort===null){
  if(n.order&&n.rival<Math.min(n.order.tick,COUNTER))return false;
  if(n.receipt!==null||n.repair!==0||n.raid!==(occupied?'back':'guard')||!occupied&&(n.order!==null||n.rival!==0))return false;
 }else{
  if(!inside(n.escort,WALK)||n.order?.tick!==TOTAL)return false;
  if(!occupied&&(n.raid!=='lost'||n.rival!==0||n.repair!==REPAIR))return false;
  if(occupied&&!(n.raid==='clear'||n.raid==='advance'&&n.rival>0&&n.repair===0))return false;
  if(n.receipt!==null&&(n.escort!==WALK||!northPower(n)||n.raid!=='clear'||!inside(n.receipt?.minute,1439)||!inside(n.receipt?.day,1e6)))return false;
 }
 return n.last===null||typeof n.last?.connected==='boolean'&&typeof n.last.occupied==='boolean'&&(!n.last.connected||n.last.occupied&&n.order?.tick===TOTAL);
}
export function fitsNorthSlot(row,north){
 return north?row?.mapId===TILED_ID&&validNorth(row.northWatch):row!=null&&!Object.hasOwn(row,'northWatch');
}
function engineer(n){
 const t=n.order?.tick??0;
 return {...at(Math.min(t,MARCH)/MARCH*D.s),moving:t>0&&t<MARCH};
}
function evacuation(n){
 const t=n.escort??0;
 return {...at((WALK-t)/WALK*C.s,true),moving:n.escort!==null&&t<WALK&&northPower(n)};
}
function inspector(n){
 return {...segment(station,post,n.rival/COUNTER,n.raid==='advance'||n.raid==='lost'),moving:n.raid==='advance'||n.owner==='campus'&&n.rival<COUNTER};
}

export function northContext(world,nav,{outdoor,hp}){
 const n=world.northWatch,p=world.player,z=world.pz;
 const able=outdoor&&hp>0&&!z?.fallenSurvivor&&!z?.knockoutPending&&!z?.drivingVehicleId&&tiledFootFree(nav,p.x,p.z);
 const tech=engineer(n);
 const sees=q=>!!(able&&dist(p,q)<=45&&line(nav,p,q)||n.order&&dist(tech,q)<=35&&line(nav,tech,q));
 const near=q=>!!(able&&dist(p,q)<=3.25&&line(nav,p,q));
 return {able,atB:near(B),atC:near(C),atA:near(A),live:sees(B),sees};
}
// A squad contributes sight only from its actual feet. Camera, map pins,
// and register visits never modify this projection or the squad ledger.
function observed(n){
 return {connected:northPower(n),occupied:n.owner==='campus'};
}
export function northView(n,ctx){
 const seen=ctx.live?observed(n):n.last;
 const units=[{...engineer(n),role:'engineer'}];
 const guard=inspector(n),evac=evacuation(n);
 if(ctx.sees(guard))units.push({...guard,role:'inspector'});
 if(n.escort!==null||ctx.sees(evac))units.push({...evac,role:'evacuation'});
 const circuit={active:true,connected:!!seen?.connected};
 if(!ctx.live)return {circuit,units,phase:'away',target:B,title:'回到枢纽查验',detail:seen?'上次目击 · '+(seen.connected?'北楼有电':seen.occupied?'已接管，尚未送电':'归序局驻守'):'广场以北，石轴正中。'};
 const base={circuit,units};
 const task=(phase,target,title,detail,action='',atSite=false)=>({...base,phase,target,title,detail,action,atSite});
 if(!seen.occupied){
  const lost=n.raid==='lost',action=lost?'夺回枢纽':'接管枢纽';
  if(ctx.atB&&n.hold<HOLD)return task('contest',B,'守住铜盖 · '+((HOLD-n.hold)*STEP).toFixed(1)+' 秒','归序巡员仍在争夺，留在圈内。','',true);
  return task(lost?'lost':'guard',B,ctx.atB?'[E] '+action:action,lost?'六窗熄灭，撤离队原地等待。':'点亮北楼六扇窗，接两人回广场。',ctx.atB?action:'',ctx.atB);
 }
 if(!n.order)return task('order',B,'[M] 派工程班接线','枢纽在手，北楼还没来电。','',true);
 if(n.repair)return task('repair',B,'工程班复联 · '+Math.ceil(n.repair*STEP)+' 秒','灯亮后，撤离队从原地继续走。','',ctx.atB);
 if(!seen.connected){
  const t=n.order.tick;
  return task('build',C,ctx.atC?'已到南廊 · 等待送电':'先去北楼南廊',t<MARCH?'工程班行进中 · 距作业点 '+Math.ceil((MARCH-t)*D.s/MARCH)+' 米':'工程班接线 · 还需 '+Math.ceil((TOTAL-t)*STEP)+' 秒','',ctx.atC);
 }
 if(n.escort===null)return task('ready',C,ctx.atC?'[E] 接应撤离队':'赶到北楼南廊',ctx.atC?'六窗已亮。接到两人立刻回防枢纽。':'六扇窗亮了。两人等在楼外。',ctx.atC?'接应':'',ctx.atC);
 if(n.raid==='advance'){
  // The card and the fold-out sheet share this one observed clock. A view
  // with sight on the junction alone cannot time an unseen patrol.
  const arrivalSeconds=units.some(u=>u.role==='inspector')?Math.ceil(n.rival*STEP):null;
  const detail=arrivalSeconds?'巡员还有 '+arrivalSeconds+' 秒抵达。失守会断电。':'守住枢纽，别让北楼断电。';
  return {...task('defend',B,ctx.atB?'守住铜盖':'抢先回防枢纽',detail,'',ctx.atB),arrivalSeconds};
 }
 if(n.receipt)return task('filed',null,'北楼全员归队','两人回到广场。回单已夹进巡察簿。');
 if(n.escort===WALK)return task('sign',A,ctx.atA?'[E] 清点归队':'到公告栏前清点','两人已抵达，等你签回单。',ctx.atA?'清点':'',ctx.atA);
 return task('escort',A,'护送回公告栏前场','两人正赶回广场 · 还剩 '+Math.ceil((WALK-n.escort)*C.s/WALK)+' 米','',ctx.atA);
}

// One manuscript, one dispatch. Each field action is provisional until the
// existing archive owner writes the complete same-slot world successfully.
export function northAction(world,ctx,kind,commit){
 const n=world.northWatch;
 if(!ctx.able||!ctx.live||world.mapId!==TILED_ID||!validNorth(n)||n.receipt)return false;
 const next={...n};let text;
 if(kind==='dispatch'){
  if(n.owner!=='campus'||n.order||n.stock<3)return false;
  next.order={id:ORDER,tick:0};next.stock-=3;text='工程班领单，沿石轴接线。你先去北楼南廊。';
 }else if(kind==='field'){
  if(ctx.atB&&n.owner==='bureau'&&n.hold===HOLD){
   const repair=n.raid==='lost';
   next.owner='campus';next.hold=0;next.raid=repair?'clear':'back';
   text=repair?'枢纽夺回，工程班正在复联。':'中央枢纽已接管。按 [M] 派工程班接线。';
  }else if(ctx.atC&&northPower(n)&&n.escort===null){
   next.escort=0;next.raid='advance';text='两人已出发。归序巡员折返，快回防枢纽！';
  }else if(ctx.atA&&northPower(n)&&n.escort===WALK){
   next.receipt={day:world.pz.dayNumber,minute:Math.floor(world.pz.clockMinutes)%1440};
   text='北楼全员归队。两人，齐。';
  }else return false;
 }else return false;
 next.last=observed(next);
 if(!validNorth(next))return false;
 world.northWatch=next;
 let saved=false;
 try{saved=commit();return saved?text:false;}
 finally{if(!saved)world.northWatch=n;}
}
function advance(n,ctx){
 if(n.owner==='bureau')n.hold=ctx.atB?Math.min(HOLD,n.hold+1):0;
 else if(n.raid==='advance'){
  if(--n.rival===0){
   n.raid=ctx.atB?'clear':'lost';
   if(!ctx.atB){n.owner='bureau';n.repair=REPAIR;}
  }
 }else n.rival=Math.min(COUNTER,n.rival+1);
 if(n.owner==='campus'){
  if(n.order&&n.order.tick<TOTAL)n.order.tick++;
  else if(n.repair)n.repair--;
 }
 if(n.escort!==null&&n.escort<WALK&&northPower(n))n.escort++;
}
export function makeNorthClock(){
 let carry=0,active=null;
 return (world,nav,ctx,dt)=>{
  const n=world.northWatch;
  if(!n||n.receipt||dt<=0)return;
  if(n!==active){carry=0;active=n;}
  carry+=Math.min(dt,.12);
  const last=n.last,previous=n.raid,home=n.escort===WALK;
  while(carry+1e-9>=STEP){advance(n,ctx);carry-=STEP;}
  if(!ctx.live)return;
  n.last=observed(n);
  if(last&&!last.connected&&n.last.connected){
   if(n.escort!==null)return '灯亮了，撤离队继续走。';
   return ctx.atC?'北楼六扇窗亮了。按 [E] 接应两人。':'北楼六扇窗亮了。去南廊接人。';
  }
  if(last?.connected&&!n.last.connected)return '枢纽失守！北楼断电，队伍停步。';
  if(previous==='advance'&&n.raid==='clear')return '守住了！陪撤离队走回广场。';
  if(!home&&n.escort===WALK)return '撤离队到了公告栏前场。';
 };
}
