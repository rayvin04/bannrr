import {
  ACCENT_PALETTES,
  ASPECT_DIMENSIONS,
  CURATED_BACKDROPS,
  type SteamCardConfig,
} from './types';
import { toCanvasSafeImageUrl } from './api';
import {
  drawCoverMedia,
  fillRoundedRect,
  formatYearFromUnix,
  loadCanvasImage,
  loadQrCanvas,
  strokeRoundedRect,
  traceRoundedRect,
  truncateCanvasText,
} from '@/core/canvas/primitives';

export interface SteamRenderAssets {
  backdropImage: HTMLImageElement | null;
  avatarImage: HTMLImageElement | null;
  avatarFrameImage: HTMLImageElement | null;
  gameHeaders: Array<HTMLImageElement | null>;
  qrCanvas: HTMLCanvasElement | null;
}

const DISPLAY_FONT = '"Space Grotesk", "Inter", system-ui, sans-serif';
const UI_FONT = '"Inter", system-ui, sans-serif';
const MONO_FONT = '"JetBrains Mono", ui-monospace, monospace';

export function resolveActiveBackdropUrl(
  config: SteamCardConfig,
  uploadedBackdropUrl: string | null
): string {
  if (config.backdropType === 'upload' && uploadedBackdropUrl) {
    return uploadedBackdropUrl;
  }
  if (config.backdropType === 'steam' && config.profile.cosmetics.profileBackgroundUrl) {
    return toCanvasSafeImageUrl(config.profile.cosmetics.profileBackgroundUrl) ?? CURATED_BACKDROPS[0].url;
  }
  const found = CURATED_BACKDROPS.find((b) => b.id === config.curatedBackdropId);
  return found?.url ?? CURATED_BACKDROPS[0].url;
}

export async function preloadSteamRenderAssets(
  config: SteamCardConfig,
  uploadedBackdropUrl: string | null
): Promise<SteamRenderAssets> {
  const backdropSrc = resolveActiveBackdropUrl(config, uploadedBackdropUrl);
  const avatarSrc = toCanvasSafeImageUrl(
    config.profile.cosmetics.animatedAvatarUrl || config.profile.avatarUrl
  );
  const frameSrc =
    config.showAvatarFrame && config.profile.cosmetics.avatarFrameUrl
      ? toCanvasSafeImageUrl(config.profile.cosmetics.avatarFrameUrl)
      : null;

  const gamesToLoad = config.useManualGames ? [] : config.profile.topGames.slice(0, 3);

  const [backdropImage, avatarImage, avatarFrameImage, qrCanvas, ...gameHeaders] = await Promise.all([
    loadCanvasImage(backdropSrc),
    loadCanvasImage(avatarSrc),
    loadCanvasImage(frameSrc),
    config.showQrCode && config.profile.profileUrl
      ? loadQrCanvas(config.profile.profileUrl, 220)
      : Promise.resolve(null),
    ...gamesToLoad.map((g) => loadCanvasImage(toCanvasSafeImageUrl(g.headerUrl))),
  ]);

  return {
    backdropImage,
    avatarImage,
    avatarFrameImage,
    gameHeaders,
    qrCanvas,
  };
}

interface DisplayGameRow {
  name: string;
  hoursLabel: string;
  hoursNumeric: number;
  image: HTMLImageElement | null;
}

function getDisplayGames(config: SteamCardConfig, assets: SteamRenderAssets): DisplayGameRow[] {
  if (config.useManualGames) {
    return config.manualGames
      .filter((g) => g.name.trim().length > 0)
      .slice(0, 3)
      .map((g) => {
        const hrs = parseFloat(g.hours) || 0;
        return {
          name: g.name.trim(),
          hoursLabel: hrs > 0 ? `${hrs}h` : 'Featured',
          hoursNumeric: hrs,
          image: null,
        };
      });
  }
  return config.profile.topGames.slice(0, 3).map((g, idx) => ({
    name: g.name,
    hoursLabel: `${g.playtimeHours}h`,
    hoursNumeric: g.playtimeHours,
    image: assets.gameHeaders[idx] ?? null,
  }));
}

function drawAvatarBlock(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  avatar: HTMLImageElement | null,
  frame: HTMLImageElement | null,
  accentColor: string
) {
  ctx.save();
  // Base avatar container
  fillRoundedRect(ctx, x, y, size, size, Math.round(size * 0.14), '#13171D');

  if (avatar) {
    ctx.save();
    traceRoundedRect(ctx, x, y, size, size, Math.round(size * 0.14));
    ctx.clip();
    drawCoverMedia(ctx, avatar, x, y, size, size, 0.5, 0.35);
    ctx.restore();
  }

  strokeRoundedRect(
    ctx,
    x,
    y,
    size,
    size,
    Math.round(size * 0.14),
    'rgba(255,255,255,0.20)',
    Math.max(1.5, size * 0.015)
  );

  // Equipped Steam Points Shop avatar frame overlaps slightly
  if (frame) {
    const pad = size * 0.11;
    ctx.drawImage(frame, x - pad, y - pad, size + pad * 2, size + pad * 2);
  } else {
    // Minimal corner accent tick
    ctx.fillStyle = accentColor;
    ctx.fillRect(x + size - 10, y + size - 10, 6, 6);
  }
  ctx.restore();
}

