import {element,get,key,write,disable} from './primitives.js';
import {pixelFromWorld} from '../tiled-campus.js';
import {MAX_TEAM_TEXT} from '../core/team-log.js';
import {terminalLink} from './terminal-link.js';

const tags={player:'本队',report:'回报',alert:'警报',order:'已接令'};
const states={live:'已连接',waiting:'思考中',offline:'断连·沿用调令',late:'超时降级·沿用调令'};

export function terminal({client,frame,factionId,objective,request,radio,close,focus}) {
  const link=terminalLink(client,factionId);
  const panel=get('mcp-terminal'),status=get('mcp-status'),log=get('mcp-log');
  const input=get('mcp-input'),send=get('mcp-send');
  const check=get('mcp-check'),dispatch=get('mcp-dispatch');
  let state,lastKey;
  input.maxLength=MAX_TEAM_TEXT;
  get('mcp-close').onclick=close;

  function signal(value) {
    state=value;
    status.dataset.line=value;
    write(status,states[value]);
    status.title=value==='live'?'本队频道 · 手动调令':value==='waiting'?'等待本席回执':'本地班组继续执行原调令。';
  }
  const disconnected=e=>signal(e.code==='TIMEOUT'?'late':'offline');
  signal('waiting');
  link.ready.then(()=>signal('live'),disconnected);

  function row(entry) {
    const item=element('li',undefined,entry.kind);
    item.append(element('span',tags[entry.kind]),document.createTextNode(entry.text));
    if(entry.pos) {
      const {x,z}=entry.pos;
      const go=key(pixelFromWorld(x,z).map(Math.round).join('·'),()=>{
        close();
        focus({x,z});
      });
      go.title='定位至战报坐标';
      item.append(go);
    }
    return item;
  }
  function project() {
    if(panel.hidden) return;
    const snapshot=frame(),entries=snapshot.factions[factionId].eventLog;
    const zone=objective(),title=zone.node?.name??zone.name;
    write(dispatch,'护卫 → '+title);
    const reason=state==='live' ? '' : states[state];
    const squad=Object.values(snapshot.entities.units).some(u=>u.factionId===factionId && u.kind==='vanguard' && u.hp>0);
    disable(check,reason,'核对本队资源、图册和战报');
    disable(dispatch,reason || (!squad?'护卫已离场，请回指挥台调派其他班组。':zone.ownerFactionId===factionId?'已由本队控制，请切换目标节点。':''),'派护卫接管'+title);
    updateChat();
    const id=JSON.stringify([entries.length,entries.at(-1)]);
    if(id===lastKey) return;
    lastKey=id;
    const pinned=log.scrollHeight-log.scrollTop-log.clientHeight<8;
    log.replaceChildren(...entries.map(row));
    if(!entries.length) log.append(element('li','本队频道 · 手动调度。盘点物资，或派护卫接管当前节点。','notice'));
    if(pinned) log.scrollTop=log.scrollHeight;
  }
  function updateChat() {disable(send,input.value.trim()?'':'请先填写本队电文。');}
  input.oninput=updateChat;
  get('mcp-chat').onsubmit=event=>{
    event.preventDefault();
    if(!input.value.trim()) return;
    const result=request('SEND_TEAM_CHAT',{text:input.value,targetAgentId:'adjutant'});
    if(result.ok) input.value='';
    updateChat();
    input.focus();
  };
  async function issue(call) {
    if(state!=='live') return;
    signal('waiting');
    project();
    try {
      const result=await call();
      signal('live');
      if(!result.ok) radio(result.message);
      else if(frame().meta.paused) radio('调令已入队，继续后执行。');
    } catch(e) {disconnected(e);}
    project();
  }
  check.onclick=()=>issue(link.inventory);
  dispatch.onclick=()=>issue(()=>link.dispatch(objective().id));
  function open() {
    lastKey=undefined;
    project();
    log.scrollTop=log.scrollHeight;
    input.focus({preventScroll:true});
  }
  return {panel,project,open};
}
