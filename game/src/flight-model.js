// Dawnpost Isles — arcade flight model with real teeth: lift and stall,
// throttle discipline, water and runway surfaces, fuel burn and damage.
// The plane is a point with attitude; terrain.heightAt is the ground truth.
import * as THREE from 'three';
import { PLANE, START, clamp, DEG } from './config.js';
import { heightAt, onRunway } from './terrain.js';

// Vertical distance from the plane's origin to the bottom of its floats.
export const FLOAT_CLEARANCE = 2.35;

export function createFlightState() {
  return {
    pos: new THREE.Vector3(START.x, FLOAT_CLEARANCE, START.z),
    heading: START.heading, pitch: 0, roll: 0,
    speed: 0, vy: 0, vySmooth: 0,
    throttle: 0, flaps: 0, // flaps: 0, 1, 2
    mode: 'water',         // 'water' | 'ground' | 'air' | 'crashed' | 'done'
    fuel: PLANE.fuelCapacity, damage: 0,
    stalled: false, fuelEmpty: false,
    touchdown: null,       // filled for one frame on a landing: {surface, grade, vy}
    time: 0,
  };
}

const fwd = new THREE.Vector3();
export function forwardVec(s, out = fwd) {
  const p = s.pitch * DEG, h = s.heading * DEG;
  out.set(Math.sin(h) * Math.cos(p), Math.sin(p), -Math.cos(h) * Math.cos(p));
  return out;
}

function stallSpeed(s) {
  return s.flaps === 2 ? PLANE.stallSpeedFlaps : s.flaps === 1 ? 21.5 : PLANE.stallSpeed;
}

function gradeLanding(vy, roll) {
  if (vy < -6.5 || Math.abs(roll) > 32) return 'crash';
  if (vy < -4.2 || Math.abs(roll) > 20) return 'hard';
  if (vy < -2.1 || Math.abs(roll) > 10) return 'rough';
  return 'smooth';
}

function applyDamage(s, amount) {
  s.damage = clamp(s.damage + amount, 0, 100);
  if (s.damage >= 100) { s.mode = 'crashed'; s.throttle = 0; }
}

