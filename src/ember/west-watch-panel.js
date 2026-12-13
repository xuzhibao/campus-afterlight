import {WEST_CALL,tuneWestCall} from './tiled-west-watch.js';

import {bindWestWalk} from './tiled-west-retreat.js';

const notes=['低','中','高'];
const frequency=[330,440,660];
function trace(tone,i){
 const cycles=frequency[tone-1]/110;
 const points=Array.from({length:cycles*4+1},(_,j)=>{
  const at=j/(cycles*4),pulse=Math.sin(j*Math.PI/2)*Math.sin(at*Math.PI);
  return Math.round(12+i*96+at*82)+','+Math.round(29-pulse*9);
 });
 return '<polyline class="echo-wave" points="'+points.join(' ')+'"/>';
}
const receiver='<svg class="echo-meter" viewBox="0 0 300 45" aria-hidden="true" shape-rendering="crispEdges">'+
 '<path fill="#213931" d="M0 7h300v34H0z"/>'+
 Array.from({length:61},(_,i)=>'<path stroke="'+(i%10?'#607465':'#a5b598')+'" d="M'+(i*4.75+8)+' 9v'+(i%5?4:9)+'"/>').join('')+
 '<path stroke="#63927e" stroke-dasharray="2 3" d="M7 31h286"/>'+
 WEST_CALL.map(trace).join('')+'</svg>';
const plate='<div class="echo-top"><span>西侧旧中继</span><b>第一章 · 孤岛残响</b><span>西巡 01</span></div>';
const clock=n=>String(n).padStart(2,'0');
const focus=el=>el.focus({preventScroll:true});

// Shared dialog host: world time, camera and physical input follow the same
// pause boundary as the existing injury report. Leaving keeps the two slips.
export function showWatchPanel(host,{saved,complete,close,play,order,next,fieldCue,exits,walk}) {
 const shell=document.createElement('section');
 shell.id='echo-sheet';
 shell.setAttribute('role','dialog');shell.setAttribute('aria-modal','true');
 shell.setAttribute('aria-labelledby','echo-name');
 host.replaceChildren(shell);host.classList.remove('hidden');
 const exit=()=>{
  host.classList.add('hidden');shell.remove();
  close();
 };
 function receipt() {
  const {day,minute}=saved;
  shell.dataset.stage='receipt';
  shell.innerHTML=plate+'<div class="echo-body"><small>西台来电　／　封锁第 '+day+' 日　'+clock(Math.floor(minute/60))+':'+clock(minute%60)+'</small>'+
   '<h2 id="echo-name">听到了。这里是西台。</h2>'+
   '<blockquote>“铃早就坏了。我还照着下课的点开机。今天终于有人回了。”</blockquote>'+
   '<div class="echo-log"><span>巡检条已收</span><span>校音片已归位</span><strong>西台已接通</strong></div>'+
   '<p data-echo-order></p><p data-echo-next></p><div class="echo-seal">第一章<br>结案</div></div>'+
   '<div data-echo-field></div><div class="echo-footer"><button data-echo-replay>重听校音</button><button data-echo-continue>继续值守</button></div>';
  shell.querySelector('[data-echo-order]').textContent=order();
  shell.querySelector('[data-echo-next]').textContent=next;
  shell.querySelector('[data-echo-field]').textContent=fieldCue;
  bindWestWalk(shell.querySelector('[data-echo-field]'),exits(),(kind,name)=>{exit();walk(kind,name);});
  const resume=shell.querySelector('[data-echo-continue]');
  resume.onclick=exit;
  shell.querySelector('[data-echo-replay]').onclick=()=>{play(WEST_CALL);tuner();};
  focus(resume);
 }
 function tuner() {
  let prefix=[];
  shell.dataset.stage='dial';
  shell.innerHTML=plate+'<div class="echo-body"><small>西台寻呼机　／　手动校音</small><h2 id="echo-name">让回声对上巡检条</h2>'+
   '<div class="echo-score"><span>铁盒盖内 · 刻度</span><b>低　高　中</b><button data-echo-listen>听原声</button></div>'+
   receiver+'<div class="echo-keys">'+notes.map((s,i)=>'<button data-tone="'+(i+1)+'"><kbd>'+(i+1)+'</kbd>'+s+'音</button>').join('')+
   '</div><p role="status" data-echo-status>按刻度依次敲下三个音。也可用数字键。</p></div>'+
   '<div class="echo-footer"><button data-echo-back>'+(saved?'返回回执':'收起巡检条')+'</button><button data-echo-connect disabled>'+(saved?'读回执':'接通值守台')+'</button></div>';
  const status=shell.querySelector('[data-echo-status]'),send=shell.querySelector('[data-echo-connect]');
  const keys=[...shell.querySelectorAll('[data-tone]')];
  shell.querySelector('[data-echo-back]').onclick=saved?receipt:exit;
  shell.querySelector('[data-echo-listen]').onclick=()=>play(WEST_CALL);
  for(const button of keys)button.onclick=()=>{
   const tone=Number(button.dataset.tone);
   play([tone]);
   prefix=tuneWestCall(prefix,tone);
   shell.querySelectorAll('.echo-wave').forEach((line,i)=>line.classList.toggle('on-air',i<prefix.length));
   const locked=prefix.length===WEST_CALL.length;
   status.textContent=locked?'低、高、中。信号已锁定。':prefix.length?
    prefix.map(n=>notes[n-1]).join(' · ')+'　／　'+prefix.length+' 个音已对准。':'只听见沙沙声。再从低音开始。';
   send.disabled=!locked;
   if(locked){for(const k of keys)k.disabled=true;focus(send);}
  };
  send.onclick=()=>{
   if(!saved)saved=complete(prefix);
   if(!saved){status.textContent='值守簿没有落笔，请再接一次。';return;}
   play([2,3]);receipt();
  };
  focus(keys[0]);
 }
 saved?receipt():tuner();
}
export function watchKey(e,dialog) {
 if(!dialog)return false;
 if(e.ctrlKey||e.metaKey||e.code==='F5')return true;
 const key=e.code;
 if(key==='Tab'){
  // Past the short stop only the north walk remains in the receipt.
  const buttons=[...dialog.querySelectorAll('button')].filter(b=>!b.disabled&&!b.hidden);
  const i=buttons.indexOf(dialog.ownerDocument.activeElement);
  focus(buttons[(i+(e.shiftKey?-1:1)+buttons.length)%buttons.length]);
 }else if(key==='Escape'){
  if(!e.repeat)dialog.querySelector('[data-echo-continue],[data-echo-back]').click();
 }else if(!e.repeat&&!e.isComposing&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&/^(Digit|Numpad)[123]$/.test(key)){
  dialog.querySelector('[data-tone="'+key.slice(-1)+'"]')?.click();
 }else if(!e.repeat&&['Space','Enter','NumpadEnter'].includes(key)&&dialog.contains(e.target))return true;
 e.preventDefault();return true;
}

// The relay uses three short nonverbal answer tones, paired with text, keys
// and separate traces for players listening without sound.
export function playWatchCall(context,tones,volume){
 const start=context.currentTime;
 for(const [i,tone] of tones.entries()){
  const at=start+i*.27,osc=context.createOscillator(),amp=context.createGain();
  osc.type='triangle';osc.frequency.value=frequency[tone-1];
  amp.gain.setValueAtTime(0,at);amp.gain.linearRampToValueAtTime(volume*.055,at+.012);
  amp.gain.exponentialRampToValueAtTime(.0001,at+.22);
  osc.connect(amp);amp.connect(context.destination);osc.start(at);osc.stop(at+.23);
 }
}
