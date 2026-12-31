'use client';

import { useEffect, useRef, useState } from 'react';
import { MotionConfig } from 'motion/react';
import { useStudioStore } from '@/core/state/useStudioStore';
import { useMlbbStore } from '@/core/state/useMlbbStore';
import { saveActiveMlbbDraft, saveActiveSteamDraft } from '@/core/db/dexie';
import { SITE_WALLPAPERS } from '@/games/steam/types';
import { TopBar } from './TopBar';
import { ExportModal } from './ExportModal';
import { SavedSlotsModal } from './SavedSlotsModal';
import { CommandPalette } from './CommandPalette';
import { SteamEditor } from '@/games/steam/SteamEditor';
import { SteamStage } from '@/games/steam/SteamStage';
import { MlbbEditor } from '@/games/mlbb/MlbbEditor';
import { MlbbStage } from '@/games/mlbb/MlbbStage';

export function BannrrStudio() {
  const activeGame = useStudioStore((s) => s.activeGame);
  const hydrateSteam = useStudioStore((s) => s.hydrate);
  const hydrateMlbb = useMlbbStore((s) => s.hydrate);
  const siteWallpaperIndex = useStudioStore((s) => s.siteWallpaperIndex);

  const [exportOpen, setExportOpen] = useState(false);
  const [savedOpen, setSavedOpen] = useState(false);
  const previewVideoRef = useRef<HTMLVideoElement | null>(null);

  const siteWallpaper = SITE_WALLPAPERS[siteWallpaperIndex] ?? SITE_WALLPAPERS[0];

  useEffect(() => {
    void hydrateSteam();
    void hydrateMlbb();
  }, [hydrateSteam, hydrateMlbb]);

  useEffect(() => {
    const flush = () => {
      void saveActiveSteamDraft(useStudioStore.getState().config);
      void saveActiveMlbbDraft(useMlbbStore.getState().config);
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
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      const isMlbb = useStudioStore.getState().activeGame === 'mlbb';
      const doUndo = isMlbb ? useMlbbStore.getState().undo : useStudioStore.getState().undo;
      const doRedo = isMlbb ? useMlbbStore.getState().redo : useStudioStore.getState().redo;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) doRedo();
        else doUndo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        doRedo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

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
            {activeGame === 'mlbb' ? (
              <>
                <MlbbEditor />
                <MlbbStage videoRef={previewVideoRef} onOpenExport={() => setExportOpen(true)} />
              </>
            ) : (
              <>
                <SteamEditor />
                <SteamStage videoRef={previewVideoRef} onOpenExport={() => setExportOpen(true)} />
              </>
            )}
          </main>
        </div>

        <ExportModal
          open={exportOpen}
          onClose={() => setExportOpen(false)}
          getPreviewVideo={() => previewVideoRef.current}
        />
        <SavedSlotsModal open={savedOpen} onClose={() => setSavedOpen(false)} />
        <CommandPalette
          onOpenExport={() => setExportOpen(true)}
          onOpenSaved={() => setSavedOpen(true)}
        />
      </div>
    </MotionConfig>
  );
}
