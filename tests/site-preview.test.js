import { describe, expect, it } from 'vitest';
import { previewProximityOutput } from '../src/buildings/placement.js';
import { BUILDING_DEFS } from '../src/buildings/definitions.js';

describe('Full-staffed proximity yield shown before construction', () => {
  function grid(type, x, z) {
    const cells=Array.from({ length: 12 }, () => Array.from({ length: 12 }, () => ({type:'grass'})));
    cells[z][x].type=type;
    return {size:12,cells};
  }
  const pad={x:5,z:5,w:1,h:1};
  it('distinguishes a 6-food hunt from the 3-food fallback at the same cost', () => {
    expect(previewProximityOutput(grid('forest',8,8),BUILDING_DEFS.hunt,pad)).toEqual({
      terrain:'forest',efficiency:1,jobs:1,rates:[{resource:'food',best:6,rate:6}],
    });
    expect(previewProximityOutput(grid('forest',9,8),BUILDING_DEFS.hunt,pad)?.rates[0]?.rate).toBe(3);
  });
  it('uses the water cutoff for each building rather than assuming the same distance', () => {
    const g=grid('water',8,8);
    expect(previewProximityOutput(g,BUILDING_DEFS.well,pad)?.rates[0]?.rate).toBe(8);
    expect(previewProximityOutput(g,BUILDING_DEFS.fish,pad)?.rates[0]?.rate).toBe(2.5);
    expect(previewProximityOutput(grid('water',0,0),BUILDING_DEFS.well,pad)?.rates[0]?.rate).toBe(3.2);
  });
  it('respects the full footprint, and does not label ordinary food buildings as proximity-based', () => {
    expect(previewProximityOutput(grid('wildlife',9,9),BUILDING_DEFS.ranch,{...pad,w:2,h:2})?.rates[0]?.rate).toBe(10);
    expect(previewProximityOutput(grid('forest',8,8),BUILDING_DEFS.farm,pad)).toBeNull();
  });
});
