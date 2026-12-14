import {Raycaster, Vector3} from 'three';
import {worldFromPixel, pixelFromWorld} from '../tiled-campus.js';

// A solid roof in front of the clicked floor wins the ray. Painted leaves,
// sprite cutouts and the north-up plan do not block orders. Mixed geometry
// carries the original per-index ranges for architectural cover.
export function createCoverTest(layers,materials) {
  const surfaces = new Set([materials.stone,materials.metal,materials.glass,materials.wood]);
  const blockers = layers.filter(({group:g}) => g.tiledView==='angled' && !g.tiledSignal &&
    surfaces.has(g.tiledMaterial) && (g.tiledStructure || g.tiledCoverRuns));
  const ray = new Raycaster(), back = new Vector3();
  return (pos,rig) => {
    if (rig.anglePreset === 'north') return false;
    back.fromArray(rig.back);
    ray.far = (rig.eye[1]-pos[1])/back.y;
    ray.ray.origin.fromArray(pos).addScaledVector(back,ray.far);
    ray.ray.direction.copy(back).negate();
    for (const {mesh,group} of blockers) {
      const hits = ray.intersectObject(mesh,false);
      if (hits.some(hit => hit.point.y > pos[1]+.05 && (group.tiledStructure ||
        group.tiledCoverRuns.some(([start,count,solid]) => solid &&
          hit.faceIndex*3>=start && hit.faceIndex*3<start+count)))) return true;
    }
    return false;
  };
}

// Only screen masks: passability and routing remain the queue's decision.
export function createGroundPicker({margins, occupiedRows},covered) {
  const edges = margins.map(([l,t,r,b]) => [...worldFromPixel(l,t), ...worldFromPixel(r,b)]);
  return function groundPick(entity, pos, bounds, rig) {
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
    if (covered?.(pos,rig)) return {kind:'cover'};
    return {kind:'ground', pos};
  };
}
