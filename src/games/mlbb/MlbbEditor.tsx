'use client';

import { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  Film,
  FlipHorizontal2,
  ImagePlus,
  LayoutGrid,
  Loader2,
  Palette,
  RotateCcw,
  Scissors,
  Sparkles,
  Trash2,
  Upload,
  User,
  Users,
  Volume2,
  VolumeX,
  Wand2,
} from 'lucide-react';
import { useMlbbStore } from '@/core/state/useMlbbStore';
import {
  ACCENT_PALETTES,
  ASPECT_DIMENSIONS,
  MLBB_HIGHLIGHT_PRESETS,
  MLBB_LF_META,
  MLBB_RANK_META,
  MLBB_ROLE_META,
  type AccentToneId,
  type AspectRatioId,
  type CardFinishId,
  type CardPositionId,
  type EffectDensityId,
  type EffectTypeId,
  type ExportFps,
  type MlbbLayoutId,
  type MlbbLfTagId,
  type MlbbRankId,
  type MlbbRoleId,
} from './types';
import { MlbbRankCrest, MlbbRoleIcon } from './emblems';
import { preloadMlbbRenderAssets } from './renderer';
import { removeHeroBackgroundClient } from './cutout';
import { extractAccentHexFromImage } from '@/core/canvas/effects';
import { MlbbIcon } from '@/components/BrandIcons';
import { cn } from '@/lib/cn';

type MlbbTab = 'profile' | 'highlight' | 'style';

const SPRING = { type: 'spring' as const, bounce: 0, visualDuration: 0.3 };
const SWITCH_SPRING = { type: 'spring' as const, bounce: 0.12, visualDuration: 0.24 };

const ALL_ROLES: MlbbRoleId[] = ['roam', 'jungler', 'gold', 'mid', 'exp', 'fill'];
const ALL_RANKS: MlbbRankId[] = [
  'warrior',
  'elite',
  'master',
  'grandmaster',
  'epic',
  'legend',
  'mythic',
  'honor',
  'glory',
  'immortal',
];
const ALL_LF: MlbbLfTagId[] = [
  'lf-duo',
  'lf-5man',
  'lf-trio',
  'lf-roam',
  'lf-core',
  'open-rg',
  'mcl',
  'none',
];

function readVideoDuration(file: File): Promise<number> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const v = document.createElement('video');
    v.preload = 'metadata';
    v.src = url;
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
}

function ToggleRow({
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
      className="flex w-full items-center justify-between rounded-xl px-2 py-2.5 text-left transition-colors hover:bg-white/[0.04]"
    >
      <span className="text-[15px] font-bold text-white">{label}</span>
      <span
        className={cn(
          'relative inline-flex h-7 w-12 shrink-0 items-center rounded-full p-1 transition-colors duration-200',
          checked ? 'bg-[#D4A853]' : 'bg-white/16'
        )}
      >
        <motion.span
          layout
          transition={SWITCH_SPRING}
          className={cn(
            'block size-5 rounded-full bg-white shadow-sm',
            checked ? 'ml-auto' : 'mr-auto'
          )}
        />
      </span>
    </button>
  );
}

