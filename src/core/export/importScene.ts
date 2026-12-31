'use client';

import { useStudioStore } from '@/core/state/useStudioStore';
import { useMlbbStore } from '@/core/state/useMlbbStore';

/**
 * Inspects a Bannrr JSON payload (from an Editable PNG or .bannrr.json backup),
 * loads it into the matching studio store, and switches activeGame automatically.
 */
export async function importAnyBannrrScene(
  rawJson: string
): Promise<'steam' | 'mlbb' | null> {
  try {
    const parsed = JSON.parse(rawJson) as { game?: string; profile?: unknown };
    if (!parsed || typeof parsed !== 'object') return null;

    if (parsed.game === 'mlbb') {
      const ok = await useMlbbStore.getState().importBackupJson(rawJson);
      if (ok) {
        useStudioStore.getState().setActiveGame('mlbb');
        return 'mlbb';
      }
      return null;
    }

    if (parsed.profile) {
      const ok = await useStudioStore.getState().importBackupJson(rawJson);
      if (ok) {
        useStudioStore.getState().setActiveGame('steam');
        return 'steam';
      }
      return null;
    }

    return null;
  } catch {
    return null;
  }
}
