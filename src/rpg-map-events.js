import {MAP_STORY_EVENTS} from './rpg-story-content.js';
export const MAP_EVENT_COOLDOWN=24*60*60*1000;
export function mapEventEffects(option){
 return {noise:option.noise||0,contamination:option.contamination||0,unlockTargetIds:option.openRoute?['reactor-story-seal']:[]};
}
export function mapEventReward(option,first){
 const {credits=0,...items}=option.reward||{};return {credits,items,reputation:first?2:0};
}
export function nearbyMapEvent(events,position,range=4.5){
 return events.filter(e=>!e.resolved&&Math.hypot(e.x-position.x,e.z-position.z)<=range).sort((a,b)=>Math.hypot(a.x-position.x,a.z-position.z)-Math.hypot(b.x-position.x,b.z-position.z))[0]||null;
}
export function mapEventsFor(zone){return MAP_STORY_EVENTS.filter(e=>e.zone===zone);}
