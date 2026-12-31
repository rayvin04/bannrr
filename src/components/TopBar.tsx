'use client';

import { useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bookmark,
  Download,
  Loader2,
  Redo2,
  Search,
  Undo2,
  X,
} from 'lucide-react';
import { useStudioStore } from '@/core/state/useStudioStore';
import { fetchSteamProfile } from '@/games/steam/api';
import { cn } from '@/lib/cn';

interface TopBarProps {
  onOpenExport: () => void;
  onOpenSaved: () => void;
}

const SPRING = { type: 'spring' as const, bounce: 0, visualDuration: 0.3 };

export function TopBar({ onOpenExport, onOpenSaved }: TopBarProps) {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'error' | 'info' | 'ok'; text: string } | null>(
    null
  );
  const [showMlbb, setShowMlbb] = useState(false);

  const pastLen = useStudioStore((s) => s.past.length);
  const futureLen = useStudioStore((s) => s.future.length);
  const savedCount = useStudioStore((s) => s.savedSlots.length);
  const undo = useStudioStore((s) => s.undo);
  const redo = useStudioStore((s) => s.redo);
  const applySteamProfile = useStudioStore((s) => s.applySteamProfile);

  async function handleLookup(e: FormEvent) {
    e.preventDefault();
    if (!query.trim() || loading) return;
    setLoading(true);
    setFeedback(null);

    const res = await fetchSteamProfile(query);
    setLoading(false);

    if (res.ok) {
      applySteamProfile(res.data);
      setFeedback({
        kind: 'ok',
        text: res.data.isPrivateGames
          ? `${res.data.personaName} loaded · Private library`
          : `${res.data.personaName} loaded`,
      });
    } else {
      setFeedback({
        kind: res.error.code === 'MISSING_API_KEY' ? 'info' : 'error',
        text:
          res.error.code === 'MISSING_API_KEY'
            ? 'STEAM_API_KEY missing in server env'
            : res.error.message,
      });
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
                <span className="relative z-10">Steam</span>
              </button>
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={() => setShowMlbb(true)}
                className="flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-sm font-bold text-[#9AA4B4] transition-colors hover:text-white"
              >
                MLBB
                <span className="rounded-md bg-[#D4A853]/20 px-1.5 py-0.5 text-xs font-bold text-[#E5BF6F]">
                  Soon
                </span>
              </motion.button>
            </div>
          </div>

          {/* Direct Steam Lookup */}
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
                className="h-11 w-full rounded-xl border border-white/12 bg-white/[0.06] pr-4 pl-10 text-[15px] font-semibold text-white placeholder-[#7C8698] transition-colors focus:border-[#D4A853] focus:bg-white/[0.09] focus:outline-none"
              />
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

        {/* Inline Lookup Status */}
        <AnimatePresence initial={false}>
          {feedback ? (
            <motion.div
              key="lookup-feedback"
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={SPRING}
              className={cn(
                'flex items-center justify-between gap-3 border-t px-4 py-2.5 text-sm font-semibold lg:px-6',
                feedback.kind === 'error' &&
                  'border-[#D95B66]/35 bg-[#D95B66]/14 text-[#F8C2C7]',
                feedback.kind === 'info' &&
                  'border-[#D4A853]/35 bg-[#D4A853]/14 text-[#F2DAA7]',
                feedback.kind === 'ok' &&
                  'border-[#6EC498]/35 bg-[#6EC498]/14 text-[#C6F0DA]'
              )}
            >
              <span>{feedback.text}</span>
              <button
                type="button"
                onClick={() => setFeedback(null)}
                aria-label="Dismiss status"
                className="rounded-lg p-1 hover:bg-white/10"
              >
                <X className="size-4" />
              </button>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </header>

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
                  <h2 className="mt-2.5 text-2xl font-extrabold text-balance text-white">
                    Mobile Legends
                  </h2>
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
                className="mt-6 h-11 w-full rounded-xl bg-[#F3F5F8] text-[15px] font-extrabold text-[#090B0E] transition-colors hover:bg-white"
              >
                Back to Steam
              </motion.button>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}
