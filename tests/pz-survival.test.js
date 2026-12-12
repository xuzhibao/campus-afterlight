import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  BODY_PARTS,
  STANCES,
  CRAFT_RECIPES,
  SURVIVAL_SKILLS,
  SURVIVOR_CLASSES,
  getDifficultyMods,
  createInitialPzState,
  ensurePzState,
  computeMoodles,
  emitNoiseRipple,
  bandagePart,
  disinfectOrSplintPart,
  craftSurvivalRecipe,
  triggerCampusMetaEvent,
  lootAirdropCrate,
  barricadeBuilding,
  scavengeBuildingFloor,
  tickPzCampus,
  performCampusMeleeSwing,
  performCampusShoveOrStomp, performCampusDodgeRoll,
  getAimedZombie,
  toggleCampusDoor,
  fireCampusWeapon,
  interactCampusVehicle,
  tendCampusCrop,
  handleZombieCorpse,
  createMcpBridge,
} from '../src/ember/pz-survival.js';
import {
  ALL_SCENES_ATLAS,
  MAP_EDGE_PORTALS,
  getExistingAssetTemplates,
  createIndoorScene,
  detectSeamlessBuilding,
  isSeamlessInteriorWalkable,
  getSeamlessCutawayScene,
} from '../src/ember/pz-interiors.js';
import {
  MAT_NAME_TO_SLOT,
  decodeCaizhiAtlas,
} from '../src/ember/renderer.js';
import { PzSoundEngine } from '../src/ember/pz-audio.js';

function makeMockState() {
  return {
    player: { x: 61, z: 375, health: 86, stamina: 78, food: 67, water: 72, infection: 4, meters: 0 },
    bag: [
      { id: 'w1', type: 'knife', qty: 1, dur: 92, equipped: true },
      { id: 'b1', type: 'bandage', qty: 3, dur: 100, equipped: false },
      { id: 's1', type: 'scrap', qty: 6, dur: 100, equipped: false },
      { id: 'wa1', type: 'water', qty: 3, dur: 100, equipped: false },
      { id: 'bt1', type: 'battery', qty: 2, dur: 100, equipped: false },
    ],
    pz: createInitialPzState([
      { id: 'dorm-08', name: '八号学生宿舍', type: 'dormitory', floors: 6, entrance: [23, 3.35, 437.5] },
      { id: 'dining-01', name: '南区学生食堂', type: 'dining', floors: 3, entrance: [-149, 3.35, 474.0] },
    ]),
  };
}

function makeMockRpg(state) {
  return {
    zone: 'campus',
    game: {
      state: { hp: 86, maxHp: 100, energy: 78, maxEnergy: 100 },
      getCombatStats: () => ({ damage: 28, damageReduction: 0.15 }),
      rewardWorldKill: () => ({ ok: true }),
    },
    refresh: () => {},
    capture: () => {},
    consume: (row) => {
      if (!row || row.qty <= 0) return { ok: false, message: '没有可用耗材' };
      row.qty -= 1;
      return { ok: true };
    },
  };
}

