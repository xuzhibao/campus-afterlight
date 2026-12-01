import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { loadCampusModel } from '../model-loader.js';
import { QUALITY_PRESETS, normalizeQuality } from './coordinator.js';

function detectSoftwareRenderer(gl) {
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const raw = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    return typeof raw === 'string' && /swiftshader|llvmpipe|software|mesa offscreen|microsoft basic render/i.test(raw);
  } catch {
    return false;
  }
}

function freezeStaticTree(root) {
  root.updateMatrixWorld(true);
  root.traverse(obj => {
    obj.matrixAutoUpdate = false;
    if (obj.isMesh) {
      obj.castShadow = false;
      obj.receiveShadow = false;
      obj.frustumCulled = true;
    }
  });
}

export function createScene(canvas, layout, status, options = {}) {
  const { quality: requestedQuality, onViewChange, onSceneChange } = options;
  const explicitQuality = typeof requestedQuality === 'string' && Object.hasOwn(QUALITY_PRESETS, requestedQuality.trim().toLowerCase())
    ? normalizeQuality(requestedQuality)
    : null;

  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: explicitQuality !== 'low',
    powerPreference: 'high-performance',
  });
  let quality = explicitQuality || (detectSoftwareRenderer(renderer.getContext()) ? 'low' : 'high');

  const computePixelRatio = q => {
    const dpr = typeof devicePixelRatio === 'number' && devicePixelRatio > 0 ? devicePixelRatio : 1;
    return Math.min(dpr, QUALITY_PRESETS[q].maxPixelRatio);
  };

  renderer.setPixelRatio(computePixelRatio(quality));
  renderer.setClearColor(0x1a2523);
  renderer.outputColorSpace = T.SRGBColorSpace;

  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-240, 240, 155, -155, 0.5, 2000);
  const center = { x: 35, z: 428 };
  let span = 520;

  let viewWidth = 0;
  let viewHeight = 0;
  let viewportDirty = true;
  let cameraDirty = true;
  let pixelRatioDirty = true;
  let modelMode = 'fallback';
  let modelLoadMs = null;

  const V = new T.Vector3();
  const N = new T.Vector2();
  const ray = new T.Raycaster();
  const groundPick = new T.Plane(new T.Vector3(0, 1, 0), -layout.groundY);
  const paint = (color, roughness = 0.89) => new T.MeshStandardMaterial({ color, roughness });

  const floor = new T.Mesh(new T.PlaneGeometry(2000, 2000), paint(0x525f47));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = layout.groundY - 0.3;
  scene.add(floor);
  freezeStaticTree(floor);

  scene.add(new T.HemisphereLight(0xfeedd7, 0x656d8a, 2.2));
  const sun = new T.DirectionalLight(0xffdfaf, 2.1);
  sun.position.set(-110, 300, 160);
  scene.add(sun);
  sun.updateMatrix();
  sun.matrixAutoUpdate = false;

  const fallback = new T.Group();
  const walls = paint(0x8b7668);
  const white = paint(0xa59c83);
  const edge = paint(0x43564e);
  for (const b of layout.buildings) {
    const o = new T.Mesh(new T.BoxGeometry(b.w, b.h, b.d), b.type === 'dormitory' ? walls : white);
    o.position.set(b.x, layout.groundY + b.h / 2, b.z);
    fallback.add(o);
    const overhang = new T.Mesh(new T.BoxGeometry(b.w + 0.5, 0.3, b.d + 0.5), edge);
    overhang.position.set(b.x, layout.groundY + b.h + 0.45, b.z);
    fallback.add(overhang);
  }
  const plaza = new T.Mesh(new T.PlaneGeometry(395, 145), paint(0x6e7565));
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.set(32, layout.groundY - 0.24, 432);
  fallback.add(plaza);
  scene.add(fallback);
  freezeStaticTree(fallback);

  const ringGeo = new T.RingGeometry(3.4, 4.35, 24);
  const bodyGeo = new T.CapsuleGeometry(1.7, 2.2, 5, 8);
  const flagGeo = new T.BoxGeometry(6.5, 3, 6.5);
  const ringPlain = new T.MeshBasicMaterial({ color: 0x97bb9e, side: T.DoubleSide });
  const ringActive = new T.MeshBasicMaterial({ color: 0xfbe1a0, side: T.DoubleSide });
  const unitShades = [paint(0x8bb6d9), paint(0xffbf78), paint(0xa8d7a4)];
  const foePaint = paint(0xc77064);
  const downPaint = paint(0x59605e);
  const placeShades = [paint(0xa7d9b2), paint(0xe8a96a)];
  const entities = new Map();
  let scannerMarker = null;

  function syncScannerMarker(scan) {
    const pos = scan?.scanner;
    const active = Boolean(pos && Number.isFinite(pos.x) && Number.isFinite(pos.z));
    if (!active) {
      if (scannerMarker?.visible) {
        scannerMarker.root.visible = false;
        scannerMarker.visible = false;
      }
      return;
    }
    if (!scannerMarker) {
      const root = new T.Group();
      root.name = 'scan-pressure-scanner';
      const beacon = new T.Mesh(new T.ConeGeometry(2.4, 6.5, 4), paint(0xd93b58, 0.5));
      beacon.position.y = 3.25;
      beacon.castShadow = false;
      beacon.receiveShadow = false;
      root.add(beacon);
      const ring = new T.Mesh(
        new T.RingGeometry(4.6, 5.6, 24),
        new T.MeshBasicMaterial({ color: 0xf46b85, side: T.DoubleSide }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.25;
      ring.castShadow = false;
      ring.receiveShadow = false;
      root.add(ring);
      scene.add(root);
      scannerMarker = { root, x: NaN, z: NaN, visible: true };
    }
    if (pos.x !== scannerMarker.x || pos.z !== scannerMarker.z) {
      scannerMarker.root.position.set(pos.x, layout.groundY + 0.5, pos.z);
      scannerMarker.x = pos.x;
      scannerMarker.z = pos.z;
    }
    if (!scannerMarker.visible) {
      scannerMarker.root.visible = true;
      scannerMarker.visible = true;
    }
  }

  function entity(key, index, isSite, isFoe = false) {
    const existing = entities.get(key);
    if (existing) return existing;
    const root = new T.Group();
    const mesh = new T.Mesh(
      isSite ? flagGeo : bodyGeo,
      isFoe ? foePaint : (isSite ? placeShades : unitShades)[index],
    );
    mesh.position.y = isSite ? 1.5 : 3.2;
    root.add(mesh);
    const ring = new T.Mesh(ringGeo, ringPlain);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.2;
    root.add(ring);
    scene.add(root);
    const value = {
      root,
      ring,
      mesh,
      isFoe,
      x: NaN,
      z: NaN,
      selected: null,
      down: null,
      seen: null,
      visible: true,
    };
    entities.set(key, value);
    return value;
  }

  function syncView(forceReadLayout = false) {
    if (forceReadLayout || viewportDirty || !viewWidth || !viewHeight) {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      viewportDirty = false;
      if (!w || !h) return false;
      if (w !== viewWidth || h !== viewHeight) {
        viewWidth = w;
        viewHeight = h;
        cameraDirty = true;
        pixelRatioDirty = true;
      }
    }
    if (!viewWidth || !viewHeight) return false;

    if (cameraDirty) {
      const adjusted = Math.max(span, span * 0.63 * viewWidth / viewHeight);
      camera.left = -adjusted / 2;
      camera.right = adjusted / 2;
      camera.top = adjusted * viewHeight / viewWidth / 2;
      camera.bottom = -camera.top;
      camera.position.set(center.x, layout.groundY + 430, center.z + 175);
      camera.lookAt(center.x, layout.groundY, center.z);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      cameraDirty = false;
    }

    if (pixelRatioDirty) {
      const ratio = computePixelRatio(quality);
      renderer.setPixelRatio(ratio);
      if (Math.abs(canvas.width - viewWidth * ratio) >= 1 || Math.abs(canvas.height - viewHeight * ratio) >= 1) {
        renderer.setSize(viewWidth, viewHeight, false);
      }
      pixelRatioDirty = false;
    }

    return true;
  }

  function handleResize() {
    viewportDirty = true;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (w && h && (w !== viewWidth || h !== viewHeight)) {
      onViewChange?.();
    }
  }

  let resizeObserver = null;
  if (typeof ResizeObserver === 'function') {
    resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(canvas);
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('resize', handleResize);
  }

  function draw(observation, selection) {
    if (!syncView(false)) return null;

    observation.units.forEach((u, i) => {
      const o = entity(u.id, i, false);
      if (u.x !== o.x || u.z !== o.z) {
        o.root.position.set(u.x, layout.groundY + 0.5, u.z);
        o.x = u.x;
        o.z = u.z;
      }
      const selected = selection.has(u.id);
      if (selected !== o.selected) {
        o.ring.material = selected ? ringActive : ringPlain;
        o.ring.scale.setScalar(selected ? 1.30 : 1);
        o.selected = selected;
      }
      const down = u.hp === 0;
      if (down !== o.down) {
        o.mesh.material = down ? downPaint : unitShades[i];
        o.mesh.rotation.z = down ? Math.PI / 2 : 0;
        o.down = down;
      }
    });

    observation.sites.forEach((s, i) => {
      const o = entity(s.id, i, true);
      if (s.x !== o.x || s.z !== o.z) {
        o.root.position.set(s.x, layout.groundY + 0.5, s.z);
        o.x = s.x;
        o.z = s.z;
      }
      const seen = Boolean(s.seen);
      if (seen !== o.seen) {
        o.ring.material = seen ? ringPlain : ringActive;
        o.seen = seen;
      }
    });

    const visibleFoes = new Set();
    for (const f of observation.encounter?.foes ?? []) {
      const o = entity(f.id, 0, false, true);
      if (f.x !== o.x || f.z !== o.z) {
        o.root.position.set(f.x, layout.groundY + 0.5, f.z);
        o.x = f.x;
        o.z = f.z;
      }
      if (!o.visible) {
        o.root.visible = true;
        o.visible = true;
      }
      visibleFoes.add(f.id);
    }
    for (const [k, o] of entities) {
      if (o.isFoe && !visibleFoes.has(k) && o.visible) {
        o.root.visible = false;
        o.visible = false;
      }
    }

    syncScannerMarker(observation.scan);

    renderer.render(scene, camera);

    return {
      calls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      geometries: renderer.info.memory.geometries,
      textures: renderer.info.memory.textures,
      pixelRatio: renderer.getPixelRatio(),
      modelMode,
    };
  }

  function beginInputQuery() {
    return syncView(true);
  }

  function screen(position) {
    if ((!viewWidth || !viewHeight || cameraDirty || viewportDirty) && !syncView(false)) {
      return { x: NaN, y: NaN };
    }
    V.set(position.x, layout.groundY + 3, position.z).project(camera);
    return {
      x: (V.x + 1) * viewWidth / 2,
      y: (1 - V.y) * viewHeight / 2,
    };
  }

  function world(x, y) {
    if ((!viewWidth || !viewHeight || cameraDirty || viewportDirty) && !syncView(false)) {
      return null;
    }
    N.set(2 * x / viewWidth - 1, 1 - 2 * y / viewHeight);
    ray.setFromCamera(N, camera);
    return ray.ray.intersectPlane(groundPick, V) ? { x: V.x, z: V.z } : null;
  }

  function pan(dx, dz) {
    if (!dx && !dz) return;
    center.x += dx;
    center.z += dz;
    cameraDirty = true;
    onViewChange?.();
  }

  function zoom(amount) {
    const nextSpan = Math.min(740, Math.max(85, span * amount));
    if (nextSpan === span) return;
    span = nextSpan;
    cameraDirty = true;
    onViewChange?.();
  }

  function setQuality(nextQuality, { silent = false } = {}) {
    const normalized = normalizeQuality(nextQuality, quality);
    if (normalized === quality) return quality;
    quality = normalized;
    pixelRatioDirty = true;
    if (!silent) onViewChange?.();
    return quality;
  }

  function dispose() {
    resizeObserver?.disconnect();
    if (typeof window !== 'undefined') {
      window.removeEventListener('resize', handleResize);
    }
  }

  const loadStartMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
  status('校园导航已就绪 · 正在载入原始建筑');
  loadCampusModel()
    .then(bytes => new GLTFLoader().parseAsync(bytes, ''))
    .then(model => {
      scene.add(model.scene);
      freezeStaticTree(model.scene);
      fallback.visible = false;
      modelMode = 'native';
      modelLoadMs = Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - loadStartMs);
      status('原始校园模型已载入');
      onSceneChange?.({ modelMode, modelLoadMs });
    })
    .catch(() => {
      modelMode = 'fallback';
      modelLoadMs = Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - loadStartMs);
      status('原始模型未载入，当前使用原坐标建筑示意');
      onSceneChange?.({ modelMode, modelLoadMs });
    });

  return {
    draw,
    screen,
    world,
    beginInputQuery,
    pan,
    zoom,
    setQuality,
    getQuality: () => quality,
    getModelState: () => ({ modelMode, modelLoadMs }),
    dispose,
  };
}
