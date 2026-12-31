"use client";

import { useState } from "react";
import type { SlipLeg } from "@/state/store";
import { OddsButton } from "./OddsButton";

export interface MarketView {
  id: string;
  name: string;
  group: string;
  legs: { label: string; leg: SlipLeg }[];
}

/** All markets of a match, grouped into tabs like a real sportsbook. */
export function Markets({ markets }: { markets: MarketView[] }) {
  const groups = [...new Set(markets.map((m) => m.group))];
  const [group, setGroup] = useState(groups[0]);
  const shown = markets.filter((m) => m.group === group);
  return (
    <div>
      <div role="tablist" aria-label="Market groups" className="no-scrollbar sticky top-[calc(3.5rem+env(safe-area-inset-top))] z-10 -mx-5 flex gap-2 overflow-x-auto border-b border-hairline bg-bg/92 px-5 py-3 backdrop-blur-xl">
        {groups.map((g) => (
          <button
            key={g}
            role="tab"
            type="button"
            aria-selected={g === group}
            onClick={() => setGroup(g)}
            className={`pressable h-8 shrink-0 rounded-full px-3.5 text-caption font-semibold ${g === group ? "border border-transparent bg-accent text-on-accent" : "border border-hairline-strong text-text-secondary hover:text-text"}`}
          >
            {g}
          </button>
        ))}
      </div>
      <div className="divide-y divide-hairline">
        {shown.map((m) => (
          <section key={m.id} className="py-4">
            <h3 className="mb-2.5 text-caption font-semibold text-text-secondary">{m.name}</h3>
            <div className={`grid gap-1.5 ${m.legs.length === 2 ? "grid-cols-2" : "grid-cols-3"}`}>
              {m.legs.map((l) => (
                <OddsButton key={l.leg.selectionId} leg={l.leg} label={l.label} />
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
