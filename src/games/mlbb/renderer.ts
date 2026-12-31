import {
  ACCENT_PALETTES,
  ASPECT_DIMENSIONS,
  MLBB_LF_META,
  MLBB_RANK_META,
  MLBB_ROLE_META,
  type MlbbCardConfig,
} from './types';
import {
  createBlurredBackdropCanvas,
  drawCoverMedia,
  fillRoundedRect,
  loadCanvasImage,
  loadQrCanvas,
  strokeRoundedRect,
  traceRoundedRect,
  truncateCanvasText,
} from '@/core/canvas/primitives';
import { drawAmbientEffect, drawFoilSweepBorder } from '@/core/canvas/effects';
import { drawCanvasRankCrest, drawCanvasRoleIcon } from './canvasEmblems';

export interface MlbbRenderAssets {
  backdrop: HTMLImageElement | null;
  blurredBackdrop: HTMLCanvasElement | null;
  avatar: HTMLImageElement | null;
  heroCutout: HTMLImageElement | null;
  mlbbMark: HTMLImageElement | null;
  qrCanvas: HTMLCanvasElement | null;
}

const FONT_SANS = '"Plus Jakarta Sans", "Inter", system-ui, -apple-system, sans-serif';

function resolveAccent(config: MlbbCardConfig) {
  if (config.accentTone === 'auto' && /^#[0-9a-fA-F]{6}$/.test(config.customAccentHex)) {
    const hex = config.customAccentHex;
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return {
      label: 'Auto',
      accent: hex,
      accentSoft: `rgba(${r}, ${g}, ${b}, 0.22)`,
      border: `rgba(${r}, ${g}, ${b}, 0.45)`,
    };
  }
  const palette =
    config.accentTone === 'auto'
      ? ACCENT_PALETTES.brass
      : ACCENT_PALETTES[config.accentTone] ?? ACCENT_PALETTES.brass;
  return {
    label: palette.label,
    accent: palette.primary,
    accentSoft: palette.soft,
    border: palette.border,
  };
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return [229, 191, 111];
  return [
    parseInt(clean.slice(0, 2), 16) || 229,
    parseInt(clean.slice(2, 4), 16) || 191,
    parseInt(clean.slice(4, 6), 16) || 111,
  ];
}

export async function preloadMlbbRenderAssets(
  config: MlbbCardConfig,
  urls: {
    avatarUrl: string | null;
    uploadedBackdropUrl: string | null;
    heroCutoutUrl: string | null;
  }
): Promise<MlbbRenderAssets> {
  const uidText = config.zoneId
    ? `MLBB | ${config.ign} | ID: ${config.uid} (${config.zoneId}) | ${config.serverRegion}`
    : `MLBB | ${config.ign} | ID: ${config.uid} | ${config.serverRegion}`;

  const [backdrop, avatar, heroCutout, mlbbMark, qrCanvas] = await Promise.all([
    config.backdropType === 'upload' && urls.uploadedBackdropUrl
      ? loadCanvasImage(urls.uploadedBackdropUrl)
      : Promise.resolve(null),
    urls.avatarUrl ? loadCanvasImage(urls.avatarUrl) : Promise.resolve(null),
    urls.heroCutoutUrl ? loadCanvasImage(urls.heroCutoutUrl) : Promise.resolve(null),
    loadCanvasImage('/icons/mlbb-mark.png'),
    config.showQr ? loadQrCanvas(uidText, 240) : Promise.resolve(null),
  ]);

  return {
    backdrop,
    blurredBackdrop: createBlurredBackdropCanvas(backdrop ?? heroCutout),
    avatar,
    heroCutout,
    mlbbMark,
    qrCanvas,
  };
}

function drawArenaBackdrop(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  config: MlbbCardConfig,
  accentHex: string
) {
  const rankMeta = MLBB_RANK_META[config.rank];
  const [ar, ag, ab] = hexToRgb(accentHex);
  const [rr, rg, rb] = hexToRgb(rankMeta.secondary);

  const base = ctx.createLinearGradient(0, 0, W, H);
  base.addColorStop(0, '#090C12');
  base.addColorStop(0.55, '#0E131D');
  base.addColorStop(1, '#080A0E');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, W, H);

  // Subtle rank-tinted radial glow
  const glow1 = ctx.createRadialGradient(W * 0.78, H * 0.25, 20, W * 0.78, H * 0.25, W * 0.65);
  glow1.addColorStop(0, `rgba(${ar}, ${ag}, ${ab}, 0.20)`);
  glow1.addColorStop(0.5, `rgba(${rr}, ${rg}, ${rb}, 0.09)`);
  glow1.addColorStop(1, 'rgba(9, 12, 18, 0)');
  ctx.fillStyle = glow1;
  ctx.fillRect(0, 0, W, H);

  const glow2 = ctx.createRadialGradient(W * 0.16, H * 0.84, 10, W * 0.16, H * 0.84, W * 0.52);
  glow2.addColorStop(0, `rgba(${rr}, ${rg}, ${rb}, 0.18)`);
  glow2.addColorStop(1, 'rgba(9, 12, 18, 0)');
  ctx.fillStyle = glow2;
  ctx.fillRect(0, 0, W, H);

  // Crisp architectural diagonal accent lines
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.035)';
  ctx.lineWidth = 1.5;
  const step = Math.round(Math.max(W, H) * 0.075);
  for (let offset = -H; offset < W + H; offset += step) {
    ctx.beginPath();
    ctx.moveTo(offset, 0);
    ctx.lineTo(offset - H * 0.42, H);
    ctx.stroke();
  }
  ctx.restore();
}

