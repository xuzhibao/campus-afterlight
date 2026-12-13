import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {TILED_ID,tiledNavClass,tiledLineClear,prepareTiledWorld,pixelFromWorld} from '../src/ember/tiled-campus.js';
import {NORTH_KEY,NORTH_ROAD,verifyNorthRoad,seedNorth,fitsNorthSlot,northLegs,northPlace,northContext,northAction,northPower,northView,makeNorthClock,validNorth} from '../src/ember/north-watch.js';
import {tiledRegisterFolio,latestRegisterReceipt} from '../src/ember/tiled-building-register.js';
import {northCard,northGuardReadout} from '../src/ember/north-watch-ui.js';
import {NORTH_FRAMES,northSheetReport,northSheetPosition} from '../src/ember/north-watch-map.js';
import {takeTiledArchive} from '../src/ember/tiled-archive-handoff.js';

const json=s=>JSON.parse(readFileSync(new URL('../public/ember-campus/tiled-r277/'+s+'.json',import.meta.url)));
const world=prepareTiledWorld(json('r277-world'),json('buildings'),json('game-bindings'));
const nav=world.nav, [A,F,B,D,C]=NORTH_ROAD;
const raw=s=>JSON.parse(JSON.stringify(s));
const worldAt=p=>({mapId:TILED_ID,version:3,rpg:{version:2},player:{x:p.x,z:p.z},pz:{dayNumber:7,clockMinutes:1133.24},bag:[{type:'battery',qty:2}],containers:[],logs:[],options:{},layouts:{}});
const position=(s,p)=>{s.player.x=p.x;s.player.z=p.z;};
const here=(s,extra={})=>northContext(s,nav,{outdoor:true,hp:86,...extra});
const read=s=>northView(s.northWatch,here(s));
const act=(s,k='field',commit=()=>true)=>northAction(s,here(s),k,commit);
const live=(s,frames,f)=>{
 const clock=makeNorthClock();
 for(let i=0;i<frames;i++){
  const text=clock(s,nav,here(s),.05);
  if(f)f(i,text);
 }
 assert.equal(validNorth(s.northWatch),true);
};
function occupied(){
 const s=seedNorth(worldAt(A));
 position(s,B);live(s,30);assert.ok(act(s));return s;
}
function powered(){
 const s=occupied();
 assert.ok(act(s,'dispatch'));position(s,C);live(s,344);
 assert.ok(northPower(s.northWatch));return s;
}