function drawPill(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
  opts: {
    fontSize: number;
    bg: string;
    border: string;
    color: string;
    dotColor?: string;
    mono?: boolean;
  }
): number {
  ctx.save();
  ctx.font = `600 ${opts.fontSize}px ${opts.mono ? MONO_FONT : UI_FONT}`;
  const textW = ctx.measureText(text).width;
  const padX = opts.fontSize * 0.85;
  const dotSpace = opts.dotColor ? opts.fontSize * 0.85 : 0;
  const h = opts.fontSize * 2.05;
  const w = textW + padX * 2 + dotSpace;

  fillRoundedRect(ctx, x, y, w, h, h / 2, opts.bg);
  strokeRoundedRect(ctx, x, y, w, h, h / 2, opts.border, 1.25);

  let textX = x + padX;
  if (opts.dotColor) {
    ctx.beginPath();
    ctx.arc(x + padX + opts.fontSize * 0.22, y + h / 2, opts.fontSize * 0.24, 0, Math.PI * 2);
    ctx.fillStyle = opts.dotColor;
    ctx.fill();
    textX += dotSpace;
  }

  ctx.fillStyle = opts.color;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, textX, y + h / 2 + 0.5);
  ctx.restore();
  return w;
}

function drawMicroWatermark(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  align: 'left' | 'right' = 'right',
  fontSize = 18
) {
  ctx.save();
  ctx.font = `600 ${fontSize}px ${DISPLAY_FONT}`;
  ctx.fillStyle = 'rgba(237, 239, 242, 0.42)';
  ctx.textAlign = align;
  ctx.textBaseline = 'bottom';
  ctx.fillText('bannrr', x, y);
  ctx.restore();
}

function drawBackdropWithScrim(
  ctx: CanvasRenderingContext2D,
  media: HTMLImageElement | HTMLVideoElement | null,
  x: number,
  y: number,
  w: number,
  h: number,
  focalX: number,
  focalY: number,
  scrimStrength: number,
  direction: 'bottom' | 'vignette' | 'subtle'
) {
  ctx.save();
  ctx.fillStyle = '#0A0C0F';
  ctx.fillRect(x, y, w, h);

  if (media) {
    drawCoverMedia(ctx, media, x, y, w, h, focalX, focalY);
  }

  if (direction === 'bottom') {
    const grad = ctx.createLinearGradient(x, y, x, y + h);
    grad.addColorStop(0, `rgba(9, 11, 15, ${Math.max(0.14, scrimStrength * 0.28)})`);
    grad.addColorStop(0.45, `rgba(9, 11, 15, ${Math.max(0.22, scrimStrength * 0.42)})`);
    grad.addColorStop(0.76, `rgba(9, 11, 15, ${Math.min(0.92, scrimStrength * 1.12)})`);
    grad.addColorStop(1, `rgba(8, 10, 14, ${Math.min(0.97, scrimStrength * 1.32)})`);
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w, h);
  } else if (direction === 'vignette') {
    const rad = ctx.createRadialGradient(
      x + w * 0.5,
      y + h * 0.42,
      Math.min(w, h) * 0.15,
      x + w * 0.5,
      y + h * 0.5,
      Math.max(w, h) * 0.78
    );
    rad.addColorStop(0, 'rgba(8, 10, 14, 0.08)');
    rad.addColorStop(1, `rgba(8, 10, 14, ${Math.min(0.86, scrimStrength * 1.1)})`);
    ctx.fillStyle = rad;
    ctx.fillRect(x, y, w, h);
  } else {
    ctx.fillStyle = `rgba(8, 10, 14, ${Math.max(0.1, scrimStrength * 0.35)})`;
    ctx.fillRect(x, y, w, h);
  }
  ctx.restore();
}

function drawQrBlock(
  ctx: CanvasRenderingContext2D,
  qrCanvas: HTMLCanvasElement,
  x: number,
  y: number,
  boxSize: number
) {
  ctx.save();
  fillRoundedRect(ctx, x, y, boxSize, boxSize, 14, 'rgba(13, 16, 22, 0.84)');
  strokeRoundedRect(ctx, x, y, boxSize, boxSize, 14, 'rgba(255, 255, 255, 0.14)', 1.25);
  const pad = Math.round(boxSize * 0.1);
  ctx.drawImage(qrCanvas, x + pad, y + pad, boxSize - pad * 2, boxSize - pad * 2);
  ctx.restore();
}

/**
 * Primary unified Canvas 2D renderer used identically for:
 * - Live Studio Preview (image or live video frame)
 * - 2x / Full-Res PNG Export
 * - GPU-Accelerated MP4 Highlight Export (frame-by-frame)
 */
