'use client';

import {
  useEffect,
  useRef,
  useState,
  type DragEvent,
  type MutableRefObject,
  type MouseEvent as ReactMouseEvent,
} from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  Copy,
  Download,
  Image as ImageIcon,
  Maximize2,
  MessageSquareText,
  Pause,
  Play,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useMlbbStore } from '@/core/state/useMlbbStore';
import { useStudioStore } from '@/core/state/useStudioStore';
import { SITE_WALLPAPERS } from '@/games/steam/types';
import {
  ASPECT_DIMENSIONS,
  formatMlbbLfCaption,
  type AspectRatioId,
} from './types';
import {
  preloadMlbbRenderAssets,
  renderMlbbCard,
  type MlbbRenderAssets,
} from './renderer';
import { renderMlbbCardToPng } from '@/core/export/download';
import { extractSceneFromPng } from '@/core/export/pngMetadata';
import { importAnyBannrrScene } from '@/core/export/importScene';
import { cn } from '@/lib/cn';

interface MlbbStageProps {
  videoRef: MutableRefObject<HTMLVideoElement | null>;
  onOpenExport: () => void;
}

const SPRING = { type: 'spring' as const, bounce: 0, visualDuration: 0.28 };
const RATIOS: AspectRatioId[] = ['16:9', '4:5', '9:16', '1:1'];

