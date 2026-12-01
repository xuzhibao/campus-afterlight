/** Campus x/z adapter for the original 2-unit nav raster. */
export async function decodeCampusMap(config) {
  const raw = Uint8Array.from(atob(config.data), c => c.charCodeAt(0));
  const decoded = await new Response(
    new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate'))
  ).arrayBuffer();
  return createCampusMap(config, new Uint8Array(decoded));
}

export function createCampusMap({ origin, width, height, cell }, bytes) {
  if (bytes.length !== width * height) throw new Error('Campus navigation raster length mismatch');
  const ix = (x, z) => {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return -1;
    const a = Math.floor((x - origin[0]) / cell);
    const b = Math.floor((z - origin[1]) / cell);
    return a >= 0 && a < width && b >= 0 && b < height ? b * width + a : -1;
  };
  const point = i => ({ x: origin[0] + (i % width + .5) * cell, z: origin[1] + (Math.floor(i / width) + .5) * cell });
  const walk = i => i >= width && i < bytes.length - width && i % width > 0 && i % width < width - 1 && bytes[i] === 0;
  const project = position => ix(position.x, position.z);
  function route(start, target) {
    const src = project(start), end = project(target);
    const result = (status, reason, path = []) => ({ status, reason, navRevision: 0, path });
    if (!walk(src) || !walk(end)) return result('blocked', 'TERRAIN_BLOCKED');
    if (src === end) return result('complete', null, [{ x:target.x, z:target.z }]);
    const dist = new Float32Array(bytes.length).fill(Infinity);
    const parent = new Int32Array(bytes.length).fill(-1);
    const heap = [];
    function push(v) {
      let j = heap.length;
      heap.push(v);
      while (j > 0) {
        const p = (j - 1) >> 1;
        if (heap[p][0] <= v[0]) break;
        heap[j] = heap[p]; j = p;
      }
      heap[j] = v;
    }
    function pop() {
      const v = heap[0], last = heap.pop();
      if (heap.length) {
        let j = 0;
        while (j * 2 + 1 < heap.length) {
          let child = j * 2 + 1;
          if (child + 1 < heap.length && heap[child + 1][0] < heap[child][0]) child++;
          if (last[0] <= heap[child][0]) break;
          heap[j] = heap[child]; j = child;
        }
        heap[j] = last;
      }
      return v;
    }
    const ex = end % width, ez = Math.floor(end / width);
    const estimate = i => Math.hypot(i % width - ex, Math.floor(i / width) - ez);
    dist[src] = 0; push([estimate(src), 0, src]);
    let nearest = src, expansions = 0;
    while (heap.length && expansions < 12000) {
      const [, cost, i] = pop();
      if (cost > dist[i] + 1e-4) continue;
      if (estimate(i) < estimate(nearest)) nearest = i;
      if (i === end) { nearest = end; break; }
      expansions++;
      const x = i % width, z = Math.floor(i / width);
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        if ((!dx && !dz) || x + dx < 0 || x + dx >= width || z + dz < 0 || z + dz >= height) continue;
        const j = i + dz * width + dx;
        if (!walk(j) || (dx && dz && (!walk(i + dx) || !walk(i + dz * width)))) continue;
        const next = cost + (dx && dz ? Math.SQRT2 : 1);
        if (next >= dist[j] - 1e-4) continue;
        dist[j] = next; parent[j] = i; push([next + estimate(j), next, j]);
      }
    }
    if (nearest === src) return result('blocked', 'NO_ROUTE');
    const path = [];
    for (let i = nearest; i !== src; i = parent[i]) path.push(point(i));
    path.reverse();
    if (nearest === end) path.push({ x:target.x, z:target.z });
    return result(nearest === end ? 'complete' : 'partial', nearest === end ? null : 'NO_COMPLETE_ROUTE', path);
  }
  return { route, isWalkable: p => walk(project(p)) };
}
