import {BODY_PARTS, formatPzClock, panicMoodle, countApproaching} from './pz-survival.js';

function bleedingSites(pz){
 return BODY_PARTS.filter(({id})=>{
  const part=pz.parts?.[id];
  return part&&part.wound!=='none'&&!part.bandaged;
 });
}
export function firstBleedingSite(pz){
 return bleedingSites(pz)[0]?.id;
}
function bleedingLabel(wounds){
 return wounds.length>1?wounds.length+'处流血':wounds.length?wounds[0].short+'流血':'';
}

// The paper receipt is permanent. This separate strip always reads the
// current survivor and does not rewrite a single field in the receipt.
export function receiptWatchCue({pz,bag},core,locked){
 const field='合上回执，时间继续';
 const bleed=bleedingLabel(bleedingSites(pz));
 const has=type=>bag.some(i=>i.type===type&&i.qty>0),kit=has('medkit');
 const supplies=kit||has('bandage');
 if(bleed){
  const cue=locked?'先撤离':supplies?'先撤到安全处，按 [C] 包扎':'先撤离，寻找绷带';
  return field+' · '+bleed+' · '+cue;
 }
 const life='HP '+Math.ceil(core.hp)+'/'+core.maxHp;
 if(locked||!supplies||core.hp>=core.maxHp||core.cooldowns.heal>0)return field+' · '+life;
 return field+' · '+life+' · '+(kit?'[5] 急救包':'[4] 绷带')+'恢复生命';
}

// Only the current reader's direct contact event starts this short-lived mark.
// Neither HP deltas nor timestamps stored in earlier sessions are hits.
export function folioWatch({register=false,journal=false}={}){
 let left=0;
 return {
  close(){ left=0; },
  read({pz,hp,contact=false,dt=0,paused=false,remote=false,dressing,wrapping=false,locked=false}){
   if(!pz||pz.knockoutPending||pz.fallenSurvivor||hp<=0){left=0;return null;}
   if(paused)return {signal:'held',text:'值守暂停'};
   left=contact?4:Math.max(0,left-dt);
   const wounds=bleedingSites(pz);
   const bleed=bleedingLabel(wounds);
   const life='HP'+Math.ceil(hp);
   const closing=journal&&(left>0||remote||bleed)?countApproaching(pz):0;
   const risk=closing?' · 逼近 '+closing+' 只':'';
   const wrap=bleed&&dressing?.qty>0&&!wrapping&&!locked ? {
    part:wounds[0].id,site:wounds[0].short,item:dressing.type==='bandage'?'绷带':'急救包'
   } : null;
   const shortage=bleed&&!wrap&&!wrapping&&!locked?' · 缺药':'';
   if(left>0||remote)return {
    signal:'hit',text:(left>0?'受击':'受伤')+' '+life+(bleed?' · '+bleed:'')+shortage+risk,wrap,
    action:remote?'回身 U':'回身', description:'合上图簿，回到身边'+(remote?' [U]':'')
   };
   if(bleed)return {signal:'bleed',text:bleed+' · '+life+shortage+risk,wrap,action:'伤情 C',description:'查阅伤情，定位出血部位 [C]'};
   const stamp=journal?life:formatPzClock(pz).timeStr;
   if(register||journal){
    const mood=panicMoodle(pz),count=countApproaching(pz);
    if(mood||count)return {
     signal:count?'approach':'tense',
     text:stamp+' · '+(mood?mood.title+' · ':'')+'逼近 '+count+' 只'
    };
   }
   return {signal:'watch',text:stamp+' · 仍会遇袭'};
  }
 };
}

// Lives in the fixed title bar, independent of either scrolled sheet and
// of tactical map repaints. Preserve the focused control through repeat hits.
export function attachFolioPulse(win,returnToField,openChart,startWrap){
 const sensor=folioWatch({register:win.dataset.win==='buildings',journal:win.dataset.win==='log'});
 const pulse=document.createElement('span');
 pulse.className='folio-pulse';
 pulse.innerHTML='<svg aria-hidden="true" viewBox="0 0 17 13" width="17" height="13"><path d="M0 7H4L6 2L9 11L11 5L12 7H17" fill="none" stroke="currentColor" stroke-width="1.7"/></svg><span></span><button type="button" class="folio-wrap" hidden>先包扎<span></span></button><button type="button" class="folio-return" hidden></button>';
 const label=pulse.querySelector('span'),key=pulse.querySelector('.folio-return'),wrap=pulse.querySelector('.folio-wrap');
 pulse.hidden=true;
 win.querySelector('header b').after(pulse);
 wrap.onclick=()=>{if(!wrap.hidden)startWrap(wrap.dataset.folioBandage);};
 key.onclick=()=>{if(pulse.dataset.signal==='bleed')openChart();else if(pulse.dataset.signal==='hit')returnToField();};
 function close(){
  sensor.close();pulse.hidden=true;wrap.hidden=true;
  delete pulse.dataset.signal;
 }
 function paint(input){
  if(win.classList.contains('hidden'))return;
  const view=sensor.read(input);
  if(!view){close();return;}
  pulse.hidden=false;
  if(view.signal!==pulse.dataset.signal){
   pulse.dataset.signal=view.signal;
   label.setAttribute('aria-live',view.action?'assertive':'off');
  }
  if(label.textContent!==view.text)label.textContent=view.text;
  // Keep the field exit and the inventory-spending action on separate keys.
  // A hit can arrive between pointer-down and release while reading.
  if(wrap.hidden!==(!view.wrap))wrap.hidden=!view.wrap;
  if(view.wrap){
   const {part,site,item}=view.wrap;
   const hint='合簿，先包扎'+site+' · '+item+' ×1 · 遇袭中断';
   if(wrap.title!==hint){
    wrap.title=hint;wrap.setAttribute('aria-label',hint);
    wrap.dataset.folioBandage=part;
    wrap.firstElementChild.textContent=' · '+site+' '+item+'×1';
   }
  }
  if(key.hidden!==(!view.action))key.hidden=!view.action;
  if(view.action&&view.action!==key.textContent){
   key.textContent=view.action;
   key.title=view.description;
   key.setAttribute('aria-label',view.description);
  }
 }
 return {close,paint};
}
