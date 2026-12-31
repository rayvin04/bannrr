import QRCode from 'qrcode';

const MAX_IMAGE_CACHE = 32;
const imagePromiseCache = new Map<string, Promise<HTMLImageElement | null>>();
const qrCanvasCache = new Map<string, Promise<HTMLCanvasElement | null>>();

export function evictCanvasImage(src: string | null | undefined) {
  if (src) imagePromiseCache.delete(src);
}

export function loadCanvasImage(src: string | null | undefined): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  const existing = imagePromiseCache.get(src);
  if (existing) {
    // Refresh LRU order
    imagePromiseCache.delete(src);
    imagePromiseCache.set(src, existing);
    return existing;
  }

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

  if (imagePromiseCache.size >= MAX_IMAGE_CACHE) {
    const oldestKey = imagePromiseCache.keys().next().value;
    if (oldestKey) imagePromiseCache.delete(oldestKey);
  }
  imagePromiseCache.set(src, promise);
  return promise;
}

/**
 * Generates and caches a crisp dark-on-transparent QR canvas ready to draw
 * directly onto a white QR tile with ZERO per-frame offscreen canvas allocation.
 */
export function loadQrCanvas(text: string, size = 240): Promise<HTMLCanvasElement | null> {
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
          dark: '#0B0E13',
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

  if (qrCanvasCache.size >= 16) {
    const oldestKey = qrCanvasCache.keys().next().value;
    if (oldestKey) qrCanvasCache.delete(oldestKey);
  }
  qrCanvasCache.set(key, promise);
  return promise;
}

/**
 * Pre-bakes a softly blurred texture once on asset load so animated effects
 * and 60fps MP4 exports never run an expensive per-frame Gaussian blur.
 */
export function createBlurredBackdropCanvas(
  img: HTMLImageElement | null
): HTMLCanvasElement | null {
  if (!img || !img.naturalWidth || !img.naturalHeight) return null;
  try {
    const w = 192;
    const h = 108;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.filter = 'blur(12px) saturate(1.15)';
    drawCoverMedia(ctx, img, -12, -12, w + 24, h + 24, 0.5, 0.5);
    return canvas;
  } catch {
    return null;
  }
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

export function drawCoverMedia(
  ctx: CanvasRenderingContext2D,
  media: HTMLImageElement | HTMLVideoElement | HTMLCanvasElement,
  x: number,
  y: number,
  w: number,
  h: number,
  focalX = 0.5,
  focalY = 0.5
) {
  const mediaW =
    media instanceof HTMLVideoElement
      ? media.videoWidth
      : media instanceof HTMLImageElement
        ? media.naturalWidth
        : media.width;
  const mediaH =
    media instanceof HTMLVideoElement
      ? media.videoHeight
      : media instanceof HTMLImageElement
        ? media.naturalHeight
        : media.height;
  if (!mediaW || !mediaH) return;

  const targetRatio = w / h;
  const mediaRatio = mediaW / mediaH;

  let sx = 0;
  let sy = 0;
  let sw = mediaW;
  let sh = mediaH;

  if (mediaRatio > targetRatio) {
    sw = mediaH * targetRatio;
    sx = (mediaW - sw) * Math.min(1, Math.max(0, focalX));
  } else {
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
