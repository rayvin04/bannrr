import Dexie, { type Table } from 'dexie';
import type { SteamCardConfig } from '@/games/steam/types';

export interface StoredMediaBlob {
  id: string;
  kind: 'image' | 'video';
  mimeType: string;
  fileName: string;
  blob: Blob;
  createdAt: number;
}

class BannrrDatabase extends Dexie {
  slots!: Table<SteamCardConfig, string>;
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

export async function loadActiveSteamDraft(): Promise<SteamCardConfig | undefined> {
  try {
    return await db.slots.get(ACTIVE_STEAM_DRAFT_ID);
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

export async function listSavedSlots(): Promise<SteamCardConfig[]> {
  try {
    const all = await db.slots.orderBy('updatedAt').reverse().toArray();
    return all.filter((slot) => slot.id !== ACTIVE_STEAM_DRAFT_ID);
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

export async function deleteSavedSlot(id: string): Promise<void> {
  if (id === ACTIVE_STEAM_DRAFT_ID) return;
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
 * Deletes any media blobs no longer referenced by active draft or saved slots.
 */
export async function pruneOrphanMediaBlobs(): Promise<number> {
  try {
    const allSlots = await db.slots.toArray();
    const referenced = new Set<string>();
    for (const s of allSlots) {
      if (s.uploadedBackdropBlobId) referenced.add(s.uploadedBackdropBlobId);
      if (s.customShowcase?.imageBlobId) referenced.add(s.customShowcase.imageBlobId);
      if (s.clip?.blobId) referenced.add(s.clip.blobId);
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
