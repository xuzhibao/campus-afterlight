import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MapLoader} from '../src/ember/core/map-loader.js';
import {SimEngine,FIXED_DT} from '../src/ember/core/sim-engine.js';
import {encodeSession} from '../src/ember/core/persistence.js';
import {createMcpAdapter} from '../src/ember/core/mcp-adapter.js';
import {previewDefense} from '../src/ember/core/defense-preview.js';
import {worldFromPixel} from '../src/ember/tiled-campus.js';

const read=key=>JSON.parse(readFileSync(new URL('../public/'+key,import.meta.url)));
const base='ember-campus/data/',cfg=read(base+'maps/r277_south.json');
const area=read(cfg.source.manifest),buildings=read(cfg.source.buildings);
const factions=read(base+'factions.json'),events=read(base+'events.json');
const pads={ironhearth:[1488,1520],freeband:[1184,912]};
const at=(id,n=0)=>{const [px,py]=pads[id],[x,z]=worldFromPixel(px,py+n*16);return {x,z};};
function field(id,text) {
  const map=MapLoader.load(cfg,area,buildings,{factions,events,playerFactionId:id});
  const engine=text?SimEngine.importSession(text,{map,localRival:true}).engine:new SimEngine({map,seed:2042,localRival:true});
  assert.ok(engine);
  const client=createMcpAdapter(engine,id), call=client.callTool;
  const get=k=>client.readResource('ember://'+k+'/'+id).data;
  const frame=()=>engine.snapshot(id);
  const log=()=>get('event-log').entries;
  const row=seq=>log().find(e=>e.seq===seq);
  const ledger=()=>frame().factions[id].resources;
  const put=(type,payload)=>engine.submit(id,type,payload);
  const ask=(text='请在前哨部署守路炮塔')=>put('SEND_TEAM_CHAT',{text,targetAgentId:'adjutant'}).seq;
  const build=(requestSeq,n=0)=>call('build_blueprint',{requestSeq,blueprintId:'turret',
    pos:at(id,n),rotation:0,engineerId:id+'-engineer'});
  const dispatch=requestSeq=>call('dispatch_squad',{requestSeq,unitIds:[id+'-vanguard'],order:'capture',targetId:'teaching-corridor'});
  const reply=(requestSeq,text,alert=false)=>call('send_team_chat',{requestSeq,text,...(alert?{alert}: {})});
  function step(n=1) {
    let receipt;
    for(let i=0;i<n;i++) receipt=engine.step(FIXED_DT);
    return receipt.results.filter(r=>r.factionId===id);
  }
  return {id,map,engine,get,call,log,row,frame,ledger,put,ask,build,dispatch,reply,step};
}

