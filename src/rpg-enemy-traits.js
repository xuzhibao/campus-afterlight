// Shared combat rules. Rendering and offline accounting do not own these values.
export const ENEMY_TRAITS={
 armored:{name:'重甲',counter:'常规物理攻击减伤40%。能量武器可绕过；防护穿透降低减伤。陷阱使护甲失效6秒，技能出手后有4秒破绽。',color:0x9da3a0},
 volatile:{name:'爆裂',counter:'死亡后预警1.3秒，爆炸波及3.6米内角色、敌人和路障。离开警戒圈，或利用爆炸开路。',color:0xb56a62},
 insulated:{name:'绝缘',counter:'能量伤害降低50%。物理武器可绕过；防护穿透降低减伤。陷阱短路6秒，技能出手后有4秒破绽。',color:0x84988b},
};
const bound=(v,max)=>Number.isFinite(v)?Math.max(0,Math.min(max,v)):0;
export function traitForEncounter(depth,ordinal,boss=false,zone='outskirts'){
 if(depth<3)return null;
 if(boss)return zone==='reactor'?'insulated':'armored';
 return ['armored','volatile','insulated'][Math.abs(Math.floor(ordinal||0))%3];
}
export function applyEnemyTrait(enemy,depth,ordinal,boss=false,zone='outskirts'){
 enemy.controlResistance=boss?.6:.35;
 const id=traitForEncounter(depth,ordinal,boss,zone);if(!id)return enemy;
 enemy.trait=id;enemy.name+=' · '+ENEMY_TRAITS[id].name;enemy.exposedUntil=0;
 if(id==='armored')enemy.armor=.4;
 if(id==='insulated')enemy.energyResistance=.5;
 return enemy;
}
export function attackDamageType(kind,stats){
 return kind==='turret'?'energy':['trap','blast'].includes(kind)?'physical':stats.damageType==='energy'?'energy':'physical';
}
export function armorReduction(enemy,kind,stats,time){
 if(!['melee','ranged','turret'].includes(kind)||attackDamageType(kind,stats)!=='physical'||time<(enemy.exposedUntil||0))return 0;
 return Math.max(0,bound(enemy.armor,.7)-bound(stats.armorPenetration,.6));
}
export function hitProfile(enemy,kind,stats,time){
 const type=attackDamageType(kind,stats),armor=armorReduction(enemy,kind,stats,time);
 const resistance=type==='energy'&&time>=(enemy.exposedUntil||0)?Math.max(0,bound(enemy.energyResistance,.8)-bound(stats.armorPenetration,.6)):0;
 return {type,armor,resistance,multiplier:(1-armor)*(1-resistance)};
}
export const controlDuration=(enemy,seconds)=>Math.max(0,seconds)*(1-bound(enemy.controlResistance,.8));
export function describeEnemy(enemy,time){
 const exposed=(enemy.exposedUntil||0)>time,trait=Object.hasOwn(ENEMY_TRAITS,enemy.trait)?ENEMY_TRAITS[enemy.trait]:null;
 return {name:enemy.name||({brute:'重型异常体',runner:'迅捷感染体',zombie:'游荡感染体'}[enemy.type]||'敌对目标'),hp:Math.max(0,enemy.hp),maxHp:enemy.maxHp,trait:trait?.name||'普通',counter:trait?.counter||'保持距离，利用掩体阻隔追击。',armor:exposed?0:bound(enemy.armor,.7),energyResistance:exposed?0:bound(enemy.energyResistance,.8),controlResistance:bound(enemy.controlResistance,.8),exposedSeconds:Math.max(0,(enemy.exposedUntil||0)-time)};
}
