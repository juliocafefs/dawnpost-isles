// Dawnpost Isles — the courier seaplane: a high-wing single-prop floatplane
// built from primitives in the house livery (white body, teal wing, coral tail).
// Forward is -Z in model space; the flight model rotates the group.
import * as THREE from 'three';
import { COLORS } from './config.js';

const mat = (hex, opts = {}) => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.55, metalness: 0.08, flatShading: true, ...opts });

export function buildSeaplane() {
  const plane = new THREE.Group();
  const white = mat(COLORS.white), teal = mat(COLORS.teal), coral = mat(COLORS.coral), dark = mat(COLORS.dark);

  // Fuselage: a tapered capsule lying along Z, nose toward -Z.
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(1.15, 5.4, 6, 12), white);
  body.rotation.x = Math.PI / 2;
  body.scale.set(0.92, 1, 1.05);
  body.castShadow = true;
  plane.add(body);
  // Coral belly stripe.
  const belly = new THREE.Mesh(new THREE.CapsuleGeometry(1.02, 4.6, 4, 10), coral);
  belly.rotation.x = Math.PI / 2;
  belly.position.y = -0.55;
  belly.scale.set(0.9, 0.55, 1);
  plane.add(belly);
  // Cabin glazing.
  const cabin = new THREE.Mesh(new THREE.SphereGeometry(1.02, 12, 10),
    mat(0x9fd4de, { roughness: 0.15, metalness: 0.3 }));
  cabin.position.set(0, 0.52, -0.9);
  cabin.scale.set(0.86, 0.72, 1.25);
  plane.add(cabin);

  // High wing with a teal top, slight dihedral from two halves.
  for (const side of [-1, 1]) {
    const half = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.28, 1.9), teal);
    half.position.set(side * 2.85, 1.28, -0.55);
    half.rotation.z = side * -0.055;
    half.castShadow = true;
    plane.add(half);
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.34, 1.7), coral);
    tip.position.set(side * 5.75, 1.42, -0.55);
    plane.add(tip);
    // Wing struts down to the floats.
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 2.6, 5), dark);
    strut.position.set(side * 1.7, 0.1, -0.5);
    strut.rotation.z = side * 0.5;
    plane.add(strut);
  }

  // Tail: coral fin and stabiliser at the back (+Z).
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.9, 1.5), coral);
  fin.position.set(0, 0.95, 3.55);
  plane.add(fin);
  const stab = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.2, 1.15), coral);
  stab.position.set(0, 0.35, 3.6);
  plane.add(stab);

  // Twin floats on struts — this is a seaplane, the water is its runway.
  for (const side of [-1, 1]) {
    const float = new THREE.Mesh(new THREE.CapsuleGeometry(0.52, 4.6, 4, 8), teal);
    float.rotation.x = Math.PI / 2;
    float.position.set(side * 1.55, -1.85, 0.25);
    float.castShadow = true;
    plane.add(float);
    for (const zz of [-1.1, 1.3]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.5, 5), dark);
      leg.position.set(side * 1.35, -1.05, zz);
      leg.rotation.z = side * 0.35;
      plane.add(leg);
    }
  }

  // Nose: spinner + two-blade prop + a translucent blur disc at high rpm.
  const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.9, 10), coral);
  spinner.rotation.x = -Math.PI / 2;
  spinner.position.set(0, 0.05, -3.95);
  plane.add(spinner);
  const prop = new THREE.Group();
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.26, 3.5, 0.08), dark);
  prop.add(blade);
  const blade2 = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.26, 0.08), dark);
  prop.add(blade2);
  prop.position.set(0, 0.05, -4.15);
  plane.add(prop);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(1.85, 24),
    new THREE.MeshBasicMaterial({ color: 0xdddddd, transparent: true, opacity: 0.13, side: THREE.DoubleSide, depthWrite: false }));
  disc.position.copy(prop.position);
  plane.add(disc);

  plane.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return { group: plane, prop, disc };
}
