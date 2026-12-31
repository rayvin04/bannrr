import {
  ALL_STAT_META,
  ASPECT_DIMENSIONS,
  resolveAccentPalette,
  type StatKeyId,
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
import { drawAmbientEffect, drawFoilSweepBorder } from '@/core/canvas/effects';

export interface SteamRenderAssets {
  backdropImage: HTMLImageElement | null;
  avatarImage: HTMLImageElement | null;
  avatarFrameImage: HTMLImageElement | null;
  spotlightImage: HTMLImageElement | null;
  customShowcaseImage: HTMLImageElement | null;
  gameHeaders: Map<number, HTMLImageElement | null>;
  qrCanvas: HTMLCanvasElement | null;
}

const DISPLAY_FONT = '"Plus Jakarta Sans", system-ui, sans-serif';
const UI_FONT = '"Plus Jakarta Sans", system-ui, sans-serif';
const MONO_FONT = '"JetBrains Mono", ui-monospace, monospace';

export function resolveCardBackdropUrl(
  config: SteamCardConfig,
  uploadedBackdropUrl: string | null
): string | null {
  if (config.backdropType === 'upload' && uploadedBackdropUrl) {
    return uploadedBackdropUrl;
  }
  const steamBg = config.profile.cosmetics.profileBackgroundUrl;
  if (steamBg) {
    return toCanvasSafeImageUrl(steamBg);
  }
  const topGameArt = config.profile.topGames[0]?.headerUrl;
  if (topGameArt) {
    return toCanvasSafeImageUrl(topGameArt);
  }
  return null;
}

export async function preloadSteamRenderAssets(
  config: SteamCardConfig,
  uploadedBackdropUrl: string | null,
  customShowcaseImageUrl?: string | null
): Promise<SteamRenderAssets> {
  const backdropSrc = resolveCardBackdropUrl(config, uploadedBackdropUrl);
  const avatarSrc = toCanvasSafeImageUrl(
    config.profile.cosmetics.animatedAvatarUrl || config.profile.avatarUrl
  );
  const frameSrc =
    config.showAvatarFrame && config.profile.cosmetics.avatarFrameUrl
      ? toCanvasSafeImageUrl(config.profile.cosmetics.avatarFrameUrl)
      : null;

  // Gather unique games needed for spotlight, top3, and recent modes
  const uniqueGames = new Map<number, string>();
  for (const g of config.profile.topGames.slice(0, 6)) {
    uniqueGames.set(g.appid, g.headerUrl);
  }
  for (const g of config.profile.recentGames.slice(0, 4)) {
    uniqueGames.set(g.appid, g.headerUrl);
  }
  if (config.spotlightAppId) {
    const found =
      config.profile.topGames.find((g) => g.appid === config.spotlightAppId) ||
      config.profile.recentGames.find((g) => g.appid === config.spotlightAppId);
    if (found) uniqueGames.set(found.appid, found.headerUrl);
  }

  const gameEntries = Array.from(uniqueGames.entries());

  const [
    backdropImage,
    avatarImage,
    avatarFrameImage,
    customShowcaseImage,
    qrCanvas,
    ...loadedHeaders
  ] = await Promise.all([
    loadCanvasImage(backdropSrc),
    loadCanvasImage(avatarSrc),
    loadCanvasImage(frameSrc),
    loadCanvasImage(customShowcaseImageUrl),
    config.showQrCode && config.profile.profileUrl
      ? loadQrCanvas(config.profile.profileUrl, 240)
      : Promise.resolve(null),
    ...gameEntries.map(([, url]) => loadCanvasImage(toCanvasSafeImageUrl(url))),
  ]);

  const gameHeaders = new Map<number, HTMLImageElement | null>();
  gameEntries.forEach(([appid], i) => {
    gameHeaders.set(appid, loadedHeaders[i] ?? null);
  });

  const spotlightId = config.spotlightAppId ?? config.profile.topGames[0]?.appid ?? null;
  const spotlightImage = spotlightId ? (gameHeaders.get(spotlightId) ?? null) : null;

  return {
    backdropImage,
    avatarImage,
    avatarFrameImage,
    spotlightImage,
    customShowcaseImage,
    gameHeaders,
    qrCanvas,
  };
}

interface DisplayGameRow {
  appid?: number;
  name: string;
  hoursLabel: string;
  subtitle?: string;
  image: HTMLImageElement | null;
}

function getStatDisplayValue(key: StatKeyId, config: SteamCardConfig): string {
  switch (key) {
    case 'games':
      return config.profile.totalGames !== null ? String(config.profile.totalGames) : 'Private';
    case 'hours':
      return config.profile.totalHours !== null
        ? `${config.profile.totalHours.toLocaleString()}h`
        : '—';
    case 'level':
      return config.profile.steamLevel !== null ? String(config.profile.steamLevel) : '—';
    case 'joined':
      return formatYearFromUnix(config.profile.timeCreated);
    case 'badges':
      return config.profile.badgesCount !== null ? String(config.profile.badgesCount) : '—';
    case 'friends':
      return config.profile.friendsCount !== null ? String(config.profile.friendsCount) : '—';
  }
}

function getHighlightGames(config: SteamCardConfig, assets: SteamRenderAssets): DisplayGameRow[] {
  if (config.useManualGames) {
    return config.manualGames
      .filter((g) => g.name.trim().length > 0)
      .slice(0, 3)
      .map((g) => {
        const hrs = parseFloat(g.hours) || 0;
        return {
          name: g.name.trim(),
          hoursLabel: hrs > 0 ? `${hrs}h` : 'Featured',
          subtitle: hrs > 0 ? `${hrs}h played` : 'Featured',
          image: null,
        };
      });
  }

  if (config.highlightMode === 'recent' && config.profile.recentGames.length > 0) {
    return config.profile.recentGames.slice(0, 3).map((g) => ({
      appid: g.appid,
      name: g.name,
      hoursLabel: g.playtime2WeeksHours ? `${g.playtime2WeeksHours}h / 2w` : `${g.playtimeHours}h`,
      subtitle: g.playtime2WeeksHours
        ? `${g.playtime2WeeksHours}h past 2 weeks · ${g.playtimeHours}h total`
        : `${g.playtimeHours}h played`,
      image: assets.gameHeaders.get(g.appid) ?? null,
    }));
  }

  return config.profile.topGames.slice(0, 3).map((g) => ({
    appid: g.appid,
    name: g.name,
    hoursLabel: `${g.playtimeHours}h`,
    subtitle: `${g.playtimeHours}h played`,
    image: assets.gameHeaders.get(g.appid) ?? null,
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
  const radius = Math.round(size * 0.16);
  fillRoundedRect(ctx, x, y, size, size, radius, '#161B23');

  if (avatar) {
    ctx.save();
    traceRoundedRect(ctx, x, y, size, size, radius);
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
    radius,
    frame ? 'rgba(255,255,255,0.16)' : accentColor,
    frame ? 1.5 : 3
  );

  if (frame) {
    const pad = size * 0.11;
    ctx.drawImage(frame, x - pad, y - pad, size + pad * 2, size + pad * 2);
  }
  ctx.restore();
}

function drawLevelBadge(
  ctx: CanvasRenderingContext2D,
  rightX: number,
  y: number,
  level: number,
  accent: { primary: string; soft: string },
  scale = 1
) {
  ctx.save();
  const circleR = Math.round(28 * scale);
  const cx = rightX - circleR;
  const cy = y + circleR;

  ctx.beginPath();
  ctx.arc(cx, cy, circleR, 0, Math.PI * 2);
  ctx.fillStyle = accent.soft;
  ctx.fill();
  ctx.lineWidth = 2.5 * scale;
  ctx.strokeStyle = accent.primary;
  ctx.stroke();

  const levelStr = String(level);
  const numFontSize =
    levelStr.length >= 4 ? 15 : levelStr.length === 3 ? 19 : 24;
  ctx.font = `800 ${Math.round(numFontSize * scale)}px ${MONO_FONT}`;
  ctx.fillStyle = '#F5F7FA';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(levelStr, cx, cy + 1);

  ctx.font = `700 ${Math.round(18 * scale)}px ${UI_FONT}`;
  ctx.fillStyle = '#A8B2C2';
  ctx.textAlign = 'right';
  ctx.fillText('Level', cx - circleR - 14 * scale, cy);
  ctx.restore();
}

function drawHighContrastQr(
  ctx: CanvasRenderingContext2D,
  qrCanvas: HTMLCanvasElement,
  x: number,
  y: number,
  boxSize: number
) {
  ctx.save();
  fillRoundedRect(ctx, x, y, boxSize, boxSize, 14, '#F5F7FA');
  const pad = Math.round(boxSize * 0.08);
  const inner = boxSize - pad * 2;

  const temp = document.createElement('canvas');
  temp.width = qrCanvas.width;
  temp.height = qrCanvas.height;
  const tctx = temp.getContext('2d');
  if (tctx) {
    tctx.drawImage(qrCanvas, 0, 0);
    tctx.globalCompositeOperation = 'source-in';
    tctx.fillStyle = '#0B0E13';
    tctx.fillRect(0, 0, temp.width, temp.height);
    ctx.drawImage(temp, x + pad, y + pad, inner, inner);
  } else {
    ctx.drawImage(qrCanvas, x + pad, y + pad, inner, inner);
  }
  ctx.restore();
}

function drawMicroWatermark(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  align: 'left' | 'right' = 'right',
  fontSize = 16
) {
  ctx.save();
  ctx.font = `800 ${fontSize}px ${DISPLAY_FONT}`;
  ctx.fillStyle = 'rgba(243, 245, 248, 0.36)';
  ctx.textAlign = align;
  ctx.textBaseline = 'bottom';
  ctx.fillText('bannrr', x, y);
  ctx.restore();
}

function drawAmbientCanvasBackdrop(
  ctx: CanvasRenderingContext2D,
  media: HTMLImageElement | HTMLVideoElement | null,
  fallbackAvatar: HTMLImageElement | null,
  x: number,
  y: number,
  w: number,
  h: number,
  focalX: number,
  focalY: number,
  scrimStrength: number,
  accentHex: string
) {
  ctx.save();
  ctx.fillStyle = '#0B0E13';
  ctx.fillRect(x, y, w, h);

  if (media) {
    drawCoverMedia(ctx, media, x, y, w, h, focalX, focalY);
  } else if (fallbackAvatar) {
    // Rich blurred avatar ambiance when a Steam account has no Points Shop background
    ctx.save();
    ctx.filter = 'blur(42px) saturate(1.15)';
    drawCoverMedia(ctx, fallbackAvatar, x - 40, y - 40, w + 80, h + 80, 0.5, 0.5);
    ctx.restore();
  } else {
    // Subtle dark architectural radial lighting tinted with accent
    const ar = parseInt(accentHex.slice(1, 3), 16) || 200;
    const ag = parseInt(accentHex.slice(3, 5), 16) || 211;
    const ab = parseInt(accentHex.slice(5, 7), 16) || 227;
    const glow = ctx.createRadialGradient(
      x + w * 0.5,
      y + h * 0.35,
      10,
      x + w * 0.5,
      y + h * 0.5,
      Math.max(w, h) * 0.75
    );
    glow.addColorStop(0, `rgba(${ar}, ${ag}, ${ab}, 0.16)`);
    glow.addColorStop(1, 'rgba(9, 11, 16, 1)');
    ctx.fillStyle = glow;
    ctx.fillRect(x, y, w, h);
  }

  ctx.fillStyle = `rgba(9, 11, 16, ${Math.min(0.86, Math.max(0.24, scrimStrength))})`;
  ctx.fillRect(x, y, w, h);

  const vignette = ctx.createRadialGradient(
    x + w * 0.5,
    y + h * 0.5,
    Math.min(w, h) * 0.2,
    x + w * 0.5,
    y + h * 0.5,
    Math.max(w, h) * 0.78
  );
  vignette.addColorStop(0, 'rgba(9, 11, 16, 0.05)');
  vignette.addColorStop(1, 'rgba(6, 8, 12, 0.62)');
  ctx.fillStyle = vignette;
  ctx.fillRect(x, y, w, h);
  ctx.restore();
}

function drawFeaturedBanner(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  title: string,
  subtitle: string,
  image: HTMLImageElement | null,
  accent: { primary: string },
  compact: boolean
) {
  fillRoundedRect(ctx, x, y, w, h, 18, 'rgba(24, 30, 40, 0.92)');
  if (image) {
    ctx.save();
    traceRoundedRect(ctx, x, y, w, h, 18);
    ctx.clip();
    const artW = Math.round(w * 0.5);
    drawCoverMedia(ctx, image, x + w - artW, y, artW, h, 0.5, 0.5);
    const blend = ctx.createLinearGradient(x + w - artW - 24, y, x + w, y);
    blend.addColorStop(0, 'rgba(24, 30, 40, 1)');
    blend.addColorStop(0.42, 'rgba(24, 30, 40, 0.62)');
    blend.addColorStop(1, 'rgba(24, 30, 40, 0.14)');
    ctx.fillStyle = blend;
    ctx.fillRect(x + w - artW - 24, y, artW + 24, h);
    ctx.restore();
  }
  strokeRoundedRect(ctx, x, y, w, h, 18, 'rgba(255, 255, 255, 0.10)', 1.25);

  ctx.save();
  ctx.font = `700 ${compact ? 14 : 15}px ${MONO_FONT}`;
  ctx.fillStyle = accent.primary;
  ctx.textBaseline = 'top';
  ctx.fillText(truncateCanvasText(ctx, label.toUpperCase(), w * 0.58), x + 22, y + 18);

  ctx.font = `800 ${compact ? 24 : 30}px ${DISPLAY_FONT}`;
  ctx.fillStyle = '#F7F9FC';
  ctx.fillText(truncateCanvasText(ctx, title, w * 0.62), x + 22, y + 42);

  if (subtitle) {
    ctx.font = `600 ${compact ? 17 : 20}px ${MONO_FONT}`;
    ctx.fillStyle = '#B8C2D1';
    ctx.textBaseline = 'bottom';
    ctx.fillText(truncateCanvasText(ctx, subtitle, w * 0.62), x + 22, y + h - 18);
  }
  ctx.restore();
}

function drawProfileCardBody(
  ctx: CanvasRenderingContext2D,
  cardX: number,
  cardY: number,
  cardW: number,
  cardH: number,
  config: SteamCardConfig,
  assets: SteamRenderAssets,
  displayName: string,
  games: DisplayGameRow[],
  accent: { primary: string; soft: string; border: string },
  timeSec: number,
  baseAlphaOverride?: number
) {
  const compact = cardW < 760 || cardH < 600;
  const pad = Math.round(Math.min(cardW, cardH) * 0.062);

  const effectiveAlpha =
    config.cardFinish === 'matte'
      ? 0.98
      : (baseAlphaOverride ?? config.cardOpacity);

  // Elevated card shell
  ctx.save();
  if (config.cardFinish !== 'minimal') {
    ctx.shadowColor = 'rgba(0, 0, 0, 0.58)';
    ctx.shadowBlur = 54;
    ctx.shadowOffsetY = 20;
  }
  fillRoundedRect(
    ctx,
    cardX,
    cardY,
    cardW,
    cardH,
    28,
    `rgba(14, 18, 25, ${effectiveAlpha.toFixed(2)})`
  );
  ctx.restore();

  if (config.cardFinish === 'foil') {
    drawFoilSweepBorder(ctx, cardX, cardY, cardW, cardH, 28, timeSec, accent.primary);
  } else if (config.cardFinish !== 'minimal') {
    strokeRoundedRect(
      ctx,
      cardX,
      cardY,
      cardW,
      cardH,
      28,
      config.cardFinish === 'matte' ? 'rgba(255, 255, 255, 0.10)' : 'rgba(255, 255, 255, 0.15)',
      1.5
    );
  }

  const ix = cardX + pad;
  const iw = cardW - pad * 2;
  let y = cardY + pad;

  // 1. HERO IDENTITY ROW
  const avatarSize = Math.round(Math.min(156, Math.max(108, cardH * 0.21)));
  drawAvatarBlock(
    ctx,
    ix,
    y,
    avatarSize,
    assets.avatarImage,
    assets.avatarFrameImage,
    accent.primary
  );

  const textX = ix + avatarSize + Math.round(pad * 0.72);
  const levelReserve = config.showLevel && config.profile.steamLevel !== null ? 170 : 0;
  const maxNameW = iw - avatarSize - Math.round(pad * 0.72) - levelReserve;

  const nameFontSize = Math.round(Math.min(62, Math.max(38, avatarSize * 0.42)));
  ctx.save();
  ctx.font = `800 ${nameFontSize}px ${DISPLAY_FONT}`;
  ctx.fillStyle = '#F7F9FC';
  ctx.textBaseline = 'top';
  ctx.fillText(truncateCanvasText(ctx, displayName, maxNameW), textX, y + 6);

  if (config.tagline.trim()) {
    ctx.font = `500 ${Math.round(nameFontSize * 0.4)}px ${UI_FONT}`;
    ctx.fillStyle = '#A8B3C4';
    ctx.fillText(
      truncateCanvasText(ctx, config.tagline.trim(), maxNameW + levelReserve * 0.35),
      textX,
      y + nameFontSize + 16
    );
  }

  if (config.profile.timeCreated) {
    ctx.font = `600 ${Math.round(nameFontSize * 0.32)}px ${MONO_FONT}`;
    ctx.fillStyle = '#7E8A9C';
    ctx.fillText(
      `Since ${formatYearFromUnix(config.profile.timeCreated)}`,
      textX,
      y + avatarSize - Math.round(nameFontSize * 0.36)
    );
  }
  ctx.restore();

  if (config.showLevel && config.profile.steamLevel !== null) {
    drawLevelBadge(ctx, ix + iw, y + 6, config.profile.steamLevel, accent, compact ? 0.88 : 1.05);
  }

  y += avatarSize + Math.round(pad * 0.76);

  // Subtle horizontal divider
  ctx.fillStyle = 'rgba(255, 255, 255, 0.09)';
  ctx.fillRect(ix, y, iw, 1.5);
  y += Math.round(pad * 0.62);

  // 2. REORDERABLE STATS ROW (up to 4)
  if (config.showStats && config.selectedStats.length > 0) {
    const activeStats = config.selectedStats.slice(0, 4);
    const colW = iw / activeStats.length;
    const valSize = compact ? 30 : 38;
    const lblSize = compact ? 16 : 18;

    activeStats.forEach((statKey, idx) => {
      const sx = ix + idx * colW;
      ctx.save();
      ctx.font = `800 ${valSize}px ${MONO_FONT}`;
      ctx.fillStyle = '#F5F7FA';
      ctx.textBaseline = 'top';
      ctx.fillText(getStatDisplayValue(statKey, config), sx, y);

      ctx.font = `600 ${lblSize}px ${UI_FONT}`;
      ctx.fillStyle = '#8F9BAC';
      ctx.fillText(ALL_STAT_META[statKey].label, sx, y + valSize + 6);
      ctx.restore();
    });

    y += valSize + lblSize + Math.round(pad * 0.85);
  }

  // Reserve bottom footer height for Friend Code + QR
  const hasFooter =
    (config.showFriendCode && Boolean(config.profile.friendCode)) ||
    (config.showQrCode && Boolean(assets.qrCanvas));
  const qrSize = config.showQrCode && assets.qrCanvas ? (compact ? 104 : 126) : 0;
  const footerH = hasFooter ? Math.max(qrSize, 88) : 0;
  const footerY = cardY + cardH - pad - footerH;

  // 3. HIGHLIGHT SECTION (Spotlight / Top 3 / Recent / Custom)
  const availH = footerY - y - (hasFooter ? Math.round(pad * 0.62) : 0);
  if (config.showTopGames && availH >= 88) {
    if (config.highlightMode === 'custom') {
      const bannerH = Math.min(156, availH);
      drawFeaturedBanner(
        ctx,
        ix,
        y,
        iw,
        bannerH,
        config.customShowcase.label.trim() || 'HIGHLIGHT',
        config.customShowcase.title.trim() || 'Custom Showcase',
        config.customShowcase.subtitle.trim(),
        assets.customShowcaseImage,
        accent,
        compact
      );
    } else if (config.highlightMode === 'top3' && games.length > 0) {
      const count = Math.min(3, games.length);
      const useStackedRows = iw < 740 && availH >= 190;

      if (useStackedRows) {
        const gap = 10;
        const rowH = Math.min(72, Math.floor((availH - gap * (count - 1)) / count));
        games.slice(0, count).forEach((g, idx) => {
          const gy = y + idx * (rowH + gap);
          fillRoundedRect(ctx, ix, gy, iw, rowH, 14, 'rgba(22, 27, 36, 0.92)');
          if (g.image) {
            ctx.save();
            traceRoundedRect(ctx, ix, gy, iw, rowH, 14);
            ctx.clip();
            const artW = Math.round(iw * 0.42);
            drawCoverMedia(ctx, g.image, ix + iw - artW, gy, artW, rowH, 0.5, 0.5);
            const grad = ctx.createLinearGradient(ix + iw - artW - 20, gy, ix + iw, gy);
            grad.addColorStop(0, 'rgba(22, 27, 36, 1)');
            grad.addColorStop(0.5, 'rgba(22, 27, 36, 0.65)');
            grad.addColorStop(1, 'rgba(22, 27, 36, 0.18)');
            ctx.fillStyle = grad;
            ctx.fillRect(ix + iw - artW - 20, gy, artW + 20, rowH);
            ctx.restore();
          }
          strokeRoundedRect(ctx, ix, gy, iw, rowH, 14, 'rgba(255,255,255,0.10)', 1);

          ctx.save();
          ctx.font = `700 20px ${DISPLAY_FONT}`;
          ctx.fillStyle = '#F5F7FA';
          ctx.textBaseline = 'middle';
          ctx.fillText(truncateCanvasText(ctx, g.name, iw * 0.64), ix + 18, gy + rowH * 0.38);

          ctx.font = `700 16px ${MONO_FONT}`;
          ctx.fillStyle = accent.primary;
          ctx.fillText(g.hoursLabel, ix + 18, gy + rowH * 0.72);
          ctx.restore();
        });
      } else {
        const gap = 14;
        const tileW = (iw - gap * (count - 1)) / count;
        const tileH = Math.min(152, availH);

        games.slice(0, count).forEach((g, idx) => {
          const gx = ix + idx * (tileW + gap);
          fillRoundedRect(ctx, gx, y, tileW, tileH, 16, 'rgba(22, 27, 36, 0.92)');
          if (g.image) {
            ctx.save();
            traceRoundedRect(ctx, gx, y, tileW, tileH, 16);
            ctx.clip();
            ctx.globalAlpha = 0.42;
            drawCoverMedia(ctx, g.image, gx, y, tileW, tileH, 0.5, 0.5);
            ctx.globalAlpha = 1;
            const grad = ctx.createLinearGradient(gx, y, gx, y + tileH);
            grad.addColorStop(0, 'rgba(15, 19, 27, 0.35)');
            grad.addColorStop(1, 'rgba(15, 19, 27, 0.94)');
            ctx.fillStyle = grad;
            ctx.fillRect(gx, y, tileW, tileH);
            ctx.restore();
          }
          strokeRoundedRect(ctx, gx, y, tileW, tileH, 16, 'rgba(255,255,255,0.10)', 1.25);

          ctx.save();
          ctx.font = `700 ${compact ? 18 : 20}px ${DISPLAY_FONT}`;
          ctx.fillStyle = '#F5F7FA';
          ctx.textBaseline = 'bottom';
          ctx.fillText(truncateCanvasText(ctx, g.name, tileW - 28), gx + 14, y + tileH - 36);

          ctx.font = `700 ${compact ? 15 : 17}px ${MONO_FONT}`;
          ctx.fillStyle = accent.primary;
          ctx.fillText(g.hoursLabel, gx + 14, y + tileH - 12);
          ctx.restore();
        });
      }
    } else if (games.length === 0) {
      // Clean compact placeholder banner for Private Steam libraries (zero awkward blank void)
      const emptyH = Math.min(92, availH);
      fillRoundedRect(ctx, ix, y, iw, emptyH, 16, 'rgba(22, 27, 36, 0.68)');
      strokeRoundedRect(ctx, ix, y, iw, emptyH, 16, 'rgba(255,255,255,0.08)', 1);
      ctx.save();
      ctx.font = `700 ${compact ? 18 : 20}px ${DISPLAY_FONT}`;
      ctx.fillStyle = '#DDE3EC';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        config.profile.isPrivateGames ? 'Steam Library Private' : 'No Public Games',
        ix + 22,
        y + emptyH * 0.40
      );
      ctx.font = `500 ${compact ? 15 : 16}px ${UI_FONT}`;
      ctx.fillStyle = '#8F9BAC';
      ctx.fillText('Switch to Custom Highlight or Custom Games', ix + 22, y + emptyH * 0.72);
      ctx.restore();
    } else if (games.length > 0) {
      // Spotlight OR Recent Grind mode
      let featured = games[0];
      if (config.highlightMode === 'spotlight' && config.spotlightAppId && !config.useManualGames) {
        const picked =
          config.profile.topGames.find((g) => g.appid === config.spotlightAppId) ||
          config.profile.recentGames.find((g) => g.appid === config.spotlightAppId);
        if (picked) {
          featured = {
            appid: picked.appid,
            name: picked.name,
            hoursLabel: `${picked.playtimeHours}h`,
            subtitle: `${picked.playtimeHours}h played`,
            image: assets.gameHeaders.get(picked.appid) ?? assets.spotlightImage,
          };
        }
      }

      const secondaryGames = games.filter((g) => g.name !== featured.name).slice(0, 2);
      const hasSecondary = secondaryGames.length > 0 && availH >= 196;
      const primaryH = hasSecondary
        ? Math.min(132, Math.round(availH * 0.56))
        : Math.min(148, availH);

      drawFeaturedBanner(
        ctx,
        ix,
        y,
        iw,
        primaryH,
        config.highlightMode === 'recent' ? 'RECENTLY PLAYED' : 'FEATURED GAME',
        featured.name,
        featured.subtitle || `${featured.hoursLabel} played`,
        featured.image,
        accent,
        compact
      );

      if (hasSecondary) {
        const secY = y + primaryH + 14;
        const secH = Math.min(82, footerY - secY - Math.round(pad * 0.52));
        if (secH >= 56) {
          const gap = 14;
          const tileW = (iw - gap * (secondaryGames.length - 1)) / secondaryGames.length;
          secondaryGames.forEach((g, idx) => {
            const gx = ix + idx * (tileW + gap);
            fillRoundedRect(ctx, gx, secY, tileW, secH, 14, 'rgba(22, 27, 36, 0.86)');
            strokeRoundedRect(ctx, gx, secY, tileW, secH, 14, 'rgba(255, 255, 255, 0.08)', 1);

            ctx.save();
            ctx.font = `700 ${compact ? 18 : 20}px ${UI_FONT}`;
            ctx.fillStyle = '#ECEFF4';
            ctx.textBaseline = 'top';
            ctx.fillText(truncateCanvasText(ctx, g.name, tileW - 32), gx + 16, secY + 14);

            ctx.font = `600 ${compact ? 15 : 17}px ${MONO_FONT}`;
            ctx.fillStyle = accent.primary;
            ctx.textBaseline = 'bottom';
            ctx.fillText(g.hoursLabel, gx + 16, secY + secH - 12);
            ctx.restore();
          });
        }
      }
    }
  }

  // 4. BOTTOM ROW: BIG FRIEND CODE + HIGH-CONTRAST QR
  if (hasFooter) {
    if (config.showFriendCode && config.profile.friendCode) {
      ctx.save();
      ctx.font = `700 ${compact ? 15 : 17}px ${UI_FONT}`;
      ctx.fillStyle = '#8F9BAC';
      ctx.textBaseline = 'top';
      ctx.fillText('Friend Code', ix, footerY + Math.max(4, footerH - 76));

      ctx.font = `800 ${compact ? 38 : 48}px ${MONO_FONT}`;
      ctx.fillStyle = '#F7F9FC';
      ctx.textBaseline = 'bottom';
      ctx.fillText(config.profile.friendCode, ix, footerY + footerH - 2);
      ctx.restore();
    }

    if (qrSize > 0 && assets.qrCanvas) {
      drawHighContrastQr(ctx, assets.qrCanvas, ix + iw - qrSize, footerY, qrSize);
    }
  }
}

export function renderSteamCard(
  ctx: CanvasRenderingContext2D,
  config: SteamCardConfig,
  assets: SteamRenderAssets,
  videoElement?: HTMLVideoElement | null,
  timeSec = 0
) {
  const { width: W, height: H } = ASPECT_DIMENSIONS[config.aspectRatio];
  const accent = resolveAccentPalette(config.accentTone, config.customAccentHex);
  const displayName =
    config.displayNameOverride.trim() || config.profile.personaName || 'Steam Player';
  const games = getHighlightGames(config, assets);

  const activeMedia: HTMLImageElement | HTMLVideoElement | null =
    config.backdropType === 'clip' && videoElement && videoElement.videoWidth > 0
      ? videoElement
      : assets.backdropImage;

  ctx.clearRect(0, 0, W, H);

  if (config.layout === 'cinema') {
    drawAmbientCanvasBackdrop(
      ctx,
      activeMedia,
      assets.avatarImage,
      0,
      0,
      W,
      H,
      config.backdropFocalX,
      config.backdropFocalY,
      config.scrimStrength,
      accent.primary
    );
    drawAmbientEffect(ctx, W, H, config.effect, config.effectDensity, timeSec, accent.primary);

    const isPortrait = H > W;
    const isLandscape = W > H;
    const cardW = Math.round(isPortrait ? W * 0.88 : isLandscape ? W * 0.64 : W * 0.84);
    const cardH = Math.round(isPortrait ? H * 0.62 : H * 0.82);

    let cardX = Math.round((W - cardW) / 2);
    if (isLandscape) {
      const margin = Math.round(W * 0.045);
      if (config.cardPosition === 'left') cardX = margin;
      else if (config.cardPosition === 'right') cardX = W - margin - cardW;
    }
    const cardY = Math.round((H - cardH) / 2);

    drawProfileCardBody(
      ctx,
      cardX,
      cardY,
      cardW,
      cardH,
      config,
      assets,
      displayName,
      games,
      accent,
      timeSec
    );

    if (config.showWatermark) {
      drawMicroWatermark(ctx, W - 28, H - 20, 'right', 16);
    }
  } else if (config.layout === 'dossier') {
    // Full-Width Editorial Dossier (ZERO empty black side box!)
    drawAmbientCanvasBackdrop(
      ctx,
      activeMedia,
      assets.avatarImage,
      0,
      0,
      W,
      H,
      config.backdropFocalX,
      config.backdropFocalY,
      Math.min(0.88, config.scrimStrength + 0.14),
      accent.primary
    );
    drawAmbientEffect(ctx, W, H, config.effect, config.effectDensity, timeSec, accent.primary);

    const pad = Math.round(Math.min(W, H) * 0.048);
    drawProfileCardBody(
      ctx,
      pad,
      pad,
      W - pad * 2,
      H - pad * 2,
      config,
      assets,
      displayName,
      games,
      accent,
      timeSec,
      Math.max(0.92, config.cardOpacity)
    );

    if (config.showWatermark) {
      drawMicroWatermark(ctx, W - pad - 20, H - pad - 12, 'right', 15);
    }
  } else if (config.layout === 'poster') {
    drawAmbientCanvasBackdrop(
      ctx,
      activeMedia,
      assets.avatarImage,
      0,
      0,
      W,
      H,
      config.backdropFocalX,
      config.backdropFocalY,
      config.scrimStrength * 0.72,
      accent.primary
    );
    drawAmbientEffect(ctx, W, H, config.effect, config.effectDensity, timeSec, accent.primary);

    const pad = Math.round(Math.min(W, H) * 0.055);
    const cardW = W - pad * 2;
    const cardH = Math.round(H * 0.56);
    const cardY = H - pad - cardH;

    drawProfileCardBody(
      ctx,
      pad,
      cardY,
      cardW,
      cardH,
      config,
      assets,
      displayName,
      games,
      accent,
      timeSec,
      Math.max(0.84, config.cardOpacity)
    );

    if (config.showWatermark) {
      drawMicroWatermark(ctx, W - pad, H - 16, 'right', 16);
    }
  } else {
    if (!config.transparentOuter) {
      drawAmbientCanvasBackdrop(
        ctx,
        activeMedia,
        assets.avatarImage,
        0,
        0,
        W,
        H,
        config.backdropFocalX,
        config.backdropFocalY,
        Math.min(0.88, config.scrimStrength + 0.16),
        accent.primary
      );
      drawAmbientEffect(ctx, W, H, config.effect, config.effectDensity, timeSec, accent.primary);
    }

    const pad = Math.round(Math.min(W, H) * 0.07);
    drawProfileCardBody(
      ctx,
      pad,
      pad,
      W - pad * 2,
      H - pad * 2,
      config,
      assets,
      displayName,
      games,
      accent,
      timeSec,
      Math.max(0.9, config.cardOpacity)
    );

    if (config.showWatermark) {
      drawMicroWatermark(ctx, W - pad - 20, H - pad - 12, 'right', 15);
    }
  }
}
