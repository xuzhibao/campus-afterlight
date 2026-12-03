// Cardinal flood fill from open Refuge exits, respecting the same road and
// blocked tiles used by survivor orders. Optional solid footprint is virtual.
import { fieldTransitCell } from './field.js';

export function campusReachablePickupMask(grid, starts, cargo, escort, rejectBox = null) {
  const { cells, size: n } = grid;
  if (!cells || !starts || !Number.isInteger(n) || n <= 0) return 0;

  const hasBox = rejectBox != null;
  const rx = hasBox ? rejectBox.x : 0;
  const rz = hasBox ? rejectBox.z : 0;
  const rx2 = hasBox ? rx + rejectBox.w : 0;
  const rz2 = hasBox ? rz + rejectBox.h : 0;

  const passable = (x, z) => {
    if (hasBox && x >= rx && x < rx2 && z >= rz && z < rz2) return false;
    const row = cells[z];
    const cell = row && row[x];
    return fieldTransitCell(cell);
  };


  const goalIdx = (p) => {
    if (!p) return -1;
    const { x, z } = p;
    return Number.isInteger(x) && Number.isInteger(z) && x >= 0 && x < n && z >= 0 && z < n && passable(x, z)
      ? z * n + x
      : -1;
  };

  const cargoIdx = goalIdx(cargo);
  const escortIdx = goalIdx(escort);
  const target = (cargoIdx !== -1 ? 1 : 0) | (escortIdx !== -1 ? 2 : 0);
  if (!target) return 0;

  const visited = new Uint8Array(n * n);
  const queue = new Int32Array(n * n);
  let head = 0;
  let tail = 0;
  let mask = 0;

  const push = (x, z, ni) => {
    if (visited[ni] || !passable(x, z)) return false;
    visited[ni] = 1;
    if (ni === cargoIdx) mask |= 1;
    if (ni === escortIdx) mask |= 2;
    if (mask === target) return true;
    queue[tail++] = ni;
    return false;
  };

  for (const s of starts) {
    if (!s) continue;
    const { x, z } = s;
    if (Number.isInteger(x) && Number.isInteger(z) && x >= 0 && x < n && z >= 0 && z < n) {
      if (push(x, z, z * n + x)) return mask;
    }
  }

  while (head < tail) {
    const idx = queue[head++];
    const x = idx % n;
    const z = (idx - x) / n;
    if (
      (x > 0 && push(x - 1, z, idx - 1)) ||
      (x + 1 < n && push(x + 1, z, idx + 1)) ||
      (z > 0 && push(x, z - 1, idx - n)) ||
      (z + 1 < n && push(x, z + 1, idx + n))
    ) return mask;
  }

  return mask;
}
