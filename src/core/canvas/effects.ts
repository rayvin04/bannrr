import type { EffectDensityId, EffectTypeId } from '@/games/steam/types';
import { traceRoundedRect } from './primitives';

function seeded(i: number, salt: number): number {
  const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

const DENSITY_COUNTS: Record<EffectDensityId, number> = {
  low: 32,
  med: 68,
  high: 115,
};

/**
 * Extracts a harmonious, high-contrast accent hex from an image locally via Canvas.
 */
export function extractAccentHexFromImage(img: HTMLImageElement | null): string {
  if (!img || !img.naturalWidth || !img.naturalHeight) return '#D4A853';
  try {
    const size = 28;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '#D4A853';

    ctx.drawImage(img, 0, 0, size, size);
    const { data } = ctx.getImageData(0, 0, size, size);

    let bestScore = -1;
    let bestR = 212;
    let bestG = 168;
    let bestB = 83;

    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const a = data[i + 3];
      if (a < 180) continue;

      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const lum = (max + min) / 2;
      const sat = max === min ? 0 : (max - min) / (255 - Math.abs(max + min - 255) || 1);

      // Favor vibrant mid-tones that read cleanly on dark obsidian
      if (lum < 45 || lum > 225) continue;
      const score = sat * 1.4 + (1 - Math.abs(lum - 145) / 145) * 0.6;
      if (score > bestScore) {
        bestScore = score;
        bestR = r;
        bestG = g;
        bestB = b;
      }
    }

    // Lift brightness slightly so it always pops on dark backgrounds
    const boost = Math.max(1, 175 / Math.max(1, Math.max(bestR, bestG, bestB)));
    const fr = Math.min(240, Math.round(bestR * boost));
    const fg = Math.min(240, Math.round(bestG * boost));
    const fb = Math.min(240, Math.round(bestB * boost));

    return `#${[fr, fg, fb].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
  } catch {
    return '#D4A853';
  }
}

/**
 * Deterministic timestamped atmospheric particles rendered identically
 * in live studio preview and 30/60 FPS MP4 exports.
 */
export function drawAmbientEffect(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  effect: EffectTypeId,
  density: EffectDensityId,
  timeSec: number,
  accentHex: string
) {
  if (effect === 'none') return;
  const count = DENSITY_COUNTS[density];
  ctx.save();

  if (effect === 'rain') {
    ctx.lineCap = 'round';
    for (let i = 0; i < count; i++) {
      const baseX = seeded(i, 1) * (W + 200) - 100;
      const baseY = seeded(i, 2) * H;
      const speed = 560 + seeded(i, 3) * 420;
      const len = 26 + seeded(i, 4) * 34;
      const alpha = 0.12 + seeded(i, 5) * 0.24;

      const y = (baseY + timeSec * speed) % (H + len * 2) - len;
      const x = (baseX + timeSec * speed * 0.14) % (W + 200) - 100;

      ctx.strokeStyle = `rgba(215, 226, 240, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 1.2 + seeded(i, 6) * 0.9;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + len * 0.14, y + len);
      ctx.stroke();
    }
  } else if (effect === 'dust') {
    for (let i = 0; i < count; i++) {
      const bx = seeded(i, 10) * W;
      const by = seeded(i, 11) * H;
      const vx = (seeded(i, 12) - 0.5) * 26;
      const vy = -10 - seeded(i, 13) * 20;
      const r = 1.4 + seeded(i, 14) * 3.0;
      const pulse = 0.5 + 0.5 * Math.sin(timeSec * (1.2 + seeded(i, 15) * 2) + i);
      const alpha = (0.12 + seeded(i, 16) * 0.26) * pulse;

      const x = ((bx + timeSec * vx) % W + W) % W;
      const y = ((by + timeSec * vy) % H + H) % H;

      ctx.fillStyle = `rgba(235, 240, 248, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (effect === 'embers') {
    const ar = parseInt(accentHex.slice(1, 3), 16) || 212;
    const ag = parseInt(accentHex.slice(3, 5), 16) || 168;
    const ab = parseInt(accentHex.slice(5, 7), 16) || 83;

    for (let i = 0; i < count; i++) {
      const bx = seeded(i, 20) * W;
      const by = seeded(i, 21) * H;
      const speedY = 48 + seeded(i, 22) * 84;
      const sway = Math.sin(timeSec * (1.4 + seeded(i, 23) * 1.8) + i) * 24;
      const r = 1.6 + seeded(i, 24) * 3.2;
      const alpha = 0.22 + seeded(i, 25) * 0.45;

      const x = ((bx + sway) % W + W) % W;
      const y = ((by - timeSec * speedY) % H + H) % H;

      ctx.fillStyle = `rgba(${ar}, ${ag}, ${ab}, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (effect === 'snow') {
    for (let i = 0; i < count; i++) {
      const bx = seeded(i, 30) * W;
      const by = seeded(i, 31) * H;
      const speedY = 42 + seeded(i, 32) * 72;
      const drift = Math.sin(timeSec * (0.9 + seeded(i, 33)) + i) * 28;
      const r = 1.8 + seeded(i, 34) * 3.4;
      const alpha = 0.18 + seeded(i, 35) * 0.34;

      const x = ((bx + drift) % W + W) % W;
      const y = (by + timeSec * speedY) % H;

      ctx.fillStyle = `rgba(240, 245, 252, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

/**
 * Subtle metallic foil border sweep for the "Foil" card finish.
 */
export function drawFoilSweepBorder(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  timeSec: number,
  accentHex: string
) {
  ctx.save();
  const phase = (timeSec * 0.22) % 1;
  const gx = x - w * 0.4 + phase * (w * 1.8);
  const grad = ctx.createLinearGradient(gx, y, gx + w * 0.65, y + h);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.10)');
  grad.addColorStop(0.45, accentHex);
  grad.addColorStop(0.55, 'rgba(255, 255, 255, 0.82)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0.10)');

  traceRoundedRect(ctx, x, y, w, h, r);
  ctx.strokeStyle = grad;
  ctx.lineWidth = 2.25;
  ctx.stroke();
  ctx.restore();
}
