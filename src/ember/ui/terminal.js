import {element,get,key,write,disable,pressed} from './primitives.js';
import {pixelFromWorld} from '../tiled-campus.js';
import {MAX_TEAM_TEXT} from '../core/team-log.js';
import {teamRequest} from '../core/team-orders.js';
import {terminalLink} from './terminal-link.js';
import {defenseTicket} from './defense-desk.js';

const tags={player:'本队',report:'回报',alert:'警报',order:'已接令'};
const states={live:'已连接',waiting:'思考中',offline:'线路中断',late:'超时降级·本地托管',local:'本地托管'};

export function terminal({client,desk,frame,factionId,objective,request,radio,close,focus}) {
  const link=terminalLink(client,factionId);
  const panel=get('mcp-terminal'),status=get('mcp-status'),log=get('mcp-log');
  const input=get('mcp-input'),send=get('mcp-send'),defend=get('mcp-defense');
  const line=get('mcp-line'),duty=get('mcp-duty');
  const check=get('mcp-check'),dispatch=get('mcp-dispatch');
  let transmitting=false,switching=false,lastKey;
  input.maxLength=MAX_TEAM_TEXT;
  get('mcp-close').onclick=close;

  function row(entry) {
    const item=element('li',undefined,entry.kind);
    const directed=teamRequest(entry);
    if(directed) item.dataset.request=String(entry.seq);
    const label=entry.superseded?'布防收回':directed?'布防':tags[entry.kind];
    item.append(element('span',label),document.createTextNode(entry.text));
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
  function blocked(state) {
    if(switching) return '值守交接中，请等候回线。';
    if(transmitting || state.busy || state.status==='waiting') return '正在核对战况，请等候副官回报。';
    if(state.status==='offline' || state.status==='late') return '线路中断，请重新接通主线。';
    return '';
  }
  function updateChat() {
    const empty=input.value.trim()?'':'请先写明地点和工事，或派护卫前往据点。';
    disable(send,input.value.trim()?'':'请先填写本队电文。','只发报，不调动班组');
    disable(defend,blocked(client.state()) || (desk.queued()?'已排队，请继续战局等候接令。':empty),
      '让副官核对资源并派工。如：主站旁建一座守路炮塔');
  }
  function readout(snapshot) {
    const state=client.state(), local=state.mode==='local';
    const tag=state.status==='offline'?'offline':state.reason==='TIMEOUT' && local?'late':
      transmitting || switching || state.busy?'waiting':state.status;
    if(status.dataset.line!==tag) status.dataset.line=tag;
    write(status,states[tag]);
    write(line,local?'接主线':'切本地');
    pressed(line,local);
    const busy=switching || transmitting;
    disable(line,busy?'正在交接频道，请稍等。':local && state.busy?'本地正在值守，收到回报后可重联。':'',
      local?'重联主线，保留原有调令。':'关闭主线，将本席防务转交本地值守。');
    let slip=defenseTicket(snapshot,factionId);
    if(state.busy) slip={stage:'working',text:'副官核对中 · 手动指令优先'};
    if(desk.queued()) slip={stage:'queued',text:snapshot.meta.paused?'布防已排队 · 继续后交办':'布防已排队 · 等候接令'};
    const note=slip?.text??'回车发电文 · 点「请求布防」下令';
    const stage=slip?.stage??'ready';
    if(duty.dataset.stage!==stage) duty.dataset.stage=stage;
    if(duty.title!==note) duty.title=note;
    write(duty,note);
    return blocked(state);
  }
  const interrupted=()=>radio('频道回执中断，请查阅本队战报。');
  function outcome(result) {
    if(result.code==='CANCELLED') radio('改听指挥员调令，原布防计划已收回。');
    else if(result.code==='UNCONFIRMED') radio('暂未收到签报，请核对本队战报与现有工地。');
    else if(!result.ok && !result.reply && result.text) radio(result.text);
  }
  function project(results) {
    // Keep listening with the drawer folded. Only this step's successful
    // transmissions start a plan; repaint, focus and reconnect do not.
    if(results) desk.settle(results)?.then(outcome,interrupted);
    if(panel.hidden) return;
    const snapshot=frame(),entries=snapshot.factions[factionId].eventLog;
    const zone=objective(),title=zone.node?.name??zone.name;
    write(dispatch,'护卫 → '+title);
    const reason=readout(snapshot);
    const squad=Object.values(snapshot.entities.units).some(u=>u.factionId===factionId && u.kind==='vanguard' && u.hp>0);
    disable(check,reason,'核对本队资源、图册和战报');
    disable(dispatch,reason || (!squad?'护卫已离场，请回指挥台调派其他班组。':zone.ownerFactionId===factionId?'已由本队控制，请切换目标节点。':''),'派护卫接管'+title);
    updateChat();
    const id=JSON.stringify([entries.length,entries.at(-1)]);
    if(id===lastKey) return;
    lastKey=id;
    const pinned=log.scrollHeight-log.scrollTop-log.clientHeight<8;
    log.replaceChildren(...entries.map(row));
    if(!entries.length) log.append(element('li','值守电台 · 可下令「主站旁建一座守路炮塔」，副官核对建材和电力后派工。按回车只发报。','notice'));
    if(pinned) log.scrollTop=log.scrollHeight;
  }
  input.oninput=updateChat;
  function post(order) {
    const text=input.value;
    if(!text.trim() || (order && defend.disabled)) return;
    const result=request('SEND_TEAM_CHAT',order?{text,targetAgentId:'adjutant'}:{text});
    if(result.ok) input.value='';
    project();
    input.focus({preventScroll:true});
  }
  get('mcp-chat').onsubmit=event=>{event.preventDefault();post(false);};
  defend.onclick=()=>post(true);
  line.onclick=async()=>{
    if(line.disabled) return;
    switching=true;
    project();
    try {
      if(client.state().mode==='local') await client.reconnect();
      else await client.disconnect();
    } catch {interrupted();}
    switching=false;
    project();
  };
  async function issue(call) {
    if(blocked(client.state())) return;
    transmitting=true;
    project();
    try {
      const result=await call();
      if(!result.ok) radio(result.message);
      else if(frame().meta.paused) radio('调令已入队，继续后执行。');
    } catch {interrupted();}
    transmitting=false;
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
  link.ready.catch(interrupted);
  return {panel,project,open};
}
