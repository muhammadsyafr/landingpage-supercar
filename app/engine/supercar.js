/**
 * supercar.js — procedural supercar built from Three.js primitives.
 *
 * Purpose: this is BOTH the fallback when `assets/models/supercar.glb`
 * is missing AND the source geometry for `tools/export-glb.html`,
 * which bakes this group into a real .glb you can ship.
 *
 * Primitives used: ExtrudeGeometry (side profile of the body + glass),
 * CylinderGeometry (wheels, rims, exhausts), BoxGeometry (wing, lights,
 * mirrors, splitter).
 *
 * Body material spec (from brief): metalness 0.6, roughness 0.35.
 */
import * as THREE from 'three';

export const CAR_LENGTH = 4.7; // world units, used by the camera framing

/**
 * Side-view silhouette of the LOWER body (X = length, Y = height).
 * The cabin is intentionally cut off at the belt line (~y 0.80) so the
 * greenhouse can be a separate, narrower glass extrusion on top.
 */
function bodyShape() {
  const s = new THREE.Shape();
  s.moveTo(-2.30, 0.20);                            // rear bottom
  s.lineTo(-2.34, 0.58);                            // rear deck edge
  s.quadraticCurveTo(-2.16, 0.76, -1.78, 0.80);     // rear deck
  s.quadraticCurveTo(-1.44, 0.83, -1.16, 0.84);     // rear haunch / belt start
  s.lineTo(1.16, 0.81);                             // belt line under the glass
  s.quadraticCurveTo(1.70, 0.68, 2.08, 0.60);       // hood
  s.quadraticCurveTo(2.36, 0.56, 2.40, 0.32);       // nose
  s.lineTo(2.28, 0.14);                             // front splitter lip
  s.lineTo(-1.30, 0.12);                            // flat floor
  s.closePath();
  return s;
}

/** Cabin greenhouse — narrower extrusion rising from the belt line. */
function glassShape() {
  const s = new THREE.Shape();
  s.moveTo(-1.14, 0.80);                            // rear screen base
  s.quadraticCurveTo(-1.00, 1.10, -0.52, 1.26);     // rear screen rake
  s.quadraticCurveTo(-0.10, 1.34, 0.22, 1.32);      // roof
  s.quadraticCurveTo(0.76, 1.28, 1.16, 0.80);       // windshield rake
  s.closePath();                                    // back along the belt line
  return s;
}

/**
 * @param {{quality?: 'low'|'high', color?: number, accent?: number}} opts
 * @returns {{group: THREE.Group, bodyMaterial: THREE.MeshStandardMaterial,
 *            accentMaterial: THREE.MeshStandardMaterial, wheels: THREE.Object3D[]}}
 */
