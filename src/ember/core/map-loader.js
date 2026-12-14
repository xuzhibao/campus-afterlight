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

// The surveyed base map is also used by the navigation regressions. A match
// adds only the selected districts and formations, never the survey crew.
function deployment(config, {factions: roster, events, playerFactionId = config.mvp.defaultFactionId}) {
  const {zoneIds, spawns, powerNodes, barriers} = config.mvp;
  check(roster?.schemaVersion === 3 && events?.schemaVersion === 3, '行动档案版本');
  const supply = roster.logistics;
  const count = n => Number.isSafeInteger(n) && n>0;
  check(supply && [supply.shieldPerPulse,supply.intervalTicks,supply.capacity,supply.maxRations].every(count) &&
    [supply.radius,supply.depotRadius].every(r=>Number.isFinite(r) && r>0) &&
    Number.isFinite(supply.rescueRatio) && supply.rescueRatio>0 && supply.rescueRatio<1, '运输编制');
  const factions = {}, units = [];
  const sides = spawns.map(s => s.factionId);
  check(new Set(sides).size === sides.length && sides.includes(playerFactionId), '出战阵营');
  const zones = zoneIds.map(id => {
    const zone = config.zones.find(z => z.id === id);
    check(zone && Number.isInteger(zone.captureTicks) && zone.captureTicks > 0 &&
      Number.isFinite(zone.captureRadius) && zone.captureRadius > 0 &&
      Number.isFinite(zone.production) && zone.production >= 0, '战略片区 ' + id);
    const cache = zone.supplyCache;
    if (cache) check(count(cache.scrap) && count(cache.rations), '战备封箱 ' + id);
    return zone;
  });
  const roles = ['hero', 'vanguard', 'engineer', 'logistics'];
  for (const {id: spawnId, factionId, formation, zoneId} of spawns) {
    check(validId(factionId) && Object.hasOwn(roster.factions, factionId) &&
      zoneIds.includes(zoneId), '出战席位 ' + factionId);
    const side = roster.factions[factionId];
    const {name, traits, talents, resources} = side;
    check(roles.length === Object.keys(formation).length && count(resources.rationsCap) &&
      resources.rationsCap >= roles.length && resources.rationsCap <= supply.maxRations &&
      [resources.scrap, resources.emberCore].every(n => Number.isInteger(n) && n >= 0), '编制 ' + factionId);
    for (const kind of roles) {
      const profile = side.units[kind];
      check(profile && formation[kind] && profile.shield >= 0 && profile.maxShield >= profile.shield &&
        [profile.hp,profile.speed,profile.range,profile.attackTicks,profile.damage].every(n => Number.isFinite(n) && n > 0),
        '兵种 ' + kind);
      if (kind === 'hero') {
        for (const slot of ['Q','E','R','Shift']) {
          const skill = profile.skills?.[slot];
          check(validId(skill?.id) && Number.isInteger(skill.cooldownTicks) && skill.cooldownTicks > 0 &&
            skill.cost >= 0 && skill.cost <= profile.maxEnergy, '英雄战技 ' + slot);
        }
      }
      units.push({...profile, id: factionId + '-' + kind, kind, spawnId, maxHp: profile.hp, pixel: formation[kind],
        issuedShield:profile.shield, ...(kind==='logistics' ? {transport:{...supply}} : {})});
    }
    factions[factionId] = {
      name, traits, talents, heroEntityId: factionId + '-hero',
      type: playerFactionId === factionId ? 'human' : 'local_ai',
      resources: {...resources, rationsUsed: roles.length},
      diplomacy: Object.fromEntries(sides.filter(id => id !== factionId).map(id => [id,'hostile']))
    };
  }
  const beacon = openingBeacon(config.mvp.beacon,playerFactionId);
  return {zones, factions, spawns, units, powerNodes, barriers, beacon, events: events.events};
}

function openingBeacon(input,ownerFactionId) {
  check(input?.operator==='player' && input.totalCompute===100 &&
    input.cooldownTicks===0 && input.decayProgress===0, '灯塔初始状态');
  const {alloc,policy}=input;
  const channels=['lifeSupport','overdrive','beacon'];
  check(alloc && Object.keys(alloc).length===channels.length &&
    channels.every(k=>Number.isSafeInteger(alloc[k]) && alloc[k]>=0 && alloc[k]%10===0) &&
    channels.reduce((sum,k)=>sum+alloc[k],0)===input.totalCompute, '灯塔算力');
  // These breakpoints belong to v3. The relief cadence and grid bonuses are
  // tuning for this scenario, not additional rates in the simulation clock.
  const life=policy?.lifeSupport, grid=policy?.overdrive;
  check(life?.lowBelow===20 && life.lowRate===.6 && grid?.highAbove===60 &&
    policy.beacon?.highAbove===40, '灯塔警戒线');
  const positive=n=>Number.isSafeInteger(n) && n>0;
  check(positive(life.careTicks) && positive(life.hpPerCare) &&
    Number.isFinite(life.careRange) && life.careRange>0, '主站救护');
  check(positive(grid.bonusPower) && positive(grid.turretShield) &&
    [grid.buildRate,grid.turretRate].every(rate=>Number.isFinite(rate) && rate>1), '工业增容');
  const {operator,...beacon}=input;
  return {...beacon,ownerFactionId};
}