test('the four authored surfaces bind an independent escort, not a public pin or another door',()=>{
 assert.ok(verifyNorthRoad(world));
 assert.equal(verifyNorthRoad({...world,manifest:{authoredObjects:[]}}),false);
 assert.deepEqual(world.tactical.map(p=>p.id),[351,352,353,354,355,356]);
 assert.equal(nav.grid.length,10560);
 assert.ok(!world.getBuilding('r277-visual-teaching-north-front-1').playableInterior);
 assert.deepEqual(NORTH_ROAD.map(q=>northPlace(nav,q)),['中央广场','中央广场','中央配电枢纽','北楼前坪','北教学楼 · 南侧']);
 assert.equal(northPlace(nav,world.point(352)),'');
 assert.deepEqual(northLegs(A,B),[F,B]);
 assert.deepEqual(northLegs(B,A),[F,A]);
 assert.deepEqual(northLegs(C,A),[D,B,F,A]);
 assert.deepEqual(northLegs(F,B),[B]);
 assert.deepEqual(northLegs({x:A.x,z:A.z-3},B),[F,B]);
 assert.deepEqual(northLegs(C,B),[D,B]);
 const sprites=json('sprites').sprites;
 const clearance=p=>{
  const [x,y]=pixelFromWorld(p.x,p.z);
  return sprites.filter(({pixelRect:[u,v,w,h]})=>x>=u-6&&x<u+w+6&&y>=v-6&&y<v+h+6).map(q=>q.id);
 };
 for(const [i,q] of NORTH_ROAD.entries())if(i){
  const a=NORTH_ROAD[i-1];assert.ok(tiledLineClear(nav,[a.x,a.z],[q.x,q.z],true));
  for(let j=0;j<=160;j++)assert.deepEqual(clearance({x:a.x+j*(q.x-a.x)/160,z:a.z+j*(q.z-a.z)/160}),[]);
 }
});
test('entrance and surrender need boots on B, a full stay and E; a work order costs three exactly once',()=>{
 const s=seedNorth(worldAt(world.point(351)));
 assert.equal(s.player.x,A.x);assert.equal(s.player.z,A.z);
 assert.equal(act(s),false);assert.equal(act(s,'dispatch'),false);
 position(s,B);live(s,29);assert.equal(act(s),false);
 position(s,A);live(s,1);assert.equal(s.northWatch.hold,0);
 position(s,B);live(s,30);assert.equal(s.northWatch.owner,'bureau');
 assert.equal(act(s,'dispatch'),false);
 for(const extra of [{hp:0},{outdoor:false}]){
  assert.equal(northAction(s,here(s,extra),'field',()=>true),false);
 }
 s.pz.knockoutPending={};assert.equal(act(s),false);delete s.pz.knockoutPending;
 const old=raw(s);
 assert.equal(act(s,'field',()=>false),false);assert.deepEqual(s,old);
 assert.ok(act(s));assert.equal(act(s),false);assert.equal(northPower(s.northWatch),false);
 const captured=raw(s);
 assert.equal(act(s,'dispatch',()=>false),false);assert.deepEqual(s,captured);
 assert.throws(()=>act(s,'dispatch',()=>{throw Error('quota');}),/quota/);assert.deepEqual(s,captured);
 assert.ok(act(s,'dispatch'));assert.equal(act(s,'dispatch'),false);assert.equal(s.northWatch.stock,9);
 assert.equal(s.gridService,undefined);assert.equal(s.westWatch,undefined);assert.deepEqual(s.bag,old.bag);
});
test('the engineer really crosses A / F / B / D while the hero moves; reaching C never supplies power',()=>{
 const s=occupied(),trace=[];
 assert.ok(act(s,'dispatch'));
 const start=raw(s);
 let connected=0;
 live(s,360,(i,event)=>{
  if(i<=110)s.player.z=B.z+(C.z-B.z)*i/110;
  const view=read(s),tech=view.units.find(u=>u.role==='engineer');
  trace.push(tech);
  assert.equal(tiledNavClass(nav,tech.x,tech.z),0);
  if(i===110){assert.ok(tech.moving);assert.equal(view.phase,'build');assert.equal(act(s),false);}
  if(view.circuit.connected){assert.ok(Math.hypot(tech.x-D.x,tech.z-D.z)<1e-6);assert.equal(tech.moving,false);}
  if(event?.includes('六扇窗'))connected++;
 });
 for(const stop of [F,B,D])assert.ok(trace.some(t=>Math.hypot(t.x-stop.x,t.z-stop.z)<.24));
 assert.equal(connected,1);
 assert.equal(read(s).phase,'ready');assert.equal(s.northWatch.escort,null);
 assert.equal(s.northWatch.receipt,null);
 const slept=raw(start);makeNorthClock()(slept,nav,here(slept),86400);
 assert.equal(slept.northWatch.order.tick,2);
 assert.equal(act(s,'dispatch'),false);
});
test('patrol steals an unguarded site; dark stops the party across reload; recovery and arrival give a single B receipt',()=>{
 let s=powered();
 assert.ok(act(s));assert.equal(act(s),false);assert.equal(read(s).phase,'defend');
 const seen=read(s).units.find(u=>u.role==='inspector');
 assert.ok(seen.moving);
 assert.ok(Math.hypot(seen.x-F.x,seen.z-F.z)>3.6);
 assert.equal(tiledNavClass(nav,seen.x,seen.z),0);
 const trace=[];live(s,123,()=>trace.push(read(s).units.find(u=>u.role==='inspector')));
 assert.ok(trace.every((u,i)=>!i||Math.hypot(u.x-B.x,u.z-B.z)<=Math.hypot(trace[i-1].x-B.x,trace[i-1].z-B.z)+1e-8));
 assert.equal(s.northWatch.raid,'lost');assert.equal(northPower(s.northWatch),false);
 const halted=read(s).units.find(u=>u.role==='evacuation');assert.ok(halted.z>C.z&&halted.z<B.z);assert.equal(halted.moving,false);
 assert.equal(act(s),false);s=raw(s);live(s,180);
 assert.deepEqual(read(s).units.find(u=>u.role==='evacuation'),halted);
 position(s,B);live(s,30);assert.ok(act(s));assert.equal(read(s).phase,'repair');
 live(s,45);assert.equal(northPower(s.northWatch),false);
 assert.deepEqual(read(s).units.find(u=>u.role==='evacuation'),halted);
 live(s,1);assert.equal(northPower(s.northWatch),true);
 assert.ok(Math.abs(read(s).units.find(u=>u.role==='evacuation').z-halted.z)<.2);
 position(s,A);assert.equal(act(s),false);assert.equal(latestRegisterReceipt(s),null);
 live(s,425);assert.equal(read(s).phase,'sign');
 assert.equal(act(s,'field',()=>false),false);assert.equal(latestRegisterReceipt(s),null);
 assert.ok(act(s));s=raw(s);assert.equal(read(s).phase,'filed');assert.equal(s.northWatch.stock,9);
 for(let i=0;i<10;i++)assert.equal(act(s),false);
 assert.equal(latestRegisterReceipt(s),'north');
 assert.deepEqual(tiledRegisterFolio([],s).receipts,[['north','北楼归灯','北楼全员归队 · 南廊两人已回公告栏前场']]);
 assert.equal(s.gridService,undefined);assert.equal(s.westWatch,undefined);
});
test('a hero reaching B before the walking inspector keeps all six windows on and the evacuees moving',()=>{
 const s=powered();assert.ok(act(s));
 let last=s.northWatch.escort;
 live(s,160,i=>{
  if(i<99)s.player.z=C.z+(B.z-C.z)*(i+1)/99;
  assert.ok(read(s).circuit.connected);
  assert.equal(s.northWatch.escort,++last);
 });
 assert.equal(s.northWatch.raid,'clear');assert.equal(s.northWatch.owner,'campus');
 assert.equal(read(s).phase,'escort');
});
test('unseen ownership changes cannot be detected via camera, register or rendered projection',()=>{
 const s=occupied();position(s,world.start);
 const hidden=raw(s);hidden.northWatch.owner='bureau';hidden.northWatch.raid='guard';
 assert.equal(here(s).live,false);assert.equal(read(s).phase,'away');
 assert.deepEqual(read(s),read(hidden));assert.deepEqual(tiledRegisterFolio([],s),tiledRegisterFolio([],hidden));
 assert.equal(act(s,'dispatch'),false);
 position(s,B);position(hidden,B);assert.notEqual(read(s).phase,read(hidden).phase);
});
test('the two R277 ledgers cannot adopt each other or replace legacy/RUN/RESULT; handoff preserves the exact route',()=>{
 const s=powered();assert.ok(act(s));live(s,53);
 const main='ember-campus-r277-v1',west=worldAt(world.start),ledger=new Map([[main,JSON.stringify(west)],['ember-campus-project-v1','legacy'],[main+'-dungeon-run-v1','run'],[main+'-dungeon-result-v1','result']]);
 const before=[...ledger],storage={getItem:key=>ledger.get(key)??null,setItem:(k,v)=>ledger.set(k,v)};
 assert.throws(()=>takeTiledArchive(storage,main,ledger.get(main),{fresh:s}));
 assert.throws(()=>takeTiledArchive(storage,NORTH_KEY,null,{fresh:west}));
 assert.equal(fitsNorthSlot(west,true),false);assert.equal(fitsNorthSlot(s,false),false);
 const a=takeTiledArchive(storage,NORTH_KEY,null,{fresh:s});
 const b=takeTiledArchive(storage,NORTH_KEY,a.raw);
 assert.notEqual(a.epoch,b.epoch);assert.deepEqual(JSON.parse(b.raw).northWatch,s.northWatch);
 assert.deepEqual([...ledger].slice(0,4),before);
 const fake=raw(s);fake.northWatch.receipt={day:7,minute:1};
 assert.equal(validNorth(fake.northWatch),false);
 fake.northWatch.receipt=null;fake.northWatch.stock=12;
 assert.equal(validNorth(fake.northWatch),false);
 assert.equal(fitsNorthSlot({...s,mapId:'legacy'},true),false);
});

