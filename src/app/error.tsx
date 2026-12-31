'use client';

import { db } from '@/core/db/dexie';

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  async function handleResetDraft() {
    try {
      await db.slots.delete('active-steam');
    } catch {
      // ignore
    }
    reset();
    window.location.reload();
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-[#090B0E] p-6 text-white">
      <div className="w-full max-w-sm rounded-2xl border border-white/12 bg-[#12161D] p-6 text-center shadow-2xl">
        <h2 className="text-xl font-extrabold text-white">Something went wrong</h2>
        <div className="mt-5 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={() => reset()}
            className="h-11 w-full rounded-xl bg-[#F3F5F8] text-sm font-extrabold text-[#090B0E] hover:bg-white"
          >
            Try Again
          </button>
          <button
            type="button"
            onClick={handleResetDraft}
            className="h-11 w-full rounded-xl border border-white/12 bg-white/[0.06] text-sm font-bold text-[#DCE2EC] hover:bg-white/12"
          >
            Reset Draft & Reload
          </button>
        </div>
      </div>
    </div>
  );
}