describe('Project Zomboid (PZ) × CDDA × Tarkov Core Survival & MCP v6.0 Mechanics', () => {
  it('initializes 6 body parts, campus zombies, 3 rival AI agents, skills, traits, traps, and airdrops', () => {
    const state = makeMockState();
    const pz = ensurePzState(state);
    assert.equal(Object.keys(pz.parts).length, 6);
    assert.equal(BODY_PARTS.length, 6);
    assert.equal(SURVIVAL_SKILLS.length, 8);
    assert.equal(CRAFT_RECIPES.length, 12);
    assert.ok(pz.zombies.length >= 25, 'should spawn campus zombie packs');
    assert.equal(pz.rivalAgents.length, 3, 'should spawn 3 rival AI agents (ally, neutral, hostile)');
    assert.equal(pz.barricades['dorm-08'].planks, 2);
    assert.equal(pz.traps.length, 1);
    assert.equal(pz.airdrops.length, 1);
  });

  it('computes PZ Moodles accurately for bleeding, infection, hypothermia, hunger, thirst, fatigue, panic, and stance', () => {
    const state = makeMockState();
    state.pz.parts.leftArm.wound = 'laceration';
    state.pz.parts.leftArm.bandaged = false;
    state.pz.parts.leftArm.infection = 35;
    state.pz.bodyTemp = 35.1;
    state.player.food = 18;
    state.player.water = 20;
    state.pz.panic = 72;
    state.pz.fatigue = 75;
    state.pz.stance = 'sneak';

    const moodles = computeMoodles(state, 24.5, 25);
    const ids = moodles.map(m => m.id);
    assert.ok(ids.includes('bleeding'));
    assert.ok(ids.includes('infected'));
    assert.ok(ids.includes('cold'));
    assert.ok(ids.includes('hungry'));
    assert.ok(ids.includes('thirsty'));
    assert.ok(ids.includes('panic-high'));
    assert.ok(ids.includes('tired'));
    assert.ok(ids.includes('overweight'));
    assert.ok(ids.includes('stance'));
  });

  it('reports only currently bleeding wound sites, dropping each independently after a dressing', () => {
    const state = makeMockState(), parts = state.pz.parts;
    Object.assign(parts.rightArm, { wound:'scratch', bandaged:false });
    Object.assign(parts.leftLeg, { wound:'laceration', bandaged:false });
    Object.assign(parts.head, { wound:'scratch', bandaged:true });
    const current = () => computeMoodles(state).find(m => m.id === 'bleeding');
    assert.deepEqual(current().sites, [{id:'rightArm',short:'右臂'},{id:'leftLeg',short:'左腿'}]);
    assert.equal(current().level, 'critical');
    bandagePart(state,'rightArm',()=>({ok:true}));
    assert.deepEqual(current().sites, [{id:'leftLeg',short:'左腿'}]);
    assert.equal(current().level, 'danger');
    bandagePart(state,'leftLeg',()=>({ok:true}));
    assert.equal(current(), undefined);
  });

  it('bandages, disinfects, and splints wounded body parts and levels up First Aid proficiency', () => {
    const state = makeMockState();
    const rpg = makeMockRpg(state);
    state.pz.parts.rightArm.wound = 'fracture';
    state.pz.parts.rightArm.bandaged = false;
    state.pz.parts.rightArm.infection = 30;
    state.pz.parts.rightArm.hp = 55;

    const bRes = bandagePart(state, 'rightArm', () => rpg.consume(state.bag.find(i => i.type === 'bandage')));
    assert.equal(bRes.ok, true);
    assert.equal(state.pz.parts.rightArm.bandaged, true);

    const dRes = disinfectOrSplintPart(state, 'rightArm', 'disinfect', () => ({ ok: true }));
    assert.equal(dRes.ok, true);
    assert.equal(state.pz.parts.rightArm.infection, 0);

    const sRes = disinfectOrSplintPart(state, 'rightArm', 'splint', () => ({ ok: true }));
    assert.equal(sRes.ok, true);
    assert.equal(state.pz.parts.rightArm.splinted, true);
  });

  it('crafts survival recipes, weapon mods, and deploys 3D spike traps & acoustic decoys', () => {
    const state = makeMockState();
    const resMod = craftSurvivalRecipe(state, 'mod-electro-weapon', () => ({ ok: true }), () => true);
    assert.equal(resMod.ok, true);
    assert.equal(state.pz.weaponMods.electro, true);

    const resTrap = craftSurvivalRecipe(state, 'deploy-spike-trap', () => ({ ok: true }), () => true);
    assert.equal(resTrap.ok, true);
    assert.equal(state.pz.traps.length, 2);
  });

  it('triggers dynamic campus meta-events (airdrop, helicopter, weather) and loots airdrop crates', () => {
    const state = makeMockState();
    const evAirdrop = triggerCampusMetaEvent(state, 'airdrop');
    assert.equal(evAirdrop.ok, true);
    assert.equal(state.pz.airdrops.length, 2);

    const lootRes = lootAirdropCrate(state, evAirdrop.drop.id, () => true);
    assert.equal(lootRes.ok, true);
    assert.ok(lootRes.gained.length >= 3);

    const evWeather = triggerCampusMetaEvent(state, 'weather');
    assert.equal(evWeather.ok, true);
    assert.equal(state.pz.weather, 'fog');
  });

  it('emits 3D acoustic noise ripples and alerts nearby campus zombies', () => {
    const state = makeMockState();
    const zed = state.pz.zombies[0];
    zed.x = 70;
    zed.z = 380;
    zed.state = 'idle';

    emitNoiseRipple(state, 61, 375, 38, '呼喊引尸声');
    assert.equal(state.pz.noiseRipples.length, 1);
    assert.equal(zed.state, 'chase');
    assert.equal(zed.targetX, 61);
  });

  it('performs melee swing with weapon mods against nearby zombies, reduces weapon durability, and credits kills', () => {
    const state = makeMockState();
    const rpg = makeMockRpg(state);
    state.pz.weaponMods.spiked = true;
    const zed = state.pz.zombies[0];
    zed.x = state.player.x + 1.5;
    zed.z = state.player.z + 1.0;
    zed.hp = 20;

    const res = performCampusMeleeSwing(state, rpg);
    assert.equal(res.ok, true);
    assert.equal(res.killed, true);
    assert.equal(zed.hp, 0);
    assert.equal(state.pz.kills, 1);
    assert.ok(state.bag[0].dur < 92, 'weapon durability should wear down slightly');
  });

  it('barricades building entrances with planks and scavenges indoor floors', () => {
    const state = makeMockState();
    const building = { id: 'dorm-08', name: '八号学生宿舍', type: 'dormitory', floors: 6, entrance: [23, 3.35, 437.5] };
    for (const z of state.pz.zombies) { z.x = 200; z.z = 480; }

    const bRes = barricadeBuilding(state, building, () => ({ ok: true }));
    assert.equal(bRes.ok, true);
    assert.equal(state.pz.barricades['dorm-08'].planks, 3);

    const sRes = scavengeBuildingFloor(state, building, () => true);
    assert.equal(sRes.ok, true);
    assert.equal(sRes.floor, 1);
    assert.equal(state.pz.barricades['dorm-08'].scavengedFloors, 1);
  });

  it('exposes all 24 MCP (Model Context Protocol v6.0) agent tools, observation, and action dispatch', () => {
    const state = makeMockState();
    const rpg = makeMockRpg(state);
    const mcp = createMcpBridge({
      getState: () => state,
      getRpg: () => rpg,
      getLayout: () => ({ buildings: [{ id: 'dorm-08', type: 'dormitory', floors: 6, entrance: [23, 3.35, 437.5] }] }),
      moveTo: (x, z) => { state.player.x = x; state.player.z = z; },
      toggleStance: (st) => { state.pz.stance = st || 'sneak'; return { ok: true, stance: state.pz.stance }; },
      toggleFlashlight: () => { state.pz.flashlightOn = !state.pz.flashlightOn; return { ok: true }; },
      shout: () => ({ ok: true }),
      swing: () => ({ ok: true }),
      fireWeapon: () => ({ ok: true }),
      interactVehicle: () => ({ ok: true }),
      tendCrop: () => ({ ok: true }),
      handleCorpse: () => ({ ok: true }),
      bandage: () => ({ ok: true }),
      clinicalTreat: () => ({ ok: true }),
      craftRecipe: () => ({ ok: true }),
      triggerEvent: () => ({ ok: true }),
      lootAirdrop: () => ({ ok: true }),
      setAgentDiplomacy: () => ({ ok: true }),
      barricade: () => ({ ok: true }),
      scavengeFloor: () => ({ ok: true }),
      enterBuilding: (id, floor, mode) => ({ ok: true, id, floor, mode }),
      exitBuilding: () => ({ ok: true }),
      interactIndoor: (propId) => ({ ok: true, propId }),
      switchScene: (sceneId) => ({ ok: true, sceneId }),
      walkToPortal: (portalId) => ({ ok: true, portalId }),
      switchModelLod: (lod) => ({ ok: true, lod }),
    });

    assert.equal(mcp.listTools().length, 26);
    const obs = mcp.observe('agent-test');
    assert.equal(obs.agentId, 'agent-test');
    assert.ok(obs.environment.time);
    assert.ok(Array.isArray(obs.visibleZombies));
    assert.ok(Array.isArray(obs.traps));
    assert.ok(Array.isArray(obs.airdrops));
    assert.equal(obs.rivalAgents.length, 3);

    const stanceRes = mcp.act('set_stance', { stance: 'sneak' });
    assert.equal(stanceRes.ok, true);
    assert.equal(state.pz.stance, 'sneak');
    assert.equal(STANCES[state.pz.stance].noiseRadius, 4.5);

    assert.equal(mcp.act('switch_scene', { sceneId: 'indoor_living' }).ok, true);
    assert.equal(mcp.act('walk_to_portal', { portalId: 'edge-north-lab' }).ok, true);
    assert.equal(mcp.act('switch_model_lod', { lod: 'three_buildings' }).ok, true);
    assert.equal(mcp.act('exit_building').ok, true);
  });

  it('ticks campus bio-metabolism, weather thermoregulation, spike traps crippling zombies, and AI follower escort', () => {
    const state = makeMockState();
    const rpg = makeMockRpg(state);
    state.pz.weather = 'rain';
    state.pz.parts.leftLeg.wound = 'scratch';
    state.pz.parts.leftLeg.bandaged = false;
    state.pz.zombies[0].x = 52;
    state.pz.zombies[0].z = 382;
    state.pz.rivalAgents[0].diplomacy = 'following';
    tickPzCampus(state, rpg, 0.5, true, () => true);
    assert.ok(state.player.water < 72);
    assert.ok(state.pz.wetness > 8);
    assert.equal(state.pz.zombies[0].crippled, true);
  });

  it('maps all 25 GLB material groups to the 16-slot 256x16 caizhi.zip texture atlas', () => {
    const glbMats = [
      'grass', 'leaf1', 'leaf2', 'leaf3', 'bark', 'stone', 'paving', 'curb',
      'soil', 'brick', 'brickdark', 'wall', 'plaster', 'roof', 'metal', 'dark',
      'glass', 'glasslight', 'trim', 'track', 'court', 'water', 'gold', 'white', 'red',
    ];
    for (const m of glbMats) {
      assert.ok(
        Number.isInteger(MAT_NAME_TO_SLOT[m]) && MAT_NAME_TO_SLOT[m] >= 0 && MAT_NAME_TO_SLOT[m] <= 15,
        `Material ${m} should map to a valid slot 0..15`
      );
    }
    const bytes = decodeCaizhiAtlas();
    assert.equal(bytes.length, 256 * 16 * 4, 'Decoded caizhi.zip atlas should be 256x16 RGBA8 (16384 bytes)');
  });

  it('keeps every baked gait grounded and continuous through the last-to-first transition', () => {
    const tpl = getExistingAssetTemplates();
    for (const key of ['survivorWalk', 'survivorAimWalk', 'npcWalk', 'walkerChase', 'runnerChase', 'bruteChase']) {
      const cycle = tpl[key];
      assert.equal(cycle.length, 7);
      const travel = cycle.map(({ pos }, j) => {
        const next = cycle[(j + 1) % cycle.length].pos;
        assert.equal(pos.length, next.length);
        let sole = Infinity, max = 0;
        for (let i = 0; i < pos.length; i += 3) {
          sole = Math.min(sole, pos[i+1]);
          const dx = pos[i] - next[i], dy = pos[i+1] - next[i+1], dz = pos[i+2] - next[i+2];
          max = Math.max(max, dx * dx + dy * dy + dz * dz);
        }
        assert.ok(Math.abs(sole) < 1e-5, key + ' foot height');
        return Math.sqrt(max);
      });
      assert.ok(Math.min(...travel) > 0.04, key + ' moving');
      assert.ok(travel.at(-1) <= Math.max(...travel.slice(0, -1)), key + ' wraparound');
      assert.ok(Math.max(...travel) < 0.69, key + ' per-frame displacement');
    }
  });

  it('bakes 7-frame articulated limb animations, 3D corpse, and 17 curved Three.js furniture & vehicle templates', () => {
    const tpl = getExistingAssetTemplates();
    assert.equal(tpl.survivorWalk.length, 7);
    assert.equal(tpl.walkerChase.length, 7);
    assert.equal(tpl.runnerChase.length, 7);
    assert.equal(tpl.bruteChase.length, 7);
    assert.ok(tpl.survivorAim && tpl.survivorAim.count > 4000);
    assert.ok(tpl.npcSurvivor && tpl.npcSurvivor.count > 4000);
    assert.ok(tpl.zombieDowned && tpl.zombieDowned.count > 3000);
    assert.ok(tpl.walker.count > 3000 && tpl.brute.count > 3000);
    assert.ok(tpl.survivorSwing.count > 100);
    assert.ok(tpl.corpse.count > 100);

    const expectedFurn = [
      'toilet', 'sink', 'bathtub', 'trashCan', 'crtTv', 'sofa', 'stove',
      'vehicleAmbulance', 'vehiclePatrol', 'vehicleVan', 'cropPlot',
      'airdropCrate', 'spikeTrap', 'shadowlessLamp', 'ivStand', 'bankerLamp', 'cafeteriaTable',
    ];
    for (const key of expectedFurn) {
      assert.ok(tpl.furniture[key], `Missing curved 3D template: ${key}`);
      assert.ok(tpl.furniture[key].count > 30, `Template ${key} should have curved geometry vertices`);
    }
  });

  it('builds in-place cutaway interiors across all 6 room modes and peels P0 landmark building meshes with raycast wall segments', () => {
    assert.equal(ALL_SCENES_ATLAS.length, 12);
    assert.equal(MAP_EDGE_PORTALS.length, 10);

    const mockBaseModel = {
      mats: [{ name: 'brick', color: [0.6, 0.3, 0.2] }, { name: 'roof', color: [0.3, 0.3, 0.3] }],
      rawMeshes: [
        { name: 'dorm-08_Floor_01', prims: [{ mat: 0, pos: new Float32Array(9), normal: new Float32Array(9), idx: new Uint32Array([0, 1, 2]) }] },
        { name: 'Source_P0_north_admin', prims: [{ mat: 1, pos: new Float32Array(9), normal: new Float32Array(9), idx: new Uint32Array([0, 1, 2]) }] },
        { name: 'Ground_Underlay', prims: [{ mat: 0, pos: new Float32Array(9), normal: new Float32Array(9), idx: new Uint32Array([0, 1, 2]) }] },
      ],
    };

    for (const mode of ['living', 'bathroom', 'cafeteria', 'clinic', 'workshop', 'library']) {
      const sc = createIndoorScene({ id: 'dorm-08', name: '8号宿舍', type: 'dormitory', x: 23, z: 421, floors: 6 }, 1, null, 0, mockBaseModel, mode);
      assert.equal(sc.roomMode, mode);
      assert.ok(sc.model.groups.length > 2);
      assert.ok(Array.isArray(sc.wallSegments));
    }

    const northCutaway = createIndoorScene(
      { id: 'north-admin', name: '北区尚学行政主楼', type: 'landmark', meshName: 'Source_P0_north_admin', x: 210.5, z: -333.4, floors: 5 },
      1, null, 0, mockBaseModel, 'auto'
    );
    assert.equal(northCutaway.roomMode, 'library');
    assert.ok(northCutaway.wallSegments.length >= 2);
  });

  it('synthesizes procedural survival sound effects safely in headless/browser environments', () => {
    const audio = new PzSoundEngine();
    assert.equal(audio.playStep(true).kind, 'step');
    assert.equal(audio.playSwing(true).kind, 'swing');
    assert.equal(audio.playGunshot(true).kind, 'gunshot');
    assert.equal(audio.playZombieGroan().kind, 'zombie_groan');
    assert.equal(audio.playSiren().kind, 'siren');
    assert.equal(audio.playLoot().kind, 'loot');
    assert.equal(audio.playTvTune().kind, 'tv_tune');
    assert.equal(audio.history.length, 7);
  });

  it('continuously moves idle zombies and rival AI agents in real time even when the player stands completely still', () => {
    const state = makeMockState();
    const rpg = makeMockRpg(state);
    // Ensure all zombies start in idle state and record initial positions
    for (const z of state.pz.zombies) z.state = 'idle';
    const z0 = state.pz.zombies[0];
    const startZX = z0.x, startZZ = z0.z;
    const ag0 = state.pz.rivalAgents[0];
    ag0.diplomacy = 'neutral';
    // Move all zombies far from ag0 so ag0 runs its autonomous patrol loop
    const startAX = ag0.x, startAZ = ag0.z;

    // Simulate 1.5 seconds with isMoving = false (player not pressing any key!)
    for (let i = 0; i < 15; i++) {
      tickPzCampus(state, rpg, 0.1, false, () => true);
    }

    assert.ok(Math.hypot(z0.x - startZX, z0.z - startZZ) > 0.2, 'Idle zombie should continuously shamble/wander even when player stands still');
    assert.ok(Number.isFinite(z0.yaw), 'Zombie should continuously update its facing yaw angle');
    assert.ok(Math.hypot(ag0.x - startAX, ag0.z - startAZ) > 0.2, 'Rival AI survivor should continuously patrol even when player stands still');
    assert.ok(Number.isFinite(ag0.yaw), 'Rival AI survivor should continuously update its facing yaw angle');
  });

  it('implements authentic Project Zomboid shove knockdown, stand-on pinning, head stomp (zero weapon wear), and physical doors + seamless walk-in', () => {
    const state = makeMockState();
    const rpg = makeMockRpg(state);
    const zed = state.pz.zombies[0];
    zed.x = state.player.x;
    zed.z = state.player.z + 1.4;
    zed.hp = 60;
    const startDur = state.bag[0].dur;

    // 1) Shove standing zombie -> knocks back & knocks down with zero weapon wear
    const shoveRes = performCampusShoveOrStomp(state, rpg, () => true);
    assert.equal(shoveRes.ok, true);
    assert.equal(shoveRes.mode, 'shove');
    assert.ok(zed.knockedDown > 2.0, 'Zombie should be knocked down to the floor');
    assert.equal(state.bag[0].dur, startDur, 'Shoving should not wear down equipped weapon');

    // 2) Stand on top of knocked-down zombie (< 1.25m) -> pins zombie so knockedDown timer does not decay
    state.player.x = zed.x;
    state.player.z = zed.z + 0.4;
    const kdBefore = zed.knockedDown;
    tickPzCampus(state, rpg, 0.5, false, () => true);
    assert.equal(zed.knockedDown, kdBefore, 'Standing on a downed zombie should pin it to the ground');

    // 3) Head Stomp downed zombie -> deals heavy crushing damage with zero weapon wear
    const stompRes = performCampusShoveOrStomp(state, rpg, () => true);
    assert.equal(stompRes.ok, true);
    assert.equal(stompRes.mode, 'stomp');
    assert.ok(zed.hp < 60, 'Stomp should deal crushing damage to downed zombie');
    assert.equal(state.bag[0].dur, startDur, 'Head stomp should not consume weapon durability');

    // 4) Physical Doors & Seamless Single-World Indoor/Outdoor Walkability (living room -> north bathroom)
    const buildings = [
      { id: 'dorm-08', name: '八号学生宿舍', type: 'dormitory', x: 23, z: 421, floors: 6, entrance: [23, 3.35, 437.5] },
    ];
    // Open door allows seamless walk-in across threshold (23.5, 427.0), living room (23, 421), and connected north bathroom (21, 412)
    assert.equal(isSeamlessInteriorWalkable(23.5, 427.0, buildings, state.pz.doors), 'walkable');
    assert.equal(isSeamlessInteriorWalkable(23.0, 421.0, buildings, state.pz.doors), 'walkable');
    assert.equal(isSeamlessInteriorWalkable(21.0, 412.0, buildings, state.pz.doors), 'walkable');
    assert.equal(detectSeamlessBuilding(21.0, 412.0, buildings)?.id, 'dorm-08');

    // Closing the front door blocks the doorway threshold!
    const doorRes = toggleCampusDoor(state, 'door-dorm-08-main');
    assert.equal(doorRes.ok, true);
    assert.equal(doorRes.open, false);
    assert.equal(isSeamlessInteriorWalkable(23.5, 427.0, buildings, state.pz.doors), 'blocked');
  });

  it('executes tactical dodge roll with stamina cost & i-frames and triggers real knockout when HP reaches 0', () => {
    const state = makeMockState();
    const rpg = makeMockRpg(state);
    const pz = ensurePzState(state);
    state.player.stamina = 80;
    const roll = performCampusDodgeRoll(state, 1, 0, () => true);
    assert.equal(roll.ok, true);
    assert.ok(roll.moved >= 2.0);
    assert.equal(state.player.stamina, 64);
    assert.ok(pz.invulnUntil > 0);

    // Verify HP is no longer locked at 1 and triggers knockoutPending when reaching 0
    rpg.game.state.hp = 4;
    pz.invulnUntil = 0;
    const z0 = pz.zombies[0];
    z0.x = state.player.x + 1.0;
    z0.z = state.player.z;
    z0.state = 'chase';
    z0.attackCooldown = 0;
    z0.knockedDown = 0;
    tickPzCampus(state, rpg, 0.1, false, () => true);
    assert.equal(rpg.game.state.hp, 0);
    assert.ok(pz.knockoutPending && pz.knockoutPending.attacker);
  });


  it("allows lethal bleeding without HP=5 lock, enforces weapon stamina/damage differences, and gates workbench recipes by distance", () => {
    const state = makeMockState();
    const rpg = makeMockRpg(state);
    const pz = ensurePzState(state);

    // 1) Bleeding can kill (HP drops to 0 and sets knockoutPending)
    rpg.game.state.hp = 0.2;
    pz.parts.leftArm.wound = "bite";
    pz.parts.leftArm.bandaged = false;
    pz.zombies.forEach(z => { z.x = 999; z.z = 999; });
    for (let i = 0; i < 12; i++) tickPzCampus(state, rpg, 0.25, false, () => true);
    assert.equal(rpg.game.state.hp, 0);
    assert.equal(pz.knockoutPending?.attacker, "失血过多");

    // 2) Weapon stamina gate & wrench vs knife damage differentiation
    const z0 = pz.zombies[0];
    z0.x = state.player.x + 2.0; z0.z = state.player.z; z0.hp = 100; z0.maxHp = 100;
    state.player.stamina = 2;
    const lowSta = performCampusMeleeSwing(state, rpg);
    assert.equal(lowSta.ok, false);
    assert.match(lowSta.message, /体力不足/);

    state.player.stamina = 80;
    pz.lastSwingAt = -10;
    const knifeHit = performCampusMeleeSwing(state, rpg);
    assert.equal(knifeHit.ok, true);
    state.bag[0].equipped = false;
    state.bag.push({ id: "wr1", type: "wrench", qty: 1, dur: 90, equipped: true });
    pz.lastSwingAt = -10;
    const wrenchHit = performCampusMeleeSwing(state, rpg);
    assert.equal(wrenchHit.ok, true);
    assert.ok(wrenchHit.dmg > knifeHit.dmg, "Wrench heavy strike should deal more damage than knife");

    // 3) Workbench distance gate blocks weapon mod far from workshop
    const farCraft = craftSurvivalRecipe(state, "mod-suppressor", () => ({ ok: true }), () => {}, { requireBench: true, benchPos: { x: -102, z: 465 } });
    assert.equal(farCraft.ok, false);
    assert.match(farCraft.message, /实训车间/);
  });

  it("enforces hardcore difficulty scaling, 8-round pistol magazine & reload, horde noise migration, night stealth, and athlete dodge discount", () => {
    const state = makeMockState();
    const rpg = makeMockRpg(state);
    const pz = ensurePzState(state);

    // 1) Difficulty scaling & Day 9 powerOut
    state.options = { difficulty: "hardcore" };
    pz.dayNumber = 9;
    const mods = getDifficultyMods(state);
    assert.equal(mods.permaDeath, true);
    assert.equal(mods.powerOut, true);
    assert.ok(mods.dmgMult > 1.5);

    // 2) Pistol 8-round magazine + 2.2s reload
    pz.magAmmo = 1;
    pz.ammo = 10;
    const z0 = pz.zombies[0];
    z0.x = state.player.x + 4; z0.z = state.player.z; z0.hp = 100; z0.maxHp = 100;
    const shot1 = fireCampusWeapon(state, rpg);
    assert.equal(shot1.ok, true);
    assert.equal(pz.magAmmo, 0);
    const shotReload = fireCampusWeapon(state, rpg);
    assert.equal(shotReload.ok, false);
    assert.equal(shotReload.reloading, true);
    assert.ok(pz.reloadUntil > performance.now() / 1000);

    // 3) Horde migration on loud noise (>= 28m alerts up to 1.25x radius)
    const farZed = pz.zombies[1];
    farZed.x = state.player.x + 62; farZed.z = state.player.z; farZed.state = "idle";
    emitNoiseRipple(state, state.player.x, state.player.z, 55, "枪声");
    assert.equal(farZed.state, "alert");

    // 4) Athlete class reduces dodge roll cost to 12 STA
    pz.survivorClass = "athlete";
    state.player.stamina = 80;
    const roll = performCampusDodgeRoll(state, 1, 0, () => true);
    assert.equal(roll.ok, true);
    assert.equal(state.player.stamina, 68);
  });
});
