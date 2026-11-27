// Dawnpost Isles — deterministic screenshot staging. Opening the game with
// ?shot=<name>&seed=1 freezes a composed scene (plane, mission state,
// camera) so the entry's screenshots are real renders of the real game,
// framed on purpose. Sets window.__shotReady once main.js has drawn frames.
import * as THREE from 'three';

export function getShotName() {
  const q = new URLSearchParams(location.search);
  return q.get('shot');
}

function setFlight(f, v) {
  f.pos.set(v.pos[0], v.pos[1], v.pos[2]);
  f.heading = v.heading; f.pitch = v.pitch; f.roll = v.roll;
  f.speed = v.speed; f.throttle = v.throttle;
  f.flaps = v.flaps || 0;
  f.fuel = v.fuel; f.damage = v.damage || 0;
  f.vy = v.vy || 0; f.vySmooth = v.vy || 0;
  f.mode = 'air';
}

export function stageShot(name, ctx) {
  const { flight, missions, rig, hud } = ctx;
  const S = missions.state;
  hud.hideOverlay();

  if (name === 'cover') {
    // Chase view up the east coast: crater ring dead ahead, the runway
    // strip ahead-left, shoreline below. Leg 2 has just begun.
    S.leg = 2; S.score = 1150;
    missions.rings.rings.forEach((r) => { r.mesh.visible = true; });
    setFlight(flight, { pos: [620, 118, 1420], heading: 320, pitch: -2, roll: -8, speed: 52, throttle: 0.7, fuel: 64 });
    rig.mode = 'chase';
  } else if (name === 'drop') {
    // Leg 1, Karang already supplied: a crate falls toward Teluk Village.
    S.leg = 1; S.score = 340; S.zonesDone[0] = true;
    setFlight(flight, { pos: [1290, 165, -1080], heading: 35, pitch: -4, roll: 6, speed: 49, throttle: 0.55, fuel: 71 });
    missions.dropCrate(flight);
    const crate = S.crates[S.crates.length - 1];
    if (crate) {
      crate.group.position.set(1395, 96, -1175);
      crate.chute.visible = true;
      crate.vel.set(0, -6, 0);
    }
    rig.mode = 'chase';
  } else if (name === 'cockpit') {
    // Leg 3 final: through the windshield, the lighthouse and the coral
    // home ring, flaps down, tank low, sink gentle.
    S.leg = 3; S.score = 2450;
    missions.showHomeMarker();
    setFlight(flight, { pos: [1420, 40, 60], heading: 313, pitch: -5, roll: 0, speed: 33, throttle: 0.28, flaps: 2, fuel: 17, vy: -1.8 });
    rig.mode = 'chase';
    rig.toggle(); // → cockpit (also reveals the cockpit frame)
  } else if (name === 'crater') {
    // Leg 2, three rings threaded: banking onto the crater-centre ring
    // with the volcano bowl and the whole sea beyond.
    S.leg = 2; S.score = 1600; S.ringsPassed = 3;
    missions.rings.rings.forEach((r, i) => { r.mesh.visible = true; r.passed = i < 3; });
    setFlight(flight, { pos: [-292, 458, 326], heading: 329, pitch: 2, roll: -28, speed: 58, throttle: 0.8, fuel: 41 });
    rig.mode = 'chase';
  }
  return true;
}

export { THREE };
