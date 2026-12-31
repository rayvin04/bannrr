import {
  ACCENT_PALETTES,
  ASPECT_DIMENSIONS,
  type AccentToneId,
  type AspectRatioId,
  type CardFinishId,
  type CardPositionId,
  type EffectDensityId,
  type EffectTypeId,
  type ExportFps,
} from '@/games/steam/types';

export { ACCENT_PALETTES, ASPECT_DIMENSIONS };
export type {
  AccentToneId,
  AspectRatioId,
  CardFinishId,
  CardPositionId,
  EffectDensityId,
  EffectTypeId,
  ExportFps,
};

export type MlbbLayoutId = 'passport' | 'highlight' | 'squad';
export type MlbbRoleId = 'roam' | 'jungler' | 'gold' | 'mid' | 'exp' | 'fill';
export type MlbbRankId =
  | 'warrior'
  | 'elite'
  | 'master'
  | 'grandmaster'
  | 'epic'
  | 'legend'
  | 'mythic'
  | 'honor'
  | 'glory'
  | 'immortal';

export type MlbbLfTagId =
  | 'lf-duo'
  | 'lf-5man'
  | 'lf-trio'
  | 'lf-roam'
  | 'lf-core'
  | 'open-rg'
  | 'mcl'
  | 'none';

export type MlbbBackdropType = 'arena' | 'upload' | 'clip';

export interface MlbbHeroCutout {
  blobId: string | null;
  scale: number;
  offsetX: number;
  offsetY: number;
  flipX: boolean;
  dropShadow: boolean;
}

export interface MlbbSquadMember {
  id: string;
  role: MlbbRoleId;
  ign: string;
  hero: string;
  rank: string;
}

export interface MlbbStats {
  winRate: string;
  matches: string;
  peakStars: string;
  mvpRate: string;
}

export interface MlbbClipConfig {
  blobId: string | null;
  fileName: string | null;
  duration: number;
  trimStart: number;
  trimEnd: number;
  muted: boolean;
}

export interface MlbbCardConfig {
  id: string;
  game: 'mlbb';
  slotName: string;
  updatedAt: number;

  // Player identity
  ign: string;
  uid: string;
  zoneId: string;
  squadTag: string;
  serverRegion: string;
  tagline: string;

  // Rank & Roles
  rank: MlbbRankId;
  stars: number;
  primaryRole: MlbbRoleId;
  secondaryRole: MlbbRoleId;
  lfTag: MlbbLfTagId;
  mainHeroes: [string, string, string];
  stats: MlbbStats;

  // Highlight / Showcase
  highlightTitle: string;
  highlightSubtitle: string;
  highlightBadge: string;

  // Squad Mode (Duo / Trio / 5-Man)
  squadSize: 2 | 3 | 5;
  squadName: string;
  squadMembers: MlbbSquadMember[];

  // Layout & Visuals
  layout: MlbbLayoutId;
  aspectRatio: AspectRatioId;
  cardPosition: CardPositionId;
  accentTone: AccentToneId;
  customAccentHex: string;
  cardFinish: CardFinishId;
  cardOpacity: number;
  effect: EffectTypeId;
  effectDensity: EffectDensityId;
  exportFps: ExportFps;

  // Media
  backdropType: MlbbBackdropType;
  uploadedBackdropBlobId: string | null;
  avatarBlobId: string | null;
  heroCutout: MlbbHeroCutout;
  backdropFocalX: number;
  backdropFocalY: number;
  scrimStrength: number;
  showQr: boolean;
  showWatermark: boolean;
  clip: MlbbClipConfig;
}

export const MLBB_ROLE_META: Record<
  MlbbRoleId,
  { label: string; short: string; color: string }
> = {
  roam: { label: 'Roam', short: 'ROAM', color: '#58C4A0' },
  jungler: { label: 'Jungler', short: 'JUNGLE', color: '#E07A5F' },
  gold: { label: 'Gold Lane', short: 'GOLD', color: '#E5BF6F' },
  mid: { label: 'Mid Lane', short: 'MID', color: '#7FA8E8' },
  exp: { label: 'EXP Lane', short: 'EXP', color: '#D4849A' },
  fill: { label: 'Flex / Fill', short: 'FLEX', color: '#B4BCC8' },
};

export const MLBB_RANK_META: Record<
  MlbbRankId,
  { label: string; short: string; primary: string; secondary: string; hasStars: boolean }
> = {
  warrior: {
    label: 'Warrior',
    short: 'Warrior',
    primary: '#B07B56',
    secondary: '#6B442A',
    hasStars: true,
  },
  elite: {
    label: 'Elite',
    short: 'Elite',
    primary: '#9AA8B8',
    secondary: '#525E6B',
    hasStars: true,
  },
  master: {
    label: 'Master',
    short: 'Master',
    primary: '#D4A853',
    secondary: '#7A5B1F',
    hasStars: true,
  },
  grandmaster: {
    label: 'Grandmaster',
    short: 'GM',
    primary: '#66B5D9',
    secondary: '#2B6180',
    hasStars: true,
  },
  epic: {
    label: 'Epic',
    short: 'Epic',
    primary: '#4CC298',
    secondary: '#1D6B51',
    hasStars: true,
  },
  legend: {
    label: 'Legend',
    short: 'Legend',
    primary: '#E0A84B',
    secondary: '#8C4E19',
    hasStars: true,
  },
  mythic: {
    label: 'Mythic',
    short: 'Mythic',
    primary: '#D8B467',
    secondary: '#7C4D8C',
    hasStars: true,
  },
  honor: {
    label: 'Mythical Honor',
    short: 'Honor',
    primary: '#7CB8F5',
    secondary: '#37589E',
    hasStars: true,
  },
  glory: {
    label: 'Mythical Glory',
    short: 'Glory',
    primary: '#F0B65E',
    secondary: '#B84B5B',
    hasStars: true,
  },
  immortal: {
    label: 'Mythical Immortal',
    short: 'Immortal',
    primary: '#F5D08A',
    secondary: '#C83E53',
    hasStars: true,
  },
};

