// North uses the native surveyed plan. Other bearings use real raised volumes.
// Legacy mission beacons are stored in the archive mesh, never rendered.
export function mapLayerVisible(group, rig) {
  const view = rig.pitch === Math.PI/2 ? 'north' : 'angled';
  return !group.tiledSignal && group.tiledView === view;
}

const types = {Float32Array, Uint32Array, Uint8Array};
export function attribute(buffer, {type, offset, length}) {
  return new types[type](buffer,offset,length);
}
