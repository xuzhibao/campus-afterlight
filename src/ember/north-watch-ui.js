import {NORTH_ROAD,northLegs} from './north-watch.js';
import {NORTH_FRAMES,NORTH_SITES,northChart,northLegend,northSheetPosition,northSheetReport} from './north-watch-map.js';
import {QUEUED_WALK_MPS} from './tiled-west-retreat.js';

const panes='<svg width="51" height="13" viewBox="0 0 51 13" aria-hidden="true" shape-rendering="crispEdges"><path fill="#0d1a1b" d="M0 0h51v13H0z"/>'+[1,9,17,28,36,44].map(x=>'<path fill="currentColor" transform="translate('+x+' 2)" d="M0 0h6v3H0zm0 4h2v5H0zm3 0h3v5H3z"/>').join('')+'</svg>';
export function northTab(north,saved){
 const title=north?'返回西侧':saved?'继续北楼值守':'北楼归灯';
 return '<button type="button" id="btn-north-watch" aria-keyshortcuts="N"><small>'+(north?'第一章 · 孤岛残响':'支线 · 独立值守簿')+'</small><strong>'+title+'</strong><kbd>N</kbd></button>';
}
export function northBriefing(hasSave,day,fallen){
 return '<div class="watch-mast"><b>北楼归灯</b><span>独立值守簿'+(hasSave?' · 第 '+day+' 日'+(fallen?' · 阵亡':''):'')+'</span></div>'+
  '<div class="watch-sheet"><p class="watch-brief">“周砺，我们还在南廊。楼里最后的灯也灭了。你能让我们看清回广场的路吗？”</p>'+
  '<h2>中央广播站　／　归灯工单</h2><div class="north-roll"><b>一　接管广场枢纽</b><small>站稳铜盖，按 E 接管。M 调工程班接线。</small><b>二　接应北楼两人</b><small>六扇窗点亮后，在南廊按 E 接应。</small><b>三　护送归队</b><small>守住枢纽。若灯熄灭，撤离队会原地等待。</small></div></div>'+
  '<div class="watch-start">'+(hasSave?'<button id="btn-continue" class="lead">继续北楼值守</button>':'')+'<button id="btn-newgame" class="'+(hasSave?'':'lead')+'">'+(hasSave?'重开北楼值守':'开始北楼值守')+'</button></div>'+
  '<div class="watch-foot"><button id="btn-start-opt">画面与音频设置</button><span>周砺　／　机修班</span></div>';
}

// Estimate the actual queued legs, never the screen distance to the pin.
// In particular, the patrol's arrival is not a free decision timer.
function walkMetres(p,target){
 let d=0,prev=p;
 for(const q of northLegs(p,target)){d+=Math.hypot(q.x-prev.x,q.z-prev.z);prev=q;}
 return d;
}
const returnWalk=(p,target)=>'回防枢纽 · 约 '+Math.ceil(walkMetres(p,target)/QUEUED_WALK_MPS)+' 秒';
export function northGuardReadout(view,p){
 if(view.phase!=='defend'||!view.arrivalSeconds)return null;
 return {
  arrival:'巡员 '+view.arrivalSeconds+' 秒抵达',
  response:view.atSite?'守住铜盖':returnWalk(p,view.target)
 };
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
  text=phase==='defend'?returnWalk(p,target):'去'+(target===a?'公告栏':target===b?'枢纽':'南廊')+' · '+Math.ceil(walkMetres(p,target))+' 米';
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
export function mountNorthOrder(caption,canvas,read,issue,{image,look,initial,returnToField}){
 const body=caption.closest('.tiled-map-body'),head=body.querySelector('.tactical-map-head');
 const districts=body.querySelector('.tiled-districts');
 head.innerHTML='<div role="group" aria-label="图幅"><button type="button" data-north-scope="local">本班路段</button><button type="button" data-north-scope="campus">全校</button></div>'+
  '<span data-north-power>'+panes+'<strong></strong></span>'+
  '<span data-north-line><span data-north-step></span><strong data-north-arrival></strong><span data-north-return-time></span></span><b>N ↑</b>';
 const index=document.createElement('aside');
 index.className='north-index';
 index.innerHTML='<div role="group" aria-label="只定位镜头"><small>地标 · 只定位镜头</small>'+
  NORTH_SITES.map(([key,letter,label])=>'<button type="button" data-north-site="'+key+'"><i aria-hidden="true">'+letter+'</i>'+label+'</button>').join('')+
  '</div><div class="north-key">'+northLegend+'</div>';
 for(const [key,,,p] of NORTH_SITES)index.querySelector('[data-north-site="'+key+'"]').onclick=()=>look(p.x,p.z);
 canvas.parentElement.after(index);
 districts.after(caption);
 caption.innerHTML='<span data-north-report></span><button type="button" data-north-order>派工程班接线 · 3 份</button>'+
  '<button type="button" data-north-return aria-keyshortcuts="M" hidden>回现场 [M]</button>';
 const report=caption.firstChild,button=caption.querySelector('[data-north-order]'),back=caption.lastChild;
 button.onclick=issue;
 back.onclick=returnToField;
 const chart=northChart(canvas,image,look);
 const tabs=head.querySelectorAll('[data-north-scope]'),power=head.querySelector('[data-north-power]');
 const line=head.querySelector('[data-north-line]'),key=index.querySelectorAll('[data-north-unit]');
 const step=line.querySelector('[data-north-step]'),arrival=line.querySelector('[data-north-arrival]'),response=line.querySelector('[data-north-return-time]');
 const update=(node,value)=>{if(node.textContent!==value)node.textContent=value;};
 function paint(){
  const current=read();
  if(!current||!caption.isConnected)return;
  const {view,stock,player}=current;
  const ready=view.phase==='order',sent=stock===9,scope=head.dataset.sheet;
  const data=northSheetReport(view);
  power.dataset.signal=data.tone;
  update(power.lastChild,data.power);
  const clock=northGuardReadout(view,player),outside=scope==='local'&&!northSheetPosition(NORTH_FRAMES.local,player);
  line.toggleAttribute('data-timed',!!clock);
  update(step,clock?'':outside?'周砺在图外 · 看全校':data.line);
  update(arrival,clock?.arrival||'');
  update(response,clock?.response||'');
  for(const tag of key)tag.hidden=tag.dataset.northUnit!=='player'&&!view.units.some(u=>u.role===tag.dataset.northUnit);
  const work=sent?'CJ-01':ready?'连锁':view.phase==='away'?'查验枢纽':'先接管枢纽';
  update(report,'工料 '+stock+' 份 · '+work+(clock&&outside?' · 周砺在图外，看全校':''));
  button.disabled=!ready;
  back.hidden=!sent;
  update(button,sent?'工程班已领单':'派工程班接线 · 3 份');
  chart(scope,view,player);
 }
 function choose(scope){
  head.dataset.sheet=scope;
  for(const tab of tabs)tab.setAttribute('aria-pressed',String(tab.dataset.northScope===scope));
  index.hidden=scope!=='local';districts.hidden=scope==='local';
 }
 for(const tab of tabs)tab.onclick=()=>{choose(tab.dataset.northScope);paint();};
 choose(initial||'local');
 return paint;
}
