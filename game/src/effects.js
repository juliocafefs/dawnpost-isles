// Dawnpost Isles — transient effects: falling supply crates under parachutes
// and white splash bursts when something meets the water.
import * as THREE from 'three';
import { COLORS } from './config.js';
import { heightAt } from './terrain.js';

const crateMat = new THREE.MeshStandardMaterial({ color: COLORS.gold, roughness: 0.8, flatShading: true });
const chuteMat = new THREE.MeshStandardMaterial({ color: COLORS.coral, roughness: 0.9, side: THREE.DoubleSide, flatShading: true });

// A supply crate dropped from the plane. Falls fast, then the canopy opens
// and it sways down at a steady rate. Reports where it came to rest.
export class Crate {
  constructor(scene, pos, vel) {
    this.group = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.5, 1.5), crateMat);
    box.castShadow = true;
    this.group.add(box);
    this.chute = new THREE.Mesh(new THREE.ConeGeometry(2.6, 1.4, 8, 1, true), chuteMat);
    this.chute.position.y = 3.1;
    this.chute.visible = false;
    this.group.add(this.chute);
    this.group.position.copy(pos);
    this.vel = vel.clone();
    this.age = 0;
    this.landed = false;
    this.landPos = null;
    scene.add(this.group);
  }
  update(dt) {
    if (this.landed) return true;
    this.age += dt;
    const open = this.age > 0.8;
    this.chute.visible = open;
    if (open) {
      this.vel.y = Math.max(this.vel.y - 22 * dt, -6.5);
      this.vel.x *= (1 - 0.7 * dt); this.vel.z *= (1 - 0.7 * dt);
      this.group.rotation.z = Math.sin(this.age * 2.2) * 0.16;
      this.group.rotation.x = Math.cos(this.age * 1.9) * 0.12;
    } else {
      this.vel.y -= 22 * dt;
    }
    this.group.position.addScaledVector(this.vel, dt);
    const p = this.group.position;
    const ground = Math.max(heightAt(p.x, p.z), 0);
    if (p.y <= ground + 0.8) {
      p.y = ground + 0.8;
      this.landed = true;
      this.landPos = p.clone();
      this.chute.visible = false;
      return true;
    }
    return false;
  }
  dispose(scene) { scene.remove(this.group); }
}

// Lightweight particle splashes: one Points cloud per burst, rising and
// falling under gravity, fading out over ~0.9 s.
export class Splashes {
  constructor(scene) {
    this.scene = scene;
    this.bursts = [];
  }
  burst(pos, n = 42, spread = 3.2, up = 7) {
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(n * 3);
    const vels = [];
    for (let i = 0; i < n; i++) {
      positions[i * 3] = pos.x; positions[i * 3 + 1] = pos.y + 0.3; positions[i * 3 + 2] = pos.z;
      const a = Math.random() * Math.PI * 2, r = Math.random() * spread;
      vels.push(new THREE.Vector3(Math.cos(a) * r, up * (0.5 + Math.random() * 0.8), Math.sin(a) * r));
    }
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const points = new THREE.Points(geo, new THREE.PointsMaterial({
      color: 0xeafcff, size: 1.5, transparent: true, opacity: 0.95, depthWrite: false,
    }));
    this.scene.add(points);
    this.bursts.push({ points, vels, age: 0 });
  }
  update(dt) {
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i];
      b.age += dt;
      const p = b.points.geometry.attributes.position;
      for (let j = 0; j < b.vels.length; j++) {
        b.vels[j].y -= 12 * dt;
        p.setXYZ(j, p.getX(j) + b.vels[j].x * dt, Math.max(0.15, p.getY(j) + b.vels[j].y * dt), p.getZ(j) + b.vels[j].z * dt);
      }
      p.needsUpdate = true;
      b.points.material.opacity = Math.max(0, 0.95 - b.age * 1.05);
      if (b.age > 0.95) {
        this.scene.remove(b.points);
        b.points.geometry.dispose();
        this.bursts.splice(i, 1);
      }
    }
  }
}
