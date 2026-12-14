import { tiledFootFree } from '../tiled-campus.js';
import { bodies, clear, damage, metres, targets, trace } from './combat.js';
import { refreshPowerGraph } from './power-graph.js';
import { canObserve } from './fog-of-war.js';

const fail=(code,message)=>({ok:false,code,message});
const outOfRange=()=>fail('RANGE','距离太远或路径受阻，请移至通视处。');

function dash(state,nav,hero,skill,aim) {
  const d=metres(hero,aim);
  if (!d) return fail('NO_DIRECTION','请先用准星指定突进方向。');
  const scale=Math.min(1,skill.range/d);
  const end={x:hero.x+(aim.x-hero.x)*scale,z:hero.z+(aim.z-hero.z)*scale};
  if(!tiledFootFree(nav,end.x,end.z) || !clear(nav,hero,end,skill.range+1e-8)) return outOfRange();
  trace(state,'dash',hero.factionId,hero,end);
  hero.x=end.x;hero.z=end.z;
}

function strike(state,nav,hero,skill,aim) {
  const enemy=targets(state,nav,hero.factionId,hero,skill.range)
    .sort((a,b)=>metres(a,aim)-metres(b,aim))[0];
  if(!enemy || metres(enemy,aim)>2.5) return fail('NO_TARGET','准星未锁定敌方，请瞄准视野内的目标。');
  trace(state,'strike',hero.factionId,hero,enemy);
  damage(state,nav,hero,enemy,{kind:'kinetic',damage:skill.damage,delivery:'direct'});
}

function guard(state,nav,hero,skill) {
  for(const u of Object.values(state.entities.units)) {
    if (u.factionId===hero.factionId && u.hp>0 && clear(nav,hero,u,skill.radius)) {
      u.shield=Math.min(u.maxShield,u.shield+skill.shield);
    }
  }
  trace(state,'guard',hero.factionId,hero,hero,skill.radius,12);
}

function overdrive(state,nav,hero,skill,aim) {
  if(!clear(nav,hero,aim,skill.range)) return outOfRange();
  const team=bodies(state).filter(b=>b.hp>0 && b.factionId===hero.factionId && !b.construction);
  const donors=team.filter(b=>b.powered && !['substation','beacon','turret'].includes(b.kind)
    && clear(nav,hero,b,skill.radius));
  if(!donors.length) return fail('NO_POWER','周围没有可调电源，请靠近通电的外围设施。');
  for(const b of donors) b.drainTicks=skill.durationTicks;
  refreshPowerGraph(state,nav);
  for(const b of team) {
    if(!['hero','vanguard','engineer','logistics','turret'].includes(b.kind) ||
       !clear(nav,aim,b,skill.radius)) continue;
    const initial=b.shield??0;
    b.shield=Math.min(b.maxShield??(initial+skill.shield),initial+skill.shield);
    b.temporaryShield=b.shield-initial;
    b.overdriveRate=skill.rate;
    b.overdriveTicks=skill.durationTicks;
  }
  trace(state,'overdrive',hero.factionId,hero,aim,skill.radius,16);
}

// Each hop must individually clear the R277 shell. Explore a powered relay
// at most once, so a loop cannot multiply pulse strength without limit.
function pulseRoute(state,nav,hero,skill,aim) {
  const relays=Object.values(state.entities.structures).filter(b=>b.hp>0 && b.kind==='relay' &&
    b.factionId===hero.factionId && b.powered);
  const queue=[[hero]],seen=new Set();
  for(const path of queue) {
    const tip=path.at(-1);
    if(path.length>1 && clear(nav,tip,aim,skill.range)) return path;
    if(path.length>skill.maxBounces) continue;
    for(const relay of relays) {
      if(seen.has(relay.id) || !clear(nav,tip,relay,skill.range)) continue;
      seen.add(relay.id);
      queue.push([...path,relay]);
    }
  }
  return clear(nav,hero,aim,skill.range)?[hero]:null;
}

function resonance(state,nav,hero,skill,aim,audio) {
  const path=pulseRoute(state,nav,hero,skill,aim);
  if(!path || !canObserve(state,nav,hero.factionId,aim)) return outOfRange();
  const modulation=skill.presetRates[audio?.band??'bass'];
  const amplitude=audio ? .75+.2*audio.rms+(audio.beat ? .05 : 0) : 1;
  const strength=skill.damage*skill.bounceRate**(path.length-1)*modulation.damage*amplitude/(modulation.echoTicks?2:1);
  const slowTicks=Math.round(skill.durationTicks*(modulation.slow??1));
  for(const [i,source] of path.entries()) {
    trace(state,'sonic_wave',hero.factionId,source,path[i+1]??aim,path[i+1]?0:skill.radius,12);
  }
  hitPulse(state,nav,hero,aim,skill.radius,strength,slowTicks);
  if (modulation.echoTicks) {
    hero.pendingPulse={remainingTicks:modulation.echoTicks,aim,strength,slowTicks};
  }
  if (modulation.shield) guard(state,nav,hero,{radius:skill.radius,shield:modulation.shield});
  hero.exposeTicks=skill.exposeTicks;
}

function hitPulse(state,nav,hero,aim,radius,strength,slowTicks) {
  for(const enemy of targets(state,nav,hero.factionId,aim,radius)) {
    damage(state,nav,hero,enemy,{kind:'sonic',delivery:'ring',damage:strength});
    if (enemy.hp>0 && Object.hasOwn(state.entities.units,enemy.id)) enemy.slowTicks=slowTicks;
  }
}

// The second high-band pulse spends half of the same shot budget. Losing
// the transmitter, a required relay or sight breaks the remaining burst.
export function tickBursts(state,nav) {
  for (const hero of Object.values(state.entities.units)) {
    const pulse=hero.pendingPulse;
    if (!pulse || --pulse.remainingTicks>0) continue;
    delete hero.pendingPulse;
    const {aim,strength,slowTicks}=pulse, skill=hero.skills.R;
    const path=pulseRoute(state,nav,hero,skill,aim);
    if(!path || !canObserve(state,nav,hero.factionId,aim)) continue;
    trace(state,'sonic_wave',hero.factionId,path.at(-1),aim,skill.radius,8);
    hitPulse(state,nav,hero,aim,skill.radius,strength,slowTicks);
  }
}

const casts={strike,guard,dash,overdrive,resonance};
export function castHero(state,nav,hero,{castSlot,aimPos,audioMod}) {
  const skill=hero.skills?.[castSlot];
  if (!skill || !Object.hasOwn(casts,skill.id) || (audioMod && skill.id!=='resonance')) {
    return fail('NO_SKILL','当前战技未接入，请改选可用战技。');
  }
  if (hero.cooldowns[castSlot]>0) return fail('COOLDOWN','战技尚在冷却，请等候回充。');
  if (hero.energy<skill.cost) return {...fail('NO_ENERGY','能量不足，请待电容回充。'),missing:{energy:skill.cost-hero.energy}};
  const rejection=casts[skill.id](state,nav,hero,skill,aimPos??hero.aimPos,audioMod);
  if (rejection) return rejection;
  hero.energy-=skill.cost;
  hero.cooldowns[castSlot]=skill.cooldownTicks;
  return {ok:true};
}
