// 3D representation of the actual campus field state; no independent wander
// or second survivor count. One model/ring per deployed survivor.
import * as THREE from 'three';
import { findClip, getAnimations, getModel, normalizeHeight } from '../assets/loader.js';
import { makeMarkerBadge } from './marker-badge.js';
import { fieldWorld } from './field.js';
import { evacuationSites } from './evacuation.js';
import { tileToWorld } from '../world/grid.js';

const COLORS = [0x60d6ff, 0xfad076, 0xb2e884, 0xe8a7cd];
const PICK_RADIUS = .85;

export function createFieldView(scene, assets) {
  const actors = new Map();
  const ringGeometry = new THREE.RingGeometry(.42, .52, 16);
  ringGeometry.rotateX(-Math.PI / 2);
  const nightGround=new THREE.RingGeometry(.45,.83,24).rotateX(-Math.PI/2);
  const nightPoint=new THREE.OctahedronGeometry(.29);
  const nightShadow=new THREE.OctahedronGeometry(.39);
  const outline=new THREE.MeshBasicMaterial({color:0x162e36,toneMapped:false});

  function create(id) {
    const color = COLORS[(id - 1) % COLORS.length];
    const name = id % 2 ? 'survivor' : 'survivor-knight';
    const mesh = getModel(assets, name);
    normalizeHeight(mesh, 1.65);
    const offset = mesh.position.y;
    const mixer = new THREE.AnimationMixer(mesh);
    const clips = getAnimations(assets, name);
    const idle = findClip(clips, 'idle');
    const walk = findClip(clips, 'walk', 'walking', 'run');
    const actions = { idle: idle && mixer.clipAction(idle), walk: walk && mixer.clipAction(walk) };
    const ring = new THREE.Mesh(ringGeometry, new THREE.MeshBasicMaterial({
      color, transparent: true, opacity: .65, depthWrite: false,
    }));
    const night=new THREE.Group();
    const contrast=new THREE.MeshBasicMaterial({color:0xa6edff,toneMapped:false});
    const feet=new THREE.Mesh(nightGround,contrast);feet.position.y=.105;
    const shade=new THREE.Mesh(nightShadow,outline);shade.position.y=2.13;
    const point=new THREE.Mesh(nightPoint,contrast);point.position.set(0,2.20,.035);
    const badge=makeMarkerBadge('#'+id,'#a6edff',2.65,1.62);
    badge.position.set(0,4.00,0);
    // This is our dispatched pawn's command badge, not an enemy reveal or
    // a light source. Keep it alongside (not under) a stationary site name.
    badge.center.set(.50,.50);
    badge.material.depthTest=false;
    badge.renderOrder=10;
    night.add(feet,shade,point,badge);night.visible=false;
    scene.add(mesh, ring,night);
    return { mesh, mixer, actions, ring, night, contrast, badge, offset, current: null, world: null };
  }

  function update(state, selectedId, dt) {
    const live = new Set();
    for (const survivor of state.survivors) {
      const f = survivor.field;
      if (!f) continue;
      const id = survivor.id;
      live.add(id);
      let actor = actors.get(id);
      if (!actor) {
        actor = create(id);
        actors.set(id, actor);
      }
      const p = fieldWorld(f);
      const before = actor.world;
      if (before && (p.x !== before.x || p.z !== before.z)) {
        actor.mesh.rotation.y = Math.atan2(p.x - before.x, p.z - before.z);
      }
      actor.world = p;
      actor.mesh.position.set(p.x, actor.offset, p.z);
      actor.ring.position.set(p.x, .07, p.z);
      actor.night.position.set(p.x,0,p.z);
      const h=state.district?.haul;
      actor.night.visible=h?.id===id && (state.phase==='night'||h.routeId==='north');
      if(actor.night.visible){
        const onSite=(h.phase==='out'&&!f.next&&!f.path.length)||h.phase==='waiting';
        actor.badge.center.x=onSite?-1.58:.50;
      }
      actor.ring.material.opacity = id === selectedId ? 1 : .55;
      actor.ring.scale.setScalar(id === selectedId ? 1.35 : 1);
      const mode = f.next ? 'walk' : 'idle';
      if (mode !== actor.current) {
        actor.actions[actor.current]?.fadeOut(.14);
        (actor.actions[mode] ?? actor.actions.idle)?.reset().fadeIn(.14).play();
        actor.current = mode;
      }
      actor.mixer.update(dt);
    }
    for (const [id, actor] of actors) {
      if (live.has(id)) continue;
      actor.mixer.stopAllAction();
      actor.mixer.uncacheRoot(actor.mesh);
      scene.remove(actor.mesh, actor.ring,actor.night);
      actor.contrast.dispose();
      actor.badge.material.map.dispose();
      actor.badge.material.dispose();
      actor.ring.material.dispose();
      actors.delete(id);
    }
  }

  function pick({ x, z }) {
    let hit = null;
    let best = PICK_RADIUS * PICK_RADIUS;
    for (const [id, a] of actors) {
      const dist = (a.world.x - x) ** 2 + (a.world.z - z) ** 2;
      if (dist < best) {
        best = dist;
        hit = id;
      }
    }
    return hit;
  }

  return { update, pick };
}

// Actual pickup/escort cells retain the same coordinates as the nav
// simulation; rings merely make the two separate jobs visible.
export function createEvacuationView(scene, grid) {
  const geometry = new THREE.RingGeometry(.43, .8, 24);
  geometry.rotateX(-Math.PI / 2);
  const markers = Object.fromEntries(Object.entries({ cargo: 0xffca46, escort: 0x64eaff })
    .map(([role, color]) => [role, new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
      color, transparent: true, opacity: .9, depthWrite: false,
    }))]));
  for (const marker of Object.values(markers)) {
    marker.visible = false;
    scene.add(marker);
  }
  return {
    update(state) {
      const sites = state.evacuation?.stage === 'evac' ? evacuationSites(state, grid) : null;
      for (const [role, marker] of Object.entries(markers)) {
        marker.visible = !!sites;
        if (!sites) continue;
        const p = tileToWorld(sites[role].x, sites[role].z);
        marker.position.set(p.x, .2, p.z);
      }
    },
  };
}
