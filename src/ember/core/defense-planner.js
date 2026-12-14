import {interpretDefense} from './defense-language.js';
import {previewDefense} from './defense-preview.js';
import {navigationFor} from './obstacles.js';
import {LINK_RANGE} from './power-graph.js';
import {teamRequest,guardAssignment,cancelledOrder} from './team-orders.js';
import {tiledLineClear} from '../tiled-campus.js';

const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const feet=({x,z})=>({x,z});
const visibleLine=(nav,a,b)=>tiledLineClear(nav,[a.x,a.z],[b.x,b.z]);
const decline=(code,text)=>({ok:false,code,text});
const ready=(name,args,text)=>({ok:true,code:'READY',tool:{name,arguments:args},text});

// Rotate no map assets and assume no coordinates. Survey a two-tile apron
// around the requested point, keeping the capture disc and crew feet clear.
// An observed threat may steer the pick; no contact is inferred from shroud.
function candidates(frame,site,stats) {
  const {survey,barriers}=frame.map;
  const nav=navigationFor(survey,barriers),stride=survey.cell/4;
  const side=frame.factions[frame.factionId];
  const active=Object.values(frame.entities.units).filter(u=>u.hp>0);
  const threat=active.filter(u=>side.diplomacy[u.factionId]==='hostile' && distance(site,u)<=stats.range)
    .sort((a,b)=>distance(a,site)-distance(b,site))[0];
  const apron=(site.captureRadius??survey.cell/2)+stats.footprint/2;
  const points=[];
  for(let i=-8;i<=8;i++) for(let j=-8;j<=8;j++){
    const pos={x:site.x+i*stride,z:site.z+j*stride};
    const radius=distance(site,pos);
    if(radius<apron || radius>2*survey.cell || !visibleLine(nav,site,pos)) continue;
    if(active.some(u=>distance(pos,u)<stats.footprint/2+.5)) continue;
    if(stats.kind==='turret' && radius>stats.range) continue;
    const faces=threat && distance(pos,threat)<=stats.range && visibleLine(nav,pos,threat);
    points.push({pos,radius,priority:faces?0:1,travel:threat?distance(pos,threat):0});
  }
  return points.sort((a,b)=>a.priority-b.priority || a.radius-b.radius || a.travel-b.travel);
}

export function proposeFieldBuild(frame,plans,site,name,spec) {
  let denial;
  const priority=['BLOCKED','NO_SIGHT','OCCUPIED','NO_LINK','NO_ENGINEER'];
  for(const {pos} of candidates(frame,site,spec.stats)){
    const quote=previewDefense(frame,plans,spec.id,pos);
    if(quote.ok) {
      const {cost,forecast,engineerId}=quote;
      const text=name+' · '+spec.name+'需建材 '+cost.scrap+'，并网后负载 '+forecast.powerUsed+'/'+forecast.powerProduced+'。';
      return {...ready('build_blueprint',{blueprintId:spec.id,pos,engineerId,rotation:0},text),forecast};
    }
    if(quote.missing){
      const {missing,forecast,code}=quote;
      const text=code==='NO_POWER' ? '电力负载不足（缺 '+missing.power+' 点），请占领配电枢纽或调高工业超载。' : quote.message;
      return {...decline(code,text),missing,forecast};
    }
    if(!denial || priority.indexOf(quote.code)>priority.indexOf(denial.code)) denial=quote;
  }
  if(denial?.code==='NO_LINK') {
    const feeders=frame.map.powerGraph.nodes.filter(n=>n.connected && n.factionId===frame.factionId);
    // Distinguish an entirely out-of-range apron from a wall blocking the wire.
    if(feeders.length && feeders.every(n=>distance(site,n)>LINK_RANGE+2*frame.map.survey.cell))
      return decline('NO_LINK',name+' · 超出输电半径（'+LINK_RANGE+'m），请从最近的通电节点逐段布设中继桩。');
  }
  return denial ? decline(denial.code,name+' · '+denial.message) :
    decline('BLOCKED',name+'没有空余工位，请先清理场地或另选地点。');
}

function dispatch(frame,site,name) {
  const id=frame.factionId;
  const action=site.captureTicks && site.ownerFactionId!==id ?
    {order:'capture',targetId:site.id} : {order:'move',targetPos:feet(site)};
  let denied;
  for(const unit of Object.values(frame.entities.units)){
    if(unit.kind!=='vanguard' || unit.factionId!==id) continue;
    const args={unitIds:[unit.id],...action};
    denied=guardAssignment(frame,id,args);
    if(!denied) return ready('dispatch_squad',args,'护卫小队前往'+name+'，无需建材。');
  }
  return denied ? decline(denied.code,denied.message) : decline('NO_SQUAD','暂无在场护卫，请等候归队。');
}

// Only the three resources of the same match and seat are inputs. The
// conductor alone can submit a tool, bound to the settled player's sequence.
export function planDefense({factionId,seq,tactical,blueprints,log}) {
  const match=tactical.matchId,frame=tactical.meta;
  if(!match || frame.matchId!==match || ![tactical,blueprints,log].every(r=>r.factionId===factionId && r.matchId===match) ||
     !Object.hasOwn(tactical.factions,factionId) || Object.keys(tactical.factions).length!==1)
    return {seq,...decline('WRONG_SEAT','频道不符，请接入本方作战席位。')};
  if(frame.paused) return {seq,...decline('PAUSED','会话暂停，请恢复后发报。')};
  const entry=log.entries.find(e=>e.seq===seq && teamRequest(e));
  if(!entry || entry.tick>frame.tick || entry.tick>log.tick)
    return {seq,...decline('NO_REQUEST','未收到有效布防命令。')};
  if(entry.superseded) return {seq,...decline('CANCELLED',cancelledOrder().message)};
  if(entry.dispatch || entry.reply) return {seq,...decline('ALREADY_HANDLED','该电报已有回执。')};
  const intent=interpretDefense(entry.text,tactical.map,blueprints.standards);
  if(!intent.ok) return {seq,...intent};
  const site=intent.zone ?? tactical.map.powerGraph.nodes.find(n=>n.home && n.root && n.connected && n.factionId===factionId);
  if(!site) return {seq,...decline('NO_HOME','本方主站已离线，请另选地图上的争夺点。')};
  const name=intent.zone?.name??'主站';
  const result=intent.guard?dispatch(tactical,site,name):proposeFieldBuild(tactical,blueprints,site,name,intent.spec);
  return {seq,zoneId:intent.zone?.id??null,targetId:site.id,...result};
}
