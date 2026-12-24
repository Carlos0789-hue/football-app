"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { loadChallenges } from "@/app/actions/friends";
import { rivalsFrom, type Rival } from "@/lib/social/rivals";
import { useStore } from "@/state/store";
import { PlayerFrame, PlayerName } from "./gems/Player";
import { Icon } from "./icons";

/** Home: your rivals with the head-to-head record under each name. */
export function Rivals() {
  const { mode } = useStore();
  const [rivals, setRivals] = useState<Rival[]>([]);

  useEffect(() => {
    if (mode !== "account") return;
    loadChallenges()
      .then((list) => setRivals(list ? rivalsFrom(list) : []))
      .catch(() => setRivals([]));
  }, [mode]);

  return (
    <section>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-title font-semibold">Your rivals</h2>
        {rivals.length > 0 && (
          <Link href="/bets?tab=friends" className="-my-2 inline-flex items-center gap-0.5 py-2 text-caption font-medium text-text-secondary hover:text-text">
            Challenges <Icon name="chevronRight" size={14} />
          </Link>
        )}
      </div>
      {rivals.length > 0 ? (
        <ul className="no-scrollbar -mx-5 flex gap-5 overflow-x-auto px-5">
          {rivals.slice(0, 12).map((r) => (
            <li key={r.username} className="shrink-0">
              {/* Once you have played each other, a rival opens on their trophy cabinet. */}
              <Link href={r.won + r.lost + r.drawn > 0 ? `/trophies/${r.username}` : "/bets?tab=friends"} className="pressable flex w-16 flex-col items-center gap-1.5 text-center">
                <PlayerFrame name={r.username}>
                  <span className={`grid h-14 w-14 place-items-center rounded-full border-2 font-display text-title font-bold uppercase ${r.won > r.lost ? "border-win" : r.won < r.lost ? "border-loss" : "border-hairline-strong"}`}>
                    {r.username.charAt(0)}
                  </span>
                </PlayerFrame>
                <span className="w-full truncate text-caption font-medium"><PlayerName name={r.username} /></span>
                <span className="tabular text-micro text-text-secondary">
                  {r.won}–{r.lost}
                  {r.drawn ? `–${r.drawn}` : ""}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
      <Link href="/matches" className={`pressable flex items-center gap-4 rounded-[var(--radius-md)] border border-hairline p-4 ${rivals.length ? "mt-4" : ""}`}>
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-hairline-strong text-text-secondary">
          <Icon name="users" size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-body font-semibold">Challenge a friend</p>
          <p className="text-caption text-text-secondary">Pick a match, name a friend, stake coins. Winner takes the pot.</p>
        </div>
        <Icon name="chevronRight" size={18} className="text-text-tertiary" />
      </Link>
    </section>
  );
}
