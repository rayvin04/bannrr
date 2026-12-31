'use client';

import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  Check,
  Code2,
  Download,
  FileJson,
  Film,
  Image as ImageIcon,
  Link2,
  Loader2,
  MessageSquareText,
  MonitorPlay,
  X,
} from 'lucide-react';
import { useStudioStore } from '@/core/state/useStudioStore';
import { useMlbbStore } from '@/core/state/useMlbbStore';
import {
  deliverExportFile,
  isInAppBrowser,
  renderMlbbCardToPng,
  renderSteamCardToPng,
  slugifyFilename,
} from '@/core/export/download';
import { exportMlbbCardMp4, exportSteamCardMp4 } from '@/core/video/mp4Exporter';
import { ASPECT_DIMENSIONS } from '@/games/steam/types';
import { preloadSteamRenderAssets } from '@/games/steam/renderer';
import { preloadMlbbRenderAssets } from '@/games/mlbb/renderer';
import { formatMlbbLfCaption } from '@/games/mlbb/types';

interface ExportModalProps {
  open: boolean;
  onClose: () => void;
  getPreviewVideo: () => HTMLVideoElement | null;
}

const SPRING = { type: 'spring' as const, bounce: 0, visualDuration: 0.3 };

export function ExportModal({ open, onClose, getPreviewVideo }: ExportModalProps) {
  const activeGame = useStudioStore((s) => s.activeGame);
  const steamConfig = useStudioStore((s) => s.config);
  const steamBgUrl = useStudioStore((s) => s.uploadedBackdropUrl);
  const steamShowcaseUrl = useStudioStore((s) => s.customShowcaseImageUrl);
  const steamClipBlob = useStudioStore((s) => s.clipBlob);
  const steamClipUrl = useStudioStore((s) => s.clipObjectUrl);
  const createSteamShareUrl = useStudioStore((s) => s.createShareableUrl);
  const exportSteamBackup = useStudioStore((s) => s.exportBackupJson);

  const mlbbConfig = useMlbbStore((s) => s.config);
  const mlbbAvatarUrl = useMlbbStore((s) => s.avatarUrl);
  const mlbbBgUrl = useMlbbStore((s) => s.uploadedBackdropUrl);
  const mlbbHeroUrl = useMlbbStore((s) => s.heroCutoutUrl);
  const mlbbClipBlob = useMlbbStore((s) => s.clipBlob);
  const mlbbClipUrl = useMlbbStore((s) => s.clipObjectUrl);
  const createMlbbShareUrl = useMlbbStore((s) => s.createShareableUrl);
  const exportMlbbBackup = useMlbbStore((s) => s.exportBackupJson);

  const [inApp, setInApp] = useState(false);
  const [pngBusy, setPngBusy] = useState(false);
  const [pngPreviewUrl, setPngPreviewUrl] = useState<string | null>(null);
  const [mp4Busy, setMp4Busy] = useState(false);
  const [mp4Progress, setMp4Progress] = useState(0);
  const [mp4Stage, setMp4Stage] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCaption, setCopiedCaption] = useState(false);
  const [copiedEmbed, setCopiedEmbed] = useState<'readme' | 'obs' | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setInApp(isInAppBrowser());
    setStatusMessage(null);
    setPngPreviewUrl(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !mp4Busy) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, mp4Busy, onClose]);

  const isMlbb = activeGame === 'mlbb';
  const aspectRatio = isMlbb ? mlbbConfig.aspectRatio : steamConfig.aspectRatio;
  const exportFps = isMlbb ? mlbbConfig.exportFps : steamConfig.exportFps;
  const dims = ASPECT_DIMENSIONS[aspectRatio];
  const baseName = slugifyFilename(
    isMlbb
      ? mlbbConfig.layout === 'squad'
        ? mlbbConfig.squadName || 'mlbb-squad'
        : mlbbConfig.ign || 'mlbb-card'
      : steamConfig.displayNameOverride || steamConfig.profile.personaName
  );
  const hasClip = isMlbb
    ? mlbbConfig.backdropType === 'clip' && Boolean(mlbbClipUrl)
    : steamConfig.backdropType === 'clip' && Boolean(steamClipUrl);
  const clipDuration = hasClip
    ? isMlbb
      ? Math.max(1, Math.min(15, mlbbConfig.clip.trimEnd - mlbbConfig.clip.trimStart))
      : Math.max(1, Math.min(15, steamConfig.clip.trimEnd - steamConfig.clip.trimStart))
    : 4;

  async function handleExportPng() {
    setPngBusy(true);
    setStatusMessage(null);
    try {
      const { blob, dataUrl } = isMlbb
        ? await renderMlbbCardToPng(
            mlbbConfig,
            await preloadMlbbRenderAssets(mlbbConfig, {
              avatarUrl: mlbbAvatarUrl,
              uploadedBackdropUrl: mlbbBgUrl,
              heroCutoutUrl: mlbbHeroUrl,
            }),
            getPreviewVideo()
          )
        : await renderSteamCardToPng(
            steamConfig,
            await preloadSteamRenderAssets(steamConfig, steamBgUrl, steamShowcaseUrl),
            getPreviewVideo()
          );

      setPngPreviewUrl(dataUrl);
      const mode = await deliverExportFile(blob, `${baseName}-bannrr.png`);
      setStatusMessage(mode === 'shared' ? 'Shared PNG' : `Saved ${baseName}-bannrr.png`);
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'PNG export failed');
    } finally {
      setPngBusy(false);
    }
  }

  async function handleExportMp4() {
    setMp4Busy(true);
    setMp4Progress(2);
    setMp4Stage('Starting');
    setStatusMessage(null);

    try {
      const result = isMlbb
        ? await exportMlbbCardMp4({
            config: mlbbConfig,
            assets: await preloadMlbbRenderAssets(mlbbConfig, {
              avatarUrl: mlbbAvatarUrl,
              uploadedBackdropUrl: mlbbBgUrl,
              heroCutoutUrl: mlbbHeroUrl,
            }),
            clipBlob: mlbbClipBlob,
            clipObjectUrl: mlbbClipUrl,
            fps: mlbbConfig.exportFps,
            onProgress: (pct, stage) => {
              setMp4Progress(pct);
              setMp4Stage(stage);
            },
          })
        : await exportSteamCardMp4({
            config: steamConfig,
            assets: await preloadSteamRenderAssets(steamConfig, steamBgUrl, steamShowcaseUrl),
            clipBlob: steamClipBlob,
            clipObjectUrl: steamClipUrl,
            fps: steamConfig.exportFps,
            onProgress: (pct, stage) => {
              setMp4Progress(pct);
              setMp4Stage(stage);
            },
          });

      const filename = `${baseName}-bannrr.${result.extension}`;
      await deliverExportFile(result.blob, filename);
      setStatusMessage(`Saved ${filename}`);
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'MP4 export failed');
    } finally {
      setMp4Busy(false);
    }
  }

  async function handleCopyShareLink() {
    const url = isMlbb ? createMlbbShareUrl() : createSteamShareUrl();
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      setStatusMessage('Copy failed');
    }
  }

  async function handleCopyLfCaption() {
    try {
      await navigator.clipboard.writeText(formatMlbbLfCaption(mlbbConfig));
      setCopiedCaption(true);
      setTimeout(() => setCopiedCaption(false), 2000);
    } catch {
      setStatusMessage('Copy failed');
    }
  }

  async function handleCopyLiveEmbed(mode: 'readme' | 'obs') {
    const origin =
      typeof window !== 'undefined' ? window.location.origin : 'https://bannrr.r4yv.tech';
    const accent = encodeURIComponent(
      steamConfig.accentTone === 'auto' ? 'brass' : steamConfig.accentTone
    );
    const queryPart = steamConfig.profile.isDemo
      ? `accent=${accent}`
      : `q=${encodeURIComponent(steamConfig.profile.steamId)}&accent=${accent}`;
    const url =
      mode === 'obs'
        ? `${origin}/api/card?${queryPart}&bg=transparent`
        : `${origin}/api/card?${queryPart}`;
    const payload =
      mode === 'obs'
        ? url
        : `[![Steam Card](${url})](${steamConfig.profile.profileUrl || origin})`;
    try {
      await navigator.clipboard.writeText(payload);
      setCopiedEmbed(mode);
      setTimeout(() => setCopiedEmbed(null), 2000);
    } catch {
      setStatusMessage('Copy failed');
    }
  }

  function handleDownloadJsonBackup() {
    const json = isMlbb ? exportMlbbBackup() : exportSteamBackup();
    const blob = new Blob([json], { type: 'application/json' });
    void deliverExportFile(blob, `${baseName}.bannrr.json`);
    setStatusMessage('Saved backup');
  }

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          key="export-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
          onClick={() => (!mp4Busy ? onClose() : undefined)}
        >
          <motion.div
            key="export-dialog"
            role="dialog"
            aria-modal="true"
            aria-label="Export banner"
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={SPRING}
            className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-2xl border border-white/14 bg-[#12161D] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-2xl font-extrabold text-balance text-white">Export</h2>
                <p className="mt-1 font-[family-name:var(--font-mono)] text-sm font-semibold text-[#9AA4B4] tabular-nums">
                  {dims.width}×{dims.height} · {aspectRatio}
                </p>
              </div>
              <button
                type="button"
                disabled={mp4Busy}
                onClick={onClose}
                aria-label="Close export"
                className="rounded-xl p-2 text-[#9AA4B4] hover:bg-white/10 hover:text-white disabled:opacity-30"
              >
                <X className="size-5" />
              </button>
            </div>

            {inApp ? (
              <div className="mt-4 flex items-center gap-2.5 rounded-xl border border-[#D4A853]/35 bg-[#D4A853]/12 px-3.5 py-3 text-sm font-bold text-[#F2DAA7]">
                <AlertTriangle className="size-4 shrink-0" />
                <span>Open in Chrome or Safari for MP4</span>
              </div>
            ) : null}

            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                disabled={pngBusy || mp4Busy}
                onClick={handleExportPng}
                className="flex flex-col items-start gap-3 rounded-2xl border border-white/14 bg-white/[0.06] p-5 text-left transition-colors hover:border-white/28 hover:bg-white/10 disabled:opacity-50"
              >
                <div className="flex w-full items-center justify-between">
                  <ImageIcon className="size-6 text-white" />
                  {pngBusy ? (
                    <Loader2 className="size-5 animate-spin text-[#E5BF6F]" />
                  ) : (
                    <Download className="size-5 text-[#A4AEBE]" />
                  )}
                </div>
                <div>
                  <div className="text-base font-extrabold text-white">Export PNG</div>
                  <div className="mt-0.5 text-sm font-semibold text-[#9AA4B4]">
                    {!isMlbb && steamConfig.layout === 'collector' && steamConfig.transparentOuter
                      ? 'Clear Margin'
                      : 'Editable PNG'}
                  </div>
                </div>
              </motion.button>

              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                disabled={mp4Busy || pngBusy}
                onClick={handleExportMp4}
                className="flex flex-col items-start gap-3 rounded-2xl border border-[#D4A853]/45 bg-[#D4A853]/14 p-5 text-left transition-colors hover:border-[#D4A853]/75 hover:bg-[#D4A853]/20 disabled:opacity-50"
              >
                <div className="flex w-full items-center justify-between">
                  <Film className="size-6 text-[#E5BF6F]" />
                  {mp4Busy ? (
                    <Loader2 className="size-5 animate-spin text-[#E5BF6F]" />
                  ) : (
                    <Download className="size-5 text-[#E5BF6F]" />
                  )}
                </div>
                <div>
                  <div className="text-base font-extrabold text-white">Export MP4</div>
                  <div className="mt-0.5 text-sm font-semibold text-[#D6C39A] tabular-nums">
                    {hasClip
                      ? `${clipDuration.toFixed(1)}s · ${exportFps} FPS`
                      : `4.0s · ${exportFps} FPS`}
                  </div>
                </div>
              </motion.button>
            </div>

            {mp4Busy ? (
              <div className="mt-4 rounded-xl border border-white/12 bg-white/[0.04] p-4">
                <div className="flex items-center justify-between text-sm font-bold">
                  <span className="text-white">{mp4Stage}</span>
                  <span className="font-[family-name:var(--font-mono)] text-[#E5BF6F] tabular-nums">
                    {mp4Progress}%
                  </span>
                </div>
                <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-white/12">
                  <div
                    className="h-full rounded-full bg-[#D4A853] transition-all duration-150"
                    style={{ width: `${mp4Progress}%` }}
                  />
                </div>
              </div>
            ) : null}

            {statusMessage ? (
              <div className="mt-4 rounded-xl border border-white/12 bg-white/[0.06] px-4 py-3 text-sm font-bold text-white">
                {statusMessage}
              </div>
            ) : null}

            {pngPreviewUrl ? (
              <div className="mt-4 rounded-2xl border border-white/12 bg-[#090B0E] p-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={pngPreviewUrl}
                  alt="Exported PNG Preview"
                  className="max-h-56 w-full rounded-xl object-contain"
                />
              </div>
            ) : null}

            {isMlbb ? (
              <div className="mt-4">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  onClick={() => void handleCopyLfCaption()}
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#D4A853]/35 bg-[#D4A853]/12 text-sm font-bold text-[#F2DAA7] transition-colors hover:bg-[#D4A853]/20"
                >
                  {copiedCaption ? (
                    <Check className="size-4 text-[#6EC498]" />
                  ) : (
                    <MessageSquareText className="size-4" />
                  )}
                  {copiedCaption ? 'Copied LF Post Caption' : 'Copy FB / Discord LF Caption'}
                </motion.button>
              </div>
            ) : (
              <div className="mt-4 grid grid-cols-2 gap-2.5">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  onClick={() => void handleCopyLiveEmbed('readme')}
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-white/12 bg-white/[0.04] text-xs font-bold text-[#DCE2EC] transition-colors hover:bg-white/10 hover:text-white"
                >
                  {copiedEmbed === 'readme' ? (
                    <Check className="size-3.5 text-[#6EC498]" />
                  ) : (
                    <Code2 className="size-3.5 text-[#E5BF6F]" />
                  )}
                  {copiedEmbed === 'readme' ? 'Copied Markdown' : 'GitHub README'}
                </motion.button>

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  onClick={() => void handleCopyLiveEmbed('obs')}
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-white/12 bg-white/[0.04] text-xs font-bold text-[#DCE2EC] transition-colors hover:bg-white/10 hover:text-white"
                >
                  {copiedEmbed === 'obs' ? (
                    <Check className="size-3.5 text-[#6EC498]" />
                  ) : (
                    <MonitorPlay className="size-3.5 text-[#E5BF6F]" />
                  )}
                  {copiedEmbed === 'obs' ? 'Copied OBS URL' : 'OBS Overlay'}
                </motion.button>
              </div>
            )}

            <div className="mt-5 grid grid-cols-2 gap-2.5 border-t border-white/10 pt-5">
              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={handleCopyShareLink}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-white/12 bg-white/[0.06] text-sm font-bold text-white transition-colors hover:bg-white/12"
              >
                {copiedLink ? (
                  <Check className="size-4 text-[#6EC498]" />
                ) : (
                  <Link2 className="size-4" />
                )}
                {copiedLink ? 'Copied' : 'Copy Link'}
              </motion.button>

              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={handleDownloadJsonBackup}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-white/12 bg-white/[0.06] text-sm font-bold text-white transition-colors hover:bg-white/12"
              >
                <FileJson className="size-4" />
                Save Backup
              </motion.button>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
