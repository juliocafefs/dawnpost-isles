// Dawnpost Isles — the three-leg dawn campaign:
//   Leg 1 "Dawn Mail"        — drop a crate into each village's drop zone.
//   Leg 2 "Crater Run"       — thread every ring through the volcano crater.
//   Leg 3 "Home Before Light"— land on the water by the lighthouse dock,
//                              graded, before the tank runs dry.
// Owns the score, the zone/ring markers and all leg transitions. HUD text is
// produced here; rendering it is hud.js's job.
import * as THREE from 'three';
import { DROP_ZONES, HOME_ZONE, COLORS } from './config.js';
import { Crate, Splashes } from './effects.js';
import { buildRings } from './rings.js';
import { heightAt } from './terrain.js';

function glowDisc(x, z, r, color) {
  const g = new THREE.Group();
  const y = Math.max(heightAt(x, z), 0);
  const disc = new THREE.Mesh(new THREE.RingGeometry(r * 0.82, r, 40),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, side: THREE.DoubleSide }));
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = 0.6;
  g.add(disc);
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.9, r * 0.9, 260, 24, 1, true),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.07, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  pillar.position.y = 130;
  g.add(pillar);
  g.position.set(x, y, z);
  return g;
}

export function createMissions(scene, hooks) {
  const splashes = new Splashes(scene);
  const rings = buildRings(scene);
  rings.rings.forEach((r) => { r.mesh.visible = false; });

  const zoneMarkers = DROP_ZONES.map((z) => {
    const m = glowDisc(z.x, z.z, z.r, COLORS.gold);
    scene.add(m);
    return m;
  });
  const homeMarker = glowDisc(HOME_ZONE.x, HOME_ZONE.z, HOME_ZONE.r, COLORS.coral);
  homeMarker.visible = false;
  scene.add(homeMarker);

  const S = {
    leg: 1,
    score: 0,
    zonesDone: DROP_ZONES.map(() => false),
    crates: [],
    dropCooldown: 0,
    ringsPassed: 0,
    finished: false,
    won: false,
    summary: '',
    prevPos: null,
    lowFuelWarned: false,
    strandedChecked: false,
  };

  function banner(main, sub) { hooks.banner(main, sub); }
  function addScore(n, label) {
    S.score += n;
    hooks.chime();
    if (label) banner(`+${n} — ${label}`, '');
  }

  function startLeg2() {
    S.leg = 2;
    rings.rings.forEach((r) => { r.mesh.visible = true; });
    zoneMarkers.forEach((m) => { m.visible = false; });
    banner('LEG 2 — CRATER RUN', 'Climb the volcano and thread all 7 rings through the crater');
  }
  function startLeg3() {
    S.leg = 3;
    rings.rings.forEach((r) => { r.mesh.visible = false; });
    homeMarker.visible = true;
    banner('LEG 3 — HOME BEFORE LIGHT', 'Land on the water inside the coral ring by the lighthouse dock');
  }
  function finish(won, summary) {
    S.finished = true;
    S.won = won;
    S.summary = summary;
    hooks.gameOver(won, summary, S.score);
  }

  return {
    state: S,
    splashes,
    rings,
    showHomeMarker() { homeMarker.visible = true; },
    dropCrate(flight) {
      if (S.leg !== 1 || S.finished || S.dropCooldown > 0 || flight.mode !== 'air') return;
      S.dropCooldown = 2.5;
      const vel = new THREE.Vector3();
      // Inherit the plane's velocity so a fast, low pass really matters.
      const p = flight.pitch * Math.PI / 180, h = flight.heading * Math.PI / 180;
      vel.set(Math.sin(h) * Math.cos(p), Math.sin(p), -Math.cos(h) * Math.cos(p)).multiplyScalar(flight.speed);
      const crate = new Crate(scene, flight.pos.clone().add(new THREE.Vector3(0, -2.5, 0)), vel);
      S.crates.push(crate);
      hooks.dropSound();
    },
    update(dt, t, flight) {
      S.dropCooldown = Math.max(0, S.dropCooldown - dt);
      splashes.update(dt);

      // Crates in flight / at rest.
      for (const crate of S.crates) {
        const wasFlying = !crate.landed;
        crate.update(dt);
        if (wasFlying && crate.landed) {
          if (heightAt(crate.landPos.x, crate.landPos.z) < 0.4) splashes.burst(crate.landPos, 30, 2.4, 5);
          if (S.leg === 1) {
            let best = -1, bestDist = Infinity;
            DROP_ZONES.forEach((z, i) => {
              if (S.zonesDone[i]) return;
              const d = Math.hypot(crate.landPos.x - z.x, crate.landPos.z - z.z);
              if (d < bestDist) { bestDist = d; best = i; }
            });
            if (best >= 0 && bestDist <= DROP_ZONES[best].r) {
              S.zonesDone[best] = true;
              zoneMarkers[best].children[0].material.color.setHex(0x51d88a);
              const pts = 100 + Math.round(300 * (1 - bestDist / DROP_ZONES[best].r));
              addScore(pts, `${DROP_ZONES[best].name} supplied`);
              if (S.zonesDone.every(Boolean)) startLeg2();
            } else {
              banner('CRATE LOST', best >= 0 ? `${Math.round(bestDist)} m from ${DROP_ZONES[best].name} — line up and try again` : 'Off target');
            }
          }
        }
      }

      // Rings only count on leg 2.
      if (S.leg === 2 && S.prevPos) {
        const passed = rings.update(t, flight.pos, S.prevPos);
        if (passed >= 0) {
          S.ringsPassed++;
          addScore(150, `Ring ${S.ringsPassed} of ${rings.total}`);
          if (S.ringsPassed >= rings.total) startLeg3();
        }
      } else if (S.leg === 2) {
        rings.update(t, flight.pos, flight.pos);
      }

      // Touchdowns: splash always; leg 3 is graded at the home dock.
      if (flight.touchdown) {
        if (flight.touchdown.surface === 'water') splashes.burst(flight.pos, 54, 4, 8);
        if (S.leg === 3 && flight.touchdown.surface === 'water' && !S.finished) {
          const d = Math.hypot(flight.pos.x - HOME_ZONE.x, flight.pos.z - HOME_ZONE.z);
          if (d <= HOME_ZONE.r) {
            const grade = flight.touchdown.grade;
            if (grade === 'crash') finish(false, 'You came down too hard at the dock. The mail sacks are fished out, but the Dawnpost run is over.');
            else {
              const gradePts = grade === 'smooth' ? 400 : grade === 'rough' ? 200 : 60;
              const fuelBonus = Math.round(flight.fuel) * 4;
              S.score += gradePts + fuelBonus;
              finish(true, `${grade === 'smooth' ? 'A silky' : grade === 'rough' ? 'A bumpy' : 'A hard'} water landing (+${gradePts}) and ${Math.round(flight.fuel)}% fuel to spare (+${fuelBonus}). Every island has its mail before full light.`);
            }
          } else {
            banner('NOT THE HOME DOCK', 'Throttle up, take off again and settle inside the coral ring');
          }
        }
      }

      // Warnings and failure states.
      if (!S.finished) {
        if (flight.fuelEmpty && !S.lowFuelWarned) {
          S.lowFuelWarned = true;
          banner('TANK DRY', 'The engine is silent — glide for the nearest water');
        }
        if (flight.mode === 'crashed') {
          finish(false, flight.damage >= 100 && S.leg === 3 ? 'Down within sight of home. So close.' : 'The seaplane is wrecked. The dawn mail will have to wait for another pilot.');
        } else if (flight.fuelEmpty && flight.mode === 'water' && flight.speed < 0.4 && S.leg === 3) {
          const d = Math.hypot(flight.pos.x - HOME_ZONE.x, flight.pos.z - HOME_ZONE.z);
          if (d > HOME_ZONE.r) finish(false, 'Out of fuel and adrift, short of the lighthouse dock.');
        }
      }
      S.prevPos = flight.pos.clone();
    },
    // HUD data: current leg title and its objective checklist.
    objectives() {
      if (S.leg === 1) {
        return {
          title: 'LEG 1 · DAWN MAIL',
          lines: DROP_ZONES.map((z, i) => ({ text: `Drop a crate — ${z.name}`, done: S.zonesDone[i] })),
          hint: 'Fly low over a village and press X over the gold ring',
        };
      }
      if (S.leg === 2) {
        return {
          title: 'LEG 2 · CRATER RUN',
          lines: [{ text: `Thread the crater rings — ${S.ringsPassed}/${ringsTotal()}`, done: S.ringsPassed >= ringsTotal() }],
          hint: 'The gold ring is next. Mind your airspeed in the climb',
        };
      }
      return {
        title: 'LEG 3 · HOME BEFORE LIGHT',
        lines: [{ text: 'Land on the water by the lighthouse', done: S.finished && S.won }],
        hint: 'Slow, shallow, wings level — settle inside the coral ring',
      };
    },
  };
  function ringsTotal() { return 7; }
}
