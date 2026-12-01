/** Limited optional fictional melee drill. The logistic world remains peaceful by default. */
export const OPPONENT_ID='practice-zombie';
export const MAX_CREW_HP=36;
export const MAX_FOE_HP=42;
const SIGHT=26, MELEE=4.2, WINDUP=8, COOLDOWN=28;
const rank=(a,b)=>a<b?-1:(a>b?1:0);
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export const setupEncounter=(unitIds)=>({
  foe:{id:OPPONENT_ID,x:108,z:381,hp:MAX_FOE_HP},
  crew:Object.fromEntries(unitIds.map(id=>[id,MAX_CREW_HP])),
  pending:{},readyAt:{},
});
export function encounterSnapshot(units,state) {
  return [...units.map(u=>({id:u.id,faction:'crew',level:0,x:u.x,z:u.z,hp:state.crew[u.id]})),
    {...state.foe,faction:'foe',level:0}].sort((a,b)=>rank(a.id,b.id));
}
function legalSight(a,b,r,los){
  return a?.hp>0 && b?.hp>0 && a.faction!==b.faction && a.level===b.level &&
    dist(a,b)<=r && los(a,b);
}
export function closestOpponent(actor,snapshot,r,los){
  return snapshot.filter(b=>legalSight(actor,b,r,los)).sort((a,b)=>dist(actor,a)-dist(actor,b)||rank(a.id,b.id))[0]??null;
}
const actionKey=(id,t)=>JSON.stringify([id,t]);
/** Pure resolution. Every due action uses exactly the same post-movement HP and geometry. */
export function resolveDueMelee(snapshot, pending, tick, los) {
  const actors=new Map(snapshot.map(a=>[a.id,a]));
  const valid=[], damage=new Map();
  const due=pending.filter(a=>a.dueTick===tick && a.id===actionKey(a.actorId,a.dueTick)).sort((a,b)=>rank(a.id,b.id));
  const counts=new Map();
  for(const a of due)counts.set(a.id,(counts.get(a.id)||0)+1);
  for(const a of due){
    if(counts.get(a.id)!==1)continue;
    const u=actors.get(a.actorId),v=actors.get(a.targetId);
    if(!legalSight(u,v,MELEE,los))continue;
    const amount=u.faction==='crew'?16:7;
    damage.set(v.id,(damage.get(v.id)||0)+amount);
    valid.push({id:a.id,actorId:u.id,targetId:v.id,amount});
  }
  return {actions:valid, damage:[...damage.entries()].sort(([a],[b])=>rank(a,b)).map(([id,amount])=>({id,amount,hp:Math.max(0,actors.get(id).hp-amount)}))};
}
export function coordinateEncounter(state,map,units) {
  if(typeof map.lineOfSight!=='function')throw Error('Encounter requires navigation line of sight');
  const los=map.lineOfSight, foe=state.foe;
  const get=()=>encounterSnapshot(units,state);
  function queue(actor,target,tick) {
    if(!legalSight(actor,target,MELEE,los))return '不在近战范围或被障碍隔开';
    if(state.pending[actor.id])return '仍在准备上一击';
    if((state.readyAt[actor.id]??0)>tick)return '近战尚未冷却';
    const dueTick=tick+WINDUP;
    state.pending[actor.id]={id:actionKey(actor.id,dueTick),actorId:actor.id,targetId:target.id,dueTick};
    state.readyAt[actor.id]=dueTick+COOLDOWN;
    return null;
  }
  return {
    alive(id){return state.crew[id]>0;},
    strike(id,targetId,tick){
      const s=get(),src=s.find(u=>u.id===id),target=s.find(u=>u.id===targetId);
      if(!legalSight(src,target,SIGHT,los))return '未发现可攻击目标';
      return queue(src,target,tick);
    },
    interrupt(id){delete state.pending[id];},
    moveFoe(seconds) {
      if(foe.hp===0 || state.pending[foe.id])return;
      const all=get(), opponent=closestOpponent(all.find(a=>a.id===foe.id),all,SIGHT,los);
      if(!opponent)return;
      const d=dist(foe,opponent);
      if(d<=MELEE*.75)return;
      const speed=4.2,t=Math.min(speed*seconds,d-MELEE*.75)/d;
      const next={x:foe.x+(opponent.x-foe.x)*t,z:foe.z+(opponent.z-foe.z)*t};
      if(los(foe,next)){foe.x=next.x;foe.z=next.z;}
    },
    settle(tick) {
      const s=get(), a=Object.values(state.pending),result=resolveDueMelee(s,a,tick,los);
      for(const action of a)if(action.dueTick<=tick)delete state.pending[action.actorId];
      const fallen=[];
      for(const out of result.damage){
        if(out.id===foe.id)foe.hp=out.hp;
        else state.crew[out.id]=out.hp;
        if(!out.hp){fallen.push(out.id);delete state.pending[out.id];}
      }
      const post=get(), enemy=post.find(a=>a.id===foe.id);
      const victim=closestOpponent(enemy,post,MELEE,los);
      if(victim)queue(enemy,victim,tick);
      return {...result,fallen};
    },
    observe(){
      const s=get(),enemy=s.find(a=>a.id===foe.id);
      const found=s.some(a=>legalSight(a,enemy,SIGHT,los));
      return {foes:found?[{id:foe.id,x:foe.x,z:foe.z,hp:foe.hp}]:[],won:foe.hp===0};
    },
  };
}
export function validEncounter(s,ids,tick) {
  if(s===undefined||s===null)return true;
  const int=(n,max)=>Number.isSafeInteger(n) && n>=0 && n<=max;
  const rec=v=>!!v&&Object.getPrototypeOf(v)===Object.prototype;
  if(!rec(s)||!rec(s.foe)||s.foe.id!==OPPONENT_ID||!Number.isFinite(s.foe.x)||!Number.isFinite(s.foe.z)||!int(s.foe.hp,MAX_FOE_HP)||!rec(s.crew)||!rec(s.pending)||!rec(s.readyAt))return false;
  if(Object.keys(s.crew).length!==ids.length || !ids.every(id=>int(s.crew[id],MAX_CREW_HP)))return false;
  const allies=new Set(ids), actors=new Set([...ids,OPPONENT_ID]), hp=id=>id===OPPONENT_ID?s.foe.hp:s.crew[id];
  if(!Object.entries(s.readyAt).every(([id,n])=>actors.has(id)&&int(n,tick+WINDUP+COOLDOWN)))return false;
  return Object.entries(s.pending).every(([id,a])=>rec(a)&&actors.has(id)&&a.actorId===id&&actors.has(a.targetId)&&allies.has(id)!==allies.has(a.targetId)&&
    hp(id)>0&&a.dueTick>tick&&int(a.dueTick,tick+WINDUP)&&s.readyAt[id]===a.dueTick+COOLDOWN&&a.id===actionKey(id,a.dueTick));
}
