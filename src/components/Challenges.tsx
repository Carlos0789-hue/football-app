"use client";

import { NEW_ACCOUNT_LIMIT } from "@/lib/limits";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { loadChallenges, respondChallenge, type Challenge } from "@/app/actions/friends";
import { coins } from "@/lib/format";
import { useStore } from "@/state/store";
import { LocalTime } from "./LocalTime";

export function Challenges() {
  const { mode, refresh } = useStore();
  const [list, setList] = useState<Challenge[] | null | undefined>(undefined);

  const load = useCallback(async () => {
    try {
      setList(await loadChallenges());
    } catch {
      setList([]);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (mode === "account") void load();
  }, [mode, load]);

  if (mode !== "account")
    return (
      <div className="py-20 text-center">
        <p className="text-title font-semibold">Bet against your friends</p>
        <p className="mx-auto mt-1 max-w-[300px] text-caption text-text-secondary">Create an account, then open any match and tap Challenge a friend.</p>
        <Link href="/signup" className="pressable mt-5 inline-grid h-11 place-items-center rounded-full bg-accent px-6 text-body font-semibold text-on-accent">
          Create account
        </Link>
      </div>
    );
  if (list === undefined) return <div className="h-40" />;
  if (!list?.length)
    return (
      <div className="py-20 text-center">
        <p className="text-title font-semibold">No challenges yet</p>
        <p className="mx-auto mt-1 max-w-[300px] text-caption text-text-secondary">Open any match and tap Challenge a friend. Winner takes the pot.</p>
        <Link href="/matches" className="pressable mt-5 inline-grid h-11 place-items-center rounded-full bg-accent px-6 text-body font-semibold text-on-accent">
          Browse matches
        </Link>
      </div>
    );

  return (
    <ul className="mt-4 space-y-3">
      {list.map((c) => (
        <ChallengeCard key={c.id} c={c} onChange={async () => { await load(); await refresh(); }} />
      ))}
    </ul>
  );
}

function ChallengeCard({ c, onChange }: { c: Challenge; onChange: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const incoming = c.status === "pending" && !c.iAmChallenger;
  const status =
    c.status === "pending" ? (c.iAmChallenger ? "Waiting" : "Your move")
    : c.status === "accepted" ? "Live"
    : c.status === "declined" ? "Declined"
    : c.status === "void" ? "Refunded"
    : c.result === "won" ? "Won" : c.result === "lost" ? "Lost" : "Draw";
  const tone = c.result === "won" ? "text-win" : c.result === "lost" ? "text-loss" : incoming ? "text-text" : "text-text-secondary";

  const respond = async (accept: boolean) => {
    setBusy(true);
    setError(null);
    const r = await respondChallenge(c.id, accept);
    if (!r.ok) setError(r.error === "insufficient_funds" ? "You don't have enough coins." : r.error === "new_account_limit" ? NEW_ACCOUNT_LIMIT : r.error === "kicked_off" ? "The match has started." : "That didn't work. Try again.");
    await onChange();
    setBusy(false);
  };

  return (
    <li className="animate-rise rounded-[var(--radius-md)] border border-hairline p-4">
      <div className="flex items-center justify-between text-caption">
        <span className="font-semibold">vs @{c.opponentName}</span>
        <span className={`font-semibold ${tone}`}>{status}</span>
      </div>
      <p className="mt-2 text-body font-medium">You&apos;re backing {c.mySideName}</p>
      <p className="text-caption text-text-secondary">
        {c.matchLabel} · <LocalTime ms={c.kickoff} format="dayTime" /> · pot {coins(c.stake * 2)}
      </p>
      {incoming && (
        <div className="mt-4 flex gap-2">
          <button type="button" disabled={busy} onClick={() => respond(false)} className="pressable h-11 flex-1 rounded-full border border-hairline-strong text-body font-semibold disabled:opacity-60">
            Decline
          </button>
          <button type="button" disabled={busy} onClick={() => respond(true)} className="pressable h-11 flex-1 rounded-full bg-accent text-body font-semibold text-on-accent disabled:opacity-60">
            Accept · {coins(c.stake)}
          </button>
        </div>
      )}
      {error && <p className="mt-2 text-caption text-loss" role="alert">{error}</p>}
    </li>
  );
}