// input: {pitch:-1..1 (pull up +), roll:-1..1 (right +), throttleDelta:-1|0|1, yaw:-1..1}
export function stepFlight(s, input, dt) {
  s.touchdown = null;
  if (s.mode === 'crashed' || s.mode === 'done') return s;
  s.time += dt;

  // --- controls ---
  if (input.throttleDelta) {
    s.throttle = clamp(s.throttle + input.throttleDelta * dt * 0.55, 0, 1);
  }
  if (s.fuel <= 0) { s.fuel = 0; s.fuelEmpty = true; s.throttle = 0; }

  const groundH = heightAt(s.pos.x, s.pos.z);
  const overWater = groundH < 0.4;
  const airborne = s.mode === 'air';

  // --- attitude ---
  const authority = airborne ? clamp(s.speed / 30, 0.22, 1) : clamp(s.speed / 30, 0.05, 0.5);
  s.pitch += (input.pitch || 0) * PLANE.pitchRate * authority * dt;
  s.pitch = clamp(s.pitch, -38, 30);
  if (!airborne && s.speed < PLANE.liftOffSpeed - 4) s.pitch = clamp(s.pitch, -2, 9);

  const rollTarget = (input.roll || 0) * 58;
  const rollStep = PLANE.rollRate * dt;
  s.roll += clamp(rollTarget - s.roll, -rollStep, rollStep);

  const turnAuthority = airborne ? clamp(s.speed / 45, 0.2, 1.15) : clamp(s.speed / 40, 0, 0.6);
  s.heading += s.roll * PLANE.turnPerRoll * turnAuthority * dt;
  s.heading += (input.yaw || 0) * (airborne ? 9 : 16) * dt;
  s.heading = ((s.heading % 360) + 360) % 360;

  // --- longitudinal physics ---
  const thrust = s.throttle * PLANE.maxThrust * (1 - s.damage * 0.0035);
  const flapDrag = s.flaps * 0.22;
  const drag = PLANE.dragK * (1 + flapDrag) * s.speed * s.speed + PLANE.parasiteDrag;
  let accel = thrust - drag - 9.81 * Math.sin(s.pitch * DEG);
  if (!airborne) accel -= (overWater ? PLANE.waterDrag : 0.9) * (s.speed > 0.5 ? 1 : 0) * (s.throttle > 0.05 ? 0.35 : 1);
  s.speed = Math.max(0, s.speed + accel * dt);
  if (s.speed > PLANE.maxSpeedSoft) s.speed = Math.max(PLANE.maxSpeedSoft, s.speed - 14 * dt);

  // --- vertical: flight path minus the sink of a stalled wing ---
  const stall = stallSpeed(s);
  s.stalled = airborne && s.speed < stall;
  let vy = s.speed * Math.sin(s.pitch * DEG);
  if (airborne && s.speed < stall) vy -= (stall - s.speed) * 0.30;
  if (airborne && s.damage > 55) vy -= (s.damage - 55) * 0.02; // a bent wing sinks
  s.vy = vy;
  s.vySmooth += (vy - s.vySmooth) * Math.min(1, dt * 5);

  // --- integrate ---
  forwardVec(s, fwd);
  s.pos.x += fwd.x * s.speed * dt;
  s.pos.z += fwd.z * s.speed * dt;
  s.pos.y += vy * dt;

  // --- fuel ---
  if (s.throttle > 0.02 || airborne) {
    s.fuel = Math.max(0, s.fuel - (PLANE.fuelBurn + s.throttle * PLANE.fuelBurnThrottle) * dt);
  }

  // --- surface contact ---
  const newGroundH = heightAt(s.pos.x, s.pos.z);
  const newOverWater = newGroundH < 0.4;
  if (newOverWater && s.pos.y <= FLOAT_CLEARANCE + 0.05) {
    if (airborne) {
      const grade = gradeLanding(s.vySmooth, s.roll);
      s.touchdown = { surface: 'water', grade, vy: s.vySmooth };
      if (grade === 'crash') { applyDamage(s, 60); }
      else if (grade === 'hard') applyDamage(s, 26);
      else if (grade === 'rough') applyDamage(s, 9);
      if (s.mode !== 'crashed') s.mode = 'water';
    }
    if (s.mode !== 'crashed') {
      s.mode = 'water';
      s.pos.y = FLOAT_CLEARANCE + Math.sin(s.time * 1.7) * 0.06; // gentle bob
      s.vy = 0;
      if (s.speed > PLANE.liftOffSpeed && s.pitch > 4 && s.fuel > 0) s.mode = 'air'; // rotate!
    }
  } else if (s.pos.y - FLOAT_CLEARANCE <= newGroundH) {
    // Land contact: runway, or terrain.
    if (onRunway(s.pos.x, s.pos.z)) {
      if (airborne) {
        const grade = gradeLanding(s.vySmooth, s.roll);
        s.touchdown = { surface: 'runway', grade, vy: s.vySmooth };
        if (grade === 'crash') applyDamage(s, 55);
        else if (grade === 'hard') applyDamage(s, 22);
        else if (grade === 'rough') applyDamage(s, 7);
        if (s.mode !== 'crashed') s.mode = 'ground';
      }
      if (s.mode !== 'crashed') {
        s.mode = 'ground';
        s.pos.y = newGroundH + FLOAT_CLEARANCE;
        s.vy = 0;
        if (s.speed > PLANE.liftOffSpeed && s.pitch > 4 && s.fuel > 0) s.mode = 'air';
      }
    } else if (airborne) {
      // Struck terrain away from the strip.
      if (s.vySmooth < -5.5 || s.speed > 42) { applyDamage(s, 100); }
      else {
        applyDamage(s, 38);
        if (s.mode !== 'crashed') { s.mode = 'ground'; s.speed = Math.min(s.speed, 8); }
      }
      s.pos.y = newGroundH + FLOAT_CLEARANCE;
    } else {
      // Rolling over rough ground: follow it, bleed speed, punish climbs.
      s.pos.y = newGroundH + FLOAT_CLEARANCE;
      s.speed = Math.max(0, s.speed - 6 * dt);
      if (s.speed <= 0.2 && s.throttle < 0.1) applyDamage(s, 0); // parked in the rough
    }
  } else if (s.mode !== 'air' && s.pos.y > FLOAT_CLEARANCE + 0.4) {
    s.mode = 'air';
  }
  return s;
}

// Apply the flight state to the plane's Object3D.
export function posePlane(group, s) {
  group.position.copy(s.pos);
  group.rotation.order = 'YXZ';
  group.rotation.y = -s.heading * DEG;
  group.rotation.x = s.pitch * DEG;
  group.rotation.z = -s.roll * DEG;
}
