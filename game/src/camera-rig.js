// Dawnpost Isles — two cameras in one rig: a smoothed chase view that
// trails the plane without fighting its bank, and a true cockpit view from
// the pilot's eye. Toggle with C (handled in main via input events).
import * as THREE from 'three';
import { DEG, damp } from './config.js';
import { forwardVec } from './flight-model.js';
import { EYE } from './cockpit.js';

export function createCameraRig(camera, planeGroup, cockpitGroup) {
  const rig = {
    mode: 'chase',
    toggle() {
      this.mode = this.mode === 'chase' ? 'cockpit' : 'chase';
      cockpitGroup.visible = this.mode === 'cockpit';
      camera.fov = this.mode === 'cockpit' ? 68 : 60;
      camera.updateProjectionMatrix();
      return this.mode;
    },
    update(dt, flight) {
      if (this.mode === 'cockpit') {
        const eye = EYE.clone();
        planeGroup.localToWorld(eye);
        camera.position.copy(eye);
        const f = forwardVec(flight, new THREE.Vector3());
        camera.lookAt(eye.clone().add(f.multiplyScalar(60)));
        camera.rotateZ(-flight.roll * 0.82 * DEG); // the horizon banks with you
        return;
      }
      // Chase: sit behind and above, following heading (not full attitude),
      // so the camera never rolls the world upside down.
      const h = flight.heading * DEG;
      const back = new THREE.Vector3(-Math.sin(h), 0, Math.cos(h));
      const desired = flight.pos.clone()
        .addScaledVector(back, 14.5)
        .add(new THREE.Vector3(0, 4.6 + Math.sin(Math.max(0, flight.pitch) * DEG) * 6, 0));
      // Keep the camera off the ground and out of the sea.
      desired.y = Math.max(desired.y, 3.2);
      const k = 1 - Math.exp(-4.2 * dt);
      camera.position.lerp(desired, k);
      const look = flight.pos.clone();
      look.addScaledVector(forwardVec(flight, new THREE.Vector3()), 14);
      look.y += 1.2;
      camera.lookAt(look);
      camera.rotateZ(-flight.roll * 0.22 * DEG); // a hint of bank, never a fight
    },
    // Place the camera instantly (used by staged screenshots).
    snap(flight) {
      if (this.mode === 'cockpit') { this.update(0.016, flight); return; }
      const h = flight.heading * DEG;
      const back = new THREE.Vector3(-Math.sin(h), 0, Math.cos(h));
      camera.position.copy(flight.pos).addScaledVector(back, 14.5).add(new THREE.Vector3(0, 4.6, 0));
      const look = flight.pos.clone().addScaledVector(forwardVec(flight, new THREE.Vector3()), 14);
      look.y += 1.2;
      camera.lookAt(look);
      camera.rotateZ(-flight.roll * 0.22 * DEG);
    },
  };
  return rig;
}

export { damp };