for(const id of Object.keys(pads)) {
  test(id+': real pending field order and reply survive the save boundary; exactly one crew and material debit',()=>{
    const f=field(id),req=f.ask();
    assert.equal(f.build(req).code,'STALE_REQUEST');
    assert.ok(f.step()[0].ok);
    const ticket=f.build(req);
    assert.deepEqual(ticket,{ok:true,seq:2,tick:2});
    assert.deepEqual(f.build(req),ticket);
    assert.equal(f.dispatch(req).code,'REQUEST_USED');
    assert.equal(f.reply(req,'提前报功').code,'AWAIT_SETTLEMENT');
    assert.equal(f.ledger().scrap,180);
    assert.deepEqual(f.row(req).dispatch,{seq:2,tick:2,type:'BUILD_BLUEPRINT',status:'pending'});
    assert.deepEqual(f.frame().factions[id].eventLog[0].dispatch,f.row(req).dispatch);
    const sealed=f.engine.freezeSession(),r=field(id,sealed);
    assert.equal(r.engine.queue.size,1);
    r.step(87);
    assert.deepEqual(r.build(req),ticket);
    assert.equal(r.engine.exportSession(),sealed);
    for (const field of [f,r]) {
      assert.ok(field.put('SET_PAUSED',{paused:false}).ok);
      const [resume,placed]=field.step();
      assert.ok(resume.ok && placed.ok);
      const slip=field.row(req).dispatch;
      assert.equal(slip.status,'accepted');
      assert.equal(slip.seq,ticket.seq);
      assert.equal(slip.structureId,placed.structureId);
      assert.deepEqual(slip.spent,placed.spent);
      assert.deepEqual(slip.pos,at(id));
      assert.equal(field.ledger().scrap,140);
      assert.equal(field.ledger().powerUsed,10);
      assert.equal(field.row(ticket.seq).requestSeq,req);
      assert.deepEqual(field.build(req),ticket);
      const answer=field.reply(req,'已交工程班，建材支出四十。');
      assert.ok(answer.ok);
      assert.deepEqual(field.reply(req,'已交工程班，建材支出四十。'),answer);
      assert.equal(field.row(req).reply.status,'pending');
    }
    assert.equal(f.engine.exportSession(),r.engine.exportSession());
    const continued=field(id,r.engine.exportSession());
    for (const game of [f,continued]) {
      assert.equal(game.engine.queue.size,1);
      game.step(58);
      assert.equal(game.row(req).reply.status,'accepted');
      assert.equal(game.ledger().powerUsed,10);
      game.step();
      assert.equal(game.ledger().powerUsed,35);
      assert.equal(game.ledger().scrap,140);
      const receipt=game.row(req).dispatch;
      assert.equal(game.log().at(-1).structureId,receipt.structureId);
      assert.equal(game.log().at(-1).type,'COMMISSIONED');
      assert.equal(game.frame().entities.structures[receipt.structureId].powered,true);
      assert.deepEqual(game.build(req),ticket);
      assert.equal(game.engine.queue.size,0);
      const other=Object.keys(pads).find(k=>k!==id);
      assert.equal(game.engine.snapshot(other).factions[id],undefined);
    }
    assert.equal(f.engine.exportSession(),continued.engine.exportSession());
  });

  test(id+': simultaneous paid plans, rejected builder, reassignment and stale requests cannot be submitted twice',()=>{
    const f=field(id),a=f.ask(),b=f.ask();
    f.step();
    const first=f.build(a,0),second=f.build(b,1);
    assert.ok(first.ok && second.ok);
    assert.equal(f.engine.queue.size,2);
    const [accepted,denied]=f.step();
    assert.ok(accepted.ok);
    assert.equal(denied.code,'NO_ENGINEER');
    const failure=f.row(b).dispatch;
    assert.equal(failure.status,'rejected');
    assert.equal(failure.code,denied.code);
    assert.equal(failure.message,denied.message);
    assert.equal(failure.structureId,undefined);
    assert.equal(failure.spent,undefined);
    assert.equal(f.ledger().scrap,140);
    f.step(60);
    const loaded=field(id,f.engine.exportSession());
    assert.deepEqual(loaded.build(b,1),second);
    assert.deepEqual(loaded.build(a),first);
    assert.equal(loaded.engine.queue.size,0);
    const order=loaded.ask('护卫接管走廊');
    loaded.step();
    const issued=loaded.dispatch(order);
    assert.ok(issued.ok);
    assert.deepEqual(loaded.dispatch(order),issued);
    assert.ok(loaded.step()[0].ok);
    assert.equal(loaded.row(order).dispatch.status,'accepted');
    assert.equal(loaded.frame().entities.units[id+'-vanguard'].orders[0].order,'capture');
    for(let i=0;i<41;i++) assert.ok(loaded.put('SEND_TEAM_CHAT',{text:'值守记录 '+i}).ok);
    loaded.step();
    assert.equal(loaded.log().length,40);
    assert.equal(loaded.build(a).code,'STALE_REQUEST');
    assert.equal(loaded.engine.queue.size,0);
    assert.equal(loaded.ledger().scrap,140);
  });

  test(id+': commissioning budget is checked again after a same-tick player reallocation, without removing manual override',()=>{
    const f=field(id);
    assert.ok(f.put('ALLOCATE_BEACON',{lifeSupport:20,overdrive:70,beacon:10}).ok);
    for (let i=0;i<2;i++) {
      assert.ok(f.put('BUILD_BLUEPRINT',{blueprintId:'turret',pos:at(id,i),rotation:0}).ok);
      f.step(50);
    }
    f.step(499);
    const req=f.ask();
    f.step();
    assert.equal(f.frame().meta.tick,600);
    const preview=previewDefense(f.get('tactical-state'),f.get('blueprints'),'turret',at(id,2));
    assert.ok(preview.ok);
    assert.equal(preview.forecast.powerProduced,100);
    assert.ok(f.put('ALLOCATE_BEACON',{lifeSupport:20,overdrive:60,beacon:20}).ok);
    assert.ok(f.build(req,2).ok);
    const [adjusted,blocked]=f.step();
    assert.ok(adjusted.ok);
    assert.equal(blocked.code,'NO_POWER');
    assert.deepEqual(blocked.missing,{power:5});
    assert.equal(f.row(req).dispatch.status,'rejected');
    assert.deepEqual(f.row(req).dispatch.missing,blocked.missing);
    assert.equal(f.ledger().scrap,100);
    assert.equal(f.ledger().powerUsed,60);
    const reply=f.reply(req,'电力缺 5，请接管配电枢纽。',true);
    assert.ok(reply.ok);
    assert.ok(f.step()[0].ok);
    assert.equal(f.row(reply.seq).targetAgentId,'player');
    assert.equal(f.row(reply.seq).kind,'alert');
    assert.equal(f.row(req).reply.status,'accepted');
    assert.ok(f.put('BUILD_BLUEPRINT',{blueprintId:'turret',pos:at(id,2),rotation:0}).ok);
    f.step(60);
    assert.equal(f.ledger().scrap,60);
    assert.equal(f.ledger().powerUsed,85);
  });
}