test('the south corridor warns before E; walking time and patrol arrival are separate readings',()=>{
 const s=powered(),button={},title={},detail={},panes={};
 const fields={'.qt-title':title,'.qt-desc':detail,'[data-north-go]':button,'[data-north-lights] b':panes};
 const card={dataset:{},querySelector:key=>fields[key]};
 const el={querySelector:()=>card,classList:{remove(){}}};
 const paint=()=>northCard(el,read(s),s.player,{});
 paint();assert.match(detail.textContent,/接到两人立刻回防枢纽/);
 assert.equal(button.textContent,'接应 [E]');
 assert.ok(act(s));paint();
 assert.match(detail.textContent,/巡员还有 6 秒抵达/);
 assert.equal(button.textContent,'回防枢纽 · 约 5 秒');
 position(s,D);paint();assert.equal(button.textContent,'回防枢纽 · 约 3 秒');
 position(s,B);paint();assert.ok(button.hidden);assert.equal(title.textContent,'守住铜盖');
});

test('at the south corridor the tag confirms arrival without claiming power or calling for a second walk',()=>{
 const s=occupied();
 assert.ok(act(s,'dispatch'));assert.equal(read(s).title,'先去北楼南廊');
 position(s,C);live(s,105);
 const waiting=read(s);assert.equal(waiting.title,'已到南廊 · 等待送电');
 assert.equal(waiting.atSite,true);assert.equal(waiting.action,'');assert.equal(waiting.circuit.connected,false);
 assert.match(waiting.detail,/工程班行进中/);assert.equal(act(s),false);
 position(s,D);assert.equal(read(s).title,'先去北楼南廊');
 position(s,C);live(s,240);assert.equal(read(s).phase,'ready');assert.equal(read(s).action,'接应');
});

