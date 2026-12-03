import {describe,it,expect} from 'vitest';
import {firstMissedSupply,campusSupplyForecast} from '../src/campus/supply-forecast.js';
import {supplyNeeds,tickSurvivors} from '../src/sim/survivors.js';
import {addSurvivor,createGameState} from '../src/sim/state.js';
const water=supplyNeeds('water');
const forecast=(...x)=>firstMissedSupply({stock:x[0],backgroundNet:x[1],meters:x[2],cap:x[3]??100,needs:x[4]??water});
describe('campus food and drink projection',()=>{
 it('counts simultaneous needs and does not round a fractional unit up',()=>{
  expect(forecast(1.9,0,[70,70])).toBe(0);
  expect(forecast(2,0,[50,50])).toBeCloseTo(36);
  expect(forecast(0,0,[])).toBeNull();
 });
 it('reacts to real building rates and storage caps',()=>{
  expect(forecast(0,2,[0])).toBeCloseTo(81);
  expect(forecast(0,10,[0])).toBeNull();
  expect(forecast(0,40,[0,0],1)).toBeCloseTo(45);
  expect(forecast(20,-2,[0])).toBeNull();
 });
 it('uses weather and only marks the forecast urgent before the next dawn',()=>{
  const s=createGameState(),p=addSurvivor(s);s.resources.water=1;p.thirst=30;s.phase='night';
  const b={water:{backgroundNet:0},food:{backgroundNet:0}};
  expect(campusSupplyForecast(s,b,s.caps,{},20).water).toEqual({seconds:54,urgent:false});
  const hot=campusSupplyForecast(s,b,s.caps,{thirstRate:2},28).water;
  expect(hot.seconds).toBeCloseTo(27);
  expect(hot.urgent).toBe(true);
 });
 it('agrees with actual discrete drinking under the same constant economy',()=>{
  const s=createGameState();s.resources.food=150;s.resources.water=6;
  const a=addSurvivor(s),b=addSurvivor(s);a.thirst=14;b.thirst=39;
  const predict=forecast(6,0,[14,39]);
  let first;
  for(let i=1;i<2200;i++){
   tickSurvivors(s,.1);
   if(s.survivors.some(x=>x.thirst>water.threshold+1e-5)){first=i/10;break;}
  }
  expect(first).toBeDefined();
  expect(Math.abs(first-predict)).toBeLessThan(.5);
 });
});
