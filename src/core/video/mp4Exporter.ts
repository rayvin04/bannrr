'use client';

import {
  AudioBufferSource,
  BufferTarget,
  CanvasSource,
  Mp4OutputFormat,
  Output,
  QUALITY_HIGH,
} from 'mediabunny';
import { ASPECT_DIMENSIONS, type SteamCardConfig } from '@/games/steam/types';
import { renderSteamCard, type SteamRenderAssets } from '@/games/steam/renderer';
import type { MlbbCardConfig } from '@/games/mlbb/types';
import { renderMlbbCard, type MlbbRenderAssets } from '@/games/mlbb/renderer';

export interface Mp4ExportOptions {
  config: SteamCardConfig;
  assets: SteamRenderAssets;
  clipBlob: Blob | null;
  clipObjectUrl: string | null;
  fps?: number;
  onProgress?: (percent: number, stage: string) => void;
}

export interface MlbbMp4ExportOptions {
  config: MlbbCardConfig;
  assets: MlbbRenderAssets;
  clipBlob: Blob | null;
  clipObjectUrl: string | null;
  fps?: number;
  onProgress?: (percent: number, stage: string) => void;
}

export interface Mp4ExportResult {
  blob: Blob;
  mimeType: string;
  extension: 'mp4' | 'webm';
}

function seekVideo(video: HTMLVideoElement, time: number): Promise<void> {
  return new Promise((resolve) => {
    const clamped = Math.max(0, Math.min(time, Math.max(0, (video.duration || time) - 0.01)));
    if (Math.abs(video.currentTime - clamped) < 0.005) {
      resolve();
      return;
    }
    const onSeeked = () => {
      video.removeEventListener('seeked', onSeeked);
      resolve();
    };
    video.addEventListener('seeked', onSeeked, { once: true });
    video.currentTime = clamped;
  });
}

async function createHiddenVideo(src: string): Promise<HTMLVideoElement> {
  const video = document.createElement('video');
  video.src = src;
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.crossOrigin = 'anonymous';

  await new Promise<void>((resolve, reject) => {
    const onLoaded = () => {
      cleanup();
      resolve();
    };
    const onErr = () => {
      cleanup();
      reject(new Error('Failed to load clip for export'));
    };
    const cleanup = () => {
      video.removeEventListener('loadeddata', onLoaded);
      video.removeEventListener('error', onErr);
    };
    video.addEventListener('loadeddata', onLoaded);
    video.addEventListener('error', onErr);
    video.load();
  });

  return video;
}

async function extractTrimmedAudioBuffer(
  blob: Blob,
  trimStart: number,
  trimEnd: number
): Promise<AudioBuffer | null> {
  if (typeof AudioContext === 'undefined') return null;
  const audioCtx = new AudioContext();
  try {
    const arrayBuffer = await blob.arrayBuffer();
    const decoded = await audioCtx.decodeAudioData(arrayBuffer.slice(0));
    const sampleRate = decoded.sampleRate;
    const startSample = Math.max(0, Math.floor(trimStart * sampleRate));
    const endSample = Math.min(decoded.length, Math.floor(trimEnd * sampleRate));
    const frameCount = endSample - startSample;
    if (frameCount <= 0) return null;

    const sliced = audioCtx.createBuffer(decoded.numberOfChannels, frameCount, sampleRate);
    for (let ch = 0; ch < decoded.numberOfChannels; ch++) {
      const channelData = decoded.getChannelData(ch).subarray(startSample, endSample);
      sliced.copyToChannel(channelData, ch, 0);
    }
    return sliced;
  } catch {
    // Video has no audio track or unsupported audio codec — continue silently
    return null;
  } finally {
    await audioCtx.close().catch(() => undefined);
  }
}

function supportsWebCodecsAvc(): boolean {
  return typeof window !== 'undefined' && typeof window.VideoEncoder !== 'undefined';
}

