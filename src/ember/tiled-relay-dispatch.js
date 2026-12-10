// R277 adaptation of the project's a83dd0b campus-rts: fixed 50 ms simulation,
// one order identity and a friendly-unit observation. Travel is authored here;
// no old site coordinates, inventory ledgers, scene or save keys are imported.
import {TILED_ID,worldFromPixel,tiledLineClear,tiledNavClass} from './tiled-campus.js';
import {WEST_RELAY_NOTE} from './tiled-field-note.js';

const ID='west-duty:351:255:01',STEP=.05,SPEED=1.85,INSPECT=64;
const stages=Object.freeze({waiting:'余白待命',outbound:'余白 · 前往中继',inspect:'余白 · 核对中继牌',homebound:'余白 · 回送记录',filed:'西侧中继 · 回执已归档'});
export function makeRelayRoute(world,findPath){
 const start=world?.point?.(351),mark=world?.manifest.authoredObjects.find(o=>o.id===WEST_RELAY_NOTE.objectId&&o.layerId===4&&o.asset?.gid===WEST_RELAY_NOTE.gid&&o.visible);
 if(!start||!mark||world.nav.mapId!==TILED_ID)return null;
 // The workbench side of the authored command tile leaves the hero's spawn clear.
 const a=[start.x+1.2,start.z-.8],b=worldFromPixel(...WEST_RELAY_NOTE.approachPx),raw=findPath(...a,...b);
 if(!raw?.length||tiledNavClass(world.nav,...a)!==0||tiledNavClass(world.nav,...b)!==0)return null;
 const nodes=[a],lengths=[0];let length=0;
 for(const p of raw){
  const prev=nodes.at(-1),d=Math.hypot(p[0]-prev[0],p[1]-prev[1]);
  if(d<1e-6)continue;
  if(!tiledLineClear(world.nav,prev,p))return null;
  length+=d;nodes.push([...p]);lengths.push(length);
 }
 if(length<=0||Math.hypot(nodes.at(-1)[0]-b[0],nodes.at(-1)[1]-b[1])>1e-5)return null;
 const move=Math.ceil(length/(SPEED*STEP));
 return {nodes,lengths,length,move,total:move*2+INSPECT};
}
export function dispatchRelay(state,route){
 if(!route||state.mapId!==TILED_ID||state.relayDispatch)return false;
 state.relayDispatch={id:ID,tick:0};
 return true;
}
export function relayObservation(record,route){
 if(!route)return null;
 const count=record?.id===ID?record.tick:null;
 if(record&&(!Number.isInteger(count)||count<0||count>route.total))return null;
 const stage=count===null?'waiting':count<route.move?'outbound':count<route.move+INSPECT?'inspect':count<route.total?'homebound':'filed';
 const s=stage==='outbound'?Math.min(route.length,count*SPEED*STEP):stage==='inspect'?route.length:stage==='homebound'?Math.max(0,route.length-(count-route.move-INSPECT)*SPEED*STEP):0;
 let i=1;while(i<route.nodes.length-1&&route.lengths[i]<s)i++;
 const [ax,az]=route.nodes[i-1],[bx,bz]=route.nodes[i];
 const f=(s-route.lengths[i-1])/(route.lengths[i]-route.lengths[i-1]);
 const reversed=stage==='homebound'||stage==='filed';
 return {stage,label:stages[stage],x:ax+(bx-ax)*f,z:az+(bz-az)*f,yaw:Math.atan2(bx-ax,bz-az)+(reversed?Math.PI:0),moving:stage==='outbound'||stage==='homebound',travelled:stage==='homebound'||stage==='filed'?route.length*2-s:s,sequence:record?1:0};
}
export function makeRelayClock(){
 let carry=0;
 return (state,route,dt)=>{
  const job=state.relayDispatch;
  if(state.mapId!==TILED_ID||job?.id!==ID||!Number.isInteger(job.tick)||job.tick<0||job.tick>=route?.total||!route||dt<=0){carry=0;return false;}
  carry+=Math.min(dt,.25);const n=Math.floor((carry+1e-9)/STEP);
  if(!n)return false;
  carry=Math.max(0,carry-n*STEP);
  job.tick=Math.min(route.total,job.tick+n);return true;
 };
}
// The latest receipt is world-owned. A stale tab can still save its hero
// without rewinding a teammate's work or dispatching the single slip twice.
export function reconcileRelaySave(next,current,route,{newOrder=false,reset=false}={}){
 const disk=current?.relayDispatch;
 if(reset||!disk||!route||current.mapId!==TILED_ID||next.mapId!==TILED_ID||!relayObservation(disk,route))return true;
 if(newOrder||!next.relayDispatch||next.relayDispatch.id!==ID||disk.tick>next.relayDispatch.tick){
  next.relayDispatch={...disk};
  const texts=new Set(next.logs.map(row=>row.text));
  for(const row of current.logs??[])if(row.text?.startsWith('西巡 01：')&&!texts.has(row.text)){
   next.logs.unshift({...row});texts.add(row.text);
  }
 }
 return !newOrder;
}
