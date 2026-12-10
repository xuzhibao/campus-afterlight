// One fiction-only restoration milestone. The public Tiled landmark keeps its
// existing identity; the cabinet route uses the next verified walking pad.
export const EAST_DISTRIBUTION=Object.freeze({
 id:'east-distribution',mapId:'ember-campus-r277',pointId:352,
 pinPx:Object.freeze([2032,944]),approachPx:Object.freeze([2032,916]),
 reach:3.2,name:'配电枢纽',host:'东区应急电站',
});
const RESTORED=Object.freeze({site:EAST_DISTRIBUTION.id,state:'restored'});
export function gridRestored(worldState){
 const data=worldState?.gridService;
 return worldState?.mapId===EAST_DISTRIBUTION.mapId&&data?.site===RESTORED.site&&data?.state===RESTORED.state;
}
export function distributionVisit(worldState,site,{outdoor=false,walkable=false}={}){
 if(!outdoor||worldState?.mapId!==EAST_DISTRIBUTION.mapId)return null;
 const player=worldState?.player,dist=Math.hypot(player?.x-site.x,player?.z-site.z);
 const near=dist<=EAST_DISTRIBUTION.reach&&walkable;
 const restored=gridRestored(worldState);
 return {dist,near,phase:restored?'restored':near?'near':'unpowered'};
}
export function restoreDistribution(worldState,site,context){
 const visit=distributionVisit(worldState,site,context);
 if(!visit?.near)return {changed:false,result:'out-of-reach'};
 if(visit.phase==='restored')return {changed:false,result:'already-restored'};
 return {changed:true,result:'restored',record:RESTORED};
}
