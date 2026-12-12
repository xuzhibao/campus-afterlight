import {folioWatch} from './folio-pulse.js';

// A stop on the inventory sheet must never cancel a walk, treatment, or
// another unfinished order. All transfers in a batch share one direction.
export function lockerOrder({current,jobs,paused}){
 const next=current||jobs[0];
 if(!next)return null;
 const n=jobs.length+Number(!!current);
 const prefix=paused?'已暂停 · ':'';
 if(next.kind==='container'&&n===1){
  const label=next.operation==='unlock'?'撬锁':'搜刮';
  const done=Math.floor(100*(next.elapsed??next.initialElapsed??0)/next.duration);
  return {key:next.targetKey,text:prefix+label+' '+done+'%',hint:'取消本次'+label};
 }
 if(next.kind!=='transfer'||jobs.some(job=>job.kind!=='transfer'||job.from!==next.from||job.to!==next.to))return null;
 return {key:JSON.stringify([next.from,next.to]),text:prefix+'转移 '+n+' 组',hint:'停止转移，已移交的物资不退回'};
}

export function attachLockerWatch({bag,nearby},queue,stop){
 const sensor=folioWatch();
 const strip=document.createElement('span');
 strip.className='locker-pulse';
 strip.hidden=true;
 const tally=document.createElement('span');
 tally.className='locker-batch';
 tally.hidden=true;
 const button=document.createElement('button');
 button.className='locker-stop';
 button.type='button';
 button.textContent='停手';
 button.hidden=true;
 bag.querySelector('header b').after(strip);
 nearby.querySelector('header b').after(tally,button);
 let displayed=null;
 button.onclick=()=>{
  // The last stack may finish between pointer-down and release.
  if(!button.hidden&&displayed&&lockerOrder(queue)?.key===displayed.key){
   const focus=button===document.activeElement;
   stop();
   button.hidden=tally.hidden=true;
   displayed=null;
   if(focus)nearby.querySelector('[data-container-action]:enabled,.takeAll:enabled')?.focus({preventScroll:true});
  }
 };
 return function paint(input){
  const pack=!bag.classList.contains('hidden'),box=!nearby.classList.contains('hidden');
  if(!pack&&!box){sensor.close();return;}
  const view=sensor.read(input);
  if(!view){
   if(!strip.hidden)strip.hidden=tally.hidden=button.hidden=true;
   displayed=null;
   return;
  }
  const alert=view.signal==='hit'||view.signal==='bleed';
  const text=view.signal==='watch'?'HP '+Math.ceil(input.hp)+' · 仍会遇袭':view.text;
  if(strip.dataset.signal!==view.signal){
   strip.dataset.signal=view.signal;
   strip.setAttribute('aria-live',alert?'assertive':'off');
  }
  if(strip.textContent!==text)strip.textContent=text;
  if(strip.hidden)strip.hidden=false;
  displayed=box&&!input.paused?lockerOrder(queue):null;
  const urgent=alert&&(!pack||displayed);
  const label=urgent?'HP '+Math.ceil(input.hp)+(view.signal==='hit'?' · 受击':' · 流血'):displayed?.text||'';
  if(tally.textContent!==label)tally.textContent=label;
  if(tally.hidden!==!label)tally.hidden=!label;
  if(button.hidden!==!displayed)button.hidden=!displayed;
  if(displayed&&displayed.hint!==button.title){
   button.title=displayed.hint;
   button.setAttribute('aria-label',displayed.hint);
  }
  tally.classList.toggle('urgent',!!urgent);
 };
}
