"use client";

import { useState, type ReactNode } from "react";
import { Icon } from "@/components/icons";

export const solidButton = "pressable flex h-12 w-full items-center justify-center rounded-full bg-accent px-5 text-body font-semibold text-on-accent disabled:opacity-50";
export const lineButton = "pressable flex h-12 w-full items-center justify-center rounded-full border border-hairline-strong px-5 text-body font-semibold disabled:opacity-50";
export const smallSolid = "pressable h-9 shrink-0 rounded-full bg-accent px-4 text-caption font-semibold text-on-accent disabled:opacity-50";
export const smallLine = "pressable h-9 shrink-0 rounded-full border border-hairline-strong px-4 text-caption font-semibold disabled:opacity-50";

export function SectionLabel({ children }: { children: ReactNode }) {
  return <h2 className="mb-1 text-caption font-semibold text-text-secondary">{children}</h2>;
}

export function ErrorLine({ children }: { children: string | null }) {
  return children ? <p className="mt-3 text-caption text-loss" role="alert">{children}</p> : null;
}

/** For steps that can't be undone: the first tap asks, the second one does it. */
export function ConfirmButton({ label, confirm, onConfirm, className }: { label: string; confirm: string; onConfirm: () => void; className: string }) {
  const [asked, setAsked] = useState(false);
  return (
    <button type="button" onClick={() => (asked ? onConfirm() : setAsked(true))} onBlur={() => setAsked(false)} className={`${className} ${asked ? "text-loss" : ""}`}>
      {asked ? confirm : label}
    </button>
  );
}

/** The clan leader's armband. */
export function CaptainMark() {
  return <span role="img" aria-label="Captain" className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-accent text-micro leading-none font-bold text-on-accent">C</span>;
}

/** Best bettor of the week. Gold, because it is earned. */
export function CrownMark() {
  return <span role="img" aria-label="Best bettor" className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-gold text-bg"><Icon name="crown" size={13} /></span>;
}
