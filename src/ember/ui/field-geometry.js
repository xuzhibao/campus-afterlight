const ground = 3.25;
export const screen = (rig,p,h=0) => rig.project([p.x,ground+h,p.z]);
const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
export function hitTarget(rig,frame,at) {
  const nearest = (list,height,radius) => Object.values(list)
    .map(entity => ({entity,distance:Math.min(distance(screen(rig,entity),at),
      distance(screen(rig,entity,height),at))}))
    .filter(item => item.distance<=radius)
    .sort((a,b) => a.distance-b.distance)[0]?.entity;
  const unit = nearest(Object.values(frame.entities.units).filter(u => u.hp>0),1.2,15);
  if (unit) return {unit};
  const structures = Object.values(frame.entities.structures)
    .filter(b=>b.lastSeenTick===undefined || b.lastSeenTick===frame.meta.tick);
  const structure = nearest(structures,1.6,18);
  if (structure) return {structure};
  const zone = nearest(frame.map.zones,0,15);
  return zone ? {zone} : {};
}

export function rectangleUnits(rig,units,start,end) {
  const x0 = Math.min(start.x,end.x), x1 = Math.max(start.x,end.x);
  const y0 = Math.min(start.y,end.y), y1 = Math.max(start.y,end.y);
  return units.filter(unit => {
    const {x,y} = screen(rig,unit,.9);
    return unit.hp>0 && x>=x0 && x<=x1 && y>=y0 && y<=y1;
  }).map(u=>u.id);
}

// Under orthographic north, every point above the foot has exactly the same
// screen position. Clear the projected shoulders and selection rim instead.
export function overhead(rig,entity,altitude) {
  const p = screen(rig,entity,altitude);
  if (rig.anglePreset==='north') {
    const extent = entity.kind==='hero' ? 1.52 : 1.1;
    p.y -= Math.max(12,extent*rig.canvas.clientHeight/rig.height+3);
  }
  return p;
}

export function aimedPoint(rig,frame,factionId,at) {
  const {unit,structure} = hitTarget(rig,frame,at);
  const enemy = unit ?? structure;
  if (enemy && enemy.factionId!==factionId) return {x:enemy.x,z:enemy.z};
  const [x,,z] = rig.ground(at.x,at.y);
  return {x,z};
}

// Only the viewer's filtered units reach these two projections. Never combine
// factions into a single map pixel: a radio point can host both patrols.
export function contactMarks(units,factionId,project) {
  const own = [], hostile = [];
  for (const unit of Object.values(units)) {
    if (!(unit.hp>0)) continue;
    const {x,y} = project(unit);
    const team = unit.factionId===factionId ? own : hostile;
    team.push({x:Math.round(x),y:Math.round(y)});
  }
  return {own,hostile};
}

export function unitReadouts(rig,units) {
  const bars = Object.values(units).filter(unit=>unit.hp>0).map(unit=>{
    const p = overhead(rig,unit,unit.kind==='hero' ? 2.7 : 2.3);
    return {unit,x:Math.round(p.x)-20,y:Math.round(p.y)-5,foot:screen(rig,unit).y};
  });
  // Keep the patient nearest the shared footpoint even once the escort ends.
  // Sort projected rectangles, never actors; each row reserves both meters.
  const placed = [];
  bars.sort((a,b)=>b.y-a.y || Number(Boolean(a.unit.transport))-Number(Boolean(b.unit.transport)));
  for (const bar of bars) {
    const column = placed.filter(other=>Math.abs(other.x-bar.x)<42);
    for (const other of column.sort((a,b)=>b.y-a.y)) {
      if (Math.abs(other.y-bar.y)<15) bar.y=other.y-15;
    }
    placed.push(bar);
  }
  return bars;
}

// Reserve the shield row even as it breaks, so the placard stays steady.
export function zoneAnchor(rig,zone,width,bars,headerBottom=0) {
  const at = screen(rig,zone);
  const scale = rig.canvas.clientHeight/rig.height;
  const x = Math.round(at.x);
  const normal = Math.round(at.y-zone.captureRadius*scale*Math.sin(rig.pitch)-4);
  let y = normal;
  const column = bars.filter(b=>b.x-1<x+width/2+4 && b.x+41>x-width/2-4);
  for (const b of column.sort((a,b)=>b.y-a.y)) {
    if (b.foot+scale*1.52>y-22 && b.y-7<y+5) y=b.y-12;
  }
  // At close range, a northbound squad can push the label behind the top rail.
  // Keep the original row and move to the nearest clear side of that squad.
  if (y<headerBottom+22 && normal>=headerBottom+22) {
    const room = Math.ceil(width/2+Math.max(21,scale*1.52)+4);
    const centres = bars.filter(b=>b.foot+scale*1.52>normal-22 && b.y-7<normal+5).map(b=>b.x+20);
    const sides = centres.flatMap(c=>[c+room,c-room]).sort((a,b)=>Math.abs(a-x)-Math.abs(b-x));
    const clear = sides.find(p=>p>=width/2 && p+width/2<=rig.canvas.clientWidth &&
      centres.every(c=>Math.abs(c-p)>=room));
    if (clear!==undefined) return {x:clear,y:normal};
  }
  return {x,y};
}