function drawBackdropLayer(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  config: MlbbCardConfig,
  assets: MlbbRenderAssets,
  videoElement: HTMLVideoElement | null | undefined,
  accentHex: string
) {
  const hasVideo =
    config.backdropType === 'clip' &&
    videoElement &&
    videoElement.readyState >= 2 &&
    videoElement.videoWidth > 0;

  if (hasVideo && videoElement) {
    drawCoverMedia(ctx, videoElement, 0, 0, W, H, config.backdropFocalX, config.backdropFocalY);
  } else if (config.backdropType === 'upload' && assets.backdrop) {
    drawCoverMedia(ctx, assets.backdrop, 0, 0, W, H, config.backdropFocalX, config.backdropFocalY);
  } else {
    drawArenaBackdrop(ctx, W, H, config, accentHex);
    if (assets.blurredBackdrop) {
      ctx.save();
      ctx.globalAlpha = 0.22;
      drawCoverMedia(ctx, assets.blurredBackdrop, 0, 0, W, H, 0.5, 0.5);
      ctx.restore();
    }
  }

  // Contrast scrim tuned for uploaded media
  const hasCustomMedia = Boolean(hasVideo || (config.backdropType === 'upload' && assets.backdrop));
  if (hasCustomMedia) {
    const scrim = ctx.createLinearGradient(0, 0, 0, H);
    scrim.addColorStop(0, `rgba(7, 9, 13, ${(config.scrimStrength * 0.55).toFixed(3)})`);
    scrim.addColorStop(0.5, `rgba(7, 9, 13, ${(config.scrimStrength * 0.35).toFixed(3)})`);
    scrim.addColorStop(1, `rgba(7, 9, 13, ${Math.min(0.92, config.scrimStrength * 1.05).toFixed(3)})`);
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, W, H);
  }
}

function drawHeroCutoutLayer(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  config: MlbbCardConfig,
  hero: HTMLImageElement | null,
  boxX: number,
  boxY: number,
  boxW: number,
  boxH: number
) {
  if (!hero || !hero.naturalWidth || !hero.naturalHeight) return;

  const naturalRatio = hero.naturalWidth / hero.naturalHeight;
  let drawH = boxH * config.heroCutout.scale;
  let drawW = drawH * naturalRatio;
  if (drawW > boxW * 1.35 * config.heroCutout.scale) {
    drawW = boxW * 1.35 * config.heroCutout.scale;
    drawH = drawW / naturalRatio;
  }

  const cx = boxX + boxW / 2 + config.heroCutout.offsetX * W;
  const cy = boxY + boxH - drawH / 2 + config.heroCutout.offsetY * H;

  ctx.save();
  ctx.translate(cx, cy);
  if (config.heroCutout.flipX) ctx.scale(-1, 1);

  if (config.heroCutout.dropShadow) {
    ctx.shadowColor = 'rgba(0, 0, 0, 0.58)';
    ctx.shadowBlur = 42;
    ctx.shadowOffsetY = 18;
  }

  ctx.drawImage(hero, -drawW / 2, -drawH / 2, drawW, drawH);
  ctx.restore();
}

function drawCardSurface(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
  config: MlbbCardConfig,
  accentHex: string,
  timeSec: number
) {
  const op = Math.min(1, Math.max(0.68, config.cardOpacity));
  ctx.save();

  if (config.cardFinish === 'minimal') {
    fillRoundedRect(ctx, x, y, w, h, radius, `rgba(11, 14, 20, ${(op * 0.72).toFixed(3)})`);
    strokeRoundedRect(ctx, x, y, w, h, radius, 'rgba(255, 255, 255, 0.14)', 1.5);
    ctx.restore();
    return;
  }

  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = 48;
  ctx.shadowOffsetY = 18;

  if (config.cardFinish === 'matte') {
    fillRoundedRect(ctx, x, y, w, h, radius, `rgba(15, 18, 25, ${Math.min(0.98, op + 0.04).toFixed(3)})`);
    ctx.shadowColor = 'transparent';
    strokeRoundedRect(ctx, x, y, w, h, radius, 'rgba(255, 255, 255, 0.12)', 1.75);
  } else {
    const grad = ctx.createLinearGradient(x, y, x, y + h);
    grad.addColorStop(0, `rgba(18, 23, 33, ${Math.min(0.97, op + 0.03).toFixed(3)})`);
    grad.addColorStop(1, `rgba(10, 13, 20, ${Math.min(0.98, op + 0.06).toFixed(3)})`);
    fillRoundedRect(ctx, x, y, w, h, radius, grad);
    ctx.shadowColor = 'transparent';

    if (config.cardFinish === 'foil') {
      drawFoilSweepBorder(ctx, x, y, w, h, radius, timeSec, accentHex);
    } else {
      strokeRoundedRect(ctx, x, y, w, h, radius, 'rgba(255, 255, 255, 0.16)', 1.75);
    }
  }

  ctx.restore();
}

