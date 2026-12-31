'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bookmark,
  Download,
  Image as ImageIcon,
  MessageSquareText,
  Redo2,
  Search,
  Sparkles,
  Undo2,
  X,
} from 'lucide-react';
import { useStudioStore } from '@/core/state/useStudioStore';
import { useMlbbStore } from '@/core/state/useMlbbStore';
import { formatMlbbLfCaption } from '@/games/mlbb/types';
import type { AspectRatioId, EffectTypeId } from '@/games/steam/types';
import { MlbbIcon, SteamIcon } from './BrandIcons';
import { cn } from '@/lib/cn';

interface CommandPaletteProps {
  onOpenExport: () => void;
  onOpenSaved: () => void;
}

interface PaletteItem {
  id: string;
  label: string;
  group: string;
  keywords: string;
  icon: 'steam' | 'mlbb' | 'export' | 'saved' | 'undo' | 'redo' | 'fx' | 'cover' | 'caption';
  run: () => void;
}

const SPRING = { type: 'spring' as const, bounce: 0, visualDuration: 0.24 };

export function CommandPalette({ onOpenExport, onOpenSaved }: CommandPaletteProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const activeGame = useStudioStore((s) => s.activeGame);
  const setActiveGame = useStudioStore((s) => s.setActiveGame);
  const patchSteam = useStudioStore((s) => s.patchConfig);
  const cycleSiteWallpaper = useStudioStore((s) => s.cycleSiteWallpaper);
  const undoSteam = useStudioStore((s) => s.undo);
  const redoSteam = useStudioStore((s) => s.redo);

  const mlbbConfig = useMlbbStore((s) => s.config);
  const patchMlbb = useMlbbStore((s) => s.patchConfig);
  const undoMlbb = useMlbbStore((s) => s.undo);
  const redoMlbb = useMlbbStore((s) => s.redo);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((prev) => !prev);
      } else if (e.key === 'Escape' && open) {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const items = useMemo<PaletteItem[]>(() => {
    const isMlbb = activeGame === 'mlbb';
    const setRatio = (r: AspectRatioId) =>
      isMlbb ? patchMlbb({ aspectRatio: r }) : patchSteam({ aspectRatio: r });
    const setEffect = (fx: EffectTypeId) =>
      isMlbb ? patchMlbb({ effect: fx }) : patchSteam({ effect: fx });

    const list: PaletteItem[] = [
      {
        id: 'switch-steam',
        label: 'Switch to Steam Studio',
        group: 'Studio',
        keywords: 'steam profile card game',
        icon: 'steam',
        run: () => setActiveGame('steam'),
      },
      {
        id: 'switch-mlbb',
        label: 'Switch to MLBB Studio',
        group: 'Studio',
        keywords: 'mlbb mobile legends squad passport',
        icon: 'mlbb',
        run: () => setActiveGame('mlbb'),
      },
      {
        id: 'open-export',
        label: 'Export PNG / MP4',
        group: 'Actions',
        keywords: 'download save video png mp4',
        icon: 'export',
        run: onOpenExport,
      },
      {
        id: 'open-saved',
        label: 'Open Saved Cards',
        group: 'Actions',
        keywords: 'snapshots slots backup',
        icon: 'saved',
        run: onOpenSaved,
      },
      {
        id: 'cycle-cover',
        label: 'Next Website Background',
        group: 'Actions',
        keywords: 'wallpaper batman lego background cover',
        icon: 'cover',
        run: cycleSiteWallpaper,
      },
      {
        id: 'undo',
        label: 'Undo',
        group: 'Actions',
        keywords: 'revert back ctrl z',
        icon: 'undo',
        run: isMlbb ? undoMlbb : undoSteam,
      },
      {
        id: 'redo',
        label: 'Redo',
        group: 'Actions',
        keywords: 'forward ctrl y',
        icon: 'redo',
        run: isMlbb ? redoMlbb : redoSteam,
      },
    ];

    if (isMlbb) {
      list.push(
        {
          id: 'copy-lf',
          label: 'Copy MLBB LF Caption',
          group: 'MLBB',
          keywords: 'facebook discord duo 5-man post caption',
          icon: 'caption',
          run: () => {
            void navigator.clipboard.writeText(formatMlbbLfCaption(mlbbConfig));
          },
        },
        {
          id: 'mlbb-passport',
          label: 'MLBB Mode: Passport',
          group: 'MLBB',
          keywords: 'solo card profile',
          icon: 'mlbb',
          run: () => patchMlbb({ layout: 'passport' }),
        },
        {
          id: 'mlbb-highlight',
          label: 'MLBB Mode: Highlight',
          group: 'MLBB',
          keywords: 'savage maniac clip reels',
          icon: 'mlbb',
          run: () => patchMlbb({ layout: 'highlight' }),
        },
        {
          id: 'mlbb-squad',
          label: 'MLBB Mode: 5-Man Squad',
          group: 'MLBB',
          keywords: 'team roster duo trio 5-man',
          icon: 'mlbb',
          run: () => patchMlbb({ layout: 'squad' }),
        }
      );
    }

    (['16:9', '4:5', '9:16', '1:1'] as AspectRatioId[]).forEach((ratio) => {
      list.push({
        id: `ratio-${ratio}`,
        label: `Aspect Ratio ${ratio}`,
        group: 'Canvas',
        keywords: `size ratio aspect ${ratio}`,
        icon: 'fx',
        run: () => setRatio(ratio),
      });
    });

    (['none', 'rain', 'embers', 'dust', 'snow'] as EffectTypeId[]).forEach((fx) => {
      list.push({
        id: `fx-${fx}`,
        label: `Effect: ${fx.charAt(0).toUpperCase() + fx.slice(1)}`,
        group: 'Effects',
        keywords: `particles weather ambient ${fx}`,
        icon: 'fx',
        run: () => setEffect(fx),
      });
    });

    return list;
  }, [
    activeGame,
    cycleSiteWallpaper,
    mlbbConfig,
    onOpenExport,
    onOpenSaved,
    patchMlbb,
    patchSteam,
    redoMlbb,
    redoSteam,
    setActiveGame,
    undoMlbb,
    undoSteam,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items.slice(0, 9);
    return items.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q) ||
        item.keywords.includes(q)
    );
  }, [items, query]);

  function runItem(item: PaletteItem) {
    item.run();
    setOpen(false);
  }

  function renderIcon(kind: PaletteItem['icon']) {
    if (kind === 'steam') return <SteamIcon className="size-4 text-white" />;
    if (kind === 'mlbb') return <MlbbIcon className="size-4" />;
    if (kind === 'export') return <Download className="size-4 text-[#E5BF6F]" />;
    if (kind === 'saved') return <Bookmark className="size-4 text-[#A4AEBE]" />;
    if (kind === 'undo') return <Undo2 className="size-4 text-[#A4AEBE]" />;
    if (kind === 'redo') return <Redo2 className="size-4 text-[#A4AEBE]" />;
    if (kind === 'cover') return <ImageIcon className="size-4 text-[#E5BF6F]" />;
    if (kind === 'caption') return <MessageSquareText className="size-4 text-[#E5BF6F]" />;
    return <Sparkles className="size-4 text-[#A4AEBE]" />;
  }

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          key="cmd-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/70 px-4 pt-[14vh] backdrop-blur-md"
        >
          <motion.div
            key="cmd-dialog"
            role="dialog"
            aria-modal="true"
            aria-label="Command palette"
            initial={{ opacity: 0, scale: 0.96, y: -10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -10 }}
            transition={SPRING}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg overflow-hidden rounded-2xl border border-white/14 bg-[#12161D] shadow-2xl"
          >
            <div className="flex items-center gap-3 border-b border-white/10 px-4 py-3.5">
              <Search className="size-4 shrink-0 text-[#8C96A8]" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActiveIndex(0);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setActiveIndex((i) => Math.min(filtered.length - 1, i + 1));
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setActiveIndex((i) => Math.max(0, i - 1));
                  } else if (e.key === 'Enter' && filtered[activeIndex]) {
                    e.preventDefault();
                    runItem(filtered[activeIndex]);
                  }
                }}
                placeholder="Type a command…"
                className="flex-1 bg-transparent text-[15px] font-semibold text-white placeholder-[#7C8698] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close commands"
                className="rounded-lg p-1 text-[#8C96A8] hover:bg-white/10 hover:text-white"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="max-h-80 overflow-y-auto p-2">
              {filtered.length === 0 ? (
                <div className="px-4 py-8 text-center text-sm font-semibold text-[#8C96A8]">
                  No matching commands
                </div>
              ) : (
                filtered.map((item, idx) => {
                  const selected = idx === activeIndex;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => runItem(item)}
                      className={cn(
                        'flex w-full items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-left transition-colors',
                        selected ? 'bg-white/12 text-white' : 'text-[#DCE2EC] hover:bg-white/[0.06]'
                      )}
                    >
                      <span className="flex items-center gap-3 text-sm font-bold">
                        {renderIcon(item.icon)}
                        <span>{item.label}</span>
                      </span>
                      <span className="text-xs font-bold text-[#7C8698]">{item.group}</span>
                    </button>
                  );
                })
              )}
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