export const MLBB_LF_META: Record<MlbbLfTagId, { label: string; badge: string }> = {
  'lf-duo': { label: 'LF Duo', badge: 'LF DUO' },
  'lf-5man': { label: 'LF 5-Man', badge: 'LF 5-MAN' },
  'lf-trio': { label: 'LF Trio', badge: 'LF TRIO' },
  'lf-roam': { label: 'LF Roam', badge: 'LF ROAM' },
  'lf-core': { label: 'LF Core', badge: 'LF CORE' },
  'open-rg': { label: 'Open RG', badge: 'OPEN RG' },
  mcl: { label: 'MCL Squad', badge: 'MCL' },
  none: { label: 'Hidden', badge: '' },
};

export const MLBB_HIGHLIGHT_PRESETS = [
  'SAVAGE',
  'MANIAC',
  'WIPE OUT',
  'MVP',
  'GLORY PUSH',
  '',
] as const;

export function createDefaultSquadMembers(): MlbbSquadMember[] {
  return [
    { id: 'm1', role: 'roam', ign: 'Kuro', hero: 'Tigreal', rank: 'Glory ★64' },
    { id: 'm2', role: 'jungler', ign: 'Vexx', hero: 'Hayabusa', rank: 'Glory ★78' },
    { id: 'm3', role: 'gold', ign: 'Yumi', hero: 'Beatrix', rank: 'Honor ★42' },
    { id: 'm4', role: 'mid', ign: 'Sora', hero: 'Valentina', rank: 'Glory ★55' },
    { id: 'm5', role: 'exp', ign: 'Raze', hero: 'Yu Zhong', rank: 'Mythic ★24' },
  ];
}

export function createDefaultMlbbConfig(): MlbbCardConfig {
  return {
    id: 'active-mlbb',
    game: 'mlbb',
    slotName: 'MLBB Passport',
    updatedAt: Date.now(),

    ign: 'Kuro',
    uid: '482910374',
    zoneId: '3218',
    squadTag: 'PHX',
    serverRegion: 'PH',
    tagline: 'Calm comms · Objective macro',

    rank: 'glory',
    stars: 64,
    primaryRole: 'jungler',
    secondaryRole: 'gold',
    lfTag: 'lf-5man',
    mainHeroes: ['Hayabusa', 'Ling', 'Beatrix'],
    stats: {
      winRate: '64.8%',
      matches: '2,410',
      peakStars: '★ 89',
      mvpRate: '31%',
    },

    highlightTitle: 'Hayabusa · 14/1/9',
    highlightSubtitle: '12-Min Lord Steal · Ranked PH',
    highlightBadge: 'SAVAGE',

    squadSize: 5,
    squadName: 'Phoenix Five',
    squadMembers: createDefaultSquadMembers(),

    layout: 'passport',
    aspectRatio: '16:9',
    cardPosition: 'center',
    accentTone: 'brass',
    customAccentHex: '#E5BF6F',
    cardFinish: 'glass',
    cardOpacity: 0.9,
    effect: 'embers',
    effectDensity: 'low',
    exportFps: 30,

    backdropType: 'arena',
    uploadedBackdropBlobId: null,
    avatarBlobId: null,
    heroCutout: {
      blobId: null,
      scale: 1,
      offsetX: 0,
      offsetY: 0,
      flipX: false,
      dropShadow: true,
    },
    backdropFocalX: 0.5,
    backdropFocalY: 0.5,
    scrimStrength: 0.58,
    showQr: true,
    showWatermark: true,
    clip: {
      blobId: null,
      fileName: null,
      duration: 0,
      trimStart: 0,
      trimEnd: 0,
      muted: false,
    },
  };
}

/**
 * Generates a clean, ready-to-paste Facebook / Discord / Reddit LF post caption.
 */
export function formatMlbbLfCaption(config: MlbbCardConfig): string {
  const rankMeta = MLBB_RANK_META[config.rank];
  const primary = MLBB_ROLE_META[config.primaryRole].label;
  const secondary = MLBB_ROLE_META[config.secondaryRole].label;
  const lf = MLBB_LF_META[config.lfTag].badge;
  const uidLine = config.zoneId ? `${config.uid} (${config.zoneId})` : config.uid;

  if (config.layout === 'squad') {
    const roster = config.squadMembers
      .slice(0, config.squadSize)
      .map(
        (m) =>
          `• ${MLBB_ROLE_META[m.role].short}: ${m.ign || 'Open Slot'}${m.hero ? ` (${m.hero})` : ''}`
      )
      .join('\n');
    return [
      `${lf ? `[${lf}] ` : ''}${config.squadName || 'MLBB Squad'} (${config.serverRegion || 'PH'})`,
      roster,
      `ID: ${uidLine}`,
    ].join('\n');
  }

  const heroes = config.mainHeroes.filter((h) => h.trim()).join(' / ');
  return [
    `${lf ? `[${lf}] ` : ''}${config.squadTag ? `[${config.squadTag}] ` : ''}${config.ign} · ${rankMeta.label} ★${config.stars}`,
    `Role: ${primary}${secondary !== primary ? ` / ${secondary}` : ''}${heroes ? ` · Mains: ${heroes}` : ''}`,
    `WR: ${config.stats.winRate} · Server: ${config.serverRegion || 'PH'}`,
    `ID: ${uidLine}`,
    config.tagline ? config.tagline : '',
  ]
    .filter(Boolean)
    .join('\n');
}
