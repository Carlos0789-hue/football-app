"use client";

import { NEW_ACCOUNT_LIMIT } from "@/lib/limits";
import { useState } from "react";
import { createChallenge } from "@/app/actions/friends";
import { CLUBS } from "@/lib/data/clubs";
import { upcoming } from "@/lib/data/fixtures";
import { coins } from "@/lib/format";
import { Kit } from "../Kit";
import { LocalTime } from "../LocalTime";

const ERRORS: Record<string, string> = {
  kicked_off: "That match has already started.",
  insufficient_funds: "You don't have enough coins.",
  daily_limit: "That's over your daily stake limit.",
  new_account_limit: NEW_ACCOUNT_LIMIT,
  on_break: "You're taking a break from staking. It ends on its own.",
  stake_too_low: "The minimum stake is 10 coins.",
};

/** Challenge a friend from the chat: pick a match, a side and a stake. */
export function ChatChallengeSheet({ friend, onClose, onSent }: { friend: string; onClose: () => void; onSent: () => void }) {
  const [matchId, setMatchId] = useState<string | null>(null);
  const [pick, setPick] = useState<"1" | "2" | null>(null);
  const [stake, setStake] = useState(100);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [now] = useState(() => Date.now());
  const list = upcoming(now).filter((f) => f.tier !== "regular").slice(0, 12);
  const match = list.find((f) => f.id === matchId);

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center" role="dialog" aria-modal="true" aria-label="Challenge a friend">
      <button type="button" aria-label="Close" className="absolute inset-0 bg-black/60 backdrop-blur-[2px]" onClick={onClose} />
      <div className="sheet-in relative max-h-[85dvh] w-full max-w-[560px] overflow-y-auto rounded-t-[var(--radius-lg)] border-t border-hairline-strong bg-surface px-5 pt-3" style={{ paddingBottom: "calc(1.25rem + env(safe-area-inset-bottom))" }}>
        <div className="mx-auto mb-4 h-1 w-9 rounded-full bg-hairline-strong" />
        <h2 className="text-title font-semibold">Challenge @{friend}</h2>
        <p className="mt-1 text-caption text-text-secondary">You both stake the same coins. Winner takes the pot; a draw burns both stakes.</p>

        {!match ? (
          <ul className="mt-4 divide-y divide-hairline">
            {list.map((f) => (
              <li key={f.id}>
                <button type="button" onClick={() => setMatchId(f.id)} className="pressable flex w-full items-center gap-3 py-3 text-left">
                  <Kit club={CLUBS[f.homeId]} size={20} />
                  <span className="min-w-0 flex-1 truncate text-body font-medium">
                    {CLUBS[f.homeId].name} – {CLUBS[f.awayId].name}
                  </span>
                  <span className="shrink-0 text-caption text-text-secondary">
                    <LocalTime ms={f.kickoff} format="dayTime" />
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!pick) return setError("Pick the team you're backing.");
              setBusy(true);
              const r = await createChallenge(match.id, friend, pick, stake);
              setBusy(false);
              if (!r.ok) return setError(ERRORS[r.error] ?? "Something went wrong. Your coins are safe; try again.");
              onSent();
            }}
          >
            <button type="button" onClick={() => { setMatchId(null); setPick(null); }} className="mt-4 text-caption font-medium text-text-secondary underline underline-offset-2">
              Change match
            </button>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {(["1", "2"] as const).map((side) => {
                const club = CLUBS[side === "1" ? match.homeId : match.awayId];
                return (
                  <button key={side} type="button" aria-pressed={pick === side} onClick={() => { setPick(side); setError(null); }} className={`pressable flex h-14 items-center gap-3 rounded-[var(--radius-md)] px-4 ${pick === side ? "border border-transparent bg-accent text-on-accent" : "border border-hairline-strong"}`}>
                    <Kit club={club} size={24} />
                    <span className="truncate text-body font-semibold">{club.name}</span>
                  </button>
                );
              })}
            </div>
            <p className="mt-4 mb-2 text-caption font-medium text-text-secondary">Stake each</p>
            <div className="flex gap-2">
              {[50, 100, 250, 500].map((q) => (
                <button key={q} type="button" onClick={() => setStake(q)} className={`pressable tabular h-9 flex-1 rounded-full text-caption font-semibold ${stake === q ? "border border-transparent bg-accent text-on-accent" : "border border-hairline-strong text-text-secondary"}`}>
                  {q}
                </button>
              ))}
            </div>
            {error && <p className="mt-3 text-caption text-loss" role="alert">{error}</p>}
            <button type="submit" disabled={busy} className="pressable mt-5 h-12 w-full rounded-full bg-accent text-body font-semibold text-on-accent disabled:opacity-60">
              {busy ? "Sending…" : `Send challenge · pot ${coins(stake * 2)}`}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
