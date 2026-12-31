'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bookmark,
  CheckCircle2,
  ClipboardPaste,
  Download,
  Info,
  Loader2,
  Redo2,
  Search,
  Undo2,
  X,
  XCircle,
} from 'lucide-react';
import { useStudioStore } from '@/core/state/useStudioStore';
import { fetchSteamProfile } from '@/games/steam/api';
import { MlbbIcon, MlbbLogo, SteamIcon } from '@/components/BrandIcons';
import { cn } from '@/lib/cn';

interface TopBarProps {
  onOpenExport: () => void;
  onOpenSaved: () => void;
}

const SPRING = { type: 'spring' as const, bounce: 0, visualDuration: 0.28 };

export function TopBar({ onOpenExport, onOpenSaved }: TopBarProps) {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<{
    id: number;
    kind: 'error' | 'info' | 'ok';
    text: string;
  } | null>(null);
  const [showMlbb, setShowMlbb] = useState(false);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const pastLen = useStudioStore((s) => s.past.length);
  const futureLen = useStudioStore((s) => s.future.length);
  const savedCount = useStudioStore((s) => s.savedSlots.length);
  const undo = useStudioStore((s) => s.undo);
  const redo = useStudioStore((s) => s.redo);
  const applySteamProfile = useStudioStore((s) => s.applySteamProfile);

  function showToast(kind: 'error' | 'info' | 'ok', text: string) {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ id: Date.now(), kind, text });
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
    }, 3200);
  }

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  async function handlePaste() {
    try {
      const text = await navigator.clipboard.readText();
      if (text.trim()) {
        setQuery(text.trim());
      }
    } catch {
      showToast('info', 'Paste with Ctrl+V');
    }
  }

  async function handleLookup(e: FormEvent) {
    e.preventDefault();
    if (!query.trim() || loading) return;
    setLoading(true);

    const res = await fetchSteamProfile(query);
    setLoading(false);

    if (res.ok) {
      applySteamProfile(res.data);
      showToast(
        'ok',
        res.data.isPrivateGames
          ? `${res.data.personaName} · Private library`
          : `${res.data.personaName} loaded`
      );
    } else {
      showToast(
        res.error.code === 'MISSING_API_KEY' ? 'info' : 'error',
        res.error.code === 'MISSING_API_KEY' ? 'STEAM_API_KEY missing' : res.error.message
      );
    }
  }

  return (
    <>
      <header className="bannrr-glass sticky top-0 z-30 border-b border-white/10 bg-[#0C0F14]/82 backdrop-blur-xl">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 lg:flex-nowrap lg:px-6">
          {/* Brand + Game Switcher */}
          <div className="flex items-center gap-4">
            <span className="text-2xl font-extrabold text-white select-none">bannrr</span>

            <div className="flex items-center rounded-xl bg-white/[0.06] p-1">
              <button
                type="button"
                className="relative rounded-lg px-3.5 py-1.5 text-sm font-bold text-white"
              >
                <motion.span
                  layoutId="active-game-pill"
                  transition={SPRING}
                  className="absolute inset-0 rounded-lg bg-white/14"
                />
                <span className="relative z-10 flex items-center gap-2">
                  <SteamIcon className="size-4 text-white" />
                  <span>Steam</span>
                </span>
              </button>
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={() => setShowMlbb(true)}
                className="flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-sm font-bold text-[#9AA4B4] transition-colors hover:text-white"
              >
                <MlbbIcon className="size-[17px]" />
                <span>MLBB</span>
                <span className="rounded-md bg-[#D4A853]/20 px-1.5 py-0.5 text-xs font-bold text-[#E5BF6F]">
                  Soon
                </span>
              </motion.button>
            </div>
          </div>

          {/* Direct Steam Lookup with 1-Tap Paste */}
          <form
            onSubmit={handleLookup}
            className="order-3 flex w-full max-w-xl flex-1 items-center gap-2 lg:order-2"
          >
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-[#8C96A8]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Steam URL, ID, or Friend Code"
                aria-label="Steam profile lookup"
                className="h-11 w-full rounded-xl border border-white/12 bg-white/[0.06] pr-11 pl-10 text-[15px] font-semibold text-white placeholder-[#7C8698] transition-colors focus:border-[#D4A853] focus:bg-white/[0.09] focus:outline-none"
              />
              <motion.button
                type="button"
                whileTap={{ scale: 0.92 }}
                onClick={handlePaste}
                title="Paste from clipboard"
                aria-label="Paste Steam ID"
                className="absolute top-1/2 right-2 -translate-y-1/2 rounded-lg p-1.5 text-[#8C96A8] transition-colors hover:bg-white/10 hover:text-white"
              >
                <ClipboardPaste className="size-4" />
              </motion.button>
            </div>
            <motion.button
              type="submit"
              whileTap={{ scale: 0.97 }}
              disabled={loading || !query.trim()}
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-white/14 bg-white/10 px-4 text-[15px] font-bold text-white transition-colors hover:bg-white/16 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {loading ? <Loader2 className="size-4 animate-spin" /> : null}
              Load
            </motion.button>
          </form>

          {/* Actions */}
          <div className="order-2 flex items-center gap-2 lg:order-3">
            <div className="flex items-center rounded-xl bg-white/[0.06] p-1">
              <motion.button
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={undo}
                disabled={pastLen === 0}
                aria-label="Undo"
                className="rounded-lg p-2 text-[#B8C1CF] transition-colors hover:bg-white/10 hover:text-white disabled:opacity-30"
              >
                <Undo2 className="size-4" />
              </motion.button>
              <motion.button
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={redo}
                disabled={futureLen === 0}
                aria-label="Redo"
                className="rounded-lg p-2 text-[#B8C1CF] transition-colors hover:bg-white/10 hover:text-white disabled:opacity-30"
              >
                <Redo2 className="size-4" />
              </motion.button>
            </div>

            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={onOpenSaved}
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-white/12 bg-white/[0.06] px-3.5 text-sm font-bold text-[#E5E9F0] transition-colors hover:bg-white/12"
            >
              <Bookmark className="size-4 text-[#A4AEBE]" />
              <span className="hidden sm:inline">Saved</span>
              {savedCount > 0 ? (
                <span className="rounded-md bg-white/14 px-1.5 py-0.5 font-[family-name:var(--font-mono)] text-xs font-bold text-white tabular-nums">
                  {savedCount}
                </span>
              ) : null}
            </motion.button>

            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={onOpenExport}
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#F3F5F8] px-5 text-[15px] font-extrabold text-[#090B0E] transition-colors hover:bg-white"
            >
              <Download className="size-4 stroke-[2.4]" />
              Export
            </motion.button>
          </div>
        </div>
      </header>

      {/* Zero-Space Floating Toast Popup */}
      <div className="pointer-events-none fixed top-4 left-1/2 z-50 -translate-x-1/2 px-4">
        <AnimatePresence>
          {toast ? (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: -14, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -12, scale: 0.95 }}
              transition={SPRING}
              className={cn(
                'bannrr-glass pointer-events-auto flex items-center gap-2.5 rounded-full border px-4 py-2.5 text-sm font-bold shadow-2xl backdrop-blur-2xl',
                toast.kind === 'ok' &&
                  'border-[#6EC498]/45 bg-[#101A16]/92 text-[#C8F3DC]',
                toast.kind === 'info' &&
                  'border-[#D4A853]/45 bg-[#1C1810]/92 text-[#F5DEB0]',
                toast.kind === 'error' &&
                  'border-[#D95B66]/45 bg-[#1D1114]/92 text-[#F9C6CB]'
              )}
            >
              {toast.kind === 'ok' ? (
                <CheckCircle2 className="size-4 shrink-0 text-[#6EC498]" />
              ) : toast.kind === 'info' ? (
                <Info className="size-4 shrink-0 text-[#E5BF6F]" />
              ) : (
                <XCircle className="size-4 shrink-0 text-[#D95B66]" />
              )}
              <span className="whitespace-nowrap">{toast.text}</span>
              <button
                type="button"
                onClick={() => setToast(null)}
                aria-label="Dismiss notification"
                className="ml-1 rounded-full p-0.5 opacity-75 transition-opacity hover:opacity-100"
              >
                <X className="size-3.5" />
              </button>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>

      {/* MLBB Next Module Sheet */}
      <AnimatePresence>
        {showMlbb ? (
          <motion.div
            key="mlbb-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
            onClick={() => setShowMlbb(false)}
          >
            <motion.div
              key="mlbb-dialog"
              role="dialog"
              aria-modal="true"
              aria-label="Mobile Legends upcoming studio"
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              transition={SPRING}
              className="w-full max-w-md rounded-2xl border border-white/14 bg-[#12161D] p-6 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span className="inline-block rounded-lg bg-[#D4A853]/20 px-2.5 py-1 text-xs font-bold text-[#E5BF6F]">
                    Next Studio
                  </span>
                  <div className="mt-3">
                    <MlbbLogo className="h-10 w-auto" />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowMlbb(false)}
                  aria-label="Close"
                  className="rounded-xl p-2 text-[#9AA4B4] hover:bg-white/10 hover:text-white"
                >
                  <X className="size-5" />
                </button>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-2.5">
                {['LF Duo & 5-Man', 'AI Hero Cutout', 'Savage MP4 Clips', 'Role & Rank Icons'].map(
                  (item) => (
                    <div
                      key={item}
                      className="rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-3 text-sm font-bold text-[#E6EAF0]"
                    >
                      {item}
                    </div>
                  )
                )}
              </div>

              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={() => setShowMlbb(false)}
                className="mt-6 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#F3F5F8] text-[15px] font-extrabold text-[#090B0E] transition-colors hover:bg-white"
              >
                <SteamIcon className="size-4 text-[#090B0E]" />
                Back to Steam
              </motion.button>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}
