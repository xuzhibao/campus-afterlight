export const COMMUNITY_GROUPS = [
 {id:'medics',name:'医疗协助组',people:2,room:'clinic',npc:'医护终端 H-03',description:'接纳具备急救经验的幸存者，协助维持校园诊室。',service:'可开启自动制药：缺急救包时，以3废料和1口粮先制作一包，并保留最后一份口粮。'},
 {id:'logistics',name:'后勤互助组',people:3,room:'canteen',npc:'后勤员阿禾',description:'接纳熟悉物资分类与运输的幸存者，共用食堂储备。',service:'急救包采购价20→18，口粮12→11；食堂和自动补给使用同价。'},
 {id:'machinists',name:'工程协助组',people:2,room:'workshop',npc:'工程师周衡',description:'接纳能够修理工具的幸存者，恢复流动作业能力。',service:'解锁便携维修包配方：10废料+2元件，使用后各恢复已装备实例装备40耐久；可主动开启消耗背包维修包的自动维护。'},
];
export const RESCUE_ROUTES = [
 {id:'supplied',name:'补给护送',duration:600,cost:{credits:150,scrap:20,circuit:5,ration:8,medkit:3},description:'投入更多补给，10分钟后抵达。'},
 {id:'quiet',name:'隐蔽接引',duration:1800,cost:{credits:80,scrap:12,circuit:3,ration:4,medkit:1},description:'减少物资投入，30分钟后抵达。'},
];
export const createCommunity = () => ({settled:[],active:null,autoMedicine:false,autoMaintenance:false});
export function restoreCommunity(value,now){
 const state=createCommunity(),known=id=>COMMUNITY_GROUPS.some(g=>g.id===id);
 state.settled=[...new Set(Array.isArray(value?.settled)?value.settled.filter(known):[])];
 state.autoMedicine=value?.autoMedicine===true&&state.settled.includes('medics');
 state.autoMaintenance=value?.autoMaintenance===true&&state.settled.includes('machinists');
 const a=value?.active,route=RESCUE_ROUTES.find(r=>r.id===a?.route);
 if(a&&known(a.id)&&!state.settled.includes(a.id)&&route&&Number.isFinite(a.startedAt)&&Number.isFinite(a.endsAt)&&a.startedAt>=0&&Math.abs(a.endsAt-a.startedAt-route.duration*1000)<1) state.active={id:a.id,route:a.route,startedAt:a.startedAt,endsAt:a.endsAt};
 return state;
}
