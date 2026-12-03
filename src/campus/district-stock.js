const RESOURCE_KEYS = Object.freeze(['food', 'water', 'wood', 'metal', 'fuel']);

export const CARRY_LOAD = 9;
export const SCAVENGE_DAY_SECONDS = 5;
export const SCAVENGE_NIGHT_SECONDS = 9;

export const SITE_DEFS = Object.freeze({
  kiosk: Object.freeze({
    food: 14,
    water: 16,
  }),
  timber: Object.freeze({ wood: 27 }),
  depot: Object.freeze({
    metal: 20,
    fuel: 16,
  }),
});

function setOwnDataProperty(target, key, value) {
  Object.defineProperty(target, key, {
    value,
    writable: true,
    enumerable: true,
    configurable: true,
  });
}

export function validateManifest(input) {
  const clean = {};
  if (input === null || typeof input !== 'object' || Array.isArray(input)) {
    return clean;
  }

  for (const key of RESOURCE_KEYS) {
    const value = Object.getOwnPropertyDescriptor(input, key)?.value;
    if (typeof value === 'number' && Number.isSafeInteger(value) && value >= 0) {
      setOwnDataProperty(clean, key, value === 0 ? 0 : value);
    }
  }

  return clean;
}

export function loadManifest(stock, capacity = CARRY_LOAD) {
  const manifest = {};
  if (typeof capacity !== 'number' || !Number.isSafeInteger(capacity) || capacity <= 0) {
    return manifest;
  }

  const cleanStock = validateManifest(stock);
  const pools = [];
  for (const key of RESOURCE_KEYS) {
    if (Object.hasOwn(cleanStock, key) && cleanStock[key] > 0) {
      pools.push({ key, available: cleanStock[key], taken: 0 });
    }
  }

  let remaining = Math.min(capacity, CARRY_LOAD);
  let active = pools;

  while (remaining > 0 && active.length > 0) {
    const count = active.length;
    let minAvailable = active[0].available;
    for (let i = 1; i < count; i += 1) {
      if (active[i].available < minAvailable) {
        minAvailable = active[i].available;
      }
    }

    const fullRounds = Math.min(minAvailable, Math.floor(remaining / count));
    if (fullRounds > 0) {
      const nextActive = [];
      for (let i = 0; i < count; i += 1) {
        const entry = active[i];
        entry.taken += fullRounds;
        entry.available -= fullRounds;
        if (entry.available > 0) {
          nextActive.push(entry);
        }
      }
      remaining -= fullRounds * count;
      active = nextActive;
    } else {
      for (let i = 0; i < remaining; i += 1) {
        active[i].taken += 1;
        active[i].available -= 1;
      }
      remaining = 0;
    }
  }

  for (const entry of pools) {
    if (entry.taken > 0) {
      setOwnDataProperty(manifest, entry.key, entry.taken);
    }
  }

  return manifest;
}


// Requesting one resource deliberately leaves the other stock for a later trip.
export function districtCargo(stock, target = null) {
  if (target == null) return loadManifest(stock);
  const clean = validateManifest(stock);
  if (!Object.hasOwn(clean, target) || clean[target] === 0) return {};
  return { [target]: Math.min(CARRY_LOAD, clean[target]) };
}
