'use client';

import { useEffect, useRef, useState } from 'react';
import { Download, Film, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { useStudioStore } from '@/core/state/useStudioStore';
import { ASPECT_DIMENSIONS, type AspectRatioId } from './types';
import {
  preloadSteamRenderAssets,
  renderSteamCard,
  resolveActiveBackdropUrl,
  type SteamRenderAssets,
} from './renderer';

interface SteamStageProps {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  onOpenExport: () => void;
}

export function SteamStage({ videoRef, onOpenExport }: SteamStageProps) {
  const config = useStudioStore((s) => s.config);
  const uploadedBackdropUrl = useStudioStore((s) => s.uploadedBackdropUrl);
  const clipObjectUrl = useStudioStore((s) => s.clipObjectUrl);
  const patchConfig = useStudioStore((s) => s.patchConfig);
  const updateConfig = useStudioStore((s) => s.updateConfig);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const assetsRef = useRef<SteamRenderAssets | null>(null);
  const [assetsVersion, setAssetsVersion] = useState(0);
  const [clipPlaying, setClipPlaying] = useState(true);

  const dims = ASPECT_DIMENSIONS[config.aspectRatio];
  const hasClipActive = config.backdropType === 'clip' && Boolean(clipObjectUrl);
  const ambientBackdropUrl = resolveActiveBackdropUrl(config, uploadedBackdropUrl);

  // Preload all canvas images & QR immediately (and repaint once web fonts finish loading)
  useEffect(() => {
    let cancelled = false;

    async function load() {
      const loaded = await preloadSteamRenderAssets(config, uploadedBackdropUrl);
      if (!cancelled) {
        assetsRef.current = loaded;
        setAssetsVersion((v) => v + 1);
      }
      if (typeof document !== 'undefined' && document.fonts) {
        await document.fonts.ready.catch(() => undefined);
        if (!cancelled) {
          setAssetsVersion((v) => v + 1);
        }
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [
    config.backdropType,
    config.curatedBackdropId,
    config.profile.avatarUrl,
    config.profile.cosmetics.animatedAvatarUrl,
    config.profile.cosmetics.avatarFrameUrl,
    config.profile.cosmetics.profileBackgroundUrl,
    config.profile.profileUrl,
    config.profile.topGames,
    config.showAvatarFrame,
    config.showQrCode,
    config.useManualGames,
    uploadedBackdropUrl,
  ]);

  // Sync hidden video element with clip URL, mute setting, and trim range
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !hasClipActive || !clipObjectUrl) return;

    video.muted = config.clip.muted;
    if (video.src !== clipObjectUrl) {
      video.src = clipObjectUrl;
      video.load();
    }

    const onLoaded = () => {
      video.currentTime = config.clip.trimStart;
      if (clipPlaying) {
        void video.play().catch(() => {
          // Autoplay with audio blocked by browser policy -> mute and retry smoothly
          video.muted = true;
          void video.play().catch(() => undefined);
        });
      }
    };

    if (video.readyState >= 2) {
      onLoaded();
    } else {
      video.addEventListener('loadeddata', onLoaded, { once: true });
    }
  }, [clipObjectUrl, hasClipActive, config.clip.muted, config.clip.trimStart, clipPlaying, videoRef]);

  // Unified render loop: single draw for static screenshots, smooth RAF loop for MP4 clips
  useEffect(() => {
    const canvas = canvasRef.current;
    const assets = assetsRef.current;
    if (!canvas || !assets) return;

    if (canvas.width !== dims.width || canvas.height !== dims.height) {
      canvas.width = dims.width;
      canvas.height = dims.height;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (!hasClipActive) {
      renderSteamCard(ctx, config, assets, null);
      return;
    }

    let rafId = 0;
    const tick = () => {
      const video = videoRef.current;
      if (video && video.readyState >= 2) {
        if (video.currentTime < config.clip.trimStart || video.currentTime >= config.clip.trimEnd) {
          video.currentTime = config.clip.trimStart;
        }
        renderSteamCard(ctx, config, assets, video);
      } else {
        renderSteamCard(ctx, config, assets, null);
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [config, dims.width, dims.height, assetsVersion, hasClipActive, videoRef]);

  function togglePlay() {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      setClipPlaying(true);
      void video.play().catch(() => undefined);
    } else {
      setClipPlaying(false);
      video.pause();
    }
  }

  return (
    <section className="relative flex min-h-[420px] flex-1 flex-col items-center justify-between overflow-hidden bg-[#090B0E] p-4 sm:p-6 lg:min-h-0 lg:p-8">
      {/* Subtle Darkened Real-Game-Screenshot Ambient Backdrop (No Colorful Gradients) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-cover bg-center opacity-22 blur-2xl scale-105 transition-all duration-500"
        style={{ backgroundImage: `url(${ambientBackdropUrl})` }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(10,12,15,0.42)_0%,rgba(8,10,13,0.92)_100%)]"
      />

      {/* Hidden source video driving live clip preview */}
      <video ref={videoRef} playsInline loop className="hidden" />

      {/* Centered Live Canvas Stage */}
      <div className="relative z-10 flex w-full flex-1 items-center justify-center py-2">
        <div
          className="relative flex items-center justify-center overflow-hidden rounded-xl shadow-[0_24px_80px_rgba(0,0,0,0.68)] ring-1 ring-white/10"
          style={{
            aspectRatio: `${dims.width} / ${dims.height}`,
            maxHeight: 'calc(100vh - 196px)',
            maxWidth: '100%',
            width: dims.width >= dims.height ? 'min(920px, 100%)' : 'auto',
            height: dims.height > dims.width ? 'min(calc(100vh - 196px), 760px)' : 'auto',
          }}
        >
          <canvas
            ref={canvasRef}
            width={dims.width}
            height={dims.height}
            className="h-full w-full object-contain"
          />
        </div>
      </div>

      {/* Compact Bottom Stage Bar */}
      <div className="relative z-10 mt-4 flex flex-wrap items-center justify-center gap-2 rounded-xl border border-white/10 bg-[#10141B]/90 px-2.5 py-1.5 backdrop-blur-md">
        <div className="flex items-center gap-1">
          {(Object.keys(ASPECT_DIMENSIONS) as AspectRatioId[]).map((ratio) => {
            const active = config.aspectRatio === ratio;
            return (
              <button
                key={ratio}
                type="button"
                onClick={() => patchConfig({ aspectRatio: ratio })}
                className={`rounded-lg px-2.5 py-1 font-[family-name:var(--font-mono)] text-xs transition ${
                  active
                    ? 'bg-[#232A36] font-semibold text-[#F2F4F8]'
                    : 'text-[#8792A3] hover:text-[#EDEFF2]'
                }`}
              >
                {ratio}
              </button>
            );
          })}
        </div>

        {hasClipActive ? (
          <>
            <div className="h-4 w-px bg-white/10" />
            <button
              type="button"
              onClick={togglePlay}
              aria-label={clipPlaying ? 'Pause clip preview' : 'Play clip preview'}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-[#DCE1E9] hover:bg-white/5"
            >
              {clipPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {clipPlaying ? 'Pause' : 'Play'}
            </button>
            <button
              type="button"
              onClick={() =>
                updateConfig((prev) => ({
                  ...prev,
                  clip: { ...prev.clip, muted: !prev.clip.muted },
                }))
              }
              aria-label={config.clip.muted ? 'Unmute clip' : 'Mute clip'}
              className="rounded-lg p-1.5 text-[#DCE1E9] hover:bg-white/5"
            >
              {config.clip.muted ? (
                <VolumeX className="h-3.5 w-3.5 text-[#D95B66]" />
              ) : (
                <Volume2 className="h-3.5 w-3.5 text-[#6EC498]" />
              )}
            </button>
          </>
        ) : null}

        <div className="h-4 w-px bg-white/10" />
        <button
          type="button"
          onClick={onOpenExport}
          className="inline-flex items-center gap-1.5 rounded-lg bg-white/8 px-2.5 py-1 text-xs font-medium text-[#EDEFF2] transition hover:bg-white/14"
        >
          {hasClipActive ? <Film className="h-3.5 w-3.5 text-[#D4A853]" /> : <Download className="h-3.5 w-3.5" />}
          {hasClipActive ? 'Export MP4 / PNG' : 'Download PNG / MP4'}
        </button>
      </div>
    </section>
  );
}
