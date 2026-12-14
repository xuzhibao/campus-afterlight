import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MapLoader} from '../src/ember/core/map-loader.js';
import {SimEngine,FIXED_DT} from '../src/ember/core/sim-engine.js';
import {encodeSession,sessionInfo} from '../src/ember/core/persistence.js';
import {createMcpAdapter} from '../src/ember/core/mcp-adapter.js';
import {worldFromPixel} from '../src/ember/tiled-campus.js';

const read=k=>JSON.parse(readFileSync(new URL('../public/'+k,import.meta.url)));
const base='ember-campus/data/',cfg=read(base+'maps/r277_south.json');
const buildings=read(cfg.source.buildings),manifest=read(cfg.source.manifest);
const factions=read(base+'factions.json'),events=read(base+'events.json');
const ids=['ironhearth','freeband'];
const idOfOther=id=>ids.find(k=>k!==id);
const mapFor=playerFactionId=>MapLoader.load(cfg,manifest,buildings,{factions,events,playerFactionId});
const room=(map,matchId='教室-03')=>new SimEngine({map,seed:2042,humanSeats:true,matchId});
const boot=(map,text)=>SimEngine.importSession(text,{map,humanSeats:true,matchId:'教室-03'});
const join=(e,id)=>{
  const claim=e.claimSeat(id);
  assert.ok(claim.ok);
  assert.ok(Object.isFrozen(claim.lease));
  return claim.lease;
};
function run(e,n=1) {
  let last;
  for(let i=0;i<n;i++) last=e.step(FIXED_DT);
  return last;
}
function build(e,lease) {
  const [x,z]=worldFromPixel(...(lease.factionId==='ironhearth'?[1488,1520]:[1184,912]));
  return e.submitSeat(lease,'BUILD_BLUEPRINT',{blueprintId:'turret',rotation:0,pos:{x,z}});
}
const note=text=>({text,targetAgentId:'adjutant'});