test('only an acknowledged player-to-adjutant message can anchor a dispatch or a classified alert',()=>{
  const f=field('ironhearth');
  const ordinary=f.put('SEND_TEAM_CHAT',{text:'普通频道'}).seq;
  const back=f.call('send_team_chat',{text:'副官回传'}).seq;
  const req=f.ask();
  f.step();
  for(const seq of [ordinary,back,0,-1,1.1,req+1,'3',null]) assert.equal(f.build(seq).ok,false);
  assert.equal(f.call('send_team_chat',{alert:true,text:'错误告警'}).ok,false);
  assert.equal(f.call('send_team_chat',{requestSeq:req,alert:'true',text:'错误告警'}).ok,false);
  assert.equal(f.engine.queue.size,0);
  const reply=f.reply(req,'请标出需要布防的区域。');
  assert.ok(reply.ok);
  assert.equal(f.build(req).code,'REQUEST_USED');
  f.step();
  assert.equal(f.row(reply.seq).kind,'report');
  assert.equal(f.build(req).code,'REQUEST_USED');
  assert.equal(f.engine.queue.size,0);
});

for(const id of Object.keys(pads)) {
  const manual=f=>f.put('UNIT_ORDER',{unitIds:[id+'-vanguard'],order:'capture',targetId:'teaching-corridor'});
  test(id+': the later human field order wins on either side of a paused save boundary',()=>{
    for(const humanLast of [true,false]) {
      const original=field(id);
      assert.ok(original.put('SET_PAUSED',{paused:true}).ok);
      original.step();
      if(!humanLast) assert.ok(manual(original).ok);
      const req=original.ask();
      if(humanLast) assert.ok(manual(original).ok);
      const frozen=original.engine.freezeSession(),restored=field(id,frozen);
      for(const f of [original,restored]) {
        assert.equal(f.frame().factions[id].pendingAdjutantSeq,req);
        assert.equal(f.engine.snapshot().factions[id].pendingAdjutantSeq,undefined);
        f.step(4);
        assert.equal(f.engine.exportSession(),frozen);
        assert.ok(f.put('SET_PAUSED',{paused:false}).ok);
        assert.equal(f.step().filter(r=>r.ok).length,3);
        assert.equal(f.frame().factions[id].pendingAdjutantSeq,undefined);
        assert.equal(f.row(req).superseded,humanLast?true:undefined);
        const reservation=f.build(req);
        assert.equal(reservation.ok,!humanLast);
        if(humanLast) assert.equal(reservation.code,'CANCELLED');
        f.step(60);
        assert.equal(f.ledger().scrap,humanLast?180:140);
        assert.equal(f.ledger().powerUsed,humanLast?10:35);
        assert.equal(f.frame().entities.units[id+'-vanguard'].orders[0].targetId,'teaching-corridor');
      }
      assert.equal(original.engine.exportSession(),restored.engine.exportSession());
      const after=field(id,restored.engine.exportSession());
      assert.deepEqual(after.build(req),original.build(req));
      assert.equal(after.engine.queue.size,0);
    }
  });

  test(id+': a manual takeover after the tool reserved a ticket prevents any debit in the same batch',()=>{
    const original=field(id),req=original.ask();
    original.step();
    const ticket=original.build(req);
    assert.ok(ticket.ok && manual(original).ok);
    const restored=field(id,original.engine.freezeSession());
    for(const f of [original,restored]) {
      f.put('SET_PAUSED',{paused:false});
      const [,held,player]=f.step();
      assert.equal(held.code,'CANCELLED');
      assert.ok(player.ok);
      assert.equal(f.row(req).superseded,true);
      assert.equal(f.row(req).dispatch.status,'rejected');
      assert.equal(f.row(req).dispatch.code,'CANCELLED');
      assert.deepEqual(f.build(req),ticket);
      assert.equal(f.engine.queue.size,0);
      assert.equal(f.ledger().scrap,180);
      assert.equal(f.ledger().powerUsed,10);
      assert.equal(f.reply(req,'接管前的迟报').code,'CANCELLED');
    }
    assert.equal(original.engine.exportSession(),restored.engine.exportSession());
  });
}