function drawPill(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
  fontSize: number,
  bg: string,
  border: string,
  textColor: string,
  padX = 16,
  height = 38
): number {
  ctx.font = `800 ${fontSize}px ${FONT_SANS}`;
  const tw = ctx.measureText(text).width;
  const w = Math.ceil(tw + padX * 2);
  fillRoundedRect(ctx, x, y, w, height, height / 2, bg);
  if (border) strokeRoundedRect(ctx, x, y, w, height, height / 2, border, 1.4);
  ctx.fillStyle = textColor;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + padX, y + height / 2 + 0.5);
  return w;
}

function drawQrTile(
  ctx: CanvasRenderingContext2D,
  qrCanvas: HTMLCanvasElement | null,
  x: number,
  y: number,
  size: number
) {
  if (!qrCanvas) return;
  fillRoundedRect(ctx, x, y, size, size, 16, '#FFFFFF');
  const pad = Math.round(size * 0.08);
  ctx.drawImage(qrCanvas, x + pad, y + pad, size - pad * 2, size - pad * 2);
}

function drawWatermark(ctx: CanvasRenderingContext2D, W: number, H: number, show: boolean) {
  if (!show) return;
  ctx.save();
  ctx.font = `800 ${Math.round(Math.min(W, H) * 0.022)}px ${FONT_SANS}`;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';
  ctx.fillText('bannrr', W - Math.round(W * 0.024), H - Math.round(H * 0.022));
  ctx.restore();
}