for(const host of ids) {
  const guest=idOfOther(host);
  test(host+': host and guest share one clock, never an input capability or an opponent frame',()=>{
    const map=mapFor(host),sim=room(map);
    assert.equal(sim.frozen,true);
    assert.equal(sim.claimSeat('__proto__').ok,false);
    const a=join(sim,host);
    assert.equal(sim.claimSeat(host).code,'SEAT_OCCUPIED');
    assert.equal(run(sim,100).tick,0);
    const only=sim.seatSnapshot(a).frame;
    assert.ok(only.meta.frozen && !only.meta.started);
    assert.deepEqual(only.meta.onlineSeats,[host]);
    assert.deepEqual(Object.keys(only.factions),[host]);
    const b=join(sim,guest);
    assert.equal(sim.frozen,false);
    const {frame}=sim.seatSnapshot(b);
    assert.ok(frame.meta.humanSeats && frame.meta.started && !frame.meta.frozen);
    assert.equal(frame.factions[guest].type,'human');
    assert.deepEqual(Object.keys(frame.factions),[guest]);
    assert.equal(frame.meta.hostFactionId,host);
    assert.equal(frame.meta.commands,undefined);
    assert.equal(sim.submitSeat(b,'SET_PAUSED',{paused:true}).code,'NO_AUTHORITY');
    assert.equal(sim.submitSeat(b,'SEND_TEAM_CHAT',note('越席'),host+'-hero').code,'NOT_OWNER');
    assert.equal(sim.submit(host,'SEND_TEAM_CHAT',note('未持席')).code,'NO_AUTHORITY');
    const forged={seq:1,tick:1,factionId:guest,actorId:guest+'-hero',type:'SEND_TEAM_CHAT',payload:note('越席')};
    for(const result of [sim.enqueue(forged),sim.queue.enqueue(forged,b),sim.queue.enqueue(forged)]) {
      assert.equal(result.code,'NO_AUTHORITY');
    }
    assert.equal(sim.queue.size,0);
    for(const issuer of [a,b]) assert.deepEqual(build(sim,issuer),{ok:true,seq:1,tick:1});
    const orders=run(sim).results;
    assert.equal(orders.length,2);
    for(const r of orders) {
      assert.ok(r.ok);
      assert.equal(r.structureId,r.factionId+'-built-1');
      assert.equal(sim.snapshot(r.factionId).factions[r.factionId].resources.scrap,140);
    }
    assert.deepEqual(sim.releaseSeat(b),{ok:true,frozen:false});
    const b2=join(sim,guest);
    assert.equal(b2.generation,b.generation+1);
    for(const stale of [b,structuredClone(b2),join(room(map),guest),null,undefined]) {
      assert.equal(sim.seatSnapshot(stale).code,'STALE_SEAT');
      assert.equal(sim.releaseSeat(stale).code,'STALE_SEAT');
      assert.equal(sim.submitSeat(stale,'SEND_TEAM_CHAT',note('迟到电文')).code,'STALE_SEAT');
    }
    assert.equal(sim.submitSeat(b2,'SEND_TEAM_CHAT',note('已归队')).seq,2);
    assert.equal(run(sim,59).tick,60);
    for(const id of ids) {
      const view=sim.snapshot(id);
      assert.equal(view.factions[id].resources.scrap,140);
      assert.equal(view.factions[id].resources.powerUsed,35);
      assert.equal(view.entities.structures[id+'-built-1'].construction,undefined);
      assert.equal(view.factions[idOfOther(id)],undefined);
    }
  });

  test(host+': removing the last human freezes queued work and loaded archives retain no live credentials',()=>{
    const map=mapFor(host),sim=room(map),a=join(sim,host),b=join(sim,guest);
    assert.ok(build(sim,b).ok);
    run(sim,17);
    assert.ok(sim.submitSeat(a,'SET_PAUSED',{paused:true}).ok);
    const queued=sim.submitSeat(b,'SEND_TEAM_CHAT',note('发报室待命。'));
    assert.equal(run(sim).tick,17);
    const active=sim.exportSession(),info=sessionInfo(active);
    assert.ok(info.humanSeats && info.paused && info.matchId==='教室-03');
    assert.equal(SimEngine.importSession(active,{map,humanSeats:false}).code,'SESSION_MISMATCH');
    assert.equal(SimEngine.importSession(active,{map,humanSeats:true,matchId:'外场'}).code,'SESSION_MISMATCH');
    const {engine:reloaded}=boot(map,active);
    assert.ok(reloaded.frozen);
    assert.equal(reloaded.seatSnapshot(a).code,'STALE_SEAT');
    assert.equal(reloaded.seatSnapshot(b).code,'STALE_SEAT');
    assert.equal(sim.releaseSeat(b).frozen,false);
    assert.equal(sim.releaseSeat(a).frozen,true);
    const sealed=sim.exportSession();
    assert.equal(reloaded.exportSession(),sealed);
    for(const x of [sim,reloaded]) {
      assert.equal(x.queue.size,1);
      assert.equal(run(x,260).tick,17);
      assert.equal(x.exportSession(),sealed);
      const guestSeat=join(x,guest);
      assert.equal(x.frozen,false);
      assert.equal(run(x,7).tick,17);
      const own=join(x,host);
      assert.ok(x.submitSeat(own,'SET_PAUSED',{paused:false}).ok);
      const first=run(x).results.filter(r=>r.factionId===guest);
      assert.equal(first.length,1);
      assert.equal(first[0].seq,queued.seq);
      assert.ok(first[0].ok);
      run(x,42);
      const side=x.seatSnapshot(guestSeat).frame.factions[guest];
      assert.equal(side.eventLog.filter(e=>e.text==='发报室待命。').length,1);
      assert.equal(side.resources.scrap,140);
      assert.equal(side.resources.powerUsed,35);
    }
    assert.equal(sim.exportSession(),reloaded.exportSession());
    const frozen=sim.freezeSession();
    assert.equal(sim.frozen,true);
    assert.equal(run(sim,500).tick,60);
    assert.equal(sim.exportSession(),frozen);
  });

  test(host+': equal team ticket numbers cannot cross-cancel or cross-authorize the other seat',()=>{
    const map=mapFor(host),sim=room(map),a=join(sim,host),b=join(sim,guest);
    const x=createMcpAdapter(sim,host,a),y=createMcpAdapter(sim,guest,b);
    for(const owner of [a,b]) assert.equal(sim.submitSeat(owner,'SEND_TEAM_CHAT',note('守住走廊')).seq,1);
    run(sim);
    for(const [wire,seat] of [[x,a],[y,b]]) {
      const ticket=wire.callTool('dispatch_squad',{requestSeq:1,unitIds:[seat.factionId+'-vanguard'],
        order:'capture',targetId:'teaching-corridor'});
      assert.deepEqual(ticket,{ok:true,seq:2,tick:2});
    }
    assert.ok(sim.submitSeat(b,'UNIT_ORDER',{unitIds:[guest+'-vanguard'],order:'capture',targetId:'distribution'}).ok);
    const {engine:restored}=boot(map,sim.exportSession());
    const ra=join(restored,host),rb=join(restored,guest);
    const settled=run(restored).results;
    assert.ok(settled.find(r=>r.factionId===host && r.seq===2).ok);
    assert.equal(settled.find(r=>r.factionId===guest && r.seq===2).code,'CANCELLED');
    const first=lease=>restored.seatSnapshot(lease).frame.factions[lease.factionId].eventLog[0];
    assert.equal(first(ra).superseded,undefined);
    assert.equal(first(ra).dispatch.status,'accepted');
    assert.equal(first(rb).superseded,true);
    assert.equal(first(rb).dispatch.status,'rejected');
    assert.ok(boot(map,restored.exportSession()).ok);
  });
}

