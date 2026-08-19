/**
 * scene.js — Three.js stage for the Superio showcase.
 *
 * Owns: renderer, camera, 3 lights (hemisphere + key + accent rim),
 * environment reflections, the car object, and the scroll->rotation mapping.
 *
 * It does NOT own the scroll position: main.js feeds it a 0..1 progress
 * value from ScrollTrigger. Rendering is driven by gsap.ticker (see main.js)
 * so Lenis, ScrollTrigger and Three all advance on one clock.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildSupercar } from './supercar.js';
import { normalizeCar, applyShowcaseMaterials } from './model-tweaks.js';

const TAU = Math.PI * 2;

/** How many full turns the car makes across the whole page. */
export const TURNS = 2;

/** Rotation easing factor — higher = snappier, lower = more inertia. */
const LERP = 0.08;

/**
 * Car size dial. 1 = the sweep envelope fits its band exactly (the framing the
 * vanilla build ships). Values above 1 pull the camera in by that factor, so
 * the car renders that much larger inside the same band.
 *
 * The fit is worst-case — the envelope covers every yaw angle, is padded 2% and
 * carries ±0.08 for the float bob — so the first thing extra fill eats is that
 * slack plus the 9px gutter, not the copy. Past roughly 1.25 the 45°/135° yaw
 * corners start reaching the hero type bands on short laptop viewports.
 */
const CAR_FILL = 1.15;

/**
 * Asphalt scroll rate, in texture repeats per metre of travel. Positive =
 * markings sweep backwards against the car (the reading you want); higher is a
 * faster-looking ground for the same car speed.
 */
const ROAD_SCROLL = 0.12;

const lerp = (a, b, t) => a + (b - a) * t;

