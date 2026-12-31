'use client';

import { useRef, useState } from 'react';
import { BookmarkPlus, FolderOpen, Trash2, Upload, X } from 'lucide-react';
import { useStudioStore } from '@/core/state/useStudioStore';

interface SavedSlotsModalProps {
  open: boolean;
  onClose: () => void;
}

export function SavedSlotsModal({ open, onClose }: SavedSlotsModalProps) {
  const config = useStudioStore((s) => s.config);
  const savedSlots = useStudioStore((s) => s.savedSlots);
  const saveCurrentAsSlot = useStudioStore((s) => s.saveCurrentAsSlot);
  const loadSlot = useStudioStore((s) => s.loadSlot);
  const removeSlot = useStudioStore((s) => s.removeSlot);
  const importBackupJson = useStudioStore((s) => s.importBackupJson);

  const [slotName, setSlotName] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!open) return null;

  async function handleSave() {
    const label = slotName.trim() || `${config.displayNameOverride || config.profile.personaName} (${config.layout})`;
    await saveCurrentAsSlot(label);
    setSlotName('');
  }

  async function handleImportFile(file?: File) {
    if (!file) return;
    setImportError(null);
    const text = await file.text();
    const ok = await importBackupJson(text);
    if (ok) {
      onClose();
    } else {
      setImportError('Invalid .bannrr.json file.');
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="max-h-[85vh] w-full max-w-md overflow-y-auto rounded-2xl border border-white/12 bg-[#11151C] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="font-[family-name:var(--font-display)] text-lg font-bold text-[#F2F4F8]">
              Saved cards on this device
            </h2>
            <p className="mt-0.5 text-xs text-[#8E98A8]">
              Stored in your browser (IndexedDB). No account or database required.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-[#8E98A8] hover:bg-white/5 hover:text-[#EDEFF2]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Save current as new slot */}
        <div className="mt-4 flex items-center gap-2">
          <input
            type="text"
            value={slotName}
            onChange={(e) => setSlotName(e.target.value)}
            placeholder="Name this snapshot (e.g. Batman 16:9)"
            className="flex-1 rounded-lg border border-white/10 bg-[#171C25] px-3 py-2 text-sm text-[#EDEFF2] placeholder-[#6E7889] focus:border-[#D4A853]/60 focus:outline-none"
          />
          <button
            type="button"
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#EDEFF2] px-3 py-2 text-xs font-semibold text-[#0B0E12] transition hover:bg-white"
          >
            <BookmarkPlus className="h-3.5 w-3.5" />
            Save
          </button>
        </div>

        {/* Saved Slots List */}
        <div className="mt-4 space-y-2">
          {savedSlots.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/10 bg-[#0E1117] px-4 py-6 text-center text-xs text-[#7D8797]">
              No saved snapshots yet. Your active draft already auto-saves on every change.
            </div>
          ) : (
            savedSlots.map((slot) => (
              <div
                key={slot.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#161B24] px-3.5 py-2.5"
              >
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium text-[#EDEFF2]">{slot.slotName}</div>
                  <div className="font-[family-name:var(--font-mono)] text-[11px] text-[#7D8797]">
                    {slot.layout} · {slot.aspectRatio} ·{' '}
                    {new Date(slot.updatedAt).toLocaleDateString()}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={async () => {
                      await loadSlot(slot.id);
                      onClose();
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#202633] px-2.5 py-1 text-xs font-medium text-[#EDEFF2] hover:bg-[#2A3242]"
                  >
                    <FolderOpen className="h-3 w-3" />
                    Load
                  </button>
                  <button
                    type="button"
                    onClick={() => removeSlot(slot.id)}
                    aria-label={`Delete ${slot.slotName}`}
                    className="rounded-lg p-1.5 text-[#8E98A8] hover:bg-[#D95B66]/15 hover:text-[#F4B8BE]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Import JSON Backup */}
        <div className="mt-5 border-t border-white/10 pt-4">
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
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-white/10 bg-[#171C25] py-2 text-xs font-medium text-[#CDD4DF] transition hover:bg-[#1E2531]"
          >
            <Upload className="h-3.5 w-3.5" />
            Import .bannrr.json backup
          </button>
          {importError ? <p className="mt-2 text-xs text-[#F4B8BE]">{importError}</p> : null}
        </div>
      </div>
    </div>
  );
}
