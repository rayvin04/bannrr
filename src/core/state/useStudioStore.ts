'use client';

import { create } from 'zustand';
import LZString from 'lz-string';
import {
  ALL_STAT_META,
  ASPECT_DIMENSIONS,
  SITE_WALLPAPERS,
  createDefaultSteamConfig,
  type AccentToneId,
  type AspectRatioId,
  type BackdropSourceType,
  type CardFinishId,
  type CardPositionId,
  type EffectDensityId,
  type EffectTypeId,
  type ExportFps,
  type HighlightModeId,
  type StatKeyId,
  type SteamCardConfig,
  type SteamLayoutId,
  type SteamProfileData,
} from '@/games/steam/types';
import {
  deleteSavedSlot,
  getMediaBlob,
  listSavedSlots,
  loadActiveSteamDraft,
  pruneOrphanMediaBlobs,
  putMediaBlob,
  saveActiveSteamDraft,
  saveNamedSlot,
} from '@/core/db/dexie';
import { evictCanvasImage } from '@/core/canvas/primitives';

const MAX_HISTORY = 30;
let autosaveTimer: ReturnType<typeof setTimeout> | null = null;

export type ActiveGameId = 'steam' | 'mlbb';

interface StudioStore {
  activeGame: ActiveGameId;
  config: SteamCardConfig;
  siteWallpaperIndex: number;
  past: SteamCardConfig[];
  future: SteamCardConfig[];
  hydrated: boolean;
  savedSlots: SteamCardConfig[];
  uploadedBackdropUrl: string | null;
  customShowcaseImageUrl: string | null;
  clipObjectUrl: string | null;
  clipBlob: Blob | null;

  setActiveGame: (game: ActiveGameId) => void;
  hydrate: () => Promise<void>;
  cycleSiteWallpaper: () => void;
  updateConfig: (updater: (prev: SteamCardConfig) => SteamCardConfig, recordHistory?: boolean) => void;
  patchConfig: (partial: Partial<SteamCardConfig>, recordHistory?: boolean) => void;
  applySteamProfile: (profile: SteamProfileData) => void;
  uploadCustomBackdrop: (file: File) => Promise<void>;
  uploadCustomShowcaseImage: (file: File) => Promise<void>;
  clearCustomShowcaseImage: () => void;
  uploadHighlightClip: (file: File, duration: number) => Promise<void>;
  clearHighlightClip: () => void;
  undo: () => void;
  redo: () => void;
  resetToDemo: () => void;
  saveCurrentAsSlot: (slotName: string) => Promise<void>;
  loadSlot: (slotId: string) => Promise<void>;
  removeSlot: (slotId: string) => Promise<void>;
  importBackupJson: (raw: string) => Promise<boolean>;
  exportBackupJson: () => string;
  createShareableUrl: () => string;
}

function normalizeBackdropType(val: unknown): BackdropSourceType {
  if (val === 'upload' || val === 'clip' || val === 'steam') return val;
  return 'steam';
}

function scheduleAutosave(config: SteamCardConfig) {
  if (autosaveTimer) clearTimeout(autosaveTimer);
  autosaveTimer = setTimeout(async () => {
    await saveActiveSteamDraft(config);
  }, 300);
}

async function hydrateMediaUrls(
  config: SteamCardConfig,
  currentBackdropUrl: string | null,
  currentShowcaseUrl: string | null,
  currentClipUrl: string | null
): Promise<{
  uploadedBackdropUrl: string | null;
  customShowcaseImageUrl: string | null;
  clipObjectUrl: string | null;
  clipBlob: Blob | null;
}> {
  let uploadedBackdropUrl: string | null = null;
  let customShowcaseImageUrl: string | null = null;
  let clipObjectUrl: string | null = null;
  let clipBlob: Blob | null = null;

  if (currentBackdropUrl) {
    evictCanvasImage(currentBackdropUrl);
    URL.revokeObjectURL(currentBackdropUrl);
  }
  if (currentShowcaseUrl) {
    evictCanvasImage(currentShowcaseUrl);
    URL.revokeObjectURL(currentShowcaseUrl);
  }
  if (currentClipUrl) URL.revokeObjectURL(currentClipUrl);

  if (config.uploadedBackdropBlobId) {
    const rec = await getMediaBlob(config.uploadedBackdropBlobId);
    if (rec?.blob) {
      uploadedBackdropUrl = URL.createObjectURL(rec.blob);
    }
  }

  if (config.customShowcase?.imageBlobId) {
    const rec = await getMediaBlob(config.customShowcase.imageBlobId);
    if (rec?.blob) {
      customShowcaseImageUrl = URL.createObjectURL(rec.blob);
    }
  }

  if (config.clip.blobId) {
    const rec = await getMediaBlob(config.clip.blobId);
    if (rec?.blob) {
      clipBlob = rec.blob;
      clipObjectUrl = URL.createObjectURL(rec.blob);
    }
  }

  return { uploadedBackdropUrl, customShowcaseImageUrl, clipObjectUrl, clipBlob };
}

