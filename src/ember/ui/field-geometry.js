const ground = 3.25;
export const screen = (rig,p,h=0) => rig.project([p.x,ground+h,p.z]);
export function hitTarget(rig,frame,at) {
  // Compare actual screen distances to projected spines. A worker close
  // to a pad must not swallow clicks on the scaffold just behind them.
  let nearest=Infinity, hit;
  function consider(entity,height,radius,type) {
    const foot=screen(rig,entity), top=screen(rig,entity,height);
    const distance=Math.hypot(at.x-foot.x,Math.max(0,top.y-at.y,at.y-foot.y));
    if (distance>radius || distance>=nearest) return;
    nearest=distance;
    hit=type==='unit' ? {unit:entity} : type==='structure' ? {structure:entity} : {zone:entity};
  }
  for (const unit of Object.values(frame.entities.units)) if (unit.hp>0) consider(unit,1.2,15,'unit');
  for (const b of Object.values(frame.entities.structures)) {
    if (b.lastSeenTick===undefined || b.lastSeenTick===frame.meta.tick) consider(b,1.6,18,'structure');
  }
  if (!hit) for (const zone of Object.values(frame.map.zones)) consider(zone,0,15,'zone');
  return hit ?? {};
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

export function unitReadouts(rig,units,buildings=[]) {
  const bars = Object.values(units).filter(unit=>unit.hp>0).map(unit=>{
    const p = overhead(rig,unit,unit.kind==='hero' ? 2.7 : 2.3);
    return {unit,x:Math.round(p.x)-20,y:Math.round(p.y)-5,foot:screen(rig,unit).y};
  });
  // Keep the patient nearest the shared footpoint even once the escort ends.
  // Sort projected rectangles, never actors; each row reserves both meters.
  // Reserve the full hoist from the first course, so advancing construction
  // never slides the crew's two rows back and forth over its foundations.
  const radius=Math.ceil(1.8*rig.canvas.clientHeight/rig.height);
  const frames=buildings.filter(b=>b.construction).map(b=>{
    const {x,y}=screen(rig,b);
    const top=Math.min(y-radius,screen(rig,b,2.8).y);
    return {left:x-radius-4,right:x+radius+4,low:Math.floor(top)-10,high:Math.ceil(y+radius)+11};
  });
  const placed = [];
  bars.sort((a,b)=>b.y-a.y || Number(Boolean(a.unit.transport))-Number(Boolean(b.unit.transport)));
  for (const bar of bars) {
    const column = frames.filter(f=>bar.x+41>f.left && bar.x-1<f.right);
    for (const other of placed) if (Math.abs(other.x-bar.x)<42) {
      column.push({low:other.y-15,high:other.y+15});
    }
    for (const {low,high} of column.sort((a,b)=>b.high-a.high)) {
      if (bar.y>low && bar.y<high) bar.y=low;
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

// Reserve the entire scaffold, including its final lifting frame. The tag
// stays on one rail as the four courses go up; it never becomes a hitbox.
export function sitePlates(rig,buildings,bars,zones,top,bottom) {
  const sites=buildings.filter(b=>b.construction);
  if (!sites.length) return [];
  const scale=rig.canvas.clientHeight/rig.height;
  const occupied=zones.map(({x,y,width})=>[x-width/2,y-18,x+width/2,y+1]);
  for (const {x,y,foot} of bars) occupied.push([x-13,y-7,x+41,foot+1.52*scale]);
  for (const b of buildings) {
    const p=screen(rig,b), head=overhead(rig,b,2.5);
    const r=Math.ceil(1.6*scale);
    occupied.push([p.x-r,head.y-4,p.x+r,p.y+r]);
  }
  const marks=[];
  for (const site of sites) {
    const foot=screen(rig,site);
    if (foot.x<0 || foot.x>rig.canvas.clientWidth || foot.y<top || foot.y>bottom) continue;
    const x=Math.round(foot.x), y=Math.round(overhead(rig,site,2.5).y)-14;
    const shift=Math.ceil(44+1.6*scale);
    const columns=[x,x-shift,x+shift,x-shift*2,x+shift*2];
    for (const dy of [0,-32,32,-64,64,-96,96,128]) {
      const row=y+dy;
      if (row-22<top || row+10>bottom) continue;
      const column=columns.find(c=>c>=40 && c+40<=rig.canvas.clientWidth &&
        occupied.every(([l,t,r,b])=>c+40<=l || c-40>=r || row+10<=t || row-22>=b));
      if (column===undefined) continue;
      marks.push({site,x:column,y:row});
      occupied.push([column-36,row-18,column+36,row+6]);
      break;
    }
  }
  return marks;
}
