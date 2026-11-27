// Dawnpost Isles — the cockpit interior shown in cockpit camera: a dark
// dashboard with a lit gauge strip, glareshield, windshield pillars and a
// yoke. It is a child of the plane group, so it inherits the flight pose;
// the exterior shell is single-sided, so from the pilot's seat you see the
// frame, the prop and the world — not the inside of the fuselage.
import * as THREE from 'three';
import { COLORS } from './config.js';

const mat = (hex, opts = {}) => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.85, metalness: 0.05, ...opts });

export function buildCockpit() {
  const g = new THREE.Group();
  const dark = mat(0x1a242c), darker = mat(0x11181e);

  // Main panel: a wide slab ahead of the pilot, tilted back slightly.
  const panel = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.95, 0.16), dark);
  panel.position.set(0, -0.18, -1.78);
  panel.rotation.x = 0.16;
  g.add(panel);
  // Lit gauge strip across the panel (the DOM cluster below echoes it).
  const strip = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.5, 0.05),
    mat(0x0c1418, { emissive: 0xffc44d, emissiveIntensity: 0.16 }));
  strip.position.set(0, -0.05, -1.87);
  strip.rotation.x = 0.16;
  g.add(strip);
  // Six gauge bezels as dark rings with warm glass.
  for (let i = 0; i < 6; i++) {
    const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.022, 6, 18), mat(0xc8b28a, { roughness: 0.4, metalness: 0.5 }));
    bezel.position.set(-0.92 + i * 0.37, -0.05, -1.9);
    bezel.rotation.x = 0.16;
    g.add(bezel);
    const glass = new THREE.Mesh(new THREE.CircleGeometry(0.105, 18),
      mat(0x24333d, { emissive: 0x9fd4de, emissiveIntensity: 0.25 }));
    glass.position.set(-0.92 + i * 0.37, -0.05, -1.895);
    glass.rotation.x = 0.16;
    g.add(glass);
  }
  // Glareshield lip over the panel.
  const shield = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.1, 0.5), darker);
  shield.position.set(0, 0.36, -1.72);
  g.add(shield);
  // Windshield pillars and top frame.
  for (const side of [-1, 1]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.5, 0.11), dark);
    pillar.position.set(side * 1.18, 0.75, -1.66);
    pillar.rotation.x = 0.28;
    g.add(pillar);
    const sidePanel = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.8, 1.6), dark);
    sidePanel.position.set(side * 1.24, -0.35, -0.8);
    g.add(sidePanel);
  }
  const topBar = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.11, 0.11), dark);
  topBar.position.set(0, 1.42, -1.86);
  g.add(topBar);
  // Compass ball on the glareshield.
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8),
    mat(COLORS.coral, { emissive: COLORS.coral, emissiveIntensity: 0.35 }));
  ball.position.set(0, 0.48, -1.7);
  g.add(ball);
  // Yoke column and wheel.
  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.7, 6), darker);
  column.position.set(0, -0.62, -1.35);
  column.rotation.x = 0.9;
  g.add(column);
  const yoke = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.035, 6, 16, Math.PI), dark);
  yoke.position.set(0, -0.38, -1.52);
  yoke.rotation.z = Math.PI;
  g.add(yoke);

  g.visible = false;
  return g;
}

// Pilot eye position in plane-local space.
export const EYE = new THREE.Vector3(0, 0.72, -0.25);
