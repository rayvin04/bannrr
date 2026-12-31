'use client';

import { create } from 'zustand';
import LZString from 'lz-string';
import {
  ASPECT_DIMENSIONS,
  MLBB_LF_META,
  MLBB_RANK_META,
  MLBB_ROLE_META,
  createDefaultMlbbConfig,
  createDefaultSquadMembers,
  type AccentToneId,
  type AspectRatioId,
  type CardFinishId,
  type CardPositionId,
  type EffectDensityId,
  type EffectTypeId,
  type ExportFps,
  type MlbbBackdropType,
  type MlbbCardConfig,
  type MlbbLayoutId,
  type MlbbLfTagId,
  type MlbbRankId,
  type MlbbRoleId,
  type MlbbSquadMember,
} from '@/games/mlbb/types';
import {
  deleteSavedSlot,
  getMediaBlob,
  listMlbbSavedSlots,
  loadActiveMlbbDraft,
  pruneOrphanMediaBlobs,
  putMediaBlob,
  saveActiveMlbbDraft,
  saveMlbbNamedSlot,
} from '@/core/db/dexie';
import { evictCanvasImage } from '@/core/canvas/primitives';

const MAX_HISTORY = 30;
let mlbbAutosaveTimer: ReturnType<typeof setTimeout> | null = null;

interface MlbbStore {
  config: MlbbCardConfig;
  past: MlbbCardConfig[];
  future: MlbbCardConfig[];
  hydrated: boolean;
  savedSlots: MlbbCardConfig[];
  avatarUrl: string | null;
  uploadedBackdropUrl: string | null;
  heroCutoutUrl: string | null;
  heroCutoutBlob: Blob | null;
  clipObjectUrl: string | null;
  clipBlob: Blob | null;

