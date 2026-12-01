import './rts.css';
import layout from '../campus-layout.json';
import {createRuntime,createWorld,itemLabels} from '../../game/sim/campus-rts.js';
import {OPPONENT_ID} from '../../game/sim/rts-encounter.js';
import {decodeCampusMap} from '../../game/sim/campus-map.js';
import {makeRtsStore} from '../../game/persistence/rts-save.js';
import {createScene} from './scene.js';

const get=id=>document.getElementById(id);
const notice=m=>{get('notice').textContent=m;};
const status=m=>{get('map-status').textContent=m;};
const drill=new URLSearchParams(location.search).get('encounter')==='1';
if(drill){
  get('drill-mode').textContent='和平切片';get('drill-mode').href='./campus-rts.html';
  get('attack').hidden=false;
}
const canvas=get('map'), orderButtons=['search','haul','build','purify','recover','hold','stop',...(drill?['attack']:[])];
for(const key of [...orderButtons,'pause','save','load'])get(key).disabled=true;
const labels={Move:'行进',Search:'搜索',Haul:'搬运',Build:'安装',Purify:'净水',Recover:'回收'};
const items=rows=>Object.entries(rows||{}).map(([k,n])=>`${itemLabels[k]} ×${n}`).join(' · ');
async function start(){
  const map=await decodeCampusMap(layout.navigation), store=makeRtsStore({
    getItem:k=>localStorage.getItem(k),setItem:(k,v)=>localStorage.setItem(k,v),
  },{drill});
  let runtime=createRuntime(map,createWorld(drill?'campus-rts-drill':'campus-rts-m1',{drill}));
  const selection=new Set(['lin']);
  const display=createScene(canvas,layout,status);
  let last=null, lastUi=-Infinity, drag=null, focus='lin', dirty=true;
  const buttons=new Map();
  for(const u of runtime.observe().units){
    const b=document.createElement('button'); b.type='button';b.dataset.unit=u.id; b.setAttribute('aria-label',u.name);get('crew').append(b);buttons.set(u.id,b);
    b.addEventListener('click',e=>pick([u.id],e.shiftKey));
  }
  function pick(ids,extend){
    if(!extend)selection.clear();
    for(const id of ids)selection.has(id)?selection.delete(id):selection.add(id);
    if(ids.length) focus=ids[0];
    dirty=true;
  }
  function send(type,target={},queue=false){
    if(!selection.size){notice('先选择队员。');return;}
    const result=runtime.submit({unitIds:[...selection],type,target,queue});
    notice(result.accepted?(runtime.observe().paused?'暂停中，命令已排队。':'已提交命令。'):'命令无效。'); dirty=true;
  }
  const purposes={
    search:['Search',{site:'dining'}],
    haul:['Haul',{from:'dining',to:'dorm',item:'campus.quest.filter_core',maxQuantity:1}],
    build:['Build',{}],purify:['Purify',{}],recover:['Recover',{}],attack:['Attack',{actorId:OPPONENT_ID}],hold:['Hold',{}],stop:['Stop',{}],
  };
  for(const name of orderButtons)get(name).addEventListener('click',e=>send(...purposes[name],name!=='attack' && e.shiftKey));
  function toggle(){const s=runtime.observe();runtime.setPaused(!s.paused);dirty=true;}
  get('pause').addEventListener('click',toggle);
  get('save').addEventListener('click',()=>notice(store.save(runtime.snapshot())?'RTS 档案已保存。':'存档失败，当前战局未丢失。'));
  get('load').addEventListener('click',()=>{
    const res=store.load();if(!res.world){notice(res.ok?'没有 RTS 存档。':'RTS 存档损坏，当前战局不变。');return;}
    const paused=runtime.observe().paused;runtime=createRuntime(map,res.world);runtime.setPaused(paused||document.hidden);
    notice(res.recovered?'已从 RTS 备份读档。':'RTS 档案已载入。');dirty=true;
  });
  document.addEventListener('visibilitychange',()=>{last=null;});
  const coords=e=>{const b=canvas.getBoundingClientRect();return {x:e.clientX-b.left,y:e.clientY-b.top};};
  function closest(list,p,max){return list.map(k=>[k,Math.hypot(display.screen(k).x-p.x,display.screen(k).y-p.y)]).filter(v=>v[1]<=max).sort((a,b)=>a[1]-b[1])[0]?.[0];}
  function drawBox(a,b) {
    const box=get('selection-box');box.hidden=false;
    Object.assign(box.style,{left:Math.min(a.x,b.x)+'px',top:Math.min(a.y,b.y)+'px',width:Math.abs(a.x-b.x)+'px',height:Math.abs(a.y-b.y)+'px'});
  }
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0)return;
    drag={start:coords(e),id:e.pointerId};canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove',e=>{if(drag)drawBox(drag.start,coords(e));});
  function cancelDrag(){drag=null;get('selection-box').hidden=true;}
  canvas.addEventListener('pointercancel',cancelDrag);
  canvas.addEventListener('lostpointercapture',cancelDrag);
  canvas.addEventListener('pointerup',e=>{
    if(!drag)return;
    const {start:a}=drag,b=coords(e);cancelDrag();
    const candidates=runtime.observe().units;
    if(Math.hypot(a.x-b.x,a.y-b.y)<6){
      const u=closest(candidates,b,16);pick(u?[u.id]:[],e.shiftKey);return;
    }
    const selected=candidates.filter(u=>{const p=display.screen(u);return p.x>=Math.min(a.x,b.x)&&p.x<=Math.max(a.x,b.x)&&p.y>=Math.min(a.y,b.y)&&p.y<=Math.max(a.y,b.y);}).map(u=>u.id);
    pick(selected,e.shiftKey);
  });
  canvas.addEventListener('contextmenu',e=>{
    e.preventDefault();
    const p=coords(e), s=runtime.observe(), site=closest(s.sites,p,16);
    const enemy=closest(s.encounter?.foes??[],p,14);
    if(enemy)return send(...purposes.attack,false);
    if(site?.id==='dining')return send(...purposes[site.seen?'haul':'search'],e.shiftKey);
    if(site?.id==='dorm')return send(...purposes[runtime.observe().purifier?'purify':'build'],e.shiftKey);
    const destination=display.world(p.x,p.y);
    if(destination)send('Move',destination,e.shiftKey);
  });
  canvas.addEventListener('wheel',e=>{e.preventDefault();display.zoom(e.deltaY>0?1.10:.91);},{passive:false});
  window.addEventListener('keydown',e=>{
    if(e.code==='Space' && !e.repeat && !e.target.closest?.('button,a,input')){e.preventDefault();toggle();}
    const offset={ArrowLeft:[-13,0],ArrowRight:[13,0],ArrowUp:[0,-13],ArrowDown:[0,13]}[e.key];
    if(offset){e.preventDefault();display.pan(...offset);}
  });
  function ui(s){
    const minutes=Math.floor(s.gameMinutes)%1440;
    get('clock').textContent=`${String(Math.floor(minutes/60)).padStart(2,'0')}:${String(minutes%60).padStart(2,'0')}`;
    get('pause').textContent=s.paused?'继续':'暂停';
    get('mission').textContent=drill?(s.encounter.won?'近战演练完成。训练档与和平档隔离。':s.encounter.foes.length?'感染者在视野内。接近后，右键目标或点击「近战一击」。倒地队员不会自动恢复。':'感染者暂未进入存活队员的视野。接近宿舍南侧寻找。'):s.purifier?'净水设施已恢复。可以把库存污水制成净水，或自由指挥。':s.sites[1].seen?'食堂已经搜索。送滤芯到宿舍后，让一名队员安装。':'让侦察员搜查食堂，找到滤芯。用搬运员送回宿舍，再由后勤安装。';
    for(const u of s.units){
      const b=buttons.get(u.id), main=document.createElement('strong'), sub=document.createElement('span');
      b.setAttribute('aria-pressed',String(selection.has(u.id)));
      main.textContent=u.name+' · '+u.role; sub.textContent=(u.hp!==undefined?'生命 '+u.hp+' · ':'')+(labels[u.current]||u.last)+(u.queued?' · 队列 '+u.queued:'')+(items(u.cargo)?' · '+items(u.cargo):'');
      b.replaceChildren(main,sub);
    }
    for(const key of orderButtons)get(key).disabled=!selection.size||(key==='haul'&&!s.sites[1].seen)||(key==='build'&&s.purifier)||(key==='purify'&&!s.purifier)||(key==='recover'&&!Object.keys(s.recovery).length)||(key==='attack'&&!s.encounter?.foes.length);
    get('log').replaceChildren(...s.log.slice(-5).reverse().map(row=>{const li=document.createElement('li');li.textContent=row.text;return li;}));
    canvas.dataset.focus=focus;
  }
  for(const key of ['pause','save','load'])get(key).disabled=false;
  function frame(now){
    if(last!==null && !document.hidden)runtime.advance((now-last)/1000);
    last=now;
    const state=runtime.observe();
    display.draw(state,selection);
    if(dirty||now-lastUi>=160){ui(state);lastUi=now;dirty=false;}
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
start().catch(e=>{status('RTS 未能启动');notice(e.message);console.error(e);});
