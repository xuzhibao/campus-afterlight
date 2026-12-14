import { BLOCKED, WALK, SLOW, METRES_PER_PIXEL, TILED_ID, TILED_ORIGIN, TILED_BOUNDS,
  worldFromPixel, tiledFootFree } from '../tiled-campus.js';

function check(condition, section) {
  if (!condition) throw new Error('地图登记不符：' + section);
}

function validId(id) {
  return typeof id === 'string' && /^[a-z][a-z0-9_-]*$/.test(id) && !Object.hasOwn(Object.prototype,id);
}

function freezeTree(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    for (const item of Object.values(value)) freezeTree(item);
    Object.freeze(value);
  }
  return value;
}

function point(pixel) {
  check(Array.isArray(pixel) && pixel.length === 2 && pixel.every(Number.isFinite), '像素坐标');
  const [x, z] = worldFromPixel(...pixel);
  check(x >= TILED_BOUNDS[0] && z >= TILED_BOUNDS[1] &&
        x < TILED_BOUNDS[2] && z < TILED_BOUNDS[3], '超出校园边界');
  return { x, z };
}

function volume(building) {
  const [west, north, east, south] = building.footprintPx;
  check(west < east && north < south, '建筑轮廓 ' + building.id);
  const a = point([west, north]), b = point([east, south]);
  return {
    id: building.id, tmxObjectId: building.tmxObjectId, footprintPx: [...building.footprintPx],
    name: building.name ?? building.clusterLabel, bounds: [a.x, a.z, b.x, b.z],
    x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, w: b.x - a.x, d: b.z - a.z, h: building.heightWorld
  };
}

// Clip only surveyed fractions of otherwise traversable cells. No raster changes.
function footClips(nav, buildings, clips) {
  const result = [], seen = new Set(), pad = .08;
  const { origin, cell, grid, width } = nav;
  for (const { buildingId: id, objectId, mode } of clips) {
    const building = buildings.find(b => b.id === id);
    check(Number.isInteger(objectId) && building?.tmxObjectId === objectId && !seen.has(id), '碰撞轮廓 ' + id);
    seen.add(id);
    const [w, n, e, s] = building.bounds;
    if (mode === 'shell') {
      result.push({ id, box: building.bounds, fullFootprint: true, turns: [
        [w-pad,n-pad], [w-pad,s+pad], [e+pad,s+pad], [e+pad,n-pad]
      ] });
      continue;
    }
    check(mode === 'corner', '碰撞裁剪方式');
    for (let j = Math.floor((n-origin[1])/cell); j <= Math.floor((s-origin[1])/cell); j++) {
      for (let i = Math.floor((w-origin[0])/cell); i <= Math.floor((e-origin[0])/cell); i++) {
        if (grid[j*width+i] === BLOCKED) continue;
        const x = origin[0]+i*cell, z = origin[1]+j*cell;
        const box = [Math.max(x,w), Math.max(z,n), Math.min(x+cell,e), Math.min(z+cell,s)];
        if (box[0] < box[2] && box[1] < box[3]) result.push({ id, box, turn: [e+pad,s+pad] });
      }
    }
  }
  return result;
}

