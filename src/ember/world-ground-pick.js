import {worldFromPixel,pixelFromWorld} from './tiled-campus.js';
import {isDormCrosscourtOccupiedPixel} from './tiled-dorm-crosscourt-mask.js';
import {NORTH_MATTE_PX} from './tiled-north-matte.js';
import {WEST_MATTE_PX} from './tiled-west-matte.js';
import {EAST_BANK_BANDS} from './tiled-east-bank-mask.js';
import {SOUTH_MATTE_PX} from './tiled-south-matte.js';

// The two notches expose native ink, not footholds. Ground orders
// stop at the inner edge of the bank for the full length of its blocked strip.
const eastBank=[...EAST_BANK_BANDS[0].slice(0,2),...EAST_BANK_BANDS.at(-1).slice(2)];
const backdropMargins=[NORTH_MATTE_PX,WEST_MATTE_PX,eastBank,...SOUTH_MATTE_PX].map(([l,t,r,b])=>[...worldFromPixel(l,t),...worldFromPixel(r,b)]);

// A ray may hit a real building above the map edge. Its empty ground
// projection alone cannot create an order in the scenery outside campus.
export function resolveGroundPick(entity, pos, bounds) {
  if (entity) return entity;
  if (bounds) {
    const [west, north, east, south] = bounds;
    if (pos[0] < west || pos[0] >= east || pos[2] < north || pos[2] >= south) return null;
    if (backdropMargins.some(([l,t,r,b])=>pos[0]>=l&&pos[0]<r&&pos[2]>=t&&pos[2]<b)) return null;
    // The two stone strips are grounds for inspection. Only a ray on the
    // surveyed occupied paving is inert; orders on the neighbouring turf stand.
    const [px,py]=pixelFromWorld(pos[0],pos[2]);
    if (isDormCrosscourtOccupiedPixel(px,py)) return null;
  }
  return {kind:'ground',pos};
}
