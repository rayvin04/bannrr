'use client';

import { useState, type FormEvent } from 'react';
import {
  Bookmark,
  Check,
  Download,
  Loader2,
  Redo2,
  Search,
  Sparkles,
  Undo2,
  X,
} from 'lucide-react';
import { useStudioStore } from '@/core/state/useStudioStore';
import { fetchSteamProfile } from '@/games/steam/api';

interface TopBarProps {
  onOpenExport: () => void;
  onOpenSaved: () => void;
}

export function TopBar({ onOpenExport, onOpenSaved }: TopBarProps) {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [lookupFeedback, setLookupFeedback] = useState<{
    kind: 'error' | 'info' | 'success';
    text: string;
  } | null>(null);
  const [showMlbbPreview, setShowMlbbPreview] = useState(false);

  const saveStatus = useStudioStore((s) => s.saveStatus);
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
    setLookupFeedback(null);

    const res = await fetchSteamProfile(query);
    setLoading(false);

    if (res.ok) {
      applySteamProfile(res.data);
      setLookupFeedback({
        kind: 'success',
        text: res.data.isPrivateGames
          ? `Loaded ${res.data.personaName} (game library is private — edit games manually in Profile)`
          : `Loaded ${res.data.personaName}`,
      });
    } else {
      setLookupFeedback({
        kind: res.error.code === 'MISSING_API_KEY' ? 'info' : 'error',
        text: res.error.message,
      });
    }
  }

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#0D1015]/88 backdrop-blur-md">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 lg:flex-nowrap lg:px-5">
          {/* Left: Brand + Standalone Game Switcher */}
          <div className="flex items-center gap-3.5">
            <span className="font-[family-name:var(--font-display)] text-lg font-bold tracking-tight text-[#F2F4F8]">
              bannrr
            </span>

            <div className="flex items-center rounded-lg border border-white/10 bg-[#141820] p-0.5 text-xs">
              <button
                type="button"
                className="rounded-md bg-[#222834] px-2.5 py-1 font-medium text-[#F2F4F8]"
              >
                Steam
              </button>
              <button
                type="button"
                onClick={() => setShowMlbbPreview(true)}
                className="flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[#8E98A8] transition hover:text-[#EDEFF2]"
              >
                MLBB
                <span className="rounded bg-[#D4A853]/18 px-1.5 py-0.5 text-[10px] font-medium text-[#D4A853]">
                  Next
                </span>
              </button>
            </div>
          </div>

          {/* Center: Direct Steam Profile Input */}
          <form
            onSubmit={handleLookup}
            className="order-3 flex w-full max-w-xl flex-1 items-center gap-2 lg:order-2"
          >
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#7C8797]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Steam URL, vanity name, SteamID64, or Friend Code"
                aria-label="Steam profile identifier"
                className="w-full rounded-lg border border-white/10 bg-[#141820] py-1.5 pr-3 pl-8.5 text-sm text-[#EDEFF2] placeholder-[#6F7A8A] transition focus:border-[#D4A853]/60 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={loading || !query.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-[#1D222C] px-3.5 py-1.5 text-sm font-medium text-[#EDEFF2] transition hover:bg-[#262D3A] disabled:cursor-not-allowed disabled:opacity-45"
            >
              {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
              Load
            </button>
          </form>

          {/* Right: Autosave status, Undo/Redo, Saved Slots, Export */}
          <div className="order-2 flex items-center gap-2 lg:order-3">
            <span
              className="hidden items-center gap-1.5 text-xs text-[#8E98A8] xl:inline-flex"
              title="All edits, screenshots, and video clips stay saved on your device in IndexedDB."
            >
              {saveStatus === 'saving' ? (
                <>
                  <Loader2 className="h-3 w-3 animate-spin text-[#D4A853]" />
                  Saving locally
                </>
              ) : (
                <>
                  <Check className="h-3 w-3 text-[#6EC498]" />
                  Saved locally
                </>
              )}
            </span>

            <div className="flex items-center rounded-lg border border-white/10 bg-[#141820] p-0.5">
              <button
                type="button"
                onClick={undo}
                disabled={pastLen === 0}
                title="Undo (Ctrl+Z)"
                aria-label="Undo"
                className="rounded-md p-1.5 text-[#A0AAB8] transition hover:bg-white/5 hover:text-[#EDEFF2] disabled:opacity-30"
              >
                <Undo2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={redo}
                disabled={futureLen === 0}
                title="Redo (Ctrl+Shift+Z)"
                aria-label="Redo"
                className="rounded-md p-1.5 text-[#A0AAB8] transition hover:bg-white/5 hover:text-[#EDEFF2] disabled:opacity-30"
              >
                <Redo2 className="h-3.5 w-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={onOpenSaved}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#141820] px-2.5 py-1.5 text-xs font-medium text-[#CDD4DF] transition hover:bg-[#1C222D]"
            >
              <Bookmark className="h-3.5 w-3.5 text-[#8E98A8]" />
              <span className="hidden sm:inline">Saved</span>
              {savedCount > 0 ? (
                <span className="rounded bg-white/10 px-1.5 py-0.5 font-[family-name:var(--font-mono)] text-[10px] text-[#EDEFF2]">
                  {savedCount}
                </span>
              ) : null}
            </button>

            <button
              type="button"
              onClick={onOpenExport}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#EDEFF2] px-3.5 py-1.5 text-sm font-semibold text-[#0B0E12] transition hover:bg-white"
            >
              <Download className="h-3.5 w-3.5" />
              Export
            </button>
          </div>
        </div>

        {/* Inline Lookup Banner (when active) */}
        {lookupFeedback ? (
          <div
            className={`flex items-center justify-between gap-3 border-t px-4 py-2 text-xs lg:px-5 ${
              lookupFeedback.kind === 'error'
                ? 'border-[#D95B66]/30 bg-[#D95B66]/10 text-[#F4B8BE]'
                : lookupFeedback.kind === 'info'
                  ? 'border-[#D4A853]/30 bg-[#D4A853]/10 text-[#EED5A3]'
                  : 'border-[#6EC498]/30 bg-[#6EC498]/10 text-[#BEEAD3]'
            }`}
          >
            <span>{lookupFeedback.text}</span>
            <button
              type="button"
              onClick={() => setLookupFeedback(null)}
              aria-label="Dismiss message"
              className="rounded p-0.5 opacity-75 hover:opacity-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : null}
      </header>

      {/* Upcoming MLBB Studio Preview Modal */}
      {showMlbbPreview ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setShowMlbbPreview(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-white/12 bg-[#11151C] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#D4A853]/15 px-2.5 py-0.5 text-xs font-medium text-[#D4A853]">
                  <Sparkles className="h-3 w-3" />
                  Game Module #2
                </span>
                <h2 className="mt-2 font-[family-name:var(--font-display)] text-xl font-bold text-[#F2F4F8]">
                  Mobile Legends Studio
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowMlbbPreview(false)}
                className="rounded-lg p-1 text-[#8E98A8] hover:bg-white/5 hover:text-[#EDEFF2]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-3 text-sm leading-relaxed text-[#9BA6B6]">
              Bannrr builds one standalone game studio at a time so every feature matches what players
              actually post. Next up after Steam v1:
            </p>

            <ul className="mt-4 space-y-2 text-sm text-[#CDD4DF]">
              <li className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#D4A853]" />
                LF Duo, Trio, 5-Man & Squad cards with copyable Facebook/Reddit/Discord captions
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#D4A853]" />
                1-click client-side AI hero cutout from your own in-game screenshots
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#D4A853]" />
                Savage & Maniac 9:16 MP4 highlight export powered by the same browser engine
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#D4A853]" />
                100% original open-source SVG role & rank emblems (zero scraped assets)
              </li>
            </ul>

            <button
              type="button"
              onClick={() => setShowMlbbPreview(false)}
              className="mt-6 w-full rounded-lg bg-[#EDEFF2] py-2 text-sm font-semibold text-[#0B0E12] transition hover:bg-white"
            >
              Back to Steam Studio
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}
