import {FIXED_DT} from '../core/sim-engine.js';
import {demolitionRefund,engineerAssignment} from '../core/blueprint-system.js';

const amount = value=>Number(value.toFixed(2));
export function buildQuote(spec,stats,quote,plan) {
  if (!quote.ok) return quote.message;
  const {scrap,emberCore} = quote.cost;
  const outlook = plan ? ' · 完工 '+plan.powerUsed+'/'+plan.powerProduced+
    (plan.powerRate<1 ? ' · 后续欠电' : '') : '';
  return spec.name+' · 建材 '+scrap+(emberCore ? ' · 核 '+emberCore : '')+
    ' · 完工负载 '+stats.power+' · '+amount(quote.remainingTicks*FIXED_DT)+'s'+outlook+' · 左键开工';
}

// A site and its assigned engineer share the same work slip. Never turn
// another seat's quarter-stage observation into a live timer or a refund.
export function siteStatus(frame,id,selection) {
  if (selection.length!==1) return null;
  const [key]=selection, {units,structures}=frame.entities;
  const site = structures[key] ?? (units[key]?.kind==='engineer' && engineerAssignment(frame,key));
  if (!site?.construction || site.factionId!==id) return null;
  const {totalTicks,progress,rate,remainingTicks,stalled} = site.construction;
  const status = stalled==='NO_LINK' ? '断链' : stalled==='NO_ENGINEER' ? '缺工' :
    frame.factions[id].powerRate<1 ? '欠电' : rate>1 ? '工业' : '额定';
  const refund = demolitionRefund(site);
  const reason = stalled==='NO_LINK' ? '供电中断，复电后自动续工。' :
    stalled==='NO_ENGINEER' ? '工程班组已离岗，请撤工回收。' :
    '调离班组将撤工。按住 Shift 追加完工后的指令。';
  return {
    site, refund, duty:stalled ? '停工' : '在建',
    progress:amount(progress*totalTicks)+'/'+totalTicks,
    rate:status+'×'+amount(rate),
    eta:remainingTicks===null ? '' : '余'+(Math.ceil(remainingTicks*(FIXED_DT*10))/10).toFixed(1)+'s',
    help:site.blueprint.name+' · 施工量 / 总工量。'+reason,
    cancel:'撤工返还建材 '+refund+'。已用余烬核不回收。'
  };
}

// Pending clicks are input state only. Until the queue returns a receipt
// the blueprint, supply ledger, scaffold and selection are left untouched.
export function workOrders(request,radio) {
  const removing = new Set();
  let placing = false;
  function place(blueprintId,pos,accepted) {
    if (placing) return;
    placing=true;
    request('BUILD_BLUEPRINT',{blueprintId,pos,rotation:0},result=>{
      placing=false;
      if (!result.ok) return;
      accepted(result.structureId);
      const {scrap,emberCore} = result.spent;
      radio('开工 · 建材 −'+scrap+(emberCore ? ' · 余烬核 −'+emberCore : '')+'。完工后接电。');
    });
  }
  function remove(site) {
    const structureId=site.id;
    if (removing.has(structureId)) return;
    removing.add(structureId);
    request('DEMOLISH_STRUCTURE',{structureId},result=>{
      removing.delete(structureId);
      if (result.ok) radio((site.construction ? '工地已撤' : '工事已拆除')+' · 回收建材 +'+result.refund+'。');
    });
  }
  return {place,remove,pending:id=>removing.has(id)};
}
