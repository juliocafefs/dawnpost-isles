// Dawnpost Isles — the built landmarks: runway, village huts, the lighthouse,
// trees and boats. Everything is placed with terrain.heightAt so it sits on
// the same ground the flight model collides with.
import * as THREE from 'three';
import { RUNWAY, LIGHTHOUSE, ISLANDS, COLORS, makeRng } from './config.js';
import { heightAt, onRunway } from './terrain.js';

const mat = (hex, opts = {}) => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.9, flatShading: true, ...opts });

function buildRunway(scene) {
  const g = new THREE.Group();
  const strip = new THREE.Mesh(
    new THREE.BoxGeometry(RUNWAY.halfWid * 2, 0.5, RUNWAY.halfLen * 2),
    mat(COLORS.runway, { roughness: 1 }),
  );
  strip.position.set(RUNWAY.x, RUNWAY.alt + 0.1, RUNWAY.z);
  strip.receiveShadow = true;
  g.add(strip);
  // Centreline dashes and threshold bars.
  const white = mat(0xf2efe6, { roughness: 0.7 });
  for (let z = -RUNWAY.halfLen + 40; z < RUNWAY.halfLen - 30; z += 60) {
    const dash = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.56, 22), white);
    dash.position.set(RUNWAY.x, RUNWAY.alt + 0.12, RUNWAY.z + z);
    g.add(dash);
  }
  for (const end of [-1, 1]) {
    for (let i = -3; i <= 3; i++) {
      if (i === 0) continue;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.56, 14), white);
      bar.position.set(RUNWAY.x + i * 6.4, RUNWAY.alt + 0.12, RUNWAY.z + end * (RUNWAY.halfLen - 16));
      g.add(bar);
    }
  }
  // Coral edge lights so the strip reads from the air at dawn.
  const lightGeo = new THREE.SphereGeometry(0.9, 8, 6);
  const lightMat = new THREE.MeshBasicMaterial({ color: COLORS.gold });
  for (let z = -RUNWAY.halfLen; z <= RUNWAY.halfLen; z += 60) {
    for (const side of [-1, 1]) {
      const s = new THREE.Mesh(lightGeo, lightMat);
      s.position.set(RUNWAY.x + side * (RUNWAY.halfWid + 3), RUNWAY.alt + 1, RUNWAY.z + z);
      g.add(s);
    }
  }
  scene.add(g);
}

function buildHut(x, z, rot, rng) {
  const y = heightAt(x, z);
  const hut = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(9, 5, 8), mat(0xe8dcc0));
  base.position.y = 2.5; base.castShadow = true;
  hut.add(base);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(7.6, 4.4, 4), mat(COLORS.roof));
  roof.position.y = 7.2; roof.rotation.y = Math.PI / 4; roof.castShadow = true;
  hut.add(roof);
  const door = new THREE.Mesh(new THREE.BoxGeometry(2.2, 3.4, 0.3), mat(COLORS.wood));
  door.position.set(0, 1.7, 4.1);
  hut.add(door);
  hut.position.set(x, y - 0.2, z);
  hut.rotation.y = rot + (rng() - 0.5) * 0.4;
  return hut;
}

function buildVillages(scene) {
  const rng = makeRng(777);
  for (const isl of ISLANDS.slice(1, 4)) {
    for (let i = 0; i < 6; i++) {
      const a = rng() * Math.PI * 2;
      const d = 18 + rng() * isl.r * 0.34;
      const x = isl.x + Math.cos(a) * d, z = isl.z + Math.sin(a) * d;
      if (heightAt(x, z) < 3) continue;
      scene.add(buildHut(x, z, a + Math.PI / 2, rng));
    }
    // A short wooden dock reaching into the water toward the sea lane.
    const dock = new THREE.Mesh(new THREE.BoxGeometry(4, 0.8, 46), mat(COLORS.wood));
    const dx = isl.x * 0.92, dz = isl.z + (isl.z > 0 ? 120 : -40);
    dock.position.set(dx, 0.7, dz + Math.sign(isl.z) * 20);
    dock.rotation.y = Math.atan2(isl.x, isl.z) * 0.2;
    scene.add(dock);
  }
}

