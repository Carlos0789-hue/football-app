"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { loadMyClans, type MyClan } from "@/app/actions/clans";
import { useStore } from "@/state/store";
import { Crest } from "./Crest";

/** Home: the player's clans with their latest message. Hidden for players without one. */
export function ClanStrip() {
  const { mode } = useStore();
  const [clans, setClans] = useState<MyClan[]>([]);
  useEffect(() => {
    if (mode !== "account") return;
    let gone = false;
    loadMyClans()
      .then((h) => !gone && setClans(h?.mine ?? []))
      .catch(() => {
        // Home works without the clans.
      });
    return () => {
      gone = true;
    };
  }, [mode]);
  if (mode !== "account" || !clans.length) return null;
  return (
    <section>
      <h2 className="mb-1 text-title font-semibold">{clans.length === 1 ? "Your clan" : "Your clans"}</h2>
      <ul className="divide-y divide-hairline">
        {clans.slice(0, 3).map((c) => (
          <li key={c.id}>
            <Link href={`/community/clans/${c.id}`} className="pressable flex items-center gap-3 py-3">
              <Crest look={c} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-body font-semibold">{c.name}</span>
                <span className={`block truncate text-caption ${c.unread ? "text-text" : "text-text-secondary"}`}>{c.openPot ? "A clan pot is open" : (c.last ?? "Say hello to your clan")}</span>
              </span>
              {c.unread > 0 && <span className="tabular grid h-5 min-w-5 place-items-center rounded-full bg-text px-1.5 text-[11px] font-bold text-bg">{c.unread > 99 ? "99+" : c.unread}</span>}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
