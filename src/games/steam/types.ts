export type SteamLayoutId = 'cinema' | 'dossier' | 'poster' | 'collector';

export type AspectRatioId = '16:9' | '4:5' | '9:16' | '1:1';

export type AccentToneId = 'steel' | 'brass' | 'crimson' | 'frost' | 'emerald' | 'auto';

export type BackdropSourceType = 'steam' | 'upload' | 'clip';

export type CardPositionId = 'left' | 'center' | 'right';

export type CardFinishId = 'glass' | 'matte' | 'foil' | 'minimal';

export type HighlightModeId = 'spotlight' | 'top3' | 'recent' | 'custom';

export type StatKeyId = 'games' | 'hours' | 'level' | 'joined' | 'badges' | 'friends';

export type EffectTypeId = 'none' | 'rain' | 'dust' | 'embers' | 'snow';

export type EffectDensityId = 'low' | 'med' | 'high';

export type ExportFps = 30 | 60;

export interface SteamGameItem {
  appid: number;
  name: string;
  playtimeHours: number;
  playtime2WeeksHours?: number;
  headerUrl: string;
}

export interface SteamEquippedCosmetics {
  avatarFrameUrl?: string;
  animatedAvatarUrl?: string;
  profileBackgroundUrl?: string;
}

export interface SteamProfileData {
  steamId: string;
  friendCode: string;
  personaName: string;
  profileUrl: string;
  avatarUrl: string;
  countryCode?: string;
  timeCreated?: number;
  personaState: number;
  currentGame?: string;
  steamLevel: number | null;
  totalGames: number | null;
  totalHours: number | null;
  badgesCount: number | null;
  friendsCount: number | null;
  isPrivateGames: boolean;
  topGames: SteamGameItem[];
  recentGames: SteamGameItem[];
  cosmetics: SteamEquippedCosmetics;
  isDemo?: boolean;
}

export interface SiteWallpaperAsset {
  id: string;
  label: string;
  url: string;
}

export interface ClipSettings {
  blobId: string | null;
  fileName: string | null;
  duration: number;
  trimStart: number;
  trimEnd: number;
  muted: boolean;
  highlightTag: string;
}

export interface CustomShowcaseData {
  label: string;
  title: string;
  subtitle: string;
  imageBlobId: string | null;
}

export interface SteamCardConfig {
  id: string;
  slotName: string;
  updatedAt: number;
  profile: SteamProfileData;
  // Identity overrides
  displayNameOverride: string;
  tagline: string;
  manualGames: { name: string; hours: string }[];
  useManualGames: boolean;
  // Highlight customization
  highlightMode: HighlightModeId;
  spotlightAppId: number | null;
  customShowcase: CustomShowcaseData;
  // Reorderable stats (up to 4 displayed)
  selectedStats: StatKeyId[];
  // Visibility toggles
  showLevel: boolean;
  showStats: boolean;
  showTopGames: boolean;
  showAvatarFrame: boolean;
  showFriendCode: boolean;
  showQrCode: boolean;
  showWatermark: boolean;
  // Layout & Style
  layout: SteamLayoutId;
  cardPosition: CardPositionId;
  aspectRatio: AspectRatioId;
  accentTone: AccentToneId;
  customAccentHex: string;
  cardFinish: CardFinishId;
  cardOpacity: number; // 0.70..1.0
  // Media & Effects
  backdropType: BackdropSourceType;
  uploadedBackdropBlobId: string | null;
  backdropFocalX: number;
  backdropFocalY: number;
  scrimStrength: number;
  transparentOuter: boolean;
  effect: EffectTypeId;
  effectDensity: EffectDensityId;
  exportFps: ExportFps;
  clip: ClipSettings;
}

export const ALL_STAT_META: Record<StatKeyId, { label: string }> = {
  games: { label: 'Games' },
  hours: { label: 'Playtime' },
  level: { label: 'Level' },
  joined: { label: 'Joined' },
  badges: { label: 'Badges' },
  friends: { label: 'Friends' },
};

export const ASPECT_DIMENSIONS: Record<
  AspectRatioId,
  { width: number; height: number; label: string; hint: string }
> = {
  '16:9': { width: 1600, height: 900, label: '16:9', hint: 'Banner' },
  '4:5': { width: 1080, height: 1350, label: '4:5', hint: 'Feed' },
  '9:16': { width: 1080, height: 1920, label: '9:16', hint: 'Reels' },
  '1:1': { width: 1200, height: 1200, label: '1:1', hint: 'Square' },
};

export const ACCENT_PALETTES: Record<
  Exclude<AccentToneId, 'auto'>,
  { label: string; primary: string; soft: string; border: string }
> = {
  steel: {
    label: 'Steel',
    primary: '#C8D3E3',
    soft: 'rgba(200, 211, 227, 0.16)',
    border: 'rgba(200, 211, 227, 0.32)',
  },
  brass: {
    label: 'Brass',
    primary: '#D4A853',
    soft: 'rgba(212, 168, 83, 0.18)',
    border: 'rgba(212, 168, 83, 0.40)',
  },
  crimson: {
    label: 'Signal',
    primary: '#D95B66',
    soft: 'rgba(217, 91, 102, 0.18)',
    border: 'rgba(217, 91, 102, 0.38)',
  },
  frost: {
    label: 'Slate',
    primary: '#7CB8D8',
    soft: 'rgba(124, 184, 216, 0.18)',
    border: 'rgba(124, 184, 216, 0.36)',
  },
  emerald: {
    label: 'Pine',
    primary: '#6EC498',
    soft: 'rgba(110, 196, 152, 0.18)',
    border: 'rgba(110, 196, 152, 0.36)',
  },
};

