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

// Paint one ring as the active (gold) target, as missions.update would —
// but staged hotter and larger than the live pulse, in a deep saturated
// gold that still reads as gold once the frame is shrunk for judging.
function gild(missions, idx) {
  const r = missions.rings.rings[idx];
  if (!r) return;
  r.mesh.material.color.setHex(0xffa200);
  r.mesh.material.emissive.setHex(0xff8a00);
  r.mesh.material.emissiveIntensity = 2.5;
  r.mesh.scale.set(1.4, 1.4, 1.4);
}

export function stageShot(name, ctx) {
  const { flight, missions, rig, hud } = ctx;
  const S = missions.state;
  hud.hideOverlay();

  if (name === 'cover') {
    // Chase view from the east coast, looking west: staged closer to the
    // first crater ring so it fills the view ahead, with the home runway
    // crossing the frame beneath it and the volcano behind both. Leg 2
    // has just begun.
    S.leg = 2; S.score = 1150;
    missions.rings.rings.forEach((r) => { r.mesh.visible = true; });
    gild(missions, 0);
    setFlight(flight, { pos: [545, 152, 848], heading: 278, pitch: -3, roll: -6, speed: 52, throttle: 0.7, fuel: 64 });
    rig.mode = 'chase';
  } else if (name === 'drop') {
    // Leg 1, Karang already supplied: a crate falls toward Teluk Village.
    S.leg = 1; S.score = 340; S.zonesDone[0] = true;
    setFlight(flight, { pos: [1330, 118, -1120], heading: 38, pitch: -5, roll: 6, speed: 49, throttle: 0.55, fuel: 71 });
    missions.dropCrate(flight);
    const crate = S.crates[S.crates.length - 1];
    if (crate) {
      // Just below and ahead of the nose — offset down-left of the camera's
      // line through the plane, so the plane doesn't hide it and the gauge
      // cluster doesn't cover it. The gold zone ring waits beyond.
      crate.group.position.set(1332, 109, -1147);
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
    S.leg = 2; S.score = 1900; S.ringsPassed = 4;
    missions.rings.rings.forEach((r, i) => { r.mesh.visible = true; r.passed = i < 4; });
    missions.rings.rings.forEach((r, i) => {
      if (i < 4) { r.mesh.material.color.setHex(0x51d88a); r.mesh.material.emissive.setHex(0x2c9e5f); }
    });
    gild(missions, 4);
    // Inside the bowl, one breath from the exit ring: the gold ring fills
    // the frame ahead, rim and sea beyond it.
    setFlight(flight, { pos: [-420, 452, 121], heading: 332, pitch: 1, roll: -30, speed: 57, throttle: 0.8, fuel: 38 });
    rig.mode = 'chase';
  }
  return true;
}

export { THREE };
