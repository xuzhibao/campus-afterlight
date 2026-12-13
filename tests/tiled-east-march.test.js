import test from 'node:test';
import assert from 'node:assert/strict';
import {EAST_LEGS,eastMarch} from '../src/ember/tiled-east-march.js';
import {eastVisit,eastOrder} from '../src/ember/tiled-east-watch.js';
import {EAST_DISTRIBUTION,distributionVisit,eastGridWorkOrder} from '../src/ember/tiled-grid-service.js';
import {westPhase,westBrief} from '../src/ember/tiled-west-watch.js';
import {tiledRegisterFolio} from '../src/ember/tiled-building-register.js';

const route=[[0,40],[20,40],[20,0]];
const walk=leg=>({kind:'move',eastLeg:leg,x:20,z:0});
const queue=leg=>({current:walk(leg),jobs:[],paused:false});
const dry={phase:'unpowered',dist:20};
const lit={phase:'restored'};
const length=points=>points.reduce((n,[x,z],i)=>n+Math.hypot(x-(points[i-1]?.[0]??0),z-(points[i-1]?.[1]??0)),0);
const live=(q,path=route,grid=dry,east=null)=>eastMarch(q,path,grid,east,length);

test('the explicit walk shows remaining path, never the straight line or the original distance',()=>{
 const q=queue('cabinet');
 q.current.startDistance=626;
 assert.deepEqual(live(q),{leg:'cabinet',title:EAST_DISTRIBUTION.name,status:'行进中',detail:'沿路余 100 米'});
 assert.equal(eastMarch(q,route,dry,null,()=>304.4).detail,'沿路余 304 米');
 q.paused=true;
 assert.equal(live(q).status,'已暂停');
 assert.equal(live(q).detail,'沿路余 100 米');
 q.paused=false;
 assert.equal(eastMarch(q,route.slice(-1),dry,null,()=>4.8).detail,'沿路余 5 米');
});

test('orders are independent of camera, companion, labels, and identical ground coordinates',()=>{
 const east=queue('cabinet');
 const ground={kind:'move',x:20,z:0,name:EAST_LEGS.cabinet};
 const west={id:'west-duty:351:255',tick:10};
 const q={...east,mark:[300,2,-40],relayDispatch:west};
 assert.equal(live(q).leg,'cabinet');
 assert.equal(live({...q,current:ground}),null);
 assert.equal(live({...q,current:west,jobs:[walk('cabinet')]}),null);
 assert.equal(live({...q,current:{...walk('cabinet'),open:'supply'}}),null);
 assert.equal(live({...q,current:null,jobs:[walk('cabinet')]}),null);
 assert.equal(live(q,[[10,0]]),null);
 assert.equal(live(q,[]),null);
 assert.equal(live({current:null,jobs:[],paused:false}),null);
});

test('being in range hands off to the real E interaction before power, signature or filing',()=>{
 const state={mapId:EAST_DISTRIBUTION.mapId,player:{x:20,z:0},bag:[]};
 const site={x:20,z:0};
 const grid=distributionVisit(state,site,{outdoor:true,walkable:true});
 assert.equal(live(queue('cabinet'),route,grid),null);
 assert.match(eastGridWorkOrder(grid).detail,/按 \[E\] 送电/);
 assert.equal(state.gridService,undefined);
 assert.equal(live(queue('lamp')),null);
 state.gridService={site:EAST_DISTRIBUTION.id,state:'restored'};
 const lamp=queue('lamp'),desk=queue('desk');
 const see=where=>eastVisit(state,where);
 assert.equal(live(lamp,route,lit,see({})).title,'检修步道 · 验灯');
 assert.equal(live(desk,route,lit,see({})),null);
 const here=see({atLamp:true});
 assert.equal(live(lamp,route,lit,here),null);
 assert.match(eastOrder(here).detail,/按 \[E\]/);
 assert.equal(state.eastWatch,undefined);
 state.eastWatch={lamp:627,stage:'sighted',day:1,minute:1000};
 assert.equal(live(desk,route,lit,see({atLamp:true})).title,'周衡工坊 · 交纸单');
 assert.equal(live(lamp,route,lit,see({})),null);
 const drop=see({atDesk:true});
 assert.equal(live(desk,route,lit,drop),null);
 assert.match(eastOrder(drop).detail,/按 \[E\] 递上/);
 assert.equal(state.eastWatch.stage,'sighted');
});

test('the unfinished chapter is independent of the eastern order, its pending leaf is not a receipt',()=>{
 const state={mapId:EAST_DISTRIBUTION.mapId};
 const q=queue('cabinet');
 for(const [phase,next,stamp] of [
  ['01 / 03','fieldNote',{site:'west-relay-255',state:'recorded'}],
  ['02 / 03','aidCache',{site:'west-stand-aid',state:'issued'}],
  ['03 / 03','westWatch',{site:'west-relay-255',state:'linked',day:1,minute:960}],
 ]){
  const n=tiledRegisterFolio([],state).receipts.length;
  assert.equal(live(q).leg,'cabinet');
  assert.equal(westBrief(westPhase(state))[0],phase);
  assert.equal(tiledRegisterFolio([],state).receipts.length,n);
  state[next]=stamp;
 }
 assert.equal(westBrief(westPhase(state)),undefined);
 assert.equal(live(q).leg,'cabinet');
});
