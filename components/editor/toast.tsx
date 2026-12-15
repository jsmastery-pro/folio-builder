"use client";

import { useEffect } from "react";

export type ToastState = { message: string; withUndo: boolean; id: number };

/** The lime pill at the bottom of the editor, as in docs/prototype/editor.html. */
export function Toast({ toast, onUndo, onDone }: { toast: ToastState | null; onUndo: () => void; onDone: () => void }) {
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(onDone, toast.withUndo ? 6000 : 3200);
    return () => clearTimeout(timer);
  }, [toast, onDone]);

  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 z-80 flex justify-center px-4">
      {toast ? (
        <div
          key={toast.id}
          className="pointer-events-auto flex items-center gap-3 rounded-full bg-lime px-[15px] py-[9px] text-[12.5px] font-medium text-ink shadow-[0_12px_30px_-10px_rgb(0_0_0/0.6)]"
        >
          {toast.message}
          {toast.withUndo ? (
            <button
              type="button"
              onClick={() => {
                onDone();
                onUndo();
              }}
              className="font-semibold underline underline-offset-2"
            >
              Undo
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