// The lighthouse: striped tower on Beacon Rock plus a rotating beam.
export function buildLighthouse(scene) {
  const g = new THREE.Group();
  const y = heightAt(LIGHTHOUSE.x, LIGHTHOUSE.z);
  const bands = [0xf7f4ec, COLORS.coral, 0xf7f4ec, COLORS.coral, 0xf7f4ec];
  bands.forEach((c, i) => {
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(4.6 - i * 0.45, 5 - i * 0.45, 6, 10), mat(c));
    seg.position.y = 3 + i * 6;
    seg.castShadow = true;
    g.add(seg);
  });
  const lampRoom = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 3.6, 8),
    mat(COLORS.dark, { emissive: 0xffc44d, emissiveIntensity: 0.7 }));
  lampRoom.position.y = 33;
  g.add(lampRoom);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(4.4, 3.4, 8), mat(COLORS.dark));
  cap.position.y = 36.6;
  g.add(cap);
  const lamp = new THREE.PointLight(0xffd9a0, 2.2, 900);
  lamp.position.y = 33;
  g.add(lamp);
  // Rotating beam: a long, additive, translucent cone pivoting at the lamp.
  const beamGeo = new THREE.ConeGeometry(26, 620, 12, 1, true);
  beamGeo.translate(0, -310, 0);
  beamGeo.rotateZ(Math.PI / 2);
  const beam = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({
    color: 0xffe2a8, transparent: true, opacity: 0.16,
    blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false,
  }));
  beam.position.y = 33;
  g.add(beam);
  g.position.set(LIGHTHOUSE.x, y - 0.3, LIGHTHOUSE.z);
  scene.add(g);
  return { group: g, beam, lampY: y + 33 };
}

function buildTrees(scene) {
  const rng = makeRng(4242);
  const spots = [];
  let guard = 0;
  while (spots.length < 650 && guard++ < 20000) {
    const x = (rng() - 0.5) * 6400, z = (rng() - 0.5) * 6400 + 200;
    const h = heightAt(x, z);
    if (h < 4 || h > 195) continue;
    if (onRunway(x, z)) continue;
    const slope = Math.abs(heightAt(x + 6, z) - h) + Math.abs(heightAt(x, z + 6) - h);
    if (slope > 7) continue;
    spots.push([x, h, z, 0.7 + rng() * 0.9]);
  }
  const trunkGeo = new THREE.CylinderGeometry(0.5, 0.8, 3.4, 5);
  const crownGeo = new THREE.ConeGeometry(3.4, 9, 6);
  const trunks = new THREE.InstancedMesh(trunkGeo, mat(COLORS.wood), spots.length);
  const crowns = new THREE.InstancedMesh(crownGeo, mat(0x3e7d3a), spots.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  spots.forEach(([x, h, z, sc], i) => {
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rng() * Math.PI * 2);
    s.set(sc, sc, sc);
    p.set(x, h + 1.4 * sc, z); m.compose(p, q, s); trunks.setMatrixAt(i, m);
    p.set(x, h + (3.4 + 4) * sc, z); m.compose(p, q, s); crowns.setMatrixAt(i, m);
  });
  crowns.castShadow = true;
  scene.add(trunks, crowns);
}

function buildBoats(scene) {
  const rng = makeRng(99);
  const spots = [[820, 1420], [-1420, -620], [1330, -1080], [1720, 640], [620, -60]];
  for (const [x, z] of spots) {
    const b = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.8, 11), mat(rng() > 0.5 ? COLORS.coral : COLORS.teal));
    hull.position.y = 0.6;
    b.add(hull);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 8, 5), mat(COLORS.wood));
    mast.position.y = 5;
    b.add(mast);
    const sail = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 6),
      new THREE.MeshStandardMaterial({ color: 0xf7f4ec, side: THREE.DoubleSide }));
    sail.position.set(0, 4.6, 0.8);
    b.add(sail);
    b.position.set(x, 0.2, z);
    b.rotation.y = rng() * Math.PI * 2;
    scene.add(b);
  }
}

export function buildLandmarks(scene) {
  buildRunway(scene);
  buildVillages(scene);
  buildTrees(scene);
  buildBoats(scene);
  return buildLighthouse(scene);
}
