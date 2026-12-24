"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { myEmotePacks } from "@/app/actions/gems";
import { EMOTE_PACKS, EMOTES, type Emote, type EmoteId, type EmotePack } from "@/lib/social/emotes";

/** The free Futero emotes and the packs the player owns. Used in friend chat and clan chat. */
export function EmoteTray({ onPick, disabled }: { onPick: (id: EmoteId) => void; disabled?: boolean }) {
  const [packs, setPacks] = useState<EmotePack[] | null>(null);
  useEffect(() => {
    let gone = false;
    myEmotePacks()
      .then((mine) => !gone && setPacks((Object.keys(EMOTE_PACKS) as EmotePack[]).filter((p) => mine.includes(p))))
      .catch(() => {});
    return () => {
      gone = true;
    };
  }, []);
  const list: Emote[] = [...EMOTES, ...(packs ?? []).flatMap((p): readonly Emote[] => EMOTE_PACKS[p])];
  return (
    <div className="no-scrollbar grid max-h-[232px] overflow-y-auto grid-cols-4 gap-2 py-3" role="group" aria-label="Emotes">
      {list.map((e) => (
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
      {packs && packs.length < Object.keys(EMOTE_PACKS).length && (
        <Link href="/shop?tab=emotes" className="col-span-4 grid h-10 place-items-center text-caption font-medium text-text-secondary">
          More emotes in the gem shop
        </Link>
      )}
    </div>
  );
}
