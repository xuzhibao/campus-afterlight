// Static batches keep their material ordering. Only an opaque building surface
// may receive the survivor trace; props sharing that material stay unmarked.
export function structureTags(items, lengthOf, isStructure) {
  let offset = 0;
  const runs = [];
  for (const item of items) {
    const count = lengthOf(item), mark = isStructure(item) ? 1 : 0;
    if (!count) continue;
    const last = runs[runs.length - 1];
    if (last && last[2] === mark) last[1] += count;
    else runs.push([offset, count, mark]);
    offset += count;
  }
  if (runs.length > 1) return {tiledStructure: false, tiledCoverRuns: runs};
  return {tiledStructure: !!runs[0]?.[2]};
}

// mergeParts de-indexes dynamic stamps in encounter order. Actor identity is
// explicit: sharing a template or standing at the same foot grants no trace.
export function localSurvivorRange(parts) {
  let first = 0;
  for (const stamp of parts) {
    const count = stamp.pos.length / 3;
    if (stamp.localSurvivor) return {first, count};
    first += count;
  }
  return null;
}

// Only a companion or a known field crate can carry the same trace as
// a wall. Hostiles, indicators, lighting and the survivor's own visible
// triangles clear the stencil. Preserve the original merged draw order.
export function friendlyCoverRuns(parts) {
  if (!parts.some(p=>p.friendlyCover)) return null;
  return structureTags(parts,p=>p.pos.length/3,p=>p.friendlyCover&&!p.localSurvivor).tiledCoverRuns??null;
}
