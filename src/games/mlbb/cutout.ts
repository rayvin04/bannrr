'use client';

type RemoveBgFn = (
  source: Blob | File,
  config?: {
    output?: { format?: string; quality?: number };
    progress?: (key: string, current: number, total: number) => void;
  }
) => Promise<Blob>;

/**
 * 100% client-side AI background removal loaded dynamically in the browser
 * ONLY when the user clicks "Remove BG" — keeps initial page & Worker bundles
 * completely free of 23+ MB ONNX WASM payloads.
 */
export async function removeHeroBackgroundClient(
  source: Blob | File,
  onProgress?: (percent: number, stage: string) => void
): Promise<Blob> {
  if (typeof window === 'undefined') {
    throw new Error('Background removal runs only in the browser');
  }

  onProgress?.(6, 'Loading AI model');
  const cdnUrl = 'https://esm.sh/@imgly/background-removal@1.7.0';
  const mod = (await import(/* @vite-ignore */ cdnUrl)) as {
    removeBackground?: RemoveBgFn;
    default?: RemoveBgFn;
  };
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
