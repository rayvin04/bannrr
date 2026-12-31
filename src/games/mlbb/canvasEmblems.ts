import { MLBB_RANK_META, MLBB_ROLE_META, type MlbbRankId, type MlbbRoleId } from './types';

/**
 * Draws a crisp original geometric MLBB role emblem directly onto a 2D canvas.
 */
export function drawCanvasRoleIcon(
  ctx: CanvasRenderingContext2D,
  role: MlbbRoleId,
  cx: number,
  cy: number,
  size: number,
  overrideColor?: string
) {
  const color = overrideColor ?? MLBB_ROLE_META[role].color;
  const r = size / 2;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = Math.max(1.8, size * 0.09);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (role === 'roam') {
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.85);
    ctx.lineTo(r * 0.72, -r * 0.5);
    ctx.lineTo(r * 0.72, r * 0.08);
    ctx.quadraticCurveTo(r * 0.72, r * 0.65, 0, r * 0.9);
    ctx.quadraticCurveTo(-r * 0.72, r * 0.65, -r * 0.72, r * 0.08);
    ctx.lineTo(-r * 0.72, -r * 0.5);
    ctx.closePath();
    ctx.save();
    ctx.globalAlpha = 0.2;
    ctx.fill();
    ctx.restore();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, -r * 0.35);
    ctx.lineTo(0, r * 0.42);
    ctx.moveTo(-r * 0.32, 0);
    ctx.lineTo(r * 0.32, 0);
    ctx.stroke();
  } else if (role === 'jungler') {
    ctx.beginPath();
    ctx.moveTo(-r * 0.68, r * 0.68);
    ctx.lineTo(r * 0.68, -r * 0.68);
    ctx.moveTo(r * 0.22, -r * 0.68);
    ctx.lineTo(r * 0.68, -r * 0.68);
    ctx.lineTo(r * 0.68, -r * 0.22);
    ctx.moveTo(-r * 0.68, -r * 0.68);
    ctx.lineTo(-r * 0.14, -r * 0.14);
    ctx.moveTo(r * 0.14, r * 0.14);
    ctx.lineTo(r * 0.68, r * 0.68);
    ctx.stroke();
  } else if (role === 'gold') {
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
    ctx.save();
    ctx.globalAlpha = 0.18;
    ctx.fill();
    ctx.restore();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, -r * 0.42);
    ctx.lineTo(r * 0.3, 0);
    ctx.lineTo(0, r * 0.42);
    ctx.lineTo(-r * 0.3, 0);
    ctx.closePath();
    ctx.fill();
  } else if (role === 'mid') {
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.86);
    ctx.lineTo(r * 0.28, -r * 0.28);
    ctx.lineTo(r * 0.86, 0);
    ctx.lineTo(r * 0.28, r * 0.28);
    ctx.lineTo(0, r * 0.86);
    ctx.lineTo(-r * 0.28, r * 0.28);
    ctx.lineTo(-r * 0.86, 0);
    ctx.lineTo(-r * 0.28, -r * 0.28);
    ctx.closePath();
    ctx.save();
    ctx.globalAlpha = 0.22;
    ctx.fill();
    ctx.restore();
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, r * 0.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (role === 'exp') {
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.84);
    ctx.lineTo(r * 0.44, -r * 0.38);
    ctx.lineTo(r * 0.28, r * 0.34);
    ctx.lineTo(-r * 0.28, r * 0.34);
    ctx.lineTo(-r * 0.44, -r * 0.38);
    ctx.closePath();
    ctx.save();
    ctx.globalAlpha = 0.2;
    ctx.fill();
    ctx.restore();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-r * 0.44, r * 0.62);
    ctx.lineTo(r * 0.44, r * 0.62);
    ctx.moveTo(0, r * 0.34);
    ctx.lineTo(0, r * 0.88);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.74, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.42);
    ctx.lineTo(0, r * 0.42);
    ctx.moveTo(-r * 0.42, 0);
    ctx.lineTo(r * 0.42, 0);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Draws an original geometric metallic rank crest onto the 2D canvas.
 */
export function drawCanvasRankCrest(
  ctx: CanvasRenderingContext2D,
  rank: MlbbRankId,
  cx: number,
  cy: number,
  size: number
) {
  const meta = MLBB_RANK_META[rank];
  const r = size / 2;
  const isMythicPlus =
    rank === 'mythic' || rank === 'honor' || rank === 'glory' || rank === 'immortal';

  ctx.save();
  ctx.translate(cx, cy);

  // Outer faceted crest
  const grad = ctx.createLinearGradient(-r, -r, r, r);
  grad.addColorStop(0, meta.primary);
  grad.addColorStop(1, meta.secondary);

  ctx.beginPath();
  ctx.moveTo(0, -r * 0.94);
  ctx.lineTo(r * 0.82, -r * 0.42);
  ctx.lineTo(r * 0.68, r * 0.48);
  ctx.lineTo(0, r * 0.94);
  ctx.lineTo(-r * 0.68, r * 0.48);
  ctx.lineTo(-r * 0.82, -r * 0.42);
  ctx.closePath();

  ctx.fillStyle = meta.secondary;
  ctx.globalAlpha = 0.48;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = grad;
  ctx.lineWidth = Math.max(2, size * 0.08);
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Inner gem / star emblem
  if (isMythicPlus) {
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.56);
    ctx.lineTo(r * 0.36, 0);
    ctx.lineTo(0, r * 0.56);
    ctx.lineTo(-r * 0.36, 0);
    ctx.closePath();
    ctx.fillStyle = meta.primary;
    ctx.fill();

    if (rank === 'glory' || rank === 'immortal') {
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.14, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
    }
  } else {
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2);
    ctx.fillStyle = meta.primary;
    ctx.fill();
  }

  ctx.restore();
}
