import test from 'node:test';
import assert from 'node:assert/strict';
import {MudGame} from '../src/mud-engine.js';
import {MarketUI} from '../src/rpg-market-ui.js';
function setup(){
 const game=new MudGame({now:1000000,seed:31});game.state.roomId='canteen';game.state.credits=500;
 const context={zone:'campus',moving:true,distance:12},ui=Object.create(MarketUI.prototype);let queued=null;
 Object.assign(ui,{mode:'buy',sequence:0,pending:null,status:'',elapsed:0,entry:{node:{hidden:false}},tip:{hide(){}},render(){},a:{getGame:()=>game,context:()=>context,notify(){},isPending:t=>queued?.token===t,cancel:t=>{if(queued?.token===t)queued=null;},schedule:(job,token,done)=>{queued={job,token,done};return true;}}});
 const request={direction:'buy',entries:[{key:'stack:medkit',qty:1}]};ui.rows=[{key:'medkit',request,quote:game.getMarketQuote(request),reason:''}];
 return {game,ui,context,get queued(){return queued;},loseRoute(){queued=null;},arrive(){const current=queued;if(!current)return;queued=null;const e=current.job.request.entries[0];current.done(game.buy(e.key.replace(/^stack:/,''),e.qty,{maxCost:current.job.request.maxCost}));}};
}
test('queued NPC purchase leaves the ledger untouched until arrival',()=>{const t=setup(),before=structuredClone(t.game.state);t.ui.submit('medkit');assert.deepEqual(t.game.state,before);assert.ok(t.ui.pending);t.arrive();assert.equal(t.game.state.credits,480);assert.equal(t.game.state.market.stock.medkit,11);assert.equal(t.ui.pending,null);});
test('canceling a journey removes the pending job without spending or granting stock',()=>{const t=setup(),before=structuredClone(t.game.state);t.ui.submit('medkit');t.ui.cancel();t.arrive();assert.deepEqual(t.game.state,before);assert.equal(t.queued,null);assert.match(t.ui.status,/未扣除/);});
test('lost route and zone changes interrupt before a delayed purchase can commit',()=>{for(const change of [t=>t.loseRoute(),t=>t.context.zone='reactor',t=>{t.context.moving=false;t.context.distance=10;}]){const t=setup(),before=structuredClone(t.game.state);t.ui.submit('medkit');change(t);t.ui.update(.3);t.arrive();assert.deepEqual(t.game.state,before);assert.equal(t.ui.pending,null);assert.match(t.ui.status,/中断/);}});
test('arrival rejects an increased price and preserves the actual post-quote ledger',()=>{const t=setup();t.ui.submit('medkit');t.game.buy('medkit');const changed=structuredClone(t.game.state);t.arrive();assert.deepEqual(t.game.state,changed);assert.match(t.ui.status,/报价已上涨/);});
