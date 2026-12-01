/** Non-interactive labels share the scene's camera projection. */
export function createMapLabels(host, canvas) {
  const labels = new Map();
  const siteNames = { dining: '食堂储物箱', dorm: '宿舍净水工位' };

  function displayLabel(key, text, point, kind, visible) {
    let label = labels.get(key);
    if (!label) {
      label = host.ownerDocument.createElement('span');
      label.className = `rts-map-label rts-map-label--${kind}`;
      label.setAttribute('aria-hidden', 'true');
      host.append(label);
      labels.set(key,label);
    }
    if (label.textContent !== text) label.textContent = text;
    const x = Math.round(point.x), y = Math.round(point.y);
    const pos = `translate3d(${x}px,${y}px,0)`;
    if (label.style.transform !== pos) label.style.transform = pos;
    label.hidden = false;
    visible.add(key);
  }

  return {
    draw(obs, selection, project) {
      const width = canvas.clientWidth, height = canvas.clientHeight;
      const visible = new Set();
      const available = pos => Number.isFinite(pos.x) && Number.isFinite(pos.y)
        && pos.x >= 4 && pos.x <= width-4 && pos.y >= 4 && pos.y <= height-4;
      // The actual world marker remains clickable through the labels.
      for (const site of obs.sites) {
        const point = project(site);
        if (available(point)) displayLabel('site-'+site.id, siteNames[site.id] || site.name, point, 'site', visible);
      }
      if (obs.scan?.scanner) {
        const point = project(obs.scan.scanner);
        if (available(point)) displayLabel('scanner','扫描源',point,'scanner',visible);
      }
      const clusters = [];
      for (const unit of obs.units) {
        if (!selection.has(unit.id)) continue;
        const point = project(unit);
        if (!available(point)) continue;
        const cluster = clusters.find(c => Math.hypot(c.x-point.x,c.y-point.y) < 93);
        if (cluster) {
          cluster.x = (cluster.x*cluster.ids.length+point.x)/(cluster.ids.length+1);
          cluster.y = (cluster.y*cluster.ids.length+point.y)/(cluster.ids.length+1);
          cluster.ids.push(unit.id);
          cluster.names.push(unit.name);
        } else clusters.push({x:point.x,y:point.y,ids:[unit.id],names:[unit.name]});
      }
      for (const c of clusters) {
        const point = { x: Math.min(width-59,Math.max(59,c.x)), y: c.y };
        displayLabel('crew-'+c.ids[0],c.names.join('、')+' · 已选',point,'crew',visible);
      }
      for (const [key,label] of labels) if (!visible.has(key)) label.hidden = true;
    },
  };
}
