// Dawnpost Isles — the Crater Run: a course of glowing rings that climbs the
// volcano, threads the crater and dives out the far side.
import * as THREE from 'three';
import { COLORS, vecToHeading } from './config.js';

// Waypoints of the course (x, altitude, z). Headings are derived from the
// direction of travel so each ring stands across the line of flight.
const COURSE = [
  [80, 150, 780],
  [-160, 300, 500],
  [-315, 452, 290],
  [-380, 468, 180],
  [-455, 448, 55],
  [-575, 295, -190],
  [-720, 165, -470],
];
export const RING_RADIUS = 26;

export function buildRings(scene) {
  const group = new THREE.Group();
  const rings = COURSE.map(([x, y, z], i) => {
    const next = COURSE[Math.min(i + 1, COURSE.length - 1)];
    const prev = COURSE[Math.max(i - 1, 0)];
    const dir = new THREE.Vector3(next[0] - prev[0], 0, next[2] - prev[2]).normalize();
    const mesh = new THREE.Mesh(
      new THREE.TorusGeometry(RING_RADIUS, 1.7, 10, 36),
      new THREE.MeshStandardMaterial({ color: COLORS.teal, emissive: COLORS.teal, emissiveIntensity: 0.5, roughness: 0.4 }),
    );
    mesh.position.set(x, y, z);
    mesh.lookAt(x + dir.x, y, z + dir.z);
    group.add(mesh);
    return { mesh, center: new THREE.Vector3(x, y, z), normal: dir, passed: false };
  });
  scene.add(group);
  return {
    rings,
    total: rings.length,
    // Index of the next ring to fly, or -1 when the course is done.
    nextIndex() { return rings.findIndex((r) => !r.passed); },
    update(t, flightPos, prevPos) {
      let newlyPassed = -1;
      const idx = this.nextIndex();
      rings.forEach((r, i) => {
        const m = r.mesh.material;
        if (r.passed) { m.color.setHex(0x51d88a); m.emissive.setHex(0x2c9e5f); }
        else if (i === idx) {
          // The active ring burns a deeper, more saturated gold than the
          // palette accent, so it stays unmistakably gold at a distance.
          m.color.setHex(0xffab1a); m.emissive.setHex(0xff9500);
          m.emissiveIntensity = 1.55 + Math.sin(t * 5) * 0.4;
          const s = 1 + Math.sin(t * 5) * 0.03;
          r.mesh.scale.set(s, s, s);
        } else { m.color.setHex(COLORS.teal); m.emissive.setHex(COLORS.teal); m.emissiveIntensity = 0.45; }
      });
      if (idx >= 0) {
        const r = rings[idx];
        const dPrev = prevPos.clone().sub(r.center).dot(r.normal);
        const dNow = flightPos.clone().sub(r.center).dot(r.normal);
        if (dPrev !== 0 && Math.sign(dPrev) !== Math.sign(dNow)) {
          const radial = flightPos.clone().sub(r.center);
          radial.addScaledVector(r.normal, -radial.dot(r.normal));
          if (radial.length() < RING_RADIUS) { r.passed = true; newlyPassed = idx; }
        }
      }
      return newlyPassed;
    },
    headingHint() {
      const idx = this.nextIndex();
      if (idx < 0) return null;
      const c = COURSE[idx];
      return { x: c[0], z: c[2], heading: vecToHeading(c[0], c[2]) };
    },
  };
}
