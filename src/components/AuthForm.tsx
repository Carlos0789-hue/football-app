"use client";

import type { ReactNode } from "react";

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-caption font-medium text-text-secondary">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-micro text-text-tertiary">{hint}</span>}
    </label>
  );
}

export const inputClass =
  "h-12 w-full rounded-[var(--radius-sm)] border border-hairline-strong bg-surface px-3.5 text-body text-text outline-none transition-colors placeholder:text-text-tertiary focus:border-text";

export function PrimaryButton({ children, busy, disabled }: { children: ReactNode; busy?: boolean; disabled?: boolean }) {
  return (
    <button type="submit" disabled={busy || disabled} className="pressable flex h-12 w-full items-center justify-center rounded-full bg-accent text-body font-semibold text-on-accent disabled:opacity-50">
      {busy ? "One moment…" : children}
    </button>
  );
}
