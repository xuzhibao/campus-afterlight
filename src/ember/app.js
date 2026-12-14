import './theme.css';
import {MapLoader} from './core/map-loader.js';
import {SimEngine, FIXED_DT} from './core/sim-engine.js';
import {createBattlefield} from './render/battlefield.js';
import {mountField} from './ui/field.js';
import {chooseArchive} from './ui/archives.js';
import {sessionStore} from './bridge/session-store.js';
import {fieldHost} from './bridge/field-host.js';
import {installMCP,connectMCP} from './bridge/mcp-channel.js';
import {createDutyController} from './bridge/duty-controller.js';

async function read(url) {
  const result = await fetch(url);
  if (!result.ok) throw new Error('无法读取校园档案：' + url);
  return result.json();
}

async function start() {
  const registration = new URL('/ember-campus/data/maps/r277_south.json', location.href);
  const config = await read(registration);
  const {manifest, buildings} = config.source;
  const [world,volumes,factions,events] = await Promise.all([
    read('/'+manifest), read('/'+buildings),
    read('/ember-campus/data/factions.json'), read('/ember-campus/data/events.json')
  ]);
  const requested = new URLSearchParams(location.search).get('faction');
  const playerFactionId = Object.hasOwn(factions.factions,requested) ? requested : config.mvp.defaultFactionId;
  const loadMap = playerFactionId=>MapLoader.load(config,world,volumes,{factions,events,playerFactionId});
  const shelf = sessionStore({
    getItem:key=>localStorage.getItem(key),
    setItem:(key,value)=>localStorage.setItem(key,value)
  },loadMap);
  const continued = await chooseArchive(shelf,factions.factions);
  const map = continued?.map ?? loadMap(playerFactionId);
  const sim = continued?.engine ?? new SimEngine({map, seed:1, localRival:true});
  const {factionId} = map.spawns.find(p => map.factions[p.factionId].type === 'human');
  const snapshot = () => sim.snapshot(factionId);
  let current = snapshot(), previous = current;
  const squad = Object.values(current.entities.units).filter(u=>u.factionId===factionId);
  const actor = squad.find(u=>u.kind==='vanguard' && u.hp>0) ?? squad.find(u=>u.hp>0) ?? squad[0];
  const view = await createBattlefield(document.querySelector('#world'),
    new URL(map.sceneGeometry,registration), map.nav, actor);
  const submit=({factionId,type,payload,actorId})=>sim.submit(factionId,type,payload,actorId);
  const host=fieldHost(shelf,sim);
  function connect() {
    const {port1,port2}=new MessageChannel();
    return connectMCP(port2,installMCP(sim,port1,factionId));
  }
  const client=createDutyController({connect,factionId,matchId:current.meta.matchId});
  const hud = mountField(view,current,actor,map.nav,factions.factions,submit,{client,host});
  view.draw(previous,current,1,hud.selected());
  document.querySelector('#loading').hidden = true;
  document.querySelector('#hud').hidden = false;

  hud.paint();
  let previousTime = performance.now(), accumulator = 0;
  function frame(time) {
    const elapsed = Math.max(0, Math.min(.25,(time-previousTime)/1000));
    previousTime = time;
    accumulator += elapsed;
    while (accumulator >= FIXED_DT) {
      const {results} = sim.step(FIXED_DT);
      previous = current;
      current = snapshot();
      hud.project(current,results.filter(result=>result.factionId===factionId));
      accumulator -= FIXED_DT;
    }
    hud.pan(elapsed);
    view.draw(previous,current,accumulator/FIXED_DT,hud.selected());
    hud.paint();
    requestAnimationFrame(frame);
  }
  document.addEventListener('visibilitychange', () => {
    previousTime = performance.now();
    accumulator = 0;
  });
  window.addEventListener('pagehide',event=>{
    if(event.persisted) client.cancel();
    else client.close();
    host.leave();
  });
  requestAnimationFrame(frame);
}

start().catch(error => {
  document.querySelector('#loading').textContent = '校园联络中断，请重新接入。';
  console.error(error);
});
