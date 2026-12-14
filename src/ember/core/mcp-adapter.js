import {BLUEPRINTS,blueprintStats} from './blueprint-system.js';
import {MAX_TEAM_TEXT} from './team-log.js';
import {immutable} from './world-state.js';

const object=(properties,required)=>({type:'object',properties,required,additionalProperties:false});
const id={type:'string',minLength:1}, number={type:'number'}, integer={type:'integer'};
const point=object({x:number,z:number},['x','z']);
const choice=(...values)=>({type:'string',enum:values});
const requestSeq={type:'integer',minimum:1};
const tools=immutable([
  {name:'dispatch_squad',description:'向己方班组下达行军、占领、跟随、抢修或撤离命令。位置为战场米制坐标。',
    inputSchema:object({unitIds:{type:'array',items:id,minItems:1,uniqueItems:true},
      order:choice('move','attack_move','capture','repair','follow','retreat'),targetId:id,targetPos:point,
      queue:{type:'boolean'},requestSeq},['unitIds','order'])},
  {name:'build_blueprint',description:'在勘查过的接电工位开工。指定蓝图、战场米制坐标和朝向。',
    inputSchema:object({blueprintId:id,pos:point,rotation:number,engineerId:id,requestSeq},['blueprintId','pos','rotation'])},
  {name:'modify_blueprint_slot',description:'指定工事现场改装，或以新呼号保存蓝图。',
    inputSchema:object({blueprintId:id,slot:choice('trigger','effect','delivery'),moduleId:id,
      targetStructureId:id,saveAs:id},['blueprintId','slot','moduleId'])},
  {name:'allocate_beacon',description:'按十点一档分配本方灯塔算力。',
    inputSchema:object({lifeSupport:integer,overdrive:integer,beacon:integer},['lifeSupport','overdrive','beacon'])},
  {name:'set_hero_stance',description:'让英雄原地驻守，或将行军指令交还宏观指挥。',
    inputSchema:object({stance:choice('hold','macro')},['stance'])},
  {name:'send_team_chat',description:'向本方指挥员发送战况或资源回执。',
    inputSchema:object({text:{...id,maxLength:MAX_TEAM_TEXT},targetAgentId:choice('player'),requestSeq,alert:{type:'boolean'}},['text'])}
]);

// The only input is the same immutable, fog-clipped faction snapshot as the
// player's HUD. Never expose the full world, command buffer or a live engine.
function tactical(frame,factionId,survey) {
  const {tick,paused,mapId,mode,matchId}=frame.meta;
  const {heroEntityId,controlMode,resources,powerRate,fogGrid,diplomacy,traits}=frame.factions[factionId];
  const {zones,barriers,powerGraph}=frame.map;
  const {units,structures}=frame.entities;
  const {act,activeEvents,choicesMade}=frame.campaign;
  return {factionId,matchId,meta:{tick,paused,mapId,mode,matchId},beacon:frame.beacon,
    factions:{[factionId]:{heroEntityId,controlMode,resources,powerRate,fogGrid,diplomacy,traits}},
    map:{zones,barriers,powerGraph,survey},entities:{units,structures},campaign:{act,activeEvents,choicesMade}};
}

function rated(catalogue) {
  return Object.fromEntries(Object.entries(catalogue).map(([key,spec])=>[key,{...spec,stats:blueprintStats(spec)}]));
}
function plans(frame,factionId) {
  const {techUnlocked,customBlueprints}=frame.factions[factionId];
  const {standards,chassis,triggers,effects,deliveries,buildTicks,retrofitTicks}=BLUEPRINTS;
  return {factionId,matchId:frame.meta.matchId,tick:frame.meta.tick,techUnlocked,buildTicks,retrofitTicks,
    modules:{chassis,triggers,effects,deliveries},standards:rated(standards),customBlueprints:rated(customBlueprints)};
}
const log=(frame,factionId)=>({factionId,matchId:frame.meta.matchId,tick:frame.meta.tick,entries:frame.factions[factionId].eventLog});
const channels=[
  ['tactical-state','本队战场态势',tactical],['blueprints','工坊图册与额定用量',plans],['event-log','本队最近四十条战报',log]
];

const bad=()=>({ok:false,code:'BAD_COMMAND',message:'指令格式不符，请核对本队战术手册。'});
const record=v=>v!==null && typeof v==='object' && !Array.isArray(v) &&
  (Object.getPrototypeOf(v)===Object.prototype || Object.getPrototypeOf(v)===null);

// Validate the tool envelope, not the game's rules. Resource gaps, crews,
// sight, movement, range and cooldowns are settled once by CommandQueue.
function accepts({properties,required},input) {
  return record(input) && required.every(k=>Object.hasOwn(input,k)) &&
    Object.keys(input).every(k=>Object.hasOwn(properties,k) &&
      (properties[k].type!=='object'||accepts(properties[k],input[k])));
}

export function createMcpAdapter(engine,factionId,lease) {
  const current=()=>lease===undefined ? {ok:true,frame:engine.snapshot(factionId)} : engine.seatSnapshot(lease);
  const seat=current();
  if(!seat.ok || typeof factionId!=='string' || !factionId || !Object.hasOwn(seat.frame.factions,factionId) ||
     (seat.frame.meta.humanSeats ? !lease : seat.frame.meta.hostFactionId!==factionId)) {
    throw new RangeError('此频道未授权，请接入本方席位。');
  }
  const survey=engine.survey();
  const resources=immutable(channels.map(([name,description])=>({
    uri:'ember://'+name+'/'+factionId,name,description,mimeType:'application/json'
  })));
  function readResource(uri) {
    const scope=current();
    if(!scope.ok) return scope;
    const index=resources.findIndex(r=>r.uri===uri);
    if(index<0) return {ok:false,code:'NOT_FOUND',message:'频道未收录，请从本方目录选择。'};
    const {frame}=scope;
    return immutable({ok:true,data:channels[index][2](frame,factionId,survey)});
  }
  function callTool(name,input) {
    const scope=current();
    if(!scope.ok) return scope;
    const tool=tools.find(item=>item.name===name);
    if(!tool) return {ok:false,code:'NO_TOOL',message:'未登记该行动，请从本方指令表选择。'};
    if(!accepts(tool.inputSchema,input)) return bad();
    const {frame}=scope;
    const actor=Object.values(frame.entities.units).find(u=>u.factionId===factionId && u.hp>0);
    const issue=(type,payload,actorId=actor?.id)=>lease===undefined
      ? engine.submit(factionId,type,payload,actorId)
      : engine.submitSeat(lease,type,payload,actorId);
    switch(name) {
      case 'dispatch_squad': return issue('UNIT_ORDER',input);
      case 'build_blueprint': return issue('BUILD_BLUEPRINT',input);
      case 'modify_blueprint_slot': return issue('MODIFY_BLUEPRINT_SLOT',input);
      case 'allocate_beacon': return issue('ALLOCATE_BEACON',input);
      case 'set_hero_stance':
        if(!['hold','macro'].includes(input.stance)) return bad();
        return issue('HERO_CONTROL',input.stance==='hold'?{moveVec:{x:0,z:0}}:{},frame.factions[factionId].heroEntityId);
      case 'send_team_chat':
        if(Object.hasOwn(input,'targetAgentId') && input.targetAgentId!=='player') return bad();
        return issue('SEND_TEAM_CHAT',{...input,targetAgentId:'player'});
    }
  }
  return Object.freeze({factionId,resources,tools,readResource,callTool});
}
