// Dawnpost Isles — circular minimap. The landmass is pre-rendered once from
// the same heightAt() the world is built from; each frame we stamp the
// plane, the active objectives and the lighthouse on top.
import { DROP_ZONES, HOME_ZONE, LIGHTHOUSE } from './config.js';
import { heightAt } from './terrain.js';

const EXTENT = 3500; // map covers ±3500 m around the world centre-ish
const CENTRE = { x: 150, z: 150 };

export function createMinimap(canvas) {
  const ctx = canvas.getContext('2d');
  const S = canvas.width;
  // Pre-render the chart.
  const chart = document.createElement('canvas');
  chart.width = chart.height = S;
  const cg = chart.getContext('2d');
  const img = cg.createImageData(S, S);
  for (let py = 0; py < S; py++) {
    for (let px = 0; px < S; px++) {
      const wx = CENTRE.x + (px / S * 2 - 1) * EXTENT;
      const wz = CENTRE.z + (py / S * 2 - 1) * EXTENT;
      const h = heightAt(wx, wz);
      let r, g, b;
      if (h < 0.4) { [r, g, b] = [16, 84, 99]; }
      else if (h < 2.2) { [r, g, b] = [230, 207, 158]; }
      else if (h > 240) { [r, g, b] = [120, 104, 88]; }
      else { [r, g, b] = [84, 150, 74]; }
      const i = (py * S + px) * 4;
      img.data[i] = r; img.data[i + 1] = g; img.data[i + 2] = b; img.data[i + 3] = 255;
    }
  }
  cg.putImageData(img, 0, 0);

  const toMap = (x, z) => [
    ((x - CENTRE.x) / EXTENT * 0.5 + 0.5) * S,
    ((z - CENTRE.z) / EXTENT * 0.5 + 0.5) * S,
  ];

  function dot(x, z, color, r = 4) {
    const [mx, my] = toMap(x, z);
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(mx, my, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 1; ctx.stroke();
  }

  return {
    draw(flight, missionState) {
      ctx.clearRect(0, 0, S, S);
      ctx.save();
      ctx.beginPath(); ctx.arc(S / 2, S / 2, S / 2 - 2, 0, Math.PI * 2); ctx.clip();
      ctx.drawImage(chart, 0, 0);
      if (missionState.leg === 1) {
        DROP_ZONES.forEach((z, i) => dot(z.x, z.z, missionState.zonesDone[i] ? '#51d88a' : '#ffc44d', 5));
      } else if (missionState.leg === 3) {
        dot(HOME_ZONE.x, HOME_ZONE.z, '#ff6f4d', 6);
      }
      dot(LIGHTHOUSE.x, LIGHTHOUSE.z, '#ffffff', 3);
      // The plane: a small triangle pointing along its heading.
      const [mx, my] = toMap(flight.pos.x, flight.pos.z);
      ctx.translate(mx, my);
      ctx.rotate(flight.heading * Math.PI / 180);
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#12303a'; ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, -8); ctx.lineTo(5.5, 6); ctx.lineTo(0, 3); ctx.lineTo(-5.5, 6);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
      // Rim + north label.
      ctx.beginPath(); ctx.arc(S / 2, S / 2, S / 2 - 2, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(230,240,244,0.55)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#ffc44d';
      ctx.font = 'bold 13px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText('N', S / 2, 16);
    },
  };
}
