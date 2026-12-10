import {worldFromPixel} from './tiled-campus.js';
import {SOUTH_MATTE_PX} from './tiled-south-matte.js';

const backdropMargins=SOUTH_MATTE_PX.map(([l,t,r,b])=>[...worldFromPixel(l,t),...worldFromPixel(r,b)]);

// A ray may hit a real building above the map edge. Its empty ground
// projection alone cannot create an order in the scenery outside campus.
export function resolveGroundPick(entity, pos, bounds) {
  if (entity) return entity;
  if (bounds) {
    const [west, north, east, south] = bounds;
    if (pos[0] < west || pos[0] >= east || pos[2] < north || pos[2] >= south) return null;
    if (backdropMargins.some(([l,t,r,b])=>pos[0]>=l&&pos[0]<r&&pos[2]>=t&&pos[2]<b)) return null;
  }
  return {kind:'ground',pos};
}
