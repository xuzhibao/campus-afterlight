import {MapLoader} from '../core/map-loader.js';
import {FIXED_DT} from '../core/sim-engine.js';
import {createRoomHost} from './room-host.js';

// One named same-origin authority serves the two windows. A room checkpoint
// is a separate record; the single-player archive never crosses this boundary.
const database=new Promise((resolve,reject)=>{
  const open=indexedDB.open('ember-campus:r277:v3:rooms',1);
  open.onupgradeneeded=()=>open.result.createObjectStore('rooms');
  open.onsuccess=()=>resolve(open.result);
  open.onerror=()=>reject(open.error);
});
async function transaction(id,record) {
  const db=await database;
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('rooms',record?'readwrite':'readonly');
    const table=tx.objectStore('rooms');
    const request=record ? table.put(record,id) : table.get(id);
    tx.oncomplete=()=>resolve(request.result);
    tx.onabort=()=>reject(tx.error);
  });
}
const read=path=>fetch('/'+path).then(response=>response.json());
async function registration() {
  const data='ember-campus/data/';
  const config=await read(data+'maps/r277_south.json');
  const [manifest,buildings,factions,events]=await Promise.all([
    read(config.source.manifest),read(config.source.buildings),read(data+'factions.json'),read(data+'events.json')
  ]);
  return {config,manifest,buildings,factions,events};
}
const files=registration();
async function loadMap(playerFactionId) {
  const {config,manifest,buildings,factions,events}=await files;
  if(!Object.hasOwn(factions.factions,playerFactionId)) return null;
  return MapLoader.load(config,manifest,buildings,{factions,events,playerFactionId});
}

const host=createRoomHost({loadMap,store:{read:transaction,write:transaction}});
self.onconnect=event=>host.attach(event.ports[0]);
setInterval(host.step,1000*FIXED_DT);
setInterval(host.heartbeat,2000);
setInterval(()=>host.checkpoint(),2000);