test('the first light notice asks for E only at the south corridor, once per circuit',()=>{
 for(const [point,notice] of [[B,'北楼六扇窗亮了。去南廊接人。'],[C,'北楼六扇窗亮了。按 [E] 接应两人。']]){
  const s=occupied(),notices=[];
  assert.ok(act(s,'dispatch'));position(s,point);
  live(s,360,(_,text)=>{if(text)notices.push(text);});
  assert.deepEqual(notices,[notice]);
  assert.equal(!!act(s),point===C);
 }
});

test('M pairs observed arrival with the actual return, then clears both numbers on holding or loss',()=>{
 const s=powered();
 const pair=()=>northGuardReadout(read(s),s.player);
 assert.equal(pair(),null);
 assert.ok(act(s));
 assert.deepEqual(pair(),{arrival:'巡员 6 秒抵达',response:'回防枢纽 · 约 5 秒'});
 live(s,19);assert.equal(s.northWatch.rival,97);
 assert.deepEqual(pair(),{arrival:'巡员 5 秒抵达',response:'回防枢纽 · 约 5 秒'});
 position(s,D);assert.equal(pair().response,'回防枢纽 · 约 3 秒');
 position(s,B);assert.equal(pair().response,'守住铜盖');
 const hold=raw(s);
 live(hold,97);assert.equal(read(hold).phase,'escort');
 assert.equal(northGuardReadout(read(hold),hold.player),null);
 position(s,C);live(s,96);assert.equal(pair().arrival,'巡员 1 秒抵达');
 live(s,1,(_,message)=>assert.equal(message,'枢纽失守！北楼断电，队伍停步。'));
 assert.equal(pair(),null);assert.equal(northSheetReport(read(s)).line,'撤离队停步');
 position(s,B);live(s,30);assert.ok(act(s));assert.equal(pair(),null);
 live(s,46);assert.equal(pair(),null);assert.equal(northSheetReport(read(s)).line,'护送返程');
});

test('the chart cannot time an unseen patrol or a remembered grid from live state',()=>{
 const s=powered();assert.ok(act(s));
 const ctx=here(s);
 for(const sight of [{...ctx,live:false,sees:()=>false},{...ctx,sees:()=>false}]){
  const blind=northView(s.northWatch,sight);
  const later=northView({...s.northWatch,rival:1},sight);
  assert.deepEqual(blind,later);
  assert.equal(northGuardReadout(blind,s.player),null);
  assert.equal(northGuardReadout(later,s.player),null);
 }
});

test('observing local and campus sheets at equal simulation ticks changes neither the order nor the contest',()=>{
 for(const guard of [false,true]){
  const open=powered();assert.ok(act(open));
  const closed=raw(open);
  const advance=makeNorthClock(),control=makeNorthClock();
  for(let k=0;k<124;k++){
   if(guard&&k===95){position(open,B);position(closed,B);}
   const view=read(open);
   for(const frame of [NORTH_FRAMES.local,NORTH_FRAMES.campus,NORTH_FRAMES.local]){
    northSheetPosition(frame,open.player);northSheetReport(view);
    assert.deepEqual(northGuardReadout(view,open.player),northGuardReadout(read(closed),closed.player));
   }
   assert.equal(advance(open,nav,here(open),.05),control(closed,nav,here(closed),.05));
   assert.deepEqual(open,closed);
  }
  assert.equal(open.northWatch.stock,9);
  assert.equal(open.northWatch.raid,guard?'clear':'lost');
  assert.equal(open.northWatch.escort,guard?124:115);
 }
});