function checkEvents(events, zones, factions, register) {
  for (const event of events) {
    register(event.id);
    const zone = zones[event.zoneId];
    check(zone?.node?.id === event.nodeId && validId(event.nodeId) && event.act === 1 &&
      event.title && event.body && event.choices.length >= 2, '广播接入点 ' + event.id);
    const seen = new Set();
    for (const {id, label, effects} of event.choices) {
      check(validId(id) && !seen.has(id) && label && Object.hasOwn(factions, effects.affinity) &&
        Number.isInteger(effects.affinityDelta) && Number.isInteger(effects.production) &&
        [effects.emberCore ?? 0,effects.scrap ?? 0].every(v => Number.isInteger(v) && v >= 0), '广播抉择 ' + id);
      seen.add(id);
    }
  }
}

// Load already decoded JSON; file/network access belongs to the application.
// Static descriptors and initial values are detached from the caller. Live
// ownership, fog, entity state and electrical topology belong to the simulation.
export class MapLoader {
  static load(config, manifest, buildingData, options) {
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
    const setup = options === undefined ? config : deployment(config,options);
    const {factions, events = []} = setup;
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
    for (const zone of setup.zones) {
      if (zone.node) register(zone.node.id);
      zones[zone.id] = { ...fixture(zone), ownerFactionId:null,
        captureProgress:0, powered:false, envState:'stable' };
    }
    for (const object of config.objects) objects.push(fixture(object));
    for (const spawn of setup.spawns) {
      register(spawn.id);
      if (spawn.formation) {
        const {id, zoneId, factionId, formation} = spawn;
        spawns.push({id, zoneId, factionId, ...walk(formation.hero,id)});
        continue;
      }
      const origin = landmarks.find(p => p.id === spawn.landmarkId);
      check(origin?.role === 'spawn' && Object.hasOwn(factions,spawn.factionId), '集结点 ' + spawn.id);
      spawns.push({ ...spawn, x: origin.x, z: origin.z });
    }
    for (const unit of setup.units) {
      register(unit.id);
      const spawn = spawns.find(p => p.id === unit.spawnId);
      check(['hero','vanguard','engineer','logistics','drone'].includes(unit.kind), '单位类型 ' + unit.id);
      check(spawn && Number.isFinite(unit.speed) && unit.speed > 0 && Number.isFinite(unit.hp) && unit.hp > 0, '班组 ' + unit.id);
      const {pixel,...profile} = unit;
      const {x,z} = pixel ? walk(pixel,unit.id) : spawn;
      units[unit.id] = { ...profile, factionId: spawn.factionId, x, z };
    }
    for (const row of setup.powerNodes) {
      const { id, x, z, factionId, kind, hp, scrapCost, production, load, root } = fixture(row);
      check(['turret','relay','cover','substation','beacon'].includes(kind), '设施类型 ' + id);
      check(Object.hasOwn(factions,factionId) && typeof root === 'boolean' && hp > 0 &&
        [hp, production, load, scrapCost].every(n => Number.isFinite(n) && n >= 0) &&
        (root ? production > 0 : production === 0), '配电节点 ' + id);
      structures[id] = { id, x, z, factionId, kind, hp, maxHp:hp, scrapCost,
        sourceObjectId:row.sourceObjectId, blueprintId:row.blueprintId };
      nodes.push({ id, x, z, factionId, production, load, root, home:root, structureId:id });
    }
    // A match blockade occupies a complete walkable tile. Only the simulation
    // applies that overlay; the surveyed grid and existing scenery stay intact.
    const barriers = {};
    const taken = new Set([...landmarks,...objects,...Object.values(zones),...Object.values(units),...nodes]
      .map(({x,z})=>Math.floor((z-nav.origin[1])/nav.cell)*width+Math.floor((x-nav.origin[0])/nav.cell)));
    const {barriers:rows=[]}=setup;
    check(Array.isArray(rows), '路障清单');
    for (const row of rows) {
      check(row && typeof row==='object', '路障条目');
      const {id,kind,name,zoneId,pixel,clearTicks,salvageScrap,workRange} = row;
      register(id);
      check(kind==='barricade' && typeof name==='string' && name.trim() && Object.hasOwn(zones,zoneId) &&
        row.sourceObjectId===undefined && row.factionId===undefined &&
        Number.isSafeInteger(clearTicks) && clearTicks>0 && Number.isSafeInteger(salvageScrap) && salvageScrap>=0 &&
        Number.isFinite(workRange) && workRange>0, '路障配置 '+id);
      const {x,z}=walk(pixel,id);
      const cell=pixel.map(p=>p/tilePx-.5);
      const index=cell[1]*width+cell[0];
      check(cell.every(Number.isInteger) && cells[index]===WALK && !taken.has(index), '路障占地 '+id);
      taken.add(index);
      barriers[id]={id,kind,name,zoneId,pixel,x,z,cell,clearTicks,salvageScrap,workRange};
    }
    checkEvents(events,zones,factions,register);
    return freezeTree(structuredClone({ mapId, nav, sceneGeometry, buildings, landmarks, spawns, objects, zones, factions, barriers,
      events, beacon:setup.beacon, units, structures, powerGraph: { nodes, edges: [] }, surfaces: config.surfaces }));
  }
}