export function MlbbEditor() {
  const [tab, setTab] = useState<MlbbTab>('profile');
  const [cutoutBusy, setCutoutBusy] = useState(false);
  const [cutoutPct, setCutoutPct] = useState(0);
  const [cutoutStage, setCutoutStage] = useState('');
  const [cutoutError, setCutoutError] = useState<string | null>(null);
  const [extractingColor, setExtractingColor] = useState(false);

  const avatarInputRef = useRef<HTMLInputElement>(null);
  const heroInputRef = useRef<HTMLInputElement>(null);
  const bgInputRef = useRef<HTMLInputElement>(null);
  const clipInputRef = useRef<HTMLInputElement>(null);

  const config = useMlbbStore((s) => s.config);
  const avatarUrl = useMlbbStore((s) => s.avatarUrl);
  const uploadedBackdropUrl = useMlbbStore((s) => s.uploadedBackdropUrl);
  const heroCutoutUrl = useMlbbStore((s) => s.heroCutoutUrl);
  const heroCutoutBlob = useMlbbStore((s) => s.heroCutoutBlob);
  const patchConfig = useMlbbStore((s) => s.patchConfig);
  const updateConfig = useMlbbStore((s) => s.updateConfig);
  const updateSquadMember = useMlbbStore((s) => s.updateSquadMember);
  const uploadAvatar = useMlbbStore((s) => s.uploadAvatar);
  const clearAvatar = useMlbbStore((s) => s.clearAvatar);
  const uploadBackdrop = useMlbbStore((s) => s.uploadBackdrop);
  const clearBackdrop = useMlbbStore((s) => s.clearBackdrop);
  const uploadHeroCutout = useMlbbStore((s) => s.uploadHeroCutout);
  const clearHeroCutout = useMlbbStore((s) => s.clearHeroCutout);
  const uploadHighlightClip = useMlbbStore((s) => s.uploadHighlightClip);
  const clearHighlightClip = useMlbbStore((s) => s.clearHighlightClip);
  const resetToDemo = useMlbbStore((s) => s.resetToDemo);

  async function handleRunAiCutout() {
    if (!heroCutoutBlob || cutoutBusy) return;
    setCutoutBusy(true);
    setCutoutError(null);
    setCutoutPct(6);
    setCutoutStage('Loading AI model');
    try {
      const transparentPng = await removeHeroBackgroundClient(heroCutoutBlob, (pct, stage) => {
        setCutoutPct(pct);
        setCutoutStage(stage);
      });
      await uploadHeroCutout(transparentPng, 'hero-cutout.png');
    } catch (err) {
      setCutoutError(err instanceof Error ? err.message : 'BG removal failed');
    } finally {
      setCutoutBusy(false);
    }
  }

  async function handleClipUpload(file?: File) {
    if (!file) return;
    const duration = await readVideoDuration(file);
    await uploadHighlightClip(file, duration);
  }

  async function handleAutoAccent() {
    setExtractingColor(true);
    try {
      const assets = await preloadMlbbRenderAssets(config, {
        avatarUrl,
        uploadedBackdropUrl,
        heroCutoutUrl,
      });
      const sourceImg = assets.heroCutout ?? assets.backdrop ?? assets.avatar;
      const hex = extractAccentHexFromImage(sourceImg);
      patchConfig({ accentTone: 'auto', customAccentHex: hex });
    } finally {
      setExtractingColor(false);
    }
  }

  const tabs: { id: MlbbTab; label: string; icon: typeof User }[] = [
    { id: 'profile', label: 'Profile', icon: User },
    { id: 'highlight', label: 'Hero & Clip', icon: Sparkles },
    { id: 'style', label: 'Style', icon: LayoutGrid },
  ];

  return (
    <aside className="bannrr-glass flex w-full shrink-0 flex-col border-t border-white/10 bg-[#0D1016]/88 backdrop-blur-xl lg:h-full lg:w-[396px] lg:border-t-0 lg:border-r">
      {/* Animated Segmented Control */}
      <div className="border-b border-white/10 p-3">
        <div className="grid grid-cols-3 gap-1 rounded-2xl bg-white/[0.06] p-1">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={cn(
                  'relative flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-sm font-bold transition-colors',
                  active ? 'text-white' : 'text-[#8C96A8] hover:text-white'
                )}
              >
                {active ? (
                  <motion.span
                    layoutId="mlbb-editor-tab-pill"
                    transition={SPRING}
                    className="absolute inset-0 rounded-xl bg-white/14 shadow-sm"
                  />
                ) : null}
                <Icon className="relative z-10 size-4" />
                <span className="relative z-10">{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto p-5">
        <AnimatePresence mode="wait" initial={false}>
          {tab === 'profile' ? (
            <motion.div
              key="mlbb-profile"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
              className="space-y-5"
            >
              {/* Quick Card Mode Jump */}
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'passport', label: 'Passport' },
                    { id: 'highlight', label: 'Highlight' },
                    { id: 'squad', label: 'Squad' },
                  ] as { id: MlbbLayoutId; label: string }[]
                ).map((mode) => {
                  const active = config.layout === mode.id;
                  return (
                    <motion.button
                      key={mode.id}
                      type="button"
                      whileTap={{ scale: 0.97 }}
                      onClick={() => patchConfig({ layout: mode.id })}
                      className={cn(
                        'flex h-10 items-center justify-center gap-1.5 rounded-xl border text-sm font-bold transition-colors',
                        active
                          ? 'border-[#D4A853] bg-[#D4A853]/16 text-white'
                          : 'border-white/12 bg-white/[0.04] text-[#9EA8B8] hover:text-white'
                      )}
                    >
                      {mode.id === 'squad' ? <Users className="size-3.5" /> : null}
                      {mode.label}
                    </motion.button>
                  );
                })}
              </div>

              {config.layout === 'squad' ? (
                /* --- SQUAD ROSTER EDITOR --- */
                <div className="space-y-4">
                  <div className="grid grid-cols-3 gap-2">
                    {([2, 3, 5] as const).map((sz) => (
                      <motion.button
                        key={sz}
                        type="button"
                        whileTap={{ scale: 0.96 }}
                        onClick={() => patchConfig({ squadSize: sz })}
                        className={cn(
                          'h-10 rounded-xl border text-sm font-bold transition-colors',
                          config.squadSize === sz
                            ? 'border-[#D4A853] bg-[#D4A853]/16 text-white'
                            : 'border-white/12 bg-white/[0.04] text-[#9EA8B8] hover:text-white'
                        )}
                      >
                        {sz === 2 ? 'Duo (2)' : sz === 3 ? 'Trio (3)' : '5-Man'}
                      </motion.button>
                    ))}
                  </div>

                  <div className="grid grid-cols-3 gap-2.5">
                    <div className="col-span-2">
                      <label className="mb-1.5 block text-sm font-bold text-[#DCE2EC]">
                        Squad Name
                      </label>
                      <input
                        type="text"
                        value={config.squadName}
                        onChange={(e) => patchConfig({ squadName: e.target.value })}
                        placeholder="Phoenix Five"
                        className="h-11 w-full rounded-xl border border-white/12 bg-white/[0.06] px-3.5 text-[15px] font-semibold text-white placeholder-[#7C8698] focus:border-[#D4A853] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-sm font-bold text-[#DCE2EC]">
                        Server
                      </label>
                      <input
                        type="text"
                        value={config.serverRegion}
                        onChange={(e) => patchConfig({ serverRegion: e.target.value })}
                        placeholder="PH"
                        className="h-11 w-full rounded-xl border border-white/12 bg-white/[0.06] px-3 text-[15px] font-semibold text-white placeholder-[#7C8698] focus:border-[#D4A853] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <div className="text-sm font-bold text-[#DCE2EC]">Roster Slots</div>
                    {config.squadMembers.slice(0, config.squadSize).map((member, idx) => (
                      <div
                        key={member.id}
                        className="space-y-2 rounded-2xl border border-white/12 bg-white/[0.04] p-3"
                      >
                        <div className="flex items-center gap-2">
                          <MlbbRoleIcon role={member.role} className="size-4" />
                          <select
                            value={member.role}
                            onChange={(e) =>
                              updateSquadMember(idx, { role: e.target.value as MlbbRoleId })
                            }
                            aria-label={`Slot ${idx + 1} role`}
                            className="h-9 rounded-lg border border-white/12 bg-[#141821] px-2 text-xs font-bold text-white focus:border-[#D4A853] focus:outline-none"
                          >
                            {ALL_ROLES.map((r) => (
                              <option key={r} value={r}>
                                {MLBB_ROLE_META[r].label}
                              </option>
                            ))}
                          </select>
                          <input
                            type="text"
                            value={member.ign}
                            onChange={(e) => updateSquadMember(idx, { ign: e.target.value })}
                            placeholder="IGN / Open Slot"
                            className="h-9 flex-1 rounded-lg border border-white/12 bg-white/[0.06] px-2.5 text-sm font-bold text-white placeholder-[#7C8698] focus:border-[#D4A853] focus:outline-none"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="text"
                            value={member.hero}
                            onChange={(e) => updateSquadMember(idx, { hero: e.target.value })}
                            placeholder="Main Hero"
                            className="h-9 rounded-lg border border-white/10 bg-white/[0.05] px-2.5 text-xs font-semibold text-white placeholder-[#7C8698] focus:border-[#D4A853] focus:outline-none"
                          />
                          <input
                            type="text"
                            value={member.rank}
                            onChange={(e) => updateSquadMember(idx, { rank: e.target.value })}
                            placeholder="Glory ★60"
                            className="h-9 rounded-lg border border-white/10 bg-white/[0.05] px-2.5 text-xs font-semibold text-white placeholder-[#7C8698] focus:border-[#D4A853] focus:outline-none"
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Contact UID */}
                  <div className="grid grid-cols-3 gap-2.5 border-t border-white/10 pt-4">
                    <div className="col-span-2">
                      <label className="mb-1.5 block text-sm font-bold text-[#DCE2EC]">
                        Leader UID
                      </label>
                      <input
                        type="text"
                        value={config.uid}
                        onChange={(e) => patchConfig({ uid: e.target.value })}
                        placeholder="482910374"
                        className="h-11 w-full rounded-xl border border-white/12 bg-white/[0.06] px-3.5 text-[15px] font-semibold text-white placeholder-[#7C8698] focus:border-[#D4A853] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-sm font-bold text-[#DCE2EC]">Zone</label>
                      <input
                        type="text"
                        value={config.zoneId}
                        onChange={(e) => patchConfig({ zoneId: e.target.value })}
                        placeholder="3218"
                        className="h-11 w-full rounded-xl border border-white/12 bg-white/[0.06] px-3 text-[15px] font-semibold text-white placeholder-[#7C8698] focus:border-[#D4A853] focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              ) : (
                /* --- SOLO PASSPORT / HIGHLIGHT PROFILE EDITOR --- */
                <>
                  {/* Identity */}
                  <div className="grid grid-cols-3 gap-2.5">
                    <div className="col-span-2">
                      <label className="mb-1.5 block text-sm font-bold text-[#DCE2EC]">IGN</label>
                      <input
                        type="text"
                        value={config.ign}
                        onChange={(e) => patchConfig({ ign: e.target.value })}
                        placeholder="Player Name"
                        className="h-11 w-full rounded-xl border border-white/12 bg-white/[0.06] px-3.5 text-[15px] font-semibold text-white placeholder-[#7C8698] focus:border-[#D4A853] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-sm font-bold text-[#DCE2EC]">Tag</label>
                      <input
                        type="text"
                        value={config.squadTag}
                        onChange={(e) => patchConfig({ squadTag: e.target.value })}
                        placeholder="PHX"
                        className="h-11 w-full rounded-xl border border-white/12 bg-white/[0.06] px-3 text-[15px] font-semibold text-white placeholder-[#7C8698] focus:border-[#D4A853] focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* UID + Zone + Server */}
                  <div className="grid grid-cols-5 gap-2">
                    <div className="col-span-2">
                      <label className="mb-1.5 block text-sm font-bold text-[#DCE2EC]">UID</label>
                      <input
                        type="text"
                        value={config.uid}
                        onChange={(e) => patchConfig({ uid: e.target.value })}
                        placeholder="482910374"
                        className="h-11 w-full rounded-xl border border-white/12 bg-white/[0.06] px-3 text-sm font-bold text-white placeholder-[#7C8698] focus:border-[#D4A853] focus:outline-none"
                      />
                    </div>
                    <div className="col-span-2">
                      <label className="mb-1.5 block text-sm font-bold text-[#DCE2EC]">
                        Server ID
                      </label>
                      <input
                        type="text"
                        value={config.zoneId}
                        onChange={(e) => patchConfig({ zoneId: e.target.value })}
                        placeholder="3218"
                        className="h-11 w-full rounded-xl border border-white/12 bg-white/[0.06] px-3 text-sm font-bold text-white placeholder-[#7C8698] focus:border-[#D4A853] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-sm font-bold text-[#DCE2EC]">
                        Region
                      </label>
                      <input
                        type="text"
                        value={config.serverRegion}
                        onChange={(e) => patchConfig({ serverRegion: e.target.value })}
                        placeholder="PH"
                        className="h-11 w-full rounded-xl border border-white/12 bg-white/[0.06] px-2.5 text-center text-sm font-bold text-white placeholder-[#7C8698] focus:border-[#D4A853] focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Bio / Tagline */}
                  <div>
                    <label className="mb-1.5 block text-sm font-bold text-[#DCE2EC]">Bio</label>
                    <input
                      type="text"
                      value={config.tagline}
                      onChange={(e) => patchConfig({ tagline: e.target.value })}
                      placeholder="Calm comms · Objective macro"
                      className="h-11 w-full rounded-xl border border-white/12 bg-white/[0.06] px-3.5 text-[15px] font-semibold text-white placeholder-[#7C8698] focus:border-[#D4A853] focus:outline-none"
                    />
                  </div>

                  {/* Avatar Upload */}
                  <div className="flex items-center gap-2">
                    <input
                      ref={avatarInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void uploadAvatar(f);
                        e.target.value = '';
                      }}
                    />
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.97 }}
                      onClick={() => avatarInputRef.current?.click()}
                      className="flex h-10 flex-1 items-center justify-center gap-2 rounded-xl border border-white/12 bg-white/[0.05] text-sm font-bold text-white hover:bg-white/10"
                    >
                      <Upload className="size-4" />
                      {avatarUrl ? 'Change Avatar' : 'Upload Avatar'}
                    </motion.button>
                    {avatarUrl ? (
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.94 }}
                        onClick={clearAvatar}
                        aria-label="Remove avatar"
                        className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/12 bg-white/[0.05] text-[#9AA4B4] hover:text-[#F8C2C7]"
                      >
                        <Trash2 className="size-4" />
                      </motion.button>
                    ) : null}
                  </div>

                  {/* Rank + Stars */}
                  <div className="space-y-2.5 border-t border-white/10 pt-5">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-[#DCE2EC]">Rank & Stars</span>
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-[#E5BF6F]">★</span>
                        <input
                          type="number"
                          min={0}
                          max={9999}
                          value={config.stars}
                          onChange={(e) =>
                            patchConfig({ stars: Math.max(0, Number(e.target.value) || 0) })
                          }
                          aria-label="Star count"
                          className="h-8 w-20 rounded-lg border border-white/12 bg-white/[0.06] px-2.5 text-center text-sm font-bold text-white tabular-nums focus:border-[#D4A853] focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                      {ALL_RANKS.map((r) => {
                        const active = config.rank === r;
                        return (
                          <motion.button
                            key={r}
                            type="button"
                            whileTap={{ scale: 0.97 }}
                            onClick={() => patchConfig({ rank: r })}
                            className={cn(
                              'flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left text-xs font-bold transition-colors',
                              active
                                ? 'border-[#D4A853] bg-[#D4A853]/16 text-white'
                                : 'border-white/10 bg-white/[0.04] text-[#9EA8B8] hover:text-white'
                            )}
                          >
                            <MlbbRankCrest rank={r} className="size-4" />
                            <span className="truncate">{MLBB_RANK_META[r].label}</span>
                          </motion.button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Primary & Secondary Roles */}
                  <div className="space-y-3 border-t border-white/10 pt-5">
                    <div>
                      <div className="mb-2 text-sm font-bold text-[#DCE2EC]">Main Role</div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {ALL_ROLES.map((role) => {
                          const active = config.primaryRole === role;
                          return (
                            <motion.button
                              key={role}
                              type="button"
                              whileTap={{ scale: 0.96 }}
                              onClick={() => patchConfig({ primaryRole: role })}
                              className={cn(
                                'flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-bold transition-colors',
                                active
                                  ? 'border-[#D4A853] bg-[#D4A853]/16 text-white'
                                  : 'border-white/10 bg-white/[0.04] text-[#9EA8B8] hover:text-white'
                              )}
                            >
                              <MlbbRoleIcon role={role} className="size-3.5" />
                              {MLBB_ROLE_META[role].short}
                            </motion.button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <div className="mb-2 text-sm font-bold text-[#DCE2EC]">Secondary Role</div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {ALL_ROLES.map((role) => {
                          const active = config.secondaryRole === role;
                          return (
                            <motion.button
                              key={role}
                              type="button"
                              whileTap={{ scale: 0.96 }}
                              onClick={() => patchConfig({ secondaryRole: role })}
                              className={cn(
                                'flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-bold transition-colors',
                                active
                                  ? 'border-white/35 bg-white/12 text-white'
                                  : 'border-white/10 bg-white/[0.03] text-[#8C96A8] hover:text-white'
                              )}
                            >
                              <MlbbRoleIcon role={role} className="size-3.5" />
                              {MLBB_ROLE_META[role].short}
                            </motion.button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Main Heroes */}
                  <div className="space-y-2 border-t border-white/10 pt-5">
                    <div className="text-sm font-bold text-[#DCE2EC]">Signature Heroes</div>
                    <div className="grid grid-cols-3 gap-2">
                      {([0, 1, 2] as const).map((i) => (
                        <input
                          key={i}
                          type="text"
                          value={config.mainHeroes[i]}
                          onChange={(e) => {
                            const next: [string, string, string] = [...config.mainHeroes];
                            next[i] = e.target.value;
                            patchConfig({ mainHeroes: next });
                          }}
                          placeholder={`Hero ${i + 1}`}
                          className="h-10 rounded-xl border border-white/12 bg-white/[0.06] px-2.5 text-xs font-bold text-white placeholder-[#7C8698] focus:border-[#D4A853] focus:outline-none"
                        />
                      ))}
                    </div>
                  </div>

                  {/* Stats */}
                  <div className="space-y-2.5 border-t border-white/10 pt-5">
                    <div className="text-sm font-bold text-[#DCE2EC]">Stats</div>
                    <div className="grid grid-cols-2 gap-2.5">
                      {(
                        [
                          { key: 'winRate', label: 'Win Rate', ph: '64.8%' },
                          { key: 'matches', label: 'Matches', ph: '2,410' },
                          { key: 'peakStars', label: 'Peak', ph: '★ 89' },
                          { key: 'mvpRate', label: 'MVP', ph: '31%' },
                        ] as const
                      ).map((st) => (
                        <div key={st.key}>
                          <label className="mb-1 block text-xs font-bold text-[#96A0B0]">
                            {st.label}
                          </label>
                          <input
                            type="text"
                            value={config.stats[st.key]}
                            onChange={(e) =>
                              updateConfig((prev) => ({
                                ...prev,
                                stats: { ...prev.stats, [st.key]: e.target.value },
                              }))
                            }
                            placeholder={st.ph}
                            className="h-10 w-full rounded-xl border border-white/12 bg-white/[0.06] px-3 text-sm font-bold text-white placeholder-[#7C8698] focus:border-[#D4A853] focus:outline-none"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {/* LF Status (applies to both Passport and Squad) */}
              <div className="space-y-2 border-t border-white/10 pt-5">
                <div className="text-sm font-bold text-[#DCE2EC]">Lobby Status</div>
                <div className="grid grid-cols-2 gap-1.5">
                  {ALL_LF.map((lf) => {
                    const active = config.lfTag === lf;
                    return (
                      <motion.button
                        key={lf}
                        type="button"
                        whileTap={{ scale: 0.97 }}
                        onClick={() => patchConfig({ lfTag: lf })}
                        className={cn(
                          'h-9 rounded-xl border text-xs font-bold transition-colors',
                          active
                            ? 'border-[#D4A853] bg-[#D4A853]/16 text-white'
                            : 'border-white/10 bg-white/[0.04] text-[#9EA8B8] hover:text-white'
                        )}
                      >
                        {MLBB_LF_META[lf].label}
                      </motion.button>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          ) : null}

          {tab === 'highlight' ? (
            <motion.div
              key="mlbb-highlight"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
              className="space-y-5"
            >
              {/* Hero Cutout (Transparent PNG OR AI BG Removal) */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-[#DCE2EC]">Hero Cutout</span>
                  {heroCutoutUrl ? (
                    <button
                      type="button"
                      onClick={clearHeroCutout}
                      className="text-xs font-bold text-[#9AA4B4] hover:text-[#F8C2C7]"
                    >
                      Remove
                    </button>
                  ) : null}
                </div>

                <input
                  ref={heroInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void uploadHeroCutout(f, f.name);
                    e.target.value = '';
                  }}
                />

                <div className="grid grid-cols-2 gap-2.5">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.97 }}
                    onClick={() => heroInputRef.current?.click()}
                    className={cn(
                      'flex flex-col items-start gap-2 rounded-2xl border p-4 text-left transition-colors',
                      heroCutoutUrl
                        ? 'border-[#D4A853] bg-[#D4A853]/14'
                        : 'border-white/12 bg-white/[0.05] hover:border-white/24 hover:bg-white/[0.08]'
                    )}
                  >
                    <ImagePlus className="size-5 text-white" />
                    <div>
                      <div className="text-sm font-bold text-white">
                        {heroCutoutUrl ? 'Replace Hero' : 'Hero Photo'}
                      </div>
                      <div className="text-xs font-semibold text-[#96A0B0]">PNG · Shot</div>
                    </div>
                  </motion.button>

                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.97 }}
                    disabled={!heroCutoutBlob || cutoutBusy}
                    onClick={() => void handleRunAiCutout()}
                    className="flex flex-col items-start gap-2 rounded-2xl border border-[#D4A853]/40 bg-[#D4A853]/12 p-4 text-left transition-colors hover:border-[#D4A853]/70 hover:bg-[#D4A853]/18 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {cutoutBusy ? (
                      <Loader2 className="size-5 animate-spin text-[#E5BF6F]" />
                    ) : (
                      <Scissors className="size-5 text-[#E5BF6F]" />
                    )}
                    <div>
                      <div className="text-sm font-bold text-white">Remove BG</div>
                      <div className="text-xs font-semibold text-[#D6C39A]">On-Device AI</div>
                    </div>
                  </motion.button>
                </div>

                {cutoutBusy ? (
                  <div className="rounded-xl border border-white/12 bg-white/[0.04] p-3">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="text-white">{cutoutStage}</span>
                      <span className="text-[#E5BF6F] tabular-nums">{cutoutPct}%</span>
                    </div>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/12">
                      <div
                        className="h-full rounded-full bg-[#D4A853] transition-all duration-150"
                        style={{ width: `${cutoutPct}%` }}
                      />
                    </div>
                  </div>
                ) : null}

                {cutoutError ? (
                  <div className="rounded-xl border border-[#D95B66]/40 bg-[#D95B66]/12 px-3 py-2 text-xs font-bold text-[#F9C6CB]">
                    {cutoutError}
                  </div>
                ) : null}

                {heroCutoutUrl ? (
                  <div className="space-y-3 rounded-2xl border border-white/12 bg-white/[0.04] p-4">
                    <div>
                      <div className="mb-1 flex justify-between text-xs font-bold text-[#DCE2EC]">
                        <span>Hero Scale</span>
                        <span className="tabular-nums">
                          {Math.round(config.heroCutout.scale * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0.6}
                        max={1.65}
                        step={0.02}
                        value={config.heroCutout.scale}
                        onChange={(e) =>
                          updateConfig(
                            (prev) => ({
                              ...prev,
                              heroCutout: { ...prev.heroCutout, scale: Number(e.target.value) },
                            }),
                            false
                          )
                        }
                        className="w-full accent-[#D4A853]"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <div className="mb-1 flex justify-between text-xs font-bold text-[#DCE2EC]">
                          <span>Move X</span>
                          <span className="tabular-nums">
                            {Math.round(config.heroCutout.offsetX * 100)}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={-0.35}
                          max={0.35}
                          step={0.01}
                          value={config.heroCutout.offsetX}
                          onChange={(e) =>
                            updateConfig(
                              (prev) => ({
                                ...prev,
                                heroCutout: {
                                  ...prev.heroCutout,
                                  offsetX: Number(e.target.value),
                                },
                              }),
                              false
                            )
                          }
                          className="w-full accent-[#D4A853]"
                        />
                      </div>
                      <div>
                        <div className="mb-1 flex justify-between text-xs font-bold text-[#DCE2EC]">
                          <span>Move Y</span>
                          <span className="tabular-nums">
                            {Math.round(config.heroCutout.offsetY * 100)}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={-0.35}
                          max={0.35}
                          step={0.01}
                          value={config.heroCutout.offsetY}
                          onChange={(e) =>
                            updateConfig(
                              (prev) => ({
                                ...prev,
                                heroCutout: {
                                  ...prev.heroCutout,
                                  offsetY: Number(e.target.value),
                                },
                              }),
                              false
                            )
                          }
                          className="w-full accent-[#D4A853]"
                        />
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.96 }}
                        onClick={() =>
                          updateConfig((prev) => ({
                            ...prev,
                            heroCutout: { ...prev.heroCutout, flipX: !prev.heroCutout.flipX },
                          }))
                        }
                        className={cn(
                          'flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl border text-xs font-bold transition-colors',
                          config.heroCutout.flipX
                            ? 'border-[#D4A853] bg-[#D4A853]/16 text-white'
                            : 'border-white/12 bg-white/[0.05] text-[#B8C1CF]'
                        )}
                      >
                        <FlipHorizontal2 className="size-3.5" />
                        Flip
                      </motion.button>
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.96 }}
                        onClick={() =>
                          updateConfig((prev) => ({
                            ...prev,
                            heroCutout: {
                              ...prev.heroCutout,
                              dropShadow: !prev.heroCutout.dropShadow,
                            },
                          }))
                        }
                        className={cn(
                          'flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl border text-xs font-bold transition-colors',
                          config.heroCutout.dropShadow
                            ? 'border-[#D4A853] bg-[#D4A853]/16 text-white'
                            : 'border-white/12 bg-white/[0.05] text-[#B8C1CF]'
                        )}
                      >
                        Shadow
                      </motion.button>
                    </div>
                  </div>
                ) : null}
              </div>

              {/* Highlight Badge + 2-Row Text */}
              <div className="space-y-3 border-t border-white/10 pt-5">
                <div className="text-sm font-bold text-[#DCE2EC]">Highlight Tag</div>
                <div className="grid grid-cols-3 gap-1.5">
                  {MLBB_HIGHLIGHT_PRESETS.map((tag) => {
                    const active = config.highlightBadge === tag;
                    return (
                      <motion.button
                        key={tag || 'none'}
                        type="button"
                        whileTap={{ scale: 0.96 }}
                        onClick={() => patchConfig({ highlightBadge: tag })}
                        className={cn(
                          'h-9 rounded-xl border text-xs font-bold transition-colors',
                          active
                            ? 'border-[#D4A853] bg-[#D4A853]/16 text-white'
                            : 'border-white/10 bg-white/[0.04] text-[#9EA8B8] hover:text-white'
                        )}
                      >
                        {tag || 'None'}
                      </motion.button>
                    );
                  })}
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-[#96A0B0]">Title</label>
                  <input
                    type="text"
                    value={config.highlightTitle}
                    onChange={(e) => patchConfig({ highlightTitle: e.target.value })}
                    placeholder="Hayabusa · 14/1/9"
                    className="h-10 w-full rounded-xl border border-white/12 bg-white/[0.06] px-3 text-sm font-bold text-white placeholder-[#7C8698] focus:border-[#D4A853] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-[#96A0B0]">Subtitle</label>
                  <input
                    type="text"
                    value={config.highlightSubtitle}
                    onChange={(e) => patchConfig({ highlightSubtitle: e.target.value })}
                    placeholder="12-Min Lord Steal · Ranked PH"
                    className="h-10 w-full rounded-xl border border-white/12 bg-white/[0.06] px-3 text-sm font-semibold text-white placeholder-[#7C8698] focus:border-[#D4A853] focus:outline-none"
                  />
                </div>
              </div>

              {/* Card Backdrop / Savage MP4 Clip */}
              <div className="space-y-3 border-t border-white/10 pt-5">
                <div className="text-sm font-bold text-[#DCE2EC]">Card Backdrop</div>

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  onClick={() => patchConfig({ backdropType: 'arena' })}
                  className={cn(
                    'flex w-full items-center justify-between rounded-2xl border p-4 text-left transition-colors',
                    config.backdropType === 'arena'
                      ? 'border-[#D4A853] bg-[#D4A853]/16'
                      : 'border-white/12 bg-white/[0.05] hover:border-white/24 hover:bg-white/[0.08]'
                  )}
                >
                  <div className="flex items-center gap-3">
                    <MlbbIcon className="size-5" />
                    <div>
                      <div className="text-[15px] font-bold text-white">Arena Gradient</div>
                      <div className="text-xs font-semibold text-[#96A0B0]">Rank-Tinted Dark</div>
                    </div>
                  </div>
                  {config.backdropType === 'arena' ? (
                    <Check className="size-4 text-[#E5BF6F] stroke-[2.8]" />
                  ) : null}
                </motion.button>

                <div className="grid grid-cols-2 gap-3">
                  <input
                    ref={bgInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void uploadBackdrop(f);
                      e.target.value = '';
                    }}
                  />
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.97 }}
                    onClick={() => bgInputRef.current?.click()}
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
                      <div className="text-[15px] font-bold text-white">Savage Clip</div>
                      <div className="text-xs font-semibold text-[#96A0B0]">5–15s MP4</div>
                    </div>
                  </motion.button>
                </div>

                {uploadedBackdropUrl && config.backdropType === 'upload' ? (
                  <button
                    type="button"
                    onClick={clearBackdrop}
                    className="text-xs font-bold text-[#9AA4B4] hover:text-[#F8C2C7]"
                  >
                    Remove backdrop image
                  </button>
                ) : null}

                {/* Clip Controls */}
                {config.clip.blobId ? (
                  <div className="space-y-4 rounded-2xl border border-white/12 bg-white/[0.05] p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-bold text-white">
                        {config.clip.fileName}
                      </span>
                      <button
                        type="button"
                        onClick={clearHighlightClip}
                        aria-label="Remove clip"
                        className="rounded-lg p-1.5 text-[#9AA4B4] hover:bg-white/10 hover:text-[#F8C2C7]"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="mb-1 block text-xs font-bold text-[#9AA4B4] tabular-nums">
                          Start · {config.clip.trimStart.toFixed(1)}s
                        </label>
                        <input
                          type="range"
                          min={0}
                          max={Math.max(0, config.clip.duration - 1)}
                          step={0.1}
                          value={config.clip.trimStart}
                          onChange={(e) => {
                            const start = Number(e.target.value);
                            const end = Math.min(
                              config.clip.duration,
                              Math.max(start + 1, Math.min(config.clip.trimEnd, start + 15))
                            );
                            updateConfig(
                              (prev) => ({
                                ...prev,
                                clip: { ...prev.clip, trimStart: start, trimEnd: end },
                              }),
                              false
                            );
                          }}
                          className="w-full accent-[#D4A853]"
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-bold text-[#9AA4B4] tabular-nums">
                          End · {config.clip.trimEnd.toFixed(1)}s
                        </label>
                        <input
                          type="range"
                          min={Math.min(config.clip.duration, config.clip.trimStart + 1)}
                          max={Math.min(config.clip.duration, config.clip.trimStart + 15)}
                          step={0.1}
                          value={config.clip.trimEnd}
                          onChange={(e) =>
                            updateConfig(
                              (prev) => ({
                                ...prev,
                                clip: { ...prev.clip, trimEnd: Number(e.target.value) },
                              }),
                              false
                            )
                          }
                          className="w-full accent-[#D4A853]"
                        />
                      </div>
                    </div>

                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.97 }}
                      onClick={() =>
                        updateConfig((prev) => ({
                          ...prev,
                          clip: { ...prev.clip, muted: !prev.clip.muted },
                        }))
                      }
                      className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-white/12 bg-white/[0.06] text-sm font-bold text-white hover:bg-white/10"
                    >
                      {config.clip.muted ? (
                        <VolumeX className="size-4 text-[#9AA4B4]" />
                      ) : (
                        <Volume2 className="size-4 text-[#E5BF6F]" />
                      )}
                      {config.clip.muted ? 'Audio Muted' : 'Audio On'}
                    </motion.button>
                  </div>
                ) : null}

                {/* Framing + Scrim */}
                {config.backdropType !== 'arena' ? (
                  <div className="space-y-3 border-t border-white/10 pt-4">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <div className="mb-1 flex justify-between text-xs font-bold text-[#DCE2EC]">
                          <span>Pan X</span>
                          <span className="tabular-nums">
                            {Math.round(config.backdropFocalX * 100)}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={1}
                          step={0.02}
                          value={config.backdropFocalX}
                          onChange={(e) =>
                            patchConfig({ backdropFocalX: Number(e.target.value) }, false)
                          }
                          className="w-full accent-[#D4A853]"
                        />
                      </div>
                      <div>
                        <div className="mb-1 flex justify-between text-xs font-bold text-[#DCE2EC]">
                          <span>Pan Y</span>
                          <span className="tabular-nums">
                            {Math.round(config.backdropFocalY * 100)}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={1}
                          step={0.02}
                          value={config.backdropFocalY}
                          onChange={(e) =>
                            patchConfig({ backdropFocalY: Number(e.target.value) }, false)
                          }
                          className="w-full accent-[#D4A853]"
                        />
                      </div>
                    </div>

                    <div>
                      <div className="mb-1 flex justify-between text-xs font-bold text-[#DCE2EC]">
                        <span>Scrim</span>
                        <span className="tabular-nums">{Math.round(config.scrimStrength * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min={0.2}
                        max={0.86}
                        step={0.02}
                        value={config.scrimStrength}
                        onChange={(e) =>
                          patchConfig({ scrimStrength: Number(e.target.value) }, false)
                        }
                        className="w-full accent-[#D4A853]"
                      />
                    </div>
                  </div>
                ) : null}
              </div>
            </motion.div>
          ) : null}

          {tab === 'style' ? (
            <motion.div
              key="mlbb-style"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
              className="space-y-6"
            >
              {/* Card Position (Passport 16:9) */}
              {config.layout === 'passport' && config.aspectRatio === '16:9' ? (
                <div className="space-y-2.5">
                  <div className="text-sm font-bold text-[#DCE2EC]">Card Position</div>
                  <div className="grid grid-cols-3 gap-2">
                    {(['left', 'center', 'right'] as CardPositionId[]).map((pos) => (
                      <motion.button
                        key={pos}
                        type="button"
                        whileTap={{ scale: 0.96 }}
                        onClick={() => patchConfig({ cardPosition: pos })}
                        className={cn(
                          'h-10 rounded-xl border text-sm font-bold capitalize transition-colors',
                          config.cardPosition === pos
                            ? 'border-[#D4A853] bg-[#D4A853]/16 text-white'
                            : 'border-white/12 bg-white/[0.04] text-[#9EA8B8] hover:text-white'
                        )}
                      >
                        {pos}
                      </motion.button>
                    ))}
                  </div>
                </div>
              ) : null}

              {/* Aspect Ratio */}
              <div className="space-y-2.5">
                <div className="text-sm font-bold text-[#DCE2EC]">Aspect Ratio</div>
                <div className="grid grid-cols-4 gap-2">
                  {(Object.keys(ASPECT_DIMENSIONS) as AspectRatioId[]).map((ratio) => (
                    <motion.button
                      key={ratio}
                      type="button"
                      whileTap={{ scale: 0.96 }}
                      onClick={() => patchConfig({ aspectRatio: ratio })}
                      className={cn(
                        'h-10 rounded-xl border text-sm font-bold tabular-nums transition-colors',
                        config.aspectRatio === ratio
                          ? 'border-[#D4A853] bg-[#D4A853]/16 text-white'
                          : 'border-white/12 bg-white/[0.04] text-[#9EA8B8] hover:text-white'
                      )}
                    >
                      {ratio}
                    </motion.button>
                  ))}
                </div>
              </div>

              {/* Card Finish + Opacity */}
              <div className="space-y-3 border-t border-white/10 pt-5">
                <div className="text-sm font-bold text-[#DCE2EC]">Card Finish</div>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { id: 'glass', label: 'Glass' },
                      { id: 'matte', label: 'Matte' },
                      { id: 'foil', label: 'Foil Edge' },
                      { id: 'minimal', label: 'Minimal' },
                    ] as { id: CardFinishId; label: string }[]
                  ).map((f) => (
                    <motion.button
                      key={f.id}
                      type="button"
                      whileTap={{ scale: 0.96 }}
                      onClick={() => patchConfig({ cardFinish: f.id })}
                      className={cn(
                        'h-10 rounded-xl border text-sm font-bold transition-colors',
                        config.cardFinish === f.id
                          ? 'border-[#D4A853] bg-[#D4A853]/16 text-white'
                          : 'border-white/12 bg-white/[0.04] text-[#9EA8B8] hover:text-white'
                      )}
                    >
                      {f.label}
                    </motion.button>
                  ))}
                </div>

                <div>
                  <div className="mb-1 flex justify-between text-xs font-bold text-[#DCE2EC]">
                    <span>Card Opacity</span>
                    <span className="tabular-nums">{Math.round(config.cardOpacity * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0.68}
                    max={1}
                    step={0.02}
                    value={config.cardOpacity}
                    onChange={(e) => patchConfig({ cardOpacity: Number(e.target.value) }, false)}
                    className="w-full accent-[#D4A853]"
                  />
                </div>
              </div>

              {/* Accent Tone */}
              <div className="space-y-2.5 border-t border-white/10 pt-5">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-sm font-bold text-[#DCE2EC]">
                    <Palette className="size-4 text-[#A4AEBE]" />
                    Accent
                  </span>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.95 }}
                    disabled={extractingColor}
                    onClick={() => void handleAutoAccent()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.06] px-2.5 py-1 text-xs font-bold text-[#E5BF6F] hover:bg-white/12"
                  >
                    <Wand2 className="size-3.5" />
                    Auto Color
                  </motion.button>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {(['brass', 'crimson', 'frost', 'emerald', 'steel', 'auto'] as AccentToneId[]).map(
                    (tone) => {
                      const active = config.accentTone === tone;
                      const swatch =
                        tone === 'auto'
                          ? config.customAccentHex
                          : ACCENT_PALETTES[tone].primary;
                      const label = tone === 'auto' ? 'Auto' : ACCENT_PALETTES[tone].label;
                      return (
                        <motion.button
                          key={tone}
                          type="button"
                          whileTap={{ scale: 0.96 }}
                          onClick={() => patchConfig({ accentTone: tone })}
                          className={cn(
                            'flex h-10 items-center justify-center gap-2 rounded-xl border text-xs font-bold capitalize transition-colors',
                            active
                              ? 'border-[#D4A853] bg-[#D4A853]/16 text-white'
                              : 'border-white/12 bg-white/[0.04] text-[#9EA8B8] hover:text-white'
                          )}
                        >
                          <span
                            className="size-3 rounded-full"
                            style={{ backgroundColor: swatch }}
                          />
                          {label}
                        </motion.button>
                      );
                    }
                  )}
                </div>

                {config.accentTone === 'auto' ? (
                  <div className="flex items-center justify-between rounded-xl border border-white/12 bg-white/[0.04] px-3 py-2">
                    <span className="text-xs font-bold text-[#C8D0DC]">Custom Hex</span>
                    <label className="flex cursor-pointer items-center gap-2">
                      <span className="font-[family-name:var(--font-mono)] text-xs font-bold text-white uppercase">
                        {config.customAccentHex}
                      </span>
                      <input
                        type="color"
                        value={config.customAccentHex}
                        onChange={(e) =>
                          patchConfig({ accentTone: 'auto', customAccentHex: e.target.value })
                        }
                        aria-label="Custom accent hex color"
                        className="size-7 cursor-pointer rounded-md border-0 bg-transparent p-0"
                      />
                    </label>
                  </div>
                ) : null}
              </div>

              {/* Atmospheric Effects */}
              <div className="space-y-3 border-t border-white/10 pt-5">
                <div className="text-sm font-bold text-[#DCE2EC]">Effects</div>
                <div className="grid grid-cols-5 gap-1.5">
                  {(['none', 'embers', 'rain', 'dust', 'snow'] as EffectTypeId[]).map((fx) => (
                    <motion.button
                      key={fx}
                      type="button"
                      whileTap={{ scale: 0.95 }}
                      onClick={() => patchConfig({ effect: fx })}
                      className={cn(
                        'h-9 rounded-xl border text-xs font-bold capitalize transition-colors',
                        config.effect === fx
                          ? 'border-[#D4A853] bg-[#D4A853]/16 text-white'
                          : 'border-white/10 bg-white/[0.04] text-[#9EA8B8] hover:text-white'
                      )}
                    >
                      {fx}
                    </motion.button>
                  ))}
                </div>

                {config.effect !== 'none' ? (
                  <div className="grid grid-cols-3 gap-2">
                    {(['low', 'med', 'high'] as EffectDensityId[]).map((d) => (
                      <motion.button
                        key={d}
                        type="button"
                        whileTap={{ scale: 0.96 }}
                        onClick={() => patchConfig({ effectDensity: d })}
                        className={cn(
                          'h-9 rounded-xl border text-xs font-bold uppercase transition-colors',
                          config.effectDensity === d
                            ? 'border-[#D4A853] bg-[#D4A853]/16 text-white'
                            : 'border-white/10 bg-white/[0.04] text-[#9EA8B8] hover:text-white'
                        )}
                      >
                        {d}
                      </motion.button>
                    ))}
                  </div>
                ) : null}
              </div>

              {/* Export FPS */}
              <div className="space-y-2.5 border-t border-white/10 pt-5">
                <div className="text-sm font-bold text-[#DCE2EC]">Export FPS</div>
                <div className="grid grid-cols-2 gap-2">
                  {([30, 60] as ExportFps[]).map((fps) => (
                    <motion.button
                      key={fps}
                      type="button"
                      whileTap={{ scale: 0.96 }}
                      onClick={() => patchConfig({ exportFps: fps })}
                      className={cn(
                        'h-10 rounded-xl border text-sm font-bold tabular-nums transition-colors',
                        config.exportFps === fps
                          ? 'border-[#D4A853] bg-[#D4A853]/16 text-white'
                          : 'border-white/12 bg-white/[0.04] text-[#9EA8B8] hover:text-white'
                      )}
                    >
                      {fps} FPS
                    </motion.button>
                  ))}
                </div>
              </div>

              {/* Toggles + Reset */}
              <div className="space-y-1 border-t border-white/10 pt-4">
                <ToggleRow
                  label="QR Code"
                  checked={config.showQr}
                  onChange={(v) => patchConfig({ showQr: v })}
                />
                <ToggleRow
                  label="Watermark"
                  checked={config.showWatermark}
                  onChange={(v) => patchConfig({ showWatermark: v })}
                />

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  onClick={resetToDemo}
                  className="mt-3 inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-white/12 bg-white/[0.04] text-sm font-bold text-[#B8C1CF] hover:bg-white/10 hover:text-white"
                >
                  <RotateCcw className="size-4" />
                  Reset Demo
                </motion.button>
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </aside>
  );
}
