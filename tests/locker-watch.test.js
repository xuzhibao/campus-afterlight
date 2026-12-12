import test from 'node:test';
import assert from 'node:assert/strict';
import {lockerOrder} from '../src/ember/locker-watch.js';

test('inventory stop: reads the actual container progress and the unfinished transfer count',()=>{
 const job={kind:'container',operation:'search',duration:8.5,initialElapsed:1.7,targetKey:'cont:supply:search'};
 assert.equal(lockerOrder({current:null,jobs:[job]}).text,'搜刮 20%');
 assert.equal(lockerOrder({current:{...job,elapsed:4.25},jobs:[]}).text,'搜刮 50%');
 const first={kind:'transfer',from:'supply',to:'bag',qty:4};
 const next={...first,qty:6};
 const running=lockerOrder({current:first,jobs:[next]});
 assert.equal(running.text,'转移 2 组');
 const pending=lockerOrder({current:null,jobs:[next]});
 assert.equal(pending.text,'转移 1 组');
 assert.equal(running.key,pending.key);
 assert.equal(lockerOrder({current:null,jobs:[]}),null);
});

test('inventory stop: a new target, mixed queue, movement, or treatment is not this locker batch',()=>{
 const supply={kind:'transfer',from:'supply',to:'bag'};
 const deposit={...supply,from:'bag',to:'supply'};
 const walk={kind:'move'};
 const dressing={kind:'activity',actKind:'bandage'};
 const key=current=>lockerOrder({current,jobs:[]})?.key;
 assert.notEqual(key(supply),key(deposit));
 assert.notEqual(key(supply),key({...supply,from:'aid'}));
 for(const job of [walk,dressing,{kind:'service'},{kind:'use'}]){
  assert.equal(lockerOrder({current:job,jobs:[]}),null);
  assert.equal(lockerOrder({current:job,jobs:[supply]}),null);
  assert.equal(lockerOrder({current:supply,jobs:[job]}),null);
 }
 assert.equal(lockerOrder({current:supply,jobs:[deposit]}),null);
});
