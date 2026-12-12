import test from 'node:test';
import assert from 'node:assert/strict';
import {lockerCue, lockerTally} from '../src/ember/watch-locker.js';

test('watch locker: out-of-reach, locked and unsearched stock cannot be read as available', () => {
  const covered = {get items(){ throw Error('closed stock'); }};
  assert.equal(lockerCue(covered,3.1,false),'距 3.1m · 需靠近');
  assert.equal(lockerTally(covered,false),'');
  for (const [condition, label] of [[{locked:true},'上锁'],[{searched:false},'未搜']]) {
    const box = Object.assign(Object.create(covered), condition);
    assert.equal(lockerCue(box,1.8,true),label);
    assert.equal(lockerTally(box,true),'');
  }
});

test('watch locker: counts pieces across stacks and stops advertising an empty box', () => {
  const box = {searched:true,items:[{qty:8},{qty:6}]};
  assert.equal(lockerCue(box,3,true),'可取');
  assert.equal(lockerTally(box,true),'剩余 14 件');
  box.items.shift();
  assert.equal(lockerTally(box,true),'剩余 6 件');
  box.items.length = 0;
  assert.equal(lockerCue(box,3,true),'已空');
  assert.equal(lockerTally(box,true),'余量 0 件');
});
