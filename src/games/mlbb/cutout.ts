'use client';

/**
 * 100% client-side AI background removal powered by @imgly/background-removal.
 * Dynamically imported ONLY when the user invokes "Remove BG" so initial page
 * bundle size stays completely unaffected.
 */
export async function removeHeroBackgroundClient(
  source: Blob | File,
  onProgress?: (percent: number, stage: string) => void
): Promise<Blob> {
  onProgress?.(6, 'Loading AI model');
  const mod = await import('@imgly/background-removal');
  const removeBackground = mod.removeBackground ?? mod.default;
  if (typeof removeBackground !== 'function') {
    throw new Error('Background removal engine unavailable');
  }

  const result = await removeBackground(source, {
    output: {
      format: 'image/png',
      quality: 0.95,
    },
    progress: (key: string, current: number, total: number) => {
      if (!onProgress) return;
      const ratio = total > 0 ? Math.min(1, Math.max(0, current / total)) : 0;
      const isFetch = key.toLowerCase().includes('fetch');
      const pct = isFetch
        ? Math.round(8 + ratio * 54)
        : Math.round(62 + ratio * 34);
      onProgress(pct, isFetch ? 'Downloading model' : 'Cutting out hero');
    },
  });

  onProgress?.(100, 'Cutout ready');
  return result;
}
