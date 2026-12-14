import './theme.css';
import {MapLoader} from './core/map-loader.js';
import {FIXED_DT} from './core/sim-engine.js';
import {createBattlefield} from './render/battlefield.js';
import {mountField} from './ui/field.js';
import {chooseArchive} from './ui/archives.js';
import {seatHall} from './ui/seats.js';
import {sessionStore} from './bridge/session-store.js';
import {soloSession,linkedSession} from './bridge/field-session.js';

async function read(url) {
  const result=await fetch(url);
  if(!result.ok) throw new Error('无法读取校园档案：'+url);
  return result.json();
}

async function single(config,factions,playerFactionId,params) {
  const {manifest,buildings}=config.source;
  const [world,volumes,events]=await Promise.all([
    read('/'+manifest),read('/'+buildings),read('/ember-campus/data/events.json')
  ]);
  const loadMap=playerFactionId=>MapLoader.load(config,world,volumes,{factions,events,playerFactionId});
  const shelf=sessionStore({
    getItem:key=>localStorage.getItem(key),setItem:(key,value)=>localStorage.setItem(key,value),
    removeItem:key=>localStorage.removeItem(key)
  },loadMap);
  let saved;
  if(params.has('redeploy')) {
    params.delete('redeploy');
    history.replaceState(null,'',location.pathname+'?'+params);
  } else saved=await chooseArchive(shelf,factions.factions);
  return soloSession(saved?.map??loadMap(playerFactionId),shelf,saved?.engine);
}

async function start() {
  const registration=new URL('/ember-campus/data/maps/r277_south.json',location.href);
  const [config,factions]=await Promise.all([read(registration),read('/ember-campus/data/factions.json')]);
  const params=new URLSearchParams(location.search);
  const requested=params.get('faction');
  const seat=Object.hasOwn(factions.factions,requested)?requested:config.mvp.defaultFactionId;
  const mode=params.get('room');
  let game;
  if(mode==='create' || mode==='seat') {
    try {game=await linkedSession(mode,seat);}
    catch(error) {return seatHall(error.message);}
  } else game=await single(config,factions,seat,params);

  const {factionId,initial,nav,submit,client,host}=game;
  // Authentication precedes the mesh download. A departing tab must give
  // up its seat even if no HUD has been painted yet.
  function releaseLoadingSeat(event) {
    game.leave();
    if(event.persisted) window.addEventListener('pageshow',()=>location.reload(),{once:true});
  }
  if(game.subscribe) window.addEventListener('pagehide',releaseLoadingSeat,{once:true});
  const squad=Object.values(initial.entities.units).filter(u=>u.factionId===factionId);
  const actor=squad.find(u=>u.kind==='vanguard' && u.hp>0) ?? squad.find(u=>u.hp>0) ?? squad[0];
  const view=await createBattlefield(document.querySelector('#world'),
    new URL(config.sceneGeometry,registration),nav,actor).catch(error=>{
      if(game.subscribe) game.leave();
      throw error;
    });
  window.removeEventListener('pagehide',releaseLoadingSeat);
  let current=initial,previous=initial;
  let previousTime=performance.now(),accumulator=0,animation,unsubscribe,away=false,departure;
  function stop() {
    away=true;
    cancelAnimationFrame(animation);
    unsubscribe?.();
  }
  function depart() {
    stop();
    return game.leave();
  }
  const room=game.subscribe?{invite:game.invite,depart}:null;
  const hud=mountField(view,current,actor,nav,factions.factions,submit,{client,host,room});
  function project({frame,results}) {
    previous=current;
    current=frame;
    if(room) accumulator=0;
    hud.project(current,results);
  }
  if(room) {
    unsubscribe=game.subscribe(project);
    game.disconnected.then(reason=>{
      if(away) return;
      stop();
      seatHall(reason.message);
    });
  }
  view.draw(previous,current,1,hud.selected());
  document.querySelector('#loading').hidden=true;
  document.querySelector('#hud').hidden=false;
  hud.paint();

  function draw(time) {
    if(away) return;
    const elapsed=Math.max(0,Math.min(.25,(time-previousTime)/1000));
    previousTime=time;
    accumulator+=elapsed;
    while(!room && accumulator>=FIXED_DT) {
      project(game.step());
      accumulator-=FIXED_DT;
    }
    hud.pan(elapsed);
    view.draw(previous,current,Math.min(1,accumulator/FIXED_DT),hud.selected());
    hud.paint();
    animation=requestAnimationFrame(draw);
  }
  function resetClock() {previousTime=performance.now();accumulator=0;}
  document.addEventListener('visibilitychange',resetClock);
  window.addEventListener('pagehide',event=>{
    if(away) return;
    stop();
    departure=game.leave(event.persisted);
  });
  window.addEventListener('pageshow',event=>{
    if(!event.persisted || !away) return;
    if(room) return location.reload();
    previous=current=game.snapshot();
    hud.project(current,[]);
    if(departure && !departure.ok) hud.radio(departure.message);
    away=false;
    resetClock();
    animation=requestAnimationFrame(draw);
  });
  resetClock();
  animation=requestAnimationFrame(draw);
}

start().catch(error=>{
  document.querySelector('#loading').textContent='校园联络中断，请重新接入。';
  console.error(error);
});
