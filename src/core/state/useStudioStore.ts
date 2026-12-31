'use client';

import { create } from 'zustand';
import LZString from 'lz-string';
import {
  CURATED_BACKDROPS,
  createDefaultSteamConfig,
  type SteamCardConfig,
  type SteamProfileData,
} from '@/games/steam/types';
import {
  deleteSavedSlot,
  getMediaBlob,
  listSavedSlots,
  loadActiveSteamDraft,
  putMediaBlob,
  saveActiveSteamDraft,
  saveNamedSlot,
} from '@/core/db/dexie';

const MAX_HISTORY = 30;
let autosaveTimer: ReturnType<typeof setTimeout> | null = null;

interface StudioStore {
  config: SteamCardConfig;
  past: SteamCardConfig[];
  future: SteamCardConfig[];
  hydrated: boolean;
  saveStatus: 'idle' | 'saving' | 'saved';
  savedSlots: SteamCardConfig[];
  uploadedBackdropUrl: string | null;
  clipObjectUrl: string | null;
  clipBlob: Blob | null;

  hydrate: () => Promise<void>;
  updateConfig: (updater: (prev: SteamCardConfig) => SteamCardConfig, recordHistory?: boolean) => void;
  patchConfig: (partial: Partial<SteamCardConfig>, recordHistory?: boolean) => void;
  applySteamProfile: (profile: SteamProfileData) => void;
  selectCuratedBackdrop: (backdropId: string) => void;
  uploadCustomBackdrop: (file: File) => Promise<void>;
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

function scheduleAutosave(config: SteamCardConfig, set: (partial: Partial<StudioStore>) => void) {
  set({ saveStatus: 'saving' });
  if (autosaveTimer) clearTimeout(autosaveTimer);
  autosaveTimer = setTimeout(async () => {
    await saveActiveSteamDraft(config);
    set({ saveStatus: 'saved' });
  }, 300);
}

async function hydrateMediaUrls(
  config: SteamCardConfig,
  currentBackdropUrl: string | null,
  currentClipUrl: string | null
): Promise<{
  uploadedBackdropUrl: string | null;
  clipObjectUrl: string | null;
  clipBlob: Blob | null;
}> {
  let uploadedBackdropUrl: string | null = null;
  let clipObjectUrl: string | null = null;
  let clipBlob: Blob | null = null;

  if (currentBackdropUrl) URL.revokeObjectURL(currentBackdropUrl);
  if (currentClipUrl) URL.revokeObjectURL(currentClipUrl);

  if (config.uploadedBackdropBlobId) {
    const rec = await getMediaBlob(config.uploadedBackdropBlobId);
    if (rec?.blob) {
      uploadedBackdropUrl = URL.createObjectURL(rec.blob);
    }
  }

  if (config.clip.blobId) {
    const rec = await getMediaBlob(config.clip.blobId);
    if (rec?.blob) {
      clipBlob = rec.blob;
      clipObjectUrl = URL.createObjectURL(rec.blob);
    }
  }

  return { uploadedBackdropUrl, clipObjectUrl, clipBlob };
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
    return {
      ...createDefaultSteamConfig(),
      ...parsed,
      uploadedBackdropBlobId: null,
      backdropType: parsed.backdropType === 'upload' || parsed.backdropType === 'clip' ? 'curated' : (parsed.backdropType ?? 'curated'),
      clip: {
        blobId: null,
        fileName: null,
        duration: 0,
        trimStart: 0,
        trimEnd: 0,
        muted: false,
        highlightTag: parsed.clip?.highlightTag ?? 'HIGHLIGHT',
      },
    };
  } catch {
    return null;
  }
}

