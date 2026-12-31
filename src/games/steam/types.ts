export type SteamLayoutId = 'cinema' | 'dossier' | 'poster' | 'collector';

export type AspectRatioId = '16:9' | '4:5' | '9:16' | '1:1';

export type AccentToneId = 'steel' | 'brass' | 'crimson' | 'frost' | 'emerald';

export type BackdropSourceType = 'curated' | 'upload' | 'clip' | 'steam';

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
  personaState: number; // 0 offline, 1 online, 2 busy, 3 away, 4 snooze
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

export interface BackdropAsset {
  id: string;
  label: string;
  game: string;
  url: string;
  focalX: number; // 0..1
  focalY: number; // 0..1
}

export interface ClipSettings {
  blobId: string | null;
  fileName: string | null;
  duration: number; // full clip duration in seconds
  trimStart: number; // seconds
  trimEnd: number; // seconds
  muted: boolean;
  highlightTag: string;
}

export interface SteamCardConfig {
  id: string;
  slotName: string;
  updatedAt: number;
  profile: SteamProfileData;
  // User-editable overrides (critical for private profiles & custom vibe)
  displayNameOverride: string;
  tagline: string;
  statusTag: string; // e.g. "Playing Story Mode", "LF Co-op", ""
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
  curatedBackdropId: string;
  uploadedBackdropBlobId: string | null;
  backdropFocalX: number; // 0..1
  backdropFocalY: number; // 0..1
  scrimStrength: number; // 0.35..0.88
  transparentOuter: boolean; // collector mode PNG transparency
  clip: ClipSettings;
}

export const ASPECT_DIMENSIONS: Record<AspectRatioId, { width: number; height: number; label: string; hint: string }> = {
  '16:9': { width: 1600, height: 900, label: '16:9', hint: 'Banner · Reddit · Discord' },
  '4:5': { width: 1080, height: 1350, label: '4:5', hint: 'Facebook · Feed' },
  '9:16': { width: 1080, height: 1920, label: '9:16', hint: 'TikTok · Reels · Stories' },
  '1:1': { width: 1200, height: 1200, label: '1:1', hint: 'Square · Chat' },
};

export const ACCENT_PALETTES: Record<
  AccentToneId,
  { label: string; primary: string; soft: string; border: string }
> = {
  steel: {
    label: 'Gotham Steel',
    primary: '#C8D3E3',
    soft: 'rgba(200, 211, 227, 0.16)',
    border: 'rgba(200, 211, 227, 0.30)',
  },
  brass: {
    label: 'Arkham Brass',
    primary: '#D4A853',
    soft: 'rgba(212, 168, 83, 0.16)',
    border: 'rgba(212, 168, 83, 0.36)',
  },
  crimson: {
    label: 'Crimson Signal',
    primary: '#D95B66',
    soft: 'rgba(217, 91, 102, 0.16)',
    border: 'rgba(217, 91, 102, 0.35)',
  },
  frost: {
    label: 'Glacier Slate',
    primary: '#7CB8D8',
    soft: 'rgba(124, 184, 216, 0.16)',
    border: 'rgba(124, 184, 216, 0.34)',
  },
  emerald: {
    label: 'Stealth Pine',
    primary: '#6EC498',
    soft: 'rgba(110, 196, 152, 0.16)',
    border: 'rgba(110, 196, 152, 0.34)',
  },
};

export const CURATED_BACKDROPS: BackdropAsset[] = [
  {
    id: 'batman-gotham-overlook',
    label: 'Gotham Overlook',
    game: 'Batman: Arkham City',
    url: '/backdrops/batman-gotham-overlook.jpg',
    focalX: 0.45,
    focalY: 0.36,
  },
  {
    id: 'batman-cowl',
    label: 'Cowl Suit-Up',
    game: 'Batman: Arkham City',
    url: '/backdrops/batman-cowl.jpg',
    focalX: 0.42,
    focalY: 0.34,
  },
  {
    id: 'batman-moonlight',
    label: 'Arkham Moonlight',
    game: 'Batman: Arkham City',
    url: '/backdrops/batman-moonlight.jpg',
    focalX: 0.5,
    focalY: 0.35,
  },
  {
    id: 'batman-portrait',
    label: 'Dark Knight Watch',
    game: 'Batman: Arkham City',
    url: '/backdrops/batman-portrait.jpg',
    focalX: 0.5,
    focalY: 0.25,
  },
  {
    id: 'lego-deathstar',
    label: 'Death Star Corridor',
    game: 'LEGO Star Wars',
    url: '/backdrops/lego-deathstar.jpg',
    focalX: 0.5,
    focalY: 0.5,
  },
  {
    id: 'lego-strykers',
    label: "Stryker's Catwalk",
    game: 'LEGO DC Super-Villains',
    url: '/backdrops/lego-strykers.jpg',
    focalX: 0.5,
    focalY: 0.45,
  },
  {
    id: 'lego-tatooine',
    label: 'Tatooine Sands',
    game: 'LEGO Star Wars',
    url: '/backdrops/lego-tatooine.jpg',
    focalX: 0.42,
    focalY: 0.45,
  },
];

export const DEMO_STEAM_PROFILE: SteamProfileData = {
  steamId: '76561198812345678',
  friendCode: '852079950',
  personaName: 'Nightwatch',
  profileUrl: 'https://steamcommunity.com/profiles/76561198812345678',
  avatarUrl: '/backdrops/batman-portrait.jpg',
  countryCode: 'PH',
  timeCreated: 1546300800,
  personaState: 1,
  currentGame: 'Batman: Arkham City GOTY',
  steamLevel: 42,
  totalGames: 84,
  totalHours: 1428,
  isPrivateGames: false,
  topGames: [
    {
      appid: 200260,
      name: 'Batman: Arkham City GOTY',
      playtimeHours: 118,
      headerUrl: '/backdrops/batman-gotham-overlook.jpg',
    },
    {
      appid: 920210,
      name: 'LEGO Star Wars: Skywalker Saga',
      playtimeHours: 74,
      headerUrl: '/backdrops/lego-deathstar.jpg',
    },
    {
      appid: 829110,
      name: 'LEGO DC Super-Villains',
      playtimeHours: 51,
      headerUrl: '/backdrops/lego-strykers.jpg',
    },
  ],
  recentGames: [],
  cosmetics: {},
  isDemo: true,
};

export function createDefaultSteamConfig(id = 'active-steam'): SteamCardConfig {
  return {
    id,
    slotName: 'Gotham Showcase',
    updatedAt: Date.now(),
    profile: DEMO_STEAM_PROFILE,
    displayNameOverride: '',
    tagline: 'Story campaigns, stealth runs & co-op nights.',
    statusTag: 'Playing Story Mode',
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
    accentTone: 'brass',
    backdropType: 'curated',
    curatedBackdropId: 'batman-gotham-overlook',
    uploadedBackdropBlobId: null,
    backdropFocalX: 0.45,
    backdropFocalY: 0.36,
    scrimStrength: 0.64,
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