export function resolveAccentPalette(
  tone: AccentToneId,
  customHex: string
): { label: string; primary: string; soft: string; border: string } {
  if (tone !== 'auto') {
    return ACCENT_PALETTES[tone];
  }
  const hex = /^#[0-9a-fA-F]{6}$/.test(customHex) ? customHex : '#D4A853';
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return {
    label: 'Auto',
    primary: hex,
    soft: `rgba(${r}, ${g}, ${b}, 0.18)`,
    border: `rgba(${r}, ${g}, ${b}, 0.42)`,
  };
}

export const SITE_WALLPAPERS: SiteWallpaperAsset[] = [
  { id: 'batman-gotham-overlook', label: 'Gotham Overlook', url: '/backdrops/batman-gotham-overlook.jpg' },
  { id: 'batman-cowl', label: 'Cowl Suit-Up', url: '/backdrops/batman-cowl.jpg' },
  { id: 'batman-moonlight', label: 'Arkham Moonlight', url: '/backdrops/batman-moonlight.jpg' },
  { id: 'lego-deathstar', label: 'Death Star', url: '/backdrops/lego-deathstar.jpg' },
  { id: 'lego-strykers', label: "Stryker's Island", url: '/backdrops/lego-strykers.jpg' },
  { id: 'lego-tatooine', label: 'Tatooine', url: '/backdrops/lego-tatooine.jpg' },
];

export const DEMO_STEAM_PROFILE: SteamProfileData = {
  steamId: '76561198812345678',
  friendCode: '852079950',
  personaName: 'Nightwatch',
  profileUrl: 'https://steamcommunity.com/profiles/76561198812345678',
  avatarUrl:
    'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/200260/capsule_231x87.jpg',
  countryCode: 'PH',
  timeCreated: 1546300800,
  personaState: 1,
  steamLevel: 42,
  totalGames: 84,
  totalHours: 1428,
  badgesCount: 27,
  friendsCount: 64,
  isPrivateGames: false,
  topGames: [
    {
      appid: 200260,
      name: 'Batman: Arkham City GOTY',
      playtimeHours: 118,
      playtime2WeeksHours: 14.5,
      headerUrl:
        'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/200260/header.jpg',
    },
    {
      appid: 920210,
      name: 'LEGO Star Wars: Skywalker Saga',
      playtimeHours: 74,
      playtime2WeeksHours: 8.2,
      headerUrl:
        'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/920210/header.jpg',
    },
    {
      appid: 829110,
      name: 'LEGO DC Super-Villains',
      playtimeHours: 51,
      playtime2WeeksHours: 4.1,
      headerUrl:
        'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/829110/header.jpg',
    },
  ],
  recentGames: [
    {
      appid: 200260,
      name: 'Batman: Arkham City GOTY',
      playtimeHours: 118,
      playtime2WeeksHours: 14.5,
      headerUrl:
        'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/200260/header.jpg',
    },
    {
      appid: 920210,
      name: 'LEGO Star Wars: Skywalker Saga',
      playtimeHours: 74,
      playtime2WeeksHours: 8.2,
      headerUrl:
        'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/920210/header.jpg',
    },
  ],
  cosmetics: {
    profileBackgroundUrl:
      'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/200260/library_hero.jpg',
  },
  isDemo: true,
};

export function createDefaultSteamConfig(id = 'active-steam'): SteamCardConfig {
  return {
    id,
    slotName: 'Nightwatch',
    updatedAt: Date.now(),
    profile: DEMO_STEAM_PROFILE,
    displayNameOverride: '',
    tagline: 'Stealth runs & co-op nights',
    manualGames: [
      { name: 'Batman: Arkham City GOTY', hours: '118' },
      { name: 'LEGO Star Wars: Skywalker Saga', hours: '74' },
      { name: 'LEGO DC Super-Villains', hours: '51' },
    ],
    useManualGames: false,
    highlightMode: 'spotlight',
    spotlightAppId: null,
    customShowcase: {
      label: 'NOW PLAYING',
      title: 'Batman: Arkham City',
      subtitle: '100% Riddler Run',
      imageBlobId: null,
    },
    selectedStats: ['games', 'hours', 'level', 'joined'],
    showLevel: true,
    showStats: true,
    showTopGames: true,
    showAvatarFrame: true,
    showFriendCode: true,
    showQrCode: true,
    showWatermark: true,
    layout: 'cinema',
    cardPosition: 'center',
    aspectRatio: '16:9',
    accentTone: 'steel',
    customAccentHex: '#D4A853',
    cardFinish: 'glass',
    cardOpacity: 0.86,
    backdropType: 'steam',
    uploadedBackdropBlobId: null,
    backdropFocalX: 0.5,
    backdropFocalY: 0.5,
    scrimStrength: 0.55,
    transparentOuter: false,
    effect: 'none',
    effectDensity: 'med',
    exportFps: 30,
    clip: {
      blobId: null,
      fileName: null,
      duration: 0,
      trimStart: 0,
      trimEnd: 0,
      muted: false,
      highlightTag: 'HIGHLIGHT',
    },
  };
}
