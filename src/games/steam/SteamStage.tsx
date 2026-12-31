'use client';

import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  Copy,
  Download,
  Film,
  Image as ImageIcon,
  Maximize2,
  Pause,
  Play,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useStudioStore } from '@/core/state/useStudioStore';
import { ASPECT_DIMENSIONS, SITE_WALLPAPERS, type AspectRatioId } from './types';
import {
  preloadSteamRenderAssets,
  renderSteamCard,
  type SteamRenderAssets,
} from './renderer';
import { renderSteamCardToPng } from '@/core/export/download';
import { cn } from '@/lib/cn';

interface SteamStageProps {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  onOpenExport: () => void;
}

const SPRING = { type: 'spring' as const, bounce: 0, visualDuration: 0.35 };

export function SteamStage({ videoRef, onOpenExport }: SteamStageProps) {
  const config = useStudioStore((s) => s.config);
  const siteWallpaperIndex = useStudioStore((s) => s.siteWallpaperIndex);
  const cycleSiteWallpaper = useStudioStore((s) => s.cycleSiteWallpaper);
  const uploadedBackdropUrl = useStudioStore((s) => s.uploadedBackdropUrl);
  const customShowcaseImageUrl = useStudioStore((s) => s.customShowcaseImageUrl);
  const clipObjectUrl = useStudioStore((s) => s.clipObjectUrl);
  const patchConfig = useStudioStore((s) => s.patchConfig);
  const updateConfig = useStudioStore((s) => s.updateConfig);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fullscreenCanvasRef = useRef<HTMLCanvasElement>(null);
  const assetsRef = useRef<SteamRenderAssets | null>(null);
  const [assetsVersion, setAssetsVersion] = useState(0);
  const [clipPlaying, setClipPlaying] = useState(true);
  const [copiedPng, setCopiedPng] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });

  const dims = ASPECT_DIMENSIONS[config.aspectRatio];
  const hasClipActive = config.backdropType === 'clip' && Boolean(clipObjectUrl);
  const needsAnimationLoop =
    hasClipActive || config.effect !== 'none' || config.cardFinish === 'foil';
  const siteWallpaper = SITE_WALLPAPERS[siteWallpaperIndex] ?? SITE_WALLPAPERS[0];

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const loaded = await preloadSteamRenderAssets(
        config,
        uploadedBackdropUrl,
        customShowcaseImageUrl
      );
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
    config.highlightMode,
    config.spotlightAppId,
    config.profile.avatarUrl,
    config.profile.cosmetics.animatedAvatarUrl,
    config.profile.cosmetics.avatarFrameUrl,
    config.profile.cosmetics.profileBackgroundUrl,
    config.profile.profileUrl,
    config.profile.topGames,
    config.profile.recentGames,
    config.showAvatarFrame,
    config.showQrCode,
    config.useManualGames,
    uploadedBackdropUrl,
    customShowcaseImageUrl,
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

    const drawToAll = (timeSec: number) => {
      const video = hasClipActive ? videoRef.current : null;
      if (video && video.readyState >= 2) {
        if (video.currentTime < config.clip.trimStart || video.currentTime >= config.clip.trimEnd) {
          video.currentTime = config.clip.trimStart;
        }
        renderSteamCard(ctx, config, assets, video, timeSec);
      } else {
        renderSteamCard(ctx, config, assets, null, timeSec);
      }

      if (fullscreen && fullscreenCanvasRef.current) {
        const fsCanvas = fullscreenCanvasRef.current;
        if (fsCanvas.width !== dims.width || fsCanvas.height !== dims.height) {
          fsCanvas.width = dims.width;
          fsCanvas.height = dims.height;
        }
        const fsCtx = fsCanvas.getContext('2d');
        if (fsCtx) {
          fsCtx.clearRect(0, 0, dims.width, dims.height);
          fsCtx.drawImage(canvas, 0, 0);
        }
      }
    };

    if (!needsAnimationLoop) {
      drawToAll(0);
      return;
    }

    let rafId = 0;
    const startMs = performance.now();
    const tick = (now: number) => {
      drawToAll((now - startMs) / 1000);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [config, dims.width, dims.height, assetsVersion, hasClipActive, needsAnimationLoop, fullscreen, videoRef]);

  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFullscreen(false);
    };
    window.addEventListener('keydown', onKey);
    const id = requestAnimationFrame(() => {
      const src = canvasRef.current;
      const dst = fullscreenCanvasRef.current;
      if (src && dst) {
        dst.width = src.width;
        dst.height = src.height;
        const fctx = dst.getContext('2d');
        fctx?.drawImage(src, 0, 0);
      }
    });
    return () => {
      window.removeEventListener('keydown', onKey);
      cancelAnimationFrame(id);
    };
  }, [fullscreen, assetsVersion, config]);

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

  async function handleCopyPng() {
    if (!assetsRef.current) return;
    try {
      const { blob } = await renderSteamCardToPng(config, assetsRef.current, videoRef.current);
      if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        setCopiedPng(true);
        setTimeout(() => setCopiedPng(false), 2000);
      }
    } catch {
      onOpenExport();
    }
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType !== 'mouse') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rx: -ny * 5, ry: nx * 5 });
  }

  return (
    <section className="relative flex min-h-[420px] flex-1 flex-col items-center justify-between overflow-hidden p-5 sm:p-7 lg:min-h-0 lg:p-10">
      <video ref={videoRef} playsInline loop className="hidden" />

      {/* Subtle Site Cover Switcher (Batman & LEGO Website Background Only) */}
      <div className="relative z-20 flex w-full justify-end">
        <motion.button
          type="button"
          whileTap={{ scale: 0.95 }}
          onClick={cycleSiteWallpaper}
          title={`Switch website cover (${siteWallpaper.label})`}
          aria-label="Switch website background cover"
          className="bannrr-glass hidden items-center gap-2 rounded-xl border border-white/12 bg-[#10141C]/80 px-3 py-1.5 text-xs font-bold text-[#B8C1CF] backdrop-blur-xl transition-colors hover:border-white/24 hover:text-white md:inline-flex"
        >
          <ImageIcon className="size-3.5 text-[#E5BF6F]" />
          {siteWallpaper.label}
        </motion.button>
      </div>

      {/* Centered Live Preview with Subtle 3D Tilt & Smooth Layout Morph */}
      <div
        className="relative z-10 flex w-full flex-1 items-center justify-center py-2"
        style={{ perspective: '1200px' }}
      >
        <motion.div
          layout
          animate={{ rotateX: tilt.rx, rotateY: tilt.ry }}
          transition={SPRING}
          onPointerMove={handlePointerMove}
          onPointerLeave={() => setTilt({ rx: 0, ry: 0 })}
          className="relative flex items-center justify-center overflow-hidden rounded-2xl shadow-[0_28px_80px_rgba(0,0,0,0.75)] ring-1 ring-white/14"
          style={{
            aspectRatio: `${dims.width} / ${dims.height}`,
            width:
              dims.width >= dims.height
                ? 'min(940px, 100%)'
                : `min(100%, calc(min(calc(100dvh - 236px), 760px) * ${dims.width / dims.height}))`,
            maxHeight: 'calc(100dvh - 236px)',
            maxWidth: '100%',
            transformStyle: 'preserve-3d',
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
      <div className="relative z-10 mt-5 flex w-full items-center justify-center">
        <div className="bannrr-glass flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-white/14 bg-[#10141C]/86 p-1.5 shadow-xl backdrop-blur-2xl">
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
            whileTap={{ scale: 0.95 }}
            onClick={handleCopyPng}
            title="Copy PNG to clipboard"
            aria-label="Copy PNG"
            className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-bold text-[#DCE2EC] transition-colors hover:bg-white/10 hover:text-white"
          >
            {copiedPng ? (
              <Check className="size-4 text-[#6EC498]" />
            ) : (
              <Copy className="size-4" />
            )}
            <span className="hidden sm:inline">{copiedPng ? 'Copied' : 'Copy PNG'}</span>
          </motion.button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            onClick={() => setFullscreen(true)}
            title="Fullscreen preview"
            aria-label="Fullscreen preview"
            className="rounded-xl p-2 text-[#DCE2EC] transition-colors hover:bg-white/10 hover:text-white"
          >
            <Maximize2 className="size-4" />
          </motion.button>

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
      </div>

      {/* Fullscreen Lightbox */}
      <AnimatePresence>
        {fullscreen ? (
          <motion.div
            key="fullscreen-modal"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/92 p-6 backdrop-blur-xl"
            onClick={() => setFullscreen(false)}
          >
            <button
              type="button"
              onClick={() => setFullscreen(false)}
              aria-label="Close fullscreen"
              className="fixed top-5 right-5 rounded-xl border border-white/14 bg-white/10 p-2.5 text-white hover:bg-white/18"
            >
              <X className="size-5" />
            </button>
            <motion.canvas
              ref={fullscreenCanvasRef}
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              transition={SPRING}
              onClick={(e) => e.stopPropagation()}
              className="max-h-[90dvh] max-w-[92vw] rounded-2xl shadow-2xl ring-1 ring-white/15"
            />
          </motion.div>
        ) : null}
      </AnimatePresence>
    </section>
  );
}