export function renderSteamCard(
  ctx: CanvasRenderingContext2D,
  config: SteamCardConfig,
  assets: SteamRenderAssets,
  videoElement?: HTMLVideoElement | null
) {
  const { width: W, height: H } = ASPECT_DIMENSIONS[config.aspectRatio];
  const accent = ACCENT_PALETTES[config.accentTone];
  const displayName = config.displayNameOverride.trim() || config.profile.personaName || 'Steam Player';
  const games = getDisplayGames(config, assets);

  const activeMedia: HTMLImageElement | HTMLVideoElement | null =
    config.backdropType === 'clip' && videoElement && videoElement.videoWidth > 0
      ? videoElement
      : assets.backdropImage;

  ctx.clearRect(0, 0, W, H);

  if (config.layout === 'cinema') {
    renderCinemaLayout(ctx, W, H, config, assets, activeMedia, displayName, games, accent);
  } else if (config.layout === 'dossier') {
    renderDossierLayout(ctx, W, H, config, assets, activeMedia, displayName, games, accent);
  } else if (config.layout === 'poster') {
    renderPosterLayout(ctx, W, H, config, assets, activeMedia, displayName, games, accent);
  } else {
    renderCollectorLayout(ctx, W, H, config, assets, activeMedia, displayName, games, accent);
  }
}