test('the archive signs real dispatch receipts, not a projection, duplicated tickets or a second material ledger',()=>{
  const id='ironhearth',f=field(id),req=f.ask();
  f.step();
  const ticket=f.build(req);
  f.step();
  assert.ok(f.reply(req,'主站工事开工。').ok);
  f.step();
  const sealed=f.engine.freezeSession(),{scenario}=JSON.parse(sealed);
  assert.equal(field(id,sealed).engine.exportSession(),sealed);
  const patches=[
    (l,s)=>s.factions[id].pendingAdjutantSeq=req,
    l=>l[0].dispatch={status:'accepted',seq:ticket.seq},
    l=>l[0].reply={status:'pending',seq:ticket.seq},
    l=>l[0].superseded=true,
    l=>l[0].kind='report',
    l=>l[0].targetAgentId='player',
    l=>l[1].requestSeq=ticket.seq,
    l=>l[1].structureId='freeband-supply',
    l=>l[1].spent.scrap--,
    l=>l[1].pos.z++,
    l=>l[2].tick=l[1].tick,
    l=>l[2].seq=l[1].seq,
    l=>l[2].targetAgentId='adjutant',
    l=>l[2].kind='player',
    (l,s)=>l.push({...l.at(-1),seq:s.meta.commands.lastSeq[id]}),
    (l,s)=>s.meta.commands.pending.push({seq:ticket.seq,tick:s.meta.tick+1,factionId:id,actorId:id+'-hero',
      type:'SEND_TEAM_CHAT',payload:{text:'迟报'}})
  ];
  for(const edit of patches) {
    const state=structuredClone(f.engine.snapshot());
    edit(state.factions[id].eventLog,state);
    const result=SimEngine.importSession(encodeSession(state,scenario,true),{map:f.map,localRival:true});
    assert.equal(result.code,'INVALID_SESSION',String(edit));
    assert.equal(f.engine.exportSession(),sealed);
  }
  // Forty real lines may legitimately retain the ticket after the source
  // has rolled away. It must survive archival without gaining new authority.
  f.put('SET_PAUSED',{paused:false});
  for(let i=0;i<38;i++) f.put('SEND_TEAM_CHAT',{text:'岗哨换班 '+i});
  f.step();
  assert.equal(f.log()[0].seq,ticket.seq);
  const restored=field(id,f.engine.exportSession());
  assert.equal(restored.build(req).code,'STALE_REQUEST');
  assert.equal(restored.engine.exportSession(),f.engine.exportSession());
});