export function MlbbStage({ videoRef, onOpenExport }: MlbbStageProps) {
  const config = useMlbbStore((s) => s.config);
  const avatarUrl = useMlbbStore((s) => s.avatarUrl);
  const uploadedBackdropUrl = useMlbbStore((s) => s.uploadedBackdropUrl);
  const heroCutoutUrl = useMlbbStore((s) => s.heroCutoutUrl);
  const clipObjectUrl = useMlbbStore((s) => s.clipObjectUrl);
  const patchConfig = useMlbbStore((s) => s.patchConfig);
  const updateConfig = useMlbbStore((s) => s.updateConfig);
  const uploadBackdrop = useMlbbStore((s) => s.uploadBackdrop);
  const uploadHighlightClip = useMlbbStore((s) => s.uploadHighlightClip);

  const siteWallpaperIndex = useStudioStore((s) => s.siteWallpaperIndex);
  const cycleSiteWallpaper = useStudioStore((s) => s.cycleSiteWallpaper);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const modalCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const assetsRef = useRef<MlbbRenderAssets>({
    backdrop: null,
    blurredBackdrop: null,
    avatar: null,
    heroCutout: null,
    mlbbMark: null,
    qrCanvas: null,
  });

  const [assetsTick, setAssetsTick] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [copiedPng, setCopiedPng] = useState(false);
  const [copiedCaption, setCopiedCaption] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const [dragOver, setDragOver] = useState(false);
  const [dropNotice, setDropNotice] = useState<string | null>(null);

  const siteWallpaper = SITE_WALLPAPERS[siteWallpaperIndex] ?? SITE_WALLPAPERS[0];
  const dims = ASPECT_DIMENSIONS[config.aspectRatio];
  const isClipActive = config.backdropType === 'clip' && Boolean(clipObjectUrl);
  const needsAnimationLoop =
    isClipActive || config.effect !== 'none' || config.cardFinish === 'foil';

  function showDropNotice(msg: string) {
    setDropNotice(msg);
    setTimeout(() => setDropNotice((prev) => (prev === msg ? null : prev)), 2600);
  }

  async function handleCopyCaption() {
    try {
      await navigator.clipboard.writeText(formatMlbbLfCaption(config));
      setCopiedCaption(true);
      setTimeout(() => setCopiedCaption(false), 1800);
    } catch {
      showDropNotice('Copy failed');
    }
  }

  async function handleDropFile(file: File) {
    const type = file.type.toLowerCase();
    if (type === 'image/png') {
      const embedded = await extractSceneFromPng(file);
      if (embedded) {
        const importedGame = await importAnyBannrrScene(embedded);
        if (importedGame) {
          showDropNotice(importedGame === 'steam' ? 'Loaded Steam card' : 'MLBB card loaded');
          return;
        }
      }
    }
    if (type.startsWith('image/')) {
      await uploadBackdrop(file);
      showDropNotice('Backdrop updated');
      return;
    }
    if (type.startsWith('video/')) {
      const url = URL.createObjectURL(file);
      const v = document.createElement('video');
      v.preload = 'metadata';
      v.src = url;
      const duration = await new Promise<number>((resolve) => {
        v.onloadedmetadata = () => {
          const d = Number.isFinite(v.duration) && v.duration > 0 ? v.duration : 8;
          URL.revokeObjectURL(url);
          resolve(d);
        };
        v.onerror = () => {
          URL.revokeObjectURL(url);
          resolve(8);
        };
      });
      await uploadHighlightClip(file, duration);
      showDropNotice('Clip loaded');
    }
  }

  function handleDragOver(e: DragEvent<HTMLElement>) {
    if (!e.dataTransfer?.types.includes('Files')) return;
    e.preventDefault();
    if (!dragOver) setDragOver(true);
  }

  function handleDragLeave(e: DragEvent<HTMLElement>) {
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    setDragOver(false);
  }

  function handleDrop(e: DragEvent<HTMLElement>) {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) void handleDropFile(file);
  }

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === 'Escape' && fullscreen) {
        setFullscreen(false);
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (!fullscreen && document.querySelector('[role="dialog"]')) return;
      const lower = e.key.toLowerCase();
      if (lower === 'f') {
        e.preventDefault();
        setFullscreen((v) => !v);
      } else if (e.code === 'Space' && isClipActive) {
        e.preventDefault();
        const v = videoRef.current;
        if (v) {
          if (v.paused) {
            void v.play();
            setPlaying(true);
          } else {
            v.pause();
            setPlaying(false);
          }
        }
      } else if (lower === 'm' && isClipActive) {
        e.preventDefault();
        updateConfig((prev) => ({
          ...prev,
          clip: { ...prev.clip, muted: !prev.clip.muted },
        }));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [fullscreen, isClipActive, updateConfig, videoRef]);

  // Preload assets immediately + repaint once web fonts settle
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const loaded = await preloadMlbbRenderAssets(config, {
        avatarUrl,
        uploadedBackdropUrl,
        heroCutoutUrl,
      });
      if (!cancelled) {
        assetsRef.current = loaded;
        setAssetsTick((t) => t + 1);
      }
      if (document.fonts?.ready) {
        await document.fonts.ready;
        if (!cancelled) setAssetsTick((t) => t + 1);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [
    config.backdropType,
    config.ign,
    config.uid,
    config.zoneId,
    config.serverRegion,
    config.showQr,
    avatarUrl,
    uploadedBackdropUrl,
    heroCutoutUrl,
  ]);

  // Sync HTMLVideoElement trim loop
  useEffect(() => {
    const v = videoRef.current;
    if (!v || !isClipActive || !clipObjectUrl) return;
    v.muted = config.clip.muted;
    v.currentTime = config.clip.trimStart;
    const playPromise = v.play();
    if (playPromise) {
      playPromise.then(() => setPlaying(true)).catch(() => setPlaying(false));
    }
  }, [clipObjectUrl, isClipActive, config.clip.trimStart, config.clip.muted, videoRef]);

  // Render loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = dims.width;
    canvas.height = dims.height;

    const modalCanvas = fullscreen ? modalCanvasRef.current : null;
    const modalCtx = modalCanvas ? modalCanvas.getContext('2d') : null;
    if (modalCanvas) {
      modalCanvas.width = dims.width;
      modalCanvas.height = dims.height;
    }

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    const startTs = performance.now();

    const drawFrame = (now: number) => {
      const timeSec = (now - startTs) / 1000;
      const v = videoRef.current;
      if (isClipActive && v && !v.paused) {
        const end = Math.max(config.clip.trimStart + 0.5, config.clip.trimEnd);
        if (v.currentTime >= end || v.currentTime < config.clip.trimStart - 0.1) {
          v.currentTime = config.clip.trimStart;
        }
      }

      renderMlbbCard(ctx, config, assetsRef.current, isClipActive ? v : null, timeSec);
      if (modalCtx && modalCanvas) {
        modalCtx.clearRect(0, 0, modalCanvas.width, modalCanvas.height);
        modalCtx.drawImage(canvas, 0, 0);
      }

      if (needsAnimationLoop && !document.hidden && (!prefersReduced || isClipActive)) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    const onVisibilityChange = () => {
      cancelAnimationFrame(rafId);
      if (!document.hidden && needsAnimationLoop && (!prefersReduced || isClipActive)) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    drawFrame(startTs);

    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      cancelAnimationFrame(rafId);
    };
  }, [config, dims.width, dims.height, isClipActive, needsAnimationLoop, assetsTick, fullscreen, videoRef]);

  function togglePlay() {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      void v.play();
      setPlaying(true);
    } else {
      v.pause();
      setPlaying(false);
    }
  }

  async function handleCopyPng() {
    try {
      if (typeof ClipboardItem === 'undefined') {
        onOpenExport();
        return;
      }
      const { blob } = await renderMlbbCardToPng(
        config,
        assetsRef.current,
        isClipActive ? videoRef.current : null
      );
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      setCopiedPng(true);
      setTimeout(() => setCopiedPng(false), 1800);
    } catch {
      onOpenExport();
    }
  }

  function handleMouseMove(e: ReactMouseEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rx: -ny * 4.5, ry: nx * 5.5 });
  }

  const stageAspect = dims.width / dims.height;

  return (
    <section
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className="relative flex flex-1 flex-col items-center justify-between overflow-hidden px-4 py-4 sm:px-8 sm:py-5"
    >
      {/* Hidden backing video for live clip playback */}
      <video
        ref={videoRef}
        src={clipObjectUrl ?? undefined}
        playsInline
        muted={config.clip.muted}
        loop
        crossOrigin="anonymous"
        className="pointer-events-none fixed -top-[9999px] -left-[9999px] h-px w-px opacity-0"
      />

      {/* Top Row: Copy LF Post + Website Background Cover Switcher */}
      <div className="z-10 flex w-full items-center justify-between gap-2 pb-3">
        <motion.button
          type="button"
          whileTap={{ scale: 0.96 }}
          onClick={() => void handleCopyCaption()}
          className="bannrr-glass inline-flex items-center gap-2 rounded-xl border border-[#D4A853]/35 bg-[#12161E]/85 px-3.5 py-1.5 text-xs font-bold text-[#F2DAA7] backdrop-blur-xl transition-colors hover:bg-[#1A1F2A]"
        >
          {copiedCaption ? (
            <Check className="size-3.5 text-[#6EC498]" />
          ) : (
            <MessageSquareText className="size-3.5 text-[#E5BF6F]" />
          )}
          <span>{copiedCaption ? 'LF Caption Copied' : 'Copy LF Post'}</span>
        </motion.button>

        <motion.button
          type="button"
          whileTap={{ scale: 0.96 }}
          onClick={cycleSiteWallpaper}
          title="Change website background"
          className="bannrr-glass inline-flex items-center gap-2 rounded-xl border border-white/12 bg-[#0F131A]/80 px-3 py-1.5 text-xs font-bold text-[#C6CEDB] backdrop-blur-xl transition-colors hover:bg-white/14 hover:text-white"
        >
          <ImageIcon className="size-3.5 text-[#E5BF6F]" />
          <span>{siteWallpaper.label}</span>
        </motion.button>
      </div>

      {/* Live Preview Canvas with subtle 3D tilt */}
      <div className="flex w-full flex-1 items-center justify-center py-1 [perspective:1200px]">
        <div
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setTilt({ rx: 0, ry: 0 })}
          style={{
            aspectRatio: `${dims.width} / ${dims.height}`,
            width: `min(100%, calc((100dvh - 236px) * ${stageAspect}))`,
            maxWidth: '1080px',
            transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
          }}
          className="relative overflow-hidden rounded-2xl border border-white/14 bg-[#0B0E14] shadow-[0_28px_80px_rgba(0,0,0,0.65)] transition-transform duration-200 ease-out will-change-transform"
        >
          <canvas ref={canvasRef} className="block h-full w-full" />
        </div>
      </div>

      {/* Drag & Drop Overlay */}
      <AnimatePresence>
        {dragOver ? (
          <motion.div
            key="mlbb-drop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="pointer-events-none absolute inset-4 z-30 flex items-center justify-center rounded-3xl border-2 border-dashed border-[#D4A853] bg-[#0B0E14]/82 backdrop-blur-md"
          >
            <div className="flex flex-col items-center gap-3 text-center">
              <div className="flex size-14 items-center justify-center rounded-2xl bg-[#D4A853]/18 text-[#E5BF6F]">
                <Upload className="size-7" />
              </div>
              <div className="text-lg font-extrabold text-white">Drop PNG, Shot, or Clip</div>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Drop Confirmation Toast */}
      <AnimatePresence>
        {dropNotice ? (
          <motion.div
            key={dropNotice}
            initial={{ opacity: 0, y: 12, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.95 }}
            transition={SPRING}
            className="pointer-events-none absolute bottom-20 left-1/2 z-30 -translate-x-1/2 rounded-full border border-[#D4A853]/45 bg-[#12161D]/95 px-4 py-2 text-sm font-bold text-[#F5DEB0] shadow-xl backdrop-blur-xl"
          >
            {dropNotice}
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Bottom Floating Action Dock */}
      <div className="bannrr-glass z-10 mt-3 flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-white/12 bg-[#0F131A]/90 px-3 py-2 shadow-2xl backdrop-blur-xl">
        <div className="flex items-center gap-1">
          {RATIOS.map((ratio) => {
            const active = config.aspectRatio === ratio;
            return (
              <button
                key={ratio}
                type="button"
                onClick={() => patchConfig({ aspectRatio: ratio })}
                className={cn(
                  'relative rounded-xl px-3 py-1.5 text-sm font-bold tabular-nums transition-colors',
                  active ? 'text-white' : 'text-[#8C96A8] hover:text-white'
                )}
              >
                {active ? (
                  <motion.span
                    layoutId="mlbb-stage-ratio-pill"
                    transition={SPRING}
                    className="absolute inset-0 rounded-xl bg-white/14"
                  />
                ) : null}
                <span className="relative z-10">{ratio}</span>
              </button>
            );
          })}
        </div>

        <div className="h-5 w-px bg-white/12" />

        {isClipActive ? (
          <>
            <motion.button
              type="button"
              whileTap={{ scale: 0.94 }}
              onClick={togglePlay}
              aria-label={playing ? 'Pause' : 'Play'}
              className="rounded-xl p-2 text-white hover:bg-white/10"
            >
              {playing ? <Pause className="size-4" /> : <Play className="size-4" />}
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
              aria-label={config.clip.muted ? 'Unmute' : 'Mute'}
              className="rounded-xl p-2 text-[#C8D0DC] hover:bg-white/10 hover:text-white"
            >
              {config.clip.muted ? (
                <VolumeX className="size-4" />
              ) : (
                <Volume2 className="size-4 text-[#E5BF6F]" />
              )}
            </motion.button>
            <div className="h-5 w-px bg-white/12" />
          </>
        ) : null}

        <motion.button
          type="button"
          whileTap={{ scale: 0.96 }}
          onClick={() => void handleCopyPng()}
          className="inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-sm font-bold text-[#DCE2EC] transition-colors hover:bg-white/10 hover:text-white"
        >
          {copiedPng ? (
            <Check className="size-4 text-[#6EC498]" />
          ) : (
            <Copy className="size-4" />
          )}
          <span>{copiedPng ? 'Copied' : 'Copy PNG'}</span>
        </motion.button>

        <motion.button
          type="button"
          whileTap={{ scale: 0.94 }}
          onClick={() => setFullscreen(true)}
          aria-label="Fullscreen preview"
          className="rounded-xl p-2 text-[#C8D0DC] transition-colors hover:bg-white/10 hover:text-white"
        >
          <Maximize2 className="size-4" />
        </motion.button>

        <motion.button
          type="button"
          whileTap={{ scale: 0.97 }}
          onClick={onOpenExport}
          className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-white/14 px-3.5 text-sm font-bold text-white transition-colors hover:bg-white/22"
        >
          <Download className="size-4" />
          <span>Export</span>
        </motion.button>
      </div>

      {/* Fullscreen Lightbox */}
      <AnimatePresence>
        {fullscreen ? (
          <motion.div
            key="mlbb-fs"
            role="dialog"
            aria-modal="true"
            aria-label="Fullscreen MLBB card preview"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setFullscreen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/88 p-6 backdrop-blur-xl"
          >
            <button
              type="button"
              onClick={() => setFullscreen(false)}
              aria-label="Close fullscreen"
              className="absolute top-5 right-5 rounded-xl bg-white/10 p-2.5 text-white hover:bg-white/20"
            >
              <X className="size-5" />
            </button>
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                aspectRatio: `${dims.width} / ${dims.height}`,
                width: `min(92vw, calc(88dvh * ${stageAspect}))`,
              }}
              className="overflow-hidden rounded-2xl border border-white/16 shadow-2xl"
            >
              <canvas ref={modalCanvasRef} className="block h-full w-full" />
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </section>
  );
}
