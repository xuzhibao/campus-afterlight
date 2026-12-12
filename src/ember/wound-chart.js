import {BODY_PARTS, WOUND_TYPES, renderAnatomicalSilhouetteSVG} from './pz-survival.js';

// The watch log records open wounds, not deficits in the separate RPG health pool.
// Preserve the same first bleeding site as the C shortcut on the chest rig.
export function triage(parts) {
 const rows = BODY_PARTS.map(({id, short, name}) => {
  const pt = parts[id] ?? {wound:'none',hp:100};
  const wounded = pt.wound !== 'none';
  const bleeding = wounded && !pt.bandaged;
  const change = pt.bandaged && pt.dirtyBandage && (wounded || pt.hp < 99);
  const needsWrap = (wounded || pt.hp < 99) && (!pt.bandaged || change);
  const status = !wounded ? (pt.hp < 99 ? (pt.bandaged?'恢复中':'挫伤') : '完好')
   : bleeding ? '流血中' : change ? '换药' : '已包扎';
  const notes = [wounded && (WOUND_TYPES[pt.wound] ?? WOUND_TYPES.scratch).name, status,
   pt.splinted && '已固定', pt.infection >= 10 && '感染 '+Math.round(pt.infection)+'%'];
  return {id, short, name, bleeding, needsWrap, change, wounded, text:notes.filter(Boolean).join(' · '),
   canClean:wounded && (!pt.disinfected || pt.infection > 0 || change),
   canSplint:pt.wound === 'fracture' && !pt.splinted};
 });
 const open = rows.filter(r=>r.bleeding), dirty = rows.filter(r=>r.change);
 const dressed = rows.filter(r=>r.wounded && !r.bleeding);
 const names = list=>list.map(r=>r.short).join('、');
 const report = open.length ? names(open)+'流血中 · 先包扎'
  : dirty.length ? names(dirty)+'绷带已脏 · 请换药'
  : dressed.length ? names(dressed)+'已包扎 · 无出血' : '未见出血';
 return {rows, report, urgent:open.length > 0};
}

// Eight pixels on either side of the radio; 124 px fits two real order keys.
// Prefer the gap beside the chest rig, then the far side of a dragged journal.
export function chartDock(x, pageWidth, viewport, chestRight) {
 const start=Math.max(x+pageWidth,chestRight)+8;
 const right=viewport-start-8;
 const left=x-chestRight-16;
 if(left<124 && right>=124) return {left:start,width:Math.min(296,right)};
 const width=Math.min(296,Math.max(124,left));
 return {left:x-8-width,width};
}

export function rescueSlip(pz, treatedPart, health, dressing) {
 const {rows}=triage(pz.parts);
 const treated=rows.find(r=>r.id===treatedPart);
 const open=rows.filter(r=>r.bleeding);
 const record=treated?'救援队已包扎'+treated.short:'送抵时无需包扎';
 const current=open.length?'仍有 '+open.length+' 处流血：'+open.map(r=>r.short).join('、'):'目前无出血';
 const cue=dressing?'合上记录后继续失血，请尽快包扎。':'合上记录后继续失血，需找绷带或急救包。';
 return {next:open[0],markup:`<section id="rescue-slip">
  <div><b>生命 ${Math.ceil(health.hp)}/${health.maxHp}</b><span>永久创伤 ${pz.permanentTrauma}/3</span></div>
  <span>${record}</span>
  <strong class="${open.length?'loss':'clear'}">${current}</strong>
  ${open.length?'<small>'+cue+'</small>':''}
 </section>`};
}

function treatmentRow(r, locked, dressing) {
 const button = (action,label,enabled,hint)=>!enabled ? '' : `<button data-${action}-part="${r.id}" aria-label="${r.short} · ${label}" title="${hint}" ${locked || (action==='bandage'&&!dressing) ? 'disabled' : ''}>${label}</button>`;
 return `<div class="statrow" data-site="${r.id}" data-state="${r.bleeding?'open':r.wounded?'wrapped':'clear'}">
  <div class="grow"><b>${r.short}</b><span>${r.text}</span></div>
  ${!r.needsWrap && !r.canClean && !r.canSplint ? `<small>${r.name}</small>` : ''}
  <div class="chart-actions">${button('bandage',r.change?'换药':'包扎',r.needsWrap,'使用一份绷带或急救包处理这里')}
   ${button('disinfect','清创',r.canClean,'用一份饮用水冲洗伤口')}
   ${button('splint','夹板',r.canSplint,'用一份金属废料固定骨裂')}</div></div>`;
}

export function chartMarkup({name, pz, health, core, player, dungeon, rest, supply, dressing, locked}) {
 const {rows, report, urgent} = triage(pz.parts);
 const text = dungeon ? '突围中 · 按 [H] 现场急救' : report;
 const verb = !supply ? '随身药品已用完' : (supply.type === 'medkit' ? '[5] 急救包' : '[4] 绷带')+' · 恢复生命';
 const instruction = !dressing ? '绷带和急救包已用完'
  : '包扎用量 · '+(dressing.type==='bandage'?'绷带':'急救包')+' ×1';
 const bar = pct=>Math.max(0,Math.min(100,pct));
 const checks = [['饱食',player.food,100],['水分',player.water,100],
  ['体力',core.energy,core.maxEnergy],['清醒',100-(pz.fatigue||0),100]];
 return `<div class="chart-head"><b>${name} · 伤情手札</b><span>查阅时仍会遇袭</span></div>
  <div class="healthbody">${renderAnatomicalSilhouetteSVG(pz.parts)}
   <div class="details">
    <div class="pulse-line">${dungeon?'突围':''}生命 <b>${Math.ceil(health.hp)} / ${health.maxHp}</b>
    ${!dungeon && rest > 0 ? '<span>静养 '+rest+' 秒</span>' : ''}</div>
    <div class="bar red"><i style="width:${bar(100*health.hp/health.maxHp)}%"></i></div>
    <strong class="chart-report ${urgent && !dungeon?'loss':''}">${text}</strong>
    <small>体温 ${(pz.bodyTemp??36.8).toFixed(1)}°C · 潮湿 ${Math.round(pz.wetness||0)}% · 恐慌 ${Math.round(pz.panic||0)}%</small>
    ${dungeon ? '' : urgent ? `<div class="chart-order">${instruction}</div>` : `<button id="treat" ${locked || !supply || health.hp>=health.maxHp?'disabled':''}>${verb}</button>`}
   </div>
  </div>
  ${rows.map(r=>treatmentRow(r,locked||dungeon,dressing)).join('')}
  <div class="chart-readings">${checks.map(([key,val,max])=>`<div>${key} <b>${Math.round(val)}/${max}</b><div class="bar"><i style="width:${bar(val/max*100)}%"></i></div></div>`).join('')}</div>`;
}