test('admission, presence and pending work cannot be minted or promoted by a fresh archive stamp',()=>{
  const map=mapFor(ids[0]),sim=room(map),a=join(sim,ids[0]),b=join(sim,ids[1]);
  assert.ok(build(sim,b).ok);
  const original=sim.exportSession(),{scenario}=JSON.parse(original);
  for(const edit of [
    s=>s.factions[a.factionId].presence.generation=0,
    s=>s.factions[b.factionId].presence.online=false,
    s=>s.factions[a.factionId].presence.offlineTick=9,
    s=>s.factions[b.factionId].presence.caretakerBuilds=2,
    s=>s.factions[a.factionId].type='local_ai',
    s=>s.meta.started=false,
    s=>s.meta.commands.pending[0].tick=99,
    s=>s.meta.commands.pending[0].actorId=a.factionId+'-hero',
    s=>Object.assign(s.meta.commands.pending[0],{type:'SET_PAUSED',payload:{paused:true}})
  ]) {
    const bad=structuredClone(sim.snapshot());
    edit(bad);
    const result=boot(map,encodeSession(bad,scenario,false));
    assert.equal(result.code,'INVALID_SESSION',String(edit));
    assert.equal(sim.exportSession(),original);
  }
});

for(const id of ids) {
  test(id+': the remaining player keeps the room alive, a returning guard obeys its first human command',()=>{
    const map=mapFor(id),sim=room(map),owner=join(sim,id),other=join(sim,idOfOther(id));
    const actorId=id+'-vanguard',guard=()=>sim.snapshot(id).entities.units[actorId];
    const before=guard(),base=sim.snapshot(id).entities.structures[id+'-supply'];
    const gap=u=>Math.hypot(u.x-base.x,u.z-base.z);
    const oldWire=createMcpAdapter(sim,id,owner);
    const stale=()=>oldWire.callTool('dispatch_squad',{unitIds:[actorId],order:'retreat'});
    assert.ok(sim.releaseSeat(owner).ok);
    assert.equal(stale().code,'STALE_SEAT');
    const takeover=run(sim).results;
    assert.equal(takeover.length,1);
    assert.ok(takeover[0].ok && takeover[0].caretaker);
    assert.equal(takeover[0].factionId,id);
    assert.equal(sim.queue.size,0);
    assert.equal(guard().orders[0].order,'attack_move');
    assert.ok(gap(guard())<gap(before));
    run(sim,12);
    const duty=sim.snapshot(id).factions[id];
    assert.ok(duty.eventLog[0].caretaker);
    assert.equal(duty.eventLog[0].tick,1);
    assert.equal(sim.seatSnapshot(other).frame.factions[id],undefined);
    const human=join(sim,id);
    const fresh=sim.submitSeat(human,'UNIT_ORDER',{unitIds:[actorId],order:'capture',targetId:'teaching-corridor'});
    assert.equal(fresh.seq,takeover[0].seq+1);
    assert.ok(run(sim).results[0].ok);
    assert.equal(stale().code,'STALE_SEAT');
    run(sim,120);
    assert.equal(guard().orders[0].targetId,'teaching-corridor');
    assert.equal(sim.snapshot(id).factions[id].eventLog.filter(e=>e.caretaker).length,1);
    assert.equal(sim.snapshot(id).factions[id].resources.scrap,180);
    assert.equal(sim.snapshot(id).factions[id].presence.caretakerBuilds,0);
    assert.ok(boot(map,sim.exportSession()).ok);
  });

  test(id+': a disconnected pilot releases held movement after pause, without discarding the macro route',()=>{
    const map=mapFor(idOfOther(id)),sim=room(map),host=join(sim,idOfOther(id)),pilot=join(sim,id);
    const heroId=id+'-hero';
    const frame=()=>sim.snapshot(id),hero=()=>frame().entities.units[heroId];
    const action=(type,payload)=>sim.submitSeat(pilot,type,payload,heroId);
    assert.ok(action('UNIT_ORDER',{order:'capture',unitIds:[heroId],targetId:'teaching-corridor'}).ok);
    assert.ok(action('HERO_CONTROL',{moveVec:{x:1,z:0}}).ok);
    assert.ok(run(sim).results.every(r=>r.ok));
    assert.equal(frame().factions[id].controlMode,'hero');
    assert.deepEqual(hero().moveVec,{x:1,z:0});
    assert.equal(hero().orders[0].targetId,'teaching-corridor');
    sim.submitSeat(host,'SET_PAUSED',{paused:true});
    sim.releaseSeat(pilot);
    assert.equal(run(sim).tick,1);
    const frozen=sim.exportSession();
    assert.equal(sim.queue.size,0);
    run(sim,300);
    assert.equal(sim.exportSession(),frozen);
    const {engine:resumed}=boot(map,frozen);
    const redial=join(resumed,idOfOther(id));
    for(const [game,active] of [[sim,host],[resumed,redial]]) {
      assert.ok(game.submitSeat(active,'SET_PAUSED',{paused:false}).ok);
      const takeover=run(game).results.find(r=>r.factionId===id);
      assert.ok(takeover.ok && takeover.caretaker);
      const side=game.snapshot(id);
      assert.equal(side.factions[id].controlMode,'macro');
      assert.deepEqual(side.entities.units[heroId].moveVec,{x:0,z:0});
      assert.equal(side.entities.units[heroId].orders[0].targetId,'teaching-corridor');
      assert.equal(side.factions[id].eventLog.at(-1).type,'HERO_CONTROL');
      assert.equal(side.factions[id].eventLog.at(-1).tick,2);
      assert.equal(run(game,39).results.length,0);
      const guard=run(game).results.find(r=>r.factionId===id);
      assert.ok(guard.ok && guard.caretaker);
      assert.equal(game.snapshot(id).factions[id].eventLog.at(-1).tick,42);
    }
    assert.deepEqual(resumed.snapshot(id).entities,frame().entities);
  });

  test(id+': the last authorized human order wins over a patrol due on the disconnect boundary',()=>{
    const map=mapFor(id),sim=room(map),pilot=join(sim,id);
    join(sim,idOfOther(id));
    const unit=id+'-vanguard';
    const order=sim.submitSeat(pilot,'UNIT_ORDER',{unitIds:[unit],order:'capture',targetId:'teaching-corridor'});
    assert.ok(order.ok);
    assert.ok(sim.releaseSeat(pilot).ok);
    const results=run(sim).results;
    assert.equal(results.length,1);
    assert.equal(results[0].seq,order.seq);
    assert.equal(results[0].caretaker,undefined);
    run(sim,119);
    const side=sim.snapshot(id);
    assert.equal(side.entities.units[unit].orders[0].targetId,'teaching-corridor');
    assert.equal(side.factions[id].eventLog.length,1);
  });
}

