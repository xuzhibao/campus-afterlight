import {EAST_DISTRIBUTION} from './tiled-grid-service.js';
import {MUD_WELCOME,MUD_DEPARTURE} from '../mud-engine.js';

// One minute boundary for the HUD, the survivor and the duty book.
export function formatPzClock(pz) {
  const mins = Math.floor(pz?.clockMinutes ?? (16 * 60 + 42)) % 1440;
  const hh = String(Math.floor(mins / 60)).padStart(2, '0');
  const mm = String(mins % 60).padStart(2, '0');
  const isNight = mins >= 20 * 60 || mins < 6 * 60;
  return { timeStr: `${hh}:${mm}`, isNight, dayNumber: pz?.dayNumber || 7 };
}

const onCampus=world=>world?.mapId===EAST_DISTRIBUTION.mapId;
const welcome='值守簿已启用。按 [M] 查阅巡察图，按 [T] 联络营地。';
const departure='回声门禁已开启。返校前暂停营地勤务。';
const wallTime=epoch=>new Date(epoch).toLocaleTimeString('zh-CN',{hour12:false});

export function campusStamp(world){
 const {dayNumber,timeStr}=formatPzClock(world.pz);
 return '第'+String(dayNumber).padStart(2,'0')+'日 '+timeStr;
}

// The role engine can outlive a clock object (handoff, resume, return).
// Keep its real-time ledger time; capture the separate shift stamp on write.
const receipts=new WeakMap();
export function campusLogbook(world){
 return onCampus(world)?{welcome,departure,stamp:()=>campusStamp(world),
  wrote:(result,row)=>receipts.set(result,row.text)}:null;
}

// A completed role action still sends its radio cue. Suppress only its own
// echo, never a second action with the same words in the same minute.
export function hasRoleEntry(result){
 return !!result?.ok&&!!result.message&&receipts.get(result)===result.message;
}

export function recordAction(world,text,error=false){
 const t=onCampus(world)?campusStamp(world):wallTime(Date.now());
 world.logs.unshift({t,text,error});
 if(world.logs.length>80)world.logs.length=80;
}

export function recordSurvival(world,text){
 if(!Array.isArray(world.logs))return;
 if(onCampus(world))recordAction(world,text);
 else world.logs.unshift({at:Date.now(),text});
}

// Historical HH:mm:ss / epoch values cannot reveal a survivor's minute.
// Keep them distinct, and adapt the old built-in notices only for display.
export function journalLine(world,entry,esc){
 const campus=onCampus(world),epoch=entry.time??entry.at;
 const recorded=entry.t||(Number.isFinite(epoch)?wallTime(epoch):'');
 const clock=campus&&!/^第\d+日 \d\d:\d\d$/.test(recorded)
  ?(recorded?'旧录 '+recorded:'旧录'):recorded;
 const text=campus&&entry.kind==='system'&&entry.text===MUD_WELCOME?welcome:
  campus&&entry.text===MUD_DEPARTURE?departure:entry.text;
 return '<div class="logentry'+(entry.kind==='danger'||entry.error?' warning':'')+'"><time>'+
  esc(clock)+'</time>'+esc(text)+'</div>';
}
