"use client";

import { useEffect, type ReactNode } from "react";

/** A panel that slides up from the bottom of the screen. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" aria-label="Close" className="absolute inset-0 bg-black/60 backdrop-blur-[2px]" onClick={onClose} />
      <div className="sheet-in relative max-h-[88dvh] w-full max-w-[560px] overflow-y-auto rounded-t-[var(--radius-lg)] border-t border-hairline-strong bg-surface px-5 pt-3" style={{ paddingBottom: "calc(1.25rem + env(safe-area-inset-bottom))" }}>
        <div className="mx-auto mb-4 h-1 w-9 rounded-full bg-hairline-strong" />
        <h2 className="text-title font-semibold">{title}</h2>
        {children}
      </div>
    </div>
  );
}