function renderPassportLayout(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  config: MlbbCardConfig,
  assets: MlbbRenderAssets,
  accent: ReturnType<typeof resolveAccent>,
  timeSec: number
) {
  const isPortrait = H > W;
  const isSquare = W === H;
  const hasCutout = Boolean(assets.heroCutout);
  const rankMeta = MLBB_RANK_META[config.rank];
  const lfBadge = MLBB_LF_META[config.lfTag].badge;
  const hasHighlight = Boolean(config.highlightTitle.trim());

  const pad = isPortrait ? 44 : 48;
  const headerH = isPortrait ? 124 : 118;
  const rolesH = 54;
  const statsH = 92;
  const highlightH = hasHighlight ? 108 : 0;
  const footerH = config.showQr ? 114 : 76;
  const gap = 24;

  const contentH =
    headerH +
    gap +
    rolesH +
    gap +
    statsH +
    (hasHighlight ? gap + highlightH : 0) +
    gap +
    footerH;

  const cardW = isPortrait
    ? W - 96
    : isSquare
      ? W - 112
      : hasCutout
        ? Math.min(1020, Math.round(W * 0.56))
        : Math.min(1120, Math.round(W * 0.64));
  const cardH = Math.min(H - 96, contentH + pad * 2);

  let cardX = Math.round((W - cardW) / 2);
  let cardY = Math.round((H - cardH) / 2);

  if (!isPortrait && !isSquare) {
    if (config.cardPosition === 'left') cardX = 88;
    else if (config.cardPosition === 'right') cardX = W - cardW - 88;
    else cardX = Math.round((W - cardW) / 2);
  } else if (isPortrait && hasCutout) {
    // Push card slightly down so hero cutout shines at the top
    cardY = H - cardH - 86;
  }

  // Draw Hero Cutout behind/beside the card
  if (hasCutout) {
    if (isPortrait) {
      drawHeroCutoutLayer(ctx, W, H, config, assets.heroCutout, 40, 48, W - 80, Math.max(460, cardY + 120));
    } else if (config.cardPosition === 'right') {
      drawHeroCutoutLayer(ctx, W, H, config, assets.heroCutout, 48, 36, cardX + 20, H - 36);
    } else {
      const heroX = config.cardPosition === 'center' ? W * 0.58 : cardX + cardW - 36;
      drawHeroCutoutLayer(ctx, W, H, config, assets.heroCutout, heroX, 36, W - heroX - 24, H - 36);
    }
  }

  drawCardSurface(ctx, cardX, cardY, cardW, cardH, 30, config, accent.accent, timeSec);

  const innerX = cardX + pad;
  const innerW = cardW - pad * 2;
  let y = cardY + pad;

  // --- HEADER: Avatar / Rank Crest + IGN + Tagline + Top-Right Rank Pill ---
  const avSize = isPortrait ? 104 : 110;
  if (assets.avatar) {
    ctx.save();
    traceRoundedRect(ctx, innerX, y, avSize, avSize, 24);
    ctx.clip();
    drawCoverMedia(ctx, assets.avatar, innerX, y, avSize, avSize, 0.5, 0.5);
    ctx.restore();
    strokeRoundedRect(ctx, innerX, y, avSize, avSize, 24, accent.border, 2.2);
  } else {
    fillRoundedRect(ctx, innerX, y, avSize, avSize, 24, 'rgba(255, 255, 255, 0.05)');
    strokeRoundedRect(ctx, innerX, y, avSize, avSize, 24, accent.border, 2);
    drawCanvasRankCrest(ctx, config.rank, innerX + avSize / 2, y + avSize / 2, avSize * 0.68);
  }

  // Right-aligned Rank & Stars badge
  const rankText = `${rankMeta.short} ★ ${config.stars}`;
  ctx.font = `800 22px ${FONT_SANS}`;
  const rankPillW = Math.ceil(ctx.measureText(rankText).width) + 64;
  const rankPillX = innerX + innerW - rankPillW;
  const rankPillH = 48;
  fillRoundedRect(ctx, rankPillX, y + 6, rankPillW, rankPillH, 16, 'rgba(255, 255, 255, 0.06)');
  strokeRoundedRect(ctx, rankPillX, y + 6, rankPillW, rankPillH, 16, rankMeta.primary, 1.8);
  drawCanvasRankCrest(ctx, config.rank, rankPillX + 26, y + 6 + rankPillH / 2, 28);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 22px ${FONT_SANS}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(rankText, rankPillX + 48, y + 6 + rankPillH / 2 + 1);

  // Player Name + Squad Tag + Bio
  const textX = innerX + avSize + 24;
  const nameMaxW = Math.max(180, rankPillX - textX - 20);
  const fullName = config.squadTag.trim()
    ? `[${config.squadTag.trim()}] ${config.ign || 'Player'}`
    : config.ign || 'Player';
  ctx.font = `800 ${isPortrait ? 42 : 46}px ${FONT_SANS}`;
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(truncateCanvasText(ctx, fullName, nameMaxW), textX, y + 4);

  if (config.tagline.trim()) {
    ctx.font = `600 21px ${FONT_SANS}`;
    ctx.fillStyle = '#A8B2C2';
    ctx.fillText(truncateCanvasText(ctx, config.tagline.trim(), nameMaxW + 60), textX, y + 62);
  }

  // LF Tag pill tucked neatly under Rank badge if set
  if (lfBadge) {
    ctx.font = `800 17px ${FONT_SANS}`;
    const lfW = Math.ceil(ctx.measureText(lfBadge).width) + 28;
    drawPill(
      ctx,
      innerX + innerW - lfW,
      y + 64,
      lfBadge,
      17,
      accent.accentSoft,
      accent.border,
      accent.accent,
      14,
      34
    );
  }

  y += headerH + gap;

  // --- ROLE + MAIN HEROES ROW ---
  let chipX = innerX;
  const drawRoleChip = (roleId: MlbbCardConfig['primaryRole'], primary: boolean) => {
    const meta = MLBB_ROLE_META[roleId];
    ctx.font = `800 19px ${FONT_SANS}`;
    const w = Math.ceil(ctx.measureText(meta.short).width) + 54;
    fillRoundedRect(
      ctx,
      chipX,
      y,
      w,
      rolesH,
      16,
      primary ? 'rgba(255, 255, 255, 0.10)' : 'rgba(255, 255, 255, 0.05)'
    );
    strokeRoundedRect(
      ctx,
      chipX,
      y,
      w,
      rolesH,
      16,
      primary ? meta.color : 'rgba(255, 255, 255, 0.12)',
      1.5
    );
    drawCanvasRoleIcon(ctx, roleId, chipX + 24, y + rolesH / 2, 24);
    ctx.fillStyle = '#F5F7FA';
    ctx.font = `800 19px ${FONT_SANS}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(meta.short, chipX + 42, y + rolesH / 2 + 1);
    chipX += w + 12;
  };

  drawRoleChip(config.primaryRole, true);
  if (config.secondaryRole !== config.primaryRole) {
    drawRoleChip(config.secondaryRole, false);
  }

  // Main hero chips fitting remaining width
  const heroes = config.mainHeroes.map((h) => h.trim()).filter(Boolean);
  for (const heroName of heroes) {
    ctx.font = `700 18px ${FONT_SANS}`;
    const pillW = Math.ceil(ctx.measureText(heroName).width) + 30;
    if (chipX + pillW > innerX + innerW) break;
    fillRoundedRect(ctx, chipX, y + 4, pillW, rolesH - 8, 14, 'rgba(255, 255, 255, 0.055)');
    strokeRoundedRect(ctx, chipX, y + 4, pillW, rolesH - 8, 14, 'rgba(255, 255, 255, 0.10)', 1.2);
    ctx.fillStyle = '#DDE3EC';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(heroName, chipX + 15, y + rolesH / 2 + 0.5);
    chipX += pillW + 10;
  }

  y += rolesH + gap;

  // Subtle divider
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.fillRect(innerX, y - 12, innerW, 1.5);

  // --- 4 BOLD STATS ---
  const statItems = [
    { value: config.stats.winRate || '—', label: 'Win Rate' },
    { value: config.stats.matches || '—', label: 'Matches' },
    { value: config.stats.peakStars || '—', label: 'Peak' },
    { value: config.stats.mvpRate || '—', label: 'MVP' },
  ];
  const colW = innerW / 4;
  statItems.forEach((item, idx) => {
    const sx = innerX + idx * colW;
    ctx.font = `800 ${isPortrait ? 34 : 38}px ${FONT_SANS}`;
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(truncateCanvasText(ctx, item.value, colW - 14), sx, y + 4);

    ctx.font = `700 18px ${FONT_SANS}`;
    ctx.fillStyle = '#8F9AA9';
    ctx.fillText(item.label, sx, y + (isPortrait ? 50 : 54));
  });

  y += statsH + gap;

  // --- 2-ROW HIGHLIGHT BOX (NO EYEBROW, NO 3-ROW STACK) ---
  if (hasHighlight) {
    fillRoundedRect(ctx, innerX, y, innerW, highlightH, 20, 'rgba(255, 255, 255, 0.055)');
    strokeRoundedRect(ctx, innerX, y, innerW, highlightH, 20, 'rgba(255, 255, 255, 0.11)', 1.4);

    let badgeReserved = 0;
    const badgeText = config.highlightBadge.trim();
    if (badgeText) {
      ctx.font = `800 18px ${FONT_SANS}`;
      const bw = Math.ceil(ctx.measureText(badgeText).width) + 32;
      drawPill(
        ctx,
        innerX + innerW - bw - 22,
        y + Math.round((highlightH - 40) / 2),
        badgeText,
        18,
        accent.accentSoft,
        accent.border,
        accent.accent,
        16,
        40
      );
      badgeReserved = bw + 38;
    }

    const textMax = innerW - 48 - badgeReserved;
    const hasSub = Boolean(config.highlightSubtitle.trim());
    ctx.font = `800 28px ${FONT_SANS}`;
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      truncateCanvasText(ctx, config.highlightTitle.trim(), textMax),
      innerX + 24,
      hasSub ? y + 36 : y + highlightH / 2
    );

    if (hasSub) {
      ctx.font = `700 20px ${FONT_SANS}`;
      ctx.fillStyle = '#9EA8B8';
      ctx.fillText(
        truncateCanvasText(ctx, config.highlightSubtitle.trim(), textMax),
        innerX + 24,
        y + 74
      );
    }

    y += highlightH + gap;
  }

  // --- FOOTER: MLBB MARK + UID (ZONE) + SERVER + QR ---
  const qrSize = 104;
  if (config.showQr && assets.qrCanvas) {
    drawQrTile(ctx, assets.qrCanvas, innerX + innerW - qrSize, y + 4, qrSize);
  }

  const labelY = y + (config.showQr ? 16 : 6);
  if (assets.mlbbMark) {
    ctx.drawImage(assets.mlbbMark, innerX, labelY, 24, 24);
  }
  ctx.font = `700 18px ${FONT_SANS}`;
  ctx.fillStyle = '#8F9AA9';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('MLBB ID', innerX + (assets.mlbbMark ? 32 : 0), labelY + 12);

  if (config.serverRegion.trim()) {
    const srvX = innerX + (assets.mlbbMark ? 118 : 88);
    drawPill(
      ctx,
      srvX,
      labelY - 2,
      config.serverRegion.trim().toUpperCase(),
      14,
      'rgba(255, 255, 255, 0.08)',
      'rgba(255, 255, 255, 0.14)',
      '#DDE3EC',
      10,
      26
    );
  }

  const uidDisplay = config.zoneId.trim()
    ? `${config.uid.trim() || '000000000'} (${config.zoneId.trim()})`
    : config.uid.trim() || '000000000';

  ctx.font = `800 ${isPortrait ? 36 : 42}px ${FONT_SANS}`;
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(
    truncateCanvasText(ctx, uidDisplay, innerW - (config.showQr ? qrSize + 28 : 0)),
    innerX,
    labelY + 34
  );
}

function renderHighlightLayout(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  config: MlbbCardConfig,
  assets: MlbbRenderAssets,
  accent: ReturnType<typeof resolveAccent>,
  timeSec: number
) {
  const isPortrait = H > W;
  const rankMeta = MLBB_RANK_META[config.rank];
  const margin = isPortrait ? 52 : 68;

  // Optional Hero Cutout framing opposite side
  if (assets.heroCutout) {
    if (isPortrait) {
      drawHeroCutoutLayer(ctx, W, H, config, assets.heroCutout, 60, 120, W - 120, H * 0.58);
    } else {
      drawHeroCutoutLayer(ctx, W, H, config, assets.heroCutout, W * 0.56, 40, W * 0.42, H - 40);
    }
  }

  // Top-left Achievement Badge (SAVAGE / MANIAC / MVP) + MLBB mark
  const badgeText = config.highlightBadge.trim() || MLBB_LF_META[config.lfTag].badge;
  if (badgeText) {
    ctx.font = `800 ${isPortrait ? 26 : 28}px ${FONT_SANS}`;
    const bw = Math.ceil(ctx.measureText(badgeText).width) + (assets.mlbbMark ? 82 : 48);
    const bh = isPortrait ? 58 : 62;
    fillRoundedRect(ctx, margin, margin, bw, bh, 18, 'rgba(11, 14, 20, 0.84)');
    strokeRoundedRect(ctx, margin, margin, bw, bh, 18, accent.accent, 2);
    if (assets.mlbbMark) {
      ctx.drawImage(assets.mlbbMark, margin + 18, margin + Math.round((bh - 28) / 2), 28, 28);
    }
    ctx.fillStyle = accent.accent;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(badgeText, margin + (assets.mlbbMark ? 56 : 24), margin + bh / 2 + 1);
  }

  // Lower-third crisp highlight overlay card (tight 2-row info)
  const cardW = isPortrait ? W - margin * 2 : Math.min(980, W - margin * 2);
  const cardH = isPortrait ? 270 : 210;
  const cardX = margin;
  const cardY = H - cardH - margin;

  drawCardSurface(ctx, cardX, cardY, cardW, cardH, 28, config, accent.accent, timeSec);

  const pad = 34;
  const innerX = cardX + pad;
  const innerW = cardW - pad * 2;

  if (isPortrait) {
    // Portrait: Top row Highlight Title + Subtitle, Bottom row Player + Role + UID
    ctx.font = `800 40px ${FONT_SANS}`;
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(
      truncateCanvasText(ctx, config.highlightTitle.trim() || config.ign, innerW),
      innerX,
      cardY + pad
    );

    if (config.highlightSubtitle.trim()) {
      ctx.font = `700 22px ${FONT_SANS}`;
      ctx.fillStyle = '#A8B2C2';
      ctx.fillText(
        truncateCanvasText(ctx, config.highlightSubtitle.trim(), innerW),
        innerX,
        cardY + pad + 52
      );
    }

    ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.fillRect(innerX, cardY + pad + 98, innerW, 1.5);

    const rowY = cardY + pad + 118;
    const av = 74;
    if (assets.avatar) {
      ctx.save();
      traceRoundedRect(ctx, innerX, rowY, av, av, 18);
      ctx.clip();
      drawCoverMedia(ctx, assets.avatar, innerX, rowY, av, av, 0.5, 0.5);
      ctx.restore();
    } else {
      fillRoundedRect(ctx, innerX, rowY, av, av, 18, 'rgba(255,255,255,0.06)');
      drawCanvasRankCrest(ctx, config.rank, innerX + av / 2, rowY + av / 2, 48);
    }

    const px = innerX + av + 20;
    const fullName = config.squadTag.trim() ? `[${config.squadTag.trim()}] ${config.ign}` : config.ign;
    ctx.font = `800 30px ${FONT_SANS}`;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(truncateCanvasText(ctx, fullName, innerW - av - 160), px, rowY + 4);

    const uidStr = config.zoneId.trim() ? `${config.uid} (${config.zoneId})` : config.uid;
    ctx.font = `700 20px ${FONT_SANS}`;
    ctx.fillStyle = '#9EA8B8';
    ctx.fillText(`${rankMeta.short} ★ ${config.stars} · ${uidStr}`, px, rowY + 44);

    drawCanvasRoleIcon(ctx, config.primaryRole, innerX + innerW - 28, rowY + av / 2, 42);
  } else {
    // Landscape: Clean horizontal lower-third broadcast bar
    const av = 128;
    const avY = cardY + Math.round((cardH - av) / 2);
    if (assets.avatar) {
      ctx.save();
      traceRoundedRect(ctx, innerX, avY, av, av, 24);
      ctx.clip();
      drawCoverMedia(ctx, assets.avatar, innerX, avY, av, av, 0.5, 0.5);
      ctx.restore();
      strokeRoundedRect(ctx, innerX, avY, av, av, 24, accent.border, 2);
    } else {
      fillRoundedRect(ctx, innerX, avY, av, av, 24, 'rgba(255,255,255,0.06)');
      strokeRoundedRect(ctx, innerX, avY, av, av, 24, accent.border, 1.8);
      drawCanvasRankCrest(ctx, config.rank, innerX + av / 2, avY + av / 2, 82);
    }

    const tx = innerX + av + 28;
    const rightSpace = 210;
    const maxW = innerW - av - rightSpace - 28;

    ctx.font = `800 42px ${FONT_SANS}`;
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(
      truncateCanvasText(ctx, config.highlightTitle.trim() || config.ign, maxW),
      tx,
      avY + 6
    );

    const subText =
      config.highlightSubtitle.trim() ||
      `${config.ign} · ${MLBB_ROLE_META[config.primaryRole].label}`;
    ctx.font = `700 22px ${FONT_SANS}`;
    ctx.fillStyle = '#A8B2C2';
    ctx.fillText(truncateCanvasText(ctx, subText, maxW), tx, avY + 58);

    const uidStr = config.zoneId.trim() ? `${config.uid} (${config.zoneId})` : config.uid;
    ctx.font = `800 22px ${FONT_SANS}`;
    ctx.fillStyle = accent.accent;
    ctx.fillText(
      truncateCanvasText(ctx, `${config.ign} · ${uidStr}`, maxW),
      tx,
      avY + 96
    );

    // Right column: Role + Rank crest
    const rx = cardX + cardW - pad;
    drawCanvasRoleIcon(ctx, config.primaryRole, rx - 24, avY + 38, 38);
    ctx.font = `800 24px ${FONT_SANS}`;
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${rankMeta.short} ★ ${config.stars}`, rx, avY + 98);
  }
}