export function createScene({ canvas, modelUrl, accent = 0xa81c1c, reducedMotion = false, getBand = null }) {
  const isMobile = window.matchMedia('(max-width: 820px)').matches;
  const quality = isMobile || (navigator.hardwareConcurrency || 8) <= 4 ? 'low' : 'high';

  // ---- renderer ------------------------------------------------------------
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: quality === 'high',
    alpha: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, quality === 'high' ? 2 : 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();

  /* Long lens (22° vertical, ~60mm equivalent) rather than a wide 34: the sweep
     envelope's near-side rings are what inflate the fitted distance, so a longer
     lens shrinks that perspective slack and the car renders markedly larger
     inside the same band — the product-photography trick, not a zoom hack. */
  const camera = new THREE.PerspectiveCamera(22, 1, 0.1, 100);
  camera.position.set(5.4, 2.0, 6.6);
  camera.lookAt(0, 0.62, 0);

  // ---- lights: hemisphere + key + accent rim -------------------------------
  const hemi = new THREE.HemisphereLight(0x9fb4ff, 0x07080a, 0.45);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(0xffffff, 2.6);
  key.position.set(4.5, 6.5, 4.0);
  scene.add(key);

  const rim = new THREE.DirectionalLight(accent, 2.4);
  rim.position.set(-5.5, 2.2, -4.5);
  scene.add(rim);

  // Environment map so metalness 0.6 has something to reflect.
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.9; // metal needs reflections to read as paint/alloy
  pmrem.dispose();

  // ---- car -----------------------------------------------------------------
  // travel -> pivot -> bob keeps the jobs separate: `travel` slides the car
  // sideways (drive-by section), `pivot` spins it, `bob` floats it. Rotation
  // therefore always happens about the car's own centre, wherever it has
  // travelled to.
  const travel = new THREE.Group();         // horizontal drive-by offset
  const pivot = new THREE.Group();          // rotated by scroll/drag
  const bob = new THREE.Group();            // subtle floating offset
  pivot.add(bob);
  travel.add(pivot);
  scene.add(travel);

  let bodyMaterial = null;
  const targetColor = new THREE.Color(accent);

  function mountProcedural() {
    const car = buildSupercar({ quality, color: accent, accent });
    bodyMaterial = car.bodyMaterial;
    bob.add(car.group);
    return car.group;
  }

  const wheels = [];
  let wheelRadius = 0.35;   // measured from the loaded model in measureCar()

  /* ---- road surface (drive-by section) --------------------------------
     A single textured plane, hidden and fully transparent until the drive-by
     section asks for it, so the rest of the page keeps its "car floating on
     the page background" look. The asphalt, edge lines and dashed centre line
     are painted into a CanvasTexture — no image asset to download — and the
     texture's offset scrolls to sell the motion.                          */

  const roadGroup = new THREE.Group();      // yawed to match the travel axis
  let roadMesh = null;
  let roadMat = null;
  let roadTex = null;

  function buildRoad() {
    const size = 512;
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d');

    ctx.fillStyle = '#0e1013';
    ctx.fillRect(0, 0, size, size);
    // asphalt grain
    for (let i = 0; i < 7000; i++) {
      ctx.fillStyle = `rgba(255,255,255,${Math.random() * 0.035})`;
      ctx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
    }
    // shoulder lines (the plane's V axis runs across the road)
    ctx.fillStyle = 'rgba(244,242,238,0.42)';
    ctx.fillRect(0, 46, size, 5);
    ctx.fillRect(0, size - 51, size, 5);
    // dashed centre line
    ctx.fillStyle = 'rgba(244,242,238,0.8)';
    for (let x = 0; x < size; x += 128) ctx.fillRect(x, size / 2 - 4, 74, 8);

    // Fade both across-road edges to transparent, otherwise the plane ends in a
    // hard horizontal seam that reads as a slab instead of a road.
    const fade = ctx.createLinearGradient(0, 0, 0, size);
    fade.addColorStop(0, 'rgba(0,0,0,1)');
    fade.addColorStop(0.22, 'rgba(0,0,0,0)');
    fade.addColorStop(0.78, 'rgba(0,0,0,0)');
    fade.addColorStop(1, 'rgba(0,0,0,1)');
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, size, size);
    ctx.globalCompositeOperation = 'source-over';

    roadTex = new THREE.CanvasTexture(c);
    roadTex.wrapS = roadTex.wrapT = THREE.RepeatWrapping;
    roadTex.repeat.set(12, 1);
    roadTex.colorSpace = THREE.SRGBColorSpace;
    roadTex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

    roadMat = new THREE.MeshStandardMaterial({
      map: roadTex,
      roughness: 0.92,
      metalness: 0,
      transparent: true,
      opacity: 0,
    });
    roadMesh = new THREE.Mesh(new THREE.PlaneGeometry(180, 15), roadMat);
    roadMesh.rotation.x = -Math.PI / 2;
    roadMesh.position.y = -0.004;          // just under the tyres
    roadGroup.add(roadMesh);
    roadGroup.visible = false;
    scene.add(roadGroup);
  }

  /** Drive-by state. */
  let roadActive = false;
  let roadProgress = 0;      // 0..1 across the section
  let roadFade = 0;          // eased 0..1 for the surface opacity
  let travelX = 0;           // metres along the screen-horizontal axis
  let travelSpan = 12;       // recomputed on resize: exit-to-exit distance
  const travelDir = new THREE.Vector3(1, 0, 0);
  let driveYaw = 0;          // yaw that points the nose along travelDir

  /**
   * Called by the drive-by section. `progress` 0..1 slides the car from off
   * the left edge to off the right edge; leaving the section hands rotation
   * and position back to the scroll mapping.
   */
  function setRoad(active, progress = 0) {
    roadActive = active;
    roadProgress = progress;
  }

  /**
   * Loads `modelUrl` when it exists, otherwise falls back to the procedural
   * supercar in supercar.js. Reports 0..1 download progress.
   *
   * The shipped GLB is Draco-compressed, so GLTFLoader needs a DRACOLoader
   * with a decoder path (wasm + worker glue, pulled from jsDelivr).
   */
  async function load(onProgress = () => {}) {
    let loadedGlb = false;
    if (modelUrl) {
      try {
        const head = await fetch(modelUrl, { method: 'HEAD' });
        if (head.ok) {
          const draco = new DRACOLoader().setDecoderPath(
            '/draco/'
          );
          const loader = new GLTFLoader().setDRACOLoader(draco);
          const gltf = await loader.loadAsync(modelUrl, (e) => {
            if (e.total) onProgress(e.loaded / e.total);
          });
          draco.dispose();

          const root = gltf.scene;

          // Orientation + scale + material retune live in model-tweaks.js so
          // tools/render-shots.html bakes stills from the exact same setup.
          const fitted = normalizeCar(root, 4.7);
          const prepped = applyShowcaseMaterials(root, { paintColor: targetColor });
          bodyMaterial = prepped.bodyMaterial;
          wheels.push(...prepped.wheels);

          bob.add(root);
          // No ground plane / glow pool under the car by request — the car
          // floats on the page background.
          void fitted;
          loadedGlb = true;
        }
      } catch {
        /* fall through to procedural */
      }
    }
    if (!loadedGlb) mountProcedural();
    measureCar();   // the fit depends on the real bbox
    resize();
    onProgress(1);
    return { loadedGlb, wheelCount: wheels.length };
  }

  // ---- scroll -> rotation mapping -----------------------------------------
  // scrollProgress (0..1 from ScrollTrigger.self.progress) is multiplied by
  // TURNS full revolutions. dragOffset is added on top by the pointer handler
  // and decays back to 0 on release, handing control back to the scroll.
  let scrollProgress = 0;
  let dragOffset = 0;
  let dragPitch = 0;
  let currentY = 0;
  let currentX = 0;
  let dragging = false;

  function setScrollProgress(p) {
    scrollProgress = p;
  }

  // ---- drag to rotate ------------------------------------------------------
  let lastX = 0, lastY = 0;

  function onDown(e) {
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
    canvas.setPointerCapture?.(e.pointerId);
    canvas.classList.add('is-grabbing');
  }
  function onMove(e) {
    if (!dragging) return;
    dragOffset += (e.clientX - lastX) * 0.006;
    dragPitch = THREE.MathUtils.clamp(dragPitch + (e.clientY - lastY) * 0.003, -0.35, 0.35);
    lastX = e.clientX;
    lastY = e.clientY;
  }
  function onUp(e) {
    if (!dragging) return;
    dragging = false;
    canvas.releasePointerCapture?.(e.pointerId);
    canvas.classList.remove('is-grabbing');
  }

  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);
  canvas.addEventListener('lostpointercapture', onUp);

  // ---- frame ---------------------------------------------------------------
  function frame(timeSec) {
    /* Rotation: the scroll mapping normally owns it, but the drive-by section
       locks the car to a profile yaw so it reads as driving across the frame.
       `driveYaw` is chosen so the nose points along the travel axis, and the
       target is unwrapped to the nearest equivalent angle of the current
       rotation so the car turns the short way instead of spinning up. */
    let targetY = scrollProgress * TURNS * TAU + dragOffset;
    if (roadActive) {
      const turns = Math.round((currentY - driveYaw) / TAU);
      targetY = driveYaw + turns * TAU + dragOffset;
    }
    currentY = lerp(currentY, targetY, LERP);
    currentX = lerp(currentX, dragPitch, LERP);
    pivot.rotation.y = currentY;
    pivot.rotation.x = currentX;

    // release -> ease the manual offset away so scroll owns rotation again
    if (!dragging) {
      dragOffset = lerp(dragOffset, 0, 0.04);
      dragPitch = lerp(dragPitch, 0, 0.04);
    }

    /* Drive-by: slide along the screen-horizontal axis, left edge -> right
       edge, and fade the road surface in underneath. */
    const travelTarget = roadActive ? (roadProgress - 0.5) * travelSpan : 0;
    travelX = lerp(travelX, travelTarget, roadActive ? 0.14 : 0.06);
    travel.position.copy(travelDir).multiplyScalar(travelX);

    roadFade = lerp(roadFade, roadActive ? 1 : 0, 0.07);
    if (roadMat) {
      roadMat.opacity = roadFade;
      roadGroup.visible = roadFade > 0.01;
      /* Scroll the asphalt AGAINST the travel: the lane markings must sweep
         backwards past the car, the way ground does from inside a moving car.
         Increasing offset.x drags the pattern toward -U, which is the opposite
         of the car's travel — the previous negative sign moved the markings
         WITH the car and killed the sense of speed. */
      if (roadTex) roadTex.offset.x = travelX * ROAD_SCROLL;
    }

    if (wheels.length) {
      /* Roll direction: increasing rotation.x rolls the wheel toward the model's
         local +Z, and on this export the NOSE faces local -Z (normalizeCar yaws
         the root -90°, which maps local -Z onto the pivot's +X). So forward is
         NEGATIVE rotation.x — hence the minus signs. Scrolling down increases
         both scroll rotation and road travel, so both now roll forward.
         On the road the roll matches DISTANCE travelled (no visible slip);
         elsewhere it tracks the turntable rotation. */
      const spin = roadFade > 0.02 ? -travelX / wheelRadius : -currentY * 3.4;
      for (const w of wheels) w.rotation.x = spin;
    }

    // subtle float — suppressed on the road, where the car should sit planted
    const floatAmp = reducedMotion ? 0 : 0.055 * (1 - roadFade);
    bob.position.y = Math.sin(timeSec * 1.15) * floatAmp;

    if (bodyMaterial) bodyMaterial.color.lerp(targetColor, 0.09); // paint cross-fade on variant switch

    // Eased horizontal framing (hero centred, copy-heavy sections off-centre).
    if (Math.abs(focusCurrent - focusTarget) > 0.0005) {
      focusCurrent = lerp(focusCurrent, focusTarget, 0.06);
      applyFraming();
    }

    renderer.render(scene, camera);
  }

  /* ---- framing ---------------------------------------------------------
     The car must stay FULLY visible at every rotation angle AND stay clear of
     the hero's type bands. Rather than hand-tuned distances:

       1. measure the car's SLICED sweep envelope (max radius per height band);
       2. declare the canvas rectangle the car is allowed to occupy (region());
       3. solve the distance at which that sphere fits the rectangle on BOTH
          axes (whichever axis is tighter wins);
       4. skew the frustum with setViewOffset so the sphere lands on the
          region's centre instead of the canvas centre.
     ------------------------------------------------------------------- */

  const CAM_DIR = new THREE.Vector3(0.62, 0.26, 0.76).normalize();

  /* Horizontal focus: 0.5 centres the car (hero, drive-by), FOCUS_X nudges it
     right so the left-hand copy of the beats/benefits sections stays clear now
     that the car is large. Shifting right costs a little size — the right edge
     becomes the binding constraint — so each focus gets its own fitted
     distance and both the offset and the distance ease between them. */
  const FOCUS_X = 0.615;
  let focusTarget = 0.5;
  let focusCurrent = 0.5;
  let distCenter = 10;
  let distFocus = 10;
  let viewW = 1;
  let viewH = 1;
  let regionCy = 0.5;
  let halfWide = 2.62;   // worst-case (diagonal) half-width, remeasured on load
  let halfTall = 1.3;    // worst-case half-height at this camera tilt (fit seed)
  let centerY = 0.64;

  /* Sliced sweep envelope: max radius per horizontal band of the car. */
  const SLICES = 14;
  const sliceR = new Float32Array(SLICES).fill(2.62);
  let sliceY0 = 0;
  let sliceDY = 1.28 / SLICES;

  const _eye = new THREE.Vector3();
  const _look = new THREE.Matrix4();
  const _view = new THREE.Matrix4();
  const _pt = new THREE.Vector3();

  /**
   * Worst-case tangent extents of the car's SWEPT ENVELOPE as seen from `dist`.
   *
   * The envelope is SLICED: per horizontal band, the largest radius any vertex
   * reaches in that band (see measureCar). One cylinder around the whole car is
   * far too pessimistic — nose and tail are low, so the tall slices are narrow —
   * and that pessimism is exactly what used to render the car small.
   *
   * Perspective is why this can't be a one-liner: the near side of the envelope
   * is closer than `dist` and therefore projects larger.
   */
  function envelopeTangents(dist) {
    _eye.copy(CAM_DIR).multiplyScalar(dist);
    _eye.y += centerY;
    _look.lookAt(_eye, new THREE.Vector3(0, centerY, 0), camera.up);
    // Matrix4.lookAt fills the rotation only, so copy + setPosition = the
    // camera's world matrix; inverting it gives the view matrix.
    _view.copy(_look).setPosition(_eye).invert();

    let tv = 0, th = 0;
    for (let s = 0; s < SLICES; s++) {
      const r = sliceR[s];
      if (r <= 0) continue;
      const yLo = sliceY0 + s * sliceDY - 0.08;          // 0.08 covers the float bob
      const yHi = sliceY0 + (s + 1) * sliceDY + 0.08;
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        const x = Math.cos(a) * r;
        const z = Math.sin(a) * r;
        for (const y of [yLo, yHi]) {
          _pt.set(x, y, z).applyMatrix4(_view);
          const depth = -_pt.z;
          if (depth <= 0.05) continue;
          th = Math.max(th, Math.abs(_pt.x) / depth);
          tv = Math.max(tv, Math.abs(_pt.y) / depth);
        }
      }
    }
    return { tv, th };
  }

  /** Smallest distance at which the envelope fits inside the region. */
  function fitDistance(tanRegionV, tanRegionH) {
    let d = Math.max(halfTall / tanRegionV, halfWide / tanRegionH) * 1.06;
    for (let i = 0; i < 10; i++) {
      const { tv, th } = envelopeTangents(d);
      const over = Math.max(tv / tanRegionV, th / tanRegionH);
      if (over <= 1.002) break;
      d *= over;                 // linear-ish: converges in 2-3 passes
    }
    return d;
  }

  /**
   * Fractions of the canvas the car may use: centre + size.
   *
   * Centred poster hero, so the car always sits on the horizontal centre line.
   * The VERTICAL band is measured from the DOM (`getBand()` reports the gap
   * between the hero's top type block and its bottom block) instead of being
   * hard-coded — change the headline or add a spec row and the framing follows,
   * which is what stops copy and car from ever overlapping again.
   */
  function region(w, h) {
    const wide = h > w ? 0.98 : w < 1100 ? 0.96 : 0.94;
    const band = getBand?.();
    // Only trust the measurement while the hero is actually on screen — a
    // resize taken further down the page would otherwise report an off-screen
    // band and aim the camera at nothing.
    const usable = band && band.top > -1 && band.bottom < h + 1 && band.bottom - band.top > 110;
    if (usable) {
      return {
        cx: 0.5,
        cy: (band.top + band.bottom) / 2 / h,
        w: wide,
        h: (band.bottom - band.top) / h,
      };
    }
    // Fallback if the hero is not in the DOM yet (or was scrolled away).
    return { cx: 0.5, cy: h > w ? 0.5 : 0.52, w: wide, h: h > w ? 0.34 : 0.46 };
  }

  /**
   * Called once the car is mounted — the bbox only means something then.
   * Builds the sliced envelope: max radius per horizontal band, sampled from
   * the real geometry so the fit is tight instead of cylinder-pessimistic.
   */
  function measureCar() {
    const box = new THREE.Box3().setFromObject(bob);
    if (box.isEmpty()) return;
    const size = box.getSize(new THREE.Vector3());
    // Rotation is about Y, so the widest the car ever gets on screen is its
    // x/z DIAGONAL, not its length.
    halfWide = Math.hypot(size.x, size.z) / 2;
    // The camera looks down by `tilt`, which tips part of that horizontal
    // reach into the vertical extent — hence the trig instead of size.y / 2.
    const tilt = Math.asin(CAM_DIR.y);
    halfTall = (size.y / 2) * Math.cos(tilt) + halfWide * Math.sin(tilt); // fit seed
    centerY = box.min.y + size.y / 2;

    sliceY0 = box.min.y;
    sliceDY = Math.max(size.y / SLICES, 1e-4);
    sliceR.fill(0);

    const v = new THREE.Vector3();
    bob.updateWorldMatrix(true, true);
    const toLocal = new THREE.Matrix4().copy(bob.matrixWorld).invert();
    const m = new THREE.Matrix4();
    bob.traverse((o) => {
      const pos = o.isMesh && o.geometry?.getAttribute?.('position');
      if (!pos) return;
      m.multiplyMatrices(toLocal, o.matrixWorld);
      const step = pos.count > 20000 ? 4 : 1;   // full precision is pointless here
      for (let i = 0; i < pos.count; i += step) {
        v.fromBufferAttribute(pos, i).applyMatrix4(m);
        const s = Math.min(SLICES - 1, Math.max(0, Math.floor((v.y - sliceY0) / sliceDY)));
        const r = Math.hypot(v.x, v.z);
        if (r > sliceR[s]) sliceR[s] = r;
      }
    });

    // Wheel radius, for rolling that matches the distance actually travelled.
    if (wheels.length) {
      const wb = new THREE.Box3().setFromObject(wheels[0]);
      const ws = wb.getSize(new THREE.Vector3());
      if (ws.y > 0.05) wheelRadius = ws.y / 2;
    }

    // Grow each slice by its neighbours so the sampling step cannot clip a
    // corner that falls between sampled vertices.
    const raw = Float32Array.from(sliceR);
    for (let i = 0; i < SLICES; i++) {
      sliceR[i] = Math.max(raw[i], raw[Math.max(0, i - 1)], raw[Math.min(SLICES - 1, i + 1)]) * 1.02;
    }
  }

  /** Fitted distance for a given horizontal focus. */
  function fitFor(cx) {
    const r = region(viewW, viewH);
    regionCy = r.cy;
    // Off-centre focus is bounded by the nearer edge, not by r.w.
    const allowedW = Math.min(r.w, 2 * Math.min(cx, 1 - cx) * 0.98);
    const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    const tanRegionV = tanV * r.h;
    const tanRegionH = tanV * (viewW / viewH) * allowedW;
    // Projected size is ~1/distance, so dividing the solved distance by
    // CAR_FILL scales the car by exactly that factor on both axes. Done here
    // rather than by inflating the region so travelSpan (which reads the fitted
    // distance) still puts the drive-by fully off-frame at both edges.
    return fitDistance(tanRegionV, tanRegionH) / CAR_FILL;
  }

  /** Applies camera distance + frustum skew for the eased focus value. */
  function applyFraming() {
    const span = FOCUS_X - 0.5;
    const t = span === 0 ? 0 : THREE.MathUtils.clamp((focusCurrent - 0.5) / span, 0, 1);
    const dist = lerp(distCenter, distFocus, t);

    camera.position.copy(CAM_DIR).multiplyScalar(dist);
    camera.position.y += centerY;
    camera.lookAt(0, centerY, 0);

    // Push the subject off-centre by skewing the frustum: a window shifted
    // left of centre moves what the camera looks at to the right of screen.
    camera.setViewOffset(
      viewW, viewH,
      (0.5 - focusCurrent) * viewW,
      (0.5 - regionCy) * viewH,
      viewW, viewH
    );
    camera.updateProjectionMatrix();
  }

  /** Sections ask for 'center' or 'right'; portrait always stays centred. */
  function setFocus(mode) {
    const portrait = viewH > viewW;
    focusTarget = !portrait && mode === 'right' ? FOCUS_X : 0.5;
  }

  function resize() {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    viewW = w;
    viewH = h;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;

    distCenter = fitFor(0.5);
    distFocus = fitFor(FOCUS_X);
    if (viewH > viewW) focusTarget = 0.5;
    applyFraming();

    const r = region(w, h);
    const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    const tanRegionH = tanV * (w / h) * r.w;
    const dist = distCenter;

    /* ---- drive-by axis ------------------------------------------------
       "Left to right on screen" is not a world axis: it is the camera's
       right vector. Deriving it here keeps the drive-by exactly horizontal
       whatever the camera angle, and the same vector yaws both the car and
       the road so the nose and the lane markings point the same way.      */
    camera.updateMatrixWorld();
    travelDir.setFromMatrixColumn(camera.matrixWorld, 0).setY(0).normalize();
    driveYaw = Math.atan2(travelDir.x, travelDir.z) - Math.PI / 2; // nose = local +X
    roadGroup.rotation.y = driveYaw;

    // Enough distance to enter fully off one edge and leave off the other.
    const visibleHalfW = tanRegionH * dist;
    travelSpan = (visibleHalfW + halfWide * 1.15) * 2;
  }

  /** Variant switch: tween the body paint toward a new hex colour. */
  function setBodyColor(hex) {
    targetColor.set(hex);
  }

  /** Accent rim light follows the variant too. */
  function setAccentColor(hex) {
    rim.color.set(hex);
  }

  buildRoad();
  window.addEventListener('resize', resize);
  resize();

  /**
   * Tears the stage down. Needed in the React port: an effect can run twice
   * (StrictMode) or the route can unmount, and a second WebGLRenderer on the
   * same canvas would fight the first for the context.
   */
  function dispose() {
    window.removeEventListener('resize', resize);
    canvas.removeEventListener('pointerdown', onDown);
    canvas.removeEventListener('pointermove', onMove);
    canvas.removeEventListener('pointerup', onUp);
    canvas.removeEventListener('pointercancel', onUp);
    canvas.removeEventListener('lostpointercapture', onUp);
    scene.traverse((o) => {
      if (!o.isMesh) return;
      o.geometry?.dispose?.();
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach((m) => m?.dispose?.());
    });
    roadTex?.dispose();
    envRT.texture.dispose();
    renderer.dispose();
  }

  return {
    frame, resize, load, setScrollProgress, setBodyColor, setAccentColor, setRoad, setFocus,
    dispose, renderer, scene, camera,
  };
}
