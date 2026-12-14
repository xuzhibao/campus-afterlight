import {FIXED_DT} from '../core/sim-engine.js';

// Receipts age on simulation time, so a pause also holds the dispatch slip.
export function convoyStatus(frame,factionId,zone,selected) {
  const team = frame.entities.units;
  const cart = Object.values(team).find(u=>u.factionId===factionId && u.transport);
  const note = {assist:false,text:'',detail:'',duty:''};
  if (!cart) return note;
  const service = cart.transport, {cargo,lastDelivery,lastEscort,lastShield} = service;
  if (cart.hp<=0) {
    if (cargo) {
      note.text = '押运中断 · 未入库';
      note.detail = '运输班组在返程途中撤离。封箱未到主站，另派班组守住节点。';
    }
    return note;
  }
  const picked = selected.length===1 && selected[0]===cart.id;
  const owned = zone.ownerFactionId===factionId;
  const recent = (report,duration)=>report && (frame.meta.tick-report.tick)*FIXED_DT<duration;
  const battery = '补盾电池 '+service.charge+'/'+service.capacity;
  const supply = box=>'建材'+box.scrap+' · 补给'+box.rations;
  const name = id=>team[id].name;
  note.assist = picked && owned;
  note.detail = battery+'。右键跟随友军补盾，选中己方节点点接应，恢复回运与伤员护送。';
  if (service.phase==='stranded') {
    note.text = '主站断联 · 货箱留车';
    note.detail = '货箱尚未入库，请恢复后方主站供电。';
    note.duty = '停运';
  } else if (cargo) {
    note.text = '在途 '+supply(cargo);
    note.detail = frame.map.zones[cargo.zoneId].name+'封箱。运回通电主站后入库，补给计入人口上限。';
    if (!service.auto) note.detail += ' 选中运输班组，对已控节点点接应恢复回运。';
    if (service.phase==='return') note.duty = '回运';
  } else if (service.phase==='pickup') {
    const source=frame.map.zones[service.sourceId];
    note.text = '取货 · '+source.name;
    note.duty = '取货';
  } else if (service.phase==='escort' || service.phase==='rendezvous') {
    note.duty = service.phase==='escort' ? '护送' : '接应';
    note.text = note.duty+' · '+name(service.patientId);
    note.detail = '班组会合后同行返回主站。改派任一班组会解除护送。';
  } else if (recent(lastEscort,4)) {
    note.text = name(lastEscort.unitId)+' · 已返站';
  } else if (recent(lastDelivery,4)) {
    note.text = '入库 建材+'+lastDelivery.scrap+' · 上限+'+lastDelivery.rations;
    note.detail = frame.map.zones[lastDelivery.zoneId].name+'封箱已卸交。补给上限已增加。';
  } else if (recent(lastShield,2)) {
    note.text = name(lastShield.unitId)+' · 补盾+'+Number(lastShield.amount.toFixed(2));
  } else if (owned && zone.supplyCache) {
    note.text = '封箱 '+supply(zone.supplyCache);
    note.detail = '选中运输班组，点接应提取封箱。';
  } else if (picked) {
    note.text = battery;
  }
  if (picked && cart.orders[0]?.order==='capture' &&
      frame.map.zones[cart.orders[0].targetId].ownerFactionId===factionId) note.duty = '接应';
  if (!picked) note.duty = '';
  return note;
}
