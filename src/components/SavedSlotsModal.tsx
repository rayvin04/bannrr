'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { BookmarkPlus, FolderOpen, HardDrive, Trash2, Upload, X } from 'lucide-react';
import { useStudioStore } from '@/core/state/useStudioStore';
import { useMlbbStore } from '@/core/state/useMlbbStore';
import { pruneOrphanMediaBlobs } from '@/core/db/dexie';
import { MlbbIcon, SteamIcon } from './BrandIcons';

interface SavedSlotsModalProps {
  open: boolean;
  onClose: () => void;
}

const SPRING = { type: 'spring' as const, bounce: 0, visualDuration: 0.3 };

export function SavedSlotsModal({ open, onClose }: SavedSlotsModalProps) {
  const activeGame = useStudioStore((s) => s.activeGame);
  const steamConfig = useStudioStore((s) => s.config);
  const steamSlots = useStudioStore((s) => s.savedSlots);
  const saveSteamSlot = useStudioStore((s) => s.saveCurrentAsSlot);
  const loadSteamSlot = useStudioStore((s) => s.loadSlot);
  const removeSteamSlot = useStudioStore((s) => s.removeSlot);
  const importSteamBackup = useStudioStore((s) => s.importBackupJson);

  const mlbbConfig = useMlbbStore((s) => s.config);
  const mlbbSlots = useMlbbStore((s) => s.savedSlots);
  const saveMlbbSlot = useMlbbStore((s) => s.saveCurrentAsSlot);
  const loadMlbbSlot = useMlbbStore((s) => s.loadSlot);
  const removeMlbbSlot = useMlbbStore((s) => s.removeSlot);
  const importMlbbBackup = useMlbbStore((s) => s.importBackupJson);

  const [slotName, setSlotName] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [storageLabel, setStorageLabel] = useState<string | null>(null);
  const [cleanedLabel, setCleanedLabel] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isMlbb = activeGame === 'mlbb';
  const savedSlots = isMlbb ? mlbbSlots : steamSlots;

  async function refreshStorageEstimate() {
    if (typeof navigator === 'undefined' || !navigator.storage?.estimate) return;
    try {
      const est = await navigator.storage.estimate();
      const usedMb = ((est.usage ?? 0) / (1024 * 1024)).toFixed(1);
      setStorageLabel(`${usedMb} MB`);
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    if (!open) return;
    setImportError(null);
    setCleanedLabel(null);
    void refreshStorageEstimate();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  async function handleCleanUnused() {
    const removed = await pruneOrphanMediaBlobs();
    setCleanedLabel(removed > 0 ? `Freed ${removed} files` : 'Already clean');
    void refreshStorageEstimate();
  }

  async function handleSave(e?: FormEvent) {
    e?.preventDefault();
    if (isMlbb) {
      const label =
        slotName.trim() ||
        `${mlbbConfig.layout === 'squad' ? mlbbConfig.squadName : mlbbConfig.ign} · ${mlbbConfig.layout}`;
      await saveMlbbSlot(label);
    } else {
      const label =
        slotName.trim() ||
        `${steamConfig.displayNameOverride || steamConfig.profile.personaName} · ${steamConfig.layout}`;
      await saveSteamSlot(label);
    }
    setSlotName('');
  }

  async function handleImportFile(file?: File) {
    if (!file) return;
    setImportError(null);
    const text = await file.text();
    const ok = isMlbb ? await importMlbbBackup(text) : await importSteamBackup(text);
    if (ok) {
      onClose();
    } else {
      setImportError('Invalid backup file');
    }
  }

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          key="saved-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
          onClick={onClose}
        >
          <motion.div
            key="saved-dialog"
            role="dialog"
            aria-modal="true"
            aria-label="Saved cards"
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={SPRING}
            className="max-h-[85dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-white/14 bg-[#12161D] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-2.5">
                {isMlbb ? <MlbbIcon className="size-5" /> : <SteamIcon className="size-5 text-white" />}
                <h2 className="text-2xl font-extrabold text-balance text-white">
                  {isMlbb ? 'Saved MLBB Cards' : 'Saved Cards'}
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close saved cards"
                className="rounded-xl p-2 text-[#9AA4B4] hover:bg-white/10 hover:text-white"
              >
                <X className="size-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-5 flex items-center gap-2">
              <input
                type="text"
                value={slotName}
                onChange={(e) => setSlotName(e.target.value)}
                placeholder="Snapshot name"
                className="h-11 flex-1 rounded-xl border border-white/12 bg-white/[0.06] px-3.5 text-[15px] font-semibold text-white placeholder-[#7C8698] focus:border-[#D4A853] focus:outline-none"
              />
              <motion.button
                type="submit"
                whileTap={{ scale: 0.96 }}
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#F3F5F8] px-4 text-sm font-extrabold text-[#090B0E] transition-colors hover:bg-white"
              >
                <BookmarkPlus className="size-4" />
                Save
              </motion.button>
            </form>

            <div className="mt-4 space-y-2.5">
              {savedSlots.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-white/14 bg-white/[0.03] px-4 py-8 text-center text-sm font-semibold text-[#8C96A8]">
                  No snapshots yet
                </div>
              ) : (
                savedSlots.map((slot) => (
                  <div
                    key={slot.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-white/12 bg-white/[0.05] px-4 py-3"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-[15px] font-bold text-white">
                        {slot.slotName}
                      </div>
                      <div className="font-[family-name:var(--font-mono)] text-xs font-semibold text-[#96A0B0] tabular-nums">
                        {slot.layout} · {slot.aspectRatio}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.95 }}
                        onClick={async () => {
                          if (isMlbb) await loadMlbbSlot(slot.id);
                          else await loadSteamSlot(slot.id);
                          onClose();
                        }}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-white/12 px-3 text-sm font-bold text-white hover:bg-white/18"
                      >
                        <FolderOpen className="size-3.5" />
                        Load
                      </motion.button>
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.94 }}
                        onClick={() =>
                          isMlbb ? removeMlbbSlot(slot.id) : removeSteamSlot(slot.id)
                        }
                        aria-label={`Delete ${slot.slotName}`}
                        className="rounded-lg p-2 text-[#9AA4B4] hover:bg-[#D95B66]/18 hover:text-[#F8C2C7]"
                      >
                        <Trash2 className="size-4" />
                      </motion.button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="mt-5 space-y-3 border-t border-white/10 pt-5">
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={(e) => {
                  void handleImportFile(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-white/12 bg-white/[0.06] text-sm font-bold text-white transition-colors hover:bg-white/12"
              >
                <Upload className="size-4" />
                Import Backup
              </motion.button>
              {importError ? (
                <p className="text-sm font-bold text-[#F8C2C7]">{importError}</p>
              ) : null}

              <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-xs font-bold text-[#96A0B0]">
                <span className="flex items-center gap-2 tabular-nums">
                  <HardDrive className="size-3.5 text-[#7C8698]" />
                  {storageLabel ? `Storage · ${storageLabel}` : 'Browser Storage'}
                </span>
                <button
                  type="button"
                  onClick={() => void handleCleanUnused()}
                  className="text-[#E5BF6F] transition-colors hover:text-white"
                >
                  {cleanedLabel ?? 'Free Unused Media'}
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
