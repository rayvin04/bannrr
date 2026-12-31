export type SteamLayoutId = 'cinema' | 'dossier' | 'poster' | 'collector';

export type AspectRatioId = '16:9' | '4:5' | '9:16' | '1:1';

export type AccentToneId = 'steel' | 'brass' | 'crimson' | 'frost' | 'emerald';

export type BackdropSourceType = 'steam' | 'upload' | 'clip';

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

export interface SteamCardConfig {
  id: string;
  slotName: string;
  updatedAt: number;
  profile: SteamProfileData;
  // User-editable overrides
  displayNameOverride: string;
  tagline: string;
  manualGames: { name: string; hours: string }[];
  useManualGames: boolean;
  // Visibility toggles
  showLevel: boolean;
  showStats: boolean;
  showTopGames: boolean;
  showAvatarFrame: boolean;
  showFriendCode: boolean;
  showQrCode: boolean;
  showWatermark: boolean;
  // Visual & Media
  layout: SteamLayoutId;
  aspectRatio: AspectRatioId;
  accentTone: AccentToneId;
  backdropType: BackdropSourceType;
  uploadedBackdropBlobId: string | null;
  backdropFocalX: number;
  backdropFocalY: number;
  scrimStrength: number;
  transparentOuter: boolean;
  clip: ClipSettings;
}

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
  AccentToneId,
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

/**
 * Curated Batman & LEGO screenshots used strictly as the website's own background cover
 * (never baked into the user's Steam card).
 */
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
  avatarUrl: 'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/200260/capsule_231x87.jpg',
  countryCode: 'PH',
  timeCreated: 1546300800,
  personaState: 1,
  steamLevel: 42,
  totalGames: 84,
  totalHours: 1428,
  isPrivateGames: false,
  topGames: [
    {
      appid: 200260,
      name: 'Batman: Arkham City GOTY',
      playtimeHours: 118,
      headerUrl: 'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/200260/header.jpg',
    },
    {
      appid: 920210,
      name: 'LEGO Star Wars: Skywalker Saga',
      playtimeHours: 74,
      headerUrl: 'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/920210/header.jpg',
    },
    {
      appid: 829110,
      name: 'LEGO DC Super-Villains',
      playtimeHours: 51,
      headerUrl: 'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/829110/header.jpg',
    },
  ],
  recentGames: [],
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
    showLevel: true,
    showStats: true,
    showTopGames: true,
    showAvatarFrame: true,
    showFriendCode: true,
    showQrCode: true,
    showWatermark: true,
    layout: 'cinema',
    aspectRatio: '16:9',
    accentTone: 'steel',
    backdropType: 'steam',
    uploadedBackdropBlobId: null,
    backdropFocalX: 0.5,
    backdropFocalY: 0.5,
    scrimStrength: 0.55,
    transparentOuter: false,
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
