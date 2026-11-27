// Dawnpost Isles — the lit gauge cluster at the bottom of the screen:
// airspeed, attitude, altimeter, heading, fuel and vertical speed, drawn on
// one canvas as six round steam gauges with warm back-lighting.
import { MS_TO_KT, M_TO_FT, clamp } from './config.js';

const TAU = Math.PI * 2;

function gaugeFace(ctx, x, y, r, label) {
  const g = ctx.createRadialGradient(x, y, r * 0.15, x, y, r);
  g.addColorStop(0, '#1d2b33');
  g.addColorStop(0.85, '#101b21');
  g.addColorStop(1, '#060b0e');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#c8b28a';
  ctx.stroke();
  ctx.fillStyle = '#e8d9ae';
  ctx.font = `bold ${Math.round(r * 0.24)}px system-ui`;
  ctx.textAlign = 'center';
  ctx.fillText(label, x, y + r * 0.78);
}

function ticks(ctx, x, y, r, count, a0, a1, majorEvery = 1) {
  ctx.strokeStyle = '#dfe9ec';
  for (let i = 0; i <= count; i++) {
    const a = a0 + (a1 - a0) * (i / count);
    const major = i % majorEvery === 0;
    const r1 = r * (major ? 0.72 : 0.8), r2 = r * 0.88;
    ctx.lineWidth = major ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1);
    ctx.lineTo(x + Math.cos(a) * r2, y + Math.sin(a) * r2);
    ctx.stroke();
  }
}

function needle(ctx, x, y, r, angle, color = '#ffc44d') {
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x - Math.cos(angle) * r * 0.18, y - Math.sin(angle) * r * 0.18);
  ctx.lineTo(x + Math.cos(angle) * r * 0.82, y + Math.sin(angle) * r * 0.82);
  ctx.stroke();
  ctx.fillStyle = '#0c1418';
  ctx.beginPath(); ctx.arc(x, y, r * 0.12, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#c8b28a'; ctx.lineWidth = 1.5; ctx.stroke();
}

// Map a value onto the classic 270° gauge sweep (from 135° to 405°).
const sweep = (v01) => (135 + clamp(v01, 0, 1) * 270) * Math.PI / 180;

export function createInstruments(canvas) {
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  const R = H * 0.40, Y = H * 0.52;
  const xs = [0.085, 0.245, 0.405, 0.565, 0.725, 0.885].map((f) => W * f);

  function drawAttitude(x, flight) {
    const r = R;
    ctx.save();
    ctx.beginPath(); ctx.arc(x, Y, r * 0.88, 0, TAU); ctx.clip();
    ctx.translate(x, Y);
    ctx.rotate(-flight.roll * Math.PI / 180);
    const pitchPx = clamp(flight.pitch, -30, 30) * (r / 26);
    ctx.fillStyle = '#3f8fbf';
    ctx.fillRect(-r, -r * 2 + pitchPx, r * 2, r * 2);
    ctx.fillStyle = '#8a6844';
    ctx.fillRect(-r, pitchPx, r * 2, r * 2);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-r, pitchPx); ctx.lineTo(r, pitchPx); ctx.stroke();
    ctx.restore();
    // Fixed aircraft symbol.
    ctx.strokeStyle = '#ffc44d'; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x - r * 0.5, Y); ctx.lineTo(x - r * 0.14, Y); ctx.lineTo(x, Y + r * 0.12);
    ctx.lineTo(x + r * 0.14, Y); ctx.lineTo(x + r * 0.5, Y);
    ctx.stroke();
  }

  return {
    draw(flight) {
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(8,18,24,0.78)';
      ctx.beginPath(); ctx.roundRect(0, 4, W, H - 8, 14); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 1; ctx.stroke();

      // 1 — Airspeed (kt, 0..200)
      gaugeFace(ctx, xs[0], Y, R, 'KT');
      ticks(ctx, xs[0], Y, R, 10, sweep(0), sweep(1), 2);
      needle(ctx, xs[0], Y, R, sweep(flight.speed * MS_TO_KT / 200));
      // 2 — Attitude
      gaugeFace(ctx, xs[1], Y, R, 'ATT');
      drawAttitude(xs[1], flight);
      // 3 — Altimeter (ft, 0..3000)
      gaugeFace(ctx, xs[2], Y, R, 'ALT');
      ticks(ctx, xs[2], Y, R, 12, sweep(0), sweep(1), 3);
      needle(ctx, xs[2], Y, R, sweep(flight.pos.y * M_TO_FT / 3000));
      needle(ctx, xs[2], Y, R * 0.62, sweep((flight.pos.y * M_TO_FT % 300) / 300), '#51d88a');
      // 4 — Heading compass
      gaugeFace(ctx, xs[3], Y, R, 'HDG');
      ticks(ctx, xs[3], Y, R, 12, 0, TAU, 3);
      needle(ctx, xs[3], Y, R, (flight.heading - 90) * Math.PI / 180, '#ff6f4d');
      // 5 — Fuel (%)
      gaugeFace(ctx, xs[4], Y, R, 'FUEL');
      ticks(ctx, xs[4], Y, R, 4, sweep(0), sweep(1));
      needle(ctx, xs[4], Y, R, sweep(flight.fuel / 100), flight.fuel < 22 ? '#ff5340' : '#51d88a');
      // 6 — Vertical speed (±2500 fpm)
      gaugeFace(ctx, xs[5], Y, R, 'V/S');
      ticks(ctx, xs[5], Y, R, 10, sweep(0), sweep(1), 2);
      needle(ctx, xs[5], Y, R, sweep((flight.vy * M_TO_FT * 60 + 2500) / 5000));
    },
  };
}
