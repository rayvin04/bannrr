'use client';

import { useEffect, useRef, useState } from 'react';
import { useStudioStore } from '@/core/state/useStudioStore';
import { saveActiveSteamDraft } from '@/core/db/dexie';
import { TopBar } from './TopBar';
import { ExportModal } from './ExportModal';
import { SavedSlotsModal } from './SavedSlotsModal';
import { SteamEditor } from '@/games/steam/SteamEditor';
import { SteamStage } from '@/games/steam/SteamStage';

export function BannrrStudio() {
  const hydrate = useStudioStore((s) => s.hydrate);
  const undo = useStudioStore((s) => s.undo);
  const redo = useStudioStore((s) => s.redo);

  const [exportOpen, setExportOpen] = useState(false);
  const [savedOpen, setSavedOpen] = useState(false);
  const previewVideoRef = useRef<HTMLVideoElement | null>(null);

  // Hydrate saved IndexedDB draft & media blobs on mount
  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  // Flush draft to IndexedDB immediately if tab hides/closes so refresh never loses edits
  useEffect(() => {
    const flush = () => {
      const current = useStudioStore.getState().config;
      void saveActiveSteamDraft(current);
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

  // Keyboard shortcuts: Ctrl/Cmd+Z undo, Ctrl/Cmd+Shift+Z or Ctrl+Y redo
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
    <div className="flex min-h-screen flex-col bg-[#0A0C0F] lg:h-screen lg:overflow-hidden">
      <TopBar
        onOpenExport={() => setExportOpen(true)}
        onOpenSaved={() => setSavedOpen(true)}
      />

      {/* Responsive Studio: Preview on top for phones, Left Rail + Right Stage on desktop */}
      <main className="flex flex-1 flex-col-reverse lg:flex-row lg:overflow-hidden">
        <SteamEditor />
        <SteamStage videoRef={previewVideoRef} onOpenExport={() => setExportOpen(true)} />
      </main>

      <ExportModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        getPreviewVideo={() => previewVideoRef.current}
      />
      <SavedSlotsModal open={savedOpen} onClose={() => setSavedOpen(false)} />
    </div>
  );
}
