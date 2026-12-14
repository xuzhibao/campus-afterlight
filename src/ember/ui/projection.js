import {FIXED_DT} from '../core/sim-engine.js';
import {SHROUD,VISIBLE} from '../core/fog-of-war.js';
import {get,stamp} from './primitives.js';

import {screen,overhead,unitReadouts,zoneAnchor,contactMarks,sitePlates} from './field-geometry.js';

function stroke(ctx,points,color,width=1) {
  if (!points.length) return;
  ctx.beginPath();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.moveTo(points[0].x,points[0].y);
  for (const p of points.slice(1)) ctx.lineTo(p.x,p.y);
  ctx.stroke();
}

function viewport(canvas,ratio) {
  const {clientWidth:w,clientHeight:h} = canvas;
  if (!w || !h) return;
  if (canvas.width!==Math.round(w*ratio)) canvas.width = Math.round(w*ratio);
  if (canvas.height!==Math.round(h*ratio)) canvas.height = Math.round(h*ratio);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(ratio,0,0,ratio,0,0);
  ctx.clearRect(0,0,w,h);
  return ctx;
}

function segments(ctx,x,y,value,limit,color,back) {
  if (!(limit>0)) return;
  ctx.fillStyle = back;
  ctx.fillRect(x-1,y-1,42,7);
  ctx.fillStyle = color;
  for (let i=0;i<10;i++) ctx.fillRect(x+i*4,y,Math.max(0,Math.min(3,3*(value/limit*10-i))),5);
}

function connections(frame,cb) {
  const graph = frame.map.powerGraph;
  const points = new Map(graph.nodes.map(n => [n.id,n]));
  for (const edge of graph.edges) {
    const a = points.get(edge.from), b = points.get(edge.to);
    if (a?.connected && b?.connected) cb(a,b);
  }
}

