'use client';

import { useEffect, useRef, useState } from 'react';
import { MotionConfig } from 'motion/react';
import { useStudioStore } from '@/core/state/useStudioStore';
import { saveActiveSteamDraft } from '@/core/db/dexie';
import { SITE_WALLPAPERS } from '@/games/steam/types';
import { TopBar } from './TopBar';
import { ExportModal } from './ExportModal';
import { SavedSlotsModal } from './SavedSlotsModal';
import { SteamEditor } from '@/games/steam/SteamEditor';
import { SteamStage } from '@/games/steam/SteamStage';

export function BannrrStudio() {
  const hydrate = useStudioStore((s) => s.hydrate);
  const undo = useStudioStore((s) => s.undo);
  const redo = useStudioStore((s) => s.redo);
  const siteWallpaperIndex = useStudioStore((s) => s.siteWallpaperIndex);

  const [exportOpen, setExportOpen] = useState(false);
  const [savedOpen, setSavedOpen] = useState(false);
  const previewVideoRef = useRef<HTMLVideoElement | null>(null);

  const siteWallpaper = SITE_WALLPAPERS[siteWallpaperIndex] ?? SITE_WALLPAPERS[0];

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  useEffect(() => {
    const flush = () => {
      void saveActiveSteamDraft(useStudioStore.getState().config);
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    window.addEventListener('beforeunload', flush);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('beforeunload', flush);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [undo, redo]);

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative flex min-h-dvh flex-col bg-[#080A0D] lg:h-dvh lg:overflow-hidden">
        {/* Curated Batman & LEGO Game Screenshot Website Background Cover */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 bg-cover bg-center opacity-35 transition-all duration-500"
          style={{ backgroundImage: `url(${siteWallpaper.url})` }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 bg-[#080A0D]/72"
        />

        <div className="relative z-10 flex min-h-dvh flex-col lg:h-dvh lg:overflow-hidden">
          <TopBar
            onOpenExport={() => setExportOpen(true)}
            onOpenSaved={() => setSavedOpen(true)}
          />

          <main className="flex flex-1 flex-col-reverse lg:flex-row lg:overflow-hidden">
            <SteamEditor />
            <SteamStage videoRef={previewVideoRef} onOpenExport={() => setExportOpen(true)} />
          </main>
        </div>

        <ExportModal
          open={exportOpen}
          onClose={() => setExportOpen(false)}
          getPreviewVideo={() => previewVideoRef.current}
        />
        <SavedSlotsModal open={savedOpen} onClose={() => setSavedOpen(false)} />
      </div>
    </MotionConfig>
  );
}