export const useStudioStore = create<StudioStore>((set, get) => ({
  config: createDefaultSteamConfig(),
  past: [],
  future: [],
  hydrated: false,
  saveStatus: 'idle',
  savedSlots: [],
  uploadedBackdropUrl: null,
  clipObjectUrl: null,
  clipBlob: null,

  hydrate: async () => {
    if (get().hydrated) return;

    const shared = tryReadHashConfig();
    const draft = shared ?? (await loadActiveSteamDraft()) ?? createDefaultSteamConfig();
    const slots = await listSavedSlots();

    // Ensure defaults for any newly added fields across versions
    const merged: SteamCardConfig = {
      ...createDefaultSteamConfig(),
      ...draft,
      clip: {
        ...createDefaultSteamConfig().clip,
        ...(draft.clip ?? {}),
      },
    };

    const media = await hydrateMediaUrls(merged, get().uploadedBackdropUrl, get().clipObjectUrl);

    // If a blob was missing from IndexedDB (e.g. cleared storage), fall back cleanly to curated backdrop
    if (merged.backdropType === 'upload' && !media.uploadedBackdropUrl) {
      merged.backdropType = 'curated';
    }
    if (merged.backdropType === 'clip' && !media.clipObjectUrl) {
      merged.backdropType = 'curated';
    }

    set({
      config: merged,
      savedSlots: slots,
      uploadedBackdropUrl: media.uploadedBackdropUrl,
      clipObjectUrl: media.clipObjectUrl,
      clipBlob: media.clipBlob,
      hydrated: true,
      saveStatus: 'saved',
    });

    if (shared) {
      await saveActiveSteamDraft(merged);
    }
  },

  updateConfig: (updater, recordHistory = true) => {
    const prev = get().config;
    const next = { ...updater(prev), updatedAt: Date.now() };
    set((state) => ({
      config: next,
      past: recordHistory ? [...state.past.slice(-(MAX_HISTORY - 1)), prev] : state.past,
      future: recordHistory ? [] : state.future,
    }));
    scheduleAutosave(next, set);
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
      useManualGames: profile.isPrivateGames && prev.useManualGames,
      statusTag: profile.currentGame ? `Playing ${profile.currentGame}` : prev.statusTag,
    }));
  },

  selectCuratedBackdrop: (backdropId) => {
    const asset = CURATED_BACKDROPS.find((b) => b.id === backdropId);
    if (!asset) return;
    get().updateConfig((prev) => ({
      ...prev,
      backdropType: 'curated',
      curatedBackdropId: asset.id,
      backdropFocalX: asset.focalX,
      backdropFocalY: asset.focalY,
    }));
  },

  uploadCustomBackdrop: async (file) => {
    const rec = await putMediaBlob('image', file, file.name);
    const oldUrl = get().uploadedBackdropUrl;
    if (oldUrl) URL.revokeObjectURL(oldUrl);
    const nextUrl = URL.createObjectURL(rec.blob);
    set({ uploadedBackdropUrl: nextUrl });
    get().updateConfig((prev) => ({
      ...prev,
      backdropType: 'upload',
      uploadedBackdropBlobId: rec.id,
      backdropFocalX: 0.5,
      backdropFocalY: 0.5,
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
      backdropType: prev.uploadedBackdropBlobId ? 'upload' : 'curated',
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
    scheduleAutosave(previous, set);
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
    scheduleAutosave(next, set);
  },

  resetToDemo: () => {
    const fresh = createDefaultSteamConfig();
    const oldBg = get().uploadedBackdropUrl;
    const oldClip = get().clipObjectUrl;
    if (oldBg) URL.revokeObjectURL(oldBg);
    if (oldClip) URL.revokeObjectURL(oldClip);
    set((state) => ({
      config: fresh,
      past: [...state.past.slice(-(MAX_HISTORY - 1)), state.config],
      future: [],
      uploadedBackdropUrl: null,
      clipObjectUrl: null,
      clipBlob: null,
    }));
    scheduleAutosave(fresh, set);
  },

  saveCurrentAsSlot: async (slotName) => {
    await saveNamedSlot(get().config, slotName);
    const slots = await listSavedSlots();
    set({ savedSlots: slots });
  },

  loadSlot: async (slotId) => {
    const slot = get().savedSlots.find((s) => s.id === slotId);
    if (!slot) return;
    const media = await hydrateMediaUrls(slot, get().uploadedBackdropUrl, get().clipObjectUrl);
    const next: SteamCardConfig = { ...slot, updatedAt: Date.now() };
    set((state) => ({
      config: next,
      past: [...state.past.slice(-(MAX_HISTORY - 1)), state.config],
      future: [],
      uploadedBackdropUrl: media.uploadedBackdropUrl,
      clipObjectUrl: media.clipObjectUrl,
      clipBlob: media.clipBlob,
    }));
    scheduleAutosave(next, set);
  },

  removeSlot: async (slotId) => {
    await deleteSavedSlot(slotId);
    const slots = await listSavedSlots();
    set({ savedSlots: slots });
  },

  importBackupJson: async (raw) => {
    try {
      const parsed = JSON.parse(raw) as Partial<SteamCardConfig>;
      if (!parsed || !parsed.profile) return false;
      const merged: SteamCardConfig = {
        ...createDefaultSteamConfig(),
        ...parsed,
        uploadedBackdropBlobId: null,
        backdropType: parsed.backdropType === 'upload' || parsed.backdropType === 'clip' ? 'curated' : (parsed.backdropType ?? 'curated'),
        clip: {
          ...createDefaultSteamConfig().clip,
          ...(parsed.clip ?? {}),
          blobId: null,
          fileName: null,
          duration: 0,
          trimStart: 0,
          trimEnd: 0,
        },
      };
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
      backdropType: config.backdropType === 'upload' || config.backdropType === 'clip' ? 'curated' : config.backdropType,
      clip: { highlightTag: config.clip.highlightTag },
    };
    const compressed = LZString.compressToEncodedURIComponent(JSON.stringify(lightweight));
    const base = typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : '';
    return `${base}#b=${compressed}`;
  },
}));
