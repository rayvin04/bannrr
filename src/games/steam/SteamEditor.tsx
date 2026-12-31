'use client';

import { useRef, useState } from 'react';
import {
  Check,
  Film,
  ImagePlus,
  LayoutGrid,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
  User,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useStudioStore } from '@/core/state/useStudioStore';
import {
  ACCENT_PALETTES,
  ASPECT_DIMENSIONS,
  CURATED_BACKDROPS,
  type AccentToneId,
  type AspectRatioId,
  type SteamLayoutId,
} from './types';

type EditorTab = 'profile' | 'media' | 'layout';

const STATUS_PRESETS = ['Playing Story Mode', 'LF Co-op', '100% Hunter', 'Chill Night'];
const HIGHLIGHT_PRESETS = ['HIGHLIGHT', 'BOSS FIGHT', 'CLUTCH', '100%'];

const LAYOUT_OPTIONS: Array<{ id: SteamLayoutId; name: string; desc: string }> = [
  { id: 'cinema', name: 'Cinema Frame', desc: 'Full-bleed shot or clip with lower HUD' },
  { id: 'dossier', name: 'Dossier Split', desc: 'Matte editorial column + framed shot' },
  { id: 'poster', name: 'Reel Poster', desc: 'Built for 9:16 TikTok, Reels & Stories' },
  { id: 'collector', name: 'Collector Card', desc: 'Framed floating card (supports clear edge)' },
];

function formatSeconds(sec: number): string {
  const safe = Math.max(0, sec);
  const mins = Math.floor(safe / 60);
  const rem = safe - mins * 60;
  return `${String(mins).padStart(2, '0')}:${rem.toFixed(1).padStart(4, '0')}`;
}

