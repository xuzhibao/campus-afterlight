// Explicit socket names keep the same two writable paths in production and
// the workbench. The welded core always comes from the published blueprint.
export function draftForSlot(source,slot,moduleId) {
  if (slot==='trigger') return {...source,trigger:moduleId};
  if (slot==='delivery') return {...source,delivery:moduleId};
  return source;
}
