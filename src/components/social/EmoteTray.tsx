"use client";

import { EMOTES, type EmoteId } from "@/lib/social/emotes";

/** A row of Futero emotes. Used in friend chat and clan chat. */
export function EmoteTray({ onPick, disabled }: { onPick: (id: EmoteId) => void; disabled?: boolean }) {
  return (
    <div className="grid grid-cols-4 gap-2 py-3" role="group" aria-label="Emotes">
      {EMOTES.map((e) => (
        <button
          key={e.id}
          type="button"
          disabled={disabled}
          onClick={() => onPick(e.id)}
          className="pressable flex flex-col items-center gap-1 rounded-[var(--radius-md)] border border-hairline py-2.5 disabled:opacity-50"
        >
          <span className="text-[28px] leading-none" aria-hidden>
            {e.glyph}
          </span>
          <span className="text-micro text-text-secondary">{e.label}</span>
        </button>
      ))}
    </div>
  );
}
