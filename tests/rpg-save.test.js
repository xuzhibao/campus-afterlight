import test from 'node:test';
import assert from 'node:assert/strict';
import {encodePortableSave,decodePortableSave} from '../src/rpg-save.js';
test('portable export preserves legacy and instance equipment, quest and pending tokens',()=>{
  const save={version:2,roomId:'shelter',inventory:{scrap:30},skills:{combat:{level:3}},gearBag:[{uid:'gear-8',baseId:'baton'}],equippedGear:{weapon:'gear-8'},story:{claimed:['supplies']},pendingDungeon:{token:'echo-test-123'},zoneId:'campus'};
  assert.deepEqual(decodePortableSave(encodePortableSave(save,123)),save);
  assert.deepEqual(decodePortableSave(JSON.stringify({...save,version:1})),{...save,version:1});
});
test('portable import rejects unrelated, incomplete, huge or unsupported input without partial state',()=>{
  for(const raw of ['{bad','null','[]','{"version":2}','{"format":"other-game","game":{}}','x'.repeat(2*1024*1024+1)])assert.throws(()=>decodePortableSave(raw));
  assert.throws(()=>decodePortableSave(JSON.stringify({version:3,roomId:'shelter',inventory:{},skills:{}})));
  assert.throws(()=>decodePortableSave(JSON.stringify({version:2,roomId:'shelter',inventory:{},skills:{},gearBag:Array(1001).fill({})})));
});