function renderCinemaLayout(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  config: SteamCardConfig,
  assets: SteamRenderAssets,
  media: HTMLImageElement | HTMLVideoElement | null,
  displayName: string,
  games: DisplayGameRow[],
  accent: (typeof ACCENT_PALETTES)['steel']
) {
  const isPortrait = H > W;
  const pad = Math.round(Math.min(W, H) * 0.055);

  drawBackdropWithScrim(
    ctx,
    media,
    0,
    0,
    W,
    H,
    config.backdropFocalX,
    config.backdropFocalY,
    config.scrimStrength,
    'bottom'
  );

  // Subtle architectural inner frame
  strokeRoundedRect(ctx, 18, 18, W - 36, H - 36, 20, 'rgba(255,255,255,0.10)', 1.5);

  // Top bar: Clip highlight tag or Status pill + Steam platform badge
  let topCursorX = pad;
  const topY = pad;
  const pillSize = isPortrait ? 20 : 17;

  if (config.backdropType === 'clip' && config.clip.highlightTag.trim()) {
    const w = drawPill(ctx, topCursorX, topY, config.clip.highlightTag.trim(), {
      fontSize: pillSize,
      bg: accent.soft,
      border: accent.border,
      color: accent.primary,
      dotColor: accent.primary,
      mono: true,
    });
    topCursorX += w + 14;
  }

  if (config.statusTag.trim()) {
    drawPill(ctx, topCursorX, topY, config.statusTag.trim(), {
      fontSize: pillSize,
      bg: 'rgba(12, 15, 20, 0.72)',
      border: 'rgba(255, 255, 255, 0.14)',
      color: '#DDE2EA',
      dotColor: config.profile.personaState > 0 ? '#6EC498' : '#7D8798',
    });
  }

  // Top-right subtle Steam label & country
  ctx.save();
  ctx.font = `500 ${pillSize}px ${MONO_FONT}`;
  ctx.fillStyle = 'rgba(237, 239, 242, 0.62)';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  const topRightLabel = config.profile.countryCode ? `STEAM / ${config.profile.countryCode}` : 'STEAM';
  ctx.fillText(topRightLabel, W - pad, topY + pillSize * 1.02);
  ctx.restore();

  // Bottom HUD Panel
  const qrSize = config.showQrCode && assets.qrCanvas ? (isPortrait ? 136 : 124) : 0;
  const showGamesStrip = config.showTopGames && games.length > 0;
  const gamesHeight = showGamesStrip ? (isPortrait ? 132 : 104) : 0;
  const avatarSize = isPortrait ? 138 : 128;
  const hudInnerPad = isPortrait ? 34 : 32;
  const hudHeight =
    hudInnerPad * 2 + avatarSize + (showGamesStrip ? gamesHeight + 28 : 0);
  const hudX = pad;
  const hudW = W - pad * 2;
  const hudY = H - pad - hudHeight;

  fillRoundedRect(ctx, hudX, hudY, hudW, hudHeight, 24, 'rgba(13, 16, 21, 0.80)');
  strokeRoundedRect(ctx, hudX, hudY, hudW, hudHeight, 24, 'rgba(255, 255, 255, 0.12)', 1.5);

  // Subtle top accent hairline on HUD
  ctx.fillStyle = accent.primary;
  fillRoundedRect(ctx, hudX + 28, hudY, 64, 3, 2, accent.primary);

  const contentX = hudX + hudInnerPad;
  const contentY = hudY + hudInnerPad;

  drawAvatarBlock(
    ctx,
    contentX,
    contentY,
    avatarSize,
    assets.avatarImage,
    assets.avatarFrameImage,
    accent.primary
  );

  const textStartX = contentX + avatarSize + 28;
  const rightReserved = qrSize > 0 ? qrSize + 28 : 0;
  const maxTextW = hudW - hudInnerPad * 2 - avatarSize - 28 - rightReserved;

  // Name + Level Badge
  const nameSize = isPortrait ? 48 : 44;
  ctx.save();
  ctx.font = `700 ${nameSize}px ${DISPLAY_FONT}`;
  ctx.fillStyle = '#F2F4F8';
  ctx.textBaseline = 'top';
  const safeName = truncateCanvasText(ctx, displayName, maxTextW - (config.showLevel ? 110 : 0));
  ctx.fillText(safeName, textStartX, contentY + 4);
  const nameW = ctx.measureText(safeName).width;
  ctx.restore();

  if (config.showLevel && config.profile.steamLevel !== null) {
    drawPill(ctx, textStartX + nameW + 16, contentY + 10, `LVL ${config.profile.steamLevel}`, {
      fontSize: isPortrait ? 18 : 16,
      bg: accent.soft,
      border: accent.border,
      color: accent.primary,
      mono: true,
    });
  }

  // Tagline
  if (config.tagline.trim()) {
    ctx.save();
    ctx.font = `400 ${isPortrait ? 23 : 20}px ${UI_FONT}`;
    ctx.fillStyle = '#A0AAB8';
    ctx.textBaseline = 'top';
    const safeTagline = truncateCanvasText(ctx, config.tagline.trim(), maxTextW);
    ctx.fillText(safeTagline, textStartX, contentY + nameSize + 14);
    ctx.restore();
  }

  // Metrics strip (Games, Hours, Since, Friend Code)
  const metricsY = contentY + avatarSize - 26;
  const metricParts: string[] = [];
  if (config.showStats) {
    if (config.profile.totalGames !== null) metricParts.push(`${config.profile.totalGames} games`);
    if (config.profile.totalHours !== null) metricParts.push(`${config.profile.totalHours.toLocaleString()}h played`);
    if (config.profile.timeCreated) metricParts.push(`Since ${formatYearFromUnix(config.profile.timeCreated)}`);
  }
  if (config.showFriendCode && config.profile.friendCode) {
    metricParts.push(`Code ${config.profile.friendCode}`);
  }

  if (metricParts.length > 0) {
    ctx.save();
    ctx.font = `500 ${isPortrait ? 19 : 17}px ${MONO_FONT}`;
    ctx.fillStyle = '#C9D1DC';
    ctx.textBaseline = 'top';
    const line = truncateCanvasText(ctx, metricParts.join('  /  '), maxTextW);
    ctx.fillText(line, textStartX, metricsY);
    ctx.restore();
  }

  // QR Code right side of HUD header
  if (qrSize > 0 && assets.qrCanvas) {
    drawQrBlock(ctx, assets.qrCanvas, hudX + hudW - hudInnerPad - qrSize, contentY, qrSize);
  }

  // Top Games strip inside HUD
  if (showGamesStrip) {
    const stripY = contentY + avatarSize + 26;
    const gap = 16;
    const colCount = Math.min(3, games.length);
    const cardW = (hudW - hudInnerPad * 2 - gap * (colCount - 1)) / colCount;

    games.slice(0, colCount).forEach((game, idx) => {
      const gx = contentX + idx * (cardW + gap);
      fillRoundedRect(ctx, gx, stripY, cardW, gamesHeight, 14, 'rgba(20, 24, 31, 0.88)');
      strokeRoundedRect(ctx, gx, stripY, cardW, gamesHeight, 14, 'rgba(255,255,255,0.08)', 1);

      if (game.image) {
        ctx.save();
        traceRoundedRect(ctx, gx, stripY, cardW, gamesHeight, 14);
        ctx.clip();
        ctx.globalAlpha = 0.32;
        drawCoverMedia(ctx, game.image, gx, stripY, cardW, gamesHeight, 0.5, 0.5);
        ctx.globalAlpha = 1;
        const gGrad = ctx.createLinearGradient(gx, stripY, gx + cardW, stripY);
        gGrad.addColorStop(0, 'rgba(13,16,22,0.90)');
        gGrad.addColorStop(1, 'rgba(13,16,22,0.52)');
        ctx.fillStyle = gGrad;
        ctx.fillRect(gx, stripY, cardW, gamesHeight);
        ctx.restore();
      }

      ctx.save();
      ctx.font = `600 ${isPortrait ? 20 : 18}px ${UI_FONT}`;
      ctx.fillStyle = '#ECEFF4';
      ctx.textBaseline = 'top';
      ctx.fillText(truncateCanvasText(ctx, game.name, cardW - 32), gx + 16, stripY + 18);

      ctx.font = `500 ${isPortrait ? 18 : 16}px ${MONO_FONT}`;
      ctx.fillStyle = accent.primary;
      ctx.textBaseline = 'bottom';
      ctx.fillText(game.hoursLabel, gx + 16, stripY + gamesHeight - 16);
      ctx.restore();
    });
  }

  if (config.showWatermark) {
    drawMicroWatermark(ctx, W - pad, H - 24, 'right', isPortrait ? 18 : 15);
  }
}

