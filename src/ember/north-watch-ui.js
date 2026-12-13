import {NORTH_ROAD,northLegs} from './north-watch.js';
import {pixelFromWorld} from './tiled-campus.js';
import {QUEUED_WALK_MPS} from './tiled-west-retreat.js';

const panes='<svg width="51" height="13" viewBox="0 0 51 13" aria-hidden="true" shape-rendering="crispEdges"><path fill="#0d1a1b" d="M0 0h51v13H0z"/>'+[1,9,17,28,36,44].map(x=>'<path fill="currentColor" transform="translate('+x+' 2)" d="M0 0h6v3H0zm0 4h2v5H0zm3 0h3v5H3z"/>').join('')+'</svg>';
export function northTab(north,saved){
 const title=north?'返回西侧':saved?'继续北楼值守':'北楼归灯';
 return '<button type="button" id="btn-north-watch" aria-keyshortcuts="N"><small>'+(north?'第一章 · 孤岛残响':'支线 · 独立值守簿')+'</small><strong>'+title+'</strong><kbd>N</kbd></button>';
}
export function northBriefing(hasSave,day,fallen){
 return '<div class="watch-mast"><b>北楼归灯</b><span>独立值守簿'+(hasSave?' · 第 '+day+' 日'+(fallen?' · 阵亡':''):'')+'</span></div>'+
  '<p class="watch-brief">“周砺，我们还在南廊。楼里最后的灯也灭了。你能让我们看清回广场的路吗？”</p>'+
  '<h2>中央广播站　／　归灯工单</h2><div class="north-roll"><b>一　接管广场枢纽</b><small>站稳铜盖，按 E 接管。M 调工程班接线。</small><b>二　接应北楼两人</b><small>六扇窗点亮后，在南廊按 E 接应。</small><b>三　护送归队</b><small>守住枢纽。若灯熄灭，撤离队会原地等待。</small></div>'+
  '<div class="watch-start">'+(hasSave?'<button id="btn-continue" class="lead">继续北楼值守</button>':'')+'<button id="btn-newgame" class="'+(hasSave?'':'lead')+'">'+(hasSave?'重开北楼值守':'开始北楼值守')+'</button></div>'+
  '<div class="watch-foot"><button id="btn-start-opt">画面与音频设置</button><span>周砺　／　机修班</span></div>';
}

export function northCard(el,view,p,handlers){
 let card=el.querySelector('#north-card');
 if(!card){
  el.innerHTML='<section id="north-card"><div class="qt-head"><span>支线　/　北楼归灯</span><span data-north-lights>'+panes+'<b></b></span></div><div class="qt-title" aria-live="polite"></div><div class="qt-desc"></div><div class="qt-actions"><button type="button" data-north-go></button><button type="button" data-north-look>看北楼</button></div></section>';
  card=el.querySelector('#north-card');
  card.querySelector('[data-north-go]').onclick=handlers.go;
  card.querySelector('[data-north-look]').onclick=handlers.look;
 }
 const {phase,target,atSite,title,detail,action,circuit}=view;
 const walk=target&&!atSite;
 const [a,,b]=NORTH_ROAD;
 const button=card.querySelector('[data-north-go]');
 let text='';
 if(phase==='order')text='展开工单 [M]';
 else if(phase==='filed')text='翻回单 [B]';
 else if(action)text=action+' [E]';
 else if(walk){
  let d=0,prev=p;
  for(const q of northLegs(p,target)){d+=Math.hypot(q.x-prev.x,q.z-prev.z);prev=q;}
  // The patrol countdown is time to impact, not time left to decide.
  text=phase==='defend'?'回防枢纽 · 约 '+Math.ceil(d/QUEUED_WALK_MPS)+' 秒':'去'+(target===a?'公告栏':target===b?'枢纽':'南廊')+' · '+Math.ceil(d)+' 米';
 }
 card.dataset.phase=phase;
 card.dataset.lit=String(circuit.connected);
 const update=(element,value)=>{if(element.textContent!==value)element.textContent=value;};
 update(card.querySelector('.qt-title'),title);
 update(card.querySelector('.qt-desc'),detail);
 update(card.querySelector('[data-north-lights] b'),phase==='away'?'旧报':circuit.connected?'6 间':'停电');
 button.hidden=!text;
 update(button,text);
 el.classList.remove('hidden');
}

// The six original pins keep their camera-only behavior. Orders live on the
// separate CJ-01 work slip; no map click issues a job or grants intel.
export function mountNorthOrder(caption,canvas,read,issue){
 caption.innerHTML='<span data-north-report></span><button type="button" data-north-order>派工程班接线 · 3 份</button>';
 const report=caption.firstChild,button=caption.lastChild;
 button.onclick=issue;
 const base=document.createElement('canvas'),g=canvas.getContext('2d');
 base.width=canvas.width;base.height=canvas.height;base.getContext('2d').drawImage(canvas,0,0);
 const xy=p=>pixelFromWorld(p.x,p.z).map((v,i)=>v*(i?canvas.height/3840:canvas.width/2816));
 return ()=>{
  const current=read();
  if(!current||!caption.isConnected)return;
  const {view,stock,player}=current;
  const ready=view.phase==='order',sent=stock===9;
  report.textContent='工料 '+stock+' 份 · '+(sent?'CJ-01':ready?'连锁':'先接管枢纽');
  button.disabled=!ready;
  button.textContent=sent?'工程班已领单':'派工程班接线 · 3 份';
  g.drawImage(base,0,0);
  g.save();g.beginPath();NORTH_ROAD.forEach((q,i)=>g[i?'lineTo':'moveTo'](...xy(q)));
  g.lineWidth=3;g.strokeStyle='#181d18';g.stroke();
  g.lineWidth=1.4;g.strokeStyle=view.circuit.connected?'#ffd473':'#d7c69f';g.stroke();
  const mark=(p,col,r)=>{
   const [x,y]=xy(p);g.beginPath();g.arc(x,y,r,0,Math.PI*2);
   g.fillStyle=col;g.fill();g.lineWidth=1;g.strokeStyle='#111b1c';g.stroke();
  };
  for(const u of view.units)mark(u,u.role==='evacuation'?'#f6edda':u.role==='engineer'?'#f3b74d':'#e46d50',2.7);
  mark(player,'#50ecd2',3.4);
  g.restore();
 };
}
