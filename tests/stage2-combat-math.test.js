import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveDamage } from '../src/ember/core/combat-math.js';

const source = Object.freeze({penetration:20});
const unit = Object.freeze({hp:100, shield:40, armor:45});

test('shield is spent before armour; untouched health never pays the one-point floor', () => {
  const hit = Object.freeze({kind:'kinetic', damage:20});
  assert.deepEqual(resolveDamage(source, unit, hit),
    {hp:100, shield:20, hpDamage:0, shieldDamage:20});
  assert.deepEqual(resolveDamage(source, unit, {kind:'electric', damage:40}),
    {hp:100, shield:0, hpDamage:0, shieldDamage:40});
  assert.deepEqual(resolveDamage(source, unit, {kind:'kinetic', damage:65}),
    {hp:80, shield:0, hpDamage:20, shieldDamage:40});
});

test('sonic and EMP spend 25 of the original hit on a 40 shield; the multiplier stops at the shield', () => {
  for (const kind of ['sonic','emp']) {
    assert.deepEqual(resolveDamage(source, unit, {kind, damage:20}),
      {hp:100, shield:8, hpDamage:0, shieldDamage:32});
    assert.deepEqual(resolveDamage(source, unit, {kind, damage:50}),
      {hp:80, shield:0, hpDamage:20, shieldDamage:40});
    assert.deepEqual(resolveDamage(source, {...unit, shield:0}, {kind, damage:25}),
      {hp:80, shield:0, hpDamage:20, shieldDamage:0});
    assert.deepEqual(resolveDamage(source, {...unit, shield:38.4}, {kind, damage:24}),
      {hp:100, shield:0, hpDamage:0, shieldDamage:38.4});
  }
});

test('explicit penetration, including zero, overrides the source; excess never amplifies a shot', () => {
  const target = {hp:100, armor:50};
  assert.equal(resolveDamage(source, target, {kind:'kinetic', damage:30, penetration:0}).hpDamage, 20);
  assert.equal(resolveDamage(source, target, {kind:'kinetic', damage:30, penetration:80}).hpDamage, 30);
  assert.equal(resolveDamage({}, target, {kind:'kinetic', damage:4}).hpDamage, 400/150);
});

test('front cover protects exposed infantry; sonic rings, arcs and refracted rays bypass the facing', () => {
  const hit = {kind:'sonic', damage:50, frontCover:true};
  assert.deepEqual(resolveDamage(source, unit, {...hit, delivery:'direct'}),
    {hp:86, shield:0, hpDamage:14, shieldDamage:40});
  for (const delivery of ['ring', 'arc', 'refract']) {
    assert.equal(resolveDamage(source, unit, {...hit, delivery}).hpDamage, 20);
  }
  assert.equal(resolveDamage(source, unit, {...hit, frontCover:false}).hpDamage, 20);
});

test('positive overflow has a floor; a zero hit or overkill cannot invent damage', () => {
  assert.deepEqual(resolveDamage({}, {hp:10, shield:0}, {kind:'kinetic', damage:0}),
    {hp:10, shield:0, hpDamage:0, shieldDamage:0});
  assert.equal(resolveDamage({}, unit, {kind:'kinetic', damage:40.5, frontCover:true}).hpDamage, 1);
  assert.deepEqual(resolveDamage({}, {hp:7}, {kind:'kinetic', damage:500}),
    {hp:0, shield:0, hpDamage:7, shieldDamage:0});
});
