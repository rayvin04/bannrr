import { ACCENT_PALETTES, ASPECT_DIMENSIONS, type SteamCardConfig } from './types';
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

const DISPLAY_FONT = '"Plus Jakarta Sans", system-ui, sans-serif';
const UI_FONT = '"Plus Jakarta Sans", system-ui, sans-serif';
const MONO_FONT = '"JetBrains Mono", ui-monospace, monospace';

/**
 * Resolves the Steam card's own backdrop:
 * 1. User-uploaded screenshot (if selected)
 * 2. Steam profile's own equipped Points Shop Profile Background
 * 3. Fallback: player's #1 most-played Steam game artwork (or dark matte obsidian if none)
 */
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
  uploadedBackdropUrl: string | null
): Promise<SteamRenderAssets> {
  const backdropSrc = resolveCardBackdropUrl(config, uploadedBackdropUrl);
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
      ? loadQrCanvas(config.profile.profileUrl, 240)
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
  accent: (typeof ACCENT_PALETTES)['steel'],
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

  ctx.font = `800 ${Math.round(24 * scale)}px ${MONO_FONT}`;
  ctx.fillStyle = '#F5F7FA';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(level), cx, cy + 1);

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
  // Crisp high-contrast white backing so mobile cameras scan instantly
  fillRoundedRect(ctx, x, y, boxSize, boxSize, 14, '#F5F7FA');
  const pad = Math.round(boxSize * 0.08);
  const inner = boxSize - pad * 2;

  // Invert light-on-transparent QR to dark-on-white cleanly using an offscreen mask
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
  x: number,
  y: number,
  w: number,
  h: number,
  focalX: number,
  focalY: number,
  scrimStrength: number
) {
  ctx.save();
  ctx.fillStyle = '#0B0E13';
  ctx.fillRect(x, y, w, h);

  if (media) {
    drawCoverMedia(ctx, media, x, y, w, h, focalX, focalY);
  }

  // Balanced dark scrim so the centered profile card always stands out cleanly
  ctx.fillStyle = `rgba(9, 11, 16, ${Math.min(0.86, Math.max(0.28, scrimStrength))})`;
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

/**
 * Draws the core Profile-First Identity Card (inspired by clear card hierarchy:
 * 1. Big Avatar + Huge Display Name + Level Badge
 * 2. Prominent Stats Row
 * 3. Featured Top Game Banner + Secondary Games
 * 4. Bold Friend Code + High-Contrast QR)
 */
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
  accent: (typeof ACCENT_PALETTES)['steel'],
  surfaceAlpha = 0.86
) {
  const compact = cardW < 760 || cardH < 600;
  const pad = Math.round(Math.min(cardW, cardH) * 0.062);

  // Elevated translucent dark obsidian card
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
  ctx.shadowBlur = 54;
  ctx.shadowOffsetY = 20;
  fillRoundedRect(ctx, cardX, cardY, cardW, cardH, 28, `rgba(14, 18, 25, ${surfaceAlpha})`);
  ctx.restore();
  strokeRoundedRect(ctx, cardX, cardY, cardW, cardH, 28, 'rgba(255, 255, 255, 0.14)', 1.5);

  const ix = cardX + pad;
  const iw = cardW - pad * 2;
  let y = cardY + pad;

  // 1. HERO IDENTITY ROW (Avatar + Big Name + Tagline + Level Badge)
  const avatarSize = Math.round(Math.min(156, Math.max(108, cardH * 0.21)));
  drawAvatarBlock(ctx, ix, y, avatarSize, assets.avatarImage, assets.avatarFrameImage, accent.primary);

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
    ctx.font = `500 ${Math.round(nameFontSize * 0.40)}px ${UI_FONT}`;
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

  y += avatarSize + Math.round(pad * 0.8);

  // Subtle horizontal divider
  ctx.fillStyle = 'rgba(255, 255, 255, 0.09)';
  ctx.fillRect(ix, y, iw, 1.5);
  y += Math.round(pad * 0.65);

  // 2. STATS ROW (Prominent numbers above crisp labels)
  if (config.showStats) {
    const stats = [
      {
        value: config.profile.totalGames !== null ? String(config.profile.totalGames) : 'Private',
        label: 'Games',
      },
      {
        value:
          config.profile.totalHours !== null
            ? `${config.profile.totalHours.toLocaleString()}h`
            : '—',
        label: 'Playtime',
      },
      {
        value: config.profile.steamLevel !== null ? String(config.profile.steamLevel) : '—',
        label: 'Level',
      },
      {
        value: formatYearFromUnix(config.profile.timeCreated),
        label: 'Joined',
      },
    ];

    const colW = iw / stats.length;
    const valSize = compact ? 30 : 38;
    const lblSize = compact ? 16 : 18;

    stats.forEach((st, idx) => {
      const sx = ix + idx * colW;
      ctx.save();
      ctx.font = `800 ${valSize}px ${MONO_FONT}`;
      ctx.fillStyle = '#F5F7FA';
      ctx.textBaseline = 'top';
      ctx.fillText(st.value, sx, y);

      ctx.font = `600 ${lblSize}px ${UI_FONT}`;
      ctx.fillStyle = '#8F9BAC';
      ctx.fillText(st.label, sx, y + valSize + 6);
      ctx.restore();
    });

    y += valSize + lblSize + Math.round(pad * 0.9);
  }

  // Reserve bottom footer height for Friend Code + QR
  const hasFooter = (config.showFriendCode && Boolean(config.profile.friendCode)) || (config.showQrCode && Boolean(assets.qrCanvas));
  const qrSize = config.showQrCode && assets.qrCanvas ? (compact ? 104 : 126) : 0;
  const footerH = hasFooter ? Math.max(qrSize, 88) : 0;
  const footerY = cardY + cardH - pad - footerH;

  // 3. FEATURED GAME + TOP GAMES SHOWCASE
  const availGamesH = footerY - y - (hasFooter ? Math.round(pad * 0.65) : 0);
  if (config.showTopGames && games.length > 0 && availGamesH >= 88) {
    const primaryGame = games[0];
    const secondaryGames = games.slice(1, 3);
    const hasSecondary = secondaryGames.length > 0 && availGamesH >= 190;
    const primaryH = hasSecondary ? Math.min(132, Math.round(availGamesH * 0.56)) : Math.min(144, availGamesH);

    // Primary Featured Game Banner (title + hours on left, blended Steam art on right)
    fillRoundedRect(ctx, ix, y, iw, primaryH, 18, 'rgba(24, 30, 40, 0.92)');
    if (primaryGame.image) {
      ctx.save();
      traceRoundedRect(ctx, ix, y, iw, primaryH, 18);
      ctx.clip();
      const artW = Math.round(iw * 0.48);
      drawCoverMedia(ctx, primaryGame.image, ix + iw - artW, y, artW, primaryH, 0.5, 0.5);
      const blend = ctx.createLinearGradient(ix + iw - artW - 20, y, ix + iw, y);
      blend.addColorStop(0, 'rgba(24, 30, 40, 1)');
      blend.addColorStop(0.45, 'rgba(24, 30, 40, 0.65)');
      blend.addColorStop(1, 'rgba(24, 30, 40, 0.15)');
      ctx.fillStyle = blend;
      ctx.fillRect(ix + iw - artW - 20, y, artW + 20, primaryH);
      ctx.restore();
    }
    strokeRoundedRect(ctx, ix, y, iw, primaryH, 18, 'rgba(255, 255, 255, 0.10)', 1.25);

    ctx.save();
    ctx.font = `700 ${compact ? 14 : 15}px ${MONO_FONT}`;
    ctx.fillStyle = accent.primary;
    ctx.textBaseline = 'top';
    ctx.fillText('MOST PLAYED', ix + 22, y + 18);

    ctx.font = `800 ${compact ? 24 : 30}px ${DISPLAY_FONT}`;
    ctx.fillStyle = '#F7F9FC';
    ctx.fillText(truncateCanvasText(ctx, primaryGame.name, iw * 0.62), ix + 22, y + 42);

    ctx.font = `600 ${compact ? 17 : 20}px ${MONO_FONT}`;
    ctx.fillStyle = '#B8C2D1';
    ctx.textBaseline = 'bottom';
    ctx.fillText(`${primaryGame.hoursLabel} played`, ix + 22, y + primaryH - 18);
    ctx.restore();

    // Secondary Top Games Row (#2 and #3)
    if (hasSecondary) {
      const secY = y + primaryH + 14;
      const secH = Math.min(82, footerY - secY - Math.round(pad * 0.55));
      if (secH >= 58) {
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
  videoElement?: HTMLVideoElement | null
) {
  const { width: W, height: H } = ASPECT_DIMENSIONS[config.aspectRatio];
  const accent = ACCENT_PALETTES[config.accentTone];
  const displayName =
    config.displayNameOverride.trim() || config.profile.personaName || 'Steam Player';
  const games = getDisplayGames(config, assets);

  const activeMedia: HTMLImageElement | HTMLVideoElement | null =
    config.backdropType === 'clip' && videoElement && videoElement.videoWidth > 0
      ? videoElement
      : assets.backdropImage;

  ctx.clearRect(0, 0, W, H);

  if (config.layout === 'cinema') {
    // Profile-First Centered Card floating over the Steam profile's own backdrop (or uploaded shot/clip)
    drawAmbientCanvasBackdrop(
      ctx,
      activeMedia,
      0,
      0,
      W,
      H,
      config.backdropFocalX,
      config.backdropFocalY,
      config.scrimStrength
    );

    const isPortrait = H > W;
    const cardW = Math.round(isPortrait ? W * 0.88 : W * 0.66);
    const cardH = Math.round(isPortrait ? H * 0.62 : H * 0.82);
    const cardX = Math.round((W - cardW) / 2);
    const cardY = Math.round((H - cardH) / 2);

    drawProfileCardBody(ctx, cardX, cardY, cardW, cardH, config, assets, displayName, games, accent, 0.86);

    if (config.showWatermark) {
      drawMicroWatermark(ctx, W - 28, H - 20, 'right', 16);
    }
  } else if (config.layout === 'dossier') {
    // Clean split: Profile Card takes primary visual weight, Steam backdrop / clip frames beside it
    ctx.fillStyle = '#090C10';
    ctx.fillRect(0, 0, W, H);
    const pad = Math.round(Math.min(W, H) * 0.042);
    const isVertical = H > W;

    if (isVertical) {
      const cardH = Math.round((H - pad * 2) * 0.64);
      drawProfileCardBody(ctx, pad, pad, W - pad * 2, cardH, config, assets, displayName, games, accent, 0.96);

      const mediaY = pad + cardH + 22;
      const mediaH = H - pad - mediaY;
      ctx.save();
      traceRoundedRect(ctx, pad, mediaY, W - pad * 2, mediaH, 22);
      ctx.clip();
      drawAmbientCanvasBackdrop(ctx, activeMedia, pad, mediaY, W - pad * 2, mediaH, config.backdropFocalX, config.backdropFocalY, config.scrimStrength * 0.5);
      ctx.restore();
      strokeRoundedRect(ctx, pad, mediaY, W - pad * 2, mediaH, 22, 'rgba(255,255,255,0.12)', 1.5);
    } else {
      const cardW = Math.round((W - pad * 2) * 0.58);
      drawProfileCardBody(ctx, pad, pad, cardW, H - pad * 2, config, assets, displayName, games, accent, 0.96);

      const mediaX = pad + cardW + 24;
      const mediaW = W - pad - mediaX;
      ctx.save();
      traceRoundedRect(ctx, mediaX, pad, mediaW, H - pad * 2, 22);
      ctx.clip();
      drawAmbientCanvasBackdrop(ctx, activeMedia, mediaX, pad, mediaW, H - pad * 2, config.backdropFocalX, config.backdropFocalY, config.scrimStrength * 0.5);
      ctx.restore();
      strokeRoundedRect(ctx, mediaX, pad, mediaW, H - pad * 2, 22, 'rgba(255,255,255,0.12)', 1.5);
    }

    if (config.showWatermark) {
      drawMicroWatermark(ctx, W - pad, H - 16, 'right', 15);
    }
  } else if (config.layout === 'poster') {
    // 9:16 Reels / Highlight Poster: Profile card dominates cleanly over clip/backdrop
    drawAmbientCanvasBackdrop(
      ctx,
      activeMedia,
      0,
      0,
      W,
      H,
      config.backdropFocalX,
      config.backdropFocalY,
      config.scrimStrength * 0.72
    );

    const pad = Math.round(Math.min(W, H) * 0.055);
    const cardW = W - pad * 2;
    const cardH = Math.round(H * 0.56);
    const cardY = H - pad - cardH;

    drawProfileCardBody(ctx, pad, cardY, cardW, cardH, config, assets, displayName, games, accent, 0.90);

    if (config.showWatermark) {
      drawMicroWatermark(ctx, W - pad, H - 16, 'right', 16);
    }
  } else {
    // Collector Card: Tight floating profile card (supports transparent outer PNG!)
    if (!config.transparentOuter) {
      drawAmbientCanvasBackdrop(
        ctx,
        activeMedia,
        0,
        0,
        W,
        H,
        config.backdropFocalX,
        config.backdropFocalY,
        Math.min(0.88, config.scrimStrength + 0.16)
      );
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
      0.95
    );

    if (config.showWatermark) {
      drawMicroWatermark(ctx, W - pad - 20, H - pad - 12, 'right', 15);
    }
  }
}