export async function exportSteamCardMp4(options: Mp4ExportOptions): Promise<Mp4ExportResult> {
  const { config, assets, clipBlob, clipObjectUrl, fps = 30, onProgress } = options;
  const { width, height } = ASPECT_DIMENSIONS[config.aspectRatio];

  // Ensure even dimensions for H.264 hardware encoders
  const encW = width % 2 === 0 ? width : width - 1;
  const encH = height % 2 === 0 ? height : height - 1;

  const hasClip = config.backdropType === 'clip' && Boolean(clipObjectUrl);
  const trimStart = hasClip ? Math.max(0, config.clip.trimStart) : 0;
  const rawClipDuration = hasClip
    ? Math.max(1, Math.min(15, config.clip.trimEnd - config.clip.trimStart))
    : 4;
  const durationSec = Math.max(1, rawClipDuration);

  const canvas = document.createElement('canvas');
  canvas.width = encW;
  canvas.height = encH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  let exportVideo: HTMLVideoElement | null = null;
  if (hasClip && clipObjectUrl) {
    onProgress?.(4, 'Loading gameplay clip');
    exportVideo = await createHiddenVideo(clipObjectUrl);
  }

  // Primary path: GPU-accelerated WebCodecs + Mediabunny MP4 (H.264 + AAC)
  if (supportsWebCodecsAvc()) {
    try {
      const target = new BufferTarget();
      const output = new Output({
        format: new Mp4OutputFormat({ fastStart: 'in-memory' }),
        target,
      });

      const videoSource = new CanvasSource(canvas, {
        codec: 'avc',
        bitrate: QUALITY_HIGH,
      });
      output.addVideoTrack(videoSource, { frameRate: fps });

      let trimmedAudio: AudioBuffer | null = null;
      let audioSource: AudioBufferSource | null = null;

      if (hasClip && clipBlob && !config.clip.muted && typeof window.AudioEncoder !== 'undefined') {
        onProgress?.(10, 'Preparing clip audio');
        trimmedAudio = await extractTrimmedAudioBuffer(clipBlob, trimStart, trimStart + durationSec);
        if (trimmedAudio) {
          audioSource = new AudioBufferSource({
            codec: 'aac',
            bitrate: QUALITY_HIGH,
          });
          output.addAudioTrack(audioSource);
        }
      }

      await output.start();

      if (audioSource && trimmedAudio) {
        await audioSource.add(trimmedAudio);
        audioSource.close();
      }

      const totalFrames = Math.max(1, Math.round(durationSec * fps));
      const frameDuration = 1 / fps;

      for (let i = 0; i < totalFrames; i++) {
        const t = i / fps;
        if (exportVideo) {
          await seekVideo(exportVideo, trimStart + t);
          renderSteamCard(ctx, config, assets, exportVideo, t);
        } else {
          // Smooth animated loop with deterministic effects & subtle focal drift
          const drift = Math.sin((t / durationSec) * Math.PI * 2) * 0.018;
          const animatedConfig: SteamCardConfig = {
            ...config,
            backdropFocalX: Math.min(1, Math.max(0, config.backdropFocalX + drift)),
          };
          renderSteamCard(ctx, animatedConfig, assets, null, t);
        }

        await videoSource.add(t, frameDuration);
        const pct = Math.round(14 + ((i + 1) / totalFrames) * 80);
        onProgress?.(pct, `Encoding ${i + 1} / ${totalFrames}`);
      }

      videoSource.close();
      onProgress?.(96, 'Finalizing MP4');
      await output.finalize();

      const buffer = target.buffer;
      if (!buffer) throw new Error('Empty MP4 buffer');

      onProgress?.(100, 'Ready');
      return {
        blob: new Blob([buffer], { type: 'video/mp4' }),
        mimeType: 'video/mp4',
        extension: 'mp4',
      };
    } catch (err) {
      console.warn('WebCodecs/Mediabunny path fell back to MediaRecorder:', err);
    }
  }

  // Fallback path (e.g., Firefox without WebCodecs AVC): real-time MediaRecorder
  onProgress?.(12, 'Recording fallback video');
  const stream = canvas.captureStream(fps);
  const preferredMime = MediaRecorder.isTypeSupported('video/mp4')
    ? 'video/mp4'
    : MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
      ? 'video/webm;codecs=vp9'
      : 'video/webm';

  const recorder = new MediaRecorder(stream, {
    mimeType: preferredMime,
    videoBitsPerSecond: 6_000_000,
  });

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };

  const done = new Promise<Blob>((resolve) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: preferredMime }));
  });

  recorder.start();
  const totalFrames = Math.max(1, Math.round(durationSec * fps));
  for (let i = 0; i < totalFrames; i++) {
    const t = i / fps;
    if (exportVideo) {
      await seekVideo(exportVideo, trimStart + t);
      renderSteamCard(ctx, config, assets, exportVideo, t);
    } else {
      renderSteamCard(ctx, config, assets, null, t);
    }
    onProgress?.(Math.round(15 + ((i + 1) / totalFrames) * 80), `Recording ${i + 1} / ${totalFrames}`);
    await new Promise((r) => setTimeout(r, Math.round(1000 / fps)));
  }

  recorder.stop();
  const blob = await done;
  onProgress?.(100, 'Ready');
  return {
    blob,
    mimeType: preferredMime,
    extension: preferredMime.includes('mp4') ? 'mp4' : 'webm',
  };
}