function ToggleRow({
  label,
  checked,
  onChange,
  hint,
}: {
  label: string;
  checked: boolean;
  onChange: (next: boolean) => void;
  hint?: string;
}) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3 py-1.5">
      <div>
        <div className="text-sm text-[#DCE1E9]">{label}</div>
        {hint ? <div className="text-[11px] text-[#7D8797]">{hint}</div> : null}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
          checked ? 'bg-[#D4A853]' : 'bg-white/15'
        }`}
      >
        <span
          className={`inline-block h-3.5 w-3.5 transform rounded-full bg-[#0A0C0F] transition-transform ${
            checked ? 'translate-x-4.5' : 'translate-x-1'
          }`}
        />
      </button>
    </label>
  );
}

export function SteamEditor() {
  const [tab, setTab] = useState<EditorTab>('profile');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const clipInputRef = useRef<HTMLInputElement>(null);

  const config = useStudioStore((s) => s.config);
  const clipObjectUrl = useStudioStore((s) => s.clipObjectUrl);
  const patchConfig = useStudioStore((s) => s.patchConfig);
  const updateConfig = useStudioStore((s) => s.updateConfig);
  const selectCuratedBackdrop = useStudioStore((s) => s.selectCuratedBackdrop);
  const uploadCustomBackdrop = useStudioStore((s) => s.uploadCustomBackdrop);
  const uploadHighlightClip = useStudioStore((s) => s.uploadHighlightClip);
  const clearHighlightClip = useStudioStore((s) => s.clearHighlightClip);
  const resetToDemo = useStudioStore((s) => s.resetToDemo);

  async function handleImageUpload(file?: File) {
    if (!file) return;
    setUploadError(null);
    if (!file.type.startsWith('image/')) {
      setUploadError('Choose a JPG, PNG, or WebP screenshot.');
      return;
    }
    await uploadCustomBackdrop(file);
  }

  async function handleClipUpload(file?: File) {
    if (!file) return;
    setUploadError(null);
    if (!file.type.startsWith('video/')) {
      setUploadError('Choose an MP4, WebM, or MOV gameplay clip.');
      return;
    }
    if (file.size > 150 * 1024 * 1024) {
      setUploadError('Keep clips under 150 MB for smooth browser export.');
      return;
    }

    const tempUrl = URL.createObjectURL(file);
    try {
      const duration = await new Promise<number>((resolve, reject) => {
        const v = document.createElement('video');
        v.preload = 'metadata';
        v.src = tempUrl;
        v.onloadedmetadata = () => resolve(Number.isFinite(v.duration) ? v.duration : 8);
        v.onerror = () => reject(new Error('Could not read video metadata'));
      });
      await uploadHighlightClip(file, duration);
    } catch {
      setUploadError('Browser could not decode this video format. Try standard MP4 (H.264).');
    } finally {
      URL.revokeObjectURL(tempUrl);
    }
  }

  function updateTrimStart(val: number) {
    const dur = config.clip.duration || 15;
    const clampedStart = Math.max(0, Math.min(val, dur - 1));
    let nextEnd = config.clip.trimEnd;
    if (nextEnd - clampedStart < 1) nextEnd = Math.min(dur, clampedStart + 1);
    if (nextEnd - clampedStart > 15) nextEnd = clampedStart + 15;
    updateConfig(
      (prev) => ({
        ...prev,
        clip: { ...prev.clip, trimStart: clampedStart, trimEnd: nextEnd },
      }),
      false
    );
  }

  function updateTrimEnd(val: number) {
    const dur = config.clip.duration || 15;
    const clampedEnd = Math.max(1, Math.min(val, dur));
    let nextStart = config.clip.trimStart;
    if (clampedEnd - nextStart < 1) nextStart = Math.max(0, clampedEnd - 1);
    if (clampedEnd - nextStart > 15) nextStart = clampedEnd - 15;
    updateConfig(
      (prev) => ({
        ...prev,
        clip: { ...prev.clip, trimStart: nextStart, trimEnd: clampedEnd },
      }),
      false
    );
  }

  const clipSpan = Math.max(0, config.clip.trimEnd - config.clip.trimStart);

  return (
    <aside className="flex h-full flex-col border-t border-white/10 bg-[#101319]/92 backdrop-blur-md lg:w-[392px] lg:shrink-0 lg:border-t-0 lg:border-r">
      {/* 3 Straight-to-the-Point Tabs */}
      <div className="grid grid-cols-3 border-b border-white/10 bg-[#0D1015]/75 p-1.5">
        {(
          [
            { id: 'profile', label: 'Profile', icon: User },
            { id: 'media', label: 'Backdrop & Clip', icon: Film },
            { id: 'layout', label: 'Layout', icon: LayoutGrid },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition ${
                active
                  ? 'bg-[#1D232E] text-[#F2F4F8]'
                  : 'text-[#8792A3] hover:text-[#DCE1E9]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Tab Body */}
      <div className="flex-1 space-y-5 overflow-y-auto p-4 lg:p-5">
        {tab === 'profile' ? (
          <>
            {/* Active Steam Profile Summary */}
            <div className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#151922] p-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="truncate text-sm font-semibold text-[#F2F4F8]">
                    {config.profile.personaName}
                  </span>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                      config.profile.isDemo
                        ? 'bg-[#D4A853]/18 text-[#D4A853]'
                        : 'bg-[#6EC498]/18 text-[#6EC498]'
                    }`}
                  >
                    {config.profile.isDemo ? 'Demo' : 'Live Steam'}
                  </span>
                </div>
                <div className="mt-0.5 truncate font-[family-name:var(--font-mono)] text-[11px] text-[#7D8797]">
                  Friend Code {config.profile.friendCode || '—'}
                </div>
              </div>
              <button
                type="button"
                onClick={resetToDemo}
                title="Reset to Demo Profile"
                className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#1C212C] px-2.5 py-1.5 text-xs text-[#A8B2C1] hover:text-[#EDEFF2]"
              >
                <RotateCcw className="h-3 w-3" />
                Reset
              </button>
            </div>

            {/* Identity Overrides */}
            <div className="space-y-3">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#9BA6B6]">
                  Display name override
                </label>
                <input
                  type="text"
                  value={config.displayNameOverride}
                  onChange={(e) => patchConfig({ displayNameOverride: e.target.value })}
                  placeholder={config.profile.personaName}
                  className="w-full rounded-lg border border-white/10 bg-[#151922] px-3 py-2 text-sm text-[#EDEFF2] placeholder-[#646F80] focus:border-[#D4A853]/60 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#9BA6B6]">
                  Tagline
                </label>
                <input
                  type="text"
                  value={config.tagline}
                  onChange={(e) => patchConfig({ tagline: e.target.value })}
                  placeholder="Short bio, favorite genre, or LFG note"
                  className="w-full rounded-lg border border-white/10 bg-[#151922] px-3 py-2 text-sm text-[#EDEFF2] placeholder-[#646F80] focus:border-[#D4A853]/60 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#9BA6B6]">
                  Status badge
                </label>
                <input
                  type="text"
                  value={config.statusTag}
                  onChange={(e) => patchConfig({ statusTag: e.target.value })}
                  placeholder="Leave blank to hide"
                  className="w-full rounded-lg border border-white/10 bg-[#151922] px-3 py-2 text-sm text-[#EDEFF2] placeholder-[#646F80] focus:border-[#D4A853]/60 focus:outline-none"
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {STATUS_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => patchConfig({ statusTag: preset })}
                      className="rounded-md border border-white/10 bg-[#161B24] px-2 py-1 text-[11px] text-[#9BA6B6] transition hover:border-white/20 hover:text-[#EDEFF2]"
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Card Elements */}
            <div className="space-y-1 border-t border-white/10 pt-4">
              <ToggleRow
                label="Steam Level badge"
                checked={config.showLevel}
                onChange={(v) => patchConfig({ showLevel: v })}
              />
              <ToggleRow
                label="Library stats (games & hours)"
                checked={config.showStats}
                onChange={(v) => patchConfig({ showStats: v })}
              />
              <ToggleRow
                label="Top played games"
                checked={config.showTopGames}
                onChange={(v) => patchConfig({ showTopGames: v })}
              />
              <ToggleRow
                label="Points Shop avatar frame"
                checked={config.showAvatarFrame}
                onChange={(v) => patchConfig({ showAvatarFrame: v })}
              />
              <ToggleRow
                label="Friend Code"
                checked={config.showFriendCode}
                onChange={(v) => patchConfig({ showFriendCode: v })}
              />
              <ToggleRow
                label="Scannable Steam QR code"
                checked={config.showQrCode}
                onChange={(v) => patchConfig({ showQrCode: v })}
              />
            </div>

            {/* Manual Games Override (Great for Private Steam Profiles) */}
            <div className="border-t border-white/10 pt-4">
              <ToggleRow
                label="Edit top games manually"
                hint="Useful if your Steam game library is set to Private"
                checked={config.useManualGames}
                onChange={(v) => patchConfig({ useManualGames: v })}
              />

              {config.useManualGames ? (
                <div className="mt-3 space-y-2">
                  {config.manualGames.map((row, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={row.name}
                        onChange={(e) => {
                          const next = [...config.manualGames];
                          next[idx] = { ...next[idx], name: e.target.value };
                          patchConfig({ manualGames: next });
                        }}
                        placeholder={`Game #${idx + 1}`}
                        className="flex-1 rounded-lg border border-white/10 bg-[#151922] px-2.5 py-1.5 text-xs text-[#EDEFF2] placeholder-[#646F80] focus:border-[#D4A853]/60 focus:outline-none"
                      />
                      <input
                        type="text"
                        value={row.hours}
                        onChange={(e) => {
                          const next = [...config.manualGames];
                          next[idx] = { ...next[idx], hours: e.target.value };
                          patchConfig({ manualGames: next });
                        }}
                        placeholder="Hrs"
                        className="w-16 rounded-lg border border-white/10 bg-[#151922] px-2.5 py-1.5 font-[family-name:var(--font-mono)] text-xs text-[#EDEFF2] placeholder-[#646F80] focus:border-[#D4A853]/60 focus:outline-none"
                      />
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          </>
        ) : null}

        {tab === 'media' ? (
          <>
            {/* Upload Custom Screenshot & Steam Recording Clip */}
            <div className="grid grid-cols-2 gap-2.5">
              <input
                ref={imageInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => {
                  void handleImageUpload(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => imageInputRef.current?.click()}
                className={`flex flex-col items-start gap-1.5 rounded-xl border p-3 text-left transition ${
                  config.backdropType === 'upload'
                    ? 'border-[#D4A853]/60 bg-[#D4A853]/12'
                    : 'border-white/10 bg-[#151922] hover:border-white/20'
                }`}
              >
                <ImagePlus className="h-4 w-4 text-[#EDEFF2]" />
                <div className="text-xs font-semibold text-[#F2F4F8]">Upload screenshot</div>
                <div className="text-[11px] text-[#7D8797]">Stays on device</div>
              </button>

              <input
                ref={clipInputRef}
                type="file"
                accept="video/mp4,video/webm,video/quicktime"
                className="hidden"
                onChange={(e) => {
                  void handleClipUpload(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => clipInputRef.current?.click()}
                className={`flex flex-col items-start gap-1.5 rounded-xl border p-3 text-left transition ${
                  config.backdropType === 'clip'
                    ? 'border-[#D4A853]/60 bg-[#D4A853]/12'
                    : 'border-white/10 bg-[#151922] hover:border-white/20'
                }`}
              >
                <Film className="h-4 w-4 text-[#D4A853]" />
                <div className="text-xs font-semibold text-[#F2F4F8]">Steam Recording clip</div>
                <div className="text-[11px] text-[#7D8797]">5–15s MP4 + audio</div>
              </button>
            </div>

            {uploadError ? (
              <div className="rounded-lg border border-[#D95B66]/35 bg-[#D95B66]/10 px-3 py-2 text-xs text-[#F4B8BE]">
                {uploadError}
              </div>
            ) : null}

            {/* Active Video Clip Trimmer (5-15s) */}
            {clipObjectUrl ? (
              <div className="space-y-3 rounded-xl border border-[#D4A853]/30 bg-[#151922] p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold text-[#F2F4F8]">
                      {config.clip.fileName || 'Gameplay clip'}
                    </div>
                    <div className="font-[family-name:var(--font-mono)] text-[11px] text-[#D4A853]">
                      {formatSeconds(config.clip.trimStart)} – {formatSeconds(config.clip.trimEnd)} ({clipSpan.toFixed(1)}s)
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        updateConfig((prev) => ({
                          ...prev,
                          clip: { ...prev.clip, muted: !prev.clip.muted },
                        }))
                      }
                      title={config.clip.muted ? 'Unmute clip audio' : 'Mute clip audio'}
                      className="rounded-lg border border-white/10 bg-[#1D232E] p-1.5 text-[#DCE1E9] hover:bg-[#272F3D]"
                    >
                      {config.clip.muted ? (
                        <VolumeX className="h-3.5 w-3.5 text-[#D95B66]" />
                      ) : (
                        <Volume2 className="h-3.5 w-3.5 text-[#6EC498]" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={clearHighlightClip}
                      title="Remove clip"
                      className="rounded-lg border border-white/10 bg-[#1D232E] p-1.5 text-[#8E98A8] hover:text-[#F4B8BE]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {config.backdropType !== 'clip' ? (
                  <button
                    type="button"
                    onClick={() => patchConfig({ backdropType: 'clip' })}
                    className="w-full rounded-lg border border-[#D4A853]/40 bg-[#D4A853]/12 py-1.5 text-xs font-medium text-[#D4A853]"
                  >
                    Use uploaded clip as backdrop
                  </button>
                ) : null}

                <div className="space-y-2">
                  <div>
                    <div className="mb-1 flex justify-between text-[11px] text-[#8E98A8]">
                      <span>Start</span>
                      <span className="font-[family-name:var(--font-mono)]">
                        {formatSeconds(config.clip.trimStart)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={Math.max(1, config.clip.duration - 1)}
                      step={0.1}
                      value={config.clip.trimStart}
                      onChange={(e) => updateTrimStart(parseFloat(e.target.value))}
                      className="w-full"
                    />
                  </div>
                  <div>
                    <div className="mb-1 flex justify-between text-[11px] text-[#8E98A8]">
                      <span>End (max 15s span)</span>
                      <span className="font-[family-name:var(--font-mono)]">
                        {formatSeconds(config.clip.trimEnd)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={Math.max(1, config.clip.duration)}
                      step={0.1}
                      value={config.clip.trimEnd}
                      onChange={(e) => updateTrimEnd(parseFloat(e.target.value))}
                      className="w-full"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] text-[#8E98A8]">Highlight tag</label>
                  <input
                    type="text"
                    value={config.clip.highlightTag}
                    onChange={(e) =>
                      updateConfig((prev) => ({
                        ...prev,
                        clip: { ...prev.clip, highlightTag: e.target.value },
                      }))
                    }
                    placeholder="Leave blank to hide"
                    className="w-full rounded-lg border border-white/10 bg-[#0E1117] px-2.5 py-1.5 font-[family-name:var(--font-mono)] text-xs text-[#EDEFF2] focus:border-[#D4A853]/60 focus:outline-none"
                  />
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {HIGHLIGHT_PRESETS.map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() =>
                          updateConfig((prev) => ({
                            ...prev,
                            clip: { ...prev.clip, highlightTag: tag },
                          }))
                        }
                        className="rounded border border-white/10 bg-[#1B212C] px-2 py-0.5 font-[family-name:var(--font-mono)] text-[10px] text-[#A8B2C1] hover:text-[#EDEFF2]"
                      >
                        {tag}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : null}

            {/* Optional Steam Points Shop Background */}
            {config.profile.cosmetics.profileBackgroundUrl ? (
              <button
                type="button"
                onClick={() => patchConfig({ backdropType: 'steam' })}
                className={`w-full rounded-xl border px-3.5 py-2.5 text-left text-xs font-medium transition ${
                  config.backdropType === 'steam'
                    ? 'border-[#D4A853]/60 bg-[#D4A853]/12 text-[#F2F4F8]'
                    : 'border-white/10 bg-[#151922] text-[#CDD4DF] hover:border-white/20'
                }`}
              >
                Use equipped Steam Points Shop background
              </button>
            ) : null}

            {/* Curated Real Game Screenshots (Batman & LEGO, No Subtitles) */}
            <div>
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-medium text-[#9BA6B6]">Curated game screenshots</span>
                <span className="text-[11px] text-[#6F7A8A]">Batman & LEGO</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {CURATED_BACKDROPS.map((item) => {
                  const selected =
                    config.backdropType === 'curated' && config.curatedBackdropId === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => selectCuratedBackdrop(item.id)}
                      className={`group relative overflow-hidden rounded-xl border text-left transition ${
                        selected
                          ? 'border-[#D4A853] ring-1 ring-[#D4A853]/40'
                          : 'border-white/10 hover:border-white/25'
                      }`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={item.url}
                        alt={item.label}
                        className="h-20 w-full object-cover transition duration-300 group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
                      <div className="absolute right-2 bottom-1.5 left-2">
                        <div className="truncate text-[11px] font-semibold text-[#F2F4F8]">
                          {item.label}
                        </div>
                        <div className="truncate text-[10px] text-[#A0AAB8]">{item.game}</div>
                      </div>
                      {selected ? (
                        <span className="absolute top-1.5 right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#D4A853] text-[#0A0C0F]">
                          <Check className="h-2.5 w-2.5 stroke-[3]" />
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Minimal Framing Fine-Tune */}
            <div className="space-y-3 border-t border-white/10 pt-4">
              <div className="flex items-center gap-1.5 text-xs font-medium text-[#9BA6B6]">
                <SlidersHorizontal className="h-3.5 w-3.5" />
                Framing & contrast
              </div>

              <div>
                <div className="mb-1 flex justify-between text-[11px] text-[#8E98A8]">
                  <span>Dark scrim</span>
                  <span className="font-[family-name:var(--font-mono)]">
                    {Math.round(config.scrimStrength * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.35}
                  max={0.88}
                  step={0.01}
                  value={config.scrimStrength}
                  onChange={(e) => patchConfig({ scrimStrength: parseFloat(e.target.value) }, false)}
                  className="w-full"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="mb-1 flex justify-between text-[11px] text-[#8E98A8]">
                    <span>Focus X</span>
                    <span className="font-[family-name:var(--font-mono)]">
                      {Math.round(config.backdropFocalX * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.01}
                    value={config.backdropFocalX}
                    onChange={(e) =>
                      patchConfig({ backdropFocalX: parseFloat(e.target.value) }, false)
                    }
                    className="w-full"
                  />
                </div>
                <div>
                  <div className="mb-1 flex justify-between text-[11px] text-[#8E98A8]">
                    <span>Focus Y</span>
                    <span className="font-[family-name:var(--font-mono)]">
                      {Math.round(config.backdropFocalY * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.01}
                    value={config.backdropFocalY}
                    onChange={(e) =>
                      patchConfig({ backdropFocalY: parseFloat(e.target.value) }, false)
                    }
                    className="w-full"
                  />
                </div>
              </div>
            </div>
          </>
        ) : null}

        {tab === 'layout' ? (
          <>
            {/* 4 Hand-Crafted Presets */}
            <div>
              <div className="mb-2 text-xs font-medium text-[#9BA6B6]">Card layout</div>
              <div className="grid grid-cols-1 gap-2">
                {LAYOUT_OPTIONS.map((opt) => {
                  const active = config.layout === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        const patch: { layout: SteamLayoutId; aspectRatio?: AspectRatioId } = {
                          layout: opt.id,
                        };
                        if (opt.id === 'poster' && config.aspectRatio === '16:9') {
                          patch.aspectRatio = '9:16';
                        }
                        patchConfig(patch);
                      }}
                      className={`flex items-center justify-between rounded-xl border px-3.5 py-3 text-left transition ${
                        active
                          ? 'border-[#D4A853]/70 bg-[#D4A853]/12'
                          : 'border-white/10 bg-[#151922] hover:border-white/20'
                      }`}
                    >
                      <div>
                        <div className="text-sm font-semibold text-[#F2F4F8]">{opt.name}</div>
                        <div className="mt-0.5 text-xs text-[#8E98A8]">{opt.desc}</div>
                      </div>
                      {active ? <Check className="h-4 w-4 shrink-0 text-[#D4A853]" /> : null}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Aspect Ratio */}
            <div className="border-t border-white/10 pt-4">
              <div className="mb-2 text-xs font-medium text-[#9BA6B6]">Canvas format</div>
              <div className="grid grid-cols-2 gap-2">
                {(Object.keys(ASPECT_DIMENSIONS) as AspectRatioId[]).map((ratio) => {
                  const info = ASPECT_DIMENSIONS[ratio];
                  const active = config.aspectRatio === ratio;
                  return (
                    <button
                      key={ratio}
                      type="button"
                      onClick={() => patchConfig({ aspectRatio: ratio })}
                      className={`rounded-xl border px-3 py-2 text-left transition ${
                        active
                          ? 'border-[#D4A853]/70 bg-[#D4A853]/12'
                          : 'border-white/10 bg-[#151922] hover:border-white/20'
                      }`}
                    >
                      <div className="font-[family-name:var(--font-mono)] text-xs font-semibold text-[#F2F4F8]">
                        {info.label}
                      </div>
                      <div className="text-[11px] text-[#8E98A8]">{info.hint}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Accent Tone (Restrained, Non-Neon) */}
            <div className="border-t border-white/10 pt-4">
              <div className="mb-2 text-xs font-medium text-[#9BA6B6]">Accent tone</div>
              <div className="grid grid-cols-5 gap-2">
                {(Object.keys(ACCENT_PALETTES) as AccentToneId[]).map((toneId) => {
                  const palette = ACCENT_PALETTES[toneId];
                  const active = config.accentTone === toneId;
                  return (
                    <button
                      key={toneId}
                      type="button"
                      title={palette.label}
                      onClick={() => patchConfig({ accentTone: toneId })}
                      className={`flex flex-col items-center gap-1.5 rounded-xl border p-2 transition ${
                        active
                          ? 'border-white/40 bg-[#1D232E]'
                          : 'border-white/10 bg-[#151922] hover:border-white/20'
                      }`}
                    >
                      <span
                        className="h-5 w-5 rounded-full border border-white/20"
                        style={{ backgroundColor: palette.primary }}
                      />
                      <span className="text-[10px] text-[#9BA6B6]">
                        {palette.label.split(' ')[1] || palette.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Export Options & Watermark Toggle */}
            <div className="space-y-1 border-t border-white/10 pt-4">
              {config.layout === 'collector' ? (
                <ToggleRow
                  label="Transparent outer margin"
                  hint="Exports floating Collector Card on clear PNG background"
                  checked={config.transparentOuter}
                  onChange={(v) => patchConfig({ transparentOuter: v })}
                />
              ) : null}

              <ToggleRow
                label="Show bannrr micro-mark"
                hint="Free to toggle off anytime"
                checked={config.showWatermark}
                onChange={(v) => patchConfig({ showWatermark: v })}
              />
            </div>
          </>
        ) : null}
      </div>

      {/* Clean Non-Affiliation & Open-Source Footer */}
      <div className="border-t border-white/10 bg-[#0C0F14]/85 px-4 py-2.5 text-[11px] text-[#6E7889]">
        Open-source MIT · Zero database · Not affiliated with Valve or Steam
      </div>
    </aside>
  );
}
