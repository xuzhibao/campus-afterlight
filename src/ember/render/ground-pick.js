import {worldFromPixel, pixelFromWorld} from '../tiled-campus.js';

// Only screen masks: passability and routing remain the queue's decision.
export function createGroundPicker({margins, occupiedRows}) {
  const edges = margins.map(([l,t,r,b]) => [...worldFromPixel(l,t), ...worldFromPixel(r,b)]);
  return function groundPick(entity, pos, bounds) {
    if (entity) return entity;
    if (bounds) {
      const inside = ([l,t,r,b]) => pos[0]>=l && pos[0]<r && pos[2]>=t && pos[2]<b;
      if (!inside(bounds) || edges.some(inside)) return null;
      const [x,y] = pixelFromWorld(pos[0],pos[2]).map(Math.floor);
      for (const [t,b,...row] of occupiedRows) {
        if (y<t || y>=b) continue;
        for (let i=0; i<row.length; i+=2) if (x>=row[i] && x<row[i+1]) return null;
      }
    }
    return {kind:'ground', pos};
  };
}