export async function exportMlbbCardMp4(options: MlbbMp4ExportOptions): Promise<Mp4ExportResult> {
  const { config, assets, clipBlob, clipObjectUrl, fps = 30, onProgress } = options;
  const { width, height } = ASPECT_DIMENSIONS[config.aspectRatio];

  const encW = width % 2 === 0 ? width : width - 1;
  const encH = height % 2 === 0 ? height : height - 1;

  const hasClip = config.backdropType === 'clip' && Boolean(clipObjectUrl);
  const trimStart = hasClip ? Math.max(0, config.clip.trimStart) : 0;
  const rawClipDuration = hasClip
    ? Math.max(1, Math.min(15, config.clip.trimEnd - config.clip.trimStart))
    : 4;
  const durationSec = Math.max(1, rawClipDuration);

  const canvas = document.createElement('canvas');
  canvas.width = encW;
  canvas.height = encH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  let exportVideo: HTMLVideoElement | null = null;
  if (hasClip && clipObjectUrl) {
    onProgress?.(4, 'Loading gameplay clip');
    exportVideo = await createHiddenVideo(clipObjectUrl);
  }

  if (supportsWebCodecsAvc()) {
    try {
      const target = new BufferTarget();
      const output = new Output({
        format: new Mp4OutputFormat({ fastStart: 'in-memory' }),
        target,
      });

      const videoSource = new CanvasSource(canvas, {
        codec: 'avc',
        bitrate: QUALITY_HIGH,
      });
      output.addVideoTrack(videoSource, { frameRate: fps });

      let trimmedAudio: AudioBuffer | null = null;
      let audioSource: AudioBufferSource | null = null;

      if (hasClip && clipBlob && !config.clip.muted && typeof window.AudioEncoder !== 'undefined') {
        onProgress?.(10, 'Preparing clip audio');
        trimmedAudio = await extractTrimmedAudioBuffer(clipBlob, trimStart, trimStart + durationSec);
        if (trimmedAudio) {
          audioSource = new AudioBufferSource({
            codec: 'aac',
            bitrate: QUALITY_HIGH,
          });
          output.addAudioTrack(audioSource);
        }
      }

      await output.start();

      if (audioSource && trimmedAudio) {
        await audioSource.add(trimmedAudio);
        audioSource.close();
      }

      const totalFrames = Math.max(1, Math.round(durationSec * fps));
      const frameDuration = 1 / fps;

      for (let i = 0; i < totalFrames; i++) {
        const t = i / fps;
        if (exportVideo) {
          await seekVideo(exportVideo, trimStart + t);
          renderMlbbCard(ctx, config, assets, exportVideo, t);
        } else {
          renderMlbbCard(ctx, config, assets, null, t);
        }

        await videoSource.add(t, frameDuration);
        const pct = Math.round(14 + ((i + 1) / totalFrames) * 80);
        onProgress?.(pct, `Encoding ${i + 1} / ${totalFrames}`);
      }

      videoSource.close();
      onProgress?.(96, 'Finalizing MP4');
      await output.finalize();

      const buffer = target.buffer;
      if (!buffer) throw new Error('Empty MP4 buffer');

      onProgress?.(100, 'Ready');
      return {
        blob: new Blob([buffer], { type: 'video/mp4' }),
        mimeType: 'video/mp4',
        extension: 'mp4',
      };
    } catch (err) {
      console.warn('MLBB WebCodecs/Mediabunny path fell back to MediaRecorder:', err);
    }
  }

  onProgress?.(12, 'Recording fallback video');
  const stream = canvas.captureStream(fps);
  const preferredMime = MediaRecorder.isTypeSupported('video/mp4')
    ? 'video/mp4'
    : MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
      ? 'video/webm;codecs=vp9'
      : 'video/webm';

  const recorder = new MediaRecorder(stream, {
    mimeType: preferredMime,
    videoBitsPerSecond: 6_000_000,
  });

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };

  const done = new Promise<Blob>((resolve) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: preferredMime }));
  });

  recorder.start();
  const totalFrames = Math.max(1, Math.round(durationSec * fps));
  for (let i = 0; i < totalFrames; i++) {
    const t = i / fps;
    if (exportVideo) {
      await seekVideo(exportVideo, trimStart + t);
      renderMlbbCard(ctx, config, assets, exportVideo, t);
    } else {
      renderMlbbCard(ctx, config, assets, null, t);
    }
    onProgress?.(Math.round(15 + ((i + 1) / totalFrames) * 80), `Recording ${i + 1} / ${totalFrames}`);
    await new Promise((r) => setTimeout(r, Math.round(1000 / fps)));
  }

  recorder.stop();
  const blob = await done;
  onProgress?.(100, 'Ready');
  return {
    blob,
    mimeType: preferredMime,
    extension: preferredMime.includes('mp4') ? 'mp4' : 'webm',
  };
}
