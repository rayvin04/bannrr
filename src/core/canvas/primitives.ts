import QRCode from 'qrcode';

const imagePromiseCache = new Map<string, Promise<HTMLImageElement | null>>();
const qrCanvasCache = new Map<string, Promise<HTMLCanvasElement | null>>();

export function loadCanvasImage(src: string | null | undefined): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  const existing = imagePromiseCache.get(src);
  if (existing) return existing;

  const promise = new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => {
      imagePromiseCache.delete(src);
      resolve(null);
    };
    img.src = src;
  });

  imagePromiseCache.set(src, promise);
  return promise;
}

export function loadQrCanvas(text: string, size = 180): Promise<HTMLCanvasElement | null> {
  const key = `${text}::${size}`;
  const existing = qrCanvasCache.get(key);
  if (existing) return existing;

  const promise = (async () => {
    try {
      const canvas = document.createElement('canvas');
      await QRCode.toCanvas(canvas, text, {
        width: size,
        margin: 1,
        color: {
          dark: '#EDEFF2',
          light: '#00000000',
        },
        errorCorrectionLevel: 'M',
      });
      return canvas;
    } catch {
      qrCanvasCache.delete(key);
      return null;
    }
  })();

  qrCanvasCache.set(key, promise);
  return promise;
}

export function traceRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export function fillRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string | CanvasGradient
) {
  traceRoundedRect(ctx, x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
}

export function strokeRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  stroke: string,
  lineWidth = 1
) {
  traceRoundedRect(ctx, x, y, w, h, r);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lineWidth;
  ctx.stroke();
}

/**
 * Draws an image or video frame covering (x, y, w, h) with focal point positioning (0..1).
 */
export function drawCoverMedia(
  ctx: CanvasRenderingContext2D,
  media: HTMLImageElement | HTMLVideoElement,
  x: number,
  y: number,
  w: number,
  h: number,
  focalX = 0.5,
  focalY = 0.5
) {
  const mediaW = media instanceof HTMLVideoElement ? media.videoWidth : media.naturalWidth;
  const mediaH = media instanceof HTMLVideoElement ? media.videoHeight : media.naturalHeight;
  if (!mediaW || !mediaH) return;

  const targetRatio = w / h;
  const mediaRatio = mediaW / mediaH;

  let sx = 0;
  let sy = 0;
  let sw = mediaW;
  let sh = mediaH;

  if (mediaRatio > targetRatio) {
    // Media is wider than box -> crop horizontally
    sw = mediaH * targetRatio;
    sx = (mediaW - sw) * Math.min(1, Math.max(0, focalX));
  } else {
    // Media is taller than box -> crop vertically
    sh = mediaW / targetRatio;
    sy = (mediaH - sh) * Math.min(1, Math.max(0, focalY));
  }

  ctx.drawImage(media, sx, sy, sw, sh, x, y, w, h);
}

export function truncateCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (!text) return '';
  if (ctx.measureText(text).width <= maxWidth) return text;
  let trimmed = text;
  while (trimmed.length > 1 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  return `${trimmed}…`;
}

export function formatYearFromUnix(ts?: number): string {
  if (!ts) return '—';
  const year = new Date(ts * 1000).getUTCFullYear();
  return Number.isFinite(year) ? String(year) : '—';
}