export function buildSupercar(opts = {}) {
  const quality = opts.quality || 'high';
  const lowQ = quality === 'low';
  const curveSegments = lowQ ? 8 : 20;
  const radialSegments = lowQ ? 16 : 32;

  const group = new THREE.Group();
  group.name = 'Superio_Supercar';

  // ---- materials -----------------------------------------------------------
  const bodyMaterial = new THREE.MeshStandardMaterial({
    color: opts.color ?? 0xa81c1c,
    metalness: 0.6,
    roughness: 0.35,
    name: 'BodyPaint',
  });
  const accentMaterial = new THREE.MeshStandardMaterial({
    color: opts.accent ?? 0xa81c1c,
    emissive: new THREE.Color(opts.accent ?? 0xa81c1c),
    emissiveIntensity: 2.2,
    metalness: 0.2,
    roughness: 0.4,
  });
  const carbon = new THREE.MeshStandardMaterial({ color: 0x14161a, metalness: 0.5, roughness: 0.5 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x0c0d10, metalness: 0.0, roughness: 0.85 });
  const rim = new THREE.MeshStandardMaterial({ color: 0xd9dde4, metalness: 1.0, roughness: 0.18 });
  const glass = new THREE.MeshStandardMaterial({
    color: 0x05070c, metalness: 0.1, roughness: 0.08,
    transparent: true, opacity: 0.74, side: THREE.DoubleSide,
  });
  const lamp = new THREE.MeshStandardMaterial({
    color: 0xffffff, emissive: new THREE.Color(0xdce7ff), emissiveIntensity: 3.0, roughness: 0.2,
  });

  // ---- body (extruded side profile, bevelled for soft highlights) -----------
  const WIDTH = 1.92;
  const bodyGeo = new THREE.ExtrudeGeometry(bodyShape(), {
    depth: WIDTH - 0.2,
    bevelEnabled: true,
    bevelThickness: 0.09,
    bevelSize: 0.10,
    bevelOffset: 0,
    bevelSegments: lowQ ? 2 : 4,
    curveSegments,
  });
  bodyGeo.translate(0, 0, -(WIDTH - 0.2) / 2);
  bodyGeo.computeVertexNormals();
  const body = new THREE.Mesh(bodyGeo, bodyMaterial);
  body.name = 'Body';
  group.add(body);

  // ---- glass canopy --------------------------------------------------------
  // Narrower than the body so the shoulders read as bodywork, not glass.
  const GLASS_W = WIDTH - 0.46;
  const glassGeo = new THREE.ExtrudeGeometry(glassShape(), {
    depth: GLASS_W, bevelEnabled: false, curveSegments,
  });
  glassGeo.translate(0, 0, -GLASS_W / 2);
  const canopy = new THREE.Mesh(glassGeo, glass);
  canopy.position.y = -0.01; // sink into the belt line so no seam shows
  canopy.name = 'Glass';
  group.add(canopy);

  // ---- cabin interior (dark tub so the glass shows depth, not paint) -------
  const tub = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.38, 1.18), carbon);
  tub.position.set(0.02, 0.64, 0);
  group.add(tub);

  // ---- wheels (CylinderGeometry, axis rotated to Z) ------------------------
  const wheels = [];
  const R = 0.46, W = 0.34;
  const tyreGeo = new THREE.CylinderGeometry(R, R, W, radialSegments);
  const rimGeo = new THREE.CylinderGeometry(R * 0.58, R * 0.58, W * 0.9, radialSegments);
  const capGeo = new THREE.CylinderGeometry(R * 0.17, R * 0.17, W * 0.98, radialSegments / 2);
  const spokeGeo = new THREE.BoxGeometry(R * 1.05, 0.05, W * 0.42);

  for (const x of [1.45, -1.45]) {
    for (const z of [0.86, -0.86]) {
      const hub = new THREE.Group();
      hub.position.set(x, R, z);
      // Cylinder axis is Y; rotate to Z, mirrored per side so the rim face
      // (local +Y) always points outward.
      hub.rotation.x = z > 0 ? Math.PI / 2 : -Math.PI / 2;

      const tyre = new THREE.Mesh(tyreGeo, rubber);
      const disc = new THREE.Mesh(rimGeo, rim);
      const cap = new THREE.Mesh(capGeo, accentMaterial);
      hub.add(tyre, disc, cap);

      const spokes = lowQ ? 3 : 5;
      for (let i = 0; i < spokes; i++) {
        const sp = new THREE.Mesh(spokeGeo, rim);
        sp.rotation.y = (i / spokes) * Math.PI * 2; // spokes lie in the wheel plane (local XZ)
        sp.position.y = W * 0.5;
        hub.add(sp);
      }

      // arch fill so the wheel does not float inside the bodywork
      const arch = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.16, R * 1.16, 0.06, radialSegments), carbon);
      arch.position.y = -W * 0.52;
      hub.add(arch);

      group.add(hub);
      wheels.push(hub);
    }
  }

  // ---- rear wing ----------------------------------------------------------
  const wing = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.06, 1.50), carbon);
  wing.position.set(-2.10, 0.90, 0);
  wing.rotation.z = -0.10;
  group.add(wing);
  for (const z of [0.75, -0.75]) {
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.17, 0.04), carbon);
    plate.position.set(-2.10, 0.93, z);
    plate.rotation.z = -0.10;
    group.add(plate);
  }
  for (const z of [0.60, -0.60]) {
    // short stays: the blade sits close to the deck, ducktail style
    const stay = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.08), carbon);
    stay.position.set(-2.06, 0.84, z);
    group.add(stay);
  }

  // ---- lights -------------------------------------------------------------
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.10, 1.34), accentMaterial);
  tail.position.set(-2.44, 0.60, 0);
  group.add(tail);
  for (const z of [0.58, -0.58]) {
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.10, 0.42), lamp);
    head.position.set(2.30, 0.46, z);
    group.add(head);
  }

  // ---- aero + details -----------------------------------------------------
  const splitter = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 1.86), carbon);
  splitter.position.set(2.16, 0.12, 0);
  group.add(splitter);

  const diffuser = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.20, 1.62), carbon);
  diffuser.position.set(-2.32, 0.22, 0);
  group.add(diffuser);

  for (const z of [0.98, -0.98]) {
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(2.10, 0.09, 0.06), carbon);
    skirt.position.set(0, 0.17, z);
    group.add(skirt);

    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.08, 0.10), carbon);
    mirror.position.set(0.94, 0.88, z * 1.02);
    group.add(mirror);

    const intake = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.16, 0.08), carbon);
    intake.position.set(-1.10, 0.62, z * 0.99);
    group.add(intake);
  }

  for (const z of [0.26, -0.26]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.14, radialSegments / 2), rim);
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(-2.44, 0.36, z);
    group.add(pipe);
  }


  // Sit the car on the origin plane and centre it on X.
  group.position.y = 0;
  return { group, bodyMaterial, accentMaterial, wheels };
}