export function projection(view,nav,factionId) {
  const canvas = get('field-marks'), plan = get('tactical-minimap');
  const {rig} = view, header = get('top-bar'), deck=get('command-deck');
  const outage = stamp('power_off');
  const styles = getComputedStyle(document.documentElement);
  const token = name => styles.getPropertyValue('--'+name).trim();
  const amber = token('ember'), cyan = token('cyber'), green = token('bio');
  const brass = token('brass'), danger = token('danger');
  const back = token('frame-outer');
  const maps = ['dark','past','now'].map(name=>[token('map-'+name),token('map-'+name+'-wall')]);
  const signal = factionId==='ironhearth' ? amber : cyan;
  const cells = document.createElement('canvas');
  cells.width=nav.width;
  cells.height=nav.height;
  const ink = cells.getContext('2d');
  const area = () => {
    const scale = Math.min(plan.clientWidth/nav.width,plan.clientHeight/nav.height);
    return {scale,left:(plan.clientWidth-nav.width*scale)/2,top:(plan.clientHeight-nav.height*scale)/2};
  };
  const [x0,z0] = nav.origin;
  plan.onclick = event => {
    const {left,top,scale} = area();
    const i = (event.offsetX-left)/scale, j = (event.offsetY-top)/scale;
    if (i<0 || j<0 || i>=nav.width || j>=nav.height) return;
    view.focus({x:x0+i*nav.cell,z:z0+j*nav.cell});
  };

  let lastGrid;
  function minimap(frame,grid) {
    const ctx = viewport(plan,Math.min(devicePixelRatio,2));
    if (!ctx) return;
    const {left,top,scale} = area();
    const project = p => ({x:left+(p.x-x0)/nav.cell*scale,y:top+(p.z-z0)/nav.cell*scale});
    if (grid!==lastGrid) {
      for (let i=0;i<grid.length;i++) if (lastGrid?.[i]!==grid[i]) {
        const block = nav.grid[i]===2;
        const level = grid[i]===VISIBLE ? 2 : grid[i]===SHROUD ? 1 : 0;
        ink.fillStyle = maps[level][Number(block)];
        ink.fillRect(i%nav.width,Math.floor(i/nav.width),1,1);
      }
      lastGrid = grid;
    }
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(cells,left,top,scale*nav.width,scale*nav.height);
    ctx.strokeStyle = token('frame-mid');
    ctx.strokeRect(left,top,scale*nav.width,scale*nav.height);
    for (let y=8;y<plan.clientHeight;y+=12) {
      for (const x of [left-5,left+nav.width*scale+2]) {
        ctx.fillStyle = token('frame-mid');ctx.fillRect(x,y,3,1);
      }
    }
    connections(frame,(a,b)=>stroke(ctx,[project(a),project(b)],cyan,1.5));
    for (const block of Object.values(frame.map.barriers)) {
      const {x,y} = project(block);
      ctx.fillStyle = block.lastSeenTick===frame.meta.tick ? brass : token('frame-mid');
      ctx.fillRect(Math.round(x)-1,Math.round(y)-1,3,3);
    }
    for (const point of Object.values(frame.map.zones)) {
      const {x,y} = project(point);
      ctx.strokeStyle = point.ownerFactionId===factionId ? green : brass;
      ctx.strokeRect(x-3,y-3,6,6);
    }
    const w = view.canvas.clientWidth, h = view.canvas.clientHeight;
    const corners = [[0,0],[w,0],[w,h],[0,h],[0,0]].map(([x,y])=>{
      const [east,,south] = rig.ground(x,y);
      return project({x:east,z:south});
    });
    stroke(ctx,corners,token('text'));
    const {own,hostile} = contactMarks(frame.entities.units,factionId,project);
    ctx.fillStyle = signal;
    for (const {x,y} of own) ctx.fillRect(x-1,y-1,3,3);
    ctx.strokeStyle = danger;
    ctx.lineWidth = 1;
    for (const {x,y} of hostile) ctx.strokeRect(x-2.5,y-2.5,6,6);
  }

  function render(frame,{drag,build,selected,targetId,sighted}) {
    const faction = frame.factions[factionId];
    if (faction.controlMode==='macro') minimap(frame,faction.fogGrid);
    const ctx = viewport(canvas,Math.min(devicePixelRatio,2));
    if (!ctx) return;
    const point = p => screen(rig,p);
    const h = canvas.clientHeight;
    const circle = (p,r,color) => {
      const {x,y} = point(p);
      const size = r*h/rig.height;
      ctx.beginPath();
      ctx.ellipse(x,y,size,size*Math.sin(rig.pitch),0,0,Math.PI*2);
      ctx.strokeStyle=color;
      ctx.lineWidth=1.5;
      ctx.stroke();
    };
    ctx.font = '12px '+token('font');
    const tagWidth = text=>Math.ceil(ctx.measureText(text).width)+12;
    function tag(anchor,text,color,plate) {
      if (anchor.x<0 || anchor.y<0 || anchor.x>canvas.clientWidth || anchor.y>h) return;
      ctx.textAlign = 'center';
      const iconWidth = plate ? 20 : 0;
      const w = tagWidth(text)+iconWidth;
      const x = Math.round(anchor.x-w/2), y = Math.round(anchor.y)-18;
      ctx.fillStyle = token('panel');
      ctx.beginPath();
      ctx.moveTo(x+4,y);ctx.lineTo(x+w,y);ctx.lineTo(x+w,y+15);
      ctx.lineTo(x+w-4,y+19);ctx.lineTo(x,y+19);ctx.lineTo(x,y+4);ctx.fill();
      if (plate) {
        ctx.imageSmoothingEnabled=false;
        ctx.drawImage(plate,x+5,y+2,16,16);
      }
      ctx.fillStyle = color;
      ctx.fillText(text,x+(w+iconWidth)/2,y+14);
    }
    const strong = build || selected.some(id=>frame.entities.structures[id]);
    ctx.globalAlpha = strong ? .92 : .52;
    connections(frame,(a,b)=>stroke(ctx,[point(a),point(b)],cyan,strong?2:1));
    ctx.globalAlpha=1;
    const buildings=Object.values(frame.entities.structures);
    const bars = unitReadouts(rig,frame.entities.units,buildings);
    const headerBottom = header.offsetTop+header.offsetHeight;
    for (const block of Object.values(frame.map.barriers)) {
      if (block.lastSeenTick!==frame.meta.tick) continue;
      const job = Object.values(frame.entities.units)
        .find(u=>u.factionId===factionId && u.clearance?.barrierId===block.id)?.clearance;
      const half = nav.cell/2;
      const mark = (x,z)=>point({x:block.x+x*half,z:block.z+z*half});
      for (const x of [-1,1]) for (const z of [-1,1]) {
        const corner = [mark(x*.6,z),mark(x,z),mark(x,z*.6)];
        stroke(ctx,corner,back,3);
        stroke(ctx,corner,job ? cyan : brass,1.5);
      }
      if (job && !job.approaching) {
        const p = point(block);
        segments(ctx,Math.round(p.x)-20,Math.round(p.y)-2,job.totalTicks-job.remainingTicks,job.totalTicks,cyan,back);
      }
    }
    const rails=bars.concat(buildings.filter(b=>b.construction).map(b=>{
      const p=overhead(rig,b,2.5);
      return {x:p.x-20,y:p.y,foot:point(b).y};
    }));
    const plaques=[];
    for (const zone of Object.values(frame.map.zones)) {
      const owned = zone.ownerFactionId===factionId;
      const mark = owned ? green : brass;
      circle(zone,zone.captureRadius,mark);
      const title = zone.node?.name ?? zone.name;
      const width=tagWidth(title);
      const at=zoneAnchor(rig,zone,width,rails,headerBottom);
      plaques.push({...at,width});
      tag(at,title,mark);
    }
    for (const entity of buildings) {
      const p = overhead(rig,entity,2.5);
      if (selected.includes(entity.id)) circle(entity,1.55,signal);
      if (entity.construction) {
        if (entity.id===targetId && entity.lastSeenTick===frame.meta.tick) circle(entity,1.55,danger);
        continue;
      }
      if (entity.lastSeenTick<frame.meta.tick) {
        tag(p,'上次目击',brass);
        continue;
      }
      if (entity.id===targetId) circle(entity,1.55,danger);
      if (entity.retrofit) {
        const job = entity.retrofit;
        segments(ctx,p.x-20,p.y,job.totalTicks-job.remainingTicks,job.totalTicks,cyan,back);
        tag(p,job.approaching ? '工程班组赶往现场' : '改装 '+(job.remainingTicks*FIXED_DT).toFixed(1)+'s',cyan);
      } else if (entity.holdTicks>0) {
        tag(p,'断链 '+(entity.holdTicks*FIXED_DT).toFixed(1)+'s',amber,outage);
      } else if (entity.factionId===factionId && entity.powered===false) {
        tag(p,'停电',brass,outage);
      } else if (entity.factionId===factionId) {
        ctx.fillStyle = cyan;
        ctx.fillRect(Math.round(p.x)-2,Math.round(p.y)-2,4,4);
      }
    }
    const works = sitePlates(rig,buildings,bars,plaques,headerBottom,deck.offsetTop);
    for (const {site,x,y} of works) {
      const old=site.lastSeenTick<frame.meta.tick;
      const job=site.construction, local=site.factionId===factionId;
      const ink=old ? brass : !local ? danger : job.stalled ? amber : cyan;
      const status=old ? '上次目击' : !local ? '敌方在建' :
        job.stalled ? '停工' : '施工 '+Math.floor(Number((job.progress*100).toFixed(6)))+'%';
      const foot=point(site);
      if (Math.abs(x-foot.x)>2) {
        ctx.setLineDash([3,4]);
        stroke(ctx,[{x,y},foot],ink);
        ctx.setLineDash([]);
      }
      tag({x,y},status,!old && !local ? token('text') : ink);
      if (!old) segments(ctx,x-20,y+1,job.progress,1,ink,back);
    }
    for (const {unit,x,y} of bars) {
      if (unit.id===targetId) circle(unit,1.45,danger);
      if (unit.transport?.phase==='escort' && unit.escortWith) {
        ctx.fillStyle=back;
        ctx.fillRect(x-13,y-3,11,11);
        ctx.fillStyle=brass;
        ctx.fillRect(x-11,y+1,7,3);
        ctx.fillRect(x-9,y-1,3,7);
      }
      segments(ctx,x,y,unit.hp,unit.maxHp,unit.factionId===factionId ? green : danger,back);
      if (unit.shield>0) segments(ctx,x,y-6,unit.shield,Math.max(unit.shield,unit.maxShield ?? 0),cyan,back);
    }
    if (sighted && !targetId) {
      const hero = frame.entities.units[faction.heroEntityId];
      circle(hero.aimPos,.65,signal);
    }
    for (const effect of frame.entities.effects) {
      const color = effect.kind==='sonic_wave' ? cyan : amber;
      ctx.globalAlpha = effect.remainingTicks/effect.totalTicks;
      if (effect.from) stroke(ctx,[point(effect.from),point(effect)],color,2);
      if (effect.radius>0) circle(effect,effect.radius,color);
    }
    ctx.globalAlpha=1;
    if (build) {
      const {pos,stats,result} = build;
      const half = stats.footprint/2;
      const color = result.ok ? cyan : danger;
      const box = [[-1,-1],[1,-1],[1,1],[-1,1],[-1,-1]].map(([x,z])=>point({x:pos.x+x*half,z:pos.z+z*half}));
      stroke(ctx,box,color,2);
      const anchor = result.link ?? frame.map.powerGraph.nodes.filter(n=>n.connected)
        .sort((a,b)=>Math.hypot(a.x-pos.x,a.z-pos.z)-Math.hypot(b.x-pos.x,b.z-pos.z))[0];
      if (!result.ok) ctx.setLineDash([5,4]);
      circle(pos,stats.range,color);
      if (anchor) stroke(ctx,[point(pos),point(anchor)],color,2);
      ctx.setLineDash([]);
    }
    if (drag) {
      ctx.strokeStyle = brass;
      ctx.strokeRect(drag.start.x,drag.start.y,drag.end.x-drag.start.x,drag.end.y-drag.start.y);
    }
  }
  return {render};
}