// Load already decoded JSON; file/network access belongs to the application.
// Static descriptors and initial values are detached from the caller. Live
// ownership, fog, entity state and electrical topology belong to the simulation.
export class MapLoader {
  static load(config, manifest, buildingData) {
    const { source, mapId, sceneGeometry } = config;
    check(config.schemaVersion === 3 && validId(mapId), '格式版本与地图编号');
    check(typeof sceneGeometry === 'string' && /^[a-z0-9_-]+(?:\.[a-z0-9_-]+)*\.json$/.test(sceneGeometry), '场景资源');
    check(source.id === TILED_ID && manifest.id === source.id && manifest.schemaVersion === 1 &&
      manifest.revision === source.revision && buildingData.mapRevision === source.revision &&
      source.tmxSha256 === manifest.sourceTmxSha256 && source.tmxSha256 === buildingData.sourceTMXSHA256, '底图版本');
    const { columns: width, rows: height, tilePx } = source;
    const cells = manifest.navigation.cells;
    check(manifest.columns === width && manifest.rows === height && manifest.pixelsPerTile === tilePx &&
      manifest.navigation.encoding === 'row-major' && cells.length === width*height &&
      width*tilePx === manifest.pixelSize[0] && height*tilePx === manifest.pixelSize[1] &&
      cells.every(c => c === WALK || c === SLOW || c === BLOCKED), '地形网格');
    const nav = { width, height, cell: tilePx*METRES_PER_PIXEL, origin: [...TILED_ORIGIN], grid: [...cells], mapId: source.id };
    const buildings = buildingData.buildings.map(volume);
    nav.dormClips = footClips(nav, buildings, config.clips);
    function walk(pixel, id) {
      const p = point(pixel);
      check(tiledFootFree(nav, p.x, p.z), '位置不可通行 ' + id);
      return p;
    }
    const pins = new Map(manifest.tacticalPoints.map(p => [p.id,p]));
    check(pins.size === manifest.tacticalPoints.length && pins.size === source.landmarkIds.length &&
      new Set(source.landmarkIds).size === pins.size, '原生地标');
    const landmarks = source.landmarkIds.map(id => {
      const p = pins.get(id);
      check(p && p.pixel[0] === (p.tileX+.5)*tilePx && p.pixel[1] === (p.tileY+.5)*tilePx, '地标中心 ' + id);
      return { id, name: p.name, role: p.role, tileX: p.tileX, tileY: p.tileY,
        pixel: [...p.pixel], ...walk(p.pixel, id) };
    });
    const ids = new Set();
    function register(id) {
      check(validId(id) && !ids.has(id), '局内编号 ' + id);
      ids.add(id);
    }
    const {factions} = config;
    for (const [id, faction] of Object.entries(factions)) {
      check(validId(id) && ['human','local_ai','mcp_ai'].includes(faction.type), '阵营 ' + id);
    }
    const zones = {}, units = {}, structures = {};
    const objects = [], spawns = [], nodes = [];
    const sourceObjects = new Map(manifest.authoredObjects.map(a => [a.id,a]));
    function fixture(row) {
      register(row.id);
      const object = sourceObjects.get(row.sourceObjectId);
      if (row.sourceObjectId != null) {
        check(object && object.name === row.sourceName, '景片来源 ' + row.id);
        if (row.pixel) {
          const [x,y,w,h] = object.pixelRect;
          check(row.pixel[0] >= x && row.pixel[0] < x+w && row.pixel[1] >= y && row.pixel[1] < y+h,
            '端子超出原景片 ' + row.id);
        }
      }
      const pixel = row.pixel ?? object?.footOpaquePx;
      const pos = row.pixel ? walk(pixel,row.id) : point(pixel);
      return { ...row, pixel: [...pixel], ...pos };
    }
    for (const zone of config.zones) {
      register(zone.id);
      zones[zone.id] = { ...zone, ...walk(zone.pixel,zone.id), ownerFactionId:null,
        captureProgress:0, powered:false, envState:'stable' };
    }
    for (const object of config.objects) objects.push(fixture(object));
    for (const spawn of config.spawns) {
      register(spawn.id);
      const origin = landmarks.find(p => p.id === spawn.landmarkId);
      check(origin?.role === 'spawn' && Object.hasOwn(factions,spawn.factionId), '集结点 ' + spawn.id);
      spawns.push({ ...spawn, x: origin.x, z: origin.z });
    }
    for (const unit of config.units) {
      register(unit.id);
      const spawn = spawns.find(p => p.id === unit.spawnId);
      check(['hero','vanguard','engineer','logistics','drone'].includes(unit.kind), '单位类型 ' + unit.id);
      check(spawn && Number.isFinite(unit.speed) && unit.speed > 0 && Number.isFinite(unit.hp) && unit.hp > 0, '班组 ' + unit.id);
      units[unit.id] = { ...unit, factionId: spawn.factionId, x: spawn.x, z: spawn.z };
    }
    for (const row of config.powerNodes) {
      const { id, x, z, factionId, kind, hp, scrapCost, production, load, root } = fixture(row);
      check(['turret','relay','cover','substation','beacon'].includes(kind), '设施类型 ' + id);
      check(Object.hasOwn(factions,factionId) && typeof root === 'boolean' && hp > 0 &&
        [hp, production, load, scrapCost].every(n => Number.isFinite(n) && n >= 0) &&
        (root ? production > 0 : production === 0), '配电节点 ' + id);
      structures[id] = { id, x, z, factionId, kind, hp, scrapCost, sourceObjectId: row.sourceObjectId };
      nodes.push({ id, x, z, factionId, production, load, root, structureId:id });
    }
    return freezeTree(structuredClone({ mapId, nav, sceneGeometry, buildings, landmarks, spawns, objects, zones, factions,
      units, structures, powerGraph: { nodes, edges: [] }, surfaces: config.surfaces }));
  }
}
