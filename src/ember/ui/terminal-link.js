// A manual, seat-bound radio. Both buttons wait for a real protocol reply;
// the authoritative journal, not acknowledgement of enqueue, records results.
export function terminalLink(client,seat) {
  async function channel(name) {
    const uri='ember://'+name+'/'+seat;
    const response=await client.request('resources/read',{uri});
    return JSON.parse(response.contents[0].text);
  }
  async function call(name,args) {
    const result=await client.request('tools/call',{name,arguments:args});
    return result.structuredContent;
  }
  async function inventory() {
    const [view,plans,log]=await Promise.all(['tactical-state','blueprints','event-log'].map(channel));
    const r=view.factions[seat].resources;
    const count=Object.keys(plans.standards).length+Object.keys(plans.customBlueprints).length;
    const text='物资盘点 · 第 '+view.meta.tick+' 步 · 电力 '+r.powerUsed+'/'+r.powerProduced+
      '　建材 '+r.scrap+'　余烬核 '+r.emberCore+' · 补给 '+r.rationsUsed+'/'+r.rationsCap+
      '　图纸 '+count+'　战报 '+log.entries.length;
    return call('send_team_chat',{text});
  }
  async function dispatch(zoneId) {
    const state=await channel('tactical-state');
    const patrol=Object.values(state.entities.units).find(u=>u.factionId===seat && u.kind==='vanguard' && u.hp>0);
    if(!patrol) return {ok:false,message:'护卫已离场，无法派遣。'};
    return call('dispatch_squad',{unitIds:[patrol.id],order:'capture',targetId:zoneId});
  }
  return {ready:client.ready,inventory,dispatch};
}
