import {applyDungeonLoadout} from './rpg-dungeon-loadout.js';
import {RUN_KEY,RESULT_KEY,readJSON,writeJSON} from './mud-storage.js';
export function createDungeonBridge(){
  const enabled=new URLSearchParams(location.search).get('expedition')==='1';
  const run=enabled?readJSON(localStorage,RUN_KEY):null;
  if(!run?.token)return {update(){},prepare(){}};
  let settled=false,lastState=null;
  function settle(state){if(settled||!state)return;settled=writeJSON(localStorage,RESULT_KEY,{token:run.token,won:state.phase==='won',kills:state.kills,time:state.time});}
  const back=document.createElement('button');back.textContent='撤离并返回主城';back.className='secondary';back.style.cssText='position:absolute;top:90px;left:50%;transform:translateX(-50%);z-index:24;background:#22342cee;padding:10px 16px;min-height:44px';back.onclick=()=>{settle(lastState);location.assign('/');};document.getElementById('app').appendChild(back);
  return {prepare(simulation){return applyDungeonLoadout(simulation,run);},update(state){lastState=state;if(['won','dead'].includes(state.phase)){settle(state);const content=document.getElementById('dialog-content');if(content&&!content.querySelector('[data-rpg-return]')){const button=document.createElement('button');button.dataset.rpgReturn='true';button.className='primary';button.style.marginTop='16px';button.textContent='返回校园主城 · 结算远征';button.onclick=()=>location.assign('/');content.appendChild(button);}}}};
}
