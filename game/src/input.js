// Dawnpost Isles — keyboard and mouse input.
//   Pitch: W/S or ↑/↓ (S / ↓ pulls the nose up)   Roll: A/D or ←/→
//   Throttle: Shift up, Ctrl down                 Yaw: Q/E (water steering)
//   F flaps · X drop crate · C camera · M map · N sound · P pause · R restart
// Mouse: hold and drag to steer (horizontal = roll, vertical = pitch).
import { clamp } from './config.js';

export function createInput(target) {
  const keys = new Set();
  const edges = { drop: false, camera: false, pause: false, restart: false, flaps: false, map: false, mute: false };
  let drag = null; // {x, y} current pointer offset from drag start while held
  let dragStart = null;

  const down = (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    keys.add(e.code);
    switch (e.code) {
      case 'KeyX': edges.drop = true; break;
      case 'KeyC': edges.camera = true; break;
      case 'KeyP': edges.pause = true; break;
      case 'KeyR': edges.restart = true; break;
      case 'KeyF': edges.flaps = true; break;
      case 'KeyM': edges.map = true; break;
      case 'KeyN': edges.mute = true; break;
    }
  };
  const up = (e) => keys.delete(e.code);
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  window.addEventListener('blur', () => keys.clear());

  target.addEventListener('pointerdown', (e) => { dragStart = { x: e.clientX, y: e.clientY }; drag = { x: 0, y: 0 }; });
  window.addEventListener('pointermove', (e) => {
    if (dragStart) drag = { x: e.clientX - dragStart.x, y: e.clientY - dragStart.y };
  });
  window.addEventListener('pointerup', () => { dragStart = null; drag = null; });

  const held = (...codes) => codes.some((c) => keys.has(c)) ? 1 : 0;
  return {
    // Continuous flight controls, sampled each frame.
    sample() {
      let pitch = held('KeyS', 'ArrowDown') - held('KeyW', 'ArrowUp');
      let roll = held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft');
      const yaw = held('KeyE') - held('KeyQ');
      const throttleDelta = held('ShiftLeft', 'ShiftRight') - held('ControlLeft', 'ControlRight');
      if (drag) {
        roll += clamp(drag.x / 130, -1, 1);
        pitch += clamp(-drag.y / 130, -1, 1);
      }
      return {
        pitch: clamp(pitch, -1, 1),
        roll: clamp(roll, -1, 1),
        yaw,
        throttleDelta,
      };
    },
    // One-shot events; reading one consumes it.
    take(name) { const v = edges[name]; edges[name] = false; return v; },
  };
}
