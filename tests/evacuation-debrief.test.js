import { describe, expect, it } from 'vitest';
import { restoreEvacuation } from '../src/campus/evacuation.js';

const site = { cargo: {x: 9, z: 10}, escort: {x: 11, z: 10} };
const grid = { evacuationCandidates: [site] };
const pawn = (id, where) => ({ id, field: {...where, order:'guard', path:[]} });
const newState = () => ({
  day:9, survivors:[pawn(7,site.cargo),pawn(8,site.escort),pawn(9,{x:1,z:1})],
});
const victory = { stage:'complete', site:0, signalDay:8, radioId:11,
  packed:true, carrierId:7, escortId:8 };

describe('Evacuation reload debrief', () => {
  it('keeps the real completion milestones and the two players that reached pickup', () => {
    const state = newState();
    restoreEvacuation(state,grid,victory);
    expect(state.gameOver).toBe('evacuated');
    expect(state.evacuation).toMatchObject({ signalHeld:18, signalDay:8, radioId:11,
      carrierId:7, escortId:8, pickupHeld:6 });
  });
  it('supports old saves without fabricating an unrecorded escort or radio', () => {
    const state = newState();
    restoreEvacuation(state,grid,{...victory,escortId:9,radioId:null});
    expect(state.gameOver).toBe('evacuated');
    expect(state.evacuation).toMatchObject({ escortId:null, radioId:null, signalHeld:18 });
  });
  it('does not award in-progress guards a finished pickup', () => {
    const state = newState();
    restoreEvacuation(state,grid,{...victory,stage:'evac'});
    expect(state.gameOver).toBeUndefined();
    expect(state.evacuation).toMatchObject({ escortId:null, pickupHeld:0, signalHeld:18 });
  });
});
