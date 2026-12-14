import './seats.css';
import {get,write,disable,visible} from './primitives.js';
import {canReturn,openSolo,openTable} from '../bridge/seat-window.js';

export function offerRoom(factionId) {
  const create=get('seat-create');
  const resume=canReturn();
  write(create,resume?'返回双席':'双席约战');
  create.title=resume?'凭本窗口的席位重返对局。':'新开同浏览器双席对局。双方入席后开场。';
  create.onclick=()=>openTable(factionId);
  visible(create,true);
}

export function seatHall(message) {
  for(const id of ['world','loading','hud']) visible(get(id),false);
  visible(get('seat-hall'),true);
  write(get('seat-notice'),message);
  visible(get('seat-return'),canReturn());
  get('seat-return').onclick=()=>location.reload();
  get('seat-solo').onclick=openSolo;
}

export function seatPanel(room,frame,factionId,rosters) {
  const isHost=factionId===frame().meta.hostFactionId;
  const role=isHost?'房主':'客席';
  const rival=Object.keys(rosters).find(id=>id!==factionId);
  const control=get('deployment-panel'),label=get('seat-status');
  const invite=get('seat-invite'),away=get('seat-away');
  const memo=get('seat-brief');
  let busy=false,previous;
  get('hud').dataset.link='room';
  write(get('deployment').querySelector('.file-mark'),role);
  get('deployment').title='双席作战 · 查看值守与席位交接';
  write(control.querySelector('header strong'),'南校区 · 双席约战');
  write(get('seat-role'),role+' · '+rosters[factionId].name);
  visible(get('seat-records'),true);
  visible(label,true);
  visible(invite,isHost);
  label.onclick=()=>get('deployment').click();

  function project() {
    const state=frame(), {meta}=state;
    const online=meta.onlineSeats.includes(rival);
    const title=online?'对席在线':meta.started?'对席托管':'等待对席';
    disable(get('pause'),!isHost?'只有房主可以停表或继续。':meta.started?'':'两席到齐后开场。');
    write(label,role+' · '+title);
    label.title=meta.started?'查看席位 · 第 '+meta.tick+' 步':'点此打开约战席，邀请对方。';
    disable(invite,!isHost?'由房主邀请对席。':online?'对席已在场。':busy?'正在交接席位。':'',
      '在同一浏览器的新窗口中接入另一阵营。');
    if(control.hidden) return;
    write(get('seat-tick'),'第 '+meta.tick+' 步');
    write(get('seat-peer'),rosters[rival].name+' · '+title);
    const log=state.factions[factionId].eventLog,record=log.at(-1);
    const duty=log.findLast(e=>e.caretaker && e.type==='BUILD_BLUEPRINT' && e.kind==='order') ??
      log.findLast(e=>e.caretaker);
    visible(get('seat-watch'),duty);
    if(duty) write(get('seat-watch'),'托管班报 · 第 '+duty.tick+' 步 · '+duty.text);
    visible(get('seat-log'),!record || record!==duty);
    write(get('seat-log'),record?'本席战报 · '+record.text:'本席战报 · 班组待命');
    if(previous!==title) {
      previous=title;
      write(memo,online?'离席后由本地值守接手，重返即可下令。':
        meta.started?'对方离席，战局继续。双方离席后停表。':'邀请对席打开新窗口。两席到齐后开场。');
    }
  }

  invite.onclick=async()=>{
    if(invite.disabled) return;
    busy=true;
    project();
    write(memo,await room.invite());
    busy=false;
    project();
  };
  away.onclick=async()=>{
    if(away.disabled) return;
    disable(away,'正在交接值守。');
    const result=await room.depart();
    seatHall(!result.ok?result.message:result.frozen?'双方已离席，战局停表。重返时接续原进度。':
      '本席已交接。对方仍在场，战局继续。');
  };
  return {show:project,project};
}
