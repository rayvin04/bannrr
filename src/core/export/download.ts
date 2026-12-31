'use client';

import { ASPECT_DIMENSIONS, type SteamCardConfig } from '@/games/steam/types';
import { renderSteamCard, type SteamRenderAssets } from '@/games/steam/renderer';
import type { MlbbCardConfig } from '@/games/mlbb/types';
import { renderMlbbCard, type MlbbRenderAssets } from '@/games/mlbb/renderer';
import { embedSceneInPng } from './pngMetadata';

export function isInAppBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /FBAN|FBAV|Instagram|TikTok|Bytedance|Line\/|Discord/i.test(ua);
}

export function slugifyFilename(name: string): string {
  const clean = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 36);
  return clean || 'steam-card';
}

export async function renderSteamCardToPng(
  config: SteamCardConfig,
  assets: SteamRenderAssets,
  videoElement?: HTMLVideoElement | null
): Promise<{ blob: Blob; dataUrl: string }> {
  const { width, height } = ASPECT_DIMENSIONS[config.aspectRatio];
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not initialize PNG export canvas');

  renderSteamCard(ctx, config, assets, videoElement, 0);

  const rawBlob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (b) resolve(b);
        else reject(new Error('PNG export failed'));
      },
      'image/png',
      1
    );
  });

  // Embed lightweight editable Bannrr scene metadata inside the PNG
  const sceneJson = JSON.stringify({
    ...config,
    uploadedBackdropBlobId: null,
    backdropType: 'steam',
    customShowcase: { ...config.customShowcase, imageBlobId: null },
    clip: { ...config.clip, blobId: null, fileName: null },
  });
  const blob = await embedSceneInPng(rawBlob, sceneJson);
  const dataUrl = canvas.toDataURL('image/png');
  return { blob, dataUrl };
}

export async function renderMlbbCardToPng(
  config: MlbbCardConfig,
  assets: MlbbRenderAssets,
  videoElement?: HTMLVideoElement | null
): Promise<{ blob: Blob; dataUrl: string }> {
  const { width, height } = ASPECT_DIMENSIONS[config.aspectRatio];
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not initialize PNG export canvas');

  renderMlbbCard(ctx, config, assets, videoElement, 0);

  const rawBlob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (b) resolve(b);
        else reject(new Error('PNG export failed'));
      },
      'image/png',
      1
    );
  });

  const sceneJson = JSON.stringify({
    ...config,
    uploadedBackdropBlobId: null,
    avatarBlobId: null,
    backdropType: 'arena',
    heroCutout: { ...config.heroCutout, blobId: null },
    clip: { ...config.clip, blobId: null, fileName: null },
  });
  const blob = await embedSceneInPng(rawBlob, sceneJson);
  const dataUrl = canvas.toDataURL('image/png');
  return { blob, dataUrl };
}

export async function deliverExportFile(
  blob: Blob,
  filename: string
): Promise<'shared' | 'downloaded'> {
  const isTouchMobile =
    typeof window !== 'undefined' &&
    ('ontouchstart' in window || navigator.maxTouchPoints > 0) &&
    window.innerWidth < 900;

  if (isTouchMobile && typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      const file = new File([blob], filename, { type: blob.type });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: filename,
        });
        return 'shared';
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return 'shared';
      }
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return 'downloaded';
}