for(const id of ids) {
  test(id+': a held key from an old generation cannot move a returning pilot or outrank fresh input',()=>{
    const map=mapFor(id),sim=room(map),a=join(sim,id);
    join(sim,idOfOther(id));
    const heroId=id+'-hero';
    const hold=(e,seat,x)=>e.submitSeat(seat,'HERO_CONTROL',{moveVec:{x,z:0}});
    assert.ok(hold(sim,a,1).ok);
    run(sim);
    const placed=sim.snapshot(id).entities.units[heroId];
    assert.deepEqual(placed.moveVec,{x:1,z:0});
    const frozen=sim.freezeSession();
    for(const redirect of [false,true]) {
      const e=boot(map,frozen).engine;
      const back=join(e,id);
      join(e,idOfOther(id));
      if(redirect) assert.ok(hold(e,back,-1).ok);
      const tickets=run(e).results;
      assert.ok(tickets.every(r=>r.ok));
      const after=e.snapshot(id).entities.units[heroId];
      assert.deepEqual(after.moveVec,{x:redirect?-1:0,z:0});
      if(!redirect) assert.deepEqual([after.x,after.z],[placed.x,placed.z]);
    }
    // Even a press accepted immediately before loss must get a release. A
    // reconnect before the boundary cannot append multiple key releases.
    const other=room(map),first=join(other,id);
    join(other,idOfOther(id));
    assert.ok(hold(other,first,1).ok);
    const origin=other.snapshot(id).entities.units[heroId];
    assert.ok(other.releaseSeat(first).ok);
    const redial=join(other,id);
    assert.ok(other.releaseSeat(redial).ok);
    join(other,id);
    assert.equal(other.queue.size,2);
    assert.equal(run(other).results.length,2);
    const after=other.snapshot(id).entities.units[heroId];
    assert.deepEqual([after.x,after.z],[origin.x,origin.z]);
    assert.deepEqual(after.moveVec,{x:0,z:0});
  });
}

