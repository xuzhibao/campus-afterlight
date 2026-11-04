import LAYOUT from './campus-layout.json';
const entrance=id=>{const p=LAYOUT.buildings.find(b=>b.id===id).entrance;return{x:p[0],z:p[2]};};
const entry=(id,npc,service,defaultTab,position)=>({id,npc,service,name:npc+' · '+service,defaultTab,...position});
// Service identifiers remain compatible with MudGame; positions belong to the new campus.
// `npc` only labels the point; live status, dialogue and talk targets still come from
// MudGame.getNpcStatus(). Keep SERVICE_POINTS mutable: boot rewrites stadium x/z from
// the packaged pitch projection after the model and navigation grid are ready.
export const SERVICE_POINTS={
 shelter:entry('shelter','林澈','避难所事务','goals',{x:63,z:377}),
 clinic:entry('clinic','H-03','医疗服务','activities',{x:63,z:388}),
 library:entry('library','陆遥','学习服务','activities',entrance('dorm-02')),
 canteen:entry('canteen','阿禾','后勤交易','trade',entrance('dining-01')),
 workshop:entry('workshop','周衡','工坊服务','workshop',{x:-105,z:465}),
 stadium:entry('stadium','许青','巡逻协调','goals',entrance('dorm-09')),
};
// Resolve a service without inventing a fallback point. Unknown ids stay unavailable.
export function servicePoint(room){return typeof room==='string'&&Object.prototype.hasOwnProperty.call(SERVICE_POINTS,room)?SERVICE_POINTS[room]:null;}
export function serviceName(room,fallback=''){return servicePoint(room)?.name||fallback;}
export function serviceTab(room){return servicePoint(room)?.defaultTab||null;}
// NPC data is read from the live MudGame interface; never synthesize a contact.
export function serviceNpc(room,game){
 const point=servicePoint(room),status=point&&game?.getNpcStatus?.(point.id);
 return status&&status.roomId===point.id&&status.name?status:null;
}
export const DEPOT_POSITION={x:-97,z:465};
// Native storage identifiers and coordinates remain unchanged in the character ledger.
export const STORAGE_POINTS={
 'campus-locker':{x:57,z:377},
 'campus-workshop':{x:-102,z:469},
 'campus-depot':DEPOT_POSITION,
};
