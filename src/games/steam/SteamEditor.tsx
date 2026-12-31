'use client';

import { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Film,
  ImagePlus,
  LayoutGrid,
  Palette,
  RotateCcw,
  Sparkles,
  Trash2,
  User,
  Volume2,
  VolumeX,
  Wand2,
} from 'lucide-react';
import { useStudioStore } from '@/core/state/useStudioStore';
import {
  ACCENT_PALETTES,
  ALL_STAT_META,
  ASPECT_DIMENSIONS,
  type AccentToneId,
  type AspectRatioId,
  type CardFinishId,
  type CardPositionId,
  type EffectDensityId,
  type EffectTypeId,
  type ExportFps,
  type HighlightModeId,
  type StatKeyId,
  type SteamLayoutId,
} from './types';
import { preloadSteamRenderAssets } from './renderer';
import { extractAccentHexFromImage } from '@/core/canvas/effects';
import { cn } from '@/lib/cn';

type EditorTab = 'profile' | 'highlight' | 'style';

const SPRING = { type: 'spring' as const, bounce: 0, visualDuration: 0.3 };
const SWITCH_SPRING = { type: 'spring' as const, bounce: 0.12, visualDuration: 0.24 };

const LAYOUT_OPTIONS: Array<{ id: SteamLayoutId; name: string; tag: string }> = [
  { id: 'cinema', name: 'Centered', tag: 'Floating Card' },
  { id: 'dossier', name: 'Full Banner', tag: 'Edge to Edge' },
  { id: 'poster', name: 'Poster', tag: '9:16 Reel' },
  { id: 'collector', name: 'Collector', tag: 'Clear Margin' },
];

const HIGHLIGHT_MODES: Array<{ id: HighlightModeId; label: string }> = [
  { id: 'spotlight', label: 'Spotlight' },
  { id: 'top3', label: 'Top 3' },
  { id: 'recent', label: 'Recent' },
  { id: 'custom', label: 'Custom' },
];

const CARD_FINISHES: Array<{ id: CardFinishId; label: string }> = [
  { id: 'glass', label: 'Glass' },
  { id: 'matte', label: 'Matte' },
  { id: 'foil', label: 'Foil Edge' },
  { id: 'minimal', label: 'Minimal' },
];

const EFFECT_TYPES: Array<{ id: EffectTypeId; label: string }> = [
  { id: 'none', label: 'None' },
  { id: 'rain', label: 'Rain' },
  { id: 'dust', label: 'Dust' },
  { id: 'embers', label: 'Embers' },
  { id: 'snow', label: 'Snow' },
];

const ALL_STAT_KEYS: StatKeyId[] = ['games', 'hours', 'level', 'joined', 'badges', 'friends'];

const RATIO_LABELS: Record<AspectRatioId, string> = {
  '16:9': 'Banner',
  '4:5': 'Feed',
  '9:16': 'Reels',
  '1:1': 'Square',
};

function formatSeconds(sec: number): string {
  const safe = Math.max(0, sec);
  const mins = Math.floor(safe / 60);
  const rem = safe - mins * 60;
  return `${String(mins).padStart(2, '0')}:${rem.toFixed(1).padStart(4, '0')}`;
}

function SpringSwitch({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex w-full items-center justify-between gap-3 rounded-xl px-1 py-2 text-left transition-colors hover:bg-white/[0.03]"
    >
      <span className="text-[15px] font-bold text-[#EEF1F5]">{label}</span>
      <span
        className={cn(
          'flex h-7 w-12 shrink-0 items-center rounded-full p-1 transition-colors',
          checked ? 'justify-end bg-[#D4A853]' : 'justify-start bg-white/16'
        )}
      >
        <motion.span
          layout
          transition={SWITCH_SPRING}
          className="size-5 rounded-full bg-[#090B0E] shadow-sm"
        />
      </span>
    </button>
  );
}

function ToggleChip({
  label,
  active,
  onToggle,
}: {
  label: string;
  active: boolean;
  onToggle: () => void;
}) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.96 }}
      onClick={onToggle}
      className={cn(
        'flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-sm font-bold transition-colors',
        active
          ? 'border-[#D4A853]/65 bg-[#D4A853]/16 text-white'
          : 'border-white/10 bg-white/[0.04] text-[#9AA4B4] hover:border-white/20 hover:text-[#E5E9F0]'
      )}
    >
      <span className="truncate">{label}</span>
      <span
        className={cn(
          'flex size-5 shrink-0 items-center justify-center rounded-full transition-colors',
          active ? 'bg-[#D4A853] text-[#090B0E]' : 'bg-white/10 text-transparent'
        )}
      >
        <Check className="size-3 stroke-[3]" />
      </span>
    </motion.button>
  );
}

