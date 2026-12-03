import { describe, it, expect } from 'vitest';
import { districtTiming } from '../src/campus/district-timing.js';

const rules={dayLength:90,nightLength:60,daySearchSeconds:5,nightSearchSeconds:9,outwardSeconds:18,returnSeconds:18};
describe('District travel preview uses actual light-time rates',()=>{
  it('separates finding the goods before dark from getting home before dark',()=>{
    const r=districtTiming({...rules,phase:'day',timeInPhase:66});
    expect(r).toMatchObject({loadedAt:23,homeAt:41,completesSearchByDusk:true,returnsByDusk:false});
  });
  it('uses day and night search rates within a single search',()=>{
    const r=districtTiming({...rules,phase:'day',timeInPhase:70});
    expect(r.searchSeconds).toBeCloseTo(7.4,9);
    expect(r.homeAt).toBeCloseTo(43.4,9);
    expect(r).toMatchObject({seconds:44,completesSearchByDusk:false,returnsByDusk:false});
  });
  it('uses the arrival phase and changes rate when dawn arrives mid-search',()=>{
    expect(districtTiming({...rules,phase:'day',timeInPhase:80})).toMatchObject({seconds:45,searchSeconds:9,completesSearchByDusk:false});
    expect(districtTiming({...rules,phase:'night',timeInPhase:58})).toMatchObject({seconds:41,searchSeconds:5,completesSearchByDusk:false});
    const r=districtTiming({...rules,phase:'night',timeInPhase:40});
    expect(r.searchSeconds).toBeCloseTo(2+7/9*5,9);
    expect(r.seconds).toBe(42);
  });
});
