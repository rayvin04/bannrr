import Dexie, { type Table } from 'dexie';
import type { SteamCardConfig } from '@/games/steam/types';
import type { MlbbCardConfig } from '@/games/mlbb/types';

export type StoredCardSlot = SteamCardConfig | MlbbCardConfig;

export interface StoredMediaBlob {
  id: string;
  kind: 'image' | 'video';
  mimeType: string;
  fileName: string;
  blob: Blob;
  createdAt: number;
}

class BannrrDatabase extends Dexie {
  slots!: Table<StoredCardSlot, string>;
  media!: Table<StoredMediaBlob, string>;

  constructor() {
    super('bannrr-local-v1');
    this.version(1).stores({
      slots: 'id, updatedAt, slotName',
      media: 'id, kind, createdAt',
    });
  }
}

export const db = new BannrrDatabase();

export const ACTIVE_STEAM_DRAFT_ID = 'active-steam';
export const ACTIVE_MLBB_DRAFT_ID = 'active-mlbb';

function isMlbbSlot(slot: StoredCardSlot): slot is MlbbCardConfig {
  return (slot as MlbbCardConfig).game === 'mlbb';
}

export async function loadActiveSteamDraft(): Promise<SteamCardConfig | undefined> {
  try {
    const rec = await db.slots.get(ACTIVE_STEAM_DRAFT_ID);
    return rec && !isMlbbSlot(rec) ? rec : undefined;
  } catch {
    return undefined;
  }
}

export async function saveActiveSteamDraft(config: SteamCardConfig): Promise<void> {
  try {
    await db.slots.put({
      ...config,
      id: ACTIVE_STEAM_DRAFT_ID,
      updatedAt: Date.now(),
    });
  } catch (err) {
    console.warn('IndexedDB autosave skipped:', err);
  }
}

export async function loadActiveMlbbDraft(): Promise<MlbbCardConfig | undefined> {
  try {
    const rec = await db.slots.get(ACTIVE_MLBB_DRAFT_ID);
    return rec && isMlbbSlot(rec) ? rec : undefined;
  } catch {
    return undefined;
  }
}

export async function saveActiveMlbbDraft(config: MlbbCardConfig): Promise<void> {
  try {
    await db.slots.put({
      ...config,
      game: 'mlbb',
      id: ACTIVE_MLBB_DRAFT_ID,
      updatedAt: Date.now(),
    });
  } catch (err) {
    console.warn('IndexedDB MLBB autosave skipped:', err);
  }
}

export async function listSavedSlots(): Promise<SteamCardConfig[]> {
  try {
    const all = await db.slots.orderBy('updatedAt').reverse().toArray();
    return all.filter(
      (slot): slot is SteamCardConfig =>
        slot.id !== ACTIVE_STEAM_DRAFT_ID &&
        slot.id !== ACTIVE_MLBB_DRAFT_ID &&
        !isMlbbSlot(slot)
    );
  } catch {
    return [];
  }
}

export async function listMlbbSavedSlots(): Promise<MlbbCardConfig[]> {
  try {
    const all = await db.slots.orderBy('updatedAt').reverse().toArray();
    return all.filter(
      (slot): slot is MlbbCardConfig =>
        slot.id !== ACTIVE_STEAM_DRAFT_ID &&
        slot.id !== ACTIVE_MLBB_DRAFT_ID &&
        isMlbbSlot(slot)
    );
  } catch {
    return [];
  }
}

export async function saveNamedSlot(config: SteamCardConfig, slotName: string): Promise<SteamCardConfig> {
  const saved: SteamCardConfig = {
    ...config,
    id: `slot-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    slotName: slotName.trim() || 'Untitled Banner',
    updatedAt: Date.now(),
  };
  await db.slots.put(saved);
  return saved;
}

export async function saveMlbbNamedSlot(
  config: MlbbCardConfig,
  slotName: string
): Promise<MlbbCardConfig> {
  const saved: MlbbCardConfig = {
    ...config,
    game: 'mlbb',
    id: `mlbb-slot-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    slotName: slotName.trim() || 'Untitled MLBB Card',
    updatedAt: Date.now(),
  };
  await db.slots.put(saved);
  return saved;
}

export async function deleteSavedSlot(id: string): Promise<void> {
  if (id === ACTIVE_STEAM_DRAFT_ID || id === ACTIVE_MLBB_DRAFT_ID) return;
  await db.slots.delete(id);
}

export async function putMediaBlob(
  kind: 'image' | 'video',
  file: Blob,
  fileName: string
): Promise<StoredMediaBlob> {
  const record: StoredMediaBlob = {
    id: `${kind}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    kind,
    mimeType: file.type || (kind === 'video' ? 'video/mp4' : 'image/png'),
    fileName,
    blob: file,
    createdAt: Date.now(),
  };
  await db.media.put(record);
  return record;
}

export async function getMediaBlob(id: string): Promise<StoredMediaBlob | undefined> {
  try {
    return await db.media.get(id);
  } catch {
    return undefined;
  }
}

export async function deleteMediaBlob(id: string): Promise<void> {
  try {
    await db.media.delete(id);
  } catch {
    // ignore
  }
}

/**
 * Deletes any media blobs no longer referenced by active drafts or saved slots
 * across both Steam and MLBB studios.
 */
export async function pruneOrphanMediaBlobs(): Promise<number> {
  try {
    const allSlots = await db.slots.toArray();
    const referenced = new Set<string>();
    for (const s of allSlots) {
      if (isMlbbSlot(s)) {
        if (s.uploadedBackdropBlobId) referenced.add(s.uploadedBackdropBlobId);
        if (s.avatarBlobId) referenced.add(s.avatarBlobId);
        if (s.heroCutout?.blobId) referenced.add(s.heroCutout.blobId);
        if (s.clip?.blobId) referenced.add(s.clip.blobId);
      } else {
        if (s.uploadedBackdropBlobId) referenced.add(s.uploadedBackdropBlobId);
        if (s.customShowcase?.imageBlobId) referenced.add(s.customShowcase.imageBlobId);
        if (s.clip?.blobId) referenced.add(s.clip.blobId);
      }
    }

    const allMediaKeys = await db.media.toCollection().primaryKeys();
    const orphans = allMediaKeys.filter((id) => !referenced.has(id));
    if (orphans.length > 0) {
      await db.media.bulkDelete(orphans);
    }
    return orphans.length;
  } catch {
    return 0;
  }
}