function renderDossierLayout(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  config: SteamCardConfig,
  assets: SteamRenderAssets,
  media: HTMLImageElement | HTMLVideoElement | null,
  displayName: string,
  games: DisplayGameRow[],
  accent: (typeof ACCENT_PALETTES)['steel']
) {
  const isVertical = H > W;
  const pad = Math.round(Math.min(W, H) * 0.045);

  // Solid deep obsidian editorial base
  ctx.fillStyle = '#0B0E12';
  ctx.fillRect(0, 0, W, H);
  strokeRoundedRect(ctx, 16, 16, W - 32, H - 32, 20, 'rgba(255,255,255,0.09)', 1.5);

  const panelX = pad;
  const panelY = pad;
  let infoX: number, infoY: number, infoW: number, infoH: number;
  let mediaX: number, mediaY: number, mediaW: number, mediaH: number;

  if (isVertical) {
    mediaX = panelX;
    mediaY = panelY;
    mediaW = W - pad * 2;
    mediaH = Math.round((H - pad * 2) * 0.46);
    infoX = panelX;
    infoY = mediaY + mediaH + 26;
    infoW = mediaW;
    infoH = H - pad - infoY;
  } else {
    infoX = panelX;
    infoY = panelY;
    infoW = Math.round((W - pad * 2) * 0.42);
    infoH = H - pad * 2;
    mediaX = infoX + infoW + 28;
    mediaY = panelY;
    mediaW = W - pad - mediaX;
    mediaH = infoH;
  }

  // Framed real game screenshot / clip viewport
  ctx.save();
  traceRoundedRect(ctx, mediaX, mediaY, mediaW, mediaH, 20);
  ctx.clip();
  drawBackdropWithScrim(
    ctx,
    media,
    mediaX,
    mediaY,
    mediaW,
    mediaH,
    config.backdropFocalX,
    config.backdropFocalY,
    config.scrimStrength * 0.65,
    'vignette'
  );
  ctx.restore();
  strokeRoundedRect(ctx, mediaX, mediaY, mediaW, mediaH, 20, 'rgba(255,255,255,0.14)', 1.5);

  // Subtle badge inside media viewport
  if (config.backdropType === 'clip' && config.clip.highlightTag.trim()) {
    drawPill(ctx, mediaX + 22, mediaY + 22, config.clip.highlightTag.trim(), {
      fontSize: 16,
      bg: 'rgba(11, 14, 18, 0.78)',
      border: accent.border,
      color: accent.primary,
      dotColor: accent.primary,
      mono: true,
    });
  } else if (config.statusTag.trim()) {
    drawPill(ctx, mediaX + 22, mediaY + 22, config.statusTag.trim(), {
      fontSize: 16,
      bg: 'rgba(11, 14, 18, 0.76)',
      border: 'rgba(255,255,255,0.14)',
      color: '#E1E6EE',
      dotColor: config.profile.personaState > 0 ? '#6EC498' : '#7D8798',
    });
  }

  // Editorial Dossier Info Panel
  fillRoundedRect(ctx, infoX, infoY, infoW, infoH, 20, '#11151B');
  strokeRoundedRect(ctx, infoX, infoY, infoW, infoH, 20, 'rgba(255,255,255,0.09)', 1.5);

  const innerPad = 32;
  const ix = infoX + innerPad;
  let iy = infoY + innerPad;
  const iw = infoW - innerPad * 2;

  const avatarSize = isVertical ? 116 : 108;
  drawAvatarBlock(
    ctx,
    ix,
    iy,
    avatarSize,
    assets.avatarImage,
    assets.avatarFrameImage,
    accent.primary
  );

  const nameX = ix + avatarSize + 22;
  const nameMaxW = iw - avatarSize - 22;

  ctx.save();
  ctx.font = `700 ${isVertical ? 42 : 36}px ${DISPLAY_FONT}`;
  ctx.fillStyle = '#F2F4F8';
  ctx.textBaseline = 'top';
  ctx.fillText(truncateCanvasText(ctx, displayName, nameMaxW), nameX, iy + 6);
  ctx.restore();

  if (config.showLevel && config.profile.steamLevel !== null) {
    drawPill(ctx, nameX, iy + (isVertical ? 60 : 54), `Steam Level ${config.profile.steamLevel}`, {
      fontSize: 15,
      bg: accent.soft,
      border: accent.border,
      color: accent.primary,
      mono: true,
    });
  }

  iy += avatarSize + 24;

  if (config.tagline.trim()) {
    ctx.save();
    ctx.font = `400 ${isVertical ? 22 : 18}px ${UI_FONT}`;
    ctx.fillStyle = '#9BA6B6';
    ctx.textBaseline = 'top';
    ctx.fillText(truncateCanvasText(ctx, config.tagline.trim(), iw), ix, iy);
    ctx.restore();
    iy += isVertical ? 42 : 36;
  }

  // Divider
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(ix, iy, iw, 1.5);
  iy += 22;

  // 3-Column Monospace Stat Grid
  if (config.showStats) {
    const statItems = [
      { label: 'Games', value: config.profile.totalGames !== null ? String(config.profile.totalGames) : 'Private' },
      { label: 'Hours', value: config.profile.totalHours !== null ? `${config.profile.totalHours.toLocaleString()}h` : '—' },
      { label: 'Joined', value: formatYearFromUnix(config.profile.timeCreated) },
    ];
    const colW = iw / 3;
    statItems.forEach((st, idx) => {
      const sx = ix + idx * colW;
      ctx.save();
      ctx.font = `500 15px ${UI_FONT}`;
      ctx.fillStyle = '#7C8797';
      ctx.textBaseline = 'top';
      ctx.fillText(st.label, sx, iy);

      ctx.font = `600 ${isVertical ? 28 : 24}px ${MONO_FONT}`;
      ctx.fillStyle = '#EEF1F6';
      ctx.fillText(st.value, sx, iy + 24);
      ctx.restore();
    });
    iy += 74;
  }

  // Top Games with clean relative bar
  if (config.showTopGames && games.length > 0) {
    const maxHrs = Math.max(1, ...games.map((g) => g.hoursNumeric));
    ctx.save();
    ctx.font = `500 15px ${UI_FONT}`;
    ctx.fillStyle = '#7C8797';
    ctx.textBaseline = 'top';
    ctx.fillText('Most played', ix, iy);
    ctx.restore();
    iy += 28;

    const rowH = isVertical ? 58 : 50;
    games.forEach((game) => {
      if (iy + rowH > infoY + infoH - 130) return;
      ctx.save();
      ctx.font = `600 ${isVertical ? 20 : 17}px ${UI_FONT}`;
      ctx.fillStyle = '#E6EAF0';
      ctx.textBaseline = 'top';
      ctx.fillText(truncateCanvasText(ctx, game.name, iw - 92), ix, iy);

      ctx.font = `500 ${isVertical ? 18 : 16}px ${MONO_FONT}`;
      ctx.fillStyle = accent.primary;
      ctx.textAlign = 'right';
      ctx.fillText(game.hoursLabel, ix + iw, iy + 1);

      // Subtle bar track
      fillRoundedRect(ctx, ix, iy + 28, iw, 5, 3, 'rgba(255,255,255,0.08)');
      const barW = Math.max(18, iw * Math.min(1, game.hoursNumeric / maxHrs));
      fillRoundedRect(ctx, ix, iy + 28, barW, 5, 3, accent.primary);
      ctx.restore();
      iy += rowH;
    });
  }

  // Footer inside Dossier: Friend code + QR + watermark
  const footerH = 98;
  const footerY = infoY + infoH - innerPad - footerH;
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(ix, footerY - 14, iw, 1.5);

  if (config.showFriendCode && config.profile.friendCode) {
    ctx.save();
    ctx.font = `500 14px ${UI_FONT}`;
    ctx.fillStyle = '#7C8797';
    ctx.textBaseline = 'top';
    ctx.fillText('Steam Friend Code', ix, footerY + 10);

    ctx.font = `600 ${isVertical ? 26 : 22}px ${MONO_FONT}`;
    ctx.fillStyle = '#F0F3F7';
    ctx.fillText(config.profile.friendCode, ix, footerY + 34);
    ctx.restore();
  }

  if (config.showQrCode && assets.qrCanvas) {
    drawQrBlock(ctx, assets.qrCanvas, ix + iw - footerH, footerY, footerH);
  }

  if (config.showWatermark) {
    drawMicroWatermark(ctx, ix, infoY + infoH - 18, 'left', 15);
  }
}