const VALID_LAYOUTS = new Set<SteamLayoutId>(['cinema', 'dossier', 'poster', 'collector']);
const VALID_POSITIONS = new Set<CardPositionId>(['left', 'center', 'right']);
const VALID_ACCENTS = new Set<AccentToneId>(['steel', 'brass', 'crimson', 'frost', 'emerald', 'auto']);
const VALID_FINISHES = new Set<CardFinishId>(['glass', 'matte', 'foil', 'minimal']);
const VALID_HIGHLIGHTS = new Set<HighlightModeId>(['spotlight', 'top3', 'recent', 'custom']);
const VALID_EFFECTS = new Set<EffectTypeId>(['none', 'rain', 'dust', 'embers', 'snow']);
const VALID_DENSITIES = new Set<EffectDensityId>(['low', 'med', 'high']);

function clampNum(val: unknown, min: number, max: number, fallback: number): number {
  const n = typeof val === 'number' && Number.isFinite(val) ? val : fallback;
  return Math.min(max, Math.max(min, n));
}

function mergeWithDefaults(draft: Partial<SteamCardConfig>): SteamCardConfig {
  const defaults = createDefaultSteamConfig();
  const safeStats = Array.isArray(draft.selectedStats)
    ? draft.selectedStats
        .filter((k): k is StatKeyId => typeof k === 'string' && k in ALL_STAT_META)
        .slice(0, 4)
    : [];

  return {
    ...defaults,
    ...draft,
    displayNameOverride:
      typeof draft.displayNameOverride === 'string'
        ? draft.displayNameOverride.slice(0, 64)
        : defaults.displayNameOverride,
    tagline: typeof draft.tagline === 'string' ? draft.tagline.slice(0, 120) : defaults.tagline,
    layout: VALID_LAYOUTS.has(draft.layout as SteamLayoutId)
      ? (draft.layout as SteamLayoutId)
      : defaults.layout,
    cardPosition: VALID_POSITIONS.has(draft.cardPosition as CardPositionId)
      ? (draft.cardPosition as CardPositionId)
      : defaults.cardPosition,
    aspectRatio:
      typeof draft.aspectRatio === 'string' && draft.aspectRatio in ASPECT_DIMENSIONS
        ? (draft.aspectRatio as AspectRatioId)
        : defaults.aspectRatio,
    accentTone: VALID_ACCENTS.has(draft.accentTone as AccentToneId)
      ? (draft.accentTone as AccentToneId)
      : defaults.accentTone,
    customAccentHex:
      typeof draft.customAccentHex === 'string' && /^#[0-9a-fA-F]{6}$/.test(draft.customAccentHex)
        ? draft.customAccentHex
        : defaults.customAccentHex,
    cardFinish: VALID_FINISHES.has(draft.cardFinish as CardFinishId)
      ? (draft.cardFinish as CardFinishId)
      : defaults.cardFinish,
    cardOpacity: clampNum(draft.cardOpacity, 0.68, 1, defaults.cardOpacity),
    highlightMode: VALID_HIGHLIGHTS.has(draft.highlightMode as HighlightModeId)
      ? (draft.highlightMode as HighlightModeId)
      : defaults.highlightMode,
    effect: VALID_EFFECTS.has(draft.effect as EffectTypeId)
      ? (draft.effect as EffectTypeId)
      : defaults.effect,
    effectDensity: VALID_DENSITIES.has(draft.effectDensity as EffectDensityId)
      ? (draft.effectDensity as EffectDensityId)
      : defaults.effectDensity,
    exportFps: (draft.exportFps === 60 ? 60 : 30) as ExportFps,
    backdropFocalX: clampNum(draft.backdropFocalX, 0, 1, defaults.backdropFocalX),
    backdropFocalY: clampNum(draft.backdropFocalY, 0, 1, defaults.backdropFocalY),
    scrimStrength: clampNum(draft.scrimStrength, 0.24, 0.88, defaults.scrimStrength),
    profile:
      draft.profile?.isDemo && draft.profile.avatarUrl?.startsWith('/backdrops/')
        ? defaults.profile
        : {
            ...defaults.profile,
            ...(draft.profile ?? {}),
          },
    backdropType: normalizeBackdropType(draft.backdropType),
    selectedStats: safeStats.length > 0 ? safeStats : defaults.selectedStats,
    customShowcase: {
      ...defaults.customShowcase,
      ...(draft.customShowcase ?? {}),
    },
    clip: {
      ...defaults.clip,
      ...(draft.clip ?? {}),
    },
  };
}

