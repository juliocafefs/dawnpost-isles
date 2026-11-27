// Dawnpost Isles — terrain: one analytic height function drives the mesh,
// the flight model's ground collision and every prop placement, so what you
// see is exactly what you can hit.
import * as THREE from 'three';
import { WORLD, ISLANDS, VOLCANO, RUNWAY, COLORS, clamp, lerp, makeRng } from './config.js';

const rng = makeRng(1234);
// Fixed low-frequency undulation so the islands are not perfect cones.
function swell(x, z) {
  return Math.sin(x * 0.0016 + 1.7) * Math.cos(z * 0.0013 + 0.4) * 10
       + Math.sin(x * 0.005 + 0.3) * Math.cos(z * 0.0042 + 2.1) * 3.5;
}

function smooth01(t) { return t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t); }

// Height of the ground (or sea floor) at a world position, in metres.
export function heightAt(x, z) {
  let h = WORLD.seaFloor;
  for (const isl of ISLANDS) {
    const dx = x - isl.x, dz = z - isl.z;
    const d = Math.sqrt(dx * dx + dz * dz);
    if (d < isl.r * 1.35) {
      const t = clamp(1 - d / isl.r, 0, 1);
      h += isl.peak * Math.pow(smooth01(t), 1.35);
    }
  }
  // Volcano cone with a dipped crater, on top of Fajar Island's base.
  {
    const dx = x - VOLCANO.x, dz = z - VOLCANO.z;
    const d = Math.sqrt(dx * dx + dz * dz);
    if (d < VOLCANO.r * 1.3) {
      const t = clamp(1 - d / VOLCANO.r, 0, 1);
      let cone = VOLCANO.height * Math.pow(smooth01(t), 1.15);
      const crater = VOLCANO.craterDepth * Math.exp(-(d * d) / (VOLCANO.craterR * VOLCANO.craterR));
      h += cone - crater * clamp(cone / 60, 0, 1);
    }
  }
  h += swell(x, z) * clamp((h - WORLD.seaFloor) / 60, 0, 1);
  // Flatten the runway strip so the strip mesh and physics agree on 14 m.
  {
    const dx = Math.abs(x - RUNWAY.x), dz = Math.abs(z - RUNWAY.z);
    const ox = Math.max(0, dx - RUNWAY.halfWid), oz = Math.max(0, dz - RUNWAY.halfLen);
    const outside = Math.sqrt(ox * ox + oz * oz);
    const f = 1 - smooth01(clamp(outside / 90, 0, 1));
    h = lerp(h, RUNWAY.alt, f);
  }
  return h;
}

// True when the point is over open water (ground below sea level).
export function isWater(x, z) { return heightAt(x, z) < 0.4; }

// True when the point is inside the paved runway rectangle.
export function onRunway(x, z) {
  return Math.abs(x - RUNWAY.x) <= RUNWAY.halfWid && Math.abs(z - RUNWAY.z) <= RUNWAY.halfLen;
}

const C = (hex) => new THREE.Color(hex);
function terrainColor(x, z, h, slope, out) {
  if (onRunway(x, z)) return out.copy(C(COLORS.runway));
  if (h < 1.6) return out.copy(C(COLORS.sand));
  if (h < -2) return out.copy(C(COLORS.seaDeep)).lerp(C(COLORS.sand), clamp((h + 16) / 14, 0, 1));
  const jitter = (rng() - 0.5) * 0.05;
  if (slope > 0.62 || h > 300) out.copy(C(COLORS.rock));
  else if (h > 210) out.copy(C(COLORS.crater)).lerp(C(COLORS.rock), 0.5);
  else out.copy(C(COLORS.grass)).lerp(C(COLORS.grassDry), clamp(h / 190, 0, 1));
  out.offsetHSL(0, 0, jitter);
  return out;
}

// Build the low-poly island mesh with flat facets and vertex colours.
export function buildTerrain(scene) {
  const SEG = 150;
  const size = WORLD.terrainSize;
  const geo = new THREE.PlaneGeometry(size, size, SEG, SEG);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    pos.setY(i, heightAt(pos.getX(i), pos.getZ(i)));
  }
  const flat = geo.toNonIndexed();
  flat.computeVertexNormals();
  const fp = flat.attributes.position;
  const colors = new Float32Array(fp.count * 3);
  const col = new THREE.Color();
  const nrm = flat.attributes.normal;
  for (let i = 0; i < fp.count; i++) {
    const x = fp.getX(i), z = fp.getZ(i), h = fp.getY(i);
    terrainColor(x, z, h, 1 - nrm.getY(i), col);
    colors[i * 3] = col.r; colors[i * 3 + 1] = col.g; colors[i * 3 + 2] = col.b;
  }
  flat.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1, metalness: 0 });
  const mesh = new THREE.Mesh(flat, mat);
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}

// Animated sea: a segmented plane whose vertices ride small dawn swells.
export function buildSea(scene) {
  const geo = new THREE.PlaneGeometry(WORLD.seaSize, WORLD.seaSize, 72, 72);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshPhongMaterial({
    color: COLORS.sea, shininess: 120, specular: 0xffd9a8,
    transparent: true, opacity: 0.94,
  });
  const sea = new THREE.Mesh(geo, mat);
  sea.position.y = 0;
  scene.add(sea);
  const base = geo.attributes.position.array.slice();
  return {
    mesh: sea,
    update(t) {
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = base[i * 3], z = base[i * 3 + 2];
        p.setY(i, Math.sin(x * 0.011 + t * 0.9) * 0.22 + Math.cos(z * 0.009 + t * 0.7) * 0.22);
      }
      p.needsUpdate = true;
      geo.computeVertexNormals();
    },
  };
}

// Gradient dawn sky dome + warm sun + hemisphere fill.
export function buildSky(scene) {
  const cv = document.createElement('canvas');
  cv.width = 4; cv.height = 512;
  const g = cv.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, '#274b63');
  grad.addColorStop(0.38, '#5f96a8');
  grad.addColorStop(0.58, '#a8c3b2');
  grad.addColorStop(0.72, '#f2c185');
  grad.addColorStop(0.82, '#ff9e6b');
  grad.addColorStop(1.0, '#e88a5f');
  g.fillStyle = grad; g.fillRect(0, 0, 4, 512);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(11000, 24, 16),
    new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false, depthWrite: false }),
  );
  scene.add(dome);

  scene.fog = new THREE.Fog(COLORS.fog, 1500, 9500);

  const sun = new THREE.DirectionalLight(0xffb168, 2.6);
  sun.position.set(4200, 1020, -2600);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -1600; sun.shadow.camera.right = 1600;
  sun.shadow.camera.top = 1600; sun.shadow.camera.bottom = -1600;
  sun.shadow.camera.far = 12000;
  scene.add(sun);
  scene.add(new THREE.HemisphereLight(0xbfe3e8, 0x8a6f4d, 1.05));
  // A visible sun disc low in the east.
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(420, 32),
    new THREE.MeshBasicMaterial({ color: 0xffd9a0, fog: false }),
  );
  disc.position.set(8800, 1250, -5400);
  disc.lookAt(0, 200, 0);
  scene.add(disc);
  return { sun, dome };
}
