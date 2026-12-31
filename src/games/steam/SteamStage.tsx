'use client';

import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Download, Film, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { useStudioStore } from '@/core/state/useStudioStore';
import { ASPECT_DIMENSIONS, type AspectRatioId } from './types';
import {
  preloadSteamRenderAssets,
  renderSteamCard,
  resolveActiveBackdropUrl,
  type SteamRenderAssets,
} from './renderer';
import { cn } from '@/lib/cn';

interface SteamStageProps {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  onOpenExport: () => void;
}

const SPRING = { type: 'spring' as const, bounce: 0, visualDuration: 0.35 };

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
    <section className="relative flex min-h-[420px] flex-1 flex-col items-center justify-between overflow-hidden bg-[#080A0D] p-5 sm:p-7 lg:min-h-0 lg:p-10">
      {/* Grounded Real-Screenshot Ambient Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 scale-105 bg-cover bg-center opacity-25 blur-2xl"
        style={{ backgroundImage: `url(${ambientBackdropUrl})` }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[#080A0D]/72"
      />

      <video ref={videoRef} playsInline loop className="hidden" />

      {/* Centered Live Preview with Smooth Layout Morph */}
      <div className="relative z-10 flex w-full flex-1 items-center justify-center py-2">
        <motion.div
          layout
          transition={SPRING}
          className="relative flex items-center justify-center overflow-hidden rounded-2xl shadow-[0_28px_80px_rgba(0,0,0,0.72)] ring-1 ring-white/12"
          style={{
            aspectRatio: `${dims.width} / ${dims.height}`,
            width:
              dims.width >= dims.height
                ? 'min(940px, 100%)'
                : `min(100%, calc(min(calc(100dvh - 210px), 780px) * ${dims.width / dims.height}))`,
            maxHeight: 'calc(100dvh - 210px)',
            maxWidth: '100%',
          }}
        >
          <canvas
            ref={canvasRef}
            width={dims.width}
            height={dims.height}
            className="h-full w-full object-contain"
          />
        </motion.div>
      </div>

      {/* Floating Apple-Style Frosted Dock */}
      <div className="bannrr-glass relative z-10 mt-5 flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-white/14 bg-[#12161E]/85 p-1.5 shadow-xl backdrop-blur-xl">
        <div className="flex items-center gap-1">
          {(Object.keys(ASPECT_DIMENSIONS) as AspectRatioId[]).map((ratio) => {
            const active = config.aspectRatio === ratio;
            return (
              <button
                key={ratio}
                type="button"
                onClick={() => patchConfig({ aspectRatio: ratio })}
                className={cn(
                  'relative rounded-xl px-3.5 py-2 font-[family-name:var(--font-mono)] text-sm font-bold tabular-nums transition-colors',
                  active ? 'text-white' : 'text-[#96A0B0] hover:text-white'
                )}
              >
                {active ? (
                  <motion.span
                    layoutId="stage-ratio-pill"
                    transition={SPRING}
                    className="absolute inset-0 rounded-xl bg-white/14"
                  />
                ) : null}
                <span className="relative z-10">{ratio}</span>
              </button>
            );
          })}
        </div>

        {hasClipActive ? (
          <>
            <div className="h-5 w-px bg-white/12" />
            <motion.button
              type="button"
              whileTap={{ scale: 0.95 }}
              onClick={togglePlay}
              aria-label={clipPlaying ? 'Pause clip' : 'Play clip'}
              className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-bold text-white hover:bg-white/10"
            >
              {clipPlaying ? <Pause className="size-4" /> : <Play className="size-4" />}
              {clipPlaying ? 'Pause' : 'Play'}
            </motion.button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.94 }}
              onClick={() =>
                updateConfig((prev) => ({
                  ...prev,
                  clip: { ...prev.clip, muted: !prev.clip.muted },
                }))
              }
              aria-label={config.clip.muted ? 'Unmute clip' : 'Mute clip'}
              className="rounded-xl p-2 text-white hover:bg-white/10"
            >
              {config.clip.muted ? (
                <VolumeX className="size-4 text-[#D95B66]" />
              ) : (
                <Volume2 className="size-4 text-[#6EC498]" />
              )}
            </motion.button>
          </>
        ) : null}

        <div className="h-5 w-px bg-white/12" />
        <motion.button
          type="button"
          whileTap={{ scale: 0.96 }}
          onClick={onOpenExport}
          className="inline-flex items-center gap-2 rounded-xl bg-white/12 px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-white/18"
        >
          {hasClipActive ? (
            <Film className="size-4 text-[#E5BF6F]" />
          ) : (
            <Download className="size-4" />
          )}
          {hasClipActive ? 'Export Clip' : 'Export'}
        </motion.button>
      </div>
    </section>
  );
}