function renderPosterLayout(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  config: SteamCardConfig,
  assets: SteamRenderAssets,
  media: HTMLImageElement | HTMLVideoElement | null,
  displayName: string,
  games: DisplayGameRow[],
  accent: (typeof ACCENT_PALETTES)['steel']
) {
  const pad = Math.round(Math.min(W, H) * 0.055);
  const splitY = Math.round(H * 0.60);

  // Full dark obsidian base
  ctx.fillStyle = '#090B0F';
  ctx.fillRect(0, 0, W, H);

  // Upper 60%+ Showcase Stage (Gameplay Clip or Batman/LEGO Screenshot)
  drawBackdropWithScrim(
    ctx,
    media,
    0,
    0,
    W,
    splitY + 120,
    config.backdropFocalX,
    config.backdropFocalY,
    config.scrimStrength * 0.6,
    'bottom'
  );

  // Smooth fade into lower poster section
  const fade = ctx.createLinearGradient(0, splitY - 120, 0, splitY + 110);
  fade.addColorStop(0, 'rgba(9, 11, 15, 0)');
  fade.addColorStop(0.75, 'rgba(9, 11, 15, 0.94)');
  fade.addColorStop(1, '#090B0F');
  ctx.fillStyle = fade;
  ctx.fillRect(0, splitY - 120, W, 240);

  // Top highlight badge
  let topX = pad;
  if (config.backdropType === 'clip' && config.clip.highlightTag.trim()) {
    const w = drawPill(ctx, topX, pad, config.clip.highlightTag.trim(), {
      fontSize: 20,
      bg: 'rgba(9, 11, 15, 0.80)',
      border: accent.border,
      color: accent.primary,
      dotColor: accent.primary,
      mono: true,
    });
    topX += w + 14;
  }
  if (config.statusTag.trim()) {
    drawPill(ctx, topX, pad, config.statusTag.trim(), {
      fontSize: 20,
      bg: 'rgba(9, 11, 15, 0.72)',
      border: 'rgba(255,255,255,0.16)',
      color: '#E5EAF2',
      dotColor: '#6EC498',
    });
  }

  // Anchored Lower Identity Card
  const cardX = pad;
  const cardW = W - pad * 2;
  const cardY = splitY - 36;
  const cardH = H - pad - cardY;

  fillRoundedRect(ctx, cardX, cardY, cardW, cardH, 26, '#11151C');
  strokeRoundedRect(ctx, cardX, cardY, cardW, cardH, 26, 'rgba(255,255,255,0.11)', 1.5);

  const innerPad = Math.round(Math.min(W, H) * 0.036);
  const cx = cardX + innerPad;
  const cy = cardY + innerPad;
  const cw = cardW - innerPad * 2;

  const avatarSize = Math.min(132, Math.round(cardH * 0.36));
  drawAvatarBlock(
    ctx,
    cx,
    cy,
    avatarSize,
    assets.avatarImage,
    assets.avatarFrameImage,
    accent.primary
  );

  const qrSize = config.showQrCode && assets.qrCanvas ? Math.min(126, avatarSize) : 0;
  const textX = cx + avatarSize + 24;
  const maxTextW = cw - avatarSize - 24 - (qrSize > 0 ? qrSize + 20 : 0);

  ctx.save();
  ctx.font = `700 ${Math.min(48, Math.round(avatarSize * 0.38))}px ${DISPLAY_FONT}`;
  ctx.fillStyle = '#F3F5F9';
  ctx.textBaseline = 'top';
  ctx.fillText(truncateCanvasText(ctx, displayName, maxTextW), textX, cy + 4);

  if (config.tagline.trim()) {
    ctx.font = `400 ${Math.min(23, Math.round(avatarSize * 0.18))}px ${UI_FONT}`;
    ctx.fillStyle = '#9BA6B6';
    ctx.fillText(truncateCanvasText(ctx, config.tagline.trim(), maxTextW), textX, cy + Math.round(avatarSize * 0.48));
  }
  ctx.restore();

  const metaLine: string[] = [];
  if (config.showLevel && config.profile.steamLevel !== null) metaLine.push(`LVL ${config.profile.steamLevel}`);
  if (config.showStats && config.profile.totalHours !== null) metaLine.push(`${config.profile.totalHours.toLocaleString()}h`);
  if (config.showFriendCode && config.profile.friendCode) metaLine.push(`ID ${config.profile.friendCode}`);

  if (metaLine.length > 0) {
    ctx.save();
    ctx.font = `500 ${Math.min(19, Math.round(avatarSize * 0.15))}px ${MONO_FONT}`;
    ctx.fillStyle = accent.primary;
    ctx.textBaseline = 'bottom';
    ctx.fillText(truncateCanvasText(ctx, metaLine.join('  /  '), maxTextW), textX, cy + avatarSize - 2);
    ctx.restore();
  }

  if (qrSize > 0 && assets.qrCanvas) {
    drawQrBlock(ctx, assets.qrCanvas, cx + cw - qrSize, cy, qrSize);
  }

  // Games row below identity if vertical space allows
  const gamesTop = cy + avatarSize + 24;
  const remainingH = cardY + cardH - innerPad - gamesTop;
  if (config.showTopGames && games.length > 0 && remainingH >= 68) {
    const gap = 14;
    const count = Math.min(3, games.length);
    const tileW = (cw - gap * (count - 1)) / count;
    const tileH = Math.min(110, remainingH);
    games.slice(0, count).forEach((g, idx) => {
      const gx = cx + idx * (tileW + gap);
      fillRoundedRect(ctx, gx, gamesTop, tileW, tileH, 14, '#181D26');
      strokeRoundedRect(ctx, gx, gamesTop, tileW, tileH, 14, 'rgba(255,255,255,0.08)', 1);

      ctx.save();
      ctx.font = `600 18px ${UI_FONT}`;
      ctx.fillStyle = '#ECEFF4';
      ctx.textBaseline = 'top';
      ctx.fillText(truncateCanvasText(ctx, g.name, tileW - 28), gx + 14, gamesTop + 14);

      ctx.font = `500 16px ${MONO_FONT}`;
      ctx.fillStyle = accent.primary;
      ctx.textBaseline = 'bottom';
      ctx.fillText(g.hoursLabel, gx + 14, gamesTop + tileH - 14);
      ctx.restore();
    });
  }

  if (config.showWatermark) {
    drawMicroWatermark(ctx, W - pad, H - 18, 'right', 16);
  }
}

