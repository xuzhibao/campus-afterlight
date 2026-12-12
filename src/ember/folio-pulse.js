import {BODY_PARTS, formatPzClock} from './pz-survival.js';

// Only the current reader's direct contact event starts this short-lived mark.
// Neither HP deltas nor timestamps stored in earlier sessions are hits.
export function folioWatch(){
 let left=0;
 return {
  close(){ left=0; },
  read({pz,hp,contact=false,dt=0,paused=false,remote=false}){
   if(!pz||pz.knockoutPending||pz.fallenSurvivor||hp<=0){left=0;return null;}
   if(paused)return {signal:'held',text:'值守暂停'};
   left=contact?4:Math.max(0,left-dt);
   const wounds=BODY_PARTS.filter(({id})=>{
    const part=pz.parts?.[id];
    return part&&part.wound!=='none'&&!part.bandaged;
   });
   const bleed=wounds.length>1?wounds.length+'处流血':wounds.length?wounds[0].short+'流血':'';
   const life='HP'+Math.ceil(hp);
   if(left>0||remote)return {
    signal:'hit',text:(left>0?'受击':'受伤')+' '+life+(bleed?' · '+bleed:''),
    action:remote?'回身 U':'回身', description:'合上图簿，回到身边'+(remote?' [U]':'')
   };
   if(bleed)return {signal:'bleed',text:bleed+' · '+life,action:'伤情 C',description:'查阅伤情，定位出血部位 [C]'};
   return {signal:'watch',text:formatPzClock(pz).timeStr+' · 仍会遇袭'};
  }
 };
}

// Lives in the fixed title bar, independent of either scrolled sheet and
// of tactical map repaints. Preserve the focused control through repeat hits.
export function attachFolioPulse(win,returnToField,openChart){
 const sensor=folioWatch();
 const pulse=document.createElement('span');
 pulse.className='folio-pulse';
 pulse.innerHTML='<svg aria-hidden="true" viewBox="0 0 17 13" width="17" height="13"><path d="M0 7H4L6 2L9 11L11 5L12 7H17" fill="none" stroke="currentColor" stroke-width="1.7"/></svg><span></span><button type="button" class="folio-return" hidden></button>';
 const label=pulse.querySelector('span'),key=pulse.querySelector('button');
 pulse.hidden=true;
 win.querySelector('header b').after(pulse);
 key.onclick=()=>{if(pulse.dataset.signal==='bleed')openChart();else if(pulse.dataset.signal==='hit')returnToField();};
 function close(){
  sensor.close();pulse.hidden=true;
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
  if(key.hidden!==(!view.action))key.hidden=!view.action;
  if(view.action&&view.action!==key.textContent){
   key.textContent=view.action;
   key.title=view.description;
   key.setAttribute('aria-label',view.description);
  }
 }
 return {close,paint};
}
