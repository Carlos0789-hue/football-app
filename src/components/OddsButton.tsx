"use client";

import { useStore, type SlipLeg } from "@/state/store";
import { odds } from "@/lib/format";

/** A tappable price. Selected state is a solid white fill, so a pick is obvious at a glance. */
export function OddsButton({ leg, label, compact }: { leg: SlipLeg; label?: string; compact?: boolean }) {
  const { inSlip, toggle } = useStore();
  const on = inSlip(leg.selectionId);
  return (
    <button
      type="button"
      onClick={() => {
        toggle(leg);
        navigator.vibrate?.(8);
      }}
      aria-pressed={on}
      className={`pressable flex min-w-0 flex-1 items-center justify-between gap-2 rounded-[var(--radius-sm)] px-3 ${
        compact ? "h-10" : "h-12"
      } ${on ? "bg-accent text-on-accent" : "bg-surface-raised text-text hover:bg-[#232327]"}`}
    >
      {label && <span className={`${label.length <= 5 ? "shrink-0" : "truncate"} text-caption ${on ? "text-bg/70" : "text-text-secondary"}`}>{label}</span>}
      <span className="tabular ml-auto text-body font-semibold">{odds(leg.odds)}</span>
    </button>
  );
}