function renderCollectorLayout(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  config: SteamCardConfig,
  assets: SteamRenderAssets,
  media: HTMLImageElement | HTMLVideoElement | null,
  displayName: string,
  games: DisplayGameRow[],
  accent: (typeof ACCENT_PALETTES)['steel']
) {
  // Optional transparent outer margin for Discord/Reddit floating collector cards
  if (!config.transparentOuter) {
    ctx.fillStyle = '#080A0D';
    ctx.fillRect(0, 0, W, H);
  }

  const outerPad = Math.round(Math.min(W, H) * 0.065);
  const cardX = outerPad;
  const cardY = outerPad;
  const cardW = W - outerPad * 2;
  const cardH = H - outerPad * 2;

  // Crisp elevated collector card shell
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
  ctx.shadowBlur = 44;
  ctx.shadowOffsetY = 18;
  fillRoundedRect(ctx, cardX, cardY, cardW, cardH, 28, '#10141A');
  ctx.restore();

  strokeRoundedRect(ctx, cardX, cardY, cardW, cardH, 28, accent.border, 2);
  strokeRoundedRect(ctx, cardX + 8, cardY + 8, cardW - 16, cardH - 16, 22, 'rgba(255,255,255,0.08)', 1);

  const innerPad = 28;
  const mediaX = cardX + innerPad;
  const mediaY = cardY + innerPad;
  const mediaW = cardW - innerPad * 2;
  const mediaH = Math.round(cardH * 0.52);

  // Upper framed artwork/clip
  ctx.save();
  traceRoundedRect(ctx, mediaX, mediaY, mediaW, mediaH, 18);
  ctx.clip();
  drawBackdropWithScrim(
    ctx,
    media,
    mediaX,
    mediaY,
    mediaW,
    mediaH,
    config.backdropFocalX,
    config.backdropFocalY,
    config.scrimStrength * 0.55,
    'vignette'
  );
  ctx.restore();
  strokeRoundedRect(ctx, mediaX, mediaY, mediaW, mediaH, 18, 'rgba(255,255,255,0.12)', 1.25);

  if (config.backdropType === 'clip' && config.clip.highlightTag.trim()) {
    drawPill(ctx, mediaX + 18, mediaY + 18, config.clip.highlightTag.trim(), {
      fontSize: 16,
      bg: 'rgba(10, 13, 18, 0.82)',
      border: accent.border,
      color: accent.primary,
      dotColor: accent.primary,
      mono: true,
    });
  }

  // Overlapping avatar crest
  const avatarSize = Math.round(Math.min(cardW, cardH) * 0.14);
  const avatarX = mediaX + 22;
  const avatarY = mediaY + mediaH - Math.round(avatarSize * 0.58);
  drawAvatarBlock(
    ctx,
    avatarX,
    avatarY,
    avatarSize,
    assets.avatarImage,
    assets.avatarFrameImage,
    accent.primary
  );

  // Nameplate to the right of overlapping avatar
  const qrSize = config.showQrCode && assets.qrCanvas ? Math.min(116, Math.round(cardH * 0.16)) : 0;
  const textX = avatarX + avatarSize + 22;
  const textY = mediaY + mediaH + 18;
  const maxTextW = cardX + cardW - innerPad - textX - (qrSize > 0 ? qrSize + 20 : 0);

  ctx.save();
  ctx.font = `700 ${Math.min(44, Math.round(cardW * 0.044))}px ${DISPLAY_FONT}`;
  ctx.fillStyle = '#F2F5F9';
  ctx.textBaseline = 'top';
  ctx.fillText(truncateCanvasText(ctx, displayName, maxTextW), textX, textY);

  if (config.tagline.trim()) {
    ctx.font = `400 ${Math.min(21, Math.round(cardW * 0.022))}px ${UI_FONT}`;
    ctx.fillStyle = '#9BA6B6';
    ctx.fillText(truncateCanvasText(ctx, config.tagline.trim(), maxTextW), textX, textY + 50);
  }
  ctx.restore();

  if (qrSize > 0 && assets.qrCanvas) {
    drawQrBlock(ctx, assets.qrCanvas, cardX + cardW - innerPad - qrSize, textY, qrSize);
  }

  // Bottom stat & top game strip
  const bottomY = cardY + cardH - innerPad - 84;
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(mediaX, bottomY - 16, mediaW, 1.25);

  const statSummary: string[] = [];
  if (config.showLevel && config.profile.steamLevel !== null) statSummary.push(`LVL ${config.profile.steamLevel}`);
  if (config.showStats && config.profile.totalGames !== null) statSummary.push(`${config.profile.totalGames} Games`);
  if (config.showStats && config.profile.totalHours !== null) statSummary.push(`${config.profile.totalHours.toLocaleString()}h`);
  if (config.showFriendCode && config.profile.friendCode) statSummary.push(`Code ${config.profile.friendCode}`);

  ctx.save();
  ctx.font = `500 17px ${MONO_FONT}`;
  ctx.fillStyle = accent.primary;
  ctx.textBaseline = 'top';
  ctx.fillText(truncateCanvasText(ctx, statSummary.join('  /  '), mediaW - 90), mediaX, bottomY + 4);

  if (config.showTopGames && games.length > 0) {
    const gamesText = games.map((g) => `${g.name} (${g.hoursLabel})`).join('  ·  ');
    ctx.font = `400 17px ${UI_FONT}`;
    ctx.fillStyle = '#BCC5D2';
    ctx.fillText(truncateCanvasText(ctx, gamesText, mediaW - 90), mediaX, bottomY + 38);
  }
  ctx.restore();

  if (config.showWatermark) {
    drawMicroWatermark(ctx, cardX + cardW - innerPad, cardY + cardH - innerPad + 2, 'right', 16);
  }
}