function tryReadHashConfig(): SteamCardConfig | null {
  if (typeof window === 'undefined') return null;
  const hash = window.location.hash;
  if (!hash.startsWith('#b=')) return null;
  try {
    const encoded = hash.slice(3);
    const json = LZString.decompressFromEncodedURIComponent(encoded);
    if (!json) return null;
    const parsed = JSON.parse(json) as Partial<SteamCardConfig>;
    return mergeWithDefaults({
      ...parsed,
      uploadedBackdropBlobId: null,
      backdropType: 'steam',
      customShowcase: {
        ...(parsed.customShowcase ?? createDefaultSteamConfig().customShowcase),
        imageBlobId: null,
      },
      clip: {
        ...createDefaultSteamConfig().clip,
        highlightTag: parsed.clip?.highlightTag ?? 'HIGHLIGHT',
      },
    });
  } catch {
    return null;
  }
}

export const useStudioStore = create<StudioStore>((set, get) => ({
  activeGame: 'steam',
  config: createDefaultSteamConfig(),
  siteWallpaperIndex: 0,
  past: [],
  future: [],
  hydrated: false,
  savedSlots: [],
  uploadedBackdropUrl: null,
  customShowcaseImageUrl: null,
  clipObjectUrl: null,
  clipBlob: null,

  setActiveGame: (game) => {
    set({ activeGame: game });
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem('bannrr-active-game', game);
      } catch {
        // ignore storage quota/privacy restrictions
      }
    }
  },

  hydrate: async () => {
    if (get().hydrated) return;

    const hash = typeof window !== 'undefined' ? window.location.hash : '';
    let initialGame: ActiveGameId = 'steam';
    if (hash.startsWith('#m=')) {
      initialGame = 'mlbb';
    } else if (!hash.startsWith('#b=') && typeof window !== 'undefined') {
      try {
        const stored = window.localStorage.getItem('bannrr-active-game');
        if (stored === 'mlbb' || stored === 'steam') initialGame = stored;
      } catch {
        // ignore
      }
    }

    const shared = tryReadHashConfig();
    const draft = shared ?? (await loadActiveSteamDraft()) ?? createDefaultSteamConfig();
    const slots = await listSavedSlots();

    const merged = mergeWithDefaults(draft);
    const media = await hydrateMediaUrls(
      merged,
      get().uploadedBackdropUrl,
      get().customShowcaseImageUrl,
      get().clipObjectUrl
    );

    if (merged.backdropType === 'upload' && !media.uploadedBackdropUrl) {
      merged.backdropType = 'steam';
    }
    if (merged.backdropType === 'clip' && !media.clipObjectUrl) {
      merged.backdropType = 'steam';
    }

    set({
      activeGame: initialGame,
      config: merged,
      savedSlots: slots,
      uploadedBackdropUrl: media.uploadedBackdropUrl,
      customShowcaseImageUrl: media.customShowcaseImageUrl,
      clipObjectUrl: media.clipObjectUrl,
      clipBlob: media.clipBlob,
      hydrated: true,
    });

    if (shared) {
      await saveActiveSteamDraft(merged);
      if (typeof window !== 'undefined' && window.location.hash.startsWith('#b=')) {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      }
    }
    void pruneOrphanMediaBlobs();
  },

  cycleSiteWallpaper: () => {
    set((state) => ({
      siteWallpaperIndex: (state.siteWallpaperIndex + 1) % SITE_WALLPAPERS.length,
    }));
  },

  updateConfig: (updater, recordHistory = true) => {
    const prev = get().config;
    const next = { ...updater(prev), updatedAt: Date.now() };
    set((state) => ({
      config: next,
      past: recordHistory ? [...state.past.slice(-(MAX_HISTORY - 1)), prev] : state.past,
      future: recordHistory ? [] : state.future,
    }));
    scheduleAutosave(next);
  },

  patchConfig: (partial, recordHistory = true) => {
    get().updateConfig((prev) => ({ ...prev, ...partial }), recordHistory);
  },

  applySteamProfile: (profile) => {
    get().updateConfig((prev) => ({
      ...prev,
      profile,
      displayNameOverride: '',
      slotName: profile.personaName,
      spotlightAppId: profile.topGames[0]?.appid ?? null,
      backdropType:
        prev.backdropType === 'upload' || prev.backdropType === 'clip'
          ? prev.backdropType
          : 'steam',
      useManualGames: profile.isPrivateGames && prev.useManualGames,
    }));
  },

  uploadCustomBackdrop: async (file) => {
    const rec = await putMediaBlob('image', file, file.name);
    const oldUrl = get().uploadedBackdropUrl;
    if (oldUrl) {
      evictCanvasImage(oldUrl);
      URL.revokeObjectURL(oldUrl);
    }
    const nextUrl = URL.createObjectURL(rec.blob);
    set({ uploadedBackdropUrl: nextUrl });
    get().updateConfig((prev) => ({
      ...prev,
      backdropType: 'upload',
      uploadedBackdropBlobId: rec.id,
      backdropFocalX: 0.5,
      backdropFocalY: 0.5,
    }));
    setTimeout(() => void pruneOrphanMediaBlobs(), 600);
  },

  uploadCustomShowcaseImage: async (file) => {
    const rec = await putMediaBlob('image', file, file.name);
    const oldUrl = get().customShowcaseImageUrl;
    if (oldUrl) URL.revokeObjectURL(oldUrl);
    const nextUrl = URL.createObjectURL(rec.blob);
    set({ customShowcaseImageUrl: nextUrl });
    get().updateConfig((prev) => ({
      ...prev,
      highlightMode: 'custom',
      customShowcase: {
        ...prev.customShowcase,
        imageBlobId: rec.id,
      },
    }));
  },

  clearCustomShowcaseImage: () => {
    const oldUrl = get().customShowcaseImageUrl;
    if (oldUrl) URL.revokeObjectURL(oldUrl);
    set({ customShowcaseImageUrl: null });
    get().updateConfig((prev) => ({
      ...prev,
      customShowcase: {
        ...prev.customShowcase,
        imageBlobId: null,
      },
    }));
  },

  uploadHighlightClip: async (file, duration) => {
    const rec = await putMediaBlob('video', file, file.name);
    const oldUrl = get().clipObjectUrl;
    if (oldUrl) URL.revokeObjectURL(oldUrl);
    const nextUrl = URL.createObjectURL(rec.blob);
    const safeDuration = Math.max(1, duration);
    const defaultEnd = Math.min(safeDuration, 12);

    set({ clipObjectUrl: nextUrl, clipBlob: rec.blob });
    get().updateConfig((prev) => ({
      ...prev,
      backdropType: 'clip',
      backdropFocalX: 0.5,
      backdropFocalY: 0.5,
      clip: {
        ...prev.clip,
        blobId: rec.id,
        fileName: file.name,
        duration: safeDuration,
        trimStart: 0,
        trimEnd: defaultEnd,
      },
    }));
  },

  clearHighlightClip: () => {
    const oldUrl = get().clipObjectUrl;
    if (oldUrl) URL.revokeObjectURL(oldUrl);
    set({ clipObjectUrl: null, clipBlob: null });
    get().updateConfig((prev) => ({
      ...prev,
      backdropType: prev.uploadedBackdropBlobId ? 'upload' : 'steam',
      clip: {
        ...prev.clip,
        blobId: null,
        fileName: null,
        duration: 0,
        trimStart: 0,
        trimEnd: 0,
      },
    }));
  },

  undo: () => {
    const { past, config, future } = get();
    if (past.length === 0) return;
    const previous = past[past.length - 1];
    set({
      config: previous,
      past: past.slice(0, -1),
      future: [config, ...future.slice(0, MAX_HISTORY - 1)],
    });
    scheduleAutosave(previous);
  },

  redo: () => {
    const { past, config, future } = get();
    if (future.length === 0) return;
    const next = future[0];
    set({
      config: next,
      past: [...past, config],
      future: future.slice(1),
    });
    scheduleAutosave(next);
  },

  resetToDemo: () => {
    const fresh = createDefaultSteamConfig();
    const oldBg = get().uploadedBackdropUrl;
    const oldShow = get().customShowcaseImageUrl;
    const oldClip = get().clipObjectUrl;
    if (oldBg) URL.revokeObjectURL(oldBg);
    if (oldShow) URL.revokeObjectURL(oldShow);
    if (oldClip) URL.revokeObjectURL(oldClip);
    set((state) => ({
      config: fresh,
      past: [...state.past.slice(-(MAX_HISTORY - 1)), state.config],
      future: [],
      uploadedBackdropUrl: null,
      customShowcaseImageUrl: null,
      clipObjectUrl: null,
      clipBlob: null,
    }));
    scheduleAutosave(fresh);
  },

  saveCurrentAsSlot: async (slotName) => {
    await saveNamedSlot(get().config, slotName);
    const slots = await listSavedSlots();
    set({ savedSlots: slots });
  },

  loadSlot: async (slotId) => {
    const slot = get().savedSlots.find((s) => s.id === slotId);
    if (!slot) return;
    const next = mergeWithDefaults({ ...slot, updatedAt: Date.now() });
    const media = await hydrateMediaUrls(
      next,
      get().uploadedBackdropUrl,
      get().customShowcaseImageUrl,
      get().clipObjectUrl
    );
    set((state) => ({
      config: next,
      past: [...state.past.slice(-(MAX_HISTORY - 1)), state.config],
      future: [],
      uploadedBackdropUrl: media.uploadedBackdropUrl,
      customShowcaseImageUrl: media.customShowcaseImageUrl,
      clipObjectUrl: media.clipObjectUrl,
      clipBlob: media.clipBlob,
    }));
    scheduleAutosave(next);
  },

  removeSlot: async (slotId) => {
    await deleteSavedSlot(slotId);
    const slots = await listSavedSlots();
    set({ savedSlots: slots });
    void pruneOrphanMediaBlobs();
  },

  importBackupJson: async (raw) => {
    try {
      const parsed = JSON.parse(raw) as Partial<SteamCardConfig>;
      if (!parsed || !parsed.profile) return false;
      const merged = mergeWithDefaults({
        ...parsed,
        uploadedBackdropBlobId: null,
        backdropType: 'steam',
        customShowcase: {
          ...(parsed.customShowcase ?? createDefaultSteamConfig().customShowcase),
          imageBlobId: null,
        },
        clip: {
          ...createDefaultSteamConfig().clip,
          ...(parsed.clip ?? {}),
          blobId: null,
          fileName: null,
          duration: 0,
          trimStart: 0,
          trimEnd: 0,
        },
      });
      get().updateConfig(() => merged);
      return true;
    } catch {
      return false;
    }
  },

  exportBackupJson: () => {
    const { config } = get();
    return JSON.stringify(
      {
        ...config,
        uploadedBackdropBlobId: null,
        customShowcase: { ...config.customShowcase, imageBlobId: null },
        clip: { ...config.clip, blobId: null, fileName: null },
      },
      null,
      2
    );
  },

  createShareableUrl: () => {
    const { config } = get();
    const lightweight = {
      ...config,
      uploadedBackdropBlobId: null,
      backdropType: 'steam' as const,
      customShowcase: { ...config.customShowcase, imageBlobId: null },
      clip: { highlightTag: config.clip.highlightTag },
    };
    const compressed = LZString.compressToEncodedURIComponent(JSON.stringify(lightweight));
    const base =
      typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : '';
    return `${base}#b=${compressed}`;
  },
}));