export function SteamEditor() {
  const [tab, setTab] = useState<EditorTab>('profile');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [samplingAuto, setSamplingAuto] = useState(false);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const showcaseImageInputRef = useRef<HTMLInputElement>(null);
  const clipInputRef = useRef<HTMLInputElement>(null);

  const config = useStudioStore((s) => s.config);
  const uploadedBackdropUrl = useStudioStore((s) => s.uploadedBackdropUrl);
  const customShowcaseImageUrl = useStudioStore((s) => s.customShowcaseImageUrl);
  const clipObjectUrl = useStudioStore((s) => s.clipObjectUrl);
  const patchConfig = useStudioStore((s) => s.patchConfig);
  const updateConfig = useStudioStore((s) => s.updateConfig);
  const uploadCustomBackdrop = useStudioStore((s) => s.uploadCustomBackdrop);
  const uploadCustomShowcaseImage = useStudioStore((s) => s.uploadCustomShowcaseImage);
  const clearCustomShowcaseImage = useStudioStore((s) => s.clearCustomShowcaseImage);
  const uploadHighlightClip = useStudioStore((s) => s.uploadHighlightClip);
  const clearHighlightClip = useStudioStore((s) => s.clearHighlightClip);
  const resetToDemo = useStudioStore((s) => s.resetToDemo);

  async function handleAutoColors() {
    setSamplingAuto(true);
    try {
      const assets = await preloadSteamRenderAssets(
        config,
        uploadedBackdropUrl,
        customShowcaseImageUrl
      );
      const hex = extractAccentHexFromImage(assets.backdropImage || assets.avatarImage);
      patchConfig({ accentTone: 'auto', customAccentHex: hex });
    } finally {
      setSamplingAuto(false);
    }
  }

  async function handleImageUpload(file?: File) {
    if (!file) return;
    setUploadError(null);
    if (!file.type.startsWith('image/')) {
      setUploadError('JPG, PNG, or WebP only');
      return;
    }
    await uploadCustomBackdrop(file);
  }

  async function handleShowcaseImageUpload(file?: File) {
    if (!file) return;
    setUploadError(null);
    if (!file.type.startsWith('image/')) {
      setUploadError('JPG, PNG, or WebP only');
      return;
    }
    await uploadCustomShowcaseImage(file);
  }

  async function handleClipUpload(file?: File) {
    if (!file) return;
    setUploadError(null);
    if (!file.type.startsWith('video/')) {
      setUploadError('MP4, WebM, or MOV only');
      return;
    }
    if (file.size > 150 * 1024 * 1024) {
      setUploadError('Max clip size: 150 MB');
      return;
    }

    const tempUrl = URL.createObjectURL(file);
    try {
      const duration = await new Promise<number>((resolve, reject) => {
        const v = document.createElement('video');
        v.preload = 'metadata';
        v.src = tempUrl;
        v.onloadedmetadata = () => resolve(Number.isFinite(v.duration) ? v.duration : 8);
        v.onerror = () => reject(new Error('Decode failed'));
      });
      await uploadHighlightClip(file, duration);
    } catch {
      setUploadError('Unsupported video codec');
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

  function toggleStat(stat: StatKeyId) {
    const current = config.selectedStats;
    if (current.includes(stat)) {
      if (current.length <= 1) return;
      patchConfig({ selectedStats: current.filter((k) => k !== stat) });
    } else {
      if (current.length >= 4) return;
      patchConfig({ selectedStats: [...current, stat] });
    }
  }

  function moveStat(index: number, delta: -1 | 1) {
    const next = [...config.selectedStats];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    patchConfig({ selectedStats: next });
  }

  const clipSpan = Math.max(0, config.clip.trimEnd - config.clip.trimStart);
  const pickableMap = new Map(config.profile.topGames.map((g) => [g.appid, g]));
  for (const g of config.profile.recentGames) {
    if (!pickableMap.has(g.appid)) pickableMap.set(g.appid, g);
  }
  const pickableGames = Array.from(pickableMap.values());
  const isLandscape = config.aspectRatio === '16:9';

  return (
    <aside className="bannrr-glass flex h-full flex-col border-t border-white/10 bg-[#0D1016]/84 backdrop-blur-2xl lg:w-[416px] lg:shrink-0 lg:border-t-0 lg:border-r">
      {/* 3 Bold Sliding Segment Tabs */}
      <div className="border-b border-white/10 p-3">
        <div className="grid grid-cols-3 gap-1 rounded-2xl bg-white/[0.06] p-1">
          {(
            [
              { id: 'profile', label: 'Profile', icon: User },
              { id: 'highlight', label: 'Highlight', icon: Sparkles },
              { id: 'style', label: 'Style', icon: LayoutGrid },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={cn(
                  'relative flex h-10 items-center justify-center gap-2 rounded-xl text-[15px] font-bold transition-colors',
                  active ? 'text-white' : 'text-[#96A0B0] hover:text-[#E5E9F0]'
                )}
              >
                {active ? (
                  <motion.span
                    layoutId="editor-tab-pill"
                    transition={SPRING}
                    className="absolute inset-0 rounded-xl bg-white/14 shadow-sm"
                  />
                ) : null}
                <Icon className="relative z-10 size-4" />
                <span className="relative z-10">{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Animated Tab Panels */}
      <div className="flex-1 overflow-y-auto p-5">
        <AnimatePresence mode="wait" initial={false}>
          {tab === 'profile' ? (
            <motion.div
              key="tab-profile"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
              className="space-y-6"
            >
              {/* Identity Fields */}
              <div className="space-y-4">
                <div>
                  <label className="mb-2 block text-sm font-bold text-[#DCE2EC]">
                    Display Name
                  </label>
                  <input
                    type="text"
                    value={config.displayNameOverride}
                    onChange={(e) => patchConfig({ displayNameOverride: e.target.value })}
                    placeholder={config.profile.personaName}
                    className="h-11 w-full rounded-xl border border-white/12 bg-white/[0.06] px-3.5 text-[15px] font-semibold text-white placeholder-[#7C8698] transition-colors focus:border-[#D4A853] focus:bg-white/[0.09] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-bold text-[#DCE2EC]">Tagline</label>
                  <input
                    type="text"
                    value={config.tagline}
                    onChange={(e) => patchConfig({ tagline: e.target.value })}
                    placeholder="Short bio"
                    className="h-11 w-full rounded-xl border border-white/12 bg-white/[0.06] px-3.5 text-[15px] font-semibold text-white placeholder-[#7C8698] transition-colors focus:border-[#D4A853] focus:bg-white/[0.09] focus:outline-none"
                  />
                </div>
              </div>

              {/* Card Visibility Chips */}
              <div className="border-t border-white/10 pt-5">
                <div className="mb-3 text-sm font-bold text-[#DCE2EC]">Card Details</div>
                <div className="grid grid-cols-2 gap-2.5">
                  <ToggleChip
                    label="Level"
                    active={config.showLevel}
                    onToggle={() => patchConfig({ showLevel: !config.showLevel })}
                  />
                  <ToggleChip
                    label="Stats"
                    active={config.showStats}
                    onToggle={() => patchConfig({ showStats: !config.showStats })}
                  />
                  <ToggleChip
                    label="Highlight"
                    active={config.showTopGames}
                    onToggle={() => patchConfig({ showTopGames: !config.showTopGames })}
                  />
                  <ToggleChip
                    label="Avatar Frame"
                    active={config.showAvatarFrame}
                    onToggle={() => patchConfig({ showAvatarFrame: !config.showAvatarFrame })}
                  />
                  <ToggleChip
                    label="Friend Code"
                    active={config.showFriendCode}
                    onToggle={() => patchConfig({ showFriendCode: !config.showFriendCode })}
                  />
                  <ToggleChip
                    label="QR Code"
                    active={config.showQrCode}
                    onToggle={() => patchConfig({ showQrCode: !config.showQrCode })}
                  />
                </div>
              </div>

              {/* Reorderable Stats Picker (up to 4) */}
              {config.showStats ? (
                <div className="border-t border-white/10 pt-5">
                  <div className="mb-3 flex items-center justify-between">
                    <span className="text-sm font-bold text-[#DCE2EC]">Stats Order</span>
                    <span className="font-[family-name:var(--font-mono)] text-xs font-bold text-[#96A0B0] tabular-nums">
                      {config.selectedStats.length}/4
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    {config.selectedStats.map((key, idx) => (
                      <div
                        key={key}
                        className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.05] px-3.5 py-2"
                      >
                        <span className="text-sm font-bold text-white">
                          {ALL_STAT_META[key].label}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveStat(idx, -1)}
                            aria-label={`Move ${ALL_STAT_META[key].label} up`}
                            className="rounded-lg p-1 text-[#A4AEBE] hover:bg-white/10 hover:text-white disabled:opacity-25"
                          >
                            <ArrowUp className="size-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === config.selectedStats.length - 1}
                            onClick={() => moveStat(idx, 1)}
                            aria-label={`Move ${ALL_STAT_META[key].label} down`}
                            className="rounded-lg p-1 text-[#A4AEBE] hover:bg-white/10 hover:text-white disabled:opacity-25"
                          >
                            <ArrowDown className="size-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={config.selectedStats.length <= 1}
                            onClick={() => toggleStat(key)}
                            aria-label={`Remove ${ALL_STAT_META[key].label}`}
                            className="rounded-lg p-1 text-[#A4AEBE] hover:bg-[#D95B66]/18 hover:text-[#F8C2C7] disabled:opacity-25"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {config.selectedStats.length < 4 ? (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {ALL_STAT_KEYS.filter((k) => !config.selectedStats.includes(k)).map((k) => (
                        <motion.button
                          key={k}
                          type="button"
                          whileTap={{ scale: 0.95 }}
                          onClick={() => toggleStat(k)}
                          className="rounded-lg border border-white/12 bg-white/[0.04] px-2.5 py-1.5 text-xs font-bold text-[#B8C1CF] hover:border-white/25 hover:text-white"
                        >
                          + {ALL_STAT_META[k].label}
                        </motion.button>
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : null}

              {/* Custom Games Override */}
              <div className="border-t border-white/10 pt-5">
                <SpringSwitch
                  label="Custom Games"
                  checked={config.useManualGames}
                  onChange={(v) => patchConfig({ useManualGames: v })}
                />

                <AnimatePresence initial={false}>
                  {config.useManualGames ? (
                    <motion.div
                      key="manual-games"
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={SPRING}
                      className="overflow-hidden"
                    >
                      <div className="mt-3 space-y-2.5">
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
                              placeholder={`Game ${idx + 1}`}
                              className="h-10 flex-1 rounded-xl border border-white/12 bg-white/[0.06] px-3 text-sm font-semibold text-white placeholder-[#7C8698] focus:border-[#D4A853] focus:outline-none"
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
                              className="h-10 w-20 rounded-xl border border-white/12 bg-white/[0.06] px-3 font-[family-name:var(--font-mono)] text-sm font-bold text-white tabular-nums placeholder-[#7C8698] focus:border-[#D4A853] focus:outline-none"
                            />
                          </div>
                        ))}
                      </div>
                    </motion.div>
                  ) : null}
                </AnimatePresence>
              </div>

              {/* Reset */}
              <div className="border-t border-white/10 pt-4">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  onClick={resetToDemo}
                  className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] text-sm font-bold text-[#A4AEBE] transition-colors hover:bg-white/10 hover:text-white"
                >
                  <RotateCcw className="size-4" />
                  Reset Demo
                </motion.button>
              </div>
            </motion.div>
          ) : null}

          {tab === 'highlight' ? (
            <motion.div
              key="tab-highlight"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
              className="space-y-6"
            >
              {/* Highlight Mode Selector */}
              <div>
                <div className="mb-3 text-sm font-bold text-[#DCE2EC]">Highlight Mode</div>
                <div className="grid grid-cols-2 gap-2">
                  {HIGHLIGHT_MODES.map((m) => {
                    const active = config.highlightMode === m.id;
                    return (
                      <motion.button
                        key={m.id}
                        type="button"
                        whileTap={{ scale: 0.96 }}
                        onClick={() => patchConfig({ highlightMode: m.id, showTopGames: true })}
                        className={cn(
                          'flex items-center justify-between rounded-xl border px-3.5 py-3 text-sm font-bold transition-colors',
                          active
                            ? 'border-[#D4A853] bg-[#D4A853]/16 text-white'
                            : 'border-white/12 bg-white/[0.05] text-[#B8C1CF] hover:border-white/24 hover:text-white'
                        )}
                      >
                        <span>{m.label}</span>
                        {active ? <Check className="size-4 text-[#E5BF6F] stroke-[2.8]" /> : null}
                      </motion.button>
                    );
                  })}
                </div>
              </div>

              {/* Pick Any Game for Spotlight Mode */}
              {config.highlightMode === 'spotlight' &&
              !config.useManualGames &&
              pickableGames.length > 0 ? (
                <div>
                  <label className="mb-2 block text-sm font-bold text-[#DCE2EC]">
                    Featured Game
                  </label>
                  <select
                    value={config.spotlightAppId ?? pickableGames[0]?.appid ?? ''}
                    onChange={(e) =>
                      patchConfig({ spotlightAppId: Number(e.target.value) || null })
                    }
                    className="h-11 w-full rounded-xl border border-white/12 bg-[#161B24] px-3.5 text-sm font-bold text-white focus:border-[#D4A853] focus:outline-none"
                  >
                    {pickableGames.map((g) => (
                      <option key={g.appid} value={g.appid} className="bg-[#161B24] text-white">
                        {g.name} ({g.playtimeHours}h)
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}

              {/* Custom Showcase Fields */}
              {config.highlightMode === 'custom' ? (
                <div className="space-y-3 rounded-2xl border border-white/12 bg-white/[0.04] p-4">
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-[#B8C1CF]">Label</label>
                    <input
                      type="text"
                      value={config.customShowcase.label}
                      onChange={(e) =>
                        updateConfig((prev) => ({
                          ...prev,
                          customShowcase: { ...prev.customShowcase, label: e.target.value },
                        }))
                      }
                      placeholder="NOW PLAYING"
                      className="h-10 w-full rounded-xl border border-white/12 bg-white/[0.06] px-3 font-[family-name:var(--font-mono)] text-sm font-bold text-white focus:border-[#D4A853] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-[#B8C1CF]">Title</label>
                    <input
                      type="text"
                      value={config.customShowcase.title}
                      onChange={(e) =>
                        updateConfig((prev) => ({
                          ...prev,
                          customShowcase: { ...prev.customShowcase, title: e.target.value },
                        }))
                      }
                      placeholder="Favorite Game"
                      className="h-10 w-full rounded-xl border border-white/12 bg-white/[0.06] px-3 text-sm font-semibold text-white focus:border-[#D4A853] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-[#B8C1CF]">
                      Subtitle
                    </label>
                    <input
                      type="text"
                      value={config.customShowcase.subtitle}
                      onChange={(e) =>
                        updateConfig((prev) => ({
                          ...prev,
                          customShowcase: { ...prev.customShowcase, subtitle: e.target.value },
                        }))
                      }
                      placeholder="100% Clear"
                      className="h-10 w-full rounded-xl border border-white/12 bg-white/[0.06] px-3 text-sm font-semibold text-white focus:border-[#D4A853] focus:outline-none"
                    />
                  </div>

                  <input
                    ref={showcaseImageInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      void handleShowcaseImageUpload(e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />
                  <div className="flex items-center gap-2 pt-1">
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.97 }}
                      onClick={() => showcaseImageInputRef.current?.click()}
                      className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-xl border border-white/14 bg-white/[0.07] text-sm font-bold text-white hover:bg-white/12"
                    >
                      <ImagePlus className="size-4" />
                      {customShowcaseImageUrl ? 'Replace Art' : 'Upload Art'}
                    </motion.button>
                    {customShowcaseImageUrl ? (
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.94 }}
                        onClick={clearCustomShowcaseImage}
                        aria-label="Remove showcase art"
                        className="rounded-xl border border-white/12 bg-white/[0.07] p-2.5 text-[#A4AEBE] hover:text-[#F8C2C7]"
                      >
                        <Trash2 className="size-4" />
                      </motion.button>
                    ) : null}
                  </div>
                </div>
              ) : null}

              {/* Card Backdrop Source */}
              <div className="space-y-3 border-t border-white/10 pt-5">
                <div className="text-sm font-bold text-[#DCE2EC]">Card Backdrop</div>

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  onClick={() => patchConfig({ backdropType: 'steam' })}
                  className={cn(
                    'flex w-full items-center justify-between rounded-2xl border p-4 text-left transition-colors',
                    config.backdropType === 'steam'
                      ? 'border-[#D4A853] bg-[#D4A853]/16'
                      : 'border-white/12 bg-white/[0.05] hover:border-white/24 hover:bg-white/[0.08]'
                  )}
                >
                  <div className="flex items-center gap-3">
                    <Sparkles className="size-5 text-[#E5BF6F]" />
                    <div>
                      <div className="text-[15px] font-bold text-white">Steam Backdrop</div>
                      <div className="text-xs font-semibold text-[#96A0B0]">From Profile</div>
                    </div>
                  </div>
                  {config.backdropType === 'steam' ? (
                    <Check className="size-4 text-[#E5BF6F] stroke-[2.8]" />
                  ) : null}
                </motion.button>

                <div className="grid grid-cols-2 gap-3">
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
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.97 }}
                    onClick={() => imageInputRef.current?.click()}
                    className={cn(
                      'flex flex-col items-start gap-2 rounded-2xl border p-4 text-left transition-colors',
                      config.backdropType === 'upload'
                        ? 'border-[#D4A853] bg-[#D4A853]/16'
                        : 'border-white/12 bg-white/[0.05] hover:border-white/24 hover:bg-white/[0.08]'
                    )}
                  >
                    <ImagePlus className="size-5 text-white" />
                    <div>
                      <div className="text-[15px] font-bold text-white">Upload Shot</div>
                      <div className="text-xs font-semibold text-[#96A0B0]">JPG · PNG</div>
                    </div>
                  </motion.button>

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
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.97 }}
                    onClick={() => clipInputRef.current?.click()}
                    className={cn(
                      'flex flex-col items-start gap-2 rounded-2xl border p-4 text-left transition-colors',
                      config.backdropType === 'clip'
                        ? 'border-[#D4A853] bg-[#D4A853]/16'
                        : 'border-white/12 bg-white/[0.05] hover:border-white/24 hover:bg-white/[0.08]'
                    )}
                  >
                    <Film className="size-5 text-[#E5BF6F]" />
                    <div>
                      <div className="text-[15px] font-bold text-white">Upload Clip</div>
                      <div className="text-xs font-semibold text-[#96A0B0]">5–15s MP4</div>
                    </div>
                  </motion.button>
                </div>
              </div>

              {uploadError ? (
                <div className="rounded-xl border border-[#D95B66]/40 bg-[#D95B66]/14 px-3.5 py-2.5 text-sm font-bold text-[#F8C2C7]">
                  {uploadError}
                </div>
              ) : null}

              {/* Active Video Trimmer */}
              <AnimatePresence initial={false}>
                {clipObjectUrl ? (
                  <motion.div
                    key="clip-trimmer"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={SPRING}
                    className="space-y-4 rounded-2xl border border-[#D4A853]/35 bg-white/[0.05] p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-bold text-white">
                          {config.clip.fileName || 'Clip'}
                        </div>
                        <div className="mt-0.5 font-[family-name:var(--font-mono)] text-xs font-bold text-[#E5BF6F] tabular-nums">
                          {formatSeconds(config.clip.trimStart)} –{' '}
                          {formatSeconds(config.clip.trimEnd)} ({clipSpan.toFixed(1)}s)
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.94 }}
                          onClick={() =>
                            updateConfig((prev) => ({
                              ...prev,
                              clip: { ...prev.clip, muted: !prev.clip.muted },
                            }))
                          }
                          aria-label={config.clip.muted ? 'Unmute audio' : 'Mute audio'}
                          className="rounded-xl border border-white/12 bg-white/[0.07] p-2.5 text-white hover:bg-white/14"
                        >
                          {config.clip.muted ? (
                            <VolumeX className="size-4 text-[#D95B66]" />
                          ) : (
                            <Volume2 className="size-4 text-[#6EC498]" />
                          )}
                        </motion.button>
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.94 }}
                          onClick={clearHighlightClip}
                          aria-label="Remove clip"
                          className="rounded-xl border border-white/12 bg-white/[0.07] p-2.5 text-[#A4AEBE] hover:text-[#F8C2C7]"
                        >
                          <Trash2 className="size-4" />
                        </motion.button>
                      </div>
                    </div>

                    {config.backdropType !== 'clip' ? (
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.97 }}
                        onClick={() => patchConfig({ backdropType: 'clip' })}
                        className="h-10 w-full rounded-xl bg-[#D4A853]/20 text-sm font-bold text-[#E5BF6F]"
                      >
                        Use Clip
                      </motion.button>
                    ) : null}

                    <div className="space-y-3">
                      <div>
                        <div className="mb-1.5 flex justify-between text-xs font-bold text-[#B8C1CF]">
                          <span>Start</span>
                          <span className="font-[family-name:var(--font-mono)] tabular-nums">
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
                        <div className="mb-1.5 flex justify-between text-xs font-bold text-[#B8C1CF]">
                          <span>End</span>
                          <span className="font-[family-name:var(--font-mono)] tabular-nums">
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
                  </motion.div>
                ) : null}
              </AnimatePresence>

              {/* Framing Controls */}
              <div className="space-y-4 border-t border-white/10 pt-5">
                <div>
                  <div className="mb-2 flex justify-between text-sm font-bold text-[#DCE2EC]">
                    <span>Dim Backdrop</span>
                    <span className="font-[family-name:var(--font-mono)] text-[#B8C1CF] tabular-nums">
                      {Math.round(config.scrimStrength * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.24}
                    max={0.88}
                    step={0.01}
                    value={config.scrimStrength}
                    onChange={(e) =>
                      patchConfig({ scrimStrength: parseFloat(e.target.value) }, false)
                    }
                    className="w-full"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <div className="mb-2 flex justify-between text-sm font-bold text-[#DCE2EC]">
                      <span>Focus X</span>
                      <span className="font-[family-name:var(--font-mono)] text-[#B8C1CF] tabular-nums">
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
                    <div className="mb-2 flex justify-between text-sm font-bold text-[#DCE2EC]">
                      <span>Focus Y</span>
                      <span className="font-[family-name:var(--font-mono)] text-[#B8C1CF] tabular-nums">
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
            </motion.div>
          ) : null}

          {tab === 'style' ? (
            <motion.div
              key="tab-style"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
              className="space-y-6"
            >
              {/* 4 Layout Tiles */}
              <div>
                <div className="mb-3 text-sm font-bold text-[#DCE2EC]">Layout</div>
                <div className="grid grid-cols-2 gap-2.5">
                  {LAYOUT_OPTIONS.map((opt) => {
                    const active = config.layout === opt.id;
                    return (
                      <motion.button
                        key={opt.id}
                        type="button"
                        whileTap={{ scale: 0.96 }}
                        onClick={() => {
                          const patch: { layout: SteamLayoutId; aspectRatio?: AspectRatioId } = {
                            layout: opt.id,
                          };
                          if (opt.id === 'poster' && config.aspectRatio === '16:9') {
                            patch.aspectRatio = '9:16';
                          }
                          patchConfig(patch);
                        }}
                        className={cn(
                          'flex flex-col items-start rounded-2xl border p-4 text-left transition-colors',
                          active
                            ? 'border-[#D4A853] bg-[#D4A853]/16'
                            : 'border-white/12 bg-white/[0.05] hover:border-white/24 hover:bg-white/[0.08]'
                        )}
                      >
                        <div className="flex w-full items-center justify-between">
                          <span className="text-base font-extrabold text-white">{opt.name}</span>
                          {active ? (
                            <Check className="size-4 text-[#E5BF6F] stroke-[2.8]" />
                          ) : null}
                        </div>
                        <span className="mt-1 text-xs font-semibold text-[#9AA4B4]">{opt.tag}</span>
                      </motion.button>
                    );
                  })}
                </div>
              </div>

              {/* Card Position (16:9 Landscape) */}
              {isLandscape && config.layout === 'cinema' ? (
                <div className="border-t border-white/10 pt-5">
                  <div className="mb-2.5 text-sm font-bold text-[#DCE2EC]">Card Position</div>
                  <div className="grid grid-cols-3 gap-1 rounded-xl bg-white/[0.06] p-1">
                    {(['left', 'center', 'right'] as CardPositionId[]).map((pos) => {
                      const active = config.cardPosition === pos;
                      return (
                        <button
                          key={pos}
                          type="button"
                          onClick={() => patchConfig({ cardPosition: pos })}
                          className={cn(
                            'relative rounded-lg py-2 text-sm font-bold capitalize transition-colors',
                            active ? 'text-white' : 'text-[#96A0B0] hover:text-white'
                          )}
                        >
                          {active ? (
                            <motion.span
                              layoutId="card-pos-pill"
                              transition={SPRING}
                              className="absolute inset-0 rounded-lg bg-white/14"
                            />
                          ) : null}
                          <span className="relative z-10">{pos}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}

              {/* Aspect Ratio */}
              <div className="border-t border-white/10 pt-5">
                <div className="mb-3 text-sm font-bold text-[#DCE2EC]">Aspect Ratio</div>
                <div className="grid grid-cols-2 gap-2.5">
                  {(Object.keys(ASPECT_DIMENSIONS) as AspectRatioId[]).map((ratio) => {
                    const active = config.aspectRatio === ratio;
                    return (
                      <motion.button
                        key={ratio}
                        type="button"
                        whileTap={{ scale: 0.96 }}
                        onClick={() => patchConfig({ aspectRatio: ratio })}
                        className={cn(
                          'flex items-center justify-between rounded-xl border px-4 py-3 text-left transition-colors',
                          active
                            ? 'border-[#D4A853] bg-[#D4A853]/16'
                            : 'border-white/12 bg-white/[0.05] hover:border-white/24'
                        )}
                      >
                        <span className="font-[family-name:var(--font-mono)] text-[15px] font-bold text-white tabular-nums">
                          {ratio}
                        </span>
                        <span className="text-xs font-bold text-[#9AA4B4]">
                          {RATIO_LABELS[ratio]}
                        </span>
                      </motion.button>
                    );
                  })}
                </div>
              </div>

              {/* Card Finish & Opacity */}
              <div className="space-y-4 border-t border-white/10 pt-5">
                <div>
                  <div className="mb-2.5 text-sm font-bold text-[#DCE2EC]">Finish</div>
                  <div className="grid grid-cols-2 gap-2">
                    {CARD_FINISHES.map((fin) => {
                      const active = config.cardFinish === fin.id;
                      return (
                        <motion.button
                          key={fin.id}
                          type="button"
                          whileTap={{ scale: 0.96 }}
                          onClick={() => patchConfig({ cardFinish: fin.id })}
                          className={cn(
                            'flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-sm font-bold transition-colors',
                            active
                              ? 'border-[#D4A853] bg-[#D4A853]/16 text-white'
                              : 'border-white/12 bg-white/[0.05] text-[#B8C1CF] hover:text-white'
                          )}
                        >
                          <span>{fin.label}</span>
                          {active ? <Check className="size-4 text-[#E5BF6F] stroke-[2.8]" /> : null}
                        </motion.button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="mb-2 flex justify-between text-sm font-bold text-[#DCE2EC]">
                    <span>Card Opacity</span>
                    <span className="font-[family-name:var(--font-mono)] text-[#B8C1CF] tabular-nums">
                      {Math.round(config.cardOpacity * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.68}
                    max={1}
                    step={0.01}
                    value={config.cardOpacity}
                    onChange={(e) =>
                      patchConfig({ cardOpacity: parseFloat(e.target.value) }, false)
                    }
                    className="w-full"
                  />
                </div>
              </div>

              {/* Accent & Auto Colors */}
              <div className="border-t border-white/10 pt-5">
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-sm font-bold text-[#DCE2EC]">Accent</span>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.95 }}
                    disabled={samplingAuto}
                    onClick={handleAutoColors}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-bold transition-colors',
                      config.accentTone === 'auto'
                        ? 'border-[#D4A853] bg-[#D4A853]/18 text-white'
                        : 'border-white/14 bg-white/[0.06] text-[#DCE2EC] hover:bg-white/12'
                    )}
                  >
                    <Wand2 className="size-3.5 text-[#E5BF6F]" />
                    Auto Colors
                  </motion.button>
                </div>

                <div className="grid grid-cols-5 gap-2">
                  {(Object.keys(ACCENT_PALETTES) as Array<Exclude<AccentToneId, 'auto'>>).map(
                    (toneId) => {
                      const palette = ACCENT_PALETTES[toneId];
                      const active = config.accentTone === toneId;
                      return (
                        <motion.button
                          key={toneId}
                          type="button"
                          whileTap={{ scale: 0.93 }}
                          onClick={() => patchConfig({ accentTone: toneId })}
                          className={cn(
                            'flex flex-col items-center gap-2 rounded-xl border py-3 transition-colors',
                            active
                              ? 'border-white/45 bg-white/12'
                              : 'border-white/10 bg-white/[0.04] hover:border-white/24'
                          )}
                        >
                          <span
                            className="size-6 rounded-full border border-white/25"
                            style={{ backgroundColor: palette.primary }}
                          />
                          <span className="text-xs font-bold text-[#D6DCE6]">{palette.label}</span>
                        </motion.button>
                      );
                    }
                  )}
                </div>

                {/* Custom Hex Picker Row */}
                <div className="mt-3 flex items-center gap-2">
                  <label className="relative flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-xl border border-white/16">
                    <input
                      type="color"
                      value={config.customAccentHex}
                      onChange={(e) =>
                        patchConfig({ accentTone: 'auto', customAccentHex: e.target.value })
                      }
                      aria-label="Custom accent color"
                      className="size-14 cursor-pointer border-0 bg-transparent p-0"
                    />
                  </label>
                  <div className="relative flex-1">
                    <Palette className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#8C96A8]" />
                    <input
                      type="text"
                      value={config.customAccentHex}
                      onChange={(e) =>
                        patchConfig({ accentTone: 'auto', customAccentHex: e.target.value })
                      }
                      placeholder="#D4A853"
                      className="h-10 w-full rounded-xl border border-white/12 bg-white/[0.06] pr-3 pl-9 font-[family-name:var(--font-mono)] text-sm font-bold text-white uppercase focus:border-[#D4A853] focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Atmospheric Effects & FPS */}
              <div className="space-y-4 border-t border-white/10 pt-5">
                <div>
                  <div className="mb-2.5 text-sm font-bold text-[#DCE2EC]">Effects</div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {EFFECT_TYPES.map((ef) => {
                      const active = config.effect === ef.id;
                      return (
                        <motion.button
                          key={ef.id}
                          type="button"
                          whileTap={{ scale: 0.95 }}
                          onClick={() => patchConfig({ effect: ef.id })}
                          className={cn(
                            'rounded-xl border py-2.5 text-xs font-bold transition-colors',
                            active
                              ? 'border-[#D4A853] bg-[#D4A853]/16 text-white'
                              : 'border-white/10 bg-white/[0.04] text-[#9AA4B4] hover:text-white'
                          )}
                        >
                          {ef.label}
                        </motion.button>
                      );
                    })}
                  </div>
                </div>

                {config.effect !== 'none' ? (
                  <div className="grid grid-cols-3 gap-1 rounded-xl bg-white/[0.06] p-1">
                    {(['low', 'med', 'high'] as EffectDensityId[]).map((den) => {
                      const active = config.effectDensity === den;
                      return (
                        <button
                          key={den}
                          type="button"
                          onClick={() => patchConfig({ effectDensity: den })}
                          className={cn(
                            'rounded-lg py-1.5 text-xs font-bold capitalize transition-colors',
                            active ? 'bg-white/14 text-white' : 'text-[#96A0B0] hover:text-white'
                          )}
                        >
                          {den}
                        </button>
                      );
                    })}
                  </div>
                ) : null}

                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-[#DCE2EC]">MP4 Frame Rate</span>
                  <div className="flex items-center gap-1 rounded-xl bg-white/[0.06] p-1">
                    {([30, 60] as ExportFps[]).map((fps) => (
                      <button
                        key={fps}
                        type="button"
                        onClick={() => patchConfig({ exportFps: fps })}
                        className={cn(
                          'rounded-lg px-3 py-1 font-[family-name:var(--font-mono)] text-xs font-bold tabular-nums transition-colors',
                          config.exportFps === fps
                            ? 'bg-white/16 text-white'
                            : 'text-[#96A0B0] hover:text-white'
                        )}
                      >
                        {fps} FPS
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Switches */}
              <div className="space-y-1 border-t border-white/10 pt-4">
                {config.layout === 'collector' ? (
                  <SpringSwitch
                    label="Clear Margin"
                    checked={config.transparentOuter}
                    onChange={(v) => patchConfig({ transparentOuter: v })}
                  />
                ) : null}

                <SpringSwitch
                  label="bannrr Mark"
                  checked={config.showWatermark}
                  onChange={(v) => patchConfig({ showWatermark: v })}
                />
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </aside>
  );
}
