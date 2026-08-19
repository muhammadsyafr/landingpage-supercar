/**
 * model-tweaks.js — shared prep for the shipped GLB (Ferrari 458 Italia,
 * FBX2glTF export). Used by both the live scene (js/scene.js) and the offline
 * shot renderer (tools/render-shots.html) so the baked stills match the page.
 *
 * Material names below come from the export itself — read with:
 *   node -e '…JSON.parse(glb json chunk).materials.map(m => m.name)'
 */
import * as THREE from 'three';

/** Paint: the only materials that get the brief's metalness 0.6 / roughness 0.35. */
export const PAINT_MATERIALS = ['Body_Color', 'Ferrari_Yellow', '_0098_DodgerBlue'];
/** Glass: tinted and semi-transparent. */
export const GLASS_MATERIALS = ['Glass_Gray', 'Taillight_Glass', 'Projector_Glass'];
/** Cabin: the stock export is bright grey/red, which fights every paint variant. */
export const INTERIOR_MATERIALS = ['Interior_light', 'Interior_dark', 'Carpet', 'Leather', 'Leather_red'];
export const WHEEL_NODES = ['wheel_fl', 'wheel_fr', 'wheel_rl', 'wheel_rr'];
/**
 * Rim + spoke hub per wheel: polished silver, matching the 'centre' hub cap.
 * Shares metal_gray with the brake rotor and the body's 'metal' trim /
 * 'steering_metal', which stay untouched.
 */
export const RIM_NODES = ['wheel', 'rim_fl', 'rim_fr', 'rim_rl', 'rim_rr'];
/**
 * The GLB names all four wheel groups' children identically ('wheel', 'brake',
 * 'tire', 'centre'). GLTFLoader.createUniqueName keeps the first and suffixes
 * the rest ('brake' -> 'brake_1'...'brake_3'), so match on the stripped name or
 * only the first wheel in node order (the rear right) gets retuned.
 */
const baseName = (name) => (name || '').replace(/_\d+$/, '');
export const RIM_COLOR = 0x8e949e;
/** Brake rotor per wheel: dark, matte. */
export const DISC_NODES = ['brake'];
export const DISC_COLOR = 0x1a1c1f;
/** Manufacturer badging — hidden by default, the page sells a fictional brand. */
export const BADGE_NODES = ['blue', 'yellow_trim'];

/**
 * Yaw the car nose to +X, scale its longest horizontal axis to `length`,
 * and drop it so the tyres sit on y = 0 with the body centred on x/z.
 * @returns {THREE.Vector3} the fitted bounding-box size
 */
export function normalizeCar(root, length = 4.7) {
  root.rotation.y = -Math.PI / 2; // modelled nose-along-Z
  const box = new THREE.Box3().setFromObject(root); // includes the yaw above
  const size = box.getSize(new THREE.Vector3());
  root.scale.setScalar(length / Math.max(size.x, size.z));
  box.setFromObject(root);
  const c = box.getCenter(new THREE.Vector3());
  root.position.sub(new THREE.Vector3(c.x, box.min.y, c.z));
  return new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3());
}

/**
 * Retunes the export's materials for a dark showcase.
 * @returns {{bodyMaterial: THREE.Material|null, wheels: THREE.Object3D[]}}
 */
export function applyShowcaseMaterials(root, { paintColor, hideBadges = true } = {}) {
  let bodyMaterial = null;

  root.traverse((o) => {
    if (!o.isMesh || !o.material) return;
    const name = o.material.name || '';

    if (name === 'Ferrari_Yellow') {
      // brand-yellow hub caps / shield trim -> neutral alloy
      o.material.color.setHex(0x8e949e);
      o.material.metalness = 0.9;
      o.material.roughness = 0.3;
    } else if (PAINT_MATERIALS.includes(name)) {
      o.material.metalness = 0.6;
      o.material.roughness = 0.35;
      if (name === 'Body_Color') bodyMaterial = o.material;
    } else if (GLASS_MATERIALS.includes(name)) {
      o.material.transparent = true;
      o.material.opacity = Math.min(o.material.opacity ?? 1, 0.42);
      o.material.roughness = 0.06;
    } else if (INTERIOR_MATERIALS.includes(name)) {
      o.material.color.setHex(name === 'Carpet' ? 0x14161a : 0x22252b);
      o.material.metalness = 0.1;
      o.material.roughness = 0.75;
    }
  });

  // Fallback if a future export renames Body_Color.
  if (!bodyMaterial) {
    root.traverse((o) => {
      if (!bodyMaterial && o.isMesh && o.material && 'metalness' in o.material) bodyMaterial = o.material;
    });
  }
  if (paintColor !== undefined) bodyMaterial?.color.set(paintColor);

  // Rim/brake meshes share metal_gray with the body trim and steering wheel,
  // so clone before tinting or every part on that material changes with them.
  root.traverse((o) => {
    if (!o.isMesh || !o.material) return;

    const base = baseName(o.name);
    if (RIM_NODES.includes(base)) {
      o.material = o.material.clone();
      o.material.color.setHex(RIM_COLOR);
      o.material.metalness = 0.9;
      o.material.roughness = 0.3;
    } else if (DISC_NODES.includes(base)) {
      o.material = o.material.clone();
      o.material.color.setHex(DISC_COLOR);
      o.material.metalness = 0.25;
      o.material.roughness = 0.85;
      // scene.environmentIntensity is 0.9 (tuned so paint/alloy reads via
      // reflection). Each wheel faces a different way around the car, so it
      // samples a different, differently-bright patch of that environment —
      // the same dark color would otherwise look like 4 different colors.
      // Killing this material's own env contribution makes it depend on
      // direct light only, so it stays the same dark shade everywhere.
      o.material.envMapIntensity = 0;
    }
  });

  if (hideBadges) {
    for (const n of BADGE_NODES) {
      const o = root.getObjectByName(n);
      if (o) o.visible = false;
    }
  }

  const wheels = WHEEL_NODES.map((n) => root.getObjectByName(n)).filter(Boolean);
  return { bodyMaterial, wheels };
}