  hydrate: () => Promise<void>;
  updateConfig: (updater: (prev: MlbbCardConfig) => MlbbCardConfig, recordHistory?: boolean) => void;
  patchConfig: (partial: Partial<MlbbCardConfig>, recordHistory?: boolean) => void;
  updateSquadMember: (index: number, patch: Partial<MlbbSquadMember>) => void;
  uploadAvatar: (file: File) => Promise<void>;
  clearAvatar: () => void;
  uploadBackdrop: (file: File) => Promise<void>;
  clearBackdrop: () => void;
  uploadHeroCutout: (file: Blob, fileName: string) => Promise<void>;
  clearHeroCutout: () => void;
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

const VALID_LAYOUTS = new Set<MlbbLayoutId>(['passport', 'highlight', 'squad']);
const VALID_POSITIONS = new Set<CardPositionId>(['left', 'center', 'right']);
const VALID_ACCENTS = new Set<AccentToneId>(['steel', 'brass', 'crimson', 'frost', 'emerald', 'auto']);
const VALID_FINISHES = new Set<CardFinishId>(['glass', 'matte', 'foil', 'minimal']);
const VALID_EFFECTS = new Set<EffectTypeId>(['none', 'rain', 'dust', 'embers', 'snow']);
const VALID_DENSITIES = new Set<EffectDensityId>(['low', 'med', 'high']);
const VALID_BACKDROPS = new Set<MlbbBackdropType>(['arena', 'upload', 'clip']);

function clampNum(val: unknown, min: number, max: number, fallback: number): number {
  const n = typeof val === 'number' && Number.isFinite(val) ? val : fallback;
  return Math.min(max, Math.max(min, n));
}

function scheduleAutosave(config: MlbbCardConfig) {
  if (mlbbAutosaveTimer) clearTimeout(mlbbAutosaveTimer);
  mlbbAutosaveTimer = setTimeout(async () => {
    await saveActiveMlbbDraft(config);
  }, 300);
}

function sanitizeMlbbConfig(draft: Partial<MlbbCardConfig>): MlbbCardConfig {
  const defaults = createDefaultMlbbConfig();
  const heroesRaw = Array.isArray(draft.mainHeroes) ? draft.mainHeroes : defaults.mainHeroes;
  const mainHeroes: [string, string, string] = [
    typeof heroesRaw[0] === 'string' ? heroesRaw[0].slice(0, 24) : defaults.mainHeroes[0],
    typeof heroesRaw[1] === 'string' ? heroesRaw[1].slice(0, 24) : defaults.mainHeroes[1],
    typeof heroesRaw[2] === 'string' ? heroesRaw[2].slice(0, 24) : defaults.mainHeroes[2],
  ];

  const baseMembers = createDefaultSquadMembers();
  const membersRaw = Array.isArray(draft.squadMembers) ? draft.squadMembers : baseMembers;
  const squadMembers: MlbbSquadMember[] = baseMembers.map((fallback, i) => {
    const m = membersRaw[i];
    if (!m || typeof m !== 'object') return fallback;
    return {
      id: typeof m.id === 'string' ? m.id : fallback.id,
      role:
        typeof m.role === 'string' && m.role in MLBB_ROLE_META
          ? (m.role as MlbbRoleId)
          : fallback.role,
      ign: typeof m.ign === 'string' ? m.ign.slice(0, 32) : fallback.ign,
      hero: typeof m.hero === 'string' ? m.hero.slice(0, 24) : fallback.hero,
      rank: typeof m.rank === 'string' ? m.rank.slice(0, 24) : fallback.rank,
    };
  });

  return {
    ...defaults,
    ...draft,
    game: 'mlbb',
    ign: typeof draft.ign === 'string' ? draft.ign.slice(0, 36) : defaults.ign,
    uid: typeof draft.uid === 'string' ? draft.uid.slice(0, 20) : defaults.uid,
    zoneId: typeof draft.zoneId === 'string' ? draft.zoneId.slice(0, 10) : defaults.zoneId,
    squadTag: typeof draft.squadTag === 'string' ? draft.squadTag.slice(0, 12) : defaults.squadTag,
    serverRegion:
      typeof draft.serverRegion === 'string'
        ? draft.serverRegion.slice(0, 12)
        : defaults.serverRegion,
    tagline: typeof draft.tagline === 'string' ? draft.tagline.slice(0, 100) : defaults.tagline,
    rank:
      typeof draft.rank === 'string' && draft.rank in MLBB_RANK_META
        ? (draft.rank as MlbbRankId)
        : defaults.rank,
    stars: Math.round(clampNum(draft.stars, 0, 9999, defaults.stars)),
    primaryRole:
      typeof draft.primaryRole === 'string' && draft.primaryRole in MLBB_ROLE_META
        ? (draft.primaryRole as MlbbRoleId)
        : defaults.primaryRole,
    secondaryRole:
      typeof draft.secondaryRole === 'string' && draft.secondaryRole in MLBB_ROLE_META
        ? (draft.secondaryRole as MlbbRoleId)
        : defaults.secondaryRole,
    lfTag:
      typeof draft.lfTag === 'string' && draft.lfTag in MLBB_LF_META
        ? (draft.lfTag as MlbbLfTagId)
        : defaults.lfTag,
    mainHeroes,
    stats: {
      winRate:
        typeof draft.stats?.winRate === 'string'
          ? draft.stats.winRate.slice(0, 16)
          : defaults.stats.winRate,
      matches:
        typeof draft.stats?.matches === 'string'
          ? draft.stats.matches.slice(0, 16)
          : defaults.stats.matches,
      peakStars:
        typeof draft.stats?.peakStars === 'string'
          ? draft.stats.peakStars.slice(0, 16)
          : defaults.stats.peakStars,
      mvpRate:
        typeof draft.stats?.mvpRate === 'string'
          ? draft.stats.mvpRate.slice(0, 16)
          : defaults.stats.mvpRate,
    },
    highlightTitle:
      typeof draft.highlightTitle === 'string'
        ? draft.highlightTitle.slice(0, 64)
        : defaults.highlightTitle,
    highlightSubtitle:
      typeof draft.highlightSubtitle === 'string'
        ? draft.highlightSubtitle.slice(0, 80)
        : defaults.highlightSubtitle,
    highlightBadge:
      typeof draft.highlightBadge === 'string'
        ? draft.highlightBadge.slice(0, 20)
        : defaults.highlightBadge,
    squadSize: draft.squadSize === 2 || draft.squadSize === 3 || draft.squadSize === 5 ? draft.squadSize : 5,
    squadName:
      typeof draft.squadName === 'string' ? draft.squadName.slice(0, 36) : defaults.squadName,
    squadMembers,
    layout: VALID_LAYOUTS.has(draft.layout as MlbbLayoutId)
      ? (draft.layout as MlbbLayoutId)
      : defaults.layout,
    aspectRatio:
      typeof draft.aspectRatio === 'string' && draft.aspectRatio in ASPECT_DIMENSIONS
        ? (draft.aspectRatio as AspectRatioId)
        : defaults.aspectRatio,
    cardPosition: VALID_POSITIONS.has(draft.cardPosition as CardPositionId)
      ? (draft.cardPosition as CardPositionId)
      : defaults.cardPosition,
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
    effect: VALID_EFFECTS.has(draft.effect as EffectTypeId)
      ? (draft.effect as EffectTypeId)
      : defaults.effect,
    effectDensity: VALID_DENSITIES.has(draft.effectDensity as EffectDensityId)
      ? (draft.effectDensity as EffectDensityId)
      : defaults.effectDensity,
    exportFps: (draft.exportFps === 60 ? 60 : 30) as ExportFps,
    backdropType: VALID_BACKDROPS.has(draft.backdropType as MlbbBackdropType)
      ? (draft.backdropType as MlbbBackdropType)
      : defaults.backdropType,
    backdropFocalX: clampNum(draft.backdropFocalX, 0, 1, defaults.backdropFocalX),
    backdropFocalY: clampNum(draft.backdropFocalY, 0, 1, defaults.backdropFocalY),
    scrimStrength: clampNum(draft.scrimStrength, 0.2, 0.88, defaults.scrimStrength),
    heroCutout: {
      blobId: draft.heroCutout?.blobId ?? null,
      scale: clampNum(draft.heroCutout?.scale, 0.55, 1.75, defaults.heroCutout.scale),
      offsetX: clampNum(draft.heroCutout?.offsetX, -0.4, 0.4, defaults.heroCutout.offsetX),
      offsetY: clampNum(draft.heroCutout?.offsetY, -0.4, 0.4, defaults.heroCutout.offsetY),
      flipX: Boolean(draft.heroCutout?.flipX),
      dropShadow: draft.heroCutout?.dropShadow ?? true,
    },
    clip: {
      ...defaults.clip,
      ...(draft.clip ?? {}),
    },
  };
}

async function hydrateMlbbMedia(
  config: MlbbCardConfig,
  prev: {
    avatarUrl: string | null;
    uploadedBackdropUrl: string | null;
    heroCutoutUrl: string | null;
    clipObjectUrl: string | null;
  }
) {
  if (prev.avatarUrl) {
    evictCanvasImage(prev.avatarUrl);
    URL.revokeObjectURL(prev.avatarUrl);
  }
  if (prev.uploadedBackdropUrl) {
    evictCanvasImage(prev.uploadedBackdropUrl);
    URL.revokeObjectURL(prev.uploadedBackdropUrl);
  }
  if (prev.heroCutoutUrl) {
    evictCanvasImage(prev.heroCutoutUrl);
    URL.revokeObjectURL(prev.heroCutoutUrl);
  }
  if (prev.clipObjectUrl) {
    URL.revokeObjectURL(prev.clipObjectUrl);
  }

  let avatarUrl: string | null = null;
  let uploadedBackdropUrl: string | null = null;
  let heroCutoutUrl: string | null = null;
  let heroCutoutBlob: Blob | null = null;
  let clipObjectUrl: string | null = null;
  let clipBlob: Blob | null = null;

  if (config.avatarBlobId) {
    const rec = await getMediaBlob(config.avatarBlobId);
    if (rec?.blob) avatarUrl = URL.createObjectURL(rec.blob);
  }
  if (config.uploadedBackdropBlobId) {
    const rec = await getMediaBlob(config.uploadedBackdropBlobId);
    if (rec?.blob) uploadedBackdropUrl = URL.createObjectURL(rec.blob);
  }
  if (config.heroCutout.blobId) {
    const rec = await getMediaBlob(config.heroCutout.blobId);
    if (rec?.blob) {
      heroCutoutBlob = rec.blob;
      heroCutoutUrl = URL.createObjectURL(rec.blob);
    }
  }
  if (config.clip.blobId) {
    const rec = await getMediaBlob(config.clip.blobId);
    if (rec?.blob) {
      clipBlob = rec.blob;
      clipObjectUrl = URL.createObjectURL(rec.blob);
    }
  }

  return {
    avatarUrl,
    uploadedBackdropUrl,
    heroCutoutUrl,
    heroCutoutBlob,
    clipObjectUrl,
    clipBlob,
  };
}

function tryReadMlbbHashConfig(): MlbbCardConfig | null {
  if (typeof window === 'undefined') return null;
  const hash = window.location.hash;
  if (!hash.startsWith('#m=')) return null;
  try {
    const json = LZString.decompressFromEncodedURIComponent(hash.slice(3));
    if (!json) return null;
    const parsed = JSON.parse(json) as Partial<MlbbCardConfig>;
    return sanitizeMlbbConfig({
      ...parsed,
      uploadedBackdropBlobId: null,
      avatarBlobId: null,
      backdropType: 'arena',
      heroCutout: {
        ...createDefaultMlbbConfig().heroCutout,
        ...(parsed.heroCutout ?? {}),
        blobId: null,
      },
      clip: createDefaultMlbbConfig().clip,
    });
  } catch {
    return null;
  }
}

export const useMlbbStore = create<MlbbStore>((set, get) => ({
  config: createDefaultMlbbConfig(),
  past: [],
  future: [],
  hydrated: false,
  savedSlots: [],
  avatarUrl: null,
  uploadedBackdropUrl: null,
  heroCutoutUrl: null,
  heroCutoutBlob: null,
  clipObjectUrl: null,
  clipBlob: null,

  hydrate: async () => {
    if (get().hydrated) return;

    const shared = tryReadMlbbHashConfig();
    const draft = shared ?? (await loadActiveMlbbDraft()) ?? createDefaultMlbbConfig();
    const slots = await listMlbbSavedSlots();

    const merged = sanitizeMlbbConfig(draft);
    const media = await hydrateMlbbMedia(merged, get());

    if (merged.backdropType === 'upload' && !media.uploadedBackdropUrl) {
      merged.backdropType = 'arena';
    }
    if (merged.backdropType === 'clip' && !media.clipObjectUrl) {
      merged.backdropType = 'arena';
    }

    set({
      config: merged,
      savedSlots: slots,
      ...media,
      hydrated: true,
    });

    if (shared) {
      await saveActiveMlbbDraft(merged);
      if (typeof window !== 'undefined' && window.location.hash.startsWith('#m=')) {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      }
    }
  },

  updateConfig: (updater, recordHistory = true) => {
    const prev = get().config;
    const next = { ...updater(prev), game: 'mlbb' as const, updatedAt: Date.now() };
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

  updateSquadMember: (index, patch) => {
    get().updateConfig((prev) => {
      const nextMembers = prev.squadMembers.map((m, i) => (i === index ? { ...m, ...patch } : m));
      return { ...prev, squadMembers: nextMembers };
    });
  },

  uploadAvatar: async (file) => {
    const rec = await putMediaBlob('image', file, file.name);
    const old = get().avatarUrl;
    if (old) {
      evictCanvasImage(old);
      URL.revokeObjectURL(old);
    }
    set({ avatarUrl: URL.createObjectURL(rec.blob) });
    get().patchConfig({ avatarBlobId: rec.id });
    setTimeout(() => void pruneOrphanMediaBlobs(), 600);
  },

  clearAvatar: () => {
    const old = get().avatarUrl;
    if (old) {
      evictCanvasImage(old);
      URL.revokeObjectURL(old);
    }
    set({ avatarUrl: null });
    get().patchConfig({ avatarBlobId: null });
  },

  uploadBackdrop: async (file) => {
    const rec = await putMediaBlob('image', file, file.name);
    const old = get().uploadedBackdropUrl;
    if (old) {
      evictCanvasImage(old);
      URL.revokeObjectURL(old);
    }
    set({ uploadedBackdropUrl: URL.createObjectURL(rec.blob) });
    get().patchConfig({
      backdropType: 'upload',
      uploadedBackdropBlobId: rec.id,
      backdropFocalX: 0.5,
      backdropFocalY: 0.5,
    });
    setTimeout(() => void pruneOrphanMediaBlobs(), 600);
  },

  clearBackdrop: () => {
    const old = get().uploadedBackdropUrl;
    if (old) {
      evictCanvasImage(old);
      URL.revokeObjectURL(old);
    }
    set({ uploadedBackdropUrl: null });
    get().updateConfig((prev) => ({
      ...prev,
      backdropType: prev.clip.blobId ? 'clip' : 'arena',
      uploadedBackdropBlobId: null,
    }));
  },

  uploadHeroCutout: async (file, fileName) => {
    const rec = await putMediaBlob('image', file, fileName);
    const old = get().heroCutoutUrl;
    if (old) {
      evictCanvasImage(old);
      URL.revokeObjectURL(old);
    }
    set({
      heroCutoutUrl: URL.createObjectURL(rec.blob),
      heroCutoutBlob: rec.blob,
    });
    get().updateConfig((prev) => ({
      ...prev,
      cardPosition: prev.cardPosition === 'center' ? 'left' : prev.cardPosition,
      heroCutout: {
        ...prev.heroCutout,
        blobId: rec.id,
      },
    }));
    setTimeout(() => void pruneOrphanMediaBlobs(), 600);
  },

  clearHeroCutout: () => {
    const old = get().heroCutoutUrl;
    if (old) {
      evictCanvasImage(old);
      URL.revokeObjectURL(old);
    }
    set({ heroCutoutUrl: null, heroCutoutBlob: null });
    get().updateConfig((prev) => ({
      ...prev,
      heroCutout: {
        ...prev.heroCutout,
        blobId: null,
      },
    }));
  },

  uploadHighlightClip: async (file, duration) => {
    const rec = await putMediaBlob('video', file, file.name);
    const old = get().clipObjectUrl;
    if (old) URL.revokeObjectURL(old);
    const safeDuration = Math.max(1, duration);
    const defaultEnd = Math.min(safeDuration, 12);

    set({
      clipObjectUrl: URL.createObjectURL(rec.blob),
      clipBlob: rec.blob,
    });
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
    setTimeout(() => void pruneOrphanMediaBlobs(), 600);
  },

  clearHighlightClip: () => {
    const old = get().clipObjectUrl;
    if (old) URL.revokeObjectURL(old);
    set({ clipObjectUrl: null, clipBlob: null });
    get().updateConfig((prev) => ({
      ...prev,
      backdropType: prev.uploadedBackdropBlobId ? 'upload' : 'arena',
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
    const fresh = createDefaultMlbbConfig();
    const { avatarUrl, uploadedBackdropUrl, heroCutoutUrl, clipObjectUrl } = get();
    if (avatarUrl) {
      evictCanvasImage(avatarUrl);
      URL.revokeObjectURL(avatarUrl);
    }
    if (uploadedBackdropUrl) {
      evictCanvasImage(uploadedBackdropUrl);
      URL.revokeObjectURL(uploadedBackdropUrl);
    }
    if (heroCutoutUrl) {
      evictCanvasImage(heroCutoutUrl);
      URL.revokeObjectURL(heroCutoutUrl);
    }
    if (clipObjectUrl) URL.revokeObjectURL(clipObjectUrl);

    set((state) => ({
      config: fresh,
      past: [...state.past.slice(-(MAX_HISTORY - 1)), state.config],
      future: [],
      avatarUrl: null,
      uploadedBackdropUrl: null,
      heroCutoutUrl: null,
      heroCutoutBlob: null,
      clipObjectUrl: null,
      clipBlob: null,
    }));
    scheduleAutosave(fresh);
  },

  saveCurrentAsSlot: async (slotName) => {
    await saveMlbbNamedSlot(get().config, slotName);
    const slots = await listMlbbSavedSlots();
    set({ savedSlots: slots });
  },

  loadSlot: async (slotId) => {
    const slot = get().savedSlots.find((s) => s.id === slotId);
    if (!slot) return;
    const next = sanitizeMlbbConfig({ ...slot, updatedAt: Date.now() });
    const media = await hydrateMlbbMedia(next, get());
    set((state) => ({
      config: next,
      past: [...state.past.slice(-(MAX_HISTORY - 1)), state.config],
      future: [],
      ...media,
    }));
    scheduleAutosave(next);
  },

  removeSlot: async (slotId) => {
    await deleteSavedSlot(slotId);
    const slots = await listMlbbSavedSlots();
    set({ savedSlots: slots });
    void pruneOrphanMediaBlobs();
  },

  importBackupJson: async (raw) => {
    try {
      const parsed = JSON.parse(raw) as Partial<MlbbCardConfig>;
      if (!parsed || parsed.game !== 'mlbb') return false;
      const merged = sanitizeMlbbConfig({
        ...parsed,
        uploadedBackdropBlobId: null,
        avatarBlobId: null,
        backdropType: 'arena',
        heroCutout: {
          ...createDefaultMlbbConfig().heroCutout,
          ...(parsed.heroCutout ?? {}),
          blobId: null,
        },
        clip: createDefaultMlbbConfig().clip,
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
        avatarBlobId: null,
        heroCutout: { ...config.heroCutout, blobId: null },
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
      avatarBlobId: null,
      backdropType: 'arena' as const,
      heroCutout: { ...config.heroCutout, blobId: null },
      clip: { blobId: null, fileName: null, duration: 0, trimStart: 0, trimEnd: 0, muted: false },
    };
    const compressed = LZString.compressToEncodedURIComponent(JSON.stringify(lightweight));
    const base =
      typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : '';
    return `${base}#m=${compressed}`;
  },
}));
