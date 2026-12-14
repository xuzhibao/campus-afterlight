import { refreshPowerGraph } from './power-graph.js';

function controller(state, event) {
  const zone = state.map.zones[event.zoneId];
  if (state.campaign.act !== event.act || zone?.node?.id !== event.nodeId ||
      zone.captureProgress !== 1 || Object.hasOwn(state.campaign.choicesMade,event.id)) return null;
  return zone.ownerFactionId;
}

const signed = value => value < 0 ? '−' + Math.abs(value) : '+' + value;

// Announce exactly what can settle now. A destroyed home feeder cannot lend
// power; the choice never draws from a capturable, transferable district.
function consequence(state, factionId, effects) {
  const home = state.map.powerGraph.nodes.find(n => n.factionId === factionId && n.home && n.connected);
  const production = home ? Math.max(-home.production, effects.production) : 0;
  const {scrap=0, emberCore=0, affinity, affinityDelta} = effects;
  const tags = [];
  if (scrap) tags.push('建材 ' + signed(scrap));
  if (emberCore) tags.push('余烬核 ' + signed(emberCore));
  tags.push(home ? '主站供电 ' + signed(production) : '主站离线，供电不变');
  tags.push(state.factions[affinity].name + '倾向 ' + signed(affinityDelta));
  return {home, production, scrap, emberCore, affinity, affinityDelta, tags};
}

// Called after territory resolution. Revocation and recapture follow the same
// eligibility test as the resolver; there is no separate UI action flag.
export function updateEvents(state, events = []) {
  const active = [];
  for (const event of events) {
    const factionId = controller(state,event);
    if (!factionId) continue;
    const choices = event.choices.map(choice => ({
      ...choice, tags: consequence(state,factionId,choice.effects).tags
    }));
    active.push({...event,factionId,choices});
  }
  state.campaign.activeEvents = active;
}

export function resolveEvent(state, nav, {factionId,payload:{eventId,choiceId}}) {
  const {activeEvents, choicesMade} = state.campaign;
  if (state.campaign.choiceOwners[eventId]===factionId) {
    return {ok:false,code:'EVENT_RESOLVED',message:'广播记录已封存，请转往下一个节点。'};
  }
  const event = activeEvents.find(entry => entry.id === eventId && entry.factionId === factionId);
  if (!event || controller(state,event) !== factionId) {
    return {ok:false,code:'EVENT_INACTIVE',message:'广播线路未接通，请先控制广播接入节点。'};
  }
  const choice = event.choices.find(option => option.id === choiceId);
  if (!choice) return {ok:false,code:'INVALID_CHOICE',message:'没有这条播音指令，请从电台简报中选择。'};

  const outcome = consequence(state,factionId,choice.effects);
  const faction = state.factions[factionId];
  faction.resources.scrap += outcome.scrap;
  faction.resources.emberCore += outcome.emberCore;
  faction.affinity ??= {};
  faction.affinity[outcome.affinity] = (faction.affinity[outcome.affinity] ?? 0) + outcome.affinityDelta;
  if (outcome.production) {
    outcome.home.production += outcome.production;
    refreshPowerGraph(state,nav);
  }
  choicesMade[eventId] = choiceId;
  state.campaign.choiceOwners[eventId] = factionId;
  state.campaign.activeEvents = activeEvents.filter(item => item.id !== eventId);
  return {ok:true,eventId,choiceId,tags:outcome.tags};
}
