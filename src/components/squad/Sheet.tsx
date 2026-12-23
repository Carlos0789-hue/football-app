"use client";

import { useEffect, type ReactNode } from "react";

/** A panel that slides up over the screen. Closes on the backdrop or Escape. */
export function Sheet({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center" role="dialog" aria-modal="true" aria-label={label}>
      <button type="button" aria-label="Close" className="absolute inset-0 bg-black/60 backdrop-blur-[2px]" onClick={onClose} />
      <div
        className="sheet-in no-scrollbar relative max-h-[86dvh] w-full max-w-[560px] overflow-y-auto rounded-t-[var(--radius-lg)] border-t border-hairline-strong bg-surface px-5 pt-3"
        style={{ paddingBottom: "calc(1.25rem + env(safe-area-inset-bottom))" }}
      >
        <div className="mx-auto mb-4 h-1 w-9 rounded-full bg-hairline-strong" />
        {children}
      </div>
    </div>
  );
}
