'use client';

import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Download,
  FileJson,
  Film,
  Image as ImageIcon,
  Link2,
  Loader2,
  X,
} from 'lucide-react';
import { useStudioStore } from '@/core/state/useStudioStore';
import {
  deliverExportFile,
  isInAppBrowser,
  renderSteamCardToPng,
  slugifyFilename,
} from '@/core/export/download';
import { exportSteamCardMp4 } from '@/core/video/mp4Exporter';
import { ASPECT_DIMENSIONS } from '@/games/steam/types';
import { preloadSteamRenderAssets } from '@/games/steam/renderer';

interface ExportModalProps {
  open: boolean;
  onClose: () => void;
  getPreviewVideo: () => HTMLVideoElement | null;
}

export function ExportModal({ open, onClose, getPreviewVideo }: ExportModalProps) {
  const config = useStudioStore((s) => s.config);
  const uploadedBackdropUrl = useStudioStore((s) => s.uploadedBackdropUrl);
  const clipBlob = useStudioStore((s) => s.clipBlob);
  const clipObjectUrl = useStudioStore((s) => s.clipObjectUrl);
  const createShareableUrl = useStudioStore((s) => s.createShareableUrl);
  const exportBackupJson = useStudioStore((s) => s.exportBackupJson);

  const [inApp, setInApp] = useState(false);
  const [pngBusy, setPngBusy] = useState(false);
  const [pngPreviewUrl, setPngPreviewUrl] = useState<string | null>(null);
  const [mp4Busy, setMp4Busy] = useState(false);
  const [mp4Progress, setMp4Progress] = useState(0);
  const [mp4Stage, setMp4Stage] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setInApp(isInAppBrowser());
      setStatusMessage(null);
      setPngPreviewUrl(null);
    }
  }, [open]);

  if (!open) return null;

  const dims = ASPECT_DIMENSIONS[config.aspectRatio];
  const baseName = slugifyFilename(config.displayNameOverride || config.profile.personaName);
  const hasClip = config.backdropType === 'clip' && Boolean(clipObjectUrl);
  const clipDuration = hasClip
    ? Math.max(1, Math.min(15, config.clip.trimEnd - config.clip.trimStart))
    : 4;

  async function handleExportPng() {
    setPngBusy(true);
    setStatusMessage(null);
    try {
      const assets = await preloadSteamRenderAssets(config, uploadedBackdropUrl);
      const { blob, dataUrl } = await renderSteamCardToPng(config, assets, getPreviewVideo());
      setPngPreviewUrl(dataUrl);
      const mode = await deliverExportFile(blob, `${baseName}-bannrr.png`);
      setStatusMessage(
        mode === 'shared'
          ? 'Opened device share sheet. You can also long-press the preview below to save.'
          : `Downloaded ${baseName}-bannrr.png (${dims.width}×${dims.height})`
      );
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'PNG export failed.');
    } finally {
      setPngBusy(false);
    }
  }

  async function handleExportMp4() {
    setMp4Busy(true);
    setMp4Progress(2);
    setMp4Stage('Preparing renderer');
    setStatusMessage(null);

    try {
      const assets = await preloadSteamRenderAssets(config, uploadedBackdropUrl);
      const result = await exportSteamCardMp4({
        config,
        assets,
        clipBlob,
        clipObjectUrl,
        fps: 30,
        onProgress: (pct, stage) => {
          setMp4Progress(pct);
          setMp4Stage(stage);
        },
      });
      const filename = `${baseName}-bannrr.${result.extension}`;
      await deliverExportFile(result.blob, filename);
      setStatusMessage(
        `Exported ${filename} (${clipDuration.toFixed(1)}s${hasClip && !config.clip.muted ? ', with audio' : ', silent'})`
      );
    } catch (err) {
      setStatusMessage(
        err instanceof Error
          ? err.message
          : 'Video export failed. Try Chrome or Edge for hardware WebCodecs MP4.'
      );
    } finally {
      setMp4Busy(false);
    }
  }

  async function handleCopyShareLink() {
    const url = createShareableUrl();
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      setStatusMessage('Copy failed — copy the link manually from your address bar.');
    }
  }

  function handleDownloadJsonBackup() {
    const json = exportBackupJson();
    const blob = new Blob([json], { type: 'application/json' });
    void deliverExportFile(blob, `${baseName}.bannrr.json`);
    setStatusMessage('Downloaded local project backup (.bannrr.json).');
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={() => (!mp4Busy ? onClose() : undefined)}
    >
      <div
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-white/12 bg-[#11151C] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="font-[family-name:var(--font-display)] text-lg font-bold text-[#F2F4F8]">
              Export banner
            </h2>
            <p className="mt-0.5 font-[family-name:var(--font-mono)] text-xs text-[#8E98A8]">
              {dims.width}×{dims.height} ({config.aspectRatio}) · Rendered locally in your browser
            </p>
          </div>
          <button
            type="button"
            disabled={mp4Busy}
            onClick={onClose}
            className="rounded-lg p-1 text-[#8E98A8] hover:bg-white/5 hover:text-[#EDEFF2] disabled:opacity-30"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {inApp ? (
          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#D4A853]/35 bg-[#D4A853]/10 p-3 text-xs leading-relaxed text-[#EED5A3]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              You opened Bannrr inside an in-app browser (Facebook, Messenger, TikTok, or Discord).
              If downloads are blocked, tap the top menu (<span className="font-semibold">...</span>
              ) and pick <span className="font-semibold">Open in Chrome / Safari</span> — or
              long-press the PNG preview below to save.
            </div>
          </div>
        ) : null}

        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            disabled={pngBusy || mp4Busy}
            onClick={handleExportPng}
            className="flex flex-col items-start gap-2 rounded-xl border border-white/12 bg-[#171C25] p-4 text-left transition hover:border-white/25 hover:bg-[#1D2330] disabled:opacity-50"
          >
            <div className="flex w-full items-center justify-between">
              <ImageIcon className="h-5 w-5 text-[#EDEFF2]" />
              {pngBusy ? <Loader2 className="h-4 w-4 animate-spin text-[#D4A853]" /> : <Download className="h-4 w-4 text-[#8E98A8]" />}
            </div>
            <div>
              <div className="text-sm font-semibold text-[#F2F4F8]">Download PNG</div>
              <div className="mt-0.5 text-xs text-[#8E98A8]">
                Crisp {dims.width}×{dims.height} static image
                {config.layout === 'collector' && config.transparentOuter ? ' (transparent edge)' : ''}
              </div>
            </div>
          </button>

          <button
            type="button"
            disabled={mp4Busy || pngBusy}
            onClick={handleExportMp4}
            className="flex flex-col items-start gap-2 rounded-xl border border-[#D4A853]/35 bg-[#D4A853]/10 p-4 text-left transition hover:border-[#D4A853]/60 hover:bg-[#D4A853]/16 disabled:opacity-50"
          >
            <div className="flex w-full items-center justify-between">
              <Film className="h-5 w-5 text-[#D4A853]" />
              {mp4Busy ? <Loader2 className="h-4 w-4 animate-spin text-[#D4A853]" /> : <Download className="h-4 w-4 text-[#D4A853]" />}
            </div>
            <div>
              <div className="text-sm font-semibold text-[#F2F4F8]">Export MP4</div>
              <div className="mt-0.5 text-xs text-[#B9B09A]">
                {hasClip
                  ? `${clipDuration.toFixed(1)}s highlight clip${config.clip.muted ? ' (muted)' : ' + audio'}`
                  : '4.0s smooth motion loop (H.264)'}
              </div>
            </div>
          </button>
        </div>

        {mp4Busy ? (
          <div className="mt-4 rounded-xl border border-white/10 bg-[#141820] p-3.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#CDD4DF]">{mp4Stage}</span>
              <span className="font-[family-name:var(--font-mono)] text-[#D4A853]">
                {mp4Progress}%
              </span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-[#D4A853] transition-all duration-150"
                style={{ width: `${mp4Progress}%` }}
              />
            </div>
          </div>
        ) : null}

        {statusMessage ? (
          <div className="mt-4 rounded-xl border border-white/10 bg-[#151A22] px-3.5 py-2.5 text-xs text-[#CDD4DF]">
            {statusMessage}
          </div>
        ) : null}

        {pngPreviewUrl ? (
          <div className="mt-4 rounded-xl border border-white/10 bg-[#0B0E12] p-3">
            <p className="mb-2 text-xs text-[#8E98A8]">
              Preview ready — right-click or long-press image to save directly:
            </p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={pngPreviewUrl}
              alt="Exported Steam Banner PNG"
              className="max-h-56 w-full rounded-lg object-contain"
            />
          </div>
        ) : null}

        <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-white/10 pt-4">
          <button
            type="button"
            onClick={handleCopyShareLink}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-[#171C25] px-3 py-2 text-xs font-medium text-[#CDD4DF] transition hover:bg-[#1E2531]"
          >
            {copiedLink ? <Check className="h-3.5 w-3.5 text-[#6EC498]" /> : <Link2 className="h-3.5 w-3.5" />}
            {copiedLink ? 'Share link copied' : 'Copy preset link'}
          </button>

          <button
            type="button"
            onClick={handleDownloadJsonBackup}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-[#171C25] px-3 py-2 text-xs font-medium text-[#CDD4DF] transition hover:bg-[#1E2531]"
          >
            <FileJson className="h-3.5 w-3.5" />
            Save .bannrr.json
          </button>
        </div>
      </div>
    </div>
  );
}