function renderSquadLayout(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  config: MlbbCardConfig,
  assets: MlbbRenderAssets,
  accent: ReturnType<typeof resolveAccent>,
  timeSec: number
) {
  const isPortrait = H > W;
  const members = config.squadMembers.slice(0, config.squadSize);
  const lfBadge = MLBB_LF_META[config.lfTag].badge;

  const pad = isPortrait ? 44 : 52;
  const headerH = 92;
  const footerH = 68;
  const gap = 26;

  // Responsive roster layout: horizontal columns on 16:9, vertical stacked rows on portrait/square
  const useColumns = !isPortrait && W > H;
  const rosterH = useColumns ? 330 : members.length * 102 + (members.length - 1) * 16;

  const cardW = isPortrait ? W - 88 : Math.min(1680, W - 136);
  const cardH = Math.min(H - 96, pad * 2 + headerH + gap + rosterH + gap + footerH);
  const cardX = Math.round((W - cardW) / 2);
  const cardY = Math.round((H - cardH) / 2);

  drawCardSurface(ctx, cardX, cardY, cardW, cardH, 30, config, accent.accent, timeSec);

  const innerX = cardX + pad;
  const innerW = cardW - pad * 2;
  let y = cardY + pad;

  // --- SQUAD HEADER ---
  if (assets.mlbbMark) {
    ctx.drawImage(assets.mlbbMark, innerX, y + 6, 48, 48);
  }
  const titleX = innerX + (assets.mlbbMark ? 64 : 0);
  const squadTitle = config.squadName.trim() || 'MLBB Squad';

  ctx.font = `800 ${isPortrait ? 42 : 48}px ${FONT_SANS}`;
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(truncateCanvasText(ctx, squadTitle, innerW - 260), titleX, y + 2);

  const subInfo = `${config.squadSize}-Player Roster · ${config.serverRegion.trim() || 'PH'}`;
  ctx.font = `700 21px ${FONT_SANS}`;
  ctx.fillStyle = '#9EA8B8';
  ctx.fillText(subInfo, titleX, y + 58);

  if (lfBadge) {
    ctx.font = `800 20px ${FONT_SANS}`;
    const bw = Math.ceil(ctx.measureText(lfBadge).width) + 36;
    drawPill(
      ctx,
      innerX + innerW - bw,
      y + 16,
      lfBadge,
      20,
      accent.accentSoft,
      accent.border,
      accent.accent,
      18,
      46
    );
  }

  y += headerH + gap;

  // --- ROSTER SLOTS ---
  if (useColumns) {
    const colGap = 20;
    const slotW = (innerW - colGap * (members.length - 1)) / members.length;

    members.forEach((m, i) => {
      const sx = innerX + i * (slotW + colGap);
      const roleMeta = MLBB_ROLE_META[m.role];
      fillRoundedRect(ctx, sx, y, slotW, rosterH, 22, 'rgba(255, 255, 255, 0.05)');
      strokeRoundedRect(ctx, sx, y, slotW, rosterH, 22, 'rgba(255, 255, 255, 0.11)', 1.5);

      // Top accent strip
      fillRoundedRect(ctx, sx + 22, y + 22, 54, 54, 16, 'rgba(255, 255, 255, 0.06)');
      strokeRoundedRect(ctx, sx + 22, y + 22, 54, 54, 16, roleMeta.color, 1.5);
      drawCanvasRoleIcon(ctx, m.role, sx + 49, y + 49, 28);

      ctx.font = `800 18px ${FONT_SANS}`;
      ctx.fillStyle = roleMeta.color;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(roleMeta.short, sx + 22, y + 96);

      ctx.font = `800 ${members.length <= 3 ? 36 : 30}px ${FONT_SANS}`;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(truncateCanvasText(ctx, m.ign.trim() || 'Open Slot', slotW - 44), sx + 22, y + 132);

      ctx.font = `700 22px ${FONT_SANS}`;
      ctx.fillStyle = '#B8C2D1';
      ctx.fillText(truncateCanvasText(ctx, m.hero.trim() || 'Any Hero', slotW - 44), sx + 22, y + 186);

      if (m.rank.trim()) {
        ctx.font = `700 19px ${FONT_SANS}`;
        ctx.fillStyle = '#8F9AA9';
        ctx.fillText(truncateCanvasText(ctx, m.rank.trim(), slotW - 44), sx + 22, y + rosterH - 46);
      }
    });
  } else {
    const rowH = 102;
    const rowGap = 16;
    members.forEach((m, i) => {
      const ry = y + i * (rowH + rowGap);
      const roleMeta = MLBB_ROLE_META[m.role];
      fillRoundedRect(ctx, innerX, ry, innerW, rowH, 20, 'rgba(255, 255, 255, 0.05)');
      strokeRoundedRect(ctx, innerX, ry, innerW, rowH, 20, 'rgba(255, 255, 255, 0.11)', 1.4);

      fillRoundedRect(ctx, innerX + 18, ry + 21, 60, 60, 16, 'rgba(255, 255, 255, 0.06)');
      strokeRoundedRect(ctx, innerX + 18, ry + 21, 60, 60, 16, roleMeta.color, 1.5);
      drawCanvasRoleIcon(ctx, m.role, innerX + 48, ry + 51, 30);

      const tx = innerX + 98;
      ctx.font = `800 30px ${FONT_SANS}`;
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(truncateCanvasText(ctx, m.ign.trim() || 'Open Slot', innerW - 300), tx, ry + 18);

      ctx.font = `700 20px ${FONT_SANS}`;
      ctx.fillStyle = '#9EA8B8';
      ctx.fillText(
        truncateCanvasText(ctx, `${roleMeta.label} · ${m.hero.trim() || 'Any Hero'}`, innerW - 300),
        tx,
        ry + 58
      );

      if (m.rank.trim()) {
        ctx.font = `800 20px ${FONT_SANS}`;
        ctx.fillStyle = accent.accent;
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillText(truncateCanvasText(ctx, m.rank.trim(), 190), innerX + innerW - 24, ry + rowH / 2);
      }
    });
  }

  y += rosterH + gap;

  // --- FOOTER: CONTACT UID + TAGLINE ---
  const uidDisplay = config.zoneId.trim()
    ? `${config.uid.trim() || '000000000'} (${config.zoneId.trim()})`
    : config.uid.trim() || '000000000';

  ctx.font = `800 28px ${FONT_SANS}`;
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`Leader ID · ${uidDisplay}`, innerX, y + footerH / 2);

  if (config.tagline.trim()) {
    ctx.font = `700 21px ${FONT_SANS}`;
    ctx.fillStyle = '#9EA8B8';
    ctx.textAlign = 'right';
    ctx.fillText(truncateCanvasText(ctx, config.tagline.trim(), innerW * 0.45), innerX + innerW, y + footerH / 2);
  }
}

export function renderMlbbCard(
  ctx: CanvasRenderingContext2D,
  config: MlbbCardConfig,
  assets: MlbbRenderAssets,
  videoElement?: HTMLVideoElement | null,
  timeSec = 0
) {
  const { width: W, height: H } = ASPECT_DIMENSIONS[config.aspectRatio];
  const accent = resolveAccent(config);

  ctx.save();
  ctx.clearRect(0, 0, W, H);

  drawBackdropLayer(ctx, W, H, config, assets, videoElement, accent.accent);
  drawAmbientEffect(ctx, W, H, config.effect, config.effectDensity, timeSec, accent.accent);

  if (config.layout === 'highlight') {
    renderHighlightLayout(ctx, W, H, config, assets, accent, timeSec);
  } else if (config.layout === 'squad') {
    renderSquadLayout(ctx, W, H, config, assets, accent, timeSec);
  } else {
    renderPassportLayout(ctx, W, H, config, assets, accent, timeSec);
  }

  drawWatermark(ctx, W, H, config.showWatermark);
  ctx.restore();
}