for(const host of ids) {
  test(host+': discarded entry previews keep the old seat, ticket sequence and opening clock byte-identical',()=>{
    const map=mapFor(host),sim=room(map),guest=idOfOther(host);
    const initial=sim.exportSession(),one=sim.previewSeat(host);
    assert.ok(one.ok && one.frozen);
    assert.equal(sim.exportSession(),initial);
    const a=join(sim,host);
    assert.equal(sim.exportSession(),one.archive);
    assert.equal(sim.previewSeat(host).code,'SEAT_OCCUPIED');
    assert.ok(sim.submitSeat(a,'SEND_TEAM_CHAT',{text:'会合后再出发。'}).ok);
    const waiting=sim.exportSession(),proposal=sim.previewSeat(guest);
    assert.ok(proposal.ok && !proposal.frozen);
    assert.equal(proposal.lease,undefined);
    assert.equal(run(sim,44).tick,0);
    assert.equal(sim.exportSession(),waiting);
    assert.equal(sim.seatSnapshot(a).frame.meta.started,false);
    assert.deepEqual(sim.previewSeat(guest),proposal);
    const b=join(sim,guest);
    assert.equal(sim.exportSession(),proposal.archive);
    assert.ok(sim.submitSeat(b,'HERO_CONTROL',{moveVec:{x:1,z:0}}).ok);
    run(sim);
    sim.releaseSeat(b);
    const departed=sim.exportSession(),reentry=sim.previewSeat(guest);
    assert.equal(sim.exportSession(),departed);
    assert.equal(sim.queue.size,0);
    assert.equal(sim.seatSnapshot(a).ok,true);
    assert.equal(sim.seatSnapshot(b).code,'STALE_SEAT');
    assert.equal(sim.previewSeat(guest).archive,reentry.archive);
    const c=join(sim,guest);
    assert.equal(sim.exportSession(),reentry.archive);
    assert.equal(sim.queue.size,1);
    assert.equal(run(sim).results[0].seq,2);
    assert.equal(sim.submitSeat(c,'SEND_TEAM_CHAT',{text:'已归队'}).seq,3);
  });
}
